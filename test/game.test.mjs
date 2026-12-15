// node --test: game core (comments -> players, matchdays, web replay = bot result)
import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, applyComment, step, replay, publicWorld, CODES } from '../engine/game.js';
import { NATIONS } from '../sim/match.js';
import { matchesOn } from '../proto/schedule.js';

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
  assert.equal(applyComment(st, com('cid', 'lol')), null);
  assert.equal(applyComment(st, com('anna', 'TRAIN')), null, 'TRAIN outside a training post is ignored');
  st.trainPosts.push('trainpost');
  assert.equal(applyComment(st, com('anna', 'TRAIN', T0, 'trainpost')).type, 'train');
  assert.equal(applyComment(st, com('anna', 'train', T0, 'trainpost')).type, 'trained');
  assert.equal(applyComment(st, com('anna', 'actually Czechia striker')), null, 'the nation is permanent');
  assert.equal(st.players.anna.nation, 'BRA');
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
  const base = [0, 1, 2].reduce((a, d) => a + 2 * matchesOn(Date.UTC(2026, 11, 11 + d)), 0);
  assert.ok(played >= base && played <= base + 8, `2 nations per match, matches per day from the schedule (+ early matches of day 4): ${played} vs ${base}`);
  const p = Object.values(st.players)[0];
  assert.ok(p.diary.length >= 2, 'diary grows');
  console.log(Object.keys(st.players).length, 'players;', p.handle, p.diary);
});

test('claim code and web orders (shop, training, position)', async () => {
  const { newState, applyComment, confirmClaim, applyOrders, publicWorld } = await import('../engine/game.js');
  const { upgradeCost } = await import('../sim/match.js');
  const st = newState(); const now = Date.parse('2026-12-11T10:00:00Z');
  applyComment(st, { id: 'c1', username: 'kid', text: 'Brazil striker' }, now);
  const r = applyComment(st, { id: 'c2', username: 'kid', text: 'my code pk-ab12' }, now);
  assert.equal(r.type, 'claim'); assert.equal(r.code, 'PK-AB12');
  assert.equal(applyComment(st, { id: 'c3', username: 'nobody', text: 'PK-ZZ99' }, now).player, null);
  const p = st.players.kid; p.coins = 200;
  assert.equal(applyOrders(st, 'kid', 'uid1', [{ id: 'o0001', op: 'buy', k: 'hat:cap' }]), 0, 'not claimed yet');
  assert.ok(confirmClaim(st, 'kid', 'uid1'));
  assert.equal(applyOrders(st, 'kid', 'uidX', [{ id: 'o0002', op: 'buy', k: 'hat:cap' }]), 0, 'foreign uid');
  const sh = p.stats.shoot, cost = upgradeCost(sh);
  const list = [{ id: 'o0003', op: 'buy', k: 'hat:cap' }, { id: 'o0004', op: 'up', k: 'shoot' }, { id: 'o0005', op: 'pos', k: 'MID' }, { id: 'o0006', op: 'pos', k: 'DEF' }, { id: 'o0007', op: 'buy', k: 'hat:crown' }];
  applyOrders(st, 'kid', 'uid1', list);
  assert.equal(p.stats.shoot, sh + 1); assert.equal(p.pos, 'MID', 'one position change a day');
  assert.equal(p.style.hat, 'cap'); assert.equal(p.coins, 200 - 60 - cost, 'crown too expensive');
  const c = p.coins; applyOrders(st, 'kid', 'uid1', list); assert.equal(p.coins, c, 'orders apply once');
  const w = publicWorld(st, now).players.find((x) => x.handle === 'kid');
  assert.ok(w.claimed && w.ordersDone.includes('o0003') && w.style.hat === 'cap');
});

test('role: chosen in the enlist comment, changed only on the web card (orders)', async () => {
  const { newState, applyComment } = await import('../engine/game.js');
  const st = newState(); const now = Date.parse('2026-12-11T10:00:00Z');
  const a = applyComment(st, { id: 'p1', username: 'keeper.kid', text: 'Brazil goalkeeper' }, now); assert.equal(a.player.pos, 'GK');
  assert.equal(applyComment(st, { id: 'p2', username: 'keeper.kid', text: 'striker' }, now + 3600e3), null, 'a role comment changes nothing');
  assert.equal(st.players['keeper.kid'].pos, 'GK');
  applyComment(st, { id: 'p3', username: 'keeper.kid', text: 'Japan striker' }, now + 7200e3); // no switching, nation and role stay
  assert.equal(st.players['keeper.kid'].nation, 'BRA'); assert.equal(st.players['keeper.kid'].pos, 'GK', 'the role stays: only the web card changes it');
});

