// One bot round: new comments -> players (engine/game.js applyComment), replies under the comment,
// matchday clock (step: new day, locks before kick-off, evening edition), data/world.json for the web.
// Env: IG_ACCESS_TOKEN, IG_USER_ID, IG_REPLY=1 (answer publicly), DRY_RUN=1 (save nothing, send nothing), NOW=<ISO> (tests).
import fs from 'node:fs';
import path from 'node:path';
import { ig, igPost, mediaToPoll, comments, TOKEN, USER } from './ig.js';
import { applyComment, step } from '../engine/game.js';
import { ROOT, loadState, saveState, writeWorld } from './state.mjs';

const DRY = !!process.env.DRY_RUN;
const NOW = () => (process.env.NOW ? Date.parse(process.env.NOW) : Date.now());
const REPLIED = process.env.REPLIED_LOG; // a repeated loop round must never answer twice
const replied = new Set(REPLIED && fs.existsSync(REPLIED) ? fs.readFileSync(REPLIED, 'utf8').split('\n').filter(Boolean) : []);

async function reply(c, message) {
  if (replied.has(c.id) || DRY || process.env.IG_REPLY !== '1') return;
  await igPost(`${c.replyTo}/replies`, { message });
  replied.add(c.id);
  if (REPLIED) fs.appendFileSync(REPLIED, `${c.id}\n`);
}

async function main() {
  const state = loadState();
  for (const l of step(state, NOW())) console.log(`⏱ ${l}`);
  // manual commands (data/commands.json): [{ id, cmd: 'enlist', handle, text }]; each runs once
  try {
    const cmds = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'commands.json'), 'utf8'));
    for (const c of cmds) {
      if (state.commandsDone.includes(c.id)) continue;
      if (c.cmd === 'enlist') console.log(`✍ ${c.handle}: ${applyComment(state, { id: `cmd-${c.id}`, username: c.handle, text: c.text }, NOW())?.type || 'nothing'}`);
      if (c.cmd === 'news') state.news.push({ day: state.day, kind: 'special', text: c.text });
      state.commandsDone.push(c.id);
    }
  } catch (e) { if (e.code !== 'ENOENT') console.warn(`commands: ${e.message}`); }

  if (TOKEN && USER) {
    const me = await ig(USER, { fields: 'id,username' });
    let n = 0;
    for (const m of await mediaToPoll(state)) {
      try {
        for await (const c of comments(m.id, me.id)) {
          if (state.seenComments.includes(c.id)) continue;
          const r = applyComment(state, c, NOW());
          if (!r) continue;
          n++;
          console.log(`${{ enlist: '⚽', ask: '?', train: '💪', trained: '·', switch: '🔁' }[r.type] || '•'} @${c.username}: ${r.type}${r.player ? ` ${r.player.nation} ${r.player.pos}` : ''}`);
          if (r.reply) await reply(c, r.reply).catch((e) => console.warn(`reply: ${e.message}`));
        }
        state.mediaCounts[m.id] = m.count;
      } catch (e) { console.warn(`media ${m.id}: ${e.message}`); }
    }
    console.log(`comments: ${n} new actions, ${Object.keys(state.players).length} players`);
  } else console.log('IG_ACCESS_TOKEN / IG_USER_ID missing: comments skipped');

  if (!DRY) { saveState(state); writeWorld(state, NOW()); }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
