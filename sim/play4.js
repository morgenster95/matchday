// Match engine v4 (matches locked from 12. 12. 2026 on; v3 = sim/play.js stays frozen so locked matches replay exactly).
// Same idea as v3: the ball moves through zones (0 = own box ... 4 = the box of the opponent) and lanes (0 left, 1 centre, 2 right), one
// action at a time, and whether an action works depends on the skills of the players on the pitch at that minute. New in v4:
//  - more ways to build an attack: through balls behind the defence (pass + the runner's pace against the defenders' pace), wall passes
//    (one-twos), quick square passes inside the box, cut-backs from the byline, switches of play;
//  - more kinds of chances, each with its own odds: a first-time finish after a pass, a cut-back, a one-on-one with the keeper, a header or a
//    volley from a cross, a scramble after a corner, a long shot, a direct free kick, a counter-attack, a tap-in after a save;
//  - the defence plays too: blocked shots, interceptions and tackles in dangerous areas and crosses claimed by the keeper are real events
//    (with the player who did it), decided by the defending and goalkeeping skills;
//  - every shot carries its real build-up (path: who had the ball, what he did, in which zone and lane), so the viewer can show the move as
//    it was played, not a made-up one.
// Deterministic from the seed.
const kst = (s, k) => s[k] ?? s.gk;   // keeper-only skills default to the goalkeeping level
const LANE = [1, 0, 1, 1, 2, 0, 1, 1, 2, 1, 1];       // lane of each XI slot (GK, 4 defenders, 4 midfielders, 2 strikers)
const WPOS = [                                         // who gets the ball in which zone
  { GK: 1.3, DEF: 3, MID: 0.4, FWD: 0 }, { GK: 0.15, DEF: 3, MID: 2, FWD: 0.1 }, { GK: 0, DEF: 1.2, MID: 3, FWD: 1 },
  { GK: 0, DEF: 0.3, MID: 2.2, FWD: 3 }, { GK: 0, DEF: 0.15, MID: 1.4, FWD: 4 },
];
// base chance of a goal for each kind of shot (before the skills), calibrated in tools/balance-v4.mjs
export const PLAY4 = {
  odds: { box: 0.085, first: 0.105, cutback: 0.14, oneone: 0.19, header: 0.085, volley: 0.075, scramble: 0.12, long: 0.03, freekick: 0.055, counter: 0.12, tap: 0.15 },
  pass: 0.8, dribble: 0.5, cross: 0.5, through: 0.36, wall: 0.62, tempo: 0.55,
  sGk: 60, sPress: 35, sPace: 40, pressRef: -3, sPass: 110, sDrib: 90, sCross: 120, sThrough: 90,
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function simulatePlay4({ lineup, rng, form = [1, 1], fans = [1, 1], tune = PLAY4 }) {
  const events = [], score = [0, 0];
  const cache = new Map();
  const getL = (ti, m) => { const k = ti * 100 + m; let v = cache.get(k); if (!v) { const xi = lineup(ti, m); v = xi.map((p, i) => ({ p, lane: LANE[i] ?? 1, i })); v.fk = form[ti] * fans[ti]; v.keeper = v.find((q) => q.p.pos === 'GK')?.p || xi[0]; cache.set(k, v); } return v; };
  const sk = (L, q, key) => q.p.stats[key] + (L.fk - 1) * 50;   // form and fans shift a skill by points, so it means the same at every level
  const avg = (L, pos, key) => { const a = L.filter((q) => q.p.pos === pos); return a.length ? a.reduce((s, q) => s + sk(L, q, key), 0) / a.length : 45; };
  const press = (D, z) => (z >= 3 ? avg(D, 'DEF', 'def') * 0.7 + avg(D, 'MID', 'def') * 0.3 : z === 2 ? avg(D, 'MID', 'def') * 0.6 + avg(D, 'DEF', 'def') * 0.4 : avg(D, 'FWD', 'def') * 0.4 + avg(D, 'MID', 'def') * 0.6);
  const recv = (L, z, lane, not, w = null) => rng.weighted(L.filter((q) => q.p !== not && q.p.pos !== 'GK' || (z === 0 && q.p !== not)), (q) => (WPOS[z][q.p.pos] || 0.01) * (q.lane === lane ? 2.2 : 1) * Math.exp(z >= 3 ? (q.p.stats.shoot - 50) / 24 : (q.p.stats.pass - 50) / 28) * (w ? w(q) : 1) + 0.01);
  // the defender who does something: defenders near their own goal, midfielders in the middle, the better defender more often
  const defender = (D, z) => rng.weighted(D.filter((q) => q.p.pos !== 'GK'), (q) => ({ DEF: [0.2, 0.5, 1, 2.2, 3][z], MID: [1.5, 1.6, 1.4, 1, 0.6][z], FWD: [1, 0.5, 0.2, 0.05, 0.02][z] }[q.p.pos] || 0.1) * Math.exp((sk(D, q, 'def') - 50) / 20));
  let t = 0.3, team = rng() < 0.5 ? 0 : 1, z = 2, lane = 1, holder = null, chain = [], path = [], acts = 0, startZ = 2, viaTurn = false, setPiece = null, lastAct = 'pass', rebound = false;
  const m0 = () => clamp(Math.round(t), 1, 90);
  const newPoss = (tm, zz, how, turn) => { team = tm; z = zz; lane = rng.int(3); holder = null; chain = []; path = []; acts = 0; startZ = zz; viaTurn = !!turn; setPiece = how || null; lastAct = 'pass'; rebound = false; };
  const step = (q, a) => { path.push([q.p.handle, a, z, lane]); if (path.length > 7) path.shift(); };
  const take = (q, a) => { holder = q; chain.push(q.p.handle); if (chain.length > 8) chain.shift(); step(q, a); };
  const yOf = (l) => clamp((l - 1) * 0.65 + (rng() - 0.5) * 0.5, -1, 1);
  const turnover = (D, zz) => newPoss(1 - team, clamp(4 - zz, 0, 4), null, true);
  // a shot: blocked by a defender, saved, wide or in. kind = the kind of chance (see PLAY4.odds)
  const shoot = (A, D, shooter, kind, assist) => {
    const m = m0(), keeper = D.keeper;
    const gkBase = ['long', 'freekick'].includes(kind) ? keeper.stats.gk : kind === 'oneone' ? keeper.stats.gk * 0.5 + kst(keeper.stats, 'ref') * 0.5 : keeper.stats.gk * 0.6 + kst(keeper.stats, 'ref') * 0.4;
    const gkE = gkBase + (D.fk - 1) * 50, shE = shooter.stats.shoot + (A.fk - 1) * 50, pressE = clamp(press(D, 4), 1, 150);
    const ch = chain.filter((h) => h !== shooter.handle).slice(-4), base = { minute: m, team, player: shooter.handle, keeper: keeper.handle, chain: ch, path: path.slice(), y: yOf(lane), kind, zone: z };
    // a defender throws himself in the way (shots from a crowd, not a header, a one-on-one or a tap-in)
    if (['box', 'first', 'long', 'volley', 'scramble', 'counter'].includes(kind) && rng() < clamp(0.1 + (pressE - shE) / 260, 0.04, 0.24)) {
      const d = defender(D, 4); events.push({ ...base, type: 'block', blocker: d.p.handle });
      if (rng() < 0.45) newPoss(team, 4, 'corner', false); else turnover(D, 4);
      return;
    }
    const odds = tune.odds[kind] ?? tune.odds.box;
    // chance = logistic of (base odds + skill differences in points), so one point is worth the same at level 40 and at level 90
    const runPts = kind === 'counter' || kind === 'oneone' || lastAct === 'dribble' ? (shooter.stats.pace + (A.fk - 1) * 50 - avg(D, 'DEF', 'pace')) / tune.sPace : 0;
    const pressPts = kind === 'oneone' || kind === 'tap' ? (gkE - shE) / (tune.sPress * 1.4) : (pressE - shE - tune.pressRef) / tune.sPress;   // alone with the keeper: a duel of the finisher and the keeper
    const lg = Math.log(odds / (1 - odds)) + (shE - gkE) / tune.sGk - pressPts + runPts;
    const goal = rng() < clamp(1 / (1 + Math.exp(-lg)), 0.01, 0.8);
    const how = setPiece === 'corner' ? 'corner' : setPiece === 'freekick' ? 'freekick' : { header: 'cross', volley: 'cross', counter: 'counter', tap: 'tap', long: 'long', cutback: 'cutback', oneone: 'through', scramble: 'corner' }[kind]
      || (lastAct === 'wall' ? 'onetwo' : lastAct === 'dribble' ? 'solo' : new Set(chain).size < chain.length ? 'onetwo' : 'combo');
    events.push({ ...base, type: goal ? 'goal' : (rng() < 0.55 ? 'save' : 'miss'), assist: goal && assist && assist !== shooter.handle && rng() < 0.9 ? assist : null, how });
    const ev = events.at(-1);
    if (goal) { score[team]++; newPoss(1 - team, 2, null, false); return; }
    if (ev.type === 'save') { const r = rng(); if (r < 0.24) { newPoss(team, 4, 'corner', false); return; } if (r < 0.42) { newPoss(team, 4, null, false); rebound = true; return; }
      if (rng() < clamp(0.12 + (kst(keeper.stats, 'dist') - 50) * 0.014, 0, 0.75)) { newPoss(1 - team, 2, null, true); return; } }
    newPoss(1 - team, 0, null, false);
  };
  // the man who just got the ball in the box often hits it first time; otherwise he takes a touch and plays on
  const arrive = (A, D, q, via, from) => {
    if (z < 4) return false;
    const urge = { through: 0.85, cutback: 0.8, square: 0.7, wall: 0.65, pass: 0.4 }[via] ?? 0.4;
    if (rng() < clamp(urge + (q.p.stats.shoot - avg(A, 'FWD', 'shoot')) / 200, 0.2, 0.92)) {
      shoot(A, D, q.p, via === 'through' ? 'oneone' : via === 'cutback' ? 'cutback' : viaTurn && acts <= 5 && startZ <= 2 ? 'counter' : 'first', from); return true;
    }
    return false;
  };
  let guard = 0;
  while (t < 90 && guard++ < 1000) {
    const m = m0(), A = getL(team, m), D = getL(1 - team, m);
    t += tune.tempo * (0.6 + rng() * 0.8);
    if (t >= 90) break;
    if (!holder) {   // somebody gets the ball: a keeper kicks off the goal kick, a corner taker, a free kick taker, the man who won it
      const q = setPiece === 'freekick' || setPiece === 'corner' ? rng.weighted(A.filter((x) => x.p.pos === 'MID' || x.p.pos === 'FWD'), (x) => sk(A, x, 'pass') + 1) : recv(A, z, lane, null);
      take(q, setPiece || (viaTurn ? 'win' : 'start')); continue;
    }
    const h = holder, pp = h.p, p = (key) => sk(A, h, key), pr = press(D, z);
    if (rebound) { rebound = false; const f = rng.weighted(A.filter((q) => q.p.pos === 'FWD' || q.p.pos === 'MID'), (q) => sk(A, q, 'shoot') * (q.p.pos === 'FWD' ? 2 : 1)); step(f, 'rebound'); shoot(A, D, f.p, 'tap', null); continue; }
    if (setPiece === 'corner') {   // the corner: a header, a volley at the far post, a scramble, a short one, or the keeper claims it
      const r = rng(), taker = pp;
      if (r < 0.12) { setPiece = null; lane = rng() < 0.5 ? 0 : 2; z = 4; lastAct = 'pass'; continue; }   // played short, the attack goes on
      if (rng() < clamp(0.16 + (kst(D.keeper.stats, 'gk') - p('pass')) / 200, 0.05, 0.35)) { events.push({ minute: m, team: 1 - team, type: 'claim', player: D.keeper.handle, path: path.slice() }); newPoss(1 - team, 0, null, true); continue; }
      const f = rng.weighted(A.filter((q) => q.p.pos !== 'GK' && q.p !== taker), (q) => (q.p.pos === 'FWD' ? 3 : q.p.pos === 'DEF' ? 1.8 : 1) * (sk(A, q, 'shoot') + 5));
      step(f, 'cross'); lastAct = 'cross';
      if (r < 0.6) shoot(A, D, f.p, 'header', taker.handle); else if (r < 0.78) shoot(A, D, f.p, 'volley', taker.handle); else if (r < 0.9) shoot(A, D, f.p, 'scramble', null); else { setPiece = null; turnover(D, 4); }
      continue;
    }
    if (setPiece === 'freekick') {   // a free kick near the box: straight at goal, or a cross for a header
      if (rng() < 0.6) shoot(A, D, pp, 'freekick', null);
      else { const f = rng.weighted(A.filter((q) => q.p.pos !== 'GK' && q.p !== pp), (q) => (q.p.pos === 'FWD' ? 3 : q.p.pos === 'DEF' ? 1.5 : 1) * (sk(A, q, 'shoot') + 5)); step(f, 'cross'); shoot(A, D, f.p, 'header', pp.handle); }
      continue;
    }
    // what he tries (the weights shift with his own skills)
    const shRef = avg(A, 'FWD', 'shoot') - 5, wide = lane !== 1, thr = (p('pass') - 55) / 500;
    const dir = z === 0 ? [['pass', 0.75], ['long', 0.2], ['dribble', 0.05]]
      : z === 1 ? [['pass', 0.5], ['side', 0.17], ['long', 0.1], ['dribble', 0.14], ['through', 0.05 + thr], ['wall', 0.04]]
      : z === 2 ? [['pass', 0.32], ['side', 0.12], ['dribble', 0.15], ['through', 0.13 + thr], ['wall', 0.07], ['shotL', 0.045 + (p('shoot') - shRef) / 600], ['back', 0.08]]
      : z === 3 ? [['pass', 0.22], ['cross', wide ? 0.26 : 0.05], ['dribble', 0.15], ['through', 0.13 + thr], ['wall', 0.09], ['shotL', 0.09 + (p('shoot') - shRef) / 500], ['side', 0.08], ['back', 0.04]]
      : [['shot', 0.36 + (p('shoot') - shRef) / 300], ['square', 0.16 + thr], ['cutback', wide ? 0.22 : 0.02], ['dribble', 0.13], ['wall', 0.06], ['cross', wide ? 0.12 : 0.03]];
    const tot = dir.reduce((s, [, w]) => s + Math.max(0.001, w), 0); let a = rng() * tot; let act = dir[0][0]; for (const [k, w] of dir) { const ww = Math.max(0.001, w); if (a < ww) { act = k; break; } a -= ww; }
    // the ball is lost: a tackle or an interception (an event when it happens in front of the defenders' goal), sometimes a foul
    const lose = (tackle) => {
      const d = defender(D, 4 - z), fouled = tackle && rng() < 0.14;
      if (fouled) { if (z >= 3) { events.push({ minute: m, team: 1 - team, type: 'foul', player: d.p.handle, victim: pp.handle, path: path.slice() }); newPoss(team, z, 'freekick', false); } else newPoss(team, z, null, false); return; }
      if (z >= 3) events.push({ minute: m, team: 1 - team, type: tackle ? 'tackle' : 'intercept', player: d.p.handle, victim: pp.handle, zone: z, path: path.slice() });
      const fast = rng() < clamp(0.3 + (avg(D, 'MID', 'pace') * 0.5 + avg(D, 'FWD', 'pace') * 0.5 - avg(A, 'DEF', 'pace')) / 50, 0.08, 0.6);
      newPoss(1 - team, clamp(4 - z + rng.int(3) - 1 + (fast ? 1 : 0), 0, 4), null, true); holder = d; chain = [d.p.handle]; path = [[d.p.handle, tackle ? 'tackle' : 'intercept', z, lane]];
    };
    acts++;
    if ((act === 'shot' || act === 'shotL') && chain.length < 2 && lastAct !== 'dribble') act = 'pass';   // somebody has to bring the ball first
    if (act === 'shot' || act === 'shotL') { const kind = viaTurn && acts <= 4 && startZ <= 2 ? 'counter' : act === 'shotL' ? 'long' : 'box'; shoot(A, D, pp, kind, chain.length > 1 ? chain.at(-2) : null); continue; }
    if (act === 'cross') {
      lastAct = 'cross'; step(h, 'crossFrom');
      if (rng() < clamp(0.12 + (kst(D.keeper.stats, 'gk') - p('pass')) / 220, 0.04, 0.3)) { events.push({ minute: m, team: 1 - team, type: 'claim', player: D.keeper.handle, path: path.slice() }); newPoss(1 - team, 0, null, true); continue; }
      if (rng() < clamp(tune.cross + (p('pass') - pr) / tune.sCross, 0.25, 0.8)) { const f = rng.weighted(A.filter((q) => q.p !== pp && q.p.pos !== 'GK'), (q) => (q.p.pos === 'FWD' ? 3 : q.p.pos === 'MID' ? 1.3 : 0.5) * (sk(A, q, 'shoot') + 5)); z = 4; lane = 1; step(f, 'cross'); shoot(A, D, f.p, rng() < 0.72 ? 'header' : 'volley', pp.handle); }
      else if (rng() < 0.3) newPoss(team, 4, 'corner', false); else lose(false);
      continue;
    }
    if (act === 'dribble') { lastAct = 'dribble'; const skill = p('pace') * 0.55 + p('pass') * 0.25 + p('shoot') * 0.2; if (rng() < clamp(tune.dribble + (skill - pr) / tune.sDrib, 0.2, 0.8)) { z = Math.min(4, z + 1); if (rng() < 0.3) lane = rng.int(3); step(h, 'dribble'); } else lose(true); continue; }
    if (act === 'through') {   // a ball behind the defence: the pass and the runner's pace against the defenders
      const nz = Math.min(4, z + 2), nl = rng() < 0.5 ? lane : rng.int(3), to = recv(A, nz, nl, pp, (q) => Math.exp((q.p.stats.pace - 50) / 20));
      const ok = clamp(tune.through + (p('pass') - pr) / tune.sThrough + (sk(A, to, 'pace') - avg(D, 'DEF', 'pace')) / tune.sThrough, 0.15, 0.78);
      if (rng() < ok) { z = nz; lane = nl; lastAct = 'through'; take(to, 'through'); arrive(A, D, to, 'through', pp.handle); }
      else if (rng() < 0.3) { events.push({ minute: m, team, type: 'offside', player: to.p.handle }); newPoss(1 - team, clamp(4 - nz, 0, 4), null, false); }
      else lose(false);
      continue;
    }
    if (act === 'wall') {   // a one-two: give it, run, get it back one zone further
      const mate = recv(A, z, lane, pp);
      if (rng() < clamp(tune.wall + (p('pass') * 0.5 + sk(A, mate, 'pass') * 0.5 - pr) / tune.sPass, 0.3, 0.85)) { take(mate, 'wall'); z = Math.min(4, z + 1); take(h, 'wall'); lastAct = 'wall'; arrive(A, D, h, 'wall', mate.p.handle); }
      else lose(false);
      continue;
    }
    if (act === 'square' || act === 'cutback') {   // inside the box: a quick pass across, or from the byline back to a runner
      const to = recv(A, 4, 1, pp, (q) => (q.p.pos === 'FWD' ? 1.6 : q.p.pos === 'MID' ? 1.2 : 0.3));
      const ok = clamp(tune.pass - 0.08 + (p('pass') - pr) / tune.sPass, 0.35, 0.9);
      if (rng() < ok) { lane = 1; lastAct = act; take(to, act); if (!arrive(A, D, to, act, pp.handle)) lastAct = 'pass'; }
      else lose(false);
      continue;
    }
    // a pass: forward, sideways, long or back
    const dz = act === 'pass' ? 1 : act === 'side' ? 0 : act === 'back' ? -1 : 2;
    const nz = clamp(z + dz, 0, 4), nl = act === 'side' || rng() < 0.3 ? rng.int(3) : lane;
    const hard = act === 'long' ? 0.14 : 0;
    if (rng() < clamp(tune.pass + (p('pass') - pr) / tune.sPass - hard, 0.4, 0.95)) {
      const to = recv(A, nz, nl, pp); lastAct = 'pass'; z = nz; lane = nl; take(to, act); arrive(A, D, to, 'pass', pp.handle);
    } else lose(false);
  }
  return { events, score };
}
