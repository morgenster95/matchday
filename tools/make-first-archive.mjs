// Makes data/archive/first.json from the matches already played today (data/state.json): the first real-player matches, for the acquisition reel.
// node tools/make-first-archive.mjs [nowMs]  -> only matches whose full time has passed (kick-off + 28 min), with a locked squad.
import fs from 'node:fs';
import { replay } from '../engine/game.js';
import { kickoff } from '../proto/schedule.js';
const dayStartMs = (d) => Date.parse(`${d}T00:00:00Z`);
const st = JSON.parse(fs.readFileSync('data/state.json', 'utf8')); const T = st.today, now = +(process.argv[2] || Date.now());
const slots = [];
T.slots.forEach((s, i) => { if (!s.lock || !s.result) return; if (now < kickoff(dayStartMs(T.date), i) + 28 * 60000) return; const m = replay(s); slots.push({ h: s.h, a: s.a, seed: s.seed, lock: s.lock, result: s.result, score: m.score, events: m.events, ko: kickoff(dayStartMs(T.date), i) }); });
fs.writeFileSync('data/archive/first.json', JSON.stringify({ date: 'first', day: T.day, season: T.season, hl: [], slots }));
console.log(slots.map((s) => `${s.h} ${s.score.join('-')} ${s.a} real:${s.result.xi.flat().length}`).join('\n'));
