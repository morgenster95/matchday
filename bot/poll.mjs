// One bot round: new comments -> players (engine/game.js applyComment), replies under the comment,
// matchday clock (step: new day, locks before kick-off, evening edition), data/world.json for the web.
// Env: IG_ACCESS_TOKEN, IG_USER_ID, IG_REPLY=1 (answer publicly), DRY_RUN=1 (save nothing, send nothing), NOW=<ISO> (tests).
import fs from 'node:fs';
import path from 'node:path';
import { ig, igPost, mediaToPoll, comments, TOKEN, USER } from './ig.js';
import { SHOP } from '../engine/shop.js';
import { applyComment, step, confirmClaim, applyOrders, SITE, START_COINS, addEntry, archiveOf } from '../engine/game.js';
import { ROOT, loadState, saveState, writeWorld } from './state.mjs';
// Every finished matchday is kept for good (data/archive/<date>.json): seed, frozen squads, level and the full event list of each match,
// so the same match can be played again later (YouTube cut-downs, reels) even after the simulation code changes.
function archiveDay(state) {
  const T = state.today; if (!T || !T.settled) return;
  const f = path.join(ROOT, 'data', 'archive', `${T.date}.json`); if (fs.existsSync(f)) return;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(archiveOf(state)));
  console.log(`archive: data/archive/${T.date}.json`);
}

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

// Firestore (claims and web orders), only with the service account
async function firestore() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return null;
  try {
    const { initializeApp, cert } = await import('firebase-admin/app');
    const { getFirestore } = await import('firebase-admin/firestore');
    initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
    return getFirestore();
  } catch (e) { console.warn(`firestore off: ${e.message}`); return null; }
}

// claim: the code from the web (claims/{uid}, written after Google sign-in) must belong to the commenter's handle
async function checkClaim(db, state, r) {
  if (!r.player) return `@${r.handle}, you need a player first. Comment your country (like Brazil or 🇧🇷) and then send your code again.`;
  if (!db) return null;
  const q = await db.collection('claims').where('code', '==', r.code).limit(1).get();
  const d = q.docs[0];
  if (!d || d.get('handle') !== r.handle || !['pending', 'done'].includes(d.get('status'))) {
    console.log(`✗ claim @${r.handle}: invalid code ${r.code}`);
    return r.player.ownerUid ? null : `@${r.handle}, that code isn't valid. Open ${SITE}, find your player, tap Claim and comment the code shown there.`;
  }
  const already = r.player.ownerUid === d.get('uid');
  confirmClaim(state, r.handle, d.get('uid'));
  if (d.get('status') !== 'done') await d.ref.update({ status: 'done', verifiedAt: new Date() });
  console.log(`✓ claim @${r.handle}`);
  return already ? null : `✅ @${r.handle}, your player is yours now! Open ${SITE} to pick your position, train and shop.`;
}

// web orders: only documents changed since the last round are read (free Firestore quota)
async function readOrders(db, state) {
  if (!db) return;
  const { Timestamp } = await import('firebase-admin/firestore');
  const since = Math.max(0, (state.ordersAt || 0) - 60000); // a minute of overlap: orders apply once anyway
  const started = Date.now();
  const snap = await db.collection('orders').where('updatedAt', '>', Timestamp.fromMillis(since)).get();
  for (const d of snap.docs) {
    const handle = d.get('handle'); const p = state.players[handle];
    const n = applyOrders(state, handle, d.id, d.get('list') || []);
    if (n) console.log(`🛒 @${handle}: ${n} orders`);
    if (!p || p.ownerUid !== d.id) continue;
    // done orders leave the list (updatedAt stays, so the document is not read again)
    await db.runTransaction(async (tx) => {
      const cur = await tx.get(d.ref);
      const left = (cur.get('list') || []).filter((o) => !(p.ordersDone || []).includes(o.id));
      if (left.length !== (cur.get('list') || []).length) tx.update(d.ref, { list: left });
    });
  }
  state.ordersAt = started;
}

