// Detailed footballer (24-32 px tall) drawn in code from the same poses as pose.js:
// body parts are pixel capsules with light/shadow, a dark outline, face, hair styles, boots.
import { joints } from './pose.js';

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

// pixel layer: draw parts into a grid, then outline and copy to the canvas
function layer(w, h) {
  const px = new Array(w * h).fill(null);
  return {
    w, h, px,
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c; },
    get(x, y) { return x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null; },
  };
}

// capsule from a to b with radius r, lit from the top-left
function capsule(L, a, b, r, col, opt = {}) {
  const minx = Math.floor(Math.min(a.x, b.x) - r - 1), maxx = Math.ceil(Math.max(a.x, b.x) + r + 1);
  const miny = Math.floor(Math.min(a.y, b.y) - r - 1), maxy = Math.ceil(Math.max(a.y, b.y) + r + 1);
  const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy || 1;
  const lit = shade(col, 1.18), dark = shade(col, 0.72);
  for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
    const cx = x + 0.5, cy = y + 0.5;
    let t = ((cx - a.x) * dx + (cy - a.y) * dy) / len2; t = Math.max(0, Math.min(1, t));
    const qx = a.x + dx * t, qy = a.y + dy * t, ox = cx - qx, oy = cy - qy, d = Math.hypot(ox, oy);
    if (d > r) continue;
    const light = (-ox * 0.6 - oy * 0.8) / (r || 1);  // light from top-left
    let c = col;
    if (light > 0.45 && !opt.flat) c = lit; else if (light < -0.35 && !opt.flat) c = dark;
    if (opt.stripe && Math.abs(((x * 0.7 + y) | 0) % 4) < 1) c = opt.stripe;
    L.set(x, y, c);
  }
}

const HAIRS = ['short', 'buzz', 'curly', 'long', 'bald', 'mohawk'];

