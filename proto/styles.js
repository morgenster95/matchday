// Style variants for the footballers: crisp pixel figures built from rectangles (like the 14 px match sprite),
// one generator with different proportions, outline and shading. Items (hats, boots) are drawn from the head box,
// so any item fits any style. Facing right, 3/4 front view, ground at y = 0.

export const VARIANTS = {
  A: { name: 'A  ORIGINAL 14', hw: 3, hh: 3, tw: 4, th: 4, sh: 2, leg: 3, lw: 1, gap: 2, aw: 1, arm: 2, neck: 0, outline: false, shade: false, eye: 'dot' },
  B: { name: 'B  OUTLINE 16', hw: 4, hh: 4, tw: 5, th: 5, sh: 2, leg: 4, lw: 2, gap: 1, aw: 1, arm: 4, neck: 0, outline: true, shade: true, eye: 'dot' },
  C: { name: 'C  CUTE 16', hw: 6, hh: 5, tw: 5, th: 4, sh: 2, leg: 3, lw: 2, gap: 1, aw: 1, arm: 3, neck: 0, outline: true, shade: true, eye: 'two' },
  D: { name: 'D  CHUNKY 20', hw: 5, hh: 5, tw: 6, th: 6, sh: 3, leg: 5, lw: 2, gap: 2, aw: 2, arm: 5, neck: 1, outline: true, shade: true, eye: 'white' },
  F: { name: 'E  FLAT 20 NO OUTLINE', hw: 5, hh: 5, tw: 6, th: 6, sh: 3, leg: 5, lw: 2, gap: 2, aw: 2, arm: 5, neck: 1, outline: false, shade: true, eye: 'white' },
  G: { name: 'F  CUTE 20', hw: 8, hh: 7, tw: 6, th: 5, sh: 2, leg: 4, lw: 2, gap: 2, aw: 2, arm: 4, neck: 0, outline: true, shade: true, eye: 'two' },
  E: { name: 'G  ATHLETIC 24', hw: 5, hh: 6, tw: 7, th: 7, sh: 3, leg: 7, lw: 2, gap: 2, aw: 2, arm: 6, neck: 1, outline: true, shade: true, eye: 'white' },
};

const OUT = '#14100c';
const sh = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
};

