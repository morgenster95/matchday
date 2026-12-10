// node --test: game core (comments -> players, matchdays, web replay = bot result)
import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, applyComment, step, replay, publicWorld, CODES } from '../engine/game.js';
import { NATIONS } from '../sim/match.js';

const T0 = Date.parse('2026-12-11T09:00:00Z');
let n = 0;
const com = (user, text, at = T0, mediaId = 'post') => ({ id: `c${++n}`, username: user, userId: `u_${user}`, text, mediaId, timestamp: new Date(at).toISOString() });

test('comments: enlist, ask, train, switch', () => {
  const st = newState();
  step(st, T0);
  assert.equal(applyComment(st, com('anna', 'Brazil!! 🇧🇷')).type, 'enlist');
  assert.equal(st.players.anna.nation, 'BRA');
  assert.equal(applyComment(st, com('bob', 'Brazil vs Argentina tonight')).type, 'ask');
  assert.equal(st.players.bob, undefined);
  assert.equal(applyComment(st, com('cid', 'hello')), null);
  assert.equal(applyComment(st, com('anna', 'TRAIN')), null, 'TRAIN outside a training post is ignored');
  st.trainPosts.push('trainpost');
  assert.equal(applyComment(st, com('anna', 'TRAIN', T0, 'trainpost')).type, 'train');
  assert.equal(applyComment(st, com('anna', 'train', T0, 'trainpost')).type, 'trained');
  assert.equal(applyComment(st, com('anna', 'actually Czechia striker')).type, 'switch');
  assert.equal(st.players.anna.nation, 'CZE');
  assert.equal(st.players.anna.pos, 'FWD');
  assert.equal(applyComment(st, com('anna', 'no, Spain')), null, 'only one free switch');
  const c = com('dan', 'England'); applyComment(st, c);
  assert.equal(applyComment(st, c), null, 'same comment twice is ignored');
});

test('three matchdays: locks, evening edition, web replay gives the same result', () => {
  const st = newState();
  for (let t = T0; t < T0 + 3 * 86400e3; t += 5 * 60e3) {
    step(st, t);
    if ((t / 60e3) % 47 === 0) applyComment(st, com(`p${t}`, NATIONS[CODES[(t / 60e3) % CODES.length]].name), t);
    // what the web does: JSON copy of the public data, replay every locked match
    if (st.today) for (const s of JSON.parse(JSON.stringify(publicWorld(st, t))).today.slots) {
      if (!s.lock) continue;
      const m = replay(s), mine = st.today.slots.find((x) => x.h === s.h);
      assert.deepEqual(m.score, mine.result.score, `${s.h}-${s.a} replay`);
    }
  }
  assert.equal(st.history.length, 3);
  assert.equal(st.day, 4, 'the fourth matchday started at midnight');
  const played = Object.values(st.teams).reduce((a, t) => a + t.P, 0);
  assert.equal(played, 3 * 32);
  const p = Object.values(st.players)[0];
  assert.ok(p.diary.length >= 2, 'diary grows');
  console.log(Object.keys(st.players).length, 'players;', p.handle, p.diary);
});
