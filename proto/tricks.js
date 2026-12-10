// Trick preview: each special move as a looping side-view scene at match pixel size.
import { drawPose, poseAt, jointAt, run } from './pose.js';
import { drawText, textWidth } from './font.js';
import { makeRng } from '../sim/match.js';

const W = 96, H = 56, GY = 48;
const CZE = { kit: { shirt: '#d63a3a', shorts: '#f2f2f2', socks: '#2a55c9' }, skin: '#dba27a', hair: '#2a1d14' };
const CZE2 = { kit: CZE.kit, skin: '#f1c7a0', hair: '#c89a4a' };
const ENG = { kit: { shirt: '#f2f2f2', shorts: '#23306b', socks: '#f2f2f2' }, skin: '#8a5634', hair: '#111111' };
const GKE = { kit: { shirt: '#e07a2a', shorts: '#222222', socks: '#e07a2a' }, skin: '#f1c7a0', hair: '#4a3020' };
const GKC = { kit: { shirt: '#3fbf5a', shorts: '#222222', socks: '#3fbf5a' }, skin: '#b87a50', hair: '#2a1d14' };
const F = (x) => 96 - x; // local x for actors facing left (mirrored)

export const SCENES = [
  {
    id: 'bicycle', name: 'BICYCLE KICK', cz: 'Nůžky (pád přes hlavu)', who: 'FWD, MID', need: 'Shooting 60 · 400 coins',
    effect: 'Sometimes turns a high cross into a goal with your back to the goal. Slow-motion replay in the highlights.',
    goal: 'left', len: 3.4, goalAt: 1.12,
    actors: [
      { look: CZE, keys: [[0, { x: 34 }], [0.35, { x: 34, h: 5, lt: -15, ls: 35, rt: -15, rs: 35, la: -40, ra: -40 }],
        [0.55, { x: 33, h: 10, r: 45, lt: 20, ls: 20, rt: -10, rs: 30, la: 120, ra: 100 }],
        [0.72, { x: 32, h: 15, r: 110, lt: 60, ls: 10, rt: 20, rs: 20, la: 150, ra: 130 }],
        [0.85, { x: 31, h: 15, r: 125, lt: 25, ls: 0, rt: 60, rs: 0, la: 150, ra: 140 }],
        [0.97, { x: 30, h: 13, r: 135, lt: 20, rt: 100, la: 140, ra: 130 }],
        [1.15, { x: 30, h: 8, r: 110, lt: 20, rt: 40, la: 100, ra: 90 }],
        [1.4, { x: 30, h: 2, r: 90, lt: 10, rt: 15, la: 160, ra: 150 }], [2.3, { x: 30, h: 2, r: 90, lt: 20, rt: 30, la: 170, ra: 160 }],
        [2.75, { x: 30, h: 4, r: 40, lt: 70, ls: 90, rt: 70, rs: 90 }], [3.1, { x: 30, la: 170, ra: 170 }]] },
      { look: GKC, keys: [[0, { x: 13, h: 5, ls: 30, rs: 30, lt: -10, rt: -10, la: -50, ra: 50 }], [0.85, { x: 13, h: 5, ls: 30, rs: 30, lt: -10, rt: -10, la: -50, ra: 50 }],
        [1.05, { x: 18, h: 4, r: -80, la: 170, ra: 170, lt: -10, rt: -5 }], [1.3, { x: 20, h: 1.5, r: -90, la: 170, ra: 170 }],
        [2.4, { x: 20, h: 1.5, r: -90, la: 170, ra: 170 }], [2.9, { x: 18 }]] },
    ],
    ball: [{ t0: 0, t1: 0.85, from: { x: 92, y: 8 }, to: { a: 0, j: 'footR' }, arc: 5 },
      { t0: 0.85, t1: 1.12, from: { a: 0, j: 'footR' }, to: { x: 5, y: 37 } }, { t0: 1.12, t1: 1.45, from: { x: 5, y: 37 }, to: { x: 6, y: GY - 1 } }],
  },
  {
    id: 'header', name: 'DIVING HEADER', cz: 'Hlavička rybičkou', who: 'FWD, MID, DEF', need: 'Shooting 55 · 250 coins',
    effect: 'Low crosses can end with a flying header. Defenders can use it at corners.',
    goal: 'right', len: 3.1, goalAt: 0.97,
    actors: [
      { look: CZE2, keys: [...run(26, 50, 0, 0.5), [0.58, { x: 53, h: 6, r: -50, lt: -30, rt: -10, la: 150, ra: 150 }],
        [0.7, { x: 58, h: 6, r: -85, lt: -5, rt: -10, la: 170, ra: 170 }], [0.95, { x: 59, h: 1.5, r: -90, la: 150, ra: 150 }],
        [2.1, { x: 59, h: 1.5, r: -90, la: 150, ra: 150 }], [2.5, { x: 59, h: 4, r: -30, lt: -60, ls: 90, rt: -60, rs: 90 }], [2.9, { x: 59, la: 170, ra: 170 }]] },
      { look: GKE, flip: true, keys: [[0, { x: F(83), h: 5, ls: 30, rs: 30, lt: -10, rt: -10, la: -50, ra: 50 }], [0.7, { x: F(83), h: 5, ls: 30, rs: 30, lt: -10, rt: -10 }],
        [0.9, { x: F(81), h: 4, r: -80, la: 170, ra: 170 }], [1.1, { x: F(80), h: 1.5, r: -90, la: 170, ra: 170 }], [2.3, { x: F(80), h: 1.5, r: -90 }], [2.8, { x: F(82) }]] },
    ],
    ball: [{ t0: 0, t1: 0.7, from: { x: 14, y: 10 }, to: { a: 0, j: 'head' }, arc: 6 },
      { t0: 0.7, t1: 0.97, from: { a: 0, j: 'head' }, to: { x: 92, y: GY - 10 } }, { t0: 0.97, t1: 1.2, from: { x: 92, y: GY - 10 }, to: { x: 92, y: GY - 1 } }],
  },
  {
    id: 'chip', name: 'CHIP SHOT', cz: 'Vršovka (lob přes brankáře)', who: 'FWD, MID', need: 'Shooting 55, Passing 50 · 250 coins',
    effect: 'One-on-one with the keeper? Lift it over him.',
    goal: 'right', len: 3.0, goalAt: 1.75,
    actors: [
      { look: CZE, keys: [...run(20, 40, 0, 0.72), [0.8, { x: 42, rt: 55, rs: -5, lt: -10, la: -40, ra: 40 }], [1.0, { x: 43 }],
        ...run(43, 58, 1.1, 1.8), [2.2, { x: 60, la: 170, ra: 170 }], [2.9, { x: 60, la: 170, ra: 170 }]] },
      { look: GKE, flip: true, keys: [[0, { x: F(84) }], ...run(F(84), F(64), 0.3, 0.95), [1.15, { x: F(63), h: 9, la: 175, ra: 175, lt: -10, rt: 10 }],
        [1.45, { x: F(63) }], [2.9, { x: F(63) }]] },
    ],
    ball: [{ t0: 0, t1: 0.78, from: { x: 23, y: GY - 1 }, to: { x: 44, y: GY - 1 } },
      { t0: 0.8, t1: 1.75, from: { x: 44, y: GY - 1 }, to: { x: 90, y: GY - 7 }, arc: 26 }, { t0: 1.75, t1: 1.95, from: { x: 90, y: GY - 7 }, to: { x: 91, y: GY - 1 } }],
  },
  {
    id: 'rainbow', name: 'RAINBOW FLICK', cz: 'Duha (přehození přes sebe)', who: 'FWD, MID', need: 'Pace 55 · 300 coins',
    effect: 'Flick the ball over your own head and the defender. Starts more attacks.',
    goal: null, len: 2.8,
    actors: [
      { look: CZE2, keys: [...run(14, 32, 0, 0.6), [0.64, { x: 33, rt: -5 }], [0.74, { x: 34, rt: -55, rs: 110, la: -40, ra: 40 }], [0.86, { x: 35, rt: 5 }],
        ...run(35, 58, 0.95, 1.55), ...run(58, 84, 1.6, 2.5)] },
      { look: ENG, flip: true, keys: [[0, { x: F(54), h: 5, lt: -15, rt: -15, ls: 30, rs: 30, la: -40, ra: 40 }], [0.95, { x: F(54), h: 5, lt: -15, rt: -15, ls: 30, rs: 30 }],
        [1.1, { x: F(54), h: 10, la: 175, ra: 170, lt: -5, rt: 5 }], [1.35, { x: F(54) }], [2.8, { x: F(54) }]] },
    ],
    ball: [{ t0: 0, t1: 0.6, from: { x: 17, y: GY - 1 }, to: { x: 35, y: GY - 1 } }, { t0: 0.6, t1: 0.74, from: { x: 35, y: GY - 1 }, to: { a: 0, j: 'footR' } },
      { t0: 0.74, t1: 1.45, from: { a: 0, j: 'footR' }, to: { x: 60, y: GY - 1 }, arc: 26 }, { t0: 1.45, t1: 1.6, from: { x: 60, y: GY - 1 }, to: { x: 62, y: GY - 1 } },
      { t0: 1.6, t1: 2.5, from: { x: 62, y: GY - 1 }, to: { x: 87, y: GY - 1 } }],
  },
  {
    id: 'slide', name: 'SLIDING TACKLE', cz: 'Skluz', who: 'DEF, MID', need: 'Defending 58 · 250 coins',
    effect: 'Wins the ball back. Sometimes stops a goal that was coming.',
    goal: null, len: 3.0,
    actors: [
      { look: CZE, keys: [...run(10, 28, 0, 0.7), [0.8, { x: 34, h: 3.5, r: 55, rt: 30, lt: -15, ls: 70, la: 100, ra: 40 }],
        [1.05, { x: 46, h: 2.5, r: 65, rt: 28, lt: -10, ls: 70, la: 110, ra: 50 }], [1.3, { x: 48, h: 2.5, r: 65, rt: 25, lt: -10, ls: 70, la: 110 }],
        [2.0, { x: 48, h: 2.5, r: 65, rt: 25, lt: -10, ls: 70, la: 110 }], [2.4, { x: 48, h: 4, r: 20, lt: -50, ls: 100, rt: 30, rs: 60 }], [2.8, { x: 48 }]] },
      { look: ENG, flip: true, keys: [...run(10, 40, 0, 1.0), [1.15, { x: 43, h: 11, lt: 60, ls: 100, rt: 40, rs: 90, la: 120, ra: 150 }],
        [1.4, { x: 47, h: 5.5, lt: -20, rt: 20 }], [1.6, { x: 50, h: 5, r: -25 }], [2.0, { x: 52 }], [3.0, { x: 52 }]] },
    ],
    ball: [{ t0: 0, t1: 1.0, from: { x: 83, y: GY - 1 }, to: { x: 53, y: GY - 1 } },
      { t0: 1.05, t1: 1.6, from: { x: 53, y: GY - 1 }, to: { x: 88, y: GY - 1 }, arc: 10 }, { t0: 1.6, t1: 2.0, from: { x: 88, y: GY - 1 }, to: { x: 95, y: GY - 1 } }],
  },
  {
    id: 'save', name: 'FLYING SAVE', cz: 'Robinzonáda', who: 'GK', need: 'Goalkeeping 58 · 300 coins',
    effect: 'Keepers reach shots into the top corner more often.',
    goal: 'front', len: 3.2,
    actors: [
      { look: GKC, keys: [[0, { x: 48, h: 5, lt: -10, rt: 10, ls: 20, rs: 20, la: -60, ra: 60 }], [0.45, { x: 48, h: 5, lt: -10, rt: 10, ls: 20, rs: 20, la: -60, ra: 60 }],
        [0.7, { x: 58, h: 14, r: -75, la: 175, ra: 170, lt: -10, rt: 10 }], [0.85, { x: 64, h: 16, r: -85, la: 178, ra: 175 }],
        [1.2, { x: 66, h: 3, r: -90, la: 175, ra: 175 }], [2.4, { x: 66, h: 3, r: -90, la: 175, ra: 175 }], [2.9, { x: 64, la: 90, ra: 90 }]] },
    ],
    ball: [{ t0: 0.15, t1: 0.85, from: { x: 40, y: GY - 1 }, to: { a: 0, j: 'handR' }, arc: 6 },
      { t0: 0.85, t1: 2.9, follow: { a: 0, j: 'handR' } }],
  },
  {
    id: 'backflip', name: 'BACKFLIP', cz: 'Salto (oslava gólu)', who: 'everyone', need: '150 coins',
    effect: 'Celebration only. Your player does it after every goal, in the live match and in the video.',
    goal: null, len: 2.8, crowd: 1.3,
    actors: [
      { look: CZE, keys: [...run(8, 36, 0, 0.7), [0.78, { x: 38, h: 5, lt: -10, ls: 40, rt: -10, rs: 40, la: -50, ra: -50 }],
        [0.92, { x: 39, h: 11, r: 90, lt: 70, ls: 110, rt: 70, rs: 110, la: 150, ra: 150 }],
        [1.06, { x: 40, h: 15, r: 180, lt: 70, ls: 110, rt: 70, rs: 110, la: 150, ra: 150 }],
        [1.2, { x: 41, h: 11, r: 270, lt: 40, ls: 60, rt: 40, rs: 60, la: 160, ra: 160 }],
        [1.34, { x: 42, h: 6, r: 360, la: 165, ra: 165 }], [2.8, { x: 42, r: 360, la: 170, ra: 170 }]] },
    ],
    ball: [],
  },
];

