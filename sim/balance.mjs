// Balance check: node sim/balance.mjs
// 1) single match odds by strength gap, 2) real-player nation vs AI-only nation,
// 3) a few full seasons with coins and upgrades: does the gap explode?
import { setWorldLevel, makeRng, makePlayer, playMatch, rewards, spend, roundRobin, NATIONS, BASE, POS, XI_SHAPE } from './match.js';

const rng = makeRng(12345);
const pct = (x, n) => (100 * x / n).toFixed(0).padStart(3) + ' %';

function squadAt(code, level, n = 11) {
  const out = [];
  let i = 0;
  for (const pos of POS) for (let k = 0; k < XI_SHAPE[pos]; k++) {
    if (out.length >= n) break;
    const p = makePlayer(rng, `${code}_${++i}`, code, pos);
    for (const s in p.stats) if (s !== 'gk' || pos === 'GK') p.stats[s] += level - BASE;
    out.push(p);
  }
  return out;
}

function odds(a, b, N = 20000) {
  let w = 0, d = 0, l = 0, goals = 0;
  for (let i = 0; i < N; i++) {
    const m = playMatch(a, b, rng);
    goals += m.score[0] + m.score[1];
    if (m.score[0] > m.score[1]) w++; else if (m.score[0] === m.score[1]) d++; else l++;
  }
  return `win ${pct(w, N)}  draw ${pct(d, N)}  loss ${pct(l, N)}  goals/match ${(goals / N).toFixed(2)}`;
}

console.log('1) Full XI of real players, stronger side vs weaker side (stat gap):');
for (const gap of [0, 3, 6, 10, 15]) {
  const A = { code: 'AAA', squad: squadAt('AAA', BASE + gap) };
  const B = { code: 'BBB', squad: squadAt('BBB', BASE) };
  console.log(`   gap ${String(gap).padStart(2)}: ${odds(A, B)}`);
}

console.log('\n2) Nation with real players vs nation with nobody (AI only):');
for (const n of [1, 3, 6, 11, 25]) {
  const A = { code: 'AAA', squad: squadAt('AAA', BASE, Math.min(n, 11)) };
  if (n > 11) for (let i = 11; i < n; i++) A.squad.push(makePlayer(rng, `x${i}`, 'AAA', rng.pick(POS)));
  const B = { code: 'BBB', squad: [] };
  console.log(`   ${String(n).padStart(2)} real players: ${odds(A, B, 10000)}`);
}

console.log('\n3) Seasons: 32 nations, players claimed unevenly, everyone spends coins on the main stat.');
const codes = Object.keys(NATIONS);
const sizes = codes.map((c, i) => (i < 8 ? 15 + rng.int(30) : i < 20 ? 1 + rng.int(8) : 0));
const teams = codes.map((code, i) => {
  const squad = [];
  for (let k = 0; k < sizes[i]; k++) squad.push(makePlayer(rng, `${code}_${k}`, code, rng.weighted(POS, (p) => ({ GK: 1, DEF: 3, MID: 3, FWD: 3 }[p]))));
  return { code, squad, pts: 0, titles: 0 };
});
const fixtures = roundRobin(codes);
const champs = {};
for (let season = 1; season <= 6; season++) {
  for (const t of teams) t.pts = 0;
  let aiWins = 0, aiGames = 0;
  for (const round of fixtures) {
    const all = teams.flatMap((t) => t.squad);
    setWorldLevel(all.reduce((s, p) => s + Math.max(...Object.values(p.stats)), 0) / all.length);
    for (const [h, a] of round) {
      const H = teams.find((t) => t.code === h), A = teams.find((t) => t.code === a);
      const m = playMatch(H, A, rng);
      const [g0, g1] = m.score;
      H.pts += g0 > g1 ? 3 : g0 === g1 ? 1 : 0;
      A.pts += g1 > g0 ? 3 : g0 === g1 ? 1 : 0;
      if (!H.squad.length !== !A.squad.length) {
        aiGames++;
        const aiSide = H.squad.length ? 1 : 0;
        if ((aiSide === 0 && g0 > g1) || (aiSide === 1 && g1 > g0)) aiWins++;
      }
      const pay = rewards(m, [H.squad, A.squad]);
      for (const p of [...H.squad, ...A.squad]) { p.coins += pay.get(p.handle) || 0; spend(p); }
      const injured = new Set(m.events.filter((e) => e.type === 'injury').map((e) => e.player));
      for (const p of [...H.squad, ...A.squad]) {
        if (p.injured) p.injured--;
        if (injured.has(p.handle)) p.injured = 1 + rng.int(4);
        const played = m.xi.flat().includes(p);
        p.fatigue = played ? Math.min(1, p.fatigue + 0.35) : Math.max(0, p.fatigue - 0.5);
      }
    }
  }
  const table = [...teams].sort((a, b) => b.pts - a.pts);
  champs[table[0].code] = (champs[table[0].code] || 0) + 1;
  const main = (t) => t.squad.length ? (t.squad.reduce((s, p) => s + Math.max(...Object.values(p.stats)), 0) / t.squad.length).toFixed(1) : '  AI';
  console.log(`   season ${season} (${fixtures.length} days): champion ${table[0].code} (${sizes[codes.indexOf(table[0].code)]} players)` +
    `, top 3 ${table.slice(0, 3).map((t) => t.code).join(' ')}, last ${table.at(-1).code}` +
    `, AI-only nations beat real-player nations in ${pct(aiWins, aiGames)} of games` +
    `, avg main stat: big ${main(teams[0])} small ${main(teams[10])}`);
}
console.log('   champions:', champs);