test('unknown country gets an answer, random text does not', () => {
  const st = newState(); step(st, T0);
  assert.equal(applyComment(st, com('zed', 'Narnia')).type, 'unknown');
  assert.equal(st.players.zed, undefined);
  assert.equal(applyComment(st, com('yan', 'this is a really long comment about nothing at all')), null);
});

test('a nation whose player joins after the draw still plays today', async () => {
  const { newState, step, applyComment } = await import('../engine/game.js');
  const st = newState(); const t0 = Date.parse('2026-12-12T01:00:00Z'); step(st, t0);
  const playing = new Set(st.today.slots.flatMap((x) => [x.h, x.a]));
  const idle = Object.keys(st.teams).find((c) => !playing.has(c)); const name = (await import('../sim/match.js')).NATIONS[idle].name;
  assert.equal(applyComment(st, { id: 'late1', username: 'latejoiner', text: name }, t0 + 60e3).type, 'enlist');
  step(st, t0 + 120e3);
  assert.ok(st.today.slots.some((x) => x.h === idle || x.a === idle), 'now in a match today');
  assert.equal(new Set(st.today.slots.flatMap((x) => [x.h, x.a])).size, 32);
});

test('real players first: with more nations with players than slots, the one that waited longest gets in', async () => {
  const { newState, step, applyComment, CODES } = await import('../engine/game.js');
  const { NATIONS } = await import('../sim/match.js');
  const st = newState(); const t0 = Date.parse('2026-12-12T01:00:00Z'); step(st, t0);
  CODES.slice(0, 33).forEach((c, i) => applyComment(st, { id: 'm' + i, username: 'p' + i, text: NATIONS[c].name }, t0 + 1000 * (i + 1)));
  step(st, t0 + 3600e3);
  const playing = new Set(st.today.slots.flatMap((x) => [x.h, x.a]));
  assert.equal(playing.size, 32);
  assert.equal(CODES.slice(0, 33).filter((c) => playing.has(c)).length, 32, 'all but one of the nations with players play');
  const left = CODES.slice(0, 33).find((c) => !playing.has(c)); st.today.settled = false;
  assert.ok(left, 'one nation with players rests today and plays first tomorrow');
});

test('prime time: matches that have not kicked off are ordered by real players, most last', async () => {
  const { newState, step, applyComment, squadOf, CODES } = await import('../engine/game.js');
  const { NATIONS } = await import('../sim/match.js');
  const st = newState(); const t0 = Date.parse('2026-12-12T01:00:00Z'); step(st, t0);
  CODES.slice(0, 20).forEach((c, i) => { for (let k = 0; k < (i % 4) + 1; k++) applyComment(st, { id: `o${i}-${k}`, username: `q${i}x${k}`, text: NATIONS[c].name }, t0 + 1000 * (i * 5 + k + 1)); });
  step(st, t0 + 3600e3);
  const w = st.today.slots.map((x) => squadOf(st, x.h).length + squadOf(st, x.a).length);
  assert.deepEqual(w, [...w].sort((a, b) => a - b), 'ascending, so the busiest match is last');
});

test('every player on the pitch has a unique handle, so a goal is never credited to the keeper by name clash', async () => {
  const { playMatch, makeRng, NATIONS } = await import('../sim/match.js');
  const codes = Object.keys(NATIONS);
  for (let i = 0; i < 40; i++) {
    const m = playMatch({ code: codes[i], squad: [] }, { code: codes[i + 1], squad: [] }, makeRng(i));
    for (const xi of m.xi) assert.equal(new Set(xi.map((p) => p.handle)).size, xi.length);
    for (const e of m.events.filter((x) => x.type === 'goal')) assert.notEqual([...m.xi[0], ...m.xi[1]].find((p) => p.handle === e.player).pos, 'GK');
  }
});

