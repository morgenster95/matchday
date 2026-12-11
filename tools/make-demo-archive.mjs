// Makes data/archive/_demo.json: a whole simulated matchday with made-up players, to test the day cut-down pipeline before a real day exists.
import { newState, step, applyComment, CODES, archiveOf } from '../engine/game.js';
import { NATIONS } from '../sim/match.js';
import fs from 'node:fs';
const st = newState(); const t0 = Date.parse('2026-12-12T01:00:00Z'); step(st, t0);
CODES.slice(0, 26).forEach((c, i) => { for (let k = 0; k < 1 + (i % 4); k++) applyComment(st, { id: 'x' + i + k, username: `fan${i}_${k}`, text: NATIONS[c].name }, t0 + 1000 * (i * 4 + k + 1)); });
for (let h = 2; h <= 23; h++) step(st, t0 + h * 3600e3 * 0.9 + (h > 12 ? 3600e3 * 2 : 0));
if (!st.today.settled) throw new Error('day not settled');
fs.mkdirSync('data/archive', { recursive: true });
fs.writeFileSync('data/archive/_demo.json', JSON.stringify(archiveOf(st)));
console.log('data/archive/_demo.json', fs.statSync('data/archive/_demo.json').size, 'bytes');
