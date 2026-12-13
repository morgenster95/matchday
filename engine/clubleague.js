// Club league (docs/CLUBS.md, step 4). Clubs with at least CLUB_MIN players play on Tuesday, Thursday and Saturday (UTC).
// Swiss pairing by points; an odd club out rests and gets 1 point. The matches are played in the evening edition (settle),
// separate from the nations' slots: the nations' draw, seeds and results are not touched. Only state.clubLeague changes (plus a diary line).
import { playMatch, makeRng, rewards, WORLD } from '../sim/match.js';
import { CLUB_MIN } from './clubs.js';

export const CLUB_DAYS = [2, 4, 6];
export const SEASON_DAYS = 6;                       // a season = 6 club days = 2 weeks
export const DIVS = ['elite', 'one', 'two'];        // top to bottom; every new club starts in 'two'
export const DIV_NAME = { two: 'League Two', one: 'League One', elite: 'Elite League' };
export const MOVE = 2, UP_AVG = 2, DOWN_AVG = 0.6, MIN_DIV = 6, MIN_P = 3;      // every club above UP_AVG points per match goes up, every club below DOWN_AVG goes down (at most half of a division each way)
const _old = 0;      // MIN_P: a club needs 3 played matches (a rest counts) in the season to be promoted or relegated                 // 2 go up / 2 go down, only in a division with at least 6 clubs
export const PROMO_COINS = 30;
export const DEBUT_MIN = 30, LOCK_MIN = 5, MATCH_MIN = 28, ANNOUNCE_MIN = 10, CLUB_HOUR = 17;   // a club match kicks off 30 min after both clubs have 11 players (at the earliest 10 min after the pairing, so people can be told); regular club days from 17:00 UTC   // UTC weekday: Tue, Thu, Sat
export const isClubDay = (date) => CLUB_DAYS.includes(new Date(`${date}T12:00:00Z`).getUTCDay());
const hash = (s) => [...s].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 2166136261);
const blank = (div = 'two') => ({ div, P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, Pts: 0, form: [], rest: 0, last: null });

// ready = 11 real players and at least one goalkeeper (no computer stand-in in goal)
// the table is ordered by points per match (a club that joined late, or lost a match to a cancelled fixture, is not punished for fewer matches)
export const avg = (r) => (r.P ? r.Pts / r.P : 0), gdm = (r) => (r.P ? (r.GF - r.GA) / r.P : 0);
export const readyClubs = (state) => Object.values(state.clubs || {}).filter((c) => { const m = c.members.map((h) => state.players[h]).filter(Boolean); return m.length >= CLUB_MIN && m.some((p) => p.pos === 'GK'); });
export const clubTable = (state) => Object.entries(state.clubLeague?.table || {}).filter(([id]) => state.clubs?.[id])
  .map(([id, r]) => ({ id, ...r })).sort((x, y) => DIVS.indexOf(x.div || 'two') - DIVS.indexOf(y.div || 'two') || avg(y) - avg(x) || gdm(y) - gdm(x) || y.GF - x.GF || x.id.localeCompare(y.id));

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

const dkey = (ms) => new Date(ms).toISOString().slice(0, 10);
const activeOf = (L) => (L.fixtures = L.fixtures || []);

// A club is READY from the moment it has 11 players (readyAt); it is not ready any more when it drops below 11. Called every loop step.
export function markReady(state, nowMs) {
  const L = league(state), ready = new Set(readyClubs(state).map((c) => c.id));
  for (const c of Object.values(state.clubs || {})) { const t = L.ready = L.ready || {}; if (ready.has(c.id)) { if (!t[c.id]) t[c.id] = nowMs; } else delete t[c.id]; }
  for (const id of Object.keys(L.ready || {})) if (!state.clubs?.[id]) delete L.ready[id];
}