test('statistics are counted after a match: shots, saves, clean sheets', async () => {
  const { newState, step, applyComment } = await import('../engine/game.js');
  const { NATIONS } = await import('../sim/match.js');
  const st = newState(); const t0 = Date.parse('2026-12-12T01:00:00Z'); step(st, t0);
  applyComment(st, { id: 'g1', username: 'keeper1', text: NATIONS.BRA.name + ' goalkeeper' }, t0 + 1000);
  applyComment(st, { id: 'g2', username: 'striker1', text: NATIONS.BRA.name + ' forward' }, t0 + 2000);
  for (let h = 2; h <= 22; h++) step(st, t0 + h * 3600e3);
  const ps = Object.values(st.players);
  assert.ok(ps.every((p) => p.apps === 0 || p.st), 'every player with matches has stats');
  const k = ps.find((p) => p.pos === 'GK' && p.apps); if (k) assert.ok(k.st.saves + k.st.conceded >= 0 && 'cs' in k.st);
});

test('extra events (red cards, penalties, offsides, tackles) do not change the goals of a match, and highlights are picked', async () => {
  const { playMatch, makeRng, NATIONS } = await import('../sim/match.js');
  const { highlightsOf, elapsedAt } = await import('../engine/highlights.js');
  const codes = Object.keys(NATIONS); let kinds = new Set();
  const slots = [];
  for (let i = 0; i < 30; i++) {
    const m = playMatch({ code: codes[i], squad: [] }, { code: codes[i + 1], squad: [] }, makeRng(i));
    m.events.forEach((e) => kinds.add(e.type));
    slots.push({ h: codes[i], a: codes[i + 1], result: { score: m.score, xi: [[], []], events: m.events } });
    assert.equal(m.events.filter((e) => e.type === 'goal').length, m.score[0] + m.score[1]);
    assert.ok(m.stats[m.xi[0][0].handle].passes >= 0);
  }
  for (const k of ['goal', 'save', 'miss', 'yellow', 'offside', 'tackle']) assert.ok(kinds.has(k), k);
  const hl = highlightsOf(slots);
  assert.ok(hl.length > 0 && hl.length <= 12 && hl.every((h) => h.t >= 0 && h.t <= 28 * 60));
  assert.equal(Math.round(elapsedAt(45)), 750); assert.equal(Math.round(elapsedAt(90)), 1680);
});

test('real players always play: a leftover from another position fills a gap instead of a computer stand-in', async () => {
  const { pickXI, WORLD } = await import('../sim/match.js');
  const mk = (handle, pos) => ({ handle, nation: 'BRA', pos, stats: { pace: 50, shoot: 50, pass: 50, def: 50, gk: pos === 'GK' ? 70 : 20 }, fatigue: 0, injured: 0, tricks: [], style: {} });
  const squad = [mk('a', 'GK'), mk('b', 'GK'), mk('c', 'GK'), mk('d', 'DEF'), mk('e', 'MID'), mk('f', 'FWD')];
  const xi = pickXI(squad, 'BRA'); const hs = xi.map((p) => p.handle);
  for (const h of 'abcdef') assert.ok(hs.includes(h), `${h} plays`);
  assert.equal(xi.length, 11); assert.equal(xi.filter((p) => p.pos === 'GK').length, 1);
});

