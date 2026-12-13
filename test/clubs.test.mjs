import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, publicWorld, applyOrders } from '../engine/game.js';
import { clubOf, CLUB_MAX } from '../engine/clubs.js';

const mk = (st, handle, pos = 'MID') => { st.players[handle] = { handle, nation: 'CZE', pos, ownerUid: 'u_' + handle, stats: { pace: 50, shoot: 50, pass: 50, def: 50, gk: 20 }, coins: 0, diary: [], goals: 0, assists: 0, apps: 0, form: [], ordersDone: [] }; return st.players[handle]; };
let n = 0;
const ord = (k, extra = {}) => ({ id: `o${++n}abcd`, op: 'club', k, ...extra });
const send = (st, h, ...os) => applyOrders(st, h, 'u_' + h, os);

test('clubs: create, join (open and invite only), kick, armband, leave', () => {
  const st = newState(); st.day = 5;
  for (const h of ['cap', 'a', 'b', 'c']) mk(st, h);
  assert.equal(send(st, 'cap', ord('create', { name: 'Harbour Hawks', open: false, code: 'HAWK-7Q2K', shield: '#2c63d6', stripe: '#ffd84a', icon: 'star' })), 1);
  const c = clubOf(st, st.players.cap); assert.ok(c); assert.equal(c.captain, 'cap'); assert.equal(c.open, false);
  // bad names and duplicates are refused
  mk(st, 'x'); send(st, 'x', ord('create', { name: 'harbour hawks' })); assert.equal(st.players.x.club, undefined);
  send(st, 'x', ord('create', { name: 'Fuck FC' })); assert.equal(st.players.x.club, undefined);
  // invite only: wrong code refused, right code joins
  send(st, 'a', ord('join', { club: c.id, code: 'WRONG-CODE' })); assert.equal(st.players.a.club, undefined);
  send(st, 'a', ord('join', { club: c.id, code: 'HAWK-7Q2K' })); assert.equal(st.players.a.club, c.id);
  // the same order id never counts twice
  const o = ord('join', { club: c.id, code: 'HAWK-7Q2K' }); send(st, 'b', o, o); assert.equal(c.members.length, 3);
  // open it: anyone joins
  send(st, 'cap', ord('set', { open: true })); send(st, 'c', ord('join', { club: c.id })); assert.equal(c.members.length, 4);
  // the public data never has the code hash
  const pub = publicWorld(st).clubs[0]; assert.equal(pub.codeHash, undefined); assert.equal(pub.members.length, 4);
  // only the captain kicks; the kicked player is out and the club keeps going
  send(st, 'a', ord('kick', { target: 'b' })); assert.equal(st.players.b.club, c.id);
  send(st, 'cap', ord('kick', { target: 'b' })); assert.equal(st.players.b.club, undefined); assert.equal(c.members.length, 3);
  // the captain cannot leave before passing the armband; passing it works only to a member
  send(st, 'cap', ord('leave')); assert.equal(st.players.cap.club, c.id);
  send(st, 'cap', ord('armband', { target: 'x' })); assert.equal(c.captain, 'cap');
  send(st, 'cap', ord('armband', { target: 'a' })); assert.equal(c.captain, 'a');
  send(st, 'cap', ord('leave')); assert.equal(st.players.cap.club, undefined);
  // 7 days before the next club
  send(st, 'cap', ord('join', { club: c.id })); assert.equal(st.players.cap.club, undefined);
  st.day += 7; send(st, 'cap', ord('join', { club: c.id })); assert.equal(st.players.cap.club, c.id);
});

test('clubs: at most 20 players, auto join picks the club that needs the position, last one out ends the club', () => {
  const st = newState(); st.day = 5;
  mk(st, 'cap', 'GK'); send(st, 'cap', ord('create', { name: 'Full FC' }));
  for (let i = 0; i < CLUB_MAX - 1; i++) { mk(st, `p${i}`, 'DEF'); send(st, `p${i}`, ord('join', { club: 'full-fc' })); }
  assert.equal(st.clubs['full-fc'].members.length, CLUB_MAX);
  mk(st, 'late'); send(st, 'late', ord('join', { club: 'full-fc' })); assert.equal(st.players.late.club, undefined);
  mk(st, 'cap2', 'GK'); send(st, 'cap2', ord('create', { name: 'Second FC' })); mk(st, 'g1', 'GK'); send(st, 'g1', ord('join', { club: 'second-fc' }));
  mk(st, 'fwd', 'FWD'); send(st, 'fwd', ord('auto')); assert.equal(st.players.fwd.club, 'second-fc', 'the only open club with a free spot');
  mk(st, 'solo'); send(st, 'solo', ord('create', { name: 'Solo United' })); send(st, 'solo', ord('leave')); assert.equal(st.clubs['solo-united'], undefined);
});