async function main() {
  const state = loadState();
  for (const l of step(state, NOW())) console.log(`⏱ ${l}`);
  const db = DRY ? null : await firestore();
  try { await readOrders(db, state); } catch (e) { console.warn(`orders: ${e.message}`); }
  // manual commands (data/commands.json): [{ id, cmd: 'enlist', handle, text }]; each runs once
  try {
    const cmds = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'commands.json'), 'utf8'));
    for (const c of cmds) {
      if (state.commandsDone.includes(c.id)) continue;
      if (c.cmd === 'enlist') console.log(`✍ ${c.handle}: ${applyComment(state, { id: `cmd-${c.id}`, username: c.handle, text: c.text }, NOW())?.type || 'nothing'}`);
      if (c.cmd === 'claim') console.log(`✍ claim @${c.handle}: ${confirmClaim(state, c.handle, c.uid)}`); // { handle, uid } when IG hides the code comment
      if (c.cmd === 'unsee') state.seenComments = state.seenComments.filter((id) => !c.suffixes.some((x) => id.endsWith(x))); // answer these comments again
      if (c.cmd === 'startBonus') for (const p of Object.values(state.players)) if (!p.ai && !p.startBonus) { p.coins = (p.coins || 0) + START_COINS; p.startBonus = true; addEntry(p, state.day, `A welcome gift of ${START_COINS} coins from the club.`); }
      if (c.cmd === 'patron' && state.players[c.handle] && ['supporter', 'sponsor', 'founder', 'chairman'].includes(c.level)) { state.players[c.handle].patron = c.level; console.log(`🎗 patron @${c.handle}: ${c.level}`); }   // Patreon member: unlocks the patron looks
      if (c.cmd === 'unpatron' && state.players[c.handle]) { const q = state.players[c.handle]; delete q.patron; if (q.perks) { delete q.perks.cel; delete q.perks.trail; delete q.perks.msgOk; } for (const it of SHOP) if (it.patron) { if ((it.look.hat && q.style?.hat === it.look.hat) || (it.look.bootBody && q.style?.bootBody === it.look.bootBody)) for (const k of Object.keys(it.look)) delete q.style[k]; } console.log(`🎗 @${c.handle} is no longer a patron`); }
      if (c.cmd === 'msgOk' && state.players[c.handle]?.perks?.msg) state.players[c.handle].perks.msgOk = c.ok !== false;   // approve (or reject: ok false) the LED message
      if (c.cmd === 'coins' && state.players[c.handle] && Number.isFinite(c.amount)) { state.players[c.handle].coins = (state.players[c.handle].coins || 0) + c.amount; console.log(`💰 @${c.handle}: ${c.amount > 0 ? '+' : ''}${c.amount} coins`); }   // owner gift or correction
      if (c.cmd === 'trainPost' && c.mediaId) {   // a post that pays TRAIN once per player (user 14. 12.); retro: answer the TRAIN comments that were already seen
        (state.trainPosts ||= []).includes(c.mediaId) || state.trainPosts.push(c.mediaId);
        if (c.once) { (state.trainOncePosts ||= []).includes(c.mediaId) || state.trainOncePosts.push(c.mediaId); }
        if (c.retro) (state.retroMedia ||= []).includes(c.mediaId) || state.retroMedia.push(c.mediaId);
        console.log(`💪 train post ${c.mediaId}${c.once ? ' (once)' : ''}${c.retro ? ', retro' : ''}`);
      }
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
          if ((state.retroMedia || []).includes(m.id) && /train/i.test(c.text || '') && !(state.retroDone ||= []).includes(c.id)) { state.retroDone.push(c.id); state.seenComments = state.seenComments.filter((x) => x !== c.id); }   // TRAIN comments seen before the post was a training post
          if (state.seenComments.includes(c.id)) continue;
          const r = applyComment(state, c, NOW());
          if (!r) continue;
          if (r.type === 'claim') r.reply = await checkClaim(db, state, r).catch((e) => { console.warn(`claim: ${e.message}`); return null; });
          n++;
          console.log(`${{ enlist: '⚽', claim: '🔑', ask: '?', train: '💪', trained: '·', switch: '🔁' }[r.type] || '•'} @${c.username}: ${r.type}${r.player ? ` ${r.player.nation} ${r.player.pos}` : ''}`);
          if (r.reply) await reply(c, r.reply).catch((e) => console.warn(`reply: ${e.message}`));
        }
        state.mediaCounts[m.id] = m.count;
      } catch (e) { console.warn(`media ${m.id}: ${e.message}`); }
    }
    console.log(`comments: ${n} new actions, ${Object.keys(state.players).length} players`);
  } else console.log('IG_ACCESS_TOKEN / IG_USER_ID missing: comments skipped');

  if (!DRY) { saveState(state); writeWorld(state, NOW()); archiveDay(state); }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