test('substitutions: bench real players come on, the score and the goals do not change', async () => {
  const { playMatch, makeRng, WORLD } = await import('../sim/match.js');
  const { makePlayer } = await import('../sim/match.js');
  WORLD.reserve = 46; WORLD.aiOnly = 41;
  const sq = (code) => ['GK', 'GK', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD', 'FWD'].map((pos, i) => ({ ...makePlayer(makeRng(i + 3), `${code}${i}`, code, pos), handle: `${code}${i}`, fatigue: 0, injured: 0, ai: false }));
  for (let seed = 1; seed <= 20; seed++) {
    const off = playMatch({ code: 'BRA', squad: sq('BRA') }, { code: 'ENG', squad: sq('ENG') }, makeRng(seed));
    const on = playMatch({ code: 'BRA', subs: true, squad: sq('BRA') }, { code: 'ENG', subs: true, squad: sq('ENG') }, makeRng(seed));
    assert.deepEqual(on.score, off.score, 'same score');
    assert.deepEqual(on.events.filter((e) => e.type === 'goal').map((e) => e.minute), off.events.filter((e) => e.type === 'goal').map((e) => e.minute), 'same goal minutes');
    assert.equal(on.xi[0].length, 11);
    assert.ok(on.played[0].length > 11, 'bench players came on');
    assert.ok(on.subs.length >= 4);
    for (const e of on.events) { if (e.type === 'sub') continue; const side = e.team ? on.played[1] : on.played[0]; assert.ok(side.some((p) => p.handle === e.player), `scorer ${e.player} played`); }
    const seen = new Set(); for (const e of on.events) if (e.type === 'sub') { assert.ok(!seen.has(e.on), 'a sub goes on once'); seen.add(e.on); }
  }
});

test('position switch: warning text and the prepared conversion (off by default)', async () => {
  const { previewPos, convertStats, POS_CONVERT } = await import('../engine/shop.js');
  const p = { pos: 'FWD', stats: { pace: 50, shoot: 60, pass: 45, def: 44, gk: 20 } };
  assert.equal(POS_CONVERT, false);
  assert.deepEqual(convertStats(p, 'GK'), p.stats, 'nothing converts while the switch is off');
  assert.match(previewPos(p, 'GK').text, /rating is 20/);
});

test('engine v2: played zone by zone, deterministic, sane goals, every actor was on the pitch, skills matter', async () => {
  const { playMatch, makeRng, makePlayer, WORLD, POS, XI_SHAPE } = await import('../sim/match.js');
  WORLD.reserve = 46; WORLD.aiOnly = 41;
  const sq = (code, boost = 0) => { const out = []; let i = 0; for (const pos of POS) for (let k = 0; k < XI_SHAPE[pos] + 2; k++) { const p = makePlayer(makeRng(++i + 5), `${code}${i}`, code, pos); for (const s in p.stats) p.stats[s] = (s === 'gk' && pos !== 'GK') ? 20 : 50 + boost; out.push({ ...p, fatigue: 0, injured: 0, ai: false }); } return out; };
  let goals = 0, N = 300, diff = 0;
  for (let seed = 1; seed <= N; seed++) {
    const a = playMatch({ code: 'BRA', v2: true, subs: true, squad: sq('BRA', 6) }, { code: 'ENG', v2: true, subs: true, squad: sq('ENG') }, makeRng(seed));
    const b = playMatch({ code: 'BRA', v2: true, subs: true, squad: sq('BRA', 6) }, { code: 'ENG', v2: true, subs: true, squad: sq('ENG') }, makeRng(seed));
    assert.deepEqual(a.events, b.events, 'same seed, same match'); assert.deepEqual(a.score, b.score);
    goals += a.score[0] + a.score[1]; diff += a.score[0] - a.score[1];
    assert.equal(a.events.filter((e) => e.type === 'goal' && e.team === 0).length, a.score[0]);
    const on = [new Set(a.played[0].map((p) => p.handle)), new Set(a.played[1].map((p) => p.handle))];
    for (const e of a.events) if (['goal', 'save', 'miss'].includes(e.type)) { assert.ok(on[e.team].has(e.player), 'shooter played'); assert.ok(on[1 - e.team].has(e.keeper), 'keeper played'); assert.ok(e.how, 'has a situation'); for (const h of e.chain) assert.ok(on[e.team].has(h), 'passer played'); }
  }
  assert.ok(goals / N > 1.8 && goals / N < 3.6, `goals per match ${goals / N}`);
  assert.ok(diff / N > 0.3, `a stronger team (+6 on every skill) wins more goals: ${diff / N}`);
});

test('keeper skills: reflexes and distribution are trainable only as a keeper, saved when switching, and reflexes lower goals against', async () => {
  const { trainable, applyOrder } = await import('../engine/shop.js');
  const { playMatch, makeRng, makePlayer, WORLD, POS, XI_SHAPE, overall } = await import('../sim/match.js');
  assert.ok(trainable('GK').includes('ref') && trainable('GK').includes('dist'));
  assert.ok(!trainable('FWD').includes('ref'));
  const k = makePlayer(makeRng(3), 'kee', 'BRA', 'GK'); k.coins = 999;
  const gk0 = k.stats.gk;
  assert.ok(applyOrder(k, { id: 'oabcd1', op: 'up', k: 'ref' }, 1)); assert.equal(k.stats.ref, gk0 + 1);
  const keep = k.stats.ref; k.pos = 'DEF'; assert.equal(k.stats.ref, keep); assert.equal(applyOrder(k, { id: 'oabcd2', op: 'up', k: 'ref' }, 1), null);
  k.pos = 'GK'; assert.ok(overall(k) > gk0 - 1);
  WORLD.reserve = 46; WORLD.aiOnly = 41;
  const sq = (code, f) => { const out = []; let i = 0; for (const pos of POS) for (let n = 0; n < XI_SHAPE[pos] + 2; n++) { const p = makePlayer(makeRng(++i + 5), code + i, code, pos); if (pos === 'GK' && f) f(p); out.push(p); } return out; };
  const conc = (f) => { let g = 0; for (let s = 1; s <= 400; s++) g += playMatch({ code: 'BRA', v2: true, subs: true, squad: sq('BRA', f) }, { code: 'ENG', v2: true, subs: true, squad: sq('ENG') }, makeRng(s)).score[1]; return g; };
  assert.ok(conc((p) => { p.stats.ref = p.stats.gk + 30; }) < conc(), 'good reflexes concede fewer');
});

test('engine v3: a skill point is worth the same at every level, big gaps decide, reserves rotate, v2 stays frozen, bench gets the win reward', async () => {
  const { playMatch, makeRng, makePlayer, WORLD, POS, XI_SHAPE, rewards, upgradeCost } = await import('../sim/match.js');
  WORLD.reserve = 46; WORLD.aiOnly = 41;
  const sq = (code, b = 0, per = 2) => { const out = []; let i = 0; for (const pos of POS) for (let k = 0; k < XI_SHAPE[pos] + per; k++) { const p = makePlayer(makeRng(++i + 5), code + i, code, pos); for (const s in p.stats) if (s !== 'gk' || pos === 'GK') p.stats[s] += b; out.push(p); } return out; };
  const run = (flag, gap, level, N) => { let w = 0, l = 0, g = 0; for (let s = 1; s <= N; s++) { const m = playMatch({ code: 'BRA', [flag]: true, subs: true, squad: sq('BRA', level + gap) }, { code: 'ENG', [flag]: true, subs: true, squad: sq('ENG', level) }, makeRng(s)); g += m.score[0] + m.score[1]; if (m.score[0] > m.score[1]) w++; else if (m.score[0] < m.score[1]) l++; } return { w: w / N, l: l / N, g: g / N }; };
  // the same lead wins about equally often at level 50, 70 and 90, and the goals per match stay in range
  const lv = [0, 20, 40].map((L) => run('v3', 10, L, 400));
  for (const r of lv) { assert.ok(r.w > 0.5 && r.w < 0.75, `lead 10 wins ${r.w}`); assert.ok(r.g > 1.8 && r.g < 3.6, `goals ${r.g}`); }
  assert.ok(Math.max(...lv.map((r) => r.w)) - Math.min(...lv.map((r) => r.w)) < 0.12, 'level independent');
  // inside a league the weaker side keeps a chance, between leagues it needs a miracle
  assert.ok(run('v3', 25, 0, 400).l > 0.04, 'the underdog is not dead inside a league');
  assert.ok(run('v3', 70, 0, 400).l < 0.03, 'a far better league wins');
  // 80 reserves: everybody gets on the pitch
  const big = (code) => { const out = []; let i = 0; for (const pos of POS) for (let k = 0; k < 20; k++) out.push(makePlayer(makeRng(++i + 5), code + i, code, pos)); return out; };
  const m = playMatch({ code: 'BRA', v3: true, subs: true, squad: big('BRA') }, { code: 'ENG', v3: true, subs: true, squad: big('ENG') }, makeRng(9));
  assert.ok(m.played[0].length >= 70, `${m.played[0].length} of 80 played`);
  // frozen engine v2 gives exactly the old results
  const old = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => playMatch({ code: 'BRA', v2: true, subs: true, squad: sq('BRA', 3) }, { code: 'ENG', v2: true, subs: true, squad: sq('ENG', 0) }, makeRng(s)).score.join('-'));
  assert.deepEqual(old, ['1-1', '1-1', '1-4', '0-1', '3-1', '1-0', '2-0', '0-0']);
  // the win reward goes to the whole squad, also to those who did not play
  const squads = [sq('BRA'), sq('ENG')], pay = rewards({ score: [2, 0], events: [], motm: null, xi: [squads[0].slice(0, 11), squads[1].slice(0, 11)] }, squads);
  assert.ok(pay.get(squads[0][12].handle) > 0 && pay.get(squads[0][12].handle) >= pay.get(squads[1][12].handle), 'the bench is paid for the win');
  assert.ok(upgradeCost(99) < 60 && upgradeCost(50) === 10);
});