// Pairing (every loop step): clubs of a division that have no match scheduled are paired by points; the match is announced right away and kicks off
// 30 minutes after both clubs had 11 players. Club days (Tue/Thu/Sat): once per club per day. Other days: only a club that has never played (its debut).
// An odd club out waits for the next club that appears.
export function scheduleClubs(state, T, nowMs) {
  const L = league(state), clubs = readyClubs(state); if (clubs.length < 2) return [];
  for (const c of clubs) L.table[c.id] = L.table[c.id] || blank();
  const date = dkey(nowMs), cd = isClubDay(date), act = activeOf(L), out = [];
  const today = (id) => act.some((f) => (f.h === id || f.a === id) && dkey(f.ko) === date) || L.rounds.some((r) => r.date === date && r.played.includes(id));
  const busy = (id) => act.some((f) => (f.h === id || f.a === id) && !f.fin);
  const eligible = clubs.filter((c) => !busy(c.id) && L.table[c.id].P < SEASON_DAYS + 1 && (cd ? !today(c.id) : !L.table[c.id].ever && !today(c.id)));
  for (const div of DIVS) {
    const inDiv = eligible.filter((c) => (L.table[c.id].div || 'two') === div); if (inDiv.length < 2) continue;
    const { pairs } = pairClubs(inDiv.map((c) => c.id), L.table, date);
    for (const [h, a] of pairs) {
      const debut = !L.table[h].ever || !L.table[a].ever, rd = Math.max(L.ready?.[h] || nowMs, L.ready?.[a] || nowMs);
      let ko;
      if (debut) ko = Math.max(rd + DEBUT_MIN * 60000, nowMs + ANNOUNCE_MIN * 60000);
      else { const n = act.filter((f) => dkey(f.ko) === date).length; ko = Math.max(nowMs + DEBUT_MIN * 60000, Date.parse(`${date}T${String(CLUB_HOUR).padStart(2, '0')}:00:00Z`) + (n % 6) * 10 * 60000); }
      ko = Math.ceil(ko / 60000) * 60000;
      const f = { id: `${date}:${h}:${a}`, div, h, a, ko, seed: hash(`${date}:club:${h}:${a}`), lock: null, fin: false };
      act.push(f); out.push(f);
    }
  }
  return out;
}

// the match of a fixture, from its frozen squads (the web replays exactly this)
export function replayClub(f) {
  WORLD.reserve = f.lock.level.reserve; WORLD.aiOnly = f.lock.level.aiOnly;
  const cp = (s) => s.map((p) => ({ ...p, stats: { ...p.stats } }));
  return playMatch({ code: '~' + f.h, subs: true, v2: true, v3: true, v4: true, squad: cp(f.lock.squads[0]) }, { code: '~' + f.a, subs: true, v2: true, v3: true, v4: true, squad: cp(f.lock.squads[1]) }, makeRng(f.seed));
}

// the end of a match: table, coins, diary (rewards pays like a national match times the division's multiplier)
function finish(state, T, f) {
  const L = state.clubLeague, ch = state.clubs[f.h], ca = state.clubs[f.a], m = replayClub(f); f.fin = true;
  const xi = m.xi.map((x) => x.filter((p) => !p.ai).map((p) => p.handle)), goals = m.events.filter((e) => e.type === 'goal').map((e) => [e.minute, e.team, e.player, e.assist || null]);
  f.result = { score: m.score, motm: m.motm, xi, goals };
  const r = L.rounds.find((x) => x.date === dkey(f.ko)) || (L.rounds.push({ date: dkey(f.ko), day: T ? T.day : 0, fixtures: [], rests: [], rest: null, played: [], closed: false }), L.rounds.at(-1));
  L.rounds = L.rounds.slice(-6); r.fixtures.push({ div: f.div, h: f.h, a: f.a, score: m.score, goals, motm: m.motm }); r.played.push(f.h, f.a);
  if (!ch || !ca) return;
  const [g0, g1] = m.score;
  for (const [id, fo, ag] of [[f.h, g0, g1], [f.a, g1, g0]]) {
    const t = L.table[id]; if (!t) continue; t.P++; t.ever = (t.ever || 0) + 1; t.GF += fo; t.GA += ag; t.last = id === f.h ? f.a : f.h;
    if (fo > ag) { t.W++; t.Pts += 3; t.form.push('W'); } else if (fo === ag) { t.D++; t.Pts++; t.form.push('D'); } else { t.L++; t.form.push('L'); }
    t.form = t.form.slice(-10);
  }
  const pay = rewards({ score: m.score, events: m.events, motm: m.motm, xi: m.xi, stats: m.stats }, f.lock.squads.map((s) => s.map((p) => ({ ...p, league: f.div }))));
  const day = T ? T.day : state.day;
  [[ch, ca, g0, g1, 0], [ca, ch, g1, g0, 1]].forEach(([mine, opp, fo, ag, ti]) => {
    const res = fo > ag ? 'won' : fo === ag ? 'drew' : 'lost';
    for (const h2 of mine.members) { const p = state.players[h2]; if (!p) continue; const coins = pay.get(h2) || 0; if (!f.lock.squads[ti].some((s) => s.handle === h2)) continue; p.coins = (p.coins || 0) + coins;
      addDiary(p, day, `Club match (${DIV_NAME[f.div]}): ${mine.name} ${res} ${fo}-${ag} against ${opp.name}${xi[ti].includes(h2) ? '' : '. I was on the bench'}. +${coins} coins.`); }
  });
}

