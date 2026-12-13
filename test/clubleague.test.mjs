import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, snap, publicWorld } from '../engine/game.js';
import { playClubDay, isClubDay, pairClubs, clubTable } from '../engine/clubleague.js';

const POSS = ['GK', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD'];
function world(nClubs, size = 11) {
  const st = newState(); st.day = 8;
  for (let c = 0; c < nClubs; c++) {
    const id = `club${c}`; st.clubs[id] = { id, name: `Club ${c}`, logo: {}, open: true, captain: `p${c}_0`, members: [], createdDay: 1 };
    for (let i = 0; i < size; i++) { const h = `p${c}_${i}`; st.players[h] = { handle: h, nation: 'CZE', pos: POSS[i % 11], club: id, stats: { pace: 50 + c, shoot: 50, pass: 50, def: 50, gk: 50 }, fatigue: 0, injured: 0, coins: 0, diary: [], goals: 0, assists: 0, apps: 0, form: [], ordersDone: [] }; st.clubs[id].members.push(h); }
  }
  return st;
}
test('club days are Tue, Thu, Sat', () => {
  assert.equal(isClubDay('2026-12-15'), true); assert.equal(isClubDay('2026-12-16'), false); assert.equal(isClubDay('2026-12-17'), true);
  assert.equal(isClubDay('2026-12-19'), true); assert.equal(isClubDay('2026-12-13'), false);
});
test('club league: pairing, odd club rests, table adds up, same result twice', () => {
  const st = world(3); const T = { date: '2026-12-15', day: 9 };
  const r = playClubDay(st, T, snap, {}); assert.equal(r.fixtures.length, 1); assert.ok(r.rest);
  assert.equal(st.clubLeague.table[r.rest].Pts, 1);
  assert.equal(playClubDay(st, T, snap, {}), null);   // once per date
  const tab = clubTable(st); assert.equal(tab.reduce((s, x) => s + x.P, 0), 2);
  const again = world(3); const r2 = playClubDay(again, T, snap, {}); assert.deepEqual(r2.fixtures[0].score, r.fixtures[0].score);
  assert.equal(playClubDay(st, { date: '2026-12-16', day: 10 }, snap, {}), null);   // Wednesday
  assert.ok(st.players.p0_0.diary.length >= 1);
  assert.ok(publicWorld(st).clubLeague.table.length === 3);
});
test('club league: a club under 11 does not play; a rest does not repeat; no rematch in a row', () => {
  const st = world(2); st.clubs.club1.members.pop(); delete st.players.p1_10;
  assert.equal(playClubDay(st, { date: '2026-12-15', day: 9 }, snap, {}), null);
  const t = { a: { Pts: 3, rest: 1, last: null }, b: { Pts: 3, rest: 0, last: null }, c: { Pts: 0, rest: 0, last: null } };
  assert.equal(pairClubs(['a', 'b', 'c'], t, 'd').rest, 'c');
  const t2 = { a: { Pts: 3, rest: 0, last: 'b' }, b: { Pts: 3, rest: 0, last: 'a' }, c: { Pts: 1, rest: 0, last: 'd' }, d: { Pts: 1, rest: 0, last: 'c' } };
  const { pairs } = pairClubs(['a', 'b', 'c', 'd'], t2, 'x'); assert.ok(!pairs.some(([x, y]) => (x === 'a' && y === 'b') || (x === 'b' && y === 'a')));
});

test('club league: a 2-week season ends with promotion; coins and a fresh table', async () => {
  const { SEASON_DAYS } = await import('../engine/clubleague.js');
  const st = world(8); st.players.p0_0.coins = 0;
  const days = ['2026-12-15', '2026-12-17', '2026-12-19', '2026-12-22', '2026-12-24', '2026-12-26'];
  assert.equal(days.length, SEASON_DAYS);
  let last; days.forEach((d, i) => { last = playClubDay(st, { date: d, day: 9 + i }, snap, {}); });
  assert.ok(last.ended, 'season ended after 6 club days');
  const { champs, moves } = last.ended; assert.equal(moves.filter((m) => m[2]).length, 2);   // 2 up from League Two
  for (const [id, to] of moves) assert.equal(st.clubLeague.table[id].div, to);
  assert.equal(st.clubLeague.season, 2); assert.equal(st.clubLeague.days, 0);
  assert.ok(Object.values(st.clubLeague.table).every((t) => t.P === 0 && t.Pts === 0));   // a new table
  assert.ok(Object.values(st.players).some((p) => p.coins > 0));
  assert.equal(champs[0].div, 'two');
  const out = publicWorld(st).clubLeague; assert.equal(out.season, 2); assert.equal(out.table.filter((r) => r.div === 'one').length, 2);
  // next club day: two divisions play separately
  const r = playClubDay(st, { date: '2026-12-29', day: 16 }, snap, {}); assert.ok(r.fixtures.some((f) => f.div === 'one') && r.fixtures.some((f) => f.div === 'two'));
});

test('club league: a new club plays its debut right away on a normal day, an odd one waits for the next club', async () => {
  const { playClubsNow } = await import('../engine/clubleague.js');
  const st = world(3); const T = { date: '2026-12-13', day: 8 };   // a Sunday, no club day
  const r = playClubsNow(st, T, snap); assert.equal(r.fixtures.length, 1); assert.equal(playClubsNow(st, T, snap), null);   // the third club waits
  const waiting = Object.keys(st.clubs).find((id) => !st.clubLeague.table[id].ever);
  assert.ok(waiting);
  // a fourth club appears later the same day: it plays the waiting one at once
  Object.assign(st.clubs, world(4).clubs); for (const [h, p] of Object.entries(world(4).players)) if (!st.players[h]) st.players[h] = p;
  const r2 = playClubsNow(st, T, snap); assert.equal(r2.fixtures.length, 2);
  assert.equal(st.clubLeague.days, 0);   // a debut day is not a club day: the season does not advance
});
