// Pixel art for the game-style player screen: stadium backdrop, locker room scene, stat icons, item icons (all drawn in code, same pixel grid style as the game).
import { VARIANTS, buildSprite } from './styles.js';

// an older cached index.html may not link fut.css: add it from here, so the new screen is never shown without its styles
if (typeof document !== 'undefined' && !document.querySelector('link[href*="fut.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./fut.css', import.meta.url).href; document.head.appendChild(l); }

let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

// night stadium: sky, floodlights with beams, stands full of fans, ad boards, striped pitch. 120 x 200, shown pixelated.
let stadiumCv = null;
export function stadiumCanvas() {
  if (stadiumCv) return stadiumCv;
  seed = 11; const [cv, c] = mk(120, 200);
  for (let y = 0; y < 64; y++) R(c, 0, y, 120, 1, `rgb(${10 + y * 0.35 | 0},${24 + y * 0.9 | 0},${70 + y * 1.4 | 0})`);
  for (let i = 0; i < 40; i++) R(c, rnd() * 120 | 0, rnd() * 28 | 0, 1, 1, '#cfe3ff');                       // stars
  const light = (x) => {                                                                                       // floodlight tower with a beam
    R(c, x, 30, 2, 40, '#2a3d63'); R(c, x - 5, 18, 12, 9, '#26365a');
    for (let r = 0; r < 2; r++) for (let q = 0; q < 4; q++) R(c, x - 4 + q * 3, 19 + r * 4, 2, 2, '#fffbe0');
    c.fillStyle = 'rgba(255,248,200,.10)'; c.beginPath(); c.moveTo(x - 4, 27); c.lineTo(x + 6, 27); c.lineTo(x + 40 * (x < 60 ? 1 : -1) + 20, 120); c.lineTo(x + 40 * (x < 60 ? 1 : -1) - 30, 120); c.fill();
  };
  light(8); light(110);
  R(c, 0, 52, 120, 50, '#16285a');                                                                              // stands
  for (let tier = 0; tier < 4; tier++) {
    const y0 = 54 + tier * 11; R(c, 0, y0 + 9, 120, 2, '#0d1b3f');
    for (let x = 0; x < 120; x += 2) for (let y = y0; y < y0 + 9; y += 2) if (rnd() < 0.8) R(c, x, y, 1, 1, ['#e84b3c', '#f2f2f2', '#2f7ae8', '#ffd84a', '#7ad8ff', '#8a96b8'][rnd() * 6 | 0]);
  }
  for (let x = 0; x < 120; x += 30) R(c, x, 52, 1, 50, 'rgba(8,16,40,.5)');                                     // gaps between sections
  const ads = ['#e84b3c', '#2f7ae8', '#f2d22e', '#3fbf5a', '#f2f2f2'];
  for (let x = 0; x < 120; x += 12) { R(c, x, 102, 12, 6, ads[(x / 12) % 5 | 0]); R(c, x + 2, 104, 8, 2, 'rgba(0,0,0,.25)'); }
  for (let y = 108; y < 200; y += 12) { R(c, 0, y, 120, 12, ((y - 108) / 12) % 2 ? '#2f9a3a' : '#38a843'); }
  c.fillStyle = 'rgba(255,255,255,.55)';
  R(c, 8, 118, 104, 1, 'rgba(255,255,255,.55)'); R(c, 8, 118, 1, 70, 'rgba(255,255,255,.55)'); R(c, 111, 118, 1, 70, 'rgba(255,255,255,.55)');
  R(c, 30, 118, 60, 1, 'rgba(255,255,255,.55)'); R(c, 30, 118, 1, 26, 'rgba(255,255,255,.55)'); R(c, 89, 118, 1, 26, 'rgba(255,255,255,.55)'); R(c, 30, 144, 60, 1, 'rgba(255,255,255,.55)');
  for (let a = 0; a < 3.2; a += 0.08) R(c, 60 + Math.cos(a) * 16 | 0, 144 + Math.sin(a) * 16 | 0, 1, 1, 'rgba(255,255,255,.55)');
  const g = c.createLinearGradient(0, 100, 0, 200); g.addColorStop(0, 'rgba(8,20,50,0)'); g.addColorStop(1, 'rgba(8,20,50,.45)'); c.fillStyle = g; c.fillRect(0, 100, 120, 100);
  return (stadiumCv = cv);
}
export const stadiumUrl = () => stadiumCanvas().toDataURL();