// ---------- drawing ----------
const crowd = [];
{ const r = makeRng(3); for (let x = 0; x < W; x += 2) for (let y = 1; y < 20; y += 3) crowd.push({ x, y, c: r.int(5), ph: r() * 6 }); }

function background(ctx, sc, t) {
  ctx.fillStyle = '#1b1b22'; ctx.fillRect(0, 0, W, 22);
  const cols = ['#d63a3a', '#f2f2f2', '#2a55c9', '#6a6a78', '#3a3a48'];
  const hype = (sc.goalAt && t > sc.goalAt) || (sc.crowd && t > sc.crowd);
  for (const c of crowd) {
    const j = hype && Math.sin(t * 16 + c.ph) > 0.2 ? -1 : 0;
    ctx.fillStyle = cols[c.c]; ctx.fillRect(c.x, c.y + j, 2, 2); ctx.fillStyle = '#d9b08c'; ctx.fillRect(c.x, c.y - 1 + j, 1, 1);
  }
  ctx.fillStyle = '#0e2a4a'; ctx.fillRect(0, 21, W, 5);
  for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#357f33' : '#3d8c39'; ctx.fillRect(i * 16, 26, 16, H - 26); }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 27; y < H; y += 2) for (let x = (y >> 1) % 2; x < W; x += 5) ctx.fillRect(x, y, 1, 1);
  const net = 'rgba(230,240,230,0.55)', post = '#ffffff';
  if (sc.goal === 'left' || sc.goal === 'right') {
    const px = sc.goal === 'left' ? 10 : 86, back = sc.goal === 'left' ? 2 : 94, top = GY - 19;
    ctx.fillStyle = net;
    for (let y = top; y <= GY; y += 2) ctx.fillRect(Math.min(px, back), y, 8, 1);
    for (let x = Math.min(px, back); x <= Math.max(px, back); x += 2) ctx.fillRect(x, top, 1, GY - top);
    ctx.fillStyle = post; ctx.fillRect(px, top, 1, GY - top + 1); ctx.fillRect(Math.min(px, back), top, 9, 1);
  }
  if (sc.goal === 'front') {
    const x0 = 20, x1 = 76, top = GY - 21;
    ctx.fillStyle = net;
    for (let y = top + 2; y <= GY; y += 2) ctx.fillRect(x0 + 1, y, x1 - x0 - 1, 1);
    for (let x = x0 + 2; x < x1; x += 2) ctx.fillRect(x, top, 1, GY - top);
    ctx.fillStyle = post; ctx.fillRect(x0, top, 1, GY - top + 1); ctx.fillRect(x1, top, 1, GY - top + 1); ctx.fillRect(x0, top, x1 - x0 + 1, 1);
  }
}

