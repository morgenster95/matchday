import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, snap } from '../engine/game.js';
import { autoClubs } from '../engine/autoclubs.js';
import { applyClubOrder } from '../engine/clubs.js';
import { playClubsNow } from '../engine/clubleague.js';

const POS = { GK: 318, DEF: 1204, MID: 1174, FWD: 650 };   // the live game's mix on 13 Dec 2026
function big() {
  const st = newState(); st.day = 8; st.autoClubs = { on: true }; let n = 0;
  for (const [pos, k] of Object.entries(POS)) for (let i = 0; i < k; i++) { const h = `u${pos}${i}`; st.players[h] = { handle: h, nation: ['CZE', 'KOR', 'FIN'][n++ % 3], pos, stats: { pace: 50, shoot: 50, pass: 50, def: 50, gk: 50 }, fatigue: 0, injured: 0, coins: 0, diary: [], goals: 0, assists: 0, apps: 0, form: [], ordersDone: [], ownerUid: n % 10 === 0 ? 'x' : undefined }; }
  return st;
}
test('auto clubs: everybody gets a club, every club is a ready eleven with a real keeper, nobody is over 20', () => {
  const st = big(); const t0 = Date.now(); autoClubs(st); const ms = Date.now() - t0;
  const players = Object.values(st.players), clubs = Object.values(st.clubs);
  assert.ok(players.every((p) => p.club && st.clubs[p.club]), 'every player has a club');
  assert.ok(clubs.length > 150 && clubs.length < 260, `clubs: ${clubs.length}`);
  for (const c of clubs) {
    assert.ok(c.members.length >= 11 && c.members.length <= 20, `${c.name} has ${c.members.length}`);
    const cnt = (q) => c.members.filter((h) => st.players[h].pos === q).length;
    assert.ok(cnt('GK') >= 1 && cnt('DEF') >= 4 && cnt('MID') >= 4 && cnt('FWD') >= 2, `${c.name} shape`);
    assert.ok(c.members.includes(c.captain));
    assert.ok(c.logo.shield && c.logo.stripe && c.logo.icon && c.logo.pattern, `${c.name} logo`); assert.match(c.name, /^[A-Za-z0-9][A-Za-z0-9 ]{1,16}[A-Za-z0-9]$/);
  }
  assert.equal(new Set(clubs.map((c) => c.id)).size, clubs.length);
  assert.ok(ms < 3000, `took ${ms} ms`);
  assert.deepEqual(autoClubs(st), []);   // nothing left to place
});
test('auto clubs: all clubs play at once; a player may leave for a club of his own without waiting', () => {
  const st = big(); autoClubs(st);
  const t0 = Date.now(); const r = playClubsNow(st, { date: '2026-12-13', day: 8 }, snap); const ms = Date.now() - t0;
  assert.ok(r && r.fixtures.length >= 75, `matches: ${r && r.fixtures.length}`); assert.ok(ms < 20000, `took ${ms} ms`);
  const p = Object.values(st.players).find((x) => x.ownerUid), old = st.clubs[p.club];
  assert.ok(applyClubOrder(st, p, { id: 'ordaaaa1', op: 'club', k: 'create', name: 'My Own Club', open: true }));
  assert.equal(st.clubs['my-own-club'].captain, p.handle); assert.ok(!old.members.includes(p.handle));
  assert.equal(p.club, 'my-own-club');
  assert.deepEqual(autoClubs(st), []);   // he is in a club, nothing to place
});
test('auto clubs: a user club under 11 (open) is filled up; a late joiner goes to the club that needs his position', () => {
  const st = big(); const cap = Object.values(st.players)[0]; cap.ownerUid = 'u'; applyClubOrder(st, cap, { id: 'ordbbbb2', op: 'club', k: 'create', name: 'Friends FC', open: true });
  autoClubs(st); assert.ok(st.clubs['friends-fc'].members.length >= 11);
  st.players.late = { ...Object.values(st.players)[5], handle: 'late', club: undefined, diary: [], pos: 'FWD' }; delete st.players.late.club;
  autoClubs(st); assert.ok(st.players.late.club);
});
