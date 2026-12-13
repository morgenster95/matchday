// Club league (docs/CLUBS.md, step 4). Clubs with at least CLUB_MIN players play on Tuesday, Thursday and Saturday (UTC).
// Swiss pairing by points; an odd club out rests and gets 1 point. The matches are played in the evening edition (settle),
// separate from the nations' slots: the nations' draw, seeds and results are not touched. Only state.clubLeague changes (plus a diary line).
import { playMatch, makeRng, rewards } from '../sim/match.js';
import { CLUB_MIN } from './clubs.js';

export const CLUB_DAYS = [2, 4, 6];
export const SEASON_DAYS = 6;                       // a season = 6 club days = 2 weeks
export const DIVS = ['elite', 'one', 'two'];        // top to bottom; every new club starts in 'two'
export const DIV_NAME = { two: 'League Two', one: 'League One', elite: 'Elite League' };
export const MOVE = 2, MIN_DIV = 6;                 // 2 go up / 2 go down, only in a division with at least 6 clubs
export const PROMO_COINS = 30;   // UTC weekday: Tue, Thu, Sat
export const isClubDay = (date) => CLUB_DAYS.includes(new Date(`${date}T12:00:00Z`).getUTCDay());
const hash = (s) => [...s].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 2166136261);
const blank = (div = 'two') => ({ div, P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, Pts: 0, form: [], rest: 0, last: null });

export const readyClubs = (state) => Object.values(state.clubs || {}).filter((c) => c.members.filter((h) => state.players[h]).length >= CLUB_MIN);
export const clubTable = (state) => Object.entries(state.clubLeague?.table || {}).filter(([id]) => state.clubs?.[id])
  .map(([id, r]) => ({ id, ...r })).sort((x, y) => DIVS.indexOf(x.div || 'two') - DIVS.indexOf(y.div || 'two') || y.Pts - x.Pts || (y.GF - y.GA) - (x.GF - x.GA) || y.GF - x.GF || x.id.localeCompare(y.id));

// Swiss pairing: neighbours in the table, no immediate rematch if it can be avoided. Returns { pairs, rest }.
export function pairClubs(ids, table, date) {
  const rank = [...ids].sort((x, y) => (table[y]?.Pts || 0) - (table[x]?.Pts || 0) || ((table[y]?.GF || 0) - (table[y]?.GA || 0)) - ((table[x]?.GF || 0) - (table[x]?.GA || 0)) || hash(`${date}:${x}`) - hash(`${date}:${y}`));
  let rest = null;
  if (rank.length % 2) { const i = rank.map((id, k) => k).reverse().find((k) => !(table[rank[k]]?.rest)) ?? rank.length - 1; rest = rank.splice(i, 1)[0]; }
  const pairs = [];
  while (rank.length) {
    const a = rank.shift();
    let j = rank.findIndex((b) => table[a]?.last !== b && table[b]?.last !== a);
    if (j < 0 || (rank.length === 1)) j = 0;
    pairs.push([a, rank.splice(j, 1)[0]]);
  }
  return { pairs, rest };
}

const addDiary = (p, day, text) => { const last = p.diary.at(-1); if (last && last[0] === day) last[1] += ` ${text}`; else p.diary.push([day, text]); };

const league = (state) => { const L = state.clubLeague = state.clubLeague || { table: {}, rounds: [], season: 1, days: 0, seasons: [] }; L.season = L.season || 1; L.days = L.days || 0; L.seasons = L.seasons || []; return L; };
const roundOf = (L, T) => { let r = L.rounds.find((x) => x.date === T.date); if (!r) { r = { date: T.date, day: T.day, fixtures: [], rests: [], rest: null, played: [], closed: false }; L.rounds.push(r); L.rounds = L.rounds.slice(-6); } return r; };

// One match of the club league (frozen squads, like a nation's lock): result, table, coins, a diary line.
function playPair(state, T, snap, div, h, a, r) {
  const L = state.clubLeague, ch = state.clubs[h], ca = state.clubs[a], seed = hash(`${T.date}:club:${h}:${a}`);
  const squad = (c) => c.members.map((x) => state.players[x]).filter(Boolean).map((p) => ({ ...snap(p), league: div }));
  const sh = squad(ch), sa = squad(ca);
  const m = playMatch({ code: sh[0].nation, subs: true, v2: true, v3: true, v4: true, squad: sh }, { code: sa[0].nation, subs: true, v2: true, v3: true, v4: true, squad: sa }, makeRng(seed));
  const goals = m.events.filter((e) => e.type === 'goal').map((e) => [e.minute, e.team, e.player, e.assist || null]);
  const xi = m.xi.map((x) => x.filter((p) => !p.ai).map((p) => p.handle));
  r.fixtures.push({ div, h, a, seed, score: m.score, goals, motm: m.motm, xi }); r.played.push(h, a);
  const [g0, g1] = m.score;
  for (const [id, f, ag] of [[h, g0, g1], [a, g1, g0]]) {
    const t = L.table[id]; t.P++; t.ever = (t.ever || 0) + 1; t.GF += f; t.GA += ag; t.last = id === h ? a : h;
    if (f > ag) { t.W++; t.Pts += 3; t.form.push('W'); } else if (f === ag) { t.D++; t.Pts++; t.form.push('D'); } else { t.L++; t.form.push('L'); }
    t.form = t.form.slice(-10);
  }
  // coins: the same pay as a national match, times the division's multiplier (rewards uses p.league); a short diary line
  const pay = rewards({ score: m.score, events: m.events, motm: m.motm, xi: m.xi, stats: m.stats }, [sh, sa]);
  [[ch, ca, g0, g1, 0], [ca, ch, g1, g0, 1]].forEach(([mine, opp, f, ag, ti]) => {
    const res = f > ag ? 'won' : f === ag ? 'drew' : 'lost';
    for (const h2 of mine.members) { const p = state.players[h2]; if (!p) continue; const played = xi[ti].includes(h2), coins = pay.get(h2) || 0; p.coins = (p.coins || 0) + coins;
      addDiary(p, T.day, `Club match (${DIV_NAME[div]}): ${mine.name} ${res} ${f}-${ag} against ${opp.name}${played ? '' : '. I was on the bench'}. +${coins} coins.`); }
  });
}