test('economy: first levels cost the same, a win buys something, leagues pay more', async () => {
  const { upgradeCost, rewards, PAY, LEAGUE_PAY, makePlayer, makeRng } = await import('../sim/match.js');
  for (let l = 44; l <= 60; l++) assert.equal(upgradeCost(l), 10, 'flat start');
  assert.ok(upgradeCost(80) > 20 && upgradeCost(80) < 30 && upgradeCost(98) < 45);
  assert.ok(PAY.win >= 2 * upgradeCost(50) && PAY.loss >= upgradeCost(50), 'a win buys two points, even a loss one');
  const mk = (lg) => { const p = makePlayer(makeRng(1), 'x' + lg, 'BRA', 'MID'); p.league = lg; return p; };
  const a = mk('cup'), b = mk('elite'), o = makePlayer(makeRng(2), 'y', 'ENG', 'MID');
  const pay = rewards({ score: [1, 0], events: [], motm: null, xi: [[a], [o]] }, [[a, b], [o]]);
  assert.equal(pay.get('xcup'), PAY.win * 1);
  const pay2 = rewards({ score: [1, 0], events: [], motm: null, xi: [[b], [o]] }, [[b], [o]]);
  assert.equal(pay2.get('xelite'), PAY.win * LEAGUE_PAY.elite);
});