// Every loop step: lock (squads frozen, 5 min before kick-off) and finish (28 min after kick-off) the scheduled club matches; old ones are dropped after 3 hours.
export function advanceClubs(state, T, nowMs, snap, level) {
  const L = league(state), act = activeOf(L), out = [];
  for (const f of act) {
    if (!f.lock && nowMs >= f.ko - LOCK_MIN * 60000) {
      const ch = state.clubs[f.h], ca = state.clubs[f.a];
      if (!ch || !ca || readyClubs(state).filter((c) => c.id === f.h || c.id === f.a).length < 2) { f.void = true; continue; }   // a club fell under 11 players: the match is cancelled
      const sq = (c) => c.members.map((x) => state.players[x]).filter(Boolean).map(snap);
      f.lock = { at: new Date(nowMs).toISOString(), level: { reserve: level.reserve, aiOnly: level.aiOnly }, squads: [sq(ch), sq(ca)] };
    }
    if (f.lock && !f.fin && nowMs >= f.ko + MATCH_MIN * 60000) { finish(state, T, f); out.push(f); }
  }
  L.fixtures = act.filter((f) => !f.void && nowMs < f.ko + 3 * 3600e3);
  return out;
}

// the end of a club day (evening edition): the odd club out rests (1 point), the day counts for the season; a season ends after SEASON_DAYS club days
export function closeClubDay(state, T) {
  if (!isClubDay(T.date)) return null;
  const L = league(state), r = L.rounds.find((x) => x.date === T.date); if (!r || r.closed || !r.fixtures.length) return null;
  r.closed = true;
  const sched = (id) => activeOf(L).some((f) => (f.h === id || f.a === id) && dkey(f.ko) === T.date && !f.void);
  for (const c of readyClubs(state)) if (!r.played.includes(c.id) && !sched(c.id) && L.table[c.id]) { const t = L.table[c.id]; t.P++; t.Pts += 1; t.rest++; t.last = null; r.rests.push(c.id); }
  r.rest = r.rests[0] || null;
  L.days++;
  const ended = L.days >= SEASON_DAYS ? endSeason(state, T) : null;
  return { fixtures: r.fixtures, rest: r.rest, ended };
}

// the end of a 2-week season: the top 2 of a division go up, the bottom 2 of the divisions above go down (only where a division has 6+ clubs); the table starts again
export function endSeason(state, T) {
  const L = state.clubLeague, ids = (div) => clubTable(state).filter((r) => (r.div || 'two') === div && r.P >= MIN_P).map((r) => r.id);
  const rowOf = (id) => clubTable(state).find((r) => r.id === id), cap = (a) => Math.max(1, Math.floor(a.length / 2));
  const upIds = (a) => a.filter((id) => avg(rowOf(id)) >= UP_AVG).slice(0, cap(a)), downIds = (a) => a.filter((id) => avg(rowOf(id)) <= DOWN_AVG).slice(-cap(a));
  const moves = [], size = Object.fromEntries(DIVS.map((d) => [d, ids(d).length]));
  for (const [div, up] of [['two', 'one'], ['one', 'elite']]) if (size[div] >= MIN_DIV) upIds(ids(div)).forEach((id) => moves.push([id, up, true]));
  for (const [div, down] of [['elite', 'one'], ['one', 'two']]) if (size[div] >= MIN_DIV) downIds(ids(div)).forEach((id) => moves.push([id, down, false]));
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
export const publicLeague = (state) => { const L = state.clubLeague || {}; return { season: L.season || 1, days: CLUB_DAYS, seasonLen: SEASON_DAYS, played: L.days || 0, move: MOVE, upAvg: UP_AVG, downAvg: DOWN_AVG, minDiv: MIN_DIV,
  table: clubTable(state).map((r) => ({ id: r.id, div: r.div || 'two', avg: +avg(r).toFixed(2), P: r.P, W: r.W, D: r.D, L: r.L, GF: r.GF, GA: r.GA, Pts: r.Pts, form: r.form, rest: r.rest })),
  rounds: (L.rounds || []).filter((r) => r.fixtures.length).slice(-1).map((r) => ({ date: r.date, rest: r.rest, fixtures: r.fixtures.map(({ div, h, a, score }) => ({ div, h, a, score })) })),
  // the scheduled, live and just finished club matches: the web shows the countdown and replays a locked one from its frozen squads (same seed, same match)
  fixtures: (L.fixtures || []).filter((f) => !f.void).map((f) => ({ id: f.id, div: f.div, h: f.h, a: f.a, ko: f.ko, seed: f.seed, fin: !!f.fin, lock: f.lock || null, score: f.result ? f.result.score : null })),
  seasons: (L.seasons || []).slice(-3) }; };