// pose: 'idle' | 'run1' | 'run3' | 'kick' | 'cheer'
export function buildSprite(V, look, pose = 'idle') {
  const px = new Map();
  const set = (x, y, c) => px.set(`${x},${y}`, { x, y, c });
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); };
  const S = !!V.shade;
  const kit = look.kit, skin = look.skin, hair = look.hair;
  const run = pose === 'run1' ? 1 : pose === 'run3' ? -1 : 0;
  const bob = run ? -1 : pose === 'cheer' ? -1 : 0;
  const st = Math.max(1, Math.round(V.leg / 3));

  // legs
  const totalW = 2 * V.lw + V.gap, lx0 = -Math.floor(totalW / 2);
  const bootH = V.leg >= 5 ? 2 : 1, sockH = Math.max(1, Math.round((V.leg - bootH) * 0.75));
  const legAt = (x, lift, back) => {
    for (let r = 0; r < V.leg - lift; r++) {
      const y = -1 - r - lift;
      const c = r < bootH ? (look.bootBody || '#1e1e1e') : r < bootH + sockH ? kit.socks : skin;
      rect(x, y, V.lw, 1, back && S ? sh(c, 0.8) : c);
    }
    set(x + V.lw, -1 - lift, look.bootBody || '#1e1e1e');                  // toe points forward
    set(x + V.lw - (V.lw > 1 ? 1 : 0), -1 - lift, look.boot || '#f2d22e'); // boot accent
  };
  const yHip = -V.leg + bob;
  if (pose === 'kick') {
    legAt(lx0, 0, true);
    const rx = lx0 + V.lw + V.gap;
    for (let i = 0; i < V.leg; i++) {           // kicking leg swings forward
      const x = rx + Math.round(i * 0.9), y = yHip + Math.round(i * 0.35);
      const c = i >= V.leg - bootH ? (look.bootBody || '#1e1e1e') : i >= V.leg - bootH - sockH ? kit.socks : skin;
      rect(x, y, V.lw, V.lw, c);
    }
    set(rx + Math.round((V.leg - 1) * 0.9) + V.lw, yHip + Math.round((V.leg - 1) * 0.35), look.boot || '#f2d22e');
  } else {
    legAt(lx0 - run * st, run > 0 ? 1 : 0, true);
    legAt(lx0 + V.lw + V.gap + run * st, run < 0 ? 1 : 0, false);
  }

  // shorts + shirt
  const x0 = -Math.floor(V.tw / 2);
  const yS = yHip - V.sh, yT = yS - V.th;
  rect(x0, yS, V.tw, V.sh, kit.shorts);
  if (S) rect(x0 + V.tw - 1, yS, 1, V.sh, sh(kit.shorts, 0.78));
  rect(x0, yT, V.tw, V.th, kit.shirt);
  if (S) { rect(x0 + V.tw - 1, yT, 1, V.th, sh(kit.shirt, 0.75)); rect(x0, yT, 1, V.th, sh(kit.shirt, 1.18)); }
  if (look.number && V.th >= 5) set(x0 + Math.floor(V.tw / 2), yT + 2, sh(kit.shirt, 1.6));

  // arms (left = back arm, darker)
  const sleeve = Math.max(1, Math.round(V.arm * 0.4));
  const armAt = (x, dy, back) => {
    for (let r = 0; r < V.arm; r++) {
      const c = r < sleeve ? kit.shirt : skin;
      rect(x, yT + r + dy, V.aw, 1, back && S ? sh(c, 0.78) : c);
    }
  };
  if (pose === 'cheer') {
    for (const [x, back] of [[x0 - V.aw, true], [x0 + V.tw, false]]) for (let r = 0; r < V.arm; r++) {
      const c = r >= V.arm - sleeve ? kit.shirt : skin;
      rect(x, yT - V.arm + r + 1, V.aw, 1, back && S ? sh(c, 0.78) : c);
    }
  } else {
    armAt(x0 - V.aw, run ? run : 0, true);
    armAt(x0 + V.tw, run ? -run : 0, false);
  }

  // neck + head
  const hx0 = -Math.floor(V.hw / 2);
  const hy0 = yT - V.neck - V.hh;
  if (V.neck) rect(hx0 + 1, yT - V.neck, Math.max(1, V.hw - 3), V.neck, sh(skin, 0.82));
  rect(hx0, hy0, V.hw, V.hh, skin);
  if (S && V.hh >= 5) rect(hx0, hy0 + V.hh - 1, V.hw, 1, sh(skin, 0.86));       // chin shadow
  if (V.hw >= 5) {                                                               // rounded corners
    for (const [cx, cy] of [[hx0, hy0], [hx0 + V.hw - 1, hy0], [hx0, hy0 + V.hh - 1], [hx0 + V.hw - 1, hy0 + V.hh - 1]]) px.delete(`${cx},${cy}`);
  }

  // hair
  const style = look.hairStyle || 'short', hairH = V.hh >= 5 ? 2 : 1, hl = sh(hair, 1.35);
  const top = (rows, x, w) => { for (let r = 0; r < rows; r++) rect(x, hy0 - 1 - r, w, 1, r === rows - 1 && w > 3 ? hair : hair); };
  if (style !== 'bald') {
    if (style === 'mohawk') { rect(hx0 + Math.floor(V.hw / 2) - 1, hy0 - hairH - 1, V.hw >= 6 ? 2 : 1, hairH + 1, hair); rect(hx0, hy0, V.hw - 1, 1, sh(hair, 0.8)); }
    else if (style === 'buzz') { rect(hx0, hy0 - 1, V.hw, 1, hair); }
    else {
      const extra = style === 'curly' ? 1 : 0;
      top(hairH + extra, hx0 + (V.hw >= 5 ? 1 : 0), V.hw - (V.hw >= 5 ? 2 : 0));
      if (hairH + extra > 1 && V.hw >= 5) rect(hx0, hy0 - 1, V.hw, 1, hair);
      if (V.hh >= 4) rect(hx0, hy0, V.hw - 2, 1, hair);                       // fringe
      const backH = style === 'long' ? V.hh + 1 + V.neck : Math.max(1, Math.floor(V.hh / 2));
      rect(hx0 - 1, hy0, 1, backH, hair);
      if (style === 'long' && V.hw >= 5) rect(hx0, hy0, 1, V.hh - 1, hair);
      if (style === 'curly') for (let i = 0; i < V.hw; i += 2) set(hx0 + i, hy0 - hairH - extra - 1, hair);
      set(hx0 + 1, hy0 - hairH - extra + (hairH + extra > 1 ? 0 : 0), hl);   // shine
    }
  }

  // face
  const ey = hy0 + Math.max(1, Math.floor(V.hh * 0.45));
  if (V.eye === 'dot') set(hx0 + V.hw - (V.hw <= 4 ? 1 : 2), ey, '#2a1a12');
  if (V.eye === 'white') { set(hx0 + V.hw - 3, ey, '#ffffff'); set(hx0 + V.hw - 2, ey, '#2a1a12'); }
  if (V.eye === 'two' && look.profile) {   // side view: one eye (white behind, pupil in front, both rows), a nose, a mouth at the front
    const ex = hx0 + V.hw - 2;
    set(ex, ey, '#2a1a12'); set(ex, ey + 1, '#2a1a12'); set(ex - 1, ey, '#ffffff');
    set(hx0 + V.hw - 1, ey + 2, sh(skin, 0.82));                                // nose: a shaded pixel on the face edge, no longer sticking out
    if (V.hh >= 6) set(hx0 + V.hw - 2, ey + 3, '#8a3a2a');                     // mouth
  } else if (V.eye === 'two') {
    for (const ex of [hx0 + V.hw - 2, hx0 + V.hw - 4 - (V.hw >= 8 ? 1 : 0)]) {
      set(ex, ey, '#2a1a12'); set(ex, ey + 1, '#2a1a12');
      if (V.hw >= 8) set(ex, ey - 0, '#ffffff');
    }
    if (V.hh >= 6) set(hx0 + V.hw - 3, ey + 3, '#8a3a2a');                     // mouth
    set(hx0 + V.hw - 1, ey + 2, '#e88a7a');                                     // blush
  }
  if (V.eye !== 'two' && V.hh >= 6) set(hx0 + V.hw - 2, hy0 + V.hh - 2, sh(skin, 0.75));
  if (V.hw >= 5 && style !== 'long') set(hx0 + (look.profile ? 3 : 1), ey + 1, sh(skin, 0.8));       // ear

  // head items
  if (look.hat) hat(look, hx0, hy0, V.hw, V.hh, set, rect);

  // outline
  if (V.outline) {
    const filled = [...px.values()];
    for (const p of filled) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${p.x + dx},${p.y + dy}`;
      if (!px.has(k)) px.set(k, { x: p.x + dx, y: p.y + dy, c: OUT, o: true });
    }
  }
  return [...px.values()];
}

export const HATS = ['cap', 'headband', 'beanie', 'crown', 'viking', 'tophat', 'bandana', 'halo'];
function hat(look, x, y, w, h, set, rect) {
  const c = look.hatCol || '#d63a3a', d = sh(c, 0.7), l = sh(c, 1.3), big = w >= 5;
  switch (look.hat) {
    case 'cap':
      rect(x, y - (big ? 2 : 1), w, big ? 2 : 1, c); rect(x, y, w - 1, 1, c);
      if (big) rect(x + 1, y - 3, w - 2, 1, c);
      rect(x + w - 1, y, big ? 4 : 2, 1, d); if (big) { rect(x + w, y + 1, 2, 1, sh(c, 0.5)); set(x + Math.floor(w / 2), y - 4, l); }   // brim with a shadow, a button on top
      if (big) set(x + 2, y - 2, l);
      break;
    case 'headband': rect(x - 1, y + (big ? 1 : 0), w + 1, 1, c); set(x - 2, y + (big ? 2 : 1), c); break;
    case 'beanie':   // knitted hat: a ribbed cuff, a round dome and a pom-pom
      if (big) {
        rect(x - 1, y - 1, w + 2, 2, l); for (let k = 0; k < w + 2; k += 2) { set(x - 1 + k, y - 1, c); set(x - 1 + k, y, d); }   // cuff with ribs
        rect(x, y - 3, w, 2, c); rect(x + 1, y - 4, w - 2, 1, c); rect(x + 2, y - 5, w - 4, 1, c);                                 // dome
        set(x + 2, y - 3, d); set(x + w - 3, y - 4, d); set(x + 1, y - 4, l);
        rect(x + Math.floor(w / 2) - 1, y - 7, 2, 2, '#ffffff'); set(x + Math.floor(w / 2), y - 6, '#d8d8e4');                     // pom-pom
      } else { rect(x - 1, y, w + 1, 1, l); rect(x, y - 2, w, 2, c); set(x + Math.floor(w / 2), y - 3, '#ffffff'); }
      break;
    case 'crown':
      rect(x, y - 1, w, 1, '#c8962a'); rect(x, y - 2, w, 1, '#f2d22e');
      for (let i = 0; i < w; i += 2) set(x + i, y - 3, '#f2d22e');
      set(x + Math.floor(w / 2), y - 2, '#d63a3a');
      break;
    case 'viking':
      rect(x, y - (big ? 2 : 1), w, big ? 2 : 1, '#9a9aa6'); rect(x - 1, y, w + 2, 1, '#6a6a76');
      if (big) rect(x + 1, y - 3, w - 2, 1, '#c8c8d0');
      for (const [hx, s] of [[x - 2, -1], [x + w + 1, 1]]) { set(hx, y - 1, '#f2ead8'); set(hx, y - 2, '#f2ead8'); set(hx - s, y - 3, '#f2ead8'); }
      break;
    case 'tophat':
      rect(x - 1, y - 1, w + 2, 1, '#1e1e24'); rect(x + (big ? 1 : 0), y - (big ? 5 : 4), w - (big ? 2 : 0), big ? 4 : 3, '#2a2a32');
      rect(x + (big ? 1 : 0), y - 2, w - (big ? 2 : 0), 1, c);
      break;
    case 'bandana':
      rect(x, y - 1, w, 1, c); rect(x, y, w - 1, 1, c); for (let i = 0; i < w; i += 3) set(x + i, y - 1, '#ffffff');
      set(x - 1, y, d); set(x - 2, y + 1, d);
      break;
    case 'halo': rect(x + 1, y - 4, w - 2, 1, '#f2d22e'); set(x, y - 3, '#fff3a0'); set(x + w - 1, y - 3, '#fff3a0'); break;
  }
}

export function drawSprite(ctx, pixels, ox, gy, flip = false) {
  for (const p of pixels) { ctx.fillStyle = p.c; ctx.fillRect(ox + (flip ? -p.x : p.x), gy + p.y, 1, 1); }
}

// ---------- posed figure in the same style (tricks, falls): limbs follow the pose skeleton, head is the style's head ----------
const D2R = Math.PI / 180;
const vec = (deg, len) => ({ x: Math.sin(deg * D2R) * len, y: Math.cos(deg * D2R) * len });
const add2 = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
// joints in pixels relative to the ground point, same angles as pose.js; lengths fitted to the variant
export function cuteJoints(p, V) {
  const L = V.fitLimbs === false ? { thigh: Math.ceil((V.leg + V.sh) / 2) + 1, shin: Math.floor((V.leg + V.sh) / 2) + 1.5, torso: V.th + 1, up: Math.ceil(V.arm / 2) + 0.5, low: Math.floor(V.arm / 2) + 1 } : { thigh: V.leg / 2, shin: V.leg / 2, torso: V.th + 1, up: V.arm / 2, low: V.arm / 2 };   // same limb lengths as the standing sprite (before: legs were twice as long, a player getting up grew)
  const legPx = L.thigh + L.shin;
  const hip = { x: 0, y: -(p.h / 6) * legPx };
  const up = { x: -Math.sin(p.r * D2R), y: -Math.cos(p.r * D2R) };
  const sh = { x: hip.x + up.x * L.torso, y: hip.y + up.y * L.torso };
  const neck = { x: sh.x + up.x * (V.neck + 0.5), y: sh.y + up.y * (V.neck + 0.5) };
  const head = { x: neck.x + up.x * V.hh / 2, y: neck.y + up.y * V.hh / 2 };
  const kneeL = add2(hip, vec(p.r + p.lt, L.thigh)), footL = add2(kneeL, vec(p.r + p.lt - p.ls, L.shin));
  const kneeR = add2(hip, vec(p.r + p.rt, L.thigh)), footR = add2(kneeR, vec(p.r + p.rt - p.rs, L.shin));
  const elbowL = add2(sh, vec(p.r + p.la, L.up)), handL = add2(elbowL, vec(p.r + p.la + p.le, L.low));
  const elbowR = add2(sh, vec(p.r + p.ra, L.up)), handR = add2(elbowR, vec(p.r + p.ra + p.re, L.low));
  return { hip, up, sh, neck, head, kneeL, footL, kneeR, footR, elbowL, handL, elbowR, handR };
}
export function buildPosed(V, look, p) {
  const J = cuteJoints(p, V), px = new Map();
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); px.set(`${x},${y}`, { x, y, c }); };
  const line = (a, b, w, c) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2) + 1;
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n;
      for (let j = 0; j < w; j++) for (let k = 0; k < w; k++) set(x - w / 2 + 0.5 + j, y - w / 2 + 0.5 + k, c);
    }
  };
  const mid = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  const kit = look.kit, skin = look.skin, S = V.shade;
  const fw = { x: -J.up.y, y: J.up.x };
  // side view of the same figure as the front sprite: arms beside the body (far arm behind, near arm in front), two separate legs, flat boots
  const spread = Math.abs(J.footL.x - J.footR.x) < 2.5 && Math.abs(J.kneeL.x - J.kneeR.x) < 2.5 ? 2 : 0;   // standing: a small stance so both legs show
  const mv = (pt, dx) => ({ x: pt.x + dx, y: pt.y });
  const arm = (el, ha, back) => {
    const f = back && S ? 0.78 : 1, dx = back ? -1 : 1, s0 = mv(J.sh, dx), e0 = mv(el, dx), h0 = mv(ha, dx);
    line(s0, mid(s0, e0, 0.7), V.aw, sh(kit.shirt, f)); line(mid(s0, e0, 0.7), e0, V.aw, sh(skin, f)); line(e0, h0, V.aw, sh(skin, f));
  };
  const leg = (kn0, ft0, back) => {
    const f = back && S ? 0.8 : 1, bb = look.bootBody || '#1e1e1e', dx = back ? -spread : spread, kn = mv(kn0, dx), ft = mv(ft0, dx);
    // same colours as the front sprite's leg, from the hip down: a little skin, two rows of sock, a boot (the shorts are on the torso)
    const at = (t) => (t <= 0.5 ? mid(J.hip, kn, t * 2) : mid(kn, ft, t * 2 - 1));
    line(at(0), at(0.26), V.lw, sh(skin, f)); line(at(0.26), at(0.76), V.lw, sh(kit.socks, f));
    // boot: one row high, 3 long, flat and pointing FORWARD (the shin turned 90 degrees towards the face), yellow accent at the toe
    const dir = { x: ft.x - kn.x, y: ft.y - kn.y }, l = Math.hypot(dir.x, dir.y) || 1, fwd = { x: dir.y / l, y: -dir.x / l };
    const heel = { x: ft.x - fwd.x * 0.9, y: ft.y - fwd.y * 0.9 }, toe = { x: ft.x + fwd.x * 1.6, y: ft.y + fwd.y * 1.6 };
    line(at(0.76), ft, V.lw, sh(bb, f)); line(heel, toe, 1, sh(bb, f)); set(toe.x, toe.y, look.boot || '#f2d22e');
  };
  arm(J.elbowL, J.handL, true);
  leg(J.kneeL, J.footL, true);
  // torso: shorts at the hip, shirt up to the shoulders
  const band = (a, b, w, c) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2) + 1; for (let i = 0; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n; for (let k = 0; k < w; k++) set(x - w / 2 + 0.5 + k, y, c); } };   // flat brush: w wide, 1 high
  const sMid = { x: J.hip.x + (J.sh.x - J.hip.x) * (V.sh / (V.sh + V.th)), y: J.hip.y + (J.sh.y - J.hip.y) * (V.sh / (V.sh + V.th)) };   // the shorts are V.sh rows of the torso, as in the front sprite
  band(J.hip, sMid, V.tw, kit.shorts);
  band(sMid, J.sh, V.tw, kit.shirt);
  leg(J.kneeR, J.footR, false);
  arm(J.elbowR, J.handR, false);
  // head last: an arm raised in front of the face must never hide the eye
  // (the style's own head pixels, turned in 90 degree steps with the body)
  const q = Math.round(p.r / 90) * 90 * D2R, cs = Math.round(Math.cos(q)), sn = Math.round(Math.sin(q));
  const still = buildSprite(V, { ...look, profile: true }, 'idle').filter((t) => !t.o);   // the same head, drawn in profile (one eye, a nose)
  const yT = -V.leg - V.sh - V.th;                   // top of the shirt in the standing sprite
  const side = false, yC = yT - V.neck - V.hh / 2;   // lying on the side: the face stays upright (a turned head showed just one eye)
  for (const t of still) if (t.y < yT) {
    if (side) { set(J.head.x + t.x, J.head.y + (t.y - yC), t.c); continue; }
    const dx = t.x, dy = t.y - yT;
    set(J.neck.x + dx * cs + dy * sn, J.neck.y - dx * sn + dy * cs, t.c);
  }
  if (V.outline) for (const t of [...px.values()]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const k = `${t.x + dx},${t.y + dy}`; if (!px.has(k)) px.set(k, { x: t.x + dx, y: t.y + dy, c: OUT, o: true });
  }
  return [...px.values()];
}

// ---------- front-facing posed figure (patron celebrations): the same body as the front sprite, but arms and legs are real limbs ----------
// Pose in the frontal plane: x = sideways shift, h = hip height (6 = standing), r = roll of the body (+ leans to the right of the screen),
// la/ra = arm angle from hanging down, outward (90 = straight out, 180 = straight up, beyond = across), le/re = extra elbow bend (same direction),
// lt/rt = leg swing outward, ls/rs = knee bend (shortens the shin, the leg bends away from the viewer).
export function buildFrontPosed(V, look, p) {
  const px = new Map();
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); px.set(`${x},${y}`, { x, y, c }); };
  const line = (a, b, w, c) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2) + 1;
    for (let i = 0; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n; for (let j = 0; j < w; j++) for (let k = 0; k < w; k++) set(x - w / 2 + 0.5 + j, y - w / 2 + 0.5 + k, c); }
  };
  const band = (a, b, w, c) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2) + 1; for (let i = 0; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n; for (let k = 0; k < w; k++) set(x - w / 2 + 0.5 + k, y, c); } };
  const mid = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  const kit = look.kit, skin = look.skin, S = V.shade, bb = look.bootBody || '#1e1e1e';
  const R = (p.r || 0) * D2R, cr = Math.cos(R), sr = Math.sin(R);
  const rot = (x, y) => ({ x: x * cr - y * sr, y: x * sr + y * cr });             // roll about the hip (clockwise on screen)
  const hip = { x: 0, y: -Math.round((p.h / 6) * V.leg * 2) / 2 };
  const at = (bx, by) => { const q = rot(bx, by); return { x: hip.x + q.x, y: hip.y + q.y }; };   // a point given in the body frame (x right, y down) relative to the hip
  const torsoTop = -(V.sh + V.th), shoulderY = torsoTop + 0.5;
  // limbs: angle a from "hanging down", outward on the figure's own side (sign -1 = left of the screen)
  const limb = (sx, y0, a, b, l1, l2, n = 0) => {
    const A = a * D2R, B = (a + b) * D2R, e = { x: sx * Math.sin(A) * l1, y: Math.cos(A) * l1 }, h = { x: e.x + sx * Math.sin(B) * l2 * (1 - n), y: e.y + Math.cos(B) * l2 * (1 - n) };
    return { e, h, y0 };
  };
  const legsFirst = [[-1, p.lt || 0, p.ls || 0], [1, p.rt || 0, p.rs || 0]];
  const leg = ([sx, a, bend], back) => {
    const f = back && S ? 0.85 : 1, L1 = V.leg / 2, L2 = V.leg / 2, k = Math.sin((bend * D2R) / 1.2) * 0.45;
    const o = { x: sx * 1.5, y: 0 }, lm = limb(sx, 0, a, 0, L1, L2, k);
    const P0 = at(o.x, 0), P1 = at(o.x + lm.e.x, lm.e.y), P2 = at(o.x + lm.h.x, lm.h.y), pt = (t) => (t <= 0.5 ? mid(P0, P1, t * 2) : mid(P1, P2, t * 2 - 1));
    line(pt(0), pt(0.26), V.lw, sh(skin, f)); line(pt(0.26), pt(0.76), V.lw, sh(kit.socks, f)); line(pt(0.76), P2, V.lw, sh(bb, f));
    set(P2.x + 1, P2.y, look.boot || '#f2d22e'); set(P2.x - 1, P2.y, look.boot || '#f2d22e');   // the yellow accents of both boots
  };
  const arm = (sx, a, b, back) => {
    const f = back && S ? 0.8 : 1, l1 = V.arm / 2 + 0.5, l2 = V.arm / 2 + 0.5, anchor = { x: sx * (V.tw / 2 + 0.5), y: shoulderY }, lm = limb(sx, 0, a, b, l1, l2);
    const s0 = at(anchor.x, anchor.y), e0 = at(anchor.x + lm.e.x, anchor.y + lm.e.y), h0 = at(anchor.x + lm.h.x, anchor.y + lm.h.y);
    line(s0, mid(s0, e0, 0.7), V.aw, sh(kit.shirt, f)); line(mid(s0, e0, 0.7), e0, V.aw, sh(skin, f)); line(e0, h0, V.aw, sh(skin, f));
  };
  arm(-1, p.la, p.le || 0, true); leg(legsFirst[0], true);
  const sMid = at(0, -V.sh), top = at(0, torsoTop + 0.5);
  band(hip, sMid, V.tw, kit.shorts); band(sMid, top, V.tw, kit.shirt);
  if (S) { const a1 = at(V.tw / 2 - 0.5, -V.sh - 0.5), a2 = at(V.tw / 2 - 0.5, torsoTop + 0.5); line(a1, a2, 1, sh(kit.shirt, 0.75)); }
  leg(legsFirst[1], false); arm(1, p.ra, p.re || 0, false);
  // head (the front sprite's own head, rolled with the body); last, so nothing covers the face
  const yT = -V.leg - V.sh - V.th, nk = at(0, torsoTop - V.neck), nx = Math.round(nk.x), ny = Math.round(nk.y);
  // the head is moved as ONE rigid block (whole pixels, never rotated): turning single pixels scattered the face colours
  for (const t of buildSprite(V, look, 'idle')) if (!t.o && t.y < yT) set(nx + t.x, ny + (t.y - yT), t.c);
  if (V.outline) for (const t of [...px.values()]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${t.x + dx},${t.y + dy}`; if (!px.has(k)) px.set(k, { x: t.x + dx, y: t.y + dy, c: OUT, o: true }); }
  return [...px.values()];
}
