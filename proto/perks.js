// Patron perks (preview): extra goal celebrations in the same pose format as tricks.js. Side view, facing right, 96x56 scene.
import { run } from './pose.js';
const CZE = { kit: { shirt: '#d63a3a', shorts: '#f2f2f2', socks: '#2a55c9' }, skin: '#dba27a', hair: '#2a1d14' };
const GOLD = '#ffd84a';
const stand = { h: 6, la: -15, ra: 15 };
const mk = (id, name, cz, tier, effect, len, keys, crowd = 1.3, t0 = 0) => ({ t0, id, name, cz, who: tier, need: 'Patreon', effect, goal: null, len, crowd, actors: [{ look: { ...CZE, boots: GOLD }, keys }], ball: [] });

export const CELEBS = [
  mk('slide', 'KNEE SLIDE', 'Klouzání po kolenou', 'CAPTAIN', 'Runs to the corner and slides on both knees, arms wide.', 2.8,
    [...run(8, 40, 0, 0.7), [0.78, { x: 42, h: 5, r: 10, lt: 30, ls: 40, rt: -20, rs: 30, la: 60, ra: 60 }],
      [0.92, { x: 46, h: 3.3, r: 28, lt: 20, ls: 110, rt: -40, rs: 120, la: 150, ra: 150 }], [1.5, { x: 62, h: 3.3, r: 30, lt: 20, ls: 110, rt: -40, rs: 120, la: 160, ra: 160 }],
      [2.0, { x: 64, h: 3.4, r: 32, lt: 20, ls: 110, rt: -40, rs: 120, la: 165, ra: 165 }], [2.5, { x: 64, h: 5, r: 10, la: 160, ra: 160 }], [2.8, { x: 64, h: 6, la: 160, ra: 160 }]], 1.3, 0.7),
  mk('plane', 'AIRPLANE', 'Letadlo', 'SUPPORTER', 'Arms out like wings, runs a lap along the touchline.', 3.0,
    [...run(6, 46, 0, 2.4, { r: -12, la: 100, ra: 85 }), [3.0, { x: 46, r: -12, la: 100, ra: 85 }]]),
  mk('roar', 'POWER LANDING', 'Dopad a řev', 'SUPPORTER', 'Big jump, lands wide with arms out and a roar.', 2.6,
    [[0, { x: 40, ...stand }], [0.3, { x: 40, h: 4.5, lt: -15, ls: 40, rt: -15, rs: 40, la: -40, ra: -40 }], [0.5, { x: 40, h: 15, la: 170, ra: 170, lt: 20, ls: 40, rt: 20, rs: 40 }],
      [0.75, { x: 40, h: 10, la: 140, ra: 140 }], [0.95, { x: 40, h: 4.2, r: -10, lt: 45, ls: 80, rt: -45, rs: 80, la: 100, ra: 100 }],
      [1.5, { x: 40, h: 4.4, r: 12, lt: 45, ls: 80, rt: -45, rs: 80, la: 100, ra: 100 }], [1.8, { x: 40, h: 4.2, r: -6, lt: 45, ls: 80, rt: -45, rs: 80, la: 100, ra: 100 }],
      [2.2, { x: 40, h: 4.4, r: 10, lt: 45, ls: 80, rt: -45, rs: 80, la: 100, ra: 100 }], [2.6, { x: 40, h: 4.2, r: 0, lt: 45, ls: 80, rt: -45, rs: 80, la: 100, ra: 100 }]]),
  mk('flex', 'STRONG MAN', 'Svalovec', 'CAPTAIN', 'Stops dead and flexes both arms, then turns to each stand.', 2.8,
    [[0, { x: 40, ...stand }], [0.4, { x: 40, h: 5.6, lt: 20, ls: 10, rt: -10, rs: 10, la: 90, le: 90, ra: 90, re: 90 }], [0.8, { x: 40, h: 6, r: 6, la: 95, le: 95, ra: 95, re: 95 }],
      [1.2, { x: 40, h: 5.7, r: -4, la: 90, le: 90, ra: 90, re: 90 }], [1.6, { x: 40, h: 6, r: 6, la: 95, le: 95, ra: 95, re: 95 }], [2.1, { x: 40, h: 5.7, r: -4, la: 90, le: 90, ra: 90, re: 90 }], [2.8, { x: 40, h: 6, la: 90, le: 90, ra: 90, re: 90 }]]),
  mk('salute', 'THE GENERAL', 'Generál', 'LEGEND', 'Stands tall, heels together, salutes the fans and bows.', 2.8,
    [[0, { x: 40, ...stand }], [0.5, { x: 40, h: 6.2, la: -8, ra: 112, re: 128 }], [1.5, { x: 40, h: 6.2, la: -8, ra: 112, re: 128 }],
      [1.9, { x: 40, h: 5.6, r: -28, lt: 10, la: 10, ra: 25 }], [2.3, { x: 40, h: 5.6, r: -28, la: 10, ra: 25 }], [2.8, { x: 40, h: 6, la: -8, ra: 112, re: 128 }]]),
  mk('heli', 'HELICOPTER', 'Vrtulník', 'LEGEND', 'Spins both arms like rotor blades while bouncing on the spot.', 2.6,
    [[0, { x: 40, ...stand }], [0.2, { x: 40, h: 5.5, la: 90, ra: 90 }], [0.5, { x: 40, h: 8, la: 270, ra: 270 }], [0.8, { x: 40, h: 5.5, la: 450, ra: 450 }], [1.1, { x: 40, h: 8, la: 630, ra: 630 }],
      [1.4, { x: 40, h: 5.5, la: 810, ra: 810 }], [1.7, { x: 40, h: 8, la: 990, ra: 990 }], [2.0, { x: 40, h: 5.5, la: 1170, ra: 1170 }], [2.6, { x: 40, h: 6, la: 1350, ra: 1350 }]]),
];