export function drawPoseHD(ctx, p, look, gy, ox = 0, flip = false, k = 2.3) {
  // joints of the base pose (14 px figure), scaled up by k around the feet
  const J0 = joints({ ...p, x: 0, h: 0 }, 0);   // hip at 0: the layer is centred on the hip, so jumps never clip
  const S = (q) => ({ x: q.x * k, y: q.y * k });
  const J = {}; for (const n in J0) J[n] = n === 'up' ? J0.up : S(J0[n]);
  const pad = Math.ceil(15 * k);
  let L = layer(pad * 2, pad * 2);
  const OUT = '#14100c';
  const flush = () => { // outline the finished layer and copy it to the canvas, then start a new one
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      let c = L.get(x, y);
      if (!c) { if (L.get(x - 1, y) || L.get(x + 1, y) || L.get(x, y - 1) || L.get(x, y + 1)) c = OUT; else continue; }
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(ox + (flip ? -(x - pad) : x - pad)), Math.round(gy - p.h * k + y - pad), 1, 1);
    }
    L = layer(pad * 2, pad * 2);
  };
  const C = (q) => ({ x: q.x + pad, y: q.y + pad });   // into layer coordinates
  const part = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  const kit = look.kit, skin = look.skin;
  const fw = { x: -J.up.y, y: J.up.x };                // facing direction (perpendicular to body)

  const arm = (el, ha, back) => {
    const sh = C(J.sh);
    capsule(L, sh, C(part(J.sh, el, 0.55)), 0.75 * k, back ? shade(kit.shirt, 0.8) : kit.shirt);
    capsule(L, C(part(J.sh, el, 0.5)), C(el), 0.5 * k, back ? shade(skin, 0.85) : skin);
    capsule(L, C(el), C(ha), 0.48 * k, back ? shade(skin, 0.85) : skin);
  };
  const leg = (kn, ft, back) => {
    const f = back ? 0.82 : 1;
    capsule(L, C(J.hip), C(part(J.hip, kn, 0.6)), 0.95 * k, shade(kit.shorts, f));
    capsule(L, C(part(J.hip, kn, 0.55)), C(kn), 0.68 * k, shade(skin, f));
    capsule(L, C(kn), C(ft), 0.6 * k, shade(kit.socks, f));
    // boot: points forward from the ankle
    const toe = { x: ft.x + fw.x * 0.9 * k + J.up.x * -0.1 * k, y: ft.y + fw.y * 0.9 * k };
    capsule(L, C(ft), C(toe), 0.5 * k, back ? '#141414' : '#1e1e1e', { flat: true });
    L.set(C(toe).x - fw.x, C(toe).y, look.boot || '#f2d22e');
  };

  arm(J.elbowL, J.handL, true);
  leg(J.kneeL, J.footL, true);
  flush();
  // torso: shirt, shorts at the hip, collar
  capsule(L, C(part(J.hip, J.sh, 0.25)), C(J.sh), 1.5 * k, kit.shirt, look.stripes ? { stripe: look.stripes } : {});
  capsule(L, C(J.hip), C(part(J.hip, J.sh, 0.3)), 1.35 * k, kit.shorts);
  // neck + head
  const neck = part(J.sh, J.head, 0.45);
  capsule(L, C(J.sh), C(neck), 0.45 * k, shade(skin, 0.85));
  capsule(L, C(part(J.sh, J.head, 0.05)), C(part(J.sh, J.head, 0.2)), 0.7 * k, kit.shorts, { flat: true }); // collar
  const hc = C(J.head), hr = 1.35 * k;
  capsule(L, hc, hc, hr, skin);
  // hair
  const style = look.hairStyle || 'short';
  if (style !== 'bald') {
    const big = style === 'curly' ? 1.2 : 1;
    for (let y = -hr * 1.6; y <= hr * 1.6; y++) for (let x = -hr * 1.6; x <= hr * 1.6; x++) {
      const d = Math.hypot(x, y), upness = (x * J.up.x + y * J.up.y) / hr, back = -(x * fw.x + y * fw.y) / hr;
      let on = false;
      if (style === 'short') on = d <= hr + 0.3 && (upness > 0.25 || (back > 0.45 && upness > -0.3));
      if (style === 'buzz') on = d <= hr && upness > 0.45;
      if (style === 'curly') on = d <= hr * big + 0.6 && (upness > 0.0 || back > 0.3);
      if (style === 'long') on = (d <= hr + 0.4 && (upness > 0.2 || back > 0.3)) || (back > 0.5 && upness < 0.4 && upness > -1.3 && d <= hr * 1.5);
      if (style === 'mohawk') on = upness > 0.5 && Math.abs(x * fw.x + y * fw.y) < 0.9 && d <= hr + 1.2;
      if (on) L.set(hc.x + x, hc.y + y, (x + y) % 3 === 0 ? shade(look.hair, 1.3) : look.hair);
    }
  }
  // face: eye with highlight, brow, ear, nose shadow
  const eye = { x: hc.x + fw.x * hr * 0.55 + J.up.x * 0.1 * k, y: hc.y + fw.y * hr * 0.55 + J.up.y * 0.1 * k };
  L.set(eye.x, eye.y, '#1a120c');
  L.set(eye.x + J.up.x * 1.1, eye.y + J.up.y * 1.1, shade(look.hair, 0.8));
  L.set(hc.x - fw.x * 0.4 * k, hc.y - fw.y * 0.4 * k, shade(skin, 0.8));                                   // ear
  L.set(hc.x + fw.x * hr - J.up.x * 0.6 * k, hc.y + fw.y * hr - J.up.y * 0.6 * k, shade(skin, 0.78)); // nose/chin
  // shirt number on the back
  if (look.number) {
    const nb = C(part(J.hip, J.sh, 0.6)), bx = nb.x - fw.x * 0.8 * k, by = nb.y - fw.y * 0.8 * k;
    L.set(bx, by, look.numberCol || '#ffffff'); L.set(bx + J.up.x, by + J.up.y, look.numberCol || '#ffffff');
  }

  flush();
  leg(J.kneeR, J.footR, false);
  arm(J.elbowR, J.handR, false);
  flush();
}
export { HAIRS };
