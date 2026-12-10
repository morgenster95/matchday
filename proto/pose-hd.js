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
export const HATS = ['cap', 'beanie', 'headband', 'bandana', 'crown', 'horns', 'tophat', 'halo'];

// big cartoon eyes (white with a pupil looking forward), brow, smile, blush
function chibiFace(L, hc, hr, up, fw, k, look, skin) {
  const P = (f, u) => ({ x: hc.x + fw.x * f * hr + up.x * u * hr, y: hc.y + fw.y * f * hr + up.y * u * hr });
  // eye: white 2-3 px wide, dark pupil on the facing side, light catch on top
  const e = P(0.5, 0.05), ew = Math.max(2, Math.round(k * 1.3)), eh = ew + 1, dir = fw.x >= 0 ? 1 : -1;
  const ex0 = Math.round(e.x - ew / 2), ey0 = Math.round(e.y - eh / 2);
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) L.set(ex0 + x, ey0 + y, '#ffffff');
  const px0 = dir > 0 ? ex0 + ew - 1 : ex0;
  for (let y = 1; y < eh; y++) L.set(px0, ey0 + y, '#1a120c');
  if (ew > 2) for (let y = 1; y < eh; y++) L.set(px0 - dir, ey0 + y, y === 1 ? '#ffffff' : '#3a2a1c');
  for (let x = -1; x <= ew; x++) L.set(ex0 + x, ey0 - 2, shade(look.hair, 0.7));       // brow
  const m = P(0.78, -0.45); L.set(m.x, m.y, '#7a2a22'); L.set(m.x - dir, m.y - 1, '#7a2a22'); L.set(m.x - 2 * dir, m.y - 1, '#7a2a22'); // smile
  const c = P(0.3, -0.38); L.set(c.x, c.y, '#e88a7a'); L.set(c.x - dir, c.y, '#e88a7a');   // blush
  const ear = P(-0.25, 0); L.set(ear.x, ear.y, shade(skin, 0.78)); L.set(ear.x, ear.y + 1, shade(skin, 0.78));
}

// head items for the shop: drawn on top of the hair in the same pixel layer
function drawHat(L, hc, hr, up, fw, look) {
  const col = look.hatCol || '#d63a3a', dark = shade(col, 0.7), lit = shade(col, 1.25);
  const R = Math.ceil(hr * 2.4);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const d = Math.hypot(x + 0.5, y + 0.5) / hr, u = ((x + 0.5) * up.x + (y + 0.5) * up.y) / hr, f = ((x + 0.5) * fw.x + (y + 0.5) * fw.y) / hr;
    let c = null;
    switch (look.hat) {
      case 'cap': if (d <= 1.08 && u > 0.28) c = u > 0.8 ? lit : col; if (u > 0.2 && u < 0.42 && f > 0.4 && f < 1.75) c = dark; if (d < 0.4 && u > 0.95) c = '#ffffff'; break;
      case 'beanie': if (d <= 1.12 && u > 0.18) c = u < 0.4 ? lit : ((Math.round(f * hr) % 2) ? col : dark); if (Math.hypot(f, u - 1.25) < 0.3) c = '#ffffff'; break;
      case 'headband': if (d <= 1.08 && u > 0.3 && u < 0.52) c = col; if (f < -0.85 && f > -1.5 && u > 0.05 && u < 0.5 && Math.abs(u - 0.35 + (f + 0.85) * 0.4) < 0.12) c = col; break;
      case 'bandana': if (d <= 1.1 && u > 0.32) c = ((x + y) % 4 === 0) ? '#ffffff' : col; if (f < -0.9 && f > -1.6 && u > 0.05 && u < 0.5 && Math.abs(u - 0.3 + (f + 0.9) * 0.3) < 0.16) c = dark; break;
      case 'crown': if (u > 0.7 && u < 1.0 + (Math.abs(Math.round(f * 3)) % 2 ? 0 : 0.3) && Math.abs(f) < 0.8) c = u < 0.82 ? '#c8962a' : '#f2d22e'; if (Math.abs(f) < 0.12 && u > 0.76 && u < 0.86) c = '#d63a3a'; break;
      case 'horns': if (d <= 1.1 && u > 0.3) c = u > 0.8 ? '#c8c8d0' : '#8a8a96'; if (u > 0.3 && u < 0.42 && d <= 1.12) c = '#6a4a2a';
        for (const s of [-1, 1]) { const hx = s * 1.05 + s * (u - 0.6) * 0.5; if (u > 0.55 && u < 1.55 && Math.abs(f - hx) < 0.22 - (u - 0.55) * 0.12) c = '#f2ead8'; } break;
      case 'tophat': if (u > 0.55 && u < 0.72 && Math.abs(f) < 1.25) c = '#1e1e24'; if (u >= 0.72 && u < 1.9 && Math.abs(f) < 0.78) c = u < 0.95 ? col : '#2a2a32'; break;
      case 'halo': if (Math.abs(u - 1.45) < 0.14 && Math.abs(f) < 0.95 && Math.abs(f) > 0.35) c = '#fff3a0'; if (Math.abs(u - 1.45) < 0.14 && Math.abs(f) <= 0.35) c = '#f2d22e'; break;
    }
    if (c) L.set(hc.x + x, hc.y + y, c);
  }
}

