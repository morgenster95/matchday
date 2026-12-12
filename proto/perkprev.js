// Live previews of the patron perks (goal celebrations and boot trails) for the player screen. Same figures and particles as the match viewer.
import { VARIANTS, buildSprite, buildPosed, buildFrontPosed } from './styles.js';
import { poseAt } from './pose.js';
import { CELEBS } from './perks.js';
import { stadiumCanvas } from './fut.js';

const FIRE = ['#fff3b8', '#ffd84a', '#ff9a2a', '#e0402a', '#7a2a22'], RB = ['#e83a3a', '#ff9a2a', '#ffd84a', '#3fbf5a', '#2a9df4', '#9a5cf0'];
const W = 120, H = 72, GY = 60, CROP = 80;   // logical pixels, shown scaled up by CSS
const dot = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };

// cv.dataset.kind = 'cel:slide' | 'trail:fire' | 'cel:' (none)
export function startPreview(cv, look) {
  cv.width = W; cv.height = H; const c = cv.getContext('2d'); let t0 = performance.now(), last = '', parts = [], n = 0;
  let shx = W / 2;
  const frame = (now) => {
    if (!cv.isConnected) return;
    const kind = cv.dataset.kind || '', [type, id] = kind.split(':');
    if (kind !== last) { last = kind; t0 = now; parts = []; }
    const t = (now - t0) / 1000; c.clearRect(0, 0, W, H);
    c.drawImage(stadiumCanvas(), 0, CROP, 120, 72, 0, 0, W, H);   // the night stadium behind the player
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(Math.round(shx), GY + 1, 7, 1.6, 0, 0, 7); c.fill();
    if (type === 'cel' && id) {
      const sc = CELEBS.find((x) => x.id === id);
      if (sc) {
        const keys = sc.actors[0].keys, a = sc.t0 || 0, len = sc.len - a, tt = a + (t % (len + 0.7)), p = poseAt(keys, Math.min(tt, sc.len));
        const xs = keys.map((k) => k[1].x ?? 40), lo = Math.min(...xs), hi = Math.max(...xs);   // wide moves (slide, plane) fill the box
        const wide = hi - lo > 20, sx = wide ? (W - 40) / (hi - lo) : 1, px = wide ? 20 + (p.x - lo) * sx : W / 2 + (p.x - 40);
        shx = px;
        for (const q of (sc.view === 'front' ? buildFrontPosed : buildPosed)(VARIANTS.G, { ...look, boots: '#ffd84a' }, { ...p, x: 0 })) dot(c, px + q.x, GY + q.y, 1, 1, q.c);
      }
    } else {
      const run = type === 'trail' && id, x = run ? 6 + ((t * 30) % (W - 10)) : W / 2; shx = x;
      const pose = run ? ['idle', 'run1', 'idle', 'run3'][Math.floor(t * 8) % 4] : 'idle';
      if (run && (n++ % 2 === 0)) {
        const bx = x - 2, y = GY, R = Math.random, k = id, i = n;
        const P = (o) => parts.push({ t, k, ...o });
        if (k === 'spark' || k === 'gold') P({ x: bx + (R() - 0.5) * 3, y: y - R() * 3, life: 0.6, c: ['#ffd84a', '#f29a2a', '#fff3b8'][i % 3] });
        else if (k === 'neon') P({ x: bx + (R() - 0.5) * 3, y: y - R() * 3, life: 0.6, c: ['#5fe0ff', '#7a8cff', '#e6ffff'][i % 3] });
        else if (k === 'streak') P({ x: bx, y: y - 2 - Math.floor(R() * 9), life: 0.35, w: 5 + Math.floor(R() * 6), c: i % 2 ? '#fff' : '#ffd84a' });
        else if (k === 'fire') for (const o of [-1, 1]) P({ x: bx + o * 0.5, y: y - 1 + (R() - 0.5) * 2, life: 0.75, v: 5 + R() * 4 });
        else if (k === 'rainbow') P({ x: bx, y: y - 1, life: 1.0 });
        else if (k === 'stars' && i % 2) P({ x: bx + (R() - 0.5) * 6, y: y - 2 - R() * 6, life: 0.9, c: i % 4 === 1 ? '#fff3b8' : '#ffd84a' });
      }
      parts = parts.filter((q) => t - q.t < q.life);
      for (const q of parts) {
        const age = (t - q.t) / q.life; c.globalAlpha = Math.max(0, 1 - age * age);
        if (q.k === 'streak') dot(c, q.x - q.w * (1 - age), q.y, Math.max(1, q.w * (1 - age)), 1, q.c);
        else if (q.k === 'fire') dot(c, q.x, q.y - age * q.v, age < 0.5 ? 2 : 1, age < 0.5 ? 2 : 1, FIRE[Math.min(4, Math.floor(age * 5))]);
        else if (q.k === 'rainbow') for (let r = 0; r < 6; r++) dot(c, q.x, q.y - 6 + r, 2, 1, RB[r]);
        else if (q.k === 'stars') { const yy = q.y - age * 8, xx = q.x; const col = Math.floor(age * 6) % 2 ? q.c : '#fff'; dot(c, xx, yy - 1, 1, 3, col); dot(c, xx - 1, yy, 3, 1, col); }
        else dot(c, q.x, q.y - age * q.life * 6, 2, 2, q.c);
      }
      c.globalAlpha = 1;
      for (const q of buildSprite(VARIANTS.G, { ...look, boots: '#ffd84a' }, pose)) dot(c, x + q.x, GY + q.y, 1, 1, q.c);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
