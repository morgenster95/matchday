import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, snap, publicWorld } from '../engine/game.js';
import { isClubDay, pairClubs, clubTable, markReady, scheduleClubs, advanceClubs, closeClubDay, DEBUT_MIN, SEASON_DAYS, replayClub } from '../engine/clubleague.js';

const POSS = ['GK', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD'];
function world(nClubs, size = 11) {
  const st = newState(); st.day = 8;
  for (let c = 0; c < nClubs; c++) addClub(st, c, size);
  return st;
}
function addClub(st, c, size = 11) {
  const id = `club${c}`; st.clubs[id] = { id, name: `Club ${c}`, logo: {}, open: true, captain: `p${c}_0`, members: [], createdDay: 1 };
  for (let i = 0; i < size; i++) { const h = `p${c}_${i}`; st.players[h] = { handle: h, nation: 'CZE', pos: POSS[i % 11], club: id, stats: { pace: 50 + c, shoot: 50, pass: 50, def: 50, gk: 50 }, fatigue: 0, injured: 0, coins: 0, diary: [], goals: 0, assists: 0, apps: 0, form: [], ordersDone: [] }; st.clubs[id].members.push(h); }
}
const LEVEL = { reserve: 46, aiOnly: 41 }, MIN = 60000;
// one loop step at time `ms`
const tick = (st, ms) => { const T = { day: st.day, date: new Date(ms).toISOString().slice(0, 10) }; markReady(st, ms); const sch = scheduleClubs(st, T, ms); const fin = advanceClubs(st, T, ms, snap, LEVEL); return { sch, fin }; };
const at = (s) => Date.parse(s);

test('club days are Tue, Thu, Sat', () => {
  assert.equal(isClubDay('2026-12-15'), true); assert.equal(isClubDay('2026-12-16'), false); assert.equal(isClubDay('2026-12-17'), true);
  assert.equal(isClubDay('2026-12-19'), true); assert.equal(isClubDay('2026-12-13'), false);
});
test('a debut: announced at once, kicks off 30 min after both clubs have 11 players, locked 5 min before, finished 28 min after', () => {
  const st = world(2), t0 = at('2026-12-13T12:00:00Z');   // a Sunday
  const { sch } = tick(st, t0); assert.equal(sch.length, 1);
  const f = sch[0]; assert.equal(f.ko, t0 + DEBUT_MIN * MIN, 'kick-off 30 min after the 11th player');
  assert.equal(tick(st, t0 + 5 * MIN).fin.length, 0); assert.equal(st.clubLeague.fixtures[0].lock, null);
  tick(st, f.ko - 4 * MIN); assert.ok(st.clubLeague.fixtures[0].lock, 'squads are frozen 5 min before');
  assert.equal(tick(st, f.ko + 10 * MIN).fin.length, 0); assert.equal(clubTable(st).reduce((s, x) => s + x.P, 0), 0, 'nothing counts before the end');
  const done = tick(st, f.ko + 29 * MIN).fin; assert.equal(done.length, 1); assert.equal(clubTable(st).reduce((s, x) => s + x.P, 0), 2);
  assert.ok(st.players.p0_0.diary.length >= 1 && Object.values(st.players).some((p) => p.coins > 0));
  assert.deepEqual(replayClub(f).score, f.result.score, 'the web replays the same match');
  assert.equal(tick(st, f.ko + 40 * MIN).sch.length, 0);   // no second match on a normal day
  assert.ok(publicWorld(st).clubLeague.fixtures.length === 1);
});
test('an odd club waits; the one that appears later is paired and kicks off 30 min after the last 11th player', () => {
  const st = world(3), t0 = at('2026-12-13T12:00:00Z');
  assert.equal(tick(st, t0).sch.length, 1);
  const t1 = t0 + 50 * MIN; addClub(st, 3); const { sch } = tick(st, t1); assert.equal(sch.length, 1);
  assert.equal(sch[0].ko, t1 + DEBUT_MIN * MIN);
});
test('a club under 11 does not play and a cancelled match is dropped', () => {
  const st = world(2); st.clubs.club1.members.pop(); delete st.players.p1_10;
  assert.equal(tick(st, at('2026-12-13T12:00:00Z')).sch.length, 0);
  const st2 = world(2), t0 = at('2026-12-13T12:00:00Z'); tick(st2, t0);
  st2.clubs.club1.members.pop(); delete st2.players.p1_10;   // somebody leaves before the lock
  tick(st2, t0 + 28 * MIN); assert.equal(st2.clubLeague.fixtures.length, 0);
});
test('pairing: rest does not repeat, no rematch in a row', () => {
  const t = { a: { Pts: 3, rest: 1, last: null }, b: { Pts: 3, rest: 0, last: null }, c: { Pts: 0, rest: 0, last: null } };
  assert.equal(pairClubs(['a', 'b', 'c'], t, 'd').rest, 'c');
  const t2 = { a: { Pts: 3, rest: 0, last: 'b' }, b: { Pts: 3, rest: 0, last: 'a' }, c: { Pts: 1, rest: 0, last: 'd' }, d: { Pts: 1, rest: 0, last: 'c' } };
  const { pairs } = pairClubs(['a', 'b', 'c', 'd'], t2, 'x'); assert.ok(!pairs.some(([x, y]) => (x === 'a' && y === 'b') || (x === 'b' && y === 'a')));
});
test('a 2-week season: 6 club days, then promotion, a fresh table, two divisions', () => {
  const st = world(8), days = ['2026-12-15', '2026-12-17', '2026-12-19', '2026-12-22', '2026-12-24', '2026-12-26'];
  assert.equal(days.length, SEASON_DAYS); let ended;
  tick(st, at('2026-12-14T10:00:00Z'));   // everybody ready, debuts on a normal day
  tick(st, at('2026-12-14T10:40:00Z')); tick(st, at('2026-12-14T11:20:00Z')); tick(st, at('2026-12-14T11:45:00Z'));
  days.forEach((d) => { const t = at(`${d}T00:05:00Z`); tick(st, t); for (let m = 0; m < 24 * 60; m += 5) tick(st, t + m * MIN); const T = { day: 9, date: d }; const r = closeClubDay(st, T); if (r && r.ended) ended = r.ended; });
  assert.ok(ended, 'season ended after 6 club days'); assert.equal(ended.moves.filter((m) => m[2]).length, 2);
  for (const [id, to] of ended.moves) assert.equal(st.clubLeague.table[id].div, to);
  assert.equal(st.clubLeague.season, 2); assert.equal(st.clubLeague.days, 0);
  assert.ok(Object.values(st.clubLeague.table).every((t) => t.P === 0 && t.Pts === 0));
  assert.equal(publicWorld(st).clubLeague.table.filter((r) => r.div === 'one').length, 2);
});

test('fairness: with an odd number of clubs everybody has played the same number of matches (a rest counts), the table goes by points per match', () => {
  const st = world(5); tick(st, at('2026-12-14T10:00:00Z'));
  for (const d of ['2026-12-15', '2026-12-17', '2026-12-19', '2026-12-22']) { const t = at(`${d}T00:05:00Z`); tick(st, t); for (let m = 0; m < 24 * 60; m += 5) tick(st, t + m * MIN); closeClubDay(st, { day: 9, date: d }); }
  const P = Object.values(st.clubLeague.table).map((r) => r.P), spread = Math.max(...P) - Math.min(...P);
  assert.ok(spread <= 1, `matches per club: ${P}`);
  const tab = publicWorld(st).clubLeague.table; for (let i = 1; i < tab.length; i++) assert.ok(tab[i - 1].avg >= tab[i].avg, 'ordered by points per match');
});

test('promotion by points threshold, not a fixed two', async () => {
  const { UP_AVG, DOWN_AVG } = await import('../engine/clubleague.js');
  assert.equal(UP_AVG, 2); assert.equal(DOWN_AVG, 0.6);
});