// locker room: blue lockers, an open one with a red number 7 shirt, a wooden bench, a bag, a lamp with a cone of light. 120 x 84.
export function lockerScene(cv) {
  cv.width = 120; cv.height = 84; const c = cv.getContext('2d'); seed = 5;
  R(c, 0, 0, 120, 84, '#1c3a63');
  for (let x = 0; x < 120; x += 8) R(c, x, 0, 1, 56, 'rgba(0,0,0,.12)');
  const locker = (x) => {
    R(c, x, 8, 26, 50, '#2f6aa8'); R(c, x, 8, 26, 2, '#4a8ad0'); R(c, x + 2, 12, 22, 42, '#2a5f9a');
    for (let i = 0; i < 4; i++) R(c, x + 6 + i * 4, 15, 2, 5, '#183e6a'); R(c, x + 21, 34, 2, 7, '#cfd8e8');
    R(c, x + 10, 44, 6, 6, '#e0b030'); R(c, x + 11, 45, 4, 4, '#f2d22e');
  };
  locker(2); locker(30); locker(58);
  R(c, 88, 8, 30, 50, '#16305a'); R(c, 90, 10, 26, 46, '#0f2347'); R(c, 90, 10, 26, 3, '#2f6aa8');                // open locker
  R(c, 100, 16, 6, 2, '#aab4c8'); R(c, 94, 18, 18, 18, '#d83a3a'); R(c, 94, 18, 3, 6, '#b02828'); R(c, 109, 18, 3, 6, '#b02828'); R(c, 100, 18, 6, 2, '#1c3a63');
  R(c, 101, 22, 4, 9, '#fff'); R(c, 100, 22, 6, 2, '#fff'); R(c, 103, 24, 2, 7, '#fff');                           // "7"
  R(c, 92, 38, 22, 3, '#f2f2f2'); R(c, 92, 41, 22, 3, '#c8d4e8'); R(c, 92, 44, 22, 3, '#f2f2f2');                  // folded towels
  R(c, 0, 62, 120, 22, '#3a4f6e'); for (let x = 0; x < 120; x += 12) R(c, x, 62, 1, 22, 'rgba(0,0,0,.18)'); for (let y = 62; y < 84; y += 7) R(c, 0, y, 120, 1, 'rgba(0,0,0,.14)');
  R(c, 4, 54, 82, 5, '#c0833c'); R(c, 4, 54, 82, 1, '#e0a05a'); R(c, 4, 59, 82, 1, '#7a4a1a'); R(c, 8, 59, 3, 12, '#5a3a1a'); R(c, 78, 59, 3, 12, '#5a3a1a');   // bench
  R(c, 6, 46, 16, 8, '#27407a'); R(c, 6, 46, 16, 2, '#3a5aa0'); R(c, 10, 49, 8, 3, '#e8eefc'); R(c, 14, 48, 1, 5, '#1c3a63');   // sports bag
  R(c, 70, 50, 10, 4, '#e8eefc'); R(c, 72, 50, 2, 3, '#1e1e1e'); R(c, 76, 50, 2, 3, '#1e1e1e');                       // boots on the bench
  const L = c.createRadialGradient(60, 0, 2, 60, 70, 60); c.save(); c.fillStyle = 'rgba(255,240,170,.22)'; c.beginPath(); c.moveTo(52, 6); c.lineTo(68, 6); c.lineTo(96, 76); c.lineTo(24, 76); c.fill(); c.restore();
  R(c, 56, 0, 8, 2, '#222d44'); R(c, 52, 2, 16, 4, '#2a3750'); R(c, 54, 6, 12, 1, '#fff6c0');                        // lamp
  c.fillStyle = 'rgba(255,238,160,.35)'; c.beginPath(); c.ellipse(60, 76, 26, 5, 0, 0, 7); c.fill();                  // pool of light on the floor
}

