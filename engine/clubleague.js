// Club league (docs/CLUBS.md, step 4). Clubs with at least CLUB_MIN players play on Tuesday, Thursday and Saturday (UTC).
// Swiss pairing by points; an odd club out rests and gets 1 point. The matches are played in the evening edition (settle),
// separate from the nations' slots: the nations' draw, seeds and results are not touched. Only state.clubLeague changes (plus a diary line).
import { playMatch, makeRng } from '../sim/match.js';
import { CLUB_MIN } from './clubs.js';

export const CLUB_DAYS = [2, 4, 6];   // UTC weekday: Tue, Thu, Sat
export const isClubDay = (date) => CLUB_DAYS.includes(new Date(`${date}T12:00:00Z`).getUTCDay());
const hash = (s) => [...s].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 2166136261);
const blank = () => ({ P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, Pts: 0, form: [], rest: 0, last: null });

export const readyClubs = (state) => Object.values(state.clubs || {}).filter((c) => c.members.filter((h) => state.players[h]).length >= CLUB_MIN);
export const clubTable = (state) => Object.entries(state.clubLeague?.table || {}).filter(([id]) => state.clubs?.[id])
  .map(([id, r]) => ({ id, ...r })).sort((x, y) => y.Pts - x.Pts || (y.GF - y.GA) - (x.GF - x.GA) || y.GF - x.GF || x.id.localeCompare(y.id));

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

// squads are frozen like a nation's lock: the club's members, as snap() gives them
export function playClubDay(state, T, snap, level) {
  if (!isClubDay(T.date)) return null;
  const L = state.clubLeague = state.clubLeague || { table: {}, rounds: [] };
  if (L.rounds.some((r) => r.date === T.date)) return null;
  const clubs = readyClubs(state); if (clubs.length < 2) return null;
  for (const c of clubs) L.table[c.id] = L.table[c.id] || blank();
  const { pairs, rest } = pairClubs(clubs.map((c) => c.id), L.table, T.date);
  const fixtures = [], squad = (c) => c.members.map((h) => state.players[h]).filter(Boolean).map(snap);
  pairs.forEach(([h, a], i) => {
    const ch = state.clubs[h], ca = state.clubs[a], seed = hash(`${T.date}:club:${h}:${a}`);
    const sh = squad(ch), sa = squad(ca);
    const m = playMatch({ code: sh[0].nation, subs: true, v2: true, v3: true, v4: true, squad: sh }, { code: sa[0].nation, subs: true, v2: true, v3: true, v4: true, squad: sa }, makeRng(seed));
    const goals = m.events.filter((e) => e.type === 'goal').map((e) => [e.minute, e.team, e.player, e.assist || null]);
    fixtures.push({ h, a, seed, score: m.score, goals, motm: m.motm, xi: m.xi.map((x) => x.filter((p) => !p.ai).map((p) => p.handle)) });
    const [g0, g1] = m.score;
    for (const [id, f, ag] of [[h, g0, g1], [a, g1, g0]]) {
      const t = L.table[id]; t.P++; t.GF += f; t.GA += ag; t.last = id === h ? a : h;
      if (f > ag) { t.W++; t.Pts += 3; t.form.push('W'); } else if (f === ag) { t.D++; t.Pts++; t.form.push('D'); } else { t.L++; t.form.push('L'); }
      t.form = t.form.slice(-10);
    }
    // a short diary line for the real players of both clubs (no coins, no stats: the national team stays the main job)
    [[ch, ca, g0, g1, 0], [ca, ch, g1, g0, 1]].forEach(([mine, opp, f, ag, ti]) => {
      const res = f > ag ? 'won' : f === ag ? 'drew' : 'lost';
      for (const h2 of mine.members) { const p = state.players[h2]; if (!p) continue; const played = fixtures.at(-1).xi[ti].includes(h2);
        const line = `Club match: ${mine.name} ${res} ${f}-${ag} against ${opp.name}${played ? '' : '. I was on the bench'}.`;
        const last = p.diary.at(-1); if (last && last[0] === T.day) last[1] += ` ${line}`; else p.diary.push([T.day, line]); }
    });
  });
  if (rest) { const t = L.table[rest]; t.Pts += 1; t.rest++; t.last = null; }
  L.rounds.push({ date: T.date, day: T.day, fixtures, rest });
  L.rounds = L.rounds.slice(-6);
  return { fixtures, rest };
}

// public view: the table and the last rounds (goal lists are kept short)
export const publicLeague = (state) => ({ table: clubTable(state).map((r) => ({ id: r.id, P: r.P, W: r.W, D: r.D, L: r.L, GF: r.GF, GA: r.GA, Pts: r.Pts, form: r.form, rest: r.rest })), rounds: (state.clubLeague?.rounds || []).slice(-3).map((r) => ({ date: r.date, rest: r.rest, fixtures: r.fixtures.map(({ h, a, score, goals, motm }) => ({ h, a, score, goals, motm })) })), days: CLUB_DAYS });