function point(sc, spec, t) {
  if (spec.j) { const a = sc.actors[spec.a]; return jointAt(a.keys, t, spec.j, GY, a.flip ? 96 : 0, !!a.flip); }
  return spec;
}

export function ballAt(sc, t) {
  const segs = sc.ball;
  if (!segs.length) return null;
  let s = segs.find((g) => t >= g.t0 && t <= g.t1);
  if (!s) {
    const before = segs.filter((g) => g.t1 < t).at(-1);
    if (!before) return point(sc, segs[0].from || segs[0].follow, segs[0].t0);
    s = before; t = before.t1;
  }
  if (s.follow) { const p = point(sc, s.follow, t); return { x: p.x + 1, y: p.y - 1, z: 1 }; }
  const u = (t - s.t0) / (s.t1 - s.t0);
  const a = point(sc, s.from, s.t0), b = point(sc, s.to, s.t1);
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - (s.arc || 0) * 4 * u * (1 - u) };
}

export function drawScene(ctx, sc, t) {
  ctx.imageSmoothingEnabled = false;
  background(ctx, sc, t);
  for (const a of sc.actors) {
    const p = poseAt(a.keys, t);
    const sx = a.flip ? 96 - p.x : p.x;
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(Math.round(sx) - 3, GY + 1, 7, 1);
    drawPose(ctx, p, a.look, GY, a.flip ? 96 : 0, !!a.flip);
  }
  const b = ballAt(sc, t);
  if (b) {
    const x = Math.round(b.x), y = Math.round(b.y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 1, GY + 1, 3, 1);
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, y - 1, 2, 2); ctx.fillStyle = '#222'; ctx.fillRect(x, y - 1, 1, 1);
  }
  drawText(ctx, sc.name, 2, 2, '#f2d22e', 1, '#10141a');
  if (sc.goalAt && t > sc.goalAt && t < sc.goalAt + 1.4) drawText(ctx, 'GOAL!', (W - textWidth('GOAL!', 2)) / 2, 28, '#f2d22e', 2, '#3a2a00');
  if (sc.id === 'save' && t > 0.85 && t < 2.4) drawText(ctx, 'SAVED!', (W - textWidth('SAVED!')) / 2, 50, '#9fd0ff', 1, '#10141a');
}
