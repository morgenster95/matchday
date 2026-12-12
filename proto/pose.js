// Pose renderer: a footballer drawn from joints at the same pixel size as the match sprites
// (about 14 px tall). Lets players jump, flip, dive and kick in any direction,
// which fixed sprites cannot do. Local coordinates: facing right, y down.
const D = Math.PI / 180;

// h = hip height above ground (6 = standing), r = body rotation (+ leans back, - leans forward),
// lt/rt = thigh angle (+ forward), ls/rs = knee bend, la/ra = arm angle (+ forward, 180 = overhead), le/re = elbow
export const BASE = { x: 0, h: 6, r: 0, lt: 0, ls: 0, rt: 0, rs: 0, la: -15, le: 0, ra: 15, re: 0 };

export function poseAt(keys, t) {
  const full = (p) => ({ ...BASE, ...p });
  if (t <= keys[0][0]) return full(keys[0][1]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, p0] = keys[i], [t1, p1] = keys[i + 1];
    if (t <= t1) {
      let u = (t - t0) / (t1 - t0); u = u * u * (3 - 2 * u);
      const a = full(p0), b = full(p1), o = {};
      for (const k in BASE) o[k] = a[k] + (b[k] - a[k]) * u;
      return o;
    }
  }
  return full(keys.at(-1)[1]);
}

const v = (deg, len) => ({ x: Math.sin(deg * D) * len, y: Math.cos(deg * D) * len });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });

export function joints(p, gy) {
  const hip = { x: p.x, y: gy - p.h };
  const up = { x: -Math.sin(p.r * D), y: -Math.cos(p.r * D) };
  const sh = { x: hip.x + up.x * 4, y: hip.y + up.y * 4 };
  const head = { x: hip.x + up.x * 6, y: hip.y + up.y * 6 };
  const kneeL = add(hip, v(p.r + p.lt, 3)), footL = add(kneeL, v(p.r + p.lt - p.ls, 3));
  const kneeR = add(hip, v(p.r + p.rt, 3)), footR = add(kneeR, v(p.r + p.rt - p.rs, 3));
  const elbowL = add(sh, v(p.r + p.la, 2)), handL = add(elbowL, v(p.r + p.la + p.le, 2));
  const elbowR = add(sh, v(p.r + p.ra, 2)), handR = add(elbowR, v(p.r + p.ra + p.re, 2));
  return { hip, up, sh, head, kneeL, footL, kneeR, footR, elbowL, handL, elbowR, handR };
}

// joint in screen coordinates (after mirroring)
export function jointAt(keys, t, name, gy, ox = 0, flip = false) {
  const j = joints(poseAt(keys, t), gy)[name];
  return { x: ox + (flip ? -j.x : j.x), y: j.y };
}

export function drawPose(ctx, p, look, gy, ox = 0, flip = false) {
  const J = joints(p, gy);
  const X = (x) => Math.round(ox + (flip ? -x : x));
  const dot = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(X(x), Math.round(y), 1, 1); };
  const seg = (a, b, c, th = 1) => {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const n = Math.ceil(len * 2) + 1, px = -dy / len, py = dx / len;
    const offs = th === 1 ? [0] : th === 2 ? [0, 0.6] : th === 3 ? [-0.9, 0, 0.9] : [-1.3, -0.45, 0.45, 1.3];
    for (let i = 0; i <= n; i++) {
      const x = a.x + (dx * i) / n, y = a.y + (dy * i) / n;
      for (const k of offs) dot(x + px * k, y + py * k, c);
    }
  };
  const part = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  const leg = (knee, foot) => {
    seg(J.hip, part(J.hip, knee, 0.55), look.kit.shorts, 2);
    seg(part(J.hip, knee, 0.55), knee, look.skin);
    seg(knee, foot, look.kit.socks);
    dot(foot.x, foot.y, look.boots || '#1a1a1a');
  };
  const arm = (elbow, hand) => { seg(J.sh, elbow, look.kit.shirt); seg(elbow, hand, look.skin); };
  arm(J.elbowL, J.handL);
  leg(J.kneeL, J.footL);
  seg(J.hip, J.sh, look.kit.shirt, 3);
  seg(J.hip, part(J.hip, J.sh, 0.3), look.kit.shorts, 3);
  leg(J.kneeR, J.footR);
  // head: 3x3 skin, hair on top and back, eye at the front
  const fw = { x: -J.up.y, y: J.up.x };
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) dot(J.head.x + a, J.head.y + b, look.skin);
  for (let k = -1; k <= 1; k++) dot(J.head.x + J.up.x * 1.2 + fw.x * k, J.head.y + J.up.y * 1.2 + fw.y * k, look.hair);
  dot(J.head.x - fw.x * 1.2, J.head.y - fw.y * 1.2, look.hair);
  dot(J.head.x + fw.x * 0.9 + J.up.x * 0.2, J.head.y + fw.y * 0.9 + J.up.y * 0.2, '#2a1a12');
  arm(J.elbowR, J.handR);
  return J;
}

// helper: alternating run cycle keys from x0 to x1 between t0 and t1
export function run(x0, x1, t0, t1, extra = {}) {
  const n = Math.max(2, Math.round(Math.abs(x1 - x0) / 4));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const s = i % 2 ? 1 : -1;
    out.push([t0 + ((t1 - t0) * i) / n, { x: x0 + ((x1 - x0) * i) / n, h: 5.7, lt: 28 * s, ls: s > 0 ? 10 : 45, rt: -28 * s, rs: s > 0 ? 45 : 10, la: -30 * s, ra: 30 * s, ...extra }]);
  }
  return out;
}