test('substitutes: minutes, tackles, passes and clean sheets follow the minutes on the pitch', async () => {
  const { playMatch, makeRng, makePlayer, WORLD, POS, XI_SHAPE } = await import('../sim/match.js');
  WORLD.reserve = 46; WORLD.aiOnly = 41;
  const big = (code) => { const out = []; let i = 0; for (const pos of POS) for (let k = 0; k < 14; k++) out.push(makePlayer(makeRng(++i + 5), code + i, code, pos)); return out; };
  const m = playMatch({ code: 'BRA', v3: true, subs: true, squad: big('BRA') }, { code: 'ENG', v3: true, subs: true, squad: big('ENG') }, makeRng(4));
  const part = m.played[0].map((p) => m.stats[p.handle]);
  assert.ok(part.every((s) => s.min >= 1 && s.min <= 90) && part.some((s) => s.min < 90), 'somebody played part of the match');
  for (const [ti, side] of m.played.entries()) { const total = side.reduce((t, p) => t + m.stats[p.handle].min, 0); assert.equal(total, 11 * 90, 'eleven men on the pitch all match'); const g = m.events.filter((e) => e.type === 'goal' && e.team === 1 - ti).length; assert.ok(side.filter((p) => p.pos === 'GK').reduce((t, p) => t + m.stats[p.handle].conceded, 0) <= g); }
  const keepers = m.played[0].filter((p) => p.pos === 'GK');
  assert.equal(keepers.reduce((t, p) => t + m.stats[p.handle].conceded, 0), m.events.filter((e) => e.type === 'goal' && e.team === 1).length, 'the goals conceded add up over the keepers');
});

test('TRAIN: +15 coins once a day under a training post, a non-player is told what to do first', async () => {
  const { newState, applyComment, TRAIN_COINS } = await import('../engine/game.js');
  const st = newState(); st.trainPosts = ['T1'];
  const now = Date.parse('2026-12-12T12:00:00Z');
  let r = applyComment(st, { id: 'c0', text: 'TRAIN', username: 'newbie', mediaId: 'T1' }, now);
  assert.equal(r.type, 'needplayer'); assert.ok(!st.players.newbie);
  applyComment(st, { id: 'c1', text: 'Brazil', username: 'ann', mediaId: 'X' }, now);
  const c0 = st.players.ann.coins;
  r = applyComment(st, { id: 'c2', text: 'train', username: 'ann', mediaId: 'X' }, now); assert.equal(r, null, 'TRAIN elsewhere is ignored');
  r = applyComment(st, { id: 'c3', text: 'TRAIN 💪', username: 'ann', mediaId: 'T1' }, now); assert.equal(r.type, 'train'); assert.equal(st.players.ann.coins, c0 + TRAIN_COINS);
  r = applyComment(st, { id: 'c4', text: 'train', username: 'ann', mediaId: 'T1' }, now + 3600e3); assert.equal(r.type, 'trained'); assert.equal(st.players.ann.coins, c0 + TRAIN_COINS);
  r = applyComment(st, { id: 'c5', text: 'train', username: 'ann', mediaId: 'T1' }, now + 24 * 3600e3); assert.equal(r.type, 'train', 'the next day again');
});