// Called every loop step, matches are played as soon as there is an opponent (not only in the evening edition).
// Club days (Tue/Thu/Sat): every club that has not played today is paired. Other days: only clubs that have never played (their debut).
// Within a division: Swiss pairing by points. An odd club out waits for the next club that appears; at the end of a club day it rests (1 point).
export function playClubsNow(state, T, snap) {
  if (!T) return null;
  const L = league(state), clubs = readyClubs(state); if (clubs.length < 2) return null;
  for (const c of clubs) L.table[c.id] = L.table[c.id] || blank();
  const r = roundOf(L, T); if (r.closed) return null;
  const cd = isClubDay(T.date), eligible = clubs.filter((c) => !r.played.includes(c.id) && (cd || !L.table[c.id].ever));
  let n = 0;
  for (const div of DIVS) {
    const inDiv = eligible.filter((c) => (L.table[c.id].div || 'two') === div); if (inDiv.length < 2) continue;
    const { pairs } = pairClubs(inDiv.map((c) => c.id), L.table, T.date);   // pairClubs removes the resting one itself: it just waits
    for (const [h, a] of pairs) { playPair(state, T, snap, div, h, a, r); n++; }
  }
  return n ? r : null;
}

// the end of a club day (evening edition): the odd club out rests (1 point), the day counts for the season; a season ends after SEASON_DAYS club days
export function closeClubDay(state, T) {
  if (!isClubDay(T.date)) return null;
  const L = league(state), r = L.rounds.find((x) => x.date === T.date); if (!r || r.closed || !r.fixtures.length) return null;
  r.closed = true;
  for (const c of readyClubs(state)) if (!r.played.includes(c.id) && L.table[c.id]) { const t = L.table[c.id]; t.Pts += 1; t.rest++; t.last = null; r.rests.push(c.id); }
  r.rest = r.rests[0] || null;
  L.days++;
  const ended = L.days >= SEASON_DAYS ? endSeason(state, T) : null;
  return { fixtures: r.fixtures, rest: r.rest, ended };
}

// play + close in one call (tests, and the evening edition when nothing ran during the day)
export function playClubDay(state, T, snap) {
  if (!isClubDay(T.date)) return null;
  const L = league(state); if (L.rounds.some((x) => x.date === T.date && x.closed)) return null;
  playClubsNow(state, T, snap); return closeClubDay(state, T);
}

// the end of a 2-week season: the top 2 of a division go up, the bottom 2 of the divisions above go down (only where a division has 6+ clubs); the table starts again
export function endSeason(state, T) {
  const L = state.clubLeague, ids = (div) => clubTable(state).filter((r) => (r.div || 'two') === div).map((r) => r.id);
  const moves = [], size = Object.fromEntries(DIVS.map((d) => [d, ids(d).length]));
  for (const [div, up] of [['two', 'one'], ['one', 'elite']]) if (size[div] >= MIN_DIV) ids(div).slice(0, MOVE).forEach((id) => moves.push([id, up, true]));
  for (const [div, down] of [['elite', 'one'], ['one', 'two']]) if (size[div] >= MIN_DIV) ids(div).slice(-MOVE).forEach((id) => moves.push([id, down, false]));
  const champs = DIVS.filter((d) => size[d]).map((d) => ({ div: d, club: ids(d)[0], table: clubTable(state).filter((r) => (r.div || 'two') === d).map((r) => [r.id, r.Pts]) }));
  L.seasons.push({ season: L.season, date: T.date, champs }); L.seasons = L.seasons.slice(-10);
  for (const [id, to, up] of moves) {
    const c = state.clubs[id], t = L.table[id]; if (!c || !t) continue; t.div = to;
    for (const h of c.members) { const p = state.players[h]; if (!p) continue; if (up) p.coins = (p.coins || 0) + PROMO_COINS; addDiary(p, T.day, up ? `${c.name} won promotion to ${DIV_NAME[to]}! +${PROMO_COINS} coins.` : `${c.name} was relegated to ${DIV_NAME[to]}. We come back stronger.`); }
  }
  for (const id of Object.keys(L.table)) { const t = L.table[id]; L.table[id] = { ...blank(t.div || 'two'), div: t.div || 'two', ever: t.ever || 0 }; }
  L.season++; L.days = 0;
  return { champs, moves };
}

// public view: the table and the last rounds (goal lists are kept short)
export const publicLeague = (state) => { const L = state.clubLeague || {}; return { season: L.season || 1, days: CLUB_DAYS, seasonLen: SEASON_DAYS, played: L.days || 0, move: MOVE, minDiv: MIN_DIV,
  table: clubTable(state).map((r) => ({ id: r.id, div: r.div || 'two', P: r.P, W: r.W, D: r.D, L: r.L, GF: r.GF, GA: r.GA, Pts: r.Pts, form: r.form, rest: r.rest })),
  rounds: (L.rounds || []).filter((r) => r.fixtures.length).slice(-3).map((r) => ({ date: r.date, rest: r.rest, fixtures: r.fixtures.map(({ div, h, a, score, goals, motm }) => ({ div, h, a, score, goals, motm })) })),
  seasons: (L.seasons || []).slice(-3) }; };
