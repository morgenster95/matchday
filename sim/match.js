import { simulatePlay } from './play.js';
import { simulatePlay as simulatePlayV2 } from './play2.js';
import { simulatePlay4 } from './play4.js';   // engine v4 (locks with v4: true)   // frozen engine v2: matches locked with it replay exactly as played
import { EXTRA } from './countries.js';
// PIXKICKER: match simulation (prototype).
// One shared module for the daily tick, the web replay and the balance tests.
// Every match is a list of events (shots, goals, saves, cards, injuries);
// diaries, newspaper, table and videos are all built from that list.

export function makeRng(seed = 1) {
  let a = seed >>> 0;
  const rng = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.int = (n) => Math.floor(rng() * n);
  rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
  rng.normal = () => {
    const u = 1 - rng(), v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  rng.poisson = (l) => {
    const L = Math.exp(-l);
    let k = 0, p = 1;
    do { k++; p *= rng(); } while (p > L);
    return k - 1;
  };
  rng.weighted = (items, w) => {
    const total = items.reduce((s, it) => s + w(it), 0);
    let r = rng() * total;
    for (const it of items) { r -= w(it); if (r <= 0) return it; }
    return items[items.length - 1];
  };
  return rng;
}

// Kits only use country names and plain colours: no federation crests, no real players.
export const NATIONS = {
  BRA: { name: 'Brazil', kit: { shirt: '#f2d22e', shorts: '#2a55c9', socks: '#f2f2f2' } },
  CZE: { name: 'Czechia', kit: { shirt: '#d63a3a', shorts: '#f2f2f2', socks: '#2a55c9' } },
  ENG: { name: 'England', kit: { shirt: '#f2f2f2', shorts: '#23306b', socks: '#f2f2f2' } },
  USA: { name: 'USA', kit: { shirt: '#23306b', shorts: '#f2f2f2', socks: '#d63a3a' } },
  ARG: { name: 'Argentina', kit: { shirt: '#8fc8f0', shorts: '#23306b', socks: '#f2f2f2' } },
  NED: { name: 'Netherlands', kit: { shirt: '#f08a24', shorts: '#f2f2f2', socks: '#f08a24' } },
  GER: { name: 'Germany', kit: { shirt: '#f2f2f2', shorts: '#222222', socks: '#f2f2f2' } },
  ITA: { name: 'Italy', kit: { shirt: '#2a55c9', shorts: '#f2f2f2', socks: '#2a55c9' } },
  MEX: { name: 'Mexico', kit: { shirt: '#1f7a4a', shorts: '#f2f2f2', socks: '#d63a3a' } },
  POL: { name: 'Poland', kit: { shirt: '#f2f2f2', shorts: '#d63a3a', socks: '#f2f2f2' } },
  JPN: { name: 'Japan', kit: { shirt: '#23306b', shorts: '#23306b', socks: '#23306b' } },
  NGA: { name: 'Nigeria', kit: { shirt: '#2f9e4f', shorts: '#f2f2f2', socks: '#2f9e4f' } },
  ESP: { name: 'Spain', kit: { shirt: '#c8202a', shorts: '#23306b', socks: '#23306b' } },
  FRA: { name: 'France', kit: { shirt: '#23306b', shorts: '#f2f2f2', socks: '#d63a3a' } },
  POR: { name: 'Portugal', kit: { shirt: '#9e1f2b', shorts: '#1f7a4a', socks: '#9e1f2b' } },
  BEL: { name: 'Belgium', kit: { shirt: '#c8202a', shorts: '#c8202a', socks: '#f2d22e' } },
  CRO: { name: 'Croatia', kit: { shirt: '#f2f2f2', shorts: '#f2f2f2', socks: '#2a55c9' } },
  URU: { name: 'Uruguay', kit: { shirt: '#6fb4e8', shorts: '#222222', socks: '#222222' } },
  COL: { name: 'Colombia', kit: { shirt: '#f2d22e', shorts: '#23306b', socks: '#d63a3a' } },
  KOR: { name: 'South Korea', kit: { shirt: '#d63a3a', shorts: '#222222', socks: '#d63a3a' } },
  MAR: { name: 'Morocco', kit: { shirt: '#b3202a', shorts: '#1f7a4a', socks: '#b3202a' } },
  SEN: { name: 'Senegal', kit: { shirt: '#f2f2f2', shorts: '#2f9e4f', socks: '#f2d22e' } },
  AUS: { name: 'Australia', kit: { shirt: '#f2c22e', shorts: '#1f6b4a', socks: '#f2c22e' } },
  CAN: { name: 'Canada', kit: { shirt: '#d63a3a', shorts: '#d63a3a', socks: '#f2f2f2' } },
  SUI: { name: 'Switzerland', kit: { shirt: '#d63a3a', shorts: '#f2f2f2', socks: '#d63a3a' } },
  DEN: { name: 'Denmark', kit: { shirt: '#c8202a', shorts: '#f2f2f2', socks: '#c8202a' } },
  SWE: { name: 'Sweden', kit: { shirt: '#f2d22e', shorts: '#2a55c9', socks: '#f2d22e' } },
  NOR: { name: 'Norway', kit: { shirt: '#c8202a', shorts: '#f2f2f2', socks: '#23306b' } },
  AUT: { name: 'Austria', kit: { shirt: '#c8202a', shorts: '#f2f2f2', socks: '#c8202a' } },
  IRL: { name: 'Ireland', kit: { shirt: '#2f9e4f', shorts: '#f2f2f2', socks: '#2f9e4f' } },
  SCO: { name: 'Scotland', kit: { shirt: '#23306b', shorts: '#f2f2f2', socks: '#23306b' } },
  TUR: { name: 'Turkey', kit: { shirt: '#d63a3a', shorts: '#d63a3a', socks: '#f2f2f2' } },
  SVK: { name: 'Slovakia', kit: { shirt: '#f2f2f2', shorts: '#2a55c9', socks: '#d63a3a' } },
  IDN: { name: 'Indonesia', kit: { shirt: '#d63a3a', shorts: '#f2f2f2', socks: '#d63a3a' } },
  NEP: { name: 'Nepal', kit: { shirt: '#d63a3a', shorts: '#23306b', socks: '#d63a3a' } },
  HUN: { name: 'Hungary', kit: { shirt: '#d63a3a', shorts: '#f2f2f2', socks: '#357f33' } },
  UKR: { name: 'Ukraine', kit: { shirt: '#f2d22e', shorts: '#2a55c9', socks: '#f2d22e' } },
  IND: { name: 'India', kit: { shirt: '#2a55c9', shorts: '#2a55c9', socks: '#f2f2f2' } },
  EGY: { name: 'Egypt', kit: { shirt: '#d63a3a', shorts: '#f2f2f2', socks: '#23306b' } },
  GHA: { name: 'Ghana', kit: { shirt: '#f2f2f2', shorts: '#f2f2f2', socks: '#f2d22e' } },
};
for (const e of EXTRA) NATIONS[e.code] = { name: e.name, kit: e.kit }; // the rest of the world (sim/countries.js)


export const POS = ['GK', 'DEF', 'MID', 'FWD'];
export const SHOT_TRICKS = ['bicycle', 'header', 'chip'];
export const XI_SHAPE = { GK: 1, DEF: 4, MID: 4, FWD: 2 }; // 4-4-2
export const STATS = ['pace', 'shoot', 'pass', 'def', 'gk'];
export const LEAD_V2 = { a: 11, b: 11 };   // frozen with engine v2
export const LEAD = { a: 4, b: 4, lin: 0.06, league: 40, slope: 0.6, max: 24 };   // lead compression (see playMatch, engine v2)
// Inside one league the lead of the stronger side counts less and less (the last of the table still has a chance against the second last).
// Beyond a league's width (LEAD.league points) the compression stops: the gap between leagues is worth its full weight, an upset needs a miracle.
export const leadEffect = (g) => Math.min(LEAD.max, g <= LEAD.league ? LEAD.a * Math.log(1 + g / LEAD.b) + LEAD.lin * g : LEAD.a * Math.log(1 + LEAD.league / LEAD.b) + LEAD.lin * g + (g - LEAD.league) * LEAD.slope);   // max: no 12-0 scorelines
export const BASE = 50; // starting level, also the AI stand-in level

// Main stat per position (what upgrades go into first).
// keeper-only skills: reflexes (close-range shots, headers, rebounds) and distribution (quick throw after a save starts a counter).
// A keeper who never trained them has them at his goalkeeping level, so old players and old matches are unchanged.
export const kst = (s, k) => s[k] ?? s.gk;
export const MAIN = { GK: 'gk', DEF: 'def', MID: 'pass', FWD: 'shoot' };

export function makePlayer(rng, handle, nation, pos) {
  const s = {};
  for (const k of STATS) s[k] = Math.round(BASE - 6 + rng.normal() * 3);
  s[MAIN[pos]] = Math.round(BASE + rng.normal() * 3);
  if (pos !== 'GK') s.gk = 20;
  return { handle, nation, pos, stats: s, coins: 0, fatigue: 0, injured: 0, goals: 0, apps: 0, ai: false };
}

// AI reserve. In a nation with real players the reserves are decent (level 48);
// a nation nobody has claimed yet plays with weaker reserves (AI_ONLY), so
// nations with real users win most of the time, but not always.
// Both follow the world average (set daily by setWorldLevel), otherwise
// real players outgrow the AI within weeks and AI-only nations never win.
export const WORLD = { reserve: 46, aiOnly: 41 };
export function setWorldLevel(avgMain) {
  WORLD.reserve = Math.round(avgMain - 4);
  WORLD.aiOnly = Math.round(avgMain - 9);
}
function stand_in(nation, pos, i, level) {
  const s = { pace: BASE - 6, shoot: BASE - 6, pass: BASE - 6, def: BASE - 6, gk: 20 }; // same shape as a real player
  s[MAIN[pos]] = level;
  return { handle: `${nation} reserve ${pos}${i}`, nation, pos, stats: s, ai: true, fatigue: 0, injured: 0 };
}

export function overall(p) {
  const s = p.stats;
  switch (p.pos) {
    case 'GK': return 0.6 * s.gk + 0.2 * kst(s, 'ref') + 0.2 * kst(s, 'dist');
    case 'DEF': return 0.6 * s.def + 0.2 * s.pace + 0.2 * s.pass;
    case 'MID': return 0.5 * s.pass + 0.2 * s.shoot + 0.15 * s.pace + 0.15 * s.def;
    default: return 0.6 * s.shoot + 0.3 * s.pace + 0.1 * s.pass;
  }
}

// Picks the XI: fit players with the best overall minus fatigue; missing places
// are filled by AI reserves (like the grey vacant posts in Fronta).
export function pickXI(squad, nation = squad[0]?.nation || '???', keep = false) {   // keep (lock flag): a patron always starts, and is never taken off (see the substitutions below)
  const pri = (p) => (keep && p.patron ? 1000 : 0);
  const level = squad.length ? WORLD.reserve : WORLD.aiOnly;
  const xi = [], used = new Set(), gaps = [];
  for (const pos of POS) {
    const fit = squad
      .filter((p) => p.pos === pos && !p.injured)
      .sort((a, b) => (overall(b) - b.fatigue * 8 + (b.act || 0) + pri(b)) - (overall(a) - a.fatigue * 8 + (a.act || 0) + pri(a)));
    const need = XI_SHAPE[pos];
    for (let i = 0; i < need; i++) { if (fit[i]) { xi.push(fit[i]); used.add(fit[i]); } else { gaps.push([xi.length, pos, i + 1]); xi.push(null); } }
  }
  // A real player always plays: when a position has too few players, a real player left over from another position fills the gap
  // (out of position, the closest position first; a real keeper may play outfield, but only a real keeper plays in goal). Only a missing player is a computer stand-in.
  const left = squad.filter((p) => !used.has(p) && !p.injured).sort((a, b) => (overall(b) - b.fatigue * 8 + (b.act || 0) + pri(b)) - (overall(a) - a.fatigue * 8 + (a.act || 0) + pri(a)));
  for (const [k, pos, n] of gaps) {
    let best = -1;
    if (pos !== 'GK') left.forEach((p, i) => { const d = Math.abs(POS.indexOf(p.pos) - POS.indexOf(pos)); if (best < 0 || d < Math.abs(POS.indexOf(left[best].pos) - POS.indexOf(pos))) best = i; });
    xi[k] = best >= 0 ? { ...left.splice(best, 1)[0], pos } : stand_in(nation, pos, n, level);
  }
  return xi;
}

const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;

export function teamStrength(xi, squadSize = 0) {
  const by = (pos) => xi.filter((p) => p.pos === pos);
  const gk = by('GK')[0].stats.gk;
  const def = avg(by('DEF').map((p) => p.stats.def)) * 0.75 + gk * 0.25;
  const mid = avg(by('MID').map(overall));
  const att = avg(by('FWD').map(overall)) * 0.65 + mid * 0.35;
  // Crowd bonus: bigger nations get a little, never a lot (+0 .. +3 %).
  const fans = 1 + Math.min(0.03, 0.006 * Math.log2(1 + squadSize)); // 0 players: no crowd
  return { gk, def: def * fans, mid: mid * fans, att: att * fans, rating: avg(xi.map(overall)) };
}

// Tuning knobs (see sim/balance.mjs).
export const TUNE = {
  shots: 12,      // shots per team at equal strength
  shotExp: 1.3,   // how much attack/defence ratio changes shot count
  conv: 0.12,     // base conversion
  convExp: 0.9,   // shooter vs keeper
  midExp: 1.2,    // midfield share of shots
  form: 0.07,     // daily form (sd)
  injury: 0.025,  // per player per match
};

export function playMatch(home, away, rng, tune = TUNE) {
  const H = { ...home, xi: home.xi || pickXI(home.squad, home.code, home.keep) };
  const A = { ...away, xi: away.xi || pickXI(away.squad, away.code, away.keep) };
  H.str = teamStrength(H.xi, home.squad.length || 0);
  A.str = teamStrength(A.xi, away.squad.length || 0);
  const formH = Math.exp(rng.normal() * tune.form);
  const formA = Math.exp(rng.normal() * tune.form);
  const shareH = H.str.mid ** tune.midExp / (H.str.mid ** tune.midExp + A.str.mid ** tune.midExp);
  const events = [];
  const score = [0, 0];

  // ---- substitutions (only when the lock says so): real players on the bench come on every 15 match minutes (about 5 real minutes),
  // so as many real players as possible get on the pitch. The shots, goals and scores above are not changed: only WHO did it is,
  // when the shooter has been replaced by then. A sub takes the shirt (position) of the player he replaces.
  const v4 = !!home.v4, v3 = !!home.v3 || v4;   // v4 keeps every v3 rule outside the play itself (subs, lead curve)
  const played = [H.xi.slice(), A.xi.slice()], subEvents = [], occ = [[], []];
  const slotOf = [new Map(), new Map()];
  [H, A].forEach((T, ti) => T.xi.forEach((p, k) => { slotOf[ti].set(p.handle, k); occ[ti].push([{ m: 0, p }]); }));
  if (home.subs) {
    const WIN = v3 ? [10, 15, 22, 30, 38, 46, 53, 60, 67, 75, 82] : [15, 30, 46, 60, 75], dist = (x, y) => Math.abs(POS.indexOf(x) - POS.indexOf(y));
    [H, A].forEach((T, ti) => {
      const inXI = new Set(T.xi.map((p) => p.handle));
      const bench = T.squad.filter((p) => !p.ai && !p.injured && !inXI.has(p.handle)).sort((x, y) => overall(y) - overall(x));
      WIN.forEach((minute, wi) => {
        let n = Math.min(v3 ? 11 : 4, Math.ceil(bench.length / (WIN.length - wi)));   // v3: with 80 reserves everybody gets a turn
        for (let tries = bench.length; n > 0 && tries > 0 && bench.length; tries--) {
          const b = bench[0]; let best = -1, bk = null;
          occ[ti].forEach((hist, k) => {
            const cur = hist.at(-1), pos = T.xi[k].pos;
            if (cur.p.ai || (home.keep && cur.p.patron) || (v3 && cur.m === minute) || (pos === 'GK' && !(minute === 46 && b.pos === 'GK'))) return;   // a keeper only changes at half time, for another keeper
            const key = dist(b.pos, pos) * 1000 + cur.m;   // closest position first, then who has been on the pitch longest
            if (best < 0 || key < best) { best = key; bk = k; }
          });
          if (bk === null) { bench.push(bench.shift()); continue; }   // this one cannot go on now (a spare keeper): try the next
          bench.shift(); n--;
          const off = occ[ti][bk].at(-1).p, on = { ...b, pos: T.xi[bk].pos };
          occ[ti][bk].push({ m: minute, p: on }); played[ti].push(on); slotOf[ti].set(on.handle, bk);
          subEvents.push({ minute, team: ti, type: 'sub', player: off.handle, on: on.handle, pos: on.pos });
        }
      });
    });
  }
  const lineupAt = (ti, m) => occ[ti].map((hist) => { let c = hist[0].p; for (const h of hist) if (h.m <= m) c = h.p; return c; });
  const side = (T, O, form, share, ti) => {
    const lam = tune.shots * 2 * share * (T.str.att / O.str.def) ** tune.shotExp * form;
    const n = rng.poisson(lam);
    const keeper = O.xi.find((p) => p.pos === 'GK');
    const outfield = T.xi.filter((p) => p.pos !== 'GK');
    for (let i = 0; i < n; i++) {
      const shooter = rng.weighted(outfield, (p) => ({ FWD: 5, MID: 2.2, DEF: 0.6 }[p.pos]) * (p.stats.shoot / 50));
      const p = tune.conv * (shooter.stats.shoot / keeper.stats.gk) ** tune.convExp;
      const goal = rng() < p;
      const mates = outfield.filter((q) => q !== shooter && q.pos !== 'DEF');
      const assist = goal && rng() < 0.8 ? rng.weighted(mates, (q) => q.stats.pass) : null;
      const chain = [rng.pick(T.xi.filter((q) => q.pos === 'DEF' || q.pos === 'MID'))];
      if (assist && assist !== chain[0]) chain.push(assist);
      events.push({
        minute: 1 + rng.int(90), team: ti, type: goal ? 'goal' : (rng() < 0.55 ? 'save' : 'miss'),
        player: shooter.handle, assist: assist?.handle || null, keeper: keeper.handle,
        chain: chain.map((q) => q.handle), y: rng() * 2 - 1,
      });
      if (goal) score[ti]++;
    }
  };
  if (home.v2 || home.v3 || home.v4) {   // engine v2/v3: the match is played zone by zone with the skills of the players on the pitch (sim/play.js)
    const fans = [1 + Math.min(0.03, 0.006 * Math.log2(1 + (home.squad.length || 0))), 1 + Math.min(0.03, 0.006 * Math.log2(1 + (away.squad.length || 0)))];
    // diminishing returns: the stronger side's lead counts less and less the bigger it is (rating gap 10 -> ~7, 20 -> ~11, 40 -> ~17 points),
    // so a big lead is still very likely to win but a weaker team always keeps a real chance
    const meanOv = (ti) => { const xi = lineupAt(ti, 1); return xi.reduce((t, p) => t + overall(p), 0) / xi.length; };
    const gap = meanOv(0) - meanOv(1), big = Math.abs(gap), cut = big - (v3 ? leadEffect(big) : LEAD_V2.a * Math.log(1 + big / LEAD_V2.b)), strong = gap > 0 ? 0 : 1;
    const lineupC = (ti, m) => { const xi = lineupAt(ti, m); if (ti !== strong || cut <= 0) return xi; return xi.map((p) => ({ ...p, stats: Object.fromEntries(Object.entries(p.stats).map(([k, v]) => [k, k === 'gk' && p.pos !== 'GK' ? v : Math.max(1, v - cut)])) })); };
    const pl = (v4 ? simulatePlay4 : v3 ? simulatePlay : simulatePlayV2)({ lineup: lineupC, rng, form: [formH, formA], fans });
    events.push(...pl.events); score[0] = pl.score[0]; score[1] = pl.score[1];
  } else {
    side(H, A, formH, shareH, 0);
    side(A, H, formA, 1 - shareH, 1);
  }
  events.push(...subEvents);

  for (const [ti, T] of [[0, H], [1, A]]) {
    const cards = rng.poisson(0.9);
    for (let i = 0; i < cards; i++) {
      const p = rng.pick(T.xi.filter((q) => q.pos === 'DEF' || q.pos === 'MID'));
      events.push({ minute: 1 + rng.int(90), team: ti, type: 'yellow', player: p.handle });
    }
    for (const p of T.xi) {
      if (!p.ai && rng() < tune.injury) {
        events.push({ minute: 1 + rng.int(90), team: ti, type: 'injury', player: p.handle, days: 1 + rng.int(5) });
      }
    }
  }
  events.sort((a, b) => a.minute - b.minute);

  const who = (ti, h, minute) => { const k = slotOf[ti].get(h); if (k === undefined || !h) return h; let cur = occ[ti][k][0].p; for (const c of occ[ti][k]) if (c.m <= minute) cur = c.p; return cur.handle; };
  const doneFix = new Set();
  const fix = () => { if (!subEvents.length) return; for (const e of events) {
    if (e.type === 'sub' || doneFix.has(e)) continue; doneFix.add(e); const ti = e.team, oi = 1 - ti, m = e.minute;
    if (e.player) e.player = who(ti, e.player, m);
    if (e.assist) e.assist = who(ti, e.assist, m);
    if (e.chain) e.chain = e.chain.map((h) => who(ti, h, m));
    if (v3 && e.type === 'goal') { if (e.assist === e.player) e.assist = null; if (e.chain) e.chain = e.chain.filter((h) => h !== e.player); }   // a substitute can take two shirts of the same build-up
    if (e.keeper) e.keeper = who(oi, e.keeper, m);
    if (e.victim) e.victim = who(oi, e.victim, m);
    if (e.blocker) e.blocker = who(oi, e.blocker, m);
    if (e.path) e.path = e.path.map(([h, ...r]) => [who(e.type === 'claim' || e.type === 'tackle' || e.type === 'intercept' || e.type === 'foul' ? oi : ti, h, m), ...r]);
  } };
  fix();
  if (v3) for (const e of events) if (e.type === 'goal' && e.assist === e.player) e.assist = null;   // a one-two or a corner taken and headed by the same man: nobody assisted (no random numbers touched)
  const order = (a, b) => a.minute - b.minute || (b.type === 'sub') - (a.type === 'sub');
  events.sort(order);

  // Man of the match: goals, assists, saves, a bit of luck.
  const pts = new Map();
  const add = (h, v) => pts.set(h, (pts.get(h) || 0) + v);
  for (const e of events) {
    if (e.type === 'goal') { add(e.player, 3); if (e.assist) add(e.assist, 2); }
    if (e.type === 'save') add(e.keeper, 1);
  }
  const ai = new Set([...played[0], ...played[1]].filter((p) => p.ai).map((p) => p.handle));
  for (const h of ai) pts.delete(h);
  for (const p of [...played[0], ...played[1]]) if (!p.ai) add(p.handle, rng() * 1.5 + (score[played[0].includes(p) ? 0 : 1] > score[played[0].includes(p) ? 1 : 0] ? 1 : 0));
  const motm = [...pts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  // Tricks are looks only (for now): a goal by a player who learned a shooting trick is sometimes scored with it.
  const byH = new Map([...played[0], ...played[1]].map((p) => [p.handle, p]));
  for (const e of events) {
    if (e.type !== 'goal') continue;
    const p = byH.get(e.player), known = (p?.tricks || []).filter((t) => SHOT_TRICKS.includes(t));
    if (known.length && rng() < 0.6) e.trick = rng.pick(known);
    if (p?.tricks?.includes('backflip')) e.celebrate = 'backflip';
  }

  // ---- extras on their own random stream (the goals, saves and scores above are unchanged by them):
  // penalties (a flag on a shot), red cards, offsides, key tackles and per-player match statistics
  const x2 = makeRng(Math.floor(rng() * 4294967296)), minute = () => 1 + x2.int(90);
  for (const e of events) if ((e.type === 'goal' || e.type === 'save' || e.type === 'miss') && x2() < 0.014 && byH.get(e.player)?.pos !== 'DEF') e.pen = true;
  const tk = new Map();
  for (const [ti, T] of [[0, H], [1, A]]) {
    const O = ti ? H : A;
    if (x2() < 0.07) events.push({ minute: minute(), team: ti, type: 'red', player: x2.pick(T.xi.filter((q) => q.pos !== 'GK')).handle });
    for (let i = 0, n = x2.poisson(v4 ? 0.7 : 1.4); i < n; i++) events.push({ minute: minute(), team: ti, type: 'offside', player: x2.pick(T.xi.filter((q) => q.pos === 'FWD' || q.pos === 'MID')).handle });
    for (let i = 0, n = v4 ? 0 : x2.poisson(1.6); i < n; i++) {   // v4: tackles come from the play itself
      const p = x2.pick(T.xi.filter((q) => q.pos === 'DEF' || q.pos === 'MID')), v = x2.pick(O.xi.filter((q) => q.pos === 'FWD' || q.pos === 'MID'));
      events.push({ minute: minute(), team: ti, type: 'tackle', player: p.handle, victim: v.handle }); tk.set(p.handle, (tk.get(p.handle) || 0) + 1);
    }
  }
  fix(); events.sort(order);
  // minutes on the pitch and goals conceded in them (a substitute must not get a whole match of passes, tackles or a clean sheet)
  const mins = new Map(), conc = new Map();
  occ.forEach((hist, ti) => hist.forEach((h) => h.forEach((e, i) => { const end = h[i + 1]?.m ?? 90; mins.set(e.p.handle, (mins.get(e.p.handle) || 0) + end - e.m);
    conc.set(e.p.handle, (conc.get(e.p.handle) || 0) + events.filter((g) => g.type === 'goal' && g.team === 1 - ti && g.minute >= e.m && g.minute < end).length); })));
  const stats = {};
  for (const p of [...played[0], ...played[1]]) {
    const base = { GK: [0, 18], DEF: [3.2, 40], MID: [2.4, 55], FWD: [0.8, 28] }[p.pos], mn = Math.min(90, mins.get(p.handle) ?? 90), passes = Math.round(base[1] * (0.8 + 0.4 * x2()) * mn / 90);
    stats[p.handle] = { min: mn, conceded: conc.get(p.handle) ?? 0, tackles: x2.poisson(base[0] * p.stats.def / 50 * mn / 90) + (tk.get(p.handle) || 0), passes, passOk: Math.round(passes * Math.min(0.96, Math.max(0.4, 0.5 + p.stats.pass / 220 + (x2() - 0.5) * 0.1))) };
  }
  return { home: H.code, away: A.code, score, events, motm, xi: [H.xi, A.xi], played, subs: subEvents, rating: [H.str.rating, A.str.rating], stats };
}

// Coins after a match (per player of the nation).
export const PAY = { win: 25, draw: 15, loss: 10, goal: 8, assist: 5, clean: 6, motm: 10 };

export function rewards(match, squads) {
  const out = new Map(), mult = new Map();
  const [g0, g1] = match.score;
  for (const ti of [0, 1]) {
    const mine = ti === 0 ? g0 : g1, theirs = ti === 0 ? g1 : g0;
    const base = mine > theirs ? PAY.win : mine === theirs ? PAY.draw : PAY.loss;
    for (const p of squads[ti]) { out.set(p.handle, base); mult.set(p.handle, LEAGUE_PAY[p.league] ?? 1); }
    for (const p of match.xi[ti]) {
      if (p.ai) continue;
      const ms = match.stats?.[p.handle], clean = ms && ms.min !== undefined ? ms.conceded === 0 && ms.min >= 30 : theirs === 0;   // a clean sheet needs half an hour on the pitch
      if (clean && (p.pos === 'GK' || p.pos === 'DEF')) out.set(p.handle, out.get(p.handle) + PAY.clean);
    }
  }
  for (const e of match.events) {
    if (e.type !== 'goal') continue;
    if (out.has(e.player)) out.set(e.player, out.get(e.player) + PAY.goal);
    if (e.assist && out.has(e.assist)) out.set(e.assist, out.get(e.assist) + PAY.assist);
  }
  if (match.motm && out.has(match.motm)) out.set(match.motm, out.get(match.motm) + PAY.motm);
  for (const [h, v] of out) out.set(h, Math.round(v * mult.get(h)));   // the league pays more for everything
  return out;
}

// Price of the next point of a skill: 10 coins for the first levels (50 to 60), then it rises by 0.8 coin per level (about 25 at 80, 41 at 99).
// The sim values a point the same at every level (engine v3) and a match pays the same in every game, so the price grows gently; the better leagues
// pay more (LEAGUE_PAY), so the dearer points come with a bigger income. Pace (4 skills from the start to 99, cup income only): about 7 months,
// with the league bonuses about 4 to 5 months.
export const upgradeCost = (level) => level <= 60 ? 10 : Math.round(10 + 0.8 * (level - 60));
export const LEAGUE_PAY = { cup: 1, two: 1.5, one: 2, elite: 3 };   // multiplier of every reward; a player is in the cup until the leagues start

export function spend(p) {
  const k = MAIN[p.pos];
  while (p.coins >= upgradeCost(p.stats[k]) && p.stats[k] < 99) {
    p.coins -= upgradeCost(p.stats[k]);
    p.stats[k]++;
  }
}

// Round-robin fixtures (circle method), one round per day.
export function roundRobin(codes) {
  const t = codes.length % 2 ? [...codes, null] : [...codes];
  const n = t.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const games = [];
    for (let i = 0; i < n / 2; i++) {
      const a = t[i], b = t[n - 1 - i];
      if (a && b) games.push(r % 2 ? [b, a] : [a, b]);
    }
    rounds.push(games);
    t.splice(1, 0, t.pop());
  }
  return rounds;
}
