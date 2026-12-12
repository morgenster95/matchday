// Patron perks (preview): extra goal celebrations in the same pose format as tricks.js. Side view, facing right, 96x56 scene.
import { run } from './pose.js';
const CZE = { kit: { shirt: '#d63a3a', shorts: '#f2f2f2', socks: '#2a55c9' }, skin: '#dba27a', hair: '#2a1d14' };
const GOLD = '#ffd84a';
const stand = { h: 6, la: -15, ra: 15 };
const mk = (id, name, cz, tier, effect, len, keys, crowd = 1.3, t0 = 0, view = 'side') => ({ t0, view, id, name, cz, who: tier, need: 'Patreon', effect, goal: null, len, crowd, actors: [{ look: { ...CZE, boots: GOLD }, keys }], ball: [] });

// FRONT view (the figure faces the camera like the front sprite): arms and legs are real limbs. la/ra = arm angle from hanging down, outward (90 = out, 180 = up),
// le/re = extra elbow bend, lt/rt = leg swing outward, ls/rs = knee bend, r = roll of the body. See buildFrontPosed in styles.js.
const F = (o) => ({ la: 4, ra: 4, le: 0, re: 0, lt: 0, rt: 0, ls: 0, rs: 0, r: 0, h: 6, ...o });
const hop = (x0, x1, t0, t1) => { const out = [], n = Math.round((t1 - t0) / 0.3); for (let k = 0; k <= n; k++) { const s = k % 2 ? 1 : -1; out.push([t0 + ((t1 - t0) * k) / n, F({ x: x0 + ((x1 - x0) * k) / n, h: k % 2 ? 6.4 : 5.6, r: 13 * s, la: 92, ra: 92, lt: 10 * (s > 0 ? 1 : 0), rt: 10 * (s < 0 ? 1 : 0) })]); } return out; };
export const CELEBS = [
  mk('slide', 'KNEE SLIDE', 'Klouzání po kolenou', 'SPONSOR', 'Runs to the corner and slides on both knees, arms wide.', 2.8,
    [...run(8, 40, 0, 0.7), [0.78, { x: 42, h: 5, r: 10, lt: 30, ls: 40, rt: -20, rs: 30, la: 60, ra: 60 }],
      [0.92, { x: 46, h: 3.3, r: 28, lt: 20, ls: 110, rt: -40, rs: 120, la: 150, ra: 150 }], [1.5, { x: 62, h: 3.3, r: 30, lt: 20, ls: 110, rt: -40, rs: 120, la: 160, ra: 160 }],
      [2.0, { x: 64, h: 3.4, r: 32, lt: 20, ls: 110, rt: -40, rs: 120, la: 165, ra: 165 }], [2.5, { x: 64, h: 5, r: 10, la: 160, ra: 160 }], [2.8, { x: 64, h: 6, la: 160, ra: 160 }]], 1.3, 0.7),
  mk('plane', 'AIRPLANE', 'Letadlo', 'SUPPORTER', 'Arms out like wings, runs a lap along the touchline.', 3.0,
    [...hop(6, 46, 0, 2.7), [3.0, F({ x: 46 })]], 1.3, 0, 'front'),
  mk('roar', 'POWER LANDING', 'Dopad a řev', 'SUPPORTER', 'Big jump, lands wide with arms out and a roar.', 2.6,
    [[0, F({ x: 40 })], [0.3, F({ x: 40, h: 4.5, la: 25, ra: 25, lt: 8, rt: 8, ls: 60, rs: 60 })], [0.5, F({ x: 40, h: 14, la: 168, ra: 168, lt: 6, rt: 6 })],
      [0.75, F({ x: 40, h: 10, la: 150, ra: 150 })], [0.95, F({ x: 40, h: 4.2, lt: 32, rt: 32, ls: 75, rs: 75, la: 100, ra: 100 })],
      [1.4, F({ x: 40, h: 4.4, r: 7, lt: 32, rt: 32, ls: 75, rs: 75, la: 100, ra: 100, le: 10, re: 10 })], [1.8, F({ x: 40, h: 4.2, r: -7, lt: 32, rt: 32, ls: 75, rs: 75, la: 100, ra: 100 })],
      [2.2, F({ x: 40, h: 4.4, r: 6, lt: 32, rt: 32, ls: 75, rs: 75, la: 100, ra: 100 })], [2.6, F({ x: 40, h: 6 })]], 1.3, 0, 'front'),
  mk('flex', 'STRONG MAN', 'Svalovec', 'SPONSOR', 'Stops dead and flexes both arms, then turns to each stand.', 2.8,
    [[0, F({ x: 40 })], [0.4, F({ x: 40, h: 5.7, lt: 6, rt: 6, la: 96, ra: 96, le: 80, re: 80 })], [0.8, F({ x: 40, h: 6, r: 6, la: 96, ra: 96, le: 84, re: 84 })], [1.2, F({ x: 40, h: 5.6, r: -6, la: 92, ra: 92, le: 76, re: 76 })],
      [1.6, F({ x: 40, h: 6, r: 6, la: 96, ra: 96, le: 84, re: 84 })], [2.1, F({ x: 40, h: 5.6, r: -6, la: 92, ra: 92, le: 76, re: 76 })], [2.8, F({ x: 40, h: 6 })]], 1.3, 0, 'front'),
  mk('salute', 'THE GENERAL', 'Generál', 'CHAIRMAN', 'Stands tall, heels together, salutes the fans.', 2.8,
    [[0, F({ x: 40 })], [0.3, F({ x: 40, h: 6.8 })], [0.5, F({ x: 40, h: 6, ra: 112, re: 88 })], [1.5, F({ x: 40, h: 6, ra: 114, re: 90 })], [1.7, F({ x: 40, h: 6.7, ra: 114, re: 90 })], [1.9, F({ x: 40, h: 6, ra: 114, re: 90 })],
      [2.4, F({ x: 40, h: 6, ra: 30, re: 20 })], [2.8, F({ x: 40, h: 6 })]], 1.3, 0, 'front'),
  mk('heli', 'HELICOPTER', 'Vrtulník', 'CHAIRMAN', 'Spins both arms like rotor blades while bouncing on the spot.', 2.6,
    [[0, F({ x: 40 })], ...Array.from({ length: 48 }, (_, k) => { const t = 0.15 + k * 0.05, th = (t - 0.15) * 540; return [t, F({ x: 40, h: 6 + 1.4 * Math.sin(t * 16), la: th, ra: 180 - th, lt: 5 * (Math.sin(t * 16) > 0), rt: 5 * (Math.sin(t * 16) > 0) })]; }), [2.6, F({ x: 40 })]], 1.3, 0, 'front'),
];
