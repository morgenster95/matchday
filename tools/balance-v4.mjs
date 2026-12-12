// Balance report for engine v4: what is one point of each skill worth, and does the strength curve hold at every level?
// Usage: node tools/balance-v3.mjs [N matches]      (each number: goal difference per match against an equal team, +10 points on that skill)
import { playMatch, pickXI, makeRng, makePlayer, overall, WORLD, POS, XI_SHAPE } from '../sim/match.js';
WORLD.reserve = 46; WORLD.aiOnly = 41;
const N = +process.argv[2] || 3000;
const sq = (code, f) => { const out = []; let i = 0; for (const pos of POS) for (let k = 0; k < XI_SHAPE[pos] + 2; k++) out.push(makePlayer(makeRng(++i + 5), code + i, code, pos)); if (f) f(out); return out; };
// the players who start: the best n of a position (the squad has two extra players per position, so the boost must go to the ones who play)
const top = (S, pos, n) => S.filter((p) => p.pos === pos).sort((a, b) => overall(b) - overall(a)).slice(0, n);
const XI = (S) => POS.flatMap((pos) => top(S, pos, XI_SHAPE[pos]));
const diff = (f) => { let a = 0; for (let s = 1; s <= N; s++) { const m = playMatch({ code: 'BRA', v3: true, v4: true, subs: true, squad: sq('BRA', f) }, { code: 'ENG', v3: true, v4: true, subs: true, squad: sq('ENG') }, makeRng(s)); a += m.score[0] - m.score[1]; } return a / N; };
const base = diff();
const row = (name, f, players) => { const d = diff(f) - base; console.log(`${name.padEnd(36)} ${d >= 0 ? '+' : ''}${d.toFixed(3)} per match, ${(d / players).toFixed(3)} per player`); };
console.log(`baseline goal diff ${base.toFixed(3)} (noise ~±0.03)`);
const up = (pos, k, n, by = 10) => (S) => { for (const p of top(S, pos, n)) p.stats[k] += by; };
row('FWD shooting +10 (2 players)', up('FWD', 'shoot', 2), 2);
row('MID passing +10 (4 players)', up('MID', 'pass', 4), 4);
row('DEF defending +10 (4 players)', up('DEF', 'def', 4), 4);
row('GK goalkeeping +10 (1 player)', up('GK', 'gk', 1), 1);
row('GK reflexes +10', (S) => { for (const p of top(S, 'GK', 1)) p.stats.ref = p.stats.gk + 10; }, 1);
row('GK distribution +10', (S) => { for (const p of top(S, 'GK', 1)) p.stats.dist = p.stats.gk + 10; }, 1);
row('everybody pace +10 (10 outfield)', (S) => { for (const p of XI(S)) if (p.pos !== 'GK') p.stats.pace += 10; }, 10);
row('everybody passing +10 (10 outfield)', (S) => { for (const p of XI(S)) if (p.pos !== 'GK') p.stats.pass += 10; }, 10);
row('ONE striker shooting +10', up('FWD', 'shoot', 1), 1);
row('ALL stats +10 (whole team)', (S) => { for (const p of XI(S)) for (const k in p.stats) if (k !== 'gk' || p.pos === 'GK') p.stats[k] += 10; }, 11);

// What the player himself feels: his own output per match with and without +10 on his main skill (first player of his position).
const own = (pos, k, count) => { const run = (by) => { let c = 0; const N2 = Math.max(N, 4000); for (let s = 1; s <= N2; s++) { let me; const m = playMatch({ code: 'BRA', v3: true, v4: true, subs: false, squad: sq('BRA', (S) => { me = pickXI(S).find((p) => p.pos === pos); me.stats[k] += by; }) }, { code: 'ENG', v3: true, v4: true, subs: false, squad: sq('ENG') }, makeRng(s)); c += count(m, me.handle); } return c / N2; }; return [run(0), run(10)]; };
const show = (name, [a, b]) => console.log(`${name.padEnd(36)} ${a.toFixed(3)} -> ${b.toFixed(3)}  (${a ? '+' + Math.round((b / a - 1) * 100) + '%' : ''})`);
console.log('\nown output per match, +10 on the main skill:');
show('striker: goals', own('FWD', 'shoot', (m, h) => m.events.filter((e) => e.type === 'goal' && e.player === h).length));
show('striker: shots', own('FWD', 'shoot', (m, h) => m.events.filter((e) => ['goal', 'save', 'miss'].includes(e.type) && e.player === h).length));
show('midfielder: assists', own('MID', 'pass', (m, h) => m.events.filter((e) => e.type === 'goal' && e.assist === h).length));
show('midfielder: in build-ups (chain)', own('MID', 'pass', (m, h) => m.events.filter((e) => e.type === 'goal' && (e.chain || []).includes(h)).length));
show('keeper: goals conceded', own('GK', 'gk', (m, h) => m.events.filter((e) => e.type === 'goal' && e.keeper === h).length));
show('defender: tackles won', own('DEF', 'def', (m, h) => m.events.filter((e) => e.type === 'tackle' && e.player === h).length));