export function drawPoseHD(ctx, p, look, gy, ox = 0, flip = false, k = 2.3) {
  // joints of the base pose (14 px figure), scaled up by k around the feet
  const J0 = joints({ ...p, x: 0, h: 0 }, 0);   // hip at 0: the layer is centred on the hip, so jumps never clip
  const S = (q) => ({ x: q.x * k, y: q.y * k });
  const J = {}; for (const n in J0) J[n] = n === 'up' ? J0.up : S(J0[n]);
  const LEG = look.chibi ? 0.68 : 1;                    // brand style: short legs, short body, big head
  if (look.chibi) {
    const sc = (o, q, f) => ({ x: o.x + (q.x - o.x) * f, y: o.y + (q.y - o.y) * f });
    for (const n of ['kneeL', 'footL', 'kneeR', 'footR']) J[n] = sc(J.hip, J[n], LEG);
    const sh0 = J.sh; J.sh = sc(J.hip, J.sh, 0.78);
    for (const n of ['elbowL', 'handL', 'elbowR', 'handR']) { const q = sc(sh0, J[n], 0.8); J[n] = { x: q.x + J.sh.x - sh0.x, y: q.y + J.sh.y - sh0.y }; }
  }
  const pad = Math.ceil(15 * k);
  let L = layer(pad * 2, pad * 2);
  const OUT = '#14100c';
  const flush = () => { // outline the finished layer and copy it to the canvas, then start a new one
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      let c = L.get(x, y);
      if (!c) { if (L.get(x - 1, y) || L.get(x + 1, y) || L.get(x, y - 1) || L.get(x, y + 1)) c = OUT; else continue; }
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(ox + (flip ? -(x - pad) : x - pad)), Math.round(gy - p.h * k * LEG + y - pad), 1, 1);
    }
    L = layer(pad * 2, pad * 2);
  };
  const C = (q) => ({ x: q.x + pad, y: q.y + pad });   // into layer coordinates
  const part = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  const kit = look.kit, skin = look.skin, chibi = !!look.chibi;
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
    const bb = look.bootBody || '#1e1e1e';
    capsule(L, C(ft), C(toe), (chibi ? 0.62 : 0.5) * k, back ? shade(bb, 0.75) : bb, { flat: true });
    L.set(C(toe).x - fw.x, C(toe).y, look.boot || '#f2d22e');
  };

  arm(J.elbowL, J.handL, true);
  leg(J.kneeL, J.footL, true);
  flush();
  // torso: shirt, shorts at the hip, collar
  capsule(L, C(part(J.hip, J.sh, 0.25)), C(J.sh), (chibi ? 1.7 : 1.5) * k, kit.shirt, look.stripes ? { stripe: look.stripes } : {});
  capsule(L, C(J.hip), C(part(J.hip, J.sh, 0.3)), 1.35 * k, kit.shorts);
  // neck + head
  const hr = (chibi ? 2.7 : 1.35) * k;
  const headP = chibi ? { x: J.sh.x + J.up.x * hr * 0.85, y: J.sh.y + J.up.y * hr * 0.85 } : J.head;
  const neck = part(J.sh, headP, 0.45);
  capsule(L, C(J.sh), C(neck), 0.45 * k, shade(skin, 0.85));
  capsule(L, C(part(J.sh, J.head, 0.05)), C(part(J.sh, J.head, 0.2)), 0.7 * k, kit.shorts, { flat: true }); // collar
  const hc = C(headP);
  capsule(L, hc, hc, hr, skin);
  // hair
  const style = look.hairStyle || 'short';
  if (style !== 'bald') {
    const big = style === 'curly' ? 1.2 : 1;
    for (let y = -hr * 1.6; y <= hr * 1.6; y++) for (let x = -hr * 1.6; x <= hr * 1.6; x++) {
      const d = Math.hypot(x, y), upness = (x * J.up.x + y * J.up.y) / hr, back = -(x * fw.x + y * fw.y) / hr;
      let on = false;
      const fr = chibi ? 0.2 : 0; // chibi: hair sits higher, the face stays clear
      if (style === 'short') on = d <= hr + 0.3 && (upness > 0.25 + fr || (back > 0.45 + fr && upness > -0.3));
      if (style === 'buzz') on = d <= hr && upness > 0.45;
      if (style === 'curly') on = d <= hr * big + 0.6 && (upness > 0.0 + fr * 1.5 || back > 0.3 + fr);
      if (style === 'long') on = (d <= hr + 0.4 && (upness > 0.2 + fr || back > 0.3 + fr)) || (back > 0.5 && upness < 0.4 && upness > -1.3 && d <= hr * 1.5);
      if (style === 'mohawk') on = upness > 0.5 && Math.abs(x * fw.x + y * fw.y) < 0.9 && d <= hr + 1.2;
      if (on) L.set(hc.x + x, hc.y + y, (x + y) % 3 === 0 ? shade(look.hair, 1.3) : look.hair);
    }
  }
  if (chibi) chibiFace(L, hc, hr, J.up, fw, k, look, skin);
  else {
  // face: eye with highlight, brow, ear, nose shadow
  const eye = { x: hc.x + fw.x * hr * 0.55 + J.up.x * 0.1 * k, y: hc.y + fw.y * hr * 0.55 + J.up.y * 0.1 * k };
  L.set(eye.x, eye.y, '#1a120c');
  L.set(eye.x + J.up.x * 1.1, eye.y + J.up.y * 1.1, shade(look.hair, 0.8));
  L.set(hc.x - fw.x * 0.4 * k, hc.y - fw.y * 0.4 * k, shade(skin, 0.8));                                   // ear
  L.set(hc.x + fw.x * hr - J.up.x * 0.6 * k, hc.y + fw.y * hr - J.up.y * 0.6 * k, shade(skin, 0.78)); // nose/chin
  }
  if (look.hat) drawHat(L, hc, hr, J.up, fw, look);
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