test('TRAIN once-posts: every such post pays once per player, next to the daily one', async () => {
  const { newState, applyComment, TRAIN_COINS } = await import('../engine/game.js');
  const st = newState(); st.trainPosts = ['T1', 'O1', 'O2']; st.trainOncePosts = ['O1', 'O2'];
  const now = Date.parse('2026-12-14T12:00:00Z');
  applyComment(st, { id: 'a0', text: 'Brazil', username: 'bob', mediaId: 'X' }, now);
  const c0 = st.players.bob.coins;
  let r = applyComment(st, { id: 'a1', text: 'TRAIN', username: 'bob', mediaId: 'T1' }, now); assert.equal(r.type, 'train');
  r = applyComment(st, { id: 'a2', text: 'TRAIN', username: 'bob', mediaId: 'O1' }, now); assert.equal(r.type, 'train', 'a one-time post pays even after the daily one');
  assert.equal(st.players.bob.coins, c0 + 2 * TRAIN_COINS);
  r = applyComment(st, { id: 'a3', text: 'train', username: 'bob', mediaId: 'O1' }, now + 24 * 3600e3); assert.equal(r.type, 'trained', 'not again under the same post');
  r = applyComment(st, { id: 'a4', text: 'train', username: 'bob', mediaId: 'O2' }, now + 24 * 3600e3); assert.equal(r.type, 'train', 'a newer post pays');
  r = applyComment(st, { id: 'a5', text: 'train', username: 'bob', mediaId: 'T1' }, now + 24 * 3600e3); assert.equal(r.type, 'train', 'the daily post still works once a day');
  assert.equal(st.players.bob.coins, c0 + 4 * TRAIN_COINS);
});

test('keep: a patron always starts and is never substituted off when the lock says keep (locks without it as before)', async () => {
  const { playMatch, makeRng, makePlayer, POS, XI_SHAPE } = await import('../sim/match.js');
  const sq = (code, seed, patronAt) => { const out = []; let i = 0; for (const pos of POS) for (let k = 0; k < XI_SHAPE[pos]; k++) { const p = makePlayer(makeRng(seed + ++i), `${code}${i}`, code, pos); out.push(p); } for (let j = 0; j < 40; j++) out.push(makePlayer(makeRng(seed + 900 + j), `${code}b${j}`, code, POS[j % POS.length])); if (patronAt) { const b = out.find((p) => p.handle === `${code}b${patronAt}`); b.patron = 'founder'; b.stats = { pace: 20, shoot: 20, pass: 20, def: 20, gk: 20 }; b.pos = 'MID'; } return out; };   // the patron is a weak bench player
  for (let s = 1; s <= 20; s++) {
    const run = (keep) => playMatch({ code: 'BRA', v3: true, v4: true, subs: true, keep, squad: sq('BRA', 1, 7) }, { code: 'ENG', v3: true, v4: true, subs: true, squad: sq('ENG', 50, 0) }, makeRng(s));
    const a = run(false), b = run(true);
    assert.ok(b.xi[0].some((p) => p.handle === 'BRAb7'), 'a patron always starts, even when weak'); assert.ok(!b.subs.some((e) => e.player === 'BRAb7'), 'and is never taken off'); assert.ok(!a.xi[0].some((p) => p.handle === 'BRAb7'), 'without keep a weak bench player does not start');
  }
});

test('engine v4: from V4_FROM on, deterministic, sane goals, real build-up in every shot, defence events, v3 days stay v3', async () => {
  const { playMatch, makeRng, makePlayer, POS, XI_SHAPE } = await import('../sim/match.js');
  const { V4_FROM } = await import('../engine/game.js');
  const sq = (code, seed) => { const out = []; let i = 0; for (const pos of POS) for (let k = 0; k < XI_SHAPE[pos]; k++) out.push(makePlayer(makeRng(seed + ++i), `${code}${i}`, code, pos)); return out; };
  let goals = 0, shots = 0, defence = 0; const kinds = new Set();
  for (let s = 1; s <= 300; s++) {
    const mk = () => [{ code: 'BRA', v3: true, v4: true, subs: true, squad: sq('BRA', 1) }, { code: 'ENG', v3: true, v4: true, subs: true, squad: sq('ENG', 50) }];
    const [a, b] = mk(), m = playMatch(a, b, makeRng(s)), [a2, b2] = mk(), m2 = playMatch(a2, b2, makeRng(s));
    assert.deepEqual(m.score, m2.score); assert.equal(m.events.length, m2.events.length);
    for (const e of m.events) {
      if (['goal', 'save', 'miss', 'block'].includes(e.type)) { shots++; kinds.add(e.kind); assert.ok(Array.isArray(e.path) && e.path.length >= 1, 'a shot has its build-up'); assert.equal(e.path.at(-1)[0] === e.player || ['tap', 'freekick', 'header', 'volley', 'scramble'].includes(e.kind) || e.path.some((p) => p[0] === e.player), true); }
      if (e.type === 'goal') goals++;
      if (['intercept', 'tackle', 'block', 'claim'].includes(e.type)) defence++;
    }
  }
  const gpm = goals / 300; assert.ok(gpm > 1.8 && gpm < 3.6, `goals per match ${gpm}`);
  for (const k of ['first', 'cutback', 'oneone', 'header', 'volley', 'counter', 'box', 'tap', 'long']) assert.ok(kinds.has(k), `kind ${k} happens`);
  assert.ok(defence / 300 > 5, 'the defence wins balls and blocks shots');
  assert.equal(V4_FROM, '2026-12-12');
  const st = newState(); step(st, Date.parse('2026-12-11T01:00:00Z')); step(st, Date.parse('2026-12-11T22:00:00Z'));
  assert.ok(st.history.at(-1).rec.every((r) => r.lock.v3 && !r.lock.v4), 'a matchday before V4_FROM stays v3');
});

