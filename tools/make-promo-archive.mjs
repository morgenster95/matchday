// Makes data/archive/promo.json: simulated matchdays with MADE-UP players (generated nicks), the 16 most exciting matches of several days,
// for acquisition reels (the reel must say these are demo goals, not real players). node tools/make-promo-archive.mjs [days]
import { newState, step, applyComment, CODES, archiveOf } from '../engine/game.js';
import { highlightsOf } from '../engine/highlights.js';
import { NATIONS, makeRng } from '../sim/match.js';
import fs from 'node:fs';
const DAYS = +(process.argv[2] || 6), rng = makeRng(20261212);
const SYL = ['ka', 'ro', 'mi', 'te', 'zo', 'lu', 'an', 've', 'do', 'ri', 'sa', 'no', 'ba', 'fe', 'ku', 'li', 'jo', 'pa'], TAIL = ['_fc', '.10', '_9', '', '.gol', '_7', '.ball', '99', '_kick', '23'];
const nick = () => rng.pick(SYL) + rng.pick(SYL) + (rng() < 0.5 ? rng.pick(SYL) : '') + rng.pick(TAIL);
const all = [];
for (let d = 0; d < DAYS; d++) {
  const st = newState(), t0 = Date.parse(`2026-12-${20 + d}T01:00:00Z`); step(st, t0);
  let n = 0; for (const c of CODES) for (let k = 0; k < 4; k++) applyComment(st, { id: `p${d}_${n}`, username: nick() + n, text: NATIONS[c].name }, t0 + 1000 * ++n);
  for (let h = 2; h <= 23; h++) step(st, t0 + h * 3600e3 * 0.9 + (h > 12 ? 3600e3 * 2 : 0));
  if (!st.today.settled) throw new Error('not settled'); all.push(...archiveOf(st).slots.filter((s) => s.events));
}
const best = all.map((s) => ({ s, p: highlightsOf([s], 4).reduce((a, h) => a + (h.pts || 0) + (h.trick === 'bicycle' ? 40 : 0), 0) })).sort((a, b) => b.p - a.p).slice(0, 16).map((o) => o.s);
fs.writeFileSync('data/archive/promo.json', JSON.stringify({ date: 'promo', day: 0, season: 1, hl: [], slots: best }));
console.log(best.map((s) => `${s.h} ${s.score.join('-')} ${s.a}`).join('\n'));