// small pixel icons (K black, W white, B blue, O orange, Y yellow, G green, R red)
const PAL = { K: '#0a0d1a', W: '#ffffff', B: '#3f8cf0', O: '#ff8a1f', Y: '#ffd84a', G: '#57d95a', R: '#e84b3c', g: '#9fb4d8' };
const ICONS = {
  ball: ['..KKKKK..', '.KWWWWWK.', 'KWWKKKWWK', 'KWKKKKKWK', 'KWKKKKKWK', 'KWWKKKWWK', 'KWWWWWWWK', '.KWWWWWK.', '..KKKKK..'],
  cone: ['....K....', '...KOK...', '...KOK...', '..KWWWK..', '..KOOOK..', '.KWWWWWK.', '.KOOOOOK.', 'KKKKKKKKK', 'KKKKKKKKK'],
  boot: ['..KKK....', '..KBK....', '..KBK....', '..KBBK...', '..KBBBKK.', '.KBBBBBBK', '.KWBBBBBK', '.KKKKKKKK', '.........'],
  shield: ['KKKKKKKKK', 'KBBBBBBBK', 'KBWBBBBBK', 'KBWBBBBBK', 'KBBBBBBBK', '.KBBBBBK.', '..KBBBK..', '...KBK...', '....K....'],
  glove: ['..K.K.K..', '.KYKYKYK.', '.KYKYKYKK', '.KYYYYYYK', '.KYYYYYYK', '..KYYYYK.', '..KYYYYK.', '...KKKK..', '.........'],
  bolt: ['...KKKK..', '..KYYK...', '..KYYK...', '.KYYYYYK.', '..KKYYK..', '...KYYK..', '...KYK...', '...KK....', '.........'],
  arrow: ['....K....', '....KK...', 'KKKKGGK..', 'KGGGGGGK.', 'KGGGGGGGK', 'KGGGGGGK.', 'KKKKGGK..', '....KK...', '....K....'],
  trophy: ['.KKKKKKKKK.', 'KKYYWYYYYKK', 'K.KYWYYYYK.K', 'K.KYWYYYYK.K', '.KKYYYYYYKK.', '..KKYYYYKK..', '....KYYK....', '....KYYK....', '...KKYYKK...', '..KYYYYYYK..', '..KKKKKKKK..'],
};
export const STAT_ICON = { shoot: 'ball', pass: 'cone', pace: 'boot', def: 'shield', gk: 'glove', ref: 'bolt', dist: 'arrow' };
const cache = {};
export function iconUrl(name) {
  if (cache[name]) return cache[name];
  const rows = ICONS[name], [cv, c] = mk(rows[0].length, rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') R(c, x, y, 1, 1, PAL[ch]); }));
  return (cache[name] = cv.toDataURL());
}

// the item itself (hat or boots), taken from the game's own sprite: the pixels that change when the item is worn
export function itemIcon(cv, it, look, hat, px = 4) {
  const key = (t) => t.x + ',' + t.y, base = new Map(buildSprite(VARIANTS.G, { ...look, hat: undefined, bootBody: undefined, boot: undefined }, 'idle').map((t) => [key(t), t.c]));
  const worn = buildSprite(VARIANTS.G, { ...look, ...it.look }, 'idle');
  const diff = worn.filter((t) => base.get(key(t)) !== t.c);
  if (!diff.length) { cv.width = cv.height = 1; return; }
  const x0 = Math.min(...diff.map((t) => t.x)), x1 = Math.max(...diff.map((t) => t.x)), y0 = Math.min(...diff.map((t) => t.y)), y1 = Math.max(...diff.map((t) => t.y));
  const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.max(1, Math.min(px, Math.floor(44 / w), Math.floor(30 / h)));
  cv.width = w * s; cv.height = h * s; const c = cv.getContext('2d');
  for (const t of diff) R(c, (t.x - x0) * s, (t.y - y0) * s, s, s, t.c);
}

// a boot drawn in profile in the item's colours (body, sole accent)
export function bootIcon(cv, it, px = 4) {
  const rows = ['..KKKK......', '..KBBK......', '..KBBK......', '..KBBBK.....', '..KBBBBKKK..', '.KBBBBBBBBK.', '.KBBBBBBBBK.', '.KAAAAAAAAK.', '..KKKKKKKKK.'];
  const cols = { K: '#0a0d1a', B: it.look.bootBody || '#888', A: it.look.boot || '#fff' };
  cv.width = 12 * px; cv.height = 9 * px; const c = cv.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') R(c, x * px, y * px, px, px, cols[ch]); }));
}