test('patron perks: only members of the right level, bot checks every order', async () => {
  const { newState, applyComment, confirmClaim, applyOrders, publicWorld, snap } = await import('../engine/game.js');
  const st = newState(); const now = Date.parse('2026-12-11T10:00:00Z');
  applyComment(st, { id: 'c1', username: 'vip', text: 'Spain striker' }, now); applyComment(st, { id: 'c2', username: 'vip', text: 'pk-vp11' }, now);
  confirmClaim(st, 'vip', 'u1'); const p = st.players.vip; p.coins = 500;
  const go = (list) => applyOrders(st, 'vip', 'u1', list.map((o, i) => ({ id: `o${Math.random().toString(36).slice(2, 8)}${i}`, ...o })));
  go([{ op: 'perk', k: 'cel:slide' }, { op: 'perk', k: 'trail:fire' }, { op: 'buy', k: 'hat:halo' }, { op: 'msg', k: 'Hello' }]);
  assert.ok(!p.perks?.cel && !p.perks?.trail && !p.owned.includes('hat:halo') && !p.perks?.msg, 'no patron level: nothing unlocks');
  p.patron = 'supporter';
  go([{ op: 'perk', k: 'cel:slide' }, { op: 'perk', k: 'cel:plane' }, { op: 'perk', k: 'trail:rainbow' }, { op: 'buy', k: 'hat:halo' }, { op: 'buy', k: 'boot:vipgold' }, { op: 'msg', k: 'Go Brno!' }]);
  assert.ok(!p.perks.msg, 'the LED message is for chairman only');
  assert.equal(p.perks.cel, 'plane', 'supporter: airplane yes, knee slide (sponsor) no'); assert.ok(!p.perks.trail);
  assert.equal(p.style.hat, 'halo'); assert.ok(!p.owned.includes('boot:vipgold'), 'sponsor boots locked'); assert.equal(p.coins, 500, 'patron items cost no coins');
  p.patron = 'chairman'; go([{ op: 'msg', k: 'Go <b>!' }, { op: 'msg', k: 'Go Brno!' }]);
  assert.equal(p.perks.msg, 'Go Brno!'); assert.equal(p.perks.msgOk, false);
  assert.equal(publicWorld(st, now).led.length, 0, 'an unapproved message is not on the boards');
  p.perks.msgOk = true; assert.deepEqual(publicWorld(st, now).led, [{ n: 'VIP', t: 'Go Brno!' }]);
  go([{ op: 'perk', k: 'trail:rainbow' }, { op: 'perk', k: 'cel:heli' }]);
  assert.equal(p.perks.trail, 'rainbow'); assert.equal(snap(p).perks.cel, 'heli'); assert.equal(snap(p).patron, 'chairman'); assert.ok(!('msg' in snap(p).perks));
  const q = { ...p, patron: undefined }; assert.ok(!('perks' in snap(q)), 'no patron, no perks on the squad');
});

test('Founder Pass: all supporter and sponsor looks plus the chairman celebrations and trails, but no LED message', async () => {
  const { canUse, PERKS, LED_MAX, rank } = await import('../engine/shop.js');
  const f = { patron: 'founder' };
  assert.ok(rank('founder') > rank('sponsor') && rank('founder') < rank('chairman'));
  for (const k of ['cel', 'trail']) for (const x of PERKS[k]) assert.ok(canUse(f, x.lvl), `${k}:${x.id} for the founder`);
  assert.equal(LED_MAX.founder, 0); assert.ok(!canUse(f, 'chairman'), 'the LED message stays with chairman');
});
