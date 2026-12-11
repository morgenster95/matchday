// Match engine v2: the match is played, not drawn. The ball moves through zones (0 = own box ... 4 = the box of the opponent) and lanes
// (0 left, 1 centre, 2 right), one action at a time: a pass, a long ball, a dribble, a cross, a shot. Who has the ball, what he tries and whether it works
// depends on the skills of the players who are on the pitch at that minute (pass, pace, defence of the opponents, shooting against the keeper's skill).
// The goals, saves and misses (with the real build-up: who passed, which lane, which kind of chance) come out of the play. Deterministic from the seed.
const kst = (s, k) => s[k] ?? s.gk;   // keeper-only skills default to the goalkeeping level
const LANE = [1, 0, 1, 1, 2, 0, 1, 1, 2, 1, 1];       // lane of each XI slot (GK, 4 defenders, 4 midfielders, 2 strikers)
const WPOS = [                                         // who gets the ball in which zone
  { GK: 1.3, DEF: 3, MID: 0.4, FWD: 0 }, { GK: 0.15, DEF: 3, MID: 2, FWD: 0.1 }, { GK: 0, DEF: 1.2, MID: 3, FWD: 1 },
  { GK: 0, DEF: 0.3, MID: 2.2, FWD: 3 }, { GK: 0, DEF: 0.15, MID: 1.4, FWD: 4 },
];
export const PLAY = { goal: 0.135, longGoal: 0.04, freeGoal: 0.062, headGoal: 0.125, pass: 0.8, dribble: 0.5, cross: 0.5, tempo: 0.55, sGk: 60, sPress: 35, sPace: 40, pressRef: -3, sPass: 110, sDrib: 90, sCross: 120 };   // knobs (calibrated in sim/balance.mjs)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function simulatePlay({ lineup, rng, form = [1, 1], fans = [1, 1], tune = PLAY }) {
  const events = [], score = [0, 0];
  const cache = new Map();
  const getL = (ti, m) => { const k = ti * 100 + m; let v = cache.get(k); if (!v) { const xi = lineup(ti, m); v = xi.map((p, i) => ({ p, lane: LANE[i] ?? 1, i })); v.fk = form[ti] * fans[ti]; v.keeper = v.find((q) => q.p.pos === 'GK')?.p || xi[0]; cache.set(k, v); } return v; };
  const sk = (L, q, key) => q.p.stats[key] + (L.fk - 1) * 50;   // form and fans shift a skill by points, so it means the same at every level
  const avg = (L, pos, key) => { const a = L.filter((q) => q.p.pos === pos); return a.length ? a.reduce((s, q) => s + sk(L, q, key), 0) / a.length : 45; };
  const press = (D, z) => (z >= 3 ? avg(D, 'DEF', 'def') * 0.7 + avg(D, 'MID', 'def') * 0.3 : z === 2 ? avg(D, 'MID', 'def') * 0.6 + avg(D, 'DEF', 'def') * 0.4 : avg(D, 'FWD', 'def') * 0.4 + avg(D, 'MID', 'def') * 0.6);
  const recv = (L, z, lane, not) => rng.weighted(L.filter((q) => q.p !== not && q.p.pos !== 'GK' || (z === 0 && q.p !== not)), (q) => (WPOS[z][q.p.pos] || 0.01) * (q.lane === lane ? 2.2 : 1) * Math.exp(z >= 3 ? (q.p.stats.shoot - 50) / 18 : (q.p.stats.pass - 50) / 28) + 0.01);
  let t = 0.3, team = rng() < 0.5 ? 0 : 1, z = 2, lane = 1, holder = null, chain = [], acts = 0, startZ = 2, viaTurn = false, setPiece = null, lastAct = 'pass', rebound = false;
  const m0 = () => clamp(Math.round(t), 1, 90);
  const newPoss = (tm, zz, how, turn) => { team = tm; z = zz; lane = rng.int(3); holder = null; chain = []; acts = 0; startZ = zz; viaTurn = !!turn; setPiece = how || null; lastAct = 'pass'; rebound = false; };
  const yOf = (l) => clamp((l - 1) * 0.65 + (rng() - 0.5) * 0.5, -1, 1);
  const shoot = (A, D, shooter, kind, assist) => {
    const m = m0(), keeper = D.keeper, gkv = ['long', 'freekick'].includes(kind) ? keeper.stats.gk : keeper.stats.gk * 0.6 + kst(keeper.stats, 'ref') * 0.4, gkE = gkv + (D.fk - 1) * 50, shE = shooter.stats.shoot + (A.fk - 1) * 50, pressE = clamp(press(D, 4), 1, 150);
    const base = { box: tune.goal, long: tune.longGoal, freekick: tune.freeGoal, header: tune.headGoal, counter: tune.goal * 1.25, tap: tune.goal * 1.3 }[kind] ?? tune.goal;
    // chance = logistic of (base odds + skill differences in points), so one point is worth the same at level 40 and at level 90
    const runPts = kind === 'counter' || lastAct === 'dribble' ? (shooter.stats.pace + (A.fk - 1) * 50 - avg(D, 'DEF', 'pace')) / tune.sPace : 0;
    const lg = Math.log(base / (1 - base)) + (shE - gkE) / tune.sGk - (pressE - shE - tune.pressRef) / tune.sPress + runPts;
    const goal = rng() < clamp(1 / (1 + Math.exp(-lg)), 0.01, 0.75);
    const how = setPiece === 'corner' ? 'corner' : setPiece === 'freekick' ? 'freekick' : kind === 'header' ? 'cross' : kind === 'counter' ? 'counter' : kind === 'tap' ? 'tap' : kind === 'long' ? 'long'
      : lastAct === 'dribble' ? 'solo' : new Set(chain).size < chain.length ? 'onetwo' : 'combo';
    const ch = chain.filter((h) => h !== shooter.handle).slice(-4);
    events.push({ minute: m, team, type: goal ? 'goal' : (rng() < 0.55 ? 'save' : 'miss'), player: shooter.handle, assist: goal && assist && rng() < 0.85 ? assist : null, keeper: keeper.handle, chain: ch, y: yOf(lane), how, zone: z });
    const ev = events.at(-1);
    if (goal) { score[team]++; newPoss(1 - team, 2, null, false); return; }
    if (ev.type === 'save') { const r = rng(); if (r < 0.22) { newPoss(team, 4, 'corner', false); return; } if (r < 0.4) { newPoss(team, 4, null, false); rebound = true; return; }
      if (rng() < clamp(0.12 + (kst(keeper.stats, 'dist') - 50) * 0.014, 0, 0.75)) { newPoss(1 - team, 2, null, true); return; } }
    newPoss(1 - team, 0, null, false);
  };
  let guard = 0;
  while (t < 90 && guard++ < 900) {
    const m = m0(), A = getL(team, m), D = getL(1 - team, m);
    t += tune.tempo * (0.6 + rng() * 0.8);
    if (t >= 90) break;
    if (!holder) {   // somebody gets the ball: a keeper kicks off the goal kick, a corner taker, a free kick taker, the man who won it
      holder = setPiece === 'freekick' || setPiece === 'corner' ? rng.weighted(A.filter((q) => q.p.pos === 'MID' || q.p.pos === 'FWD'), (q) => sk(A, q, 'pass') + 1) : recv(A, z, lane, null);
      chain = [holder.p.handle]; continue;
    }
    const h = holder, pp = h.p, p = (key) => sk(A, h, key), pr = press(D, z);
    if (rebound) { rebound = false; const f = rng.weighted(A.filter((q) => q.p.pos === 'FWD' || q.p.pos === 'MID'), (q) => sk(A, q, 'shoot')); shoot(A, D, f.p, 'tap', null); continue; }
    if (setPiece === 'corner') { setPiece = null; if (rng() < tune.cross) { const f = rng.weighted(A.filter((q) => q.p.pos !== 'GK'), (q) => (q.p.pos === 'FWD' ? 3 : q.p.pos === 'DEF' ? 1.6 : 1) * (sk(A, q, 'shoot') + 5)); setPiece = 'corner'; lastAct = 'cross'; shoot(A, D, f.p, 'header', pp.handle); } else newPoss(1 - team, 1, null, true); continue; }
    if (setPiece === 'freekick') { setPiece = null; setPiece = 'freekick'; shoot(A, D, pp, 'freekick', null); continue; }
    // what he tries
    const shRef = avg(A, 'FWD', 'shoot') - 5;   // shooting urge is relative to the side's own level
    let r = rng(); const wide = lane !== 1, dir = (z === 0 ? [['pass', 0.8], ['long', 0.2]] : z === 1 ? [['pass', 0.55], ['side', 0.2], ['long', 0.1], ['dribble', 0.15]]
      : z === 2 ? [['pass', 0.38], ['side', 0.14], ['dribble', 0.17], ['through', 0.1], ['shotL', 0.05 + (p('shoot') - shRef) / 600], ['back', 0.1]]
      : z === 3 ? [['pass', 0.28], ['cross', wide ? 0.32 : 0.06], ['dribble', 0.17], ['shotL', 0.1 + (p('shoot') - shRef) / 500], ['side', 0.1], ['back', 0.05]]
      : [['shot', 0.5 + (p('shoot') - shRef) / 300], ['side', 0.15], ['dribble', 0.15], ['cross', wide ? 0.2 : 0.05]]);
    const tot = dir.reduce((s, [, w]) => s + w, 0); let a = r * tot; let act = dir[0][0]; for (const [k, w] of dir) { if (a < w) { act = k; break; } a -= w; }
    const lose = (tackle) => { const fast = rng() < clamp(0.3 + (avg(D, 'MID', 'pace') * 0.5 + avg(D, 'FWD', 'pace') * 0.5 - avg(A, 'DEF', 'pace')) / 50, 0.08, 0.6); const zz = clamp(4 - z + rng.int(3) - 1 + (fast ? 1 : 0), 0, 4); const d = rng.weighted(D.filter((q) => q.p.pos !== 'GK'), (q) => Math.exp((sk(D, q, 'def') - 50) / 22)); if (tackle && rng() < 0.5) events.push({ minute: m, team: 1 - team, type: 'tackle', player: d.p.handle, victim: pp.handle }); const fouled = tackle && rng() < 0.12; if (fouled) newPoss(team, z, z >= 3 ? 'freekick' : null, false); else newPoss(1 - team, zz, null, true); };
    acts++;
    if ((act === 'shot' || act === 'shotL') && chain.length < 2 && lastAct !== 'dribble') act = 'pass';   // somebody has to bring the ball first
    if (act === 'shot' || act === 'shotL') { const kind = viaTurn && acts <= 4 && startZ <= 2 ? 'counter' : act === 'shotL' ? 'long' : 'box'; shoot(A, D, pp, kind, chain.length > 1 ? chain.at(-2) : null); continue; }
    if (act === 'cross') { lastAct = 'cross'; if (rng() < clamp(tune.cross + (p('pass') - pr) / tune.sCross, 0.25, 0.8)) { const f = rng.weighted(A.filter((q) => q.p !== pp && q.p.pos !== 'GK'), (q) => (q.p.pos === 'FWD' ? 3 : q.p.pos === 'MID' ? 1.3 : 0.5) * (sk(A, q, 'shoot') + 5)); setPiece = null; shoot(A, D, f.p, 'header', pp.handle); } else if (rng() < 0.3) newPoss(team, 4, 'corner', false); else lose(false); continue; }
    if (act === 'dribble') { lastAct = 'dribble'; const skill = p('pace') * 0.5 + p('pass') * 0.3 + p('shoot') * 0.2; if (rng() < clamp(tune.dribble + (skill - pr) / tune.sDrib, 0.2, 0.8)) { z = Math.min(4, z + 1); if (rng() < 0.3) lane = rng.int(3); } else lose(true); continue; }
    // a pass: forward, sideways, long, through or back
    const dz = act === 'pass' ? 1 : act === 'side' ? 0 : act === 'back' ? -1 : act === 'through' ? 2 : 2;
    const nz = clamp(z + dz, 0, 4), nl = act === 'side' || rng() < 0.3 ? rng.int(3) : lane;
    const hard = act === 'long' || act === 'through' ? 0.14 : 0, rp = (act === 'long' || act === 'through') ? (50 - 50) : 0;
    if (rng() < clamp(tune.pass + (p('pass') - pr) / tune.sPass - hard, 0.4, 0.95)) {
      const to = recv(A, nz, nl, pp); lastAct = 'pass'; z = nz; lane = nl; holder = to; chain.push(to.p.handle); if (chain.length > 8) chain.shift();
    } else lose(false);
  }
  return { events, score };
}
