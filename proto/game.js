// PIXKICKER prototype: every match of the day is watchable.
// The match is simulated first (sim/match.js -> list of events); this file turns
// that list into a full 90-minute replay on a pixel pitch drawn entirely in code.
import { makeRng, NATIONS } from '../sim/match.js';
import { drawText, textWidth } from './font.js';
import { clockMinute, isHalfTime, HALF, HTL, hhmm } from './schedule.js';
import { SCENES } from './tricks.js';
import { CELEBS } from './perks.js';
import * as sfx from './sfx.js';
import { say as speak } from './commentary.js';
import { poseAt, drawPose, joints } from './pose.js';
import { drawPoseHD, HAIRS, HATS } from './pose-hd.js';
import { VARIANTS, buildSprite, buildPosed, buildFrontPosed, cuteJoints, HATS as CUTE_HATS } from './styles.js';

// ---------- canvas & pitch geometry ----------
// ?size=14 (default) | 24 | 32: player height in pixels. Bigger players = bigger world, the camera follows the ball.
// ?sprite=p1|p2: test players generated in PixelLab (frames recoloured to each nation's kit)
// params come from ?query or, inside an artifact frame, from #hash
const QS = location.search || (location.hash.includes('=') ? '?' + location.hash.slice(1) : '');
const ANON = new URLSearchParams(QS).has('anon');
const ME_H = (new URLSearchParams(QS).get('me') || '').toLowerCase().replace('@', '');   // the signed-in player: marked on the pitch
const YOU = new URLSearchParams(QS).has('you'); // promo videos: the scorer of the first goal is called YOU
const SPRITE = (location.search + location.hash).match(/sprite[=-](p[12])/)?.[1] || null;
const CUTE = /cute20/.test(location.search + location.hash);          // code-drawn style F (CUTE 20) from proto/styles.html
const SIZE = CUTE ? 20 : SPRITE ? (SPRITE === 'p1' ? 24 : 32) : +(new URLSearchParams(QS).get('size') || (location.hash.match(/s(\d+)/) || [])[1] || window.MD_SIZE || 14);
const G = SIZE > 14 ? SIZE / 14 : 1;
const BRAND = /brand/.test(location.search + location.hash) || !!window.MD_BRAND; // ?style=brand: big-head brand style
{ const led = new URLSearchParams(location.search).get('led'); if (led) window.PATRON_MSGS = led.split('|').map((x) => { const [n, ...t] = x.split(':'); return { n, t: t.join(':') }; }); }   // ?led=NAME:text|NAME:text previews patron messages
const PORTRAIT = /[?#&]portrait=1/.test(location.search + location.hash); // full-height phone view (promo videos): 9:16 window that follows the ball
const W = PORTRAIT ? 180 : 320, H = PORTRAIT ? 320 : 224;   // screen
const BW = Math.round(320 * G), BH = Math.round(224 * G);    // world buffer
const LT = Math.round(G);                            // line thickness
const ZP = 2.2 * G;                                  // ball height: metres -> pixels
const ZT = G > 1 ? Math.max(2, Math.round(3 / G)) : 3;   // whole-number zoom keeps pixels even        // trick close-up zoom
const PX0 = 20 * G, PY0 = 32 * G, PW = 280 * G, PH = 160 * G;      // pitch rectangle in pixels
const SX = PW / 105, SY = PH / 68;                  // metres -> pixels
const px = (x) => PX0 + x * SX, py = (y) => PY0 + y * SY;
window.__px = (x, y) => [px(x), py(y)];   // debug/recording: pitch units to world pixels (a test can aim the camera at one player)
const cv = document.getElementById('pitch');
const sctx = cv.getContext('2d');          // screen
const buf = document.createElement('canvas'); buf.width = BW; buf.height = BH;
const bctx = buf.getContext('2d');        // world is drawn here, then copied (with zoom) to the screen
let ctx = bctx;
const SS = 4;                                       // the screen is drawn 4x finer than the pixel grid: the camera glides in quarter pixels
cv.width = W * SS; cv.height = H * SS; sctx.setTransform(SS, 0, 0, SS, 0, 0);

// ---------- demo world (shared with the web mockup) ----------
import { teams, team, matches, WORLD_DATA } from './demo.js';
if (WORLD_DATA?.led?.length && !window.PATRON_MSGS) window.PATRON_MSGS = WORLD_DATA.led;   // approved patron messages for the LED boards

// ---------- formation (4-4-2), team attacking towards +x ----------
const FORM = [
  [4, 34], [20, 12], [18, 27], [18, 41], [20, 56], [38, 10], [36, 27], [36, 41], [38, 58], [50, 26], [50, 42],
];
const SKIN = ['#f1c7a0', '#dba27a', '#b87a50', '#8a5634', '#5e3a22'];
const HAIR = ['#2a1d14', '#4a3020', '#c89a4a', '#111111', '#7a4a22', '#d8c090'];
import { paradeOf, hashS as hash } from '../sim/parade.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- match state ----------
let S = null;

// Away team changes kit when the shirts are too alike (Sweden v Brazil): swap shirt and shorts, or play in white.
const cdist = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
function awayKit(home, away) {
  if (cdist(home.shirt, away.shirt) > 90) return away;
  const swap = { shirt: away.shorts, shorts: away.shirt, socks: away.shorts };
  if (cdist(home.shirt, swap.shirt) > 90 && cdist(home.shorts, swap.shirt) > 60) return swap;
  return { shirt: '#f2f2f2', shorts: cdist(home.shirt, "#1b1f3a") > 90 ? '#1b1f3a' : away.shirt, socks: '#f2f2f2' };
}
// club matches use pseudo nation codes ('~club-id', see demo.js): a short tag for the scoreboard, the full name for the commentary
const tag = (c) => (c[0] === '~' ? (NATIONS[c]?.name || c).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() : c);
const tnm = (c) => (c[0] === '~' ? NATIONS[c]?.name || c : c);
// patron looks are cosmetic: a locked match keeps the squads as they were, but the boot trail and the celebration shown are the CURRENT ones
// (world data, refreshed by the loop every ~5 min), and for the signed-in owner his own pending order at once (window.__myPerks of the page around the viewer)
const CURLOOK = (() => { const m = {}; for (const q of WORLD_DATA?.players || []) if (q.patron || q.perks) m[q.handle] = { patron: q.patron, perks: q.perks || {} }; return m; })();
const myPerks = () => { try { return window.parent !== window ? window.parent.__myPerks || null : null; } catch (e) { return null; } };
function perkLook(p) {
  if (p.ai) return p;
  const cur = CURLOOK[p.handle], mine = ME_H && p.handle === ME_H ? myPerks() : null;
  if (!cur && !mine) return p;
  return { ...p, ...(cur ? { patron: cur.patron } : {}), perks: { ...(cur ? cur.perks : p.perks || {}), ...(mine || {}) } };
}
function startMatch(idx, highlights, liveStart = null) {
  const mx = matches[idx], h = !mx.m && mx.fmH ? mx.fmH : mx.h, a = !mx.m && mx.fmA ? mx.fmA : mx.a, m = mx.m || mx.fm;
  const rng = makeRng(900 + idx);
  const actors = [];
  for (const ti of [0, 1]) {
    m.xi[ti].forEach((p0, slot) => {
      const p = perkLook(p0), hh = hash(p.handle);
      const label = p.ai || ANON ? `${tag(ti ? a : h)} ${slot + 1}` : p.handle;   // anon=1: public demo, no made-up handles
      const base = FORM[slot];
      const x = ti === 0 ? base[0] : 105 - base[0];
      actors.push({
        p, ti, slot, label, x, y: base[1], fx: ti === 0 ? 1 : -1,
        skin: SKIN[hh % SKIN.length], hair: HAIR[(hh >>> 3) % HAIR.length],
        anim: 'idle', animT: 0, walk: 0, force: null, gk: slot === 0,
      });
    });
  }
  // the parades (sim/parade.js): decided from the goal itself, also used by the highlight list
  for (const e of m.events) if (e.type === 'goal' && !e.trick) { const par = paradeOf(e); if (par) e.trick = par; }
  if (YOU) { const g = m.events.find((e) => e.type === 'goal'); const ac = g && actors.find((x) => x.p.handle === g.player); if (ac) ac.label = 'YOU'; }
  S = {
    idx, h, a, m, rng, actors, highlights,
    kits: [NATIONS[h].kit, awayKit(NATIONS[h].kit, NATIONS[a].kit)],
    keeperKits: [{ shirt: '#3fbf5a', shorts: '#222', socks: '#3fbf5a' }, { shirt: '#e07a2a', shorts: '#222', socks: '#e07a2a' }],
    ball: { x: 52.5, y: 34, z: 0, mode: 'held', holder: null, fx: 0, fy: 0, tx: 0, ty: 0, t: 0, dur: 1, arc: 0 },
    half: 1, score: [0, 0], minute: 0, toast: null, big: null, netShake: [0, 0], excite: 0,
    live: liveStart, el: 0, t: 0, slow: 1, cam: { z: 1, x: BW / 2, y: BH / 2 }, pending: liveStart ? [...m.events] : null,
    phases: liveStart ? [] : buildSchedule(m, highlights, rng), phase: null, step: null, steps: [], phaseT: 0, done: false, log: [],
  };
  S.ball.holder = actors.find((x) => x.ti === 0 && x.slot === 9);
  S.ball.holder.x = 52.5; S.ball.holder.y = 34;
  logReset();
}

const dirOf = (ti) => (ti === 0 ? 1 : -1) * (S.half === 1 ? 1 : -1);
const goalX = (ti) => (dirOf(ti) === 1 ? 105 : 0);          // goal this team attacks
const homeOf = (a) => {
  const [bx, by] = FORM[a.slot];
  return { x: dirOf(a.ti) === 1 ? bx : 105 - bx, y: by };
};
const byHandle = (h) => S.actors.find((a) => a.p.handle === h);
const mates = (ti) => S.actors.filter((a) => a.ti === ti);
const nearest = (list, x, y) => list.length === 0 ? null : list.reduce((b, a) => (Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b));

// ---------- schedule: kickoff, fillers (build-up play), events, half time, full time ----------
function buildSchedule(m, highlights, rng) {
  const ev = m.events.filter((e) => (highlights ? e.type === 'goal' : true));
  const out = [];
  let last = 0, half = 1, poss = 0;
  const fill = (from, to) => {
    const n = highlights ? 1 : clamp(Math.round((to - from) / 6), 1, 3);
    for (let i = 0; i < n; i++) {
      out.push({ kind: 'filler', team: poss, short: highlights, m0: from + ((to - from) * i) / n, m1: from + ((to - from) * (i + 1)) / n });
      poss = rng() < 0.5 ? 0 : 1;
    }
  };
  for (const e of ev) {
    if (e.minute > 45 && half === 1) { fill(last, 45); out.push({ kind: 'ht', m0: 45, m1: 45 }); half = 2; last = 45; }
    if (e.minute > last + 1 || !highlights) fill(last, e.minute);
    out.push({ kind: e.type, ev: e, m0: e.minute, m1: e.minute });
    last = e.minute;
  }
  if (half === 1) { fill(last, 45); out.push({ kind: 'ht', m0: 45, m1: 45 }); last = 45; }
  fill(last, 90);
  out.push({ kind: 'ft', m0: 90, m1: 90 });
  return out;
}

const REC = new URLSearchParams(location.search).has('rec'), CMT = new URLSearchParams(location.search).has('cmt');   // cmt=1: a recording that also logs the spoken commentary
if (REC) sfx.setSink((n, a) => (window.__sfx = window.__sfx || []).push({ n, a: a ?? null, t: window.__vt || 0 }));   // a recording logs its sounds (promo/dayaudio.py mixes them)
// ---------- steps (small scripted actions) ----------
function launch(x, y, speed, arc = 0, z0 = 0) {
  const b = S.ball;
  b.fx = b.x; b.fy = b.y; b.tx = x; b.ty = y; b.t = 0; b.z0 = z0;
  b.dur = Math.hypot(x - b.x, y - b.y) / speed + 0.12; b.arc = arc; b.mode = 'fly'; b.holder = null;
  sfx.kick(speed >= 28 ? 1 : speed >= 20 ? 0.3 : 0.2);   // a shot is hard and sharp, a pass is soft
}

// ---------- tricks in the match: the same pose animations as proto/tricks.html, played on the pitch ----------
const MT = {
  bicycle: { name: 'BICYCLE KICK', t0: 0.0, contact: 0.85, end: 3.1, face: 'away', joint: 'footR', cross: 7 },
  header: { name: 'DIVING HEADER', t0: 0.42, contact: 0.7, end: 2.9, face: 'goal', joint: 'head', cross: 3 },
  chip: { name: 'CHIP SHOT', t0: 0.62, contact: 0.8, end: 1.1, face: 'goal', joint: 'footR', cross: 0 },
  backflip: { name: 'BACKFLIP', t0: 0.72, end: 1.6, face: 'run' },
};
for (const c of CELEBS) MT[c.id] = { name: c.name, t0: c.t0 || 0, end: c.len, face: 'run', slow: 0.7, perk: true, view: c.view };   // patron celebrations: same pose format as the tricks
const sceneKeys = (id) => (SCENES.find((s) => s.id === id) || CELEBS.find((s) => s.id === id)).actors[0].keys;
// patron perks (preview: ?perk=cel:slide,boots:gold,frame:legend). Cosmetic only, never touches the result.
const PERK = (() => { const o = {}; for (const kv of (new URLSearchParams(location.search).get('perk') || '').split(',')) { const [k, v] = kv.split(':'); if (k) o[k] = v || '1'; } return Object.keys(o).length ? o : null; })();
const BOOTS = { gold: ['#ffd84a', '#c8962a'], neon: ['#5fe0ff', '#1d6f8a'] };
const celOf = (e) => { const own = e && byHandle(e.player)?.p?.perks?.cel; return PERK?.cel && MT[PERK.cel]?.perk ? PERK.cel : own && MT[own]?.perk ? own : e && e.celebrate === 'backflip' ? 'backflip' : null; };   // a patron's own celebration, else the trick he bought
function startTrick(a, id, flip) {
  const T = MT[id], keys = sceneKeys(id);
  a.trick = { id, T, keys, t: T.t0, x0: poseAt(keys, T.t0).x, flip };
  a.force = null; S.slow = T.slow || 0.4; S.cam.z = ZT; S.cam.x = px(a.x); S.cam.y = py(a.y) - 8 * G;
}
function trickJoint(a, t, name) { // screen position of a joint
  const tr = a.trick, p = poseAt(tr.keys, t);
  if (CUTE) { const j = cuteJoints(p, VARIANTS.G)[name === 'head' ? 'head' : name]; const dx = (p.x - tr.x0) * G + j.x; return { x: px(a.x) + (tr.flip ? -dx : dx), y: py(a.y) + j.y }; }
  const j = joints({ ...p, x: p.x - tr.x0 }, 0)[name];
  return { x: px(a.x) + (tr.flip ? -j.x : j.x) * G, y: py(a.y) + j.y * G };
}
function endTrick(a) {
  const tr = a.trick, p = poseAt(tr.keys, tr.T.end);
  a.x += ((p.x - tr.x0) * G / SX) * (tr.flip ? -1 : 1);
  a.trick = null; a.anim = 'idle'; S.slow = 1; S.cam.z = 1;
}
const give = (a) => { S.ball.mode = 'held'; S.ball.holder = a; };
const holderTeam = () => S.ball.holder?.ti ?? -1;

const Step = {
  wait: (t) => ({ t, update(dt) { this.t -= dt; return this.t <= 0; } }),
  passTo: (a, speed = 26) => ({
    start() {
      const lead = { x: clamp(a.x + dirOf(a.ti) * 2.5, 2, 103), y: clamp(a.y + (S.rng() - 0.5) * 3, 3, 65) };
      const d = Math.hypot(lead.x - S.ball.x, lead.y - S.ball.y);
      if (S.ball.holder) S.ball.holder.anim = 'kick', S.ball.holder.animT = 0.25;
      launch(lead.x, lead.y, speed, d > 22 ? 4 : 0);
      a.force = { x: lead.x, y: lead.y, sp: 12 };
    },
    update() { if (S.ball.mode === 'fly') return false; give(a); a.force = null; return true; },
  }),
  intercept: (ti) => ({
    start() {
      if (holderTeam() === ti) { this.skip = true; return; }
      const a = nearest(mates(ti).filter((q) => !q.gk), S.ball.x, S.ball.y);
      this.a = a; a.force = { x: S.ball.x, y: S.ball.y, sp: 13 };
    },
    update() {
      if (this.skip) return true;
      const a = this.a;
      a.force = { x: S.ball.x, y: S.ball.y, sp: 13 };
      if (Math.hypot(a.x - S.ball.x, a.y - S.ball.y) < 1.5) { give(a); a.force = null; return true; }
      return false;
    },
  }),
  dribble: (t, tx, ty) => ({
    start() {
      const a = S.ball.holder; if (!a) { this.t = 0; return; }
      this.t = t; this.a = a;
      a.force = { x: tx ?? clamp(a.x + dirOf(a.ti) * (5 + S.rng() * 6), 3, 102), y: ty ?? clamp(a.y + (S.rng() - 0.5) * 8, 4, 64), sp: 8 };
    },
    update(dt) {
      this.t -= dt;
      const a = this.a;
      if (!a || this.t <= 0 || Math.hypot(a.x - a.force.x, a.y - a.force.y) < 0.6) { if (a) a.force = null; return true; }
      return false;
    },
  }),
  shot: (ev) => ({
    start() {
      const a = S.ball.holder; const ti = a ? a.ti : ev.team;
      const gx = goalX(ti), d = dirOf(ti);
      const keeper = S.actors.find((q) => q.ti !== ti && q.gk);
      const ty = 34 + ev.y * 3;
      if (a) { a.anim = 'kick'; a.animT = 0.3; }
      this.kind = ev.type; this.ti = ti; this.keeper = keeper;
      if (ev.type === 'goal') {
        launch(gx + d * 1.6, ty, 34, 1.5);
        this.dive = { x: gx - d * 1.2, y: ty - Math.sign(ev.y || 1) * 2.5, sp: 12, T: 1.1 };   // the keeper goes down just before the ball arrives, not a second earlier
      } else if (ev.type === 'save') {
        launch(gx - d * 1.4, ty, 30, 1);
        this.dive = { x: gx - d * 1.4, y: ty, sp: 14, T: 1.2 };
      } else {
        launch(gx + d * 3, 34 + Math.sign(ev.y || 1) * (5 + Math.abs(ev.y) * 4), 32, S.rng() < 0.5 ? 6 : 1);
      }
    },
    update() {
      if (this.dive && S.ball.mode === 'fly' && S.ball.t >= S.ball.dur - 0.3) { const q = this.dive; this.dive = null; this.keeper.force = { x: q.x, y: q.y, sp: q.sp }; this.keeper.anim = 'dive'; this.keeper.animT = q.T; }
      if (S.ball.mode === 'fly') return false;
      this.keeper.force = null;
      if (this.kind === 'goal') {
        S.score[this.ti]++; S.netShake[dirOf(this.ti) === 1 ? 1 : 0] = 1.2; S.excite = 3; sfx.goal();
      }
      if (this.kind === 'save') sfx.save();
      if (this.kind === 'miss') sfx.miss();
      if (this.kind === 'save') {
        // parried out
        launch(clamp(S.ball.x - dirOf(this.ti) * 14, 2, 103), clamp(34 + (S.rng() - 0.5) * 36, 3, 65), 16, 2);
      }
      return true;
    },
  }),
  settle: () => ({ update() { return S.ball.mode !== 'fly'; } }),
  goalKick: (ti) => ({ // keeper of team ti restarts
    start() {
      const k = S.actors.find((q) => q.ti === ti && q.gk);
      const gx = dirOf(ti) === 1 ? 0 : 105;
      this.k = k; k.force = { x: gx + dirOf(ti) * 5, y: 34, sp: 6 };
      launch(gx + dirOf(ti) * 5, 34, 12, 0);
    },
    update() { if (S.ball.mode === 'fly') return false; give(this.k); this.k.force = null; return true; },
  }),
  // the trick goal: cross (or dribble), slow motion close-up, the move, the ball in the net
  trickShot: (ev, crosser) => ({
    start() {
      const a = byHandle(ev.player), T = MT[ev.trick], d = dirOf(a.ti);
      this.a = a; this.T = T; this.done = false; this.kicked = false;
      const flip = T.face === 'away' ? d === 1 : d === -1;
      if (T.cross) {
        this.from = { x: px(S.ball.x), y: py(S.ball.y) - S.ball.z * ZP };
        if (crosser) { crosser.anim = 'kick'; crosser.animT = 0.3; }
        S.ball.mode = 'screen'; S.ball.holder = null;
      }
      startTrick(a, ev.trick, flip);
      this.target = trickJoint(a, T.contact, T.joint);
      this.keeper = S.actors.find((q) => q.ti !== a.ti && q.gk);
      if (ev.trick === 'chip') this.keeper.force = { x: a.x + d * 4, y: a.y, sp: 11 };
    },
    update(dt) {
      const a = this.a, tr = a.trick, T = this.T, d = dirOf(a.ti);
      if (tr) tr.t = Math.min(T.end, tr.t + dt);
      const t = tr ? tr.t : T.end;
      if (!this.kicked && T.cross) {
        const u = Math.min(1, (t - T.t0) / (T.contact - T.t0));
        S.ball.scr = { x: this.from.x + (this.target.x - this.from.x) * u, y: this.from.y + (this.target.y - this.from.y) * u - T.cross * 10 * G * u * (1 - u) };
      }
      if (!this.kicked && t >= T.contact) {
        this.kicked = true;
        const j = trickJoint(a, T.contact, T.joint);
        S.ball.x = (j.x - PX0) / SX; S.ball.y = a.y;
        const gx = goalX(a.ti), ty = 34 + ev.y * 3;
        if (ev.trick === 'chip') launch(gx + d * 1.6, ty, 22, 9, 0);
        else launch(gx + d * 1.6, ty, 30, 0.5, (py(a.y) - j.y) / ZP);
        if (ev.trick === 'chip') { this.keeper.force = { x: gx - d * 1.2, y: ty - Math.sign(ev.y || 1) * 2.5, sp: 9 }; this.keeper.anim = 'cheer'; this.keeper.animT = 0.6; }
        else this.dive = { x: gx - d * 1.2, y: ty - Math.sign(ev.y || 1) * 2.5, sp: 12, T: 1.1 };
      }
      if (this.dive && S.ball.mode === 'fly' && S.ball.t >= S.ball.dur - 0.18) { const q = this.dive; this.dive = null; this.keeper.force = { x: q.x, y: q.y, sp: q.sp }; this.keeper.anim = 'dive'; this.keeper.animT = q.T; }
      if (this.kicked && !this.done && S.ball.mode !== 'fly') {
        this.done = true; this.keeper.force = null;
        S.score[a.ti]++; S.netShake[d === 1 ? 1 : 0] = 1.2; S.excite = 3; sfx.goal();
        bigText([`${T.name}!`, `${a.label} ${ev.minute}'`, ev.assist ? `ASSIST ${byHandle(ev.assist)?.label || ''}` : ''], 3);
        addLog(`${ev.minute}' GOAL ${NATIONS[ev.team ? S.a : S.h].name.toUpperCase()} - ${a.label} (${T.name.toLowerCase()})`);
        commentGoal(ev);
      }
      if (this.done && (!a.trick || a.trick.t >= T.end)) { if (a.trick) endTrick(a); return true; }
      return false;
    },
  }),
  celebrate: (h, flipTrick) => ({
    start() {
      const a = byHandle(h); this.a = a; this.t = 3.4; this.flip = flipTrick; this.flipped = false; if (PERK && (PERK.trail || PERK.boots) && !a.perk) a.perk = { boots: BOOTS[PERK.boots] || null, trail: PERK.trail || PERK.boots || null };
      const d = dirOf(a.ti);
      const cy = a.y < 34 ? 3 : 65;
      a.force = { x: d === 1 ? 101 : 4, y: cy, sp: 9 };
      if (typeof flipTrick === 'string') {   // a patron celebration: nobody crowds the star, two mates stand back and clap
        const near = mates(a.ti).filter((q) => q !== a && !q.gk).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y)).slice(0, 2);
        near.forEach((q, k) => { q.force = { x: (d === 1 ? 101 : 4) - d * (17 + k * 6), y: cy + (cy < 34 ? 1 : -1) * (8 + k * 6), sp: 8 }; });
      } else
      for (const q of mates(a.ti)) if (q !== a && !q.gk && Math.hypot(q.x - a.x, q.y - a.y) < 30) q.force = { follow: a, sp: 8.5 };
    },
    update(dt) {
      this.t -= dt;
      const a = this.a;
      if (a.trick) { a.trick.t += dt; if (a.trick.t >= a.trick.T.end) { endTrick(a); a.force = { x: a.x, y: a.y, sp: 1 }; this.t = Math.max(this.t, 1.2); } return false; }
      const near = Math.hypot(a.x - a.force.x, a.y - a.force.y);
      if (this.flip && !this.flipped && near < 6) { this.flipped = true; startTrick(a, typeof this.flip === 'string' ? this.flip : 'backflip', a.fx < 0); return false; }
      if (near < 1) { a.anim = 'cheer'; a.animT = 0.3; }
      if (this.t <= 0) { for (const q of S.actors) q.force = null; return true; }
      return false;
    },
  }),
  reset: (kickTeam) => ({ // everyone walks back, ball returns to the centre spot
    start() {
      this.t = 2.6; S.resetting = true;
      launch(52.5, 34, 22, 6);
      const f = mates(kickTeam).find((q) => q.slot === 9);
      this.f = f; f.force = { x: 52.5 - dirOf(kickTeam) * 0.8, y: 34, sp: 11 };
    },
    update(dt) {
      this.t -= dt;
      if (this.t > 0 || S.ball.mode === 'fly') return false;
      S.resetting = false; this.f.force = null; give(this.f); return true;
    },
  }),
  tackle: (ev) => ({   // a clean tackle: the defender runs at the man with the ball and wins it
    start() {
      this.d = byHandle(ev.player); this.v = byHandle(ev.victim); this.t = 5; this.won = false;
      if (!this.d || !this.v) { this.t = 0; return; }
      give(this.v); this.v.force = null; this.d.force = { follow: this.v, sp: 13 };
    },
    update(dt) {
      this.t -= dt; if (this.t <= 0) { if (this.d) this.d.force = null; return true; }
      if (!this.won && Math.hypot(this.d.x - this.v.x, this.d.y - this.v.y) < 1.6) {
        this.won = true; this.v.anim = 'fall'; this.v.animT = 0.8; give(this.d); this.d.force = null; toast(`TACKLE - ${this.d.label}`, '#9be3ff', 1.8); this.t = 0.8;
      }
      return false;
    },
  }),
  offside: (ev) => ({
    start() { const a = byHandle(ev.player); this.t = 1.6; if (a) { a.force = null; toast(`OFFSIDE - ${a.label}`, '#ffd27a', 1.8); sfx.whistle(1); } },
    update(dt) { this.t -= dt; return this.t <= 0; },
  }),
  foul: (h, label = 'YELLOW CARD', color = '#f2d22e', card = true) => ({
    start() {
      const a = byHandle(h); this.a = a; this.t = 2.2; S.foulA = a;
      const victims = S.actors.filter((q) => q.ti !== a.ti && !q.gk);
      this.v = S.ball.holder && S.ball.holder.ti !== a.ti ? S.ball.holder : nearest(victims, a.x, a.y);
      a.force = { follow: this.v, sp: 13 }; this.hit = false;
    },
    update(dt) {
      this.t -= dt;
      if (!this.hit && Math.hypot(this.a.x - this.v.x, this.a.y - this.v.y) < 1.6) {
        this.hit = true; this.v.anim = 'fall'; this.v.animT = 1.3; this.a.force = null;
        toast(`${label} - ${this.a.label}`, color, 2.2); sfx.whistle(1); if (card) this.a.card = { c: color, until: S.t + 3 };
      }
      if (this.t <= 0) { this.a.force = null; S.foulA = null; return true; }
      return false;
    },
  }),
  injury: (ev) => ({
    start() {
      const a = byHandle(ev.player); this.a = a; this.t = 2.4;
      a.anim = 'fall'; a.animT = 2.4;
      toast(`INJURY - ${a.label} (OUT ${ev.days} DAYS)`, '#ff8a6a', 2.6);
    },
    update(dt) { this.t -= dt; return this.t <= 0; },
  }),
  call: (fn) => ({ start() { fn(); }, update() { return true; } }),
  block: (ev) => ({   // a shot charged down: a defender throws himself in the way, the ball spins off for a corner
    start() {
      const a = S.ball.holder, ti = a ? a.ti : ev.team, d = dirOf(ti), b = byHandle(ev.blocker) || nearest(S.actors.filter((q) => q.ti !== ti && !q.gk), S.ball.x, S.ball.y);
      this.b = b; this.t = 1.6; this.hit = false;
      const bx = clamp(S.ball.x + d * 3.5, 2, 103), by = S.ball.y + (S.rng() - 0.5) * 2;
      if (b) { b.x = clamp(bx + d * 1.2, 2, 103); b.y = by; b.force = { x: bx, y: by, sp: 10 }; b.anim = 'fall'; b.animT = 0.9; }
      if (a) { a.anim = 'kick'; a.animT = 0.3; }
      launch(bx, by, 30, 0.5);
    },
    update(dt) {
      this.t -= dt;
      if (!this.hit && S.ball.mode !== 'fly') { this.hit = true; sfx.save(); toast(`BLOCKED - ${this.b?.label || ''}`, '#9be3ff', 1.8); launch(clamp(S.ball.x + (S.rng() < 0.5 ? -6 : 6), 2, 103), S.ball.y < 34 ? 1 : 67, 18, 3); }
      if (this.t <= 0) { if (this.b) this.b.force = null; return true; }
      return false;
    },
  }),
  claim: (ev, crosserTi) => ({   // the keeper comes off his line and catches the cross
    start() {
      const k = byHandle(ev.player) || S.actors.find((q) => q.ti !== crosserTi && q.gk); this.k = k; this.t = 2;
      const gx = goalX(crosserTi), d = dirOf(crosserTi), x = gx - d * 7, y = 34 + (S.rng() - 0.5) * 8;
      if (S.ball.holder) { S.ball.holder.anim = 'kick'; S.ball.holder.animT = 0.3; }
      launch(x, y, 20, 7); if (k) k.force = { x, y, sp: 9 }; this.caught = false;
    },
    update(dt) {
      this.t -= dt;
      if (!this.caught && S.ball.mode !== 'fly' && this.k) { this.caught = true; give(this.k); this.k.force = null; this.k.anim = 'cheer'; this.k.animT = 0.5; sfx.save(); toast(`CLAIMED - ${this.k.label}`, '#9be3ff', 1.6); }
      return this.t <= 0;
    },
  }),
};

// ---- live commentary: a phrase from proto/commentary.js tied to what just happened (not in recorded promos)
const who = (a) => (!a ? '' : a.p.ai || ANON ? a.label : '@' + a.p.handle);
let SND = localStorage.getItem('pk_sound') === '1', curAud = null, curPrio = 0;   // spoken commentary: switched on by the button on the TV (message from the page)
if (SND && !REC) { /* the page tells us when sound is on; autoplay needs a tap */ }
addEventListener('message', (e) => { if (e.data && e.data.pkSound !== undefined) { SND = !!e.data.pkSound; if (!SND && curAud) curAud.pause(); if (!REC) sfx.enable(SND); } });
let catchingUp = false;   // joining a match in progress: the past is replayed silently, no old goal lines
function speakLine(id, prio) {
  if (REC) { if (CMT && id) (window.__sfx = window.__sfx || []).push({ n: 'say', a: id, p: prio, t: window.__vt || 0 }); return; }
  if (!SND || !id || catchingUp) return;
  if (curAud && !curAud.ended && !curAud.paused && prio <= curPrio) return;   // never talk over a more important line
  if (curAud) curAud.pause();
  curAud = new Audio(`../audio/c/${id}.mp3`); curPrio = prio; curAud.volume = 0.95; curAud.play().catch(() => {});
}
function comment(kind, ev, extra = {}) {
  if (!S || (REC && !CMT)) return;
  if (kind === 'kickoff' || kind === 'second') sfx.whistle(1); else if (kind === 'halftime') sfx.whistle(2); else if (/^full/.test(kind)) sfx.whistle(3); else if (kind === 'injury') sfx.miss();
  const min = ev ? ev.minute : Math.floor(S.minute || 0), l = speak(kind, { min, p: ev ? ev.player : '' }, `${S.idx}:${ev ? ev.minute : S.minute}`);
  // a real player involved (scorer, shooter, keeper, booked, hurt): his Instagram name goes in front of the line
  const act = ev && [byHandle(ev.player), byHandle(ev.keeper)].find((x) => x && !x.p.ai && !ANON);
  S.say = { text: (act ? `@${act.p.handle}: ` : '') + l.text, t: 3.6 };
  speakLine(l.id, /^(goal|bicycle|header|chip)/.test(kind) ? 3 : kind === 'filler' ? 1 : 2);
}
function commentGoal(ev) {
  S.goalsBy = S.goalsBy || {}; const gn = (S.goalsBy[ev.player] = (S.goalsBy[ev.player] || 0) + 1);
  const a = byHandle(ev.player), d = S.score[ev.team] - S.score[ev.team ? 0 : 1];
  const kind = ev.trick === 'bicycle' ? 'bicycle' : ev.trick === 'header' ? 'header' : ev.trick === 'chip' ? 'chip' : a && !a.p.ai && !ANON ? 'goalReal' : ev.minute >= 85 ? 'goalLate' : d === 0 ? 'goalEqualiser' : d >= 3 ? 'goalRout' : d === 1 ? 'goalLead' : ev.assist ? 'goalAssist' : 'goal';
  if (gn === 3) { bigText(['HAT-TRICK!', `${a?.label || ''} ${ev.minute}'`], 3.4); comment('hatTrick', ev); } else comment(kind, ev);
}
function toast(text, color = '#fff', t = 2) { S.toast = { text, color, t }; }
function bigText(lines, t = 2.6) { S.big = { lines, t }; }

// Live mode: the clock decides. Events start when their minute arrives, build-up play fills the gaps.
function nextLivePhase() {
  const min = clockMinute(S.el), ev = S.pending[0];
  const evHalf = ev ? (ev.minute <= 45 ? 1 : 2) : 0;
  if (ev && evHalf === S.half && ev.minute <= min + 0.5) { S.pending.shift(); return { kind: ev.type, ev, m0: ev.minute, m1: ev.minute }; }
  if (S.half === 1 && min >= 45 && evHalf !== 1) return { kind: 'liveHT' };
  if (S.half === 2 && min >= 90 && !ev) return { kind: 'ft', m0: 90, m1: 90 };
  return { kind: 'filler', team: S.rng() < 0.5 ? 0 : 1, m0: min, m1: min };
}

// ---------- engine v4: the move is drawn as it was played (e.path = [handle, action, zone, lane] of the attack, from sim/play4.js) ----------
// zone 0 = own box ... 4 = the opponents' box; lane 0/1/2 = left/centre/right as the team attacks
const ZX = [95, 72, 52, 31, 12];
function spotOf(ti, z, lane, k = 0) {
  const d = dirOf(ti), gx = goalX(ti), j = (hash(`${k}`) % 1000) / 1000 - 0.5;
  let along = ZX[z] + j * 6, side = [12, 34, 56][lane] + j * 8;
  if (z === 4 && lane !== 1) { along = 6 + Math.abs(j) * 6; side = lane === 0 ? 7 + Math.abs(j) * 5 : 61 - Math.abs(j) * 5; }   // the wide man in the box goes to the byline
  return { x: clamp(gx - d * along, 2, 103), y: clamp(d === 1 ? side : 68 - side, 3, 65) };
}
// a pass to a spot: the ball goes there, the receiver runs onto it (waits for him a moment if he is late)
const passAt = (a, x, y, sp = 24, arc = 0, run = 14) => ({
  start() { if (!a) { this.done = true; return; } if (S.ball.holder) { S.ball.holder.anim = 'kick'; S.ball.holder.animT = 0.25; } launch(x, y, sp, arc); a.force = { x, y, sp: run }; this.w = 0; },
  update(dt) {
    if (this.done) return true;
    if (S.ball.mode === 'fly') return false;
    this.w += dt; if (Math.hypot(a.x - x, a.y - y) < 2.2 || this.w > 1.1) { give(a); a.force = null; return true; }
    return false;
  },
});
const carry = (t, x, y) => Step.dribble(t, x, y);
// the build-up of an attack from its path; returns the steps and the last man on the ball (the shooter's passer or the shooter)
function buildFromPath(e, ti, opts = {}) {
  const st = [], P = (e.path || []).map(([h, act, z, lane], i) => ({ a: byHandle(h), act, z, lane, i })).filter((q) => q.a && q.a.ti === ti);
  const steps = opts.last ? P.slice(-opts.last) : P;
  if (!steps.length) return { st, last: null };
  const d = dirOf(ti), gx = goalX(ti), k0 = `${e.minute}${e.player}`;
  const first = steps[0], f0 = spotOf(ti, first.z, first.lane, k0 + 0);
  if (!['corner', 'freekick'].includes(first.act)) st.push(Step.call(() => {   // the move starts where the ball is: no long flight from nowhere
    const bx = S.ball.x, by = S.ball.y; if (Math.hypot(f0.x - bx, f0.y - by) > 22) { const r = 22 / Math.hypot(f0.x - bx, f0.y - by); f0.x = bx + (f0.x - bx) * r; f0.y = by + (f0.y - by) * r; } }));
  if (first.act === 'corner') st.push(Step.call(() => { toast('CORNER', '#cfe8ff', 1.6); first.a.x = gx - d * 0.6; first.a.y = first.lane === 0 ? (d === 1 ? 1.5 : 66.5) : (d === 1 ? 66.5 : 1.5); first.a.force = null; S.ball.x = first.a.x; S.ball.y = first.a.y; give(first.a); }), Step.wait(0.5));
  else if (first.act === 'freekick') st.push(Step.call(() => { toast('FREE KICK', '#cfe8ff', 1.6); first.a.x = f0.x; first.a.y = f0.y; first.a.force = null; S.ball.x = f0.x; S.ball.y = f0.y; give(first.a); }), Step.wait(0.7));
  else st.push(Step.intercept(ti), { start() { if (S.ball.holder === first.a) { this.ok = true; return; } this.s = passAt(first.a, f0.x, f0.y, 22); this.s.start(); }, update(dt) { return this.ok || this.s.update(dt); } }, carry(0.35));
  let last = first.a;
  for (const q of steps.slice(1)) {
    const at = spotOf(ti, q.z, q.lane, k0 + q.i);
    if (q.act === 'back' && q !== steps[0]) { st.push(carry(0.5, at.x, at.y)); last = q.a === last ? last : last; continue; }   // no pass backwards in front of goal: keep the ball and move on
    if (q.act === 'dribble' || q.a === last && q.act !== 'wall') { st.push(carry(0.9, at.x, at.y)); last = q.a; continue; }
    if (q.act === 'crossFrom') { st.push(carry(0.8, at.x, at.y)); continue; }
    if (q.act === 'rebound' || q.act === 'cross') { last = q.a; continue; }   // the finish takes it from here
    const sp = q.act === 'through' ? 26 : q.act === 'long' ? 24 : q.act === 'cutback' || q.act === 'square' || q.act === 'wall' ? 22 : 21;
    const lead = q.act === 'through' ? { x: clamp(at.x + d * 4, 2, 103), y: at.y } : at;
    if (q.act === 'cutback') { lead.x = gx - d * (10 + (hash(k0 + 'cb') % 5)); lead.y = 34 + ((hash(k0 + 'cy') % 9) - 4); }
    if (q.act === 'square') { lead.x = gx - d * (9 + (hash(k0 + 'sq') % 6)); lead.y = 34 + ((hash(k0 + 'sy') % 15) - 7); }
    st.push(passAt(q.a, lead.x, lead.y, sp, q.act === 'long' ? 5 : 0, q.act === 'through' ? 16 : 14));
    last = q.a;
    const isLast = q === steps.at(-1);
    if (!isLast) st.push(carry(q.act === 'wall' ? 0.15 : 0.35));
  }
  return { st, last };
}
// the finish of a v4 chance: first time, after a touch, one on one, a header or a volley, a tap-in; or a block
function v4Shot(e) {
  const ti = e.team, d = dirOf(ti), gx = goalX(ti), shooter = byHandle(e.player); if (!shooter) return null;
  const { st, last } = buildFromPath(e, ti);
  const kind = e.kind, k0 = `${e.minute}${e.player}`;
  if (kind === 'header' || kind === 'volley' || kind === 'scramble') {
    const crosser = last && last !== shooter ? last : byHandle(e.assist) || null, by = 34 + ((hash(k0 + 'h') % 13) - 6);
    if (crosser && crosser !== shooter) { const wing = e.path.find((p) => p[1] === 'corner') ? null : spotOf(ti, 3, (hash(k0) % 2) ? 0 : 2, k0 + 'w'); if (wing) st.push(carry(0.9, gx - d * 14, wing.y < 34 ? 6 : 62)); }
    st.push(passAt(shooter, gx - d * (kind === 'scramble' ? 5 : 8 + (hash(k0 + 'd') % 5)), by, 22, kind === 'scramble' ? 2 : 7, 13));
    st.push(Step.call(() => toast(kind === 'header' ? 'HEADER!' : kind === 'volley' ? 'VOLLEY!' : 'SCRAMBLE IN THE BOX', '#ffe28a', 1.2)));
  } else if (kind === 'tap') {
    st.push(Step.call(() => { const x = gx - d * (4 + (hash(k0) % 3)), y = 34 + e.y * 5; S.ball.x = x; S.ball.y = y; S.ball.mode = 'loose'; S.ball.holder = null; shooter.force = { x, y, sp: 15 }; }), { update() { if (Math.hypot(shooter.x - S.ball.x, shooter.y - S.ball.y) < 1.5) { give(shooter); shooter.force = null; return true; } return false; } });
  } else if (kind === 'oneone') {
    st.push(Step.call(() => { const kp = S.actors.find((q) => q.ti !== ti && q.gk); if (kp) kp.force = { x: gx - d * 6, y: 34, sp: 9 }; toast('ONE ON ONE', '#ffe28a', 1.2); }), carry(1.0, gx - d * 11, 34 + e.y * 5));
  } else if (kind === 'box') {
    if (S.ball.holder !== shooter) st.push(passAt(shooter, gx - d * 16, 34 + e.y * 8, 22));
    st.push(carry(0.8, gx - d * (11 + (hash(k0) % 5)), 34 + e.y * 6));
  } else if (kind === 'long') {
    if (S.ball.holder !== shooter) st.push(passAt(shooter, gx - d * (24 + (hash(k0) % 6)), 34 + e.y * 12, 22));
    st.push(carry(0.4));
  } else if (kind === 'freekick') {
    st.push(Step.call(() => { const x = gx - d * (20 + (hash(k0) % 5)), y = 34 + e.y * 10; shooter.x = x - d * 1; shooter.y = y; S.ball.x = x; S.ball.y = y; give(shooter); toast('FREE KICK', '#cfe8ff', 1.6); }), Step.wait(1.0));
  } else if (kind === 'counter') {
    if (S.ball.holder !== shooter) st.push(passAt(shooter, gx - d * 30, 34 + e.y * 12, 24, 0, 15));
    st.push(Step.call(() => toast('COUNTER-ATTACK', '#ffe28a', 1.2)), carry(1.4, gx - d * (11 + (hash(k0) % 4)), 34 + e.y * 5));
  } else if (S.ball.holder !== shooter && !last) {   // first time / cut-back without a recorded pass: lay it off to him
    st.push(passAt(shooter, gx - d * 12, 34 + e.y * 6, 22));
  }
  if (e.type === 'block') { st.push(Step.block(e)); return st; }
  st.push(Step.shot(e));
  return st;
}
function phaseSteps(ph) {
  S.goalBuild = ph.kind === 'goal' && !ph.ev.trick ? ph.ev : null;
  if (ph.kind === 'liveHT') {
    return [Step.call(() => { bigText(['HALF TIME', `${S.score[0]} - ${S.score[1]}`], 999); addLog(`half time ${S.score[0]}-${S.score[1]}`); comment('halftime', null, { tm: tnm(S.h), opp: tnm(S.a) }); S.resetting = true; }),
      { update() { return S.el >= HALF + HTL - 2.6; } },
      Step.call(() => { S.big = null; S.resetting = false; S.half = 2; comment('second', null); }), Step.reset(1)];
  }
  const st = [];
  if (PERK && (PERK.trail || PERK.boots) && ph.kind === 'goal' && ph.ev) { const sc = byHandle(ph.ev.player); if (sc) sc.perk = { boots: BOOTS[PERK.boots] || null, trail: PERK.trail || PERK.boots || null }; }   // preview: the scorer is the patron
  if (ph.kind === 'filler') {
    if (!S.say && ((S.fillN = (S.fillN || 0) + 1) % 3 === 0)) comment('filler', null, { tm: NATIONS[ph.team ? S.a : S.h].name, opp: NATIONS[ph.team ? S.h : S.a].name });
    st.push(Step.intercept(ph.team));
    const n = ph.short ? 1 : 2 + S.rng.int(2);
    for (let i = 0; i < n; i++) {
      st.push(Step.call(() => {}));
      st.push({ start() {
        const ti = holderTeam() < 0 ? ph.team : holderTeam();
        const opts = mates(ti).filter((q) => !q.gk && q !== S.ball.holder);
        const near = Math.abs(goalX(ti) - S.ball.x) < 38;   // in the attacking third: only forward or sideways, never back
        const fwd = opts.filter((q) => dirOf(ti) * (q.x - S.ball.x) > (near ? 1 : -6));
        if (near && !fwd.length) { this.s = Step.dribble(0.8, goalX(ti) - dirOf(ti) * 12, 34); this.s.start(); return; }
        const to = S.rng.pick(fwd.length ? fwd : opts);
        this.s = Step.passTo(to, 22); this.s.start();
      }, update(dt) { return this.s.update(dt); } });
      st.push(Step.dribble(0.6 + S.rng() * 0.6));
    }
    return st;
  }
  if (ph.ev && ph.ev.path && ph.ev.kind && !(ph.kind === 'goal' && ph.ev.trick && MT[ph.ev.trick]) && !ph.ev.pen && ['goal', 'save', 'miss', 'block'].includes(ph.kind)) {   // engine v4: the real move
    const e = ph.ev, st = v4Shot(e);
    if (st) {
      if (e.type === 'goal') st.push(Step.call(() => { bigText(['GOAL!', `${byHandle(e.player).label} ${e.minute}'`, e.assist ? `ASSIST ${byHandle(e.assist)?.label || ''}` : '']); addLog(`${e.minute}' GOAL ${NATIONS[e.team ? S.a : S.h].name.toUpperCase()} - ${byHandle(e.player).label}`); commentGoal(e); }), Step.celebrate(e.player, celOf(e)), Step.reset(e.team ? 0 : 1));
      else if (e.type === 'block') st.push(Step.call(() => { addLog(`${e.minute}' shot blocked by ${byHandle(e.blocker)?.label || ''}`); comment('tackle', { ...e, player: e.blocker }); }), Step.wait(0.3));
      else { st.push(Step.settle(), Step.call(() => { toast(e.type === 'save' ? `SAVE - ${byHandle(e.keeper)?.label}` : `WIDE - ${byHandle(e.player).label}`, '#cfe8ff', 1.6); addLog(`${e.minute}' ${e.type === 'save' ? 'save by ' + byHandle(e.keeper)?.label : 'chance for ' + byHandle(e.player).label}`); comment(e.type === 'save' ? 'save' : 'miss', e); }), Step.wait(0.4)); if (e.type === 'miss') st.push(Step.goalKick(e.team ? 0 : 1)); }
      return st;
    }
  }
  if (ph.kind === 'claim' && ph.ev.path) { const e = ph.ev, ti = e.team ? 0 : 1, { st } = buildFromPath(e, ti, { last: 2 }); st.push(Step.claim(e, ti), Step.call(() => { addLog(`${e.minute}' ${byHandle(e.player)?.label || ''} claims the cross`); comment('save', { ...e, keeper: e.player }); }), Step.wait(0.3)); return st; }
  if ((ph.kind === 'intercept' || ph.kind === 'tackle' || ph.kind === 'foul') && ph.ev.path) {   // v4: the defender reads the move and wins the ball (or brings the man down)
    const e = ph.ev, ti = e.team ? 0 : 1, { st } = buildFromPath(e, ti, { last: 2 }), dfd = byHandle(e.player);
    if (ph.kind === 'intercept' && dfd) {
      st.push({ start() { const h = S.ball.holder, mates2 = S.actors.filter((q) => q.ti === ti && !q.gk && q !== h), to = nearest(mates2, h ? h.x + dirOf(ti) * 12 : 52, h ? h.y : 34) || mates2[0];
        const mx = (S.ball.x + to.x) / 2, my = (S.ball.y + to.y) / 2; dfd.force = { x: mx, y: my, sp: 15 }; if (h) { h.anim = 'kick'; h.animT = 0.25; } launch(mx, my, 20, 0); },
        update() { if (S.ball.mode === 'fly') return false; give(dfd); dfd.force = null; toast(`INTERCEPTED - ${dfd.label}`, '#9be3ff', 1.6); return true; } });
      st.push(Step.call(() => { addLog(`${e.minute}' ${dfd.label} intercepts`); comment('tackle', e); }), Step.dribble(0.6), Step.wait(0.2));
      return st;
    }
    if (ph.kind === 'tackle') { st.push(Step.tackle(e), Step.call(() => { addLog(`${e.minute}' tackle ${dfd?.label || ''}`); comment('tackle', e); }), Step.wait(0.3)); return st; }
    st.push(Step.foul(e.player, 'FOUL', '#ffd27a', false), Step.call(() => addLog(`${e.minute}' foul by ${dfd?.label || ''}, free kick`)), Step.wait(0.3)); return st;
  }
  if (ph.kind === 'goal' || ph.kind === 'save' || ph.kind === 'miss') {
    const e = ph.ev;
    const chain = e.chain.map(byHandle).filter(Boolean);
    const shooter = byHandle(e.player);
    st.push(Step.intercept(e.team));
    for (const a of chain) st.push({ start() { if (S.ball.holder === a) { this.ok = true; return; } this.s = Step.passTo(a); this.s.start(); }, update(dt) { return this.ok || this.s.update(dt); } }, Step.dribble(0.5));
    st.push({ start() { if (S.ball.holder === shooter) { this.ok = true; return; } this.s = Step.passTo(shooter, 28); this.s.start(); }, update(dt) { return this.ok || this.s.update(dt); } });
    const d = dirOf(e.team), gx = goalX(e.team);
    if (e.type === 'goal' && e.trick && MT[e.trick] && !e.pen) {
      // trick goal: a cross from the wing (bicycle kick, header) or a run at the keeper (chip)
      const crosser = byHandle(e.assist) || chain.find((q) => q !== shooter);
      if (MT[e.trick].cross && crosser && crosser !== shooter) {
        st.length = 0;
        st.push(Step.intercept(e.team));
        for (const a of chain.filter((q) => q !== shooter && q !== crosser)) st.push({ start() { if (S.ball.holder === a) { this.ok = true; return; } this.s = Step.passTo(a); this.s.start(); }, update(dt) { return this.ok || this.s.update(dt); } });
        st.push({ start() { if (S.ball.holder === crosser) { this.ok = true; return; } this.s = Step.passTo(crosser); this.s.start(); }, update(dt) { return this.ok || this.s.update(dt); } });
        const wing = e.y < 0 ? 62 : 6;
        st.push({ start() { crosser.force = { x: gx - d * 14, y: wing, sp: 11 }; shooter.force = { x: gx - d * 11, y: 34 + e.y * 4, sp: 11 }; this.t = 7; },
          update(dt) { this.t -= dt; if (this.t <= 0 || (Math.hypot(crosser.x - crosser.force.x, crosser.y - crosser.force.y) < 1 && Math.hypot(shooter.x - shooter.force.x, shooter.y - shooter.force.y) < 1)) { crosser.force = null; shooter.force = null; return true; } return false; } });
        st.push(Step.trickShot(e, crosser));
      } else {
        st.push(Step.dribble(1.4, gx - d * 15, 34 + e.y * 6));
        st.push(Step.trickShot({ ...e, trick: MT[e.trick].cross ? 'chip' : e.trick }, null));
      }
      st.push(Step.celebrate(e.player, celOf(e)));
      st.push(Step.reset(e.team ? 0 : 1));
      return st;
    }
    if (e.pen) { st.push(Step.call(() => { bigText(['PENALTY', `${shooter.label} ${e.minute}'`], 2.2); comment('penalty', e); })); st.push(Step.dribble(1.6, gx - d * 11, 34)); st.push(Step.wait(0.8)); }
    else {
      // Every shot has its own story, picked from the event itself (so a replay looks the same): a build-up of many passes, a counter-attack
      // from our own half, a cross, a corner, a free kick, a solo run past defenders, a one-two, a shot from long range or a tap-in
      const vr = (hash(`${e.player}${e.minute}${e.type}h`) % 1000) / 1000, pick = (i) => (hash(`${e.player}${e.minute}${i}`) % 997) / 997;
      const crosser = byHandle(e.assist) || chain.find((q) => q !== shooter), others = mates(e.team).filter((q) => !q.gk && q !== shooter), mate = (i) => others[Math.floor(pick(i) * others.length)] || shooter;
      const to = (q) => ({ start() { if (S.ball.holder === q) { this.ok = true; return; } this.s = Step.passTo(q, 24); this.s.start(); }, update(dt) { return this.ok || this.s.update(dt); } });
      const wing = (pick('w') < 0.5 ? 4 : 64) + (pick('wy') - 0.5) * 8, cdep = 4 + pick('cd') * 18, sdep = 6 + pick('sd') * 7, sy = 34 + (pick('sy') - 0.5) * 20;   // which wing, how deep the cross comes from, where the finisher waits
      const runTo = (q1, p1, q2, p2) => ({ start() { q1.force = { ...p1, sp: 11 }; if (q2) q2.force = { ...p2, sp: 11 }; this.t = 6; }, update(dt) { this.t -= dt; if (this.t <= 0 || (Math.hypot(q1.x - p1.x, q1.y - p1.y) < 1 && (!q2 || Math.hypot(q2.x - p2.x, q2.y - p2.y) < 1))) { q1.force = null; if (q2) q2.force = null; return true; } return false; } });
      let how = e.how && ['combo', 'counter', 'cross', 'corner', 'freekick', 'solo', 'onetwo', 'long', 'tap'].includes(e.how) ? e.how : vr < 0.22 ? 'combo' : vr < 0.36 ? 'counter' : vr < 0.54 ? 'cross' : vr < 0.64 ? 'corner' : vr < 0.68 ? 'freekick' : vr < 0.78 ? 'solo' : vr < 0.86 ? 'onetwo' : vr < 0.94 ? 'long' : 'tap';
      if ((how === 'cross' || how === 'corner') && (!crosser || crosser === shooter)) how = 'combo';
      st.length = 0; st.push(Step.intercept(e.team));
      const gy = 34 + e.y * 7;
      const real = e.how ? chain.filter((q) => q !== shooter) : [];   // v2 matches: the real build-up (who passed to whom) comes from the simulation
      if (how === 'combo' && real.length) { for (const q of real) st.push(to(q), Step.dribble(0.4 + pick('d' + q.p.handle) * 0.4)); st.push(to(shooter), Step.dribble(1.4, gx - d * (11 + pick('x') * 8), gy)); }
      else if (how === 'combo') {   // the build-up follows a lane pattern (wide, central, switch of play...), so two combos rarely look alike
        const LANES = [[8, 8, 34], [34, 34, 60], [60, 34, 8], [8, 34, 60, 34], [34, 8, 8, 34], [60, 60, 34, 8], [34, 60, 34, 8, 8], [8, 8, 8, 34]], lanes = LANES[Math.floor(pick('lane') * LANES.length)]; let prev = null;
        for (const ty of lanes) { const q = others.filter((o) => o !== prev && o !== shooter).sort((u, v) => Math.abs(u.y - (ty + (pick('j' + ty) - 0.5) * 10)) - Math.abs(v.y - (ty + (pick('j' + ty) - 0.5) * 10)))[0] || mate(ty); prev = q; st.push(to(q), Step.dribble(0.4 + pick('d' + ty) * 0.5)); }
        st.push(to(shooter), Step.dribble(1.4, gx - d * (11 + pick('x') * 8), gy));
      }
      else if (how === 'counter') { st.push(to(real[0] || mate('c')), Step.dribble(0.4), to(shooter), Step.dribble(2.4, gx - d * 30, 34 + (pick('y') - 0.5) * 30), Step.dribble(1.3, gx - d * (10 + pick('x') * 5), gy)); }
      else if (how === 'cross' || how === 'corner') {
        if (how === 'corner') st.push(Step.call(() => toast('CORNER', '#cfe8ff', 1.6)));
        st.push(to(crosser));
        if (how === 'corner') st.push(runTo(crosser, { x: gx - d * 0.6, y: wing < 34 ? 1.5 : 66.5 }, shooter, { x: gx - d * sdep, y: sy }), Step.wait(0.5));
        else st.push(runTo(crosser, { x: gx - d * cdep, y: wing }, shooter, { x: gx - d * sdep, y: sy }));
        st.push({ start() { this.s = Step.passTo(shooter, 24); this.s.start(); }, update(dt) { return this.s.update(dt); } });
      }
      else if (how === 'freekick') { st.push(Step.call(() => toast('FREE KICK', '#cfe8ff', 1.6)), to(shooter), Step.dribble(1.2, gx - d * (21 + pick('x') * 3), 34 + (pick('y') - 0.5) * 22), Step.wait(1.0)); }
      else if (how === 'solo') { st.push(to(shooter), Step.dribble(1.1, gx - d * 42, 34 + (pick('a') - 0.5) * 36), Step.dribble(1.1, gx - d * 29, 34 + (pick('b') - 0.5) * 36), Step.dribble(1.1, gx - d * 18, 34 + (pick('c') - 0.5) * 24), Step.dribble(0.7, gx - d * (10 + pick('x') * 4), gy)); }
      else if (how === 'onetwo') { const m1 = real[0] || mate('o'); st.push(to(m1), Step.dribble(0.4), to(shooter), Step.dribble(0.8, gx - d * 24, 34 + (pick('y') - 0.5) * 20), to(m1), Step.dribble(0.4), to(shooter), Step.dribble(1.0, gx - d * (9 + pick('x') * 4), gy)); }
      else if (how === 'long') { st.push(to(mate('l')), Step.dribble(0.4), to(shooter), Step.dribble(1.0, gx - d * (23 + pick('x') * 5), 34 + (pick('y') - 0.5) * 24)); }
      else { st.push(to(real[0] || mate('t')), Step.dribble(0.4), to(shooter), Step.dribble(1.5, gx - d * (3.5 + pick('x') * 3), 34 + e.y * 4)); }
    }
    st.push(Step.shot(e));
    if (e.type === 'goal') {
      st.push(Step.call(() => {
        bigText(['GOAL!', `${byHandle(e.player).label} ${e.minute}'`, e.assist ? `ASSIST ${byHandle(e.assist)?.label || ''}` : '']);
        addLog(`${e.minute}' GOAL ${NATIONS[e.team ? S.a : S.h].name.toUpperCase()} - ${byHandle(e.player).label}`);
        commentGoal(e);
      }));
      st.push(Step.celebrate(e.player, celOf(e)));
      st.push(Step.reset(e.team ? 0 : 1));
    } else {
      st.push(Step.settle());
      st.push(Step.call(() => {
        toast(e.type === 'save' ? `SAVE - ${byHandle(e.keeper)?.label}` : `WIDE - ${byHandle(e.player).label}`, '#cfe8ff', 1.6);
        addLog(`${e.minute}' ${e.type === 'save' ? 'save by ' + byHandle(e.keeper)?.label : 'chance for ' + byHandle(e.player).label}`);
        comment(e.type === 'save' ? 'save' : 'miss', e);
      }));
      st.push(Step.wait(0.4));
      if (e.type === 'miss') st.push(Step.goalKick(e.team ? 0 : 1));
    }
    return st;
  }
  if (ph.kind === 'sub') {   // a substitution: the shirt on the pitch gets a new face and name
    return [Step.call(() => {
      const a = byHandle(ph.ev.player), on = S.m.played?.[ph.ev.team]?.find((q) => q.handle === ph.ev.on); if (!a || !on) return;
      const off = a.label, hh = hash(on.handle);
      a.p = on; a.label = on.ai || ANON ? `${tag(a.ti ? S.a : S.h)} ${a.slot + 1}` : on.handle; a.skin = SKIN[hh % SKIN.length]; a.hair = HAIR[(hh >>> 3) % HAIR.length];
      toast(`SUB  ${off} > ${a.label}`, '#9fe3ff', 2); addLog(`${ph.ev.minute}' substitution: ${a.label} for ${off}`);
    })];
  }
  if (ph.kind === 'red') { addLog(`${ph.ev.minute}' RED CARD ${byHandle(ph.ev.player).label}`); comment('red', ph.ev); return [Step.foul(ph.ev.player, 'RED CARD', '#ff4a3a'), Step.wait(0.6)]; }
  if (ph.kind === 'offside') { addLog(`${ph.ev.minute}' offside ${byHandle(ph.ev.player).label}`); comment('offside', ph.ev); return [Step.offside(ph.ev), Step.intercept(ph.ev.team ? 0 : 1)]; }
  if (ph.kind === 'tackle') { addLog(`${ph.ev.minute}' tackle ${byHandle(ph.ev.player).label}`); comment('tackle', ph.ev); return [Step.intercept(ph.ev.team ? 0 : 1), Step.tackle(ph.ev), Step.wait(0.3)]; }
  if (ph.kind === 'yellow') { addLog(`${ph.ev.minute}' yellow card ${byHandle(ph.ev.player).label}`); comment('yellow', ph.ev); return [Step.foul(ph.ev.player), Step.wait(0.3)]; }
  if (ph.kind === 'injury') { addLog(`${ph.ev.minute}' injury ${byHandle(ph.ev.player).label}`); comment('injury', ph.ev); return [Step.injury(ph.ev)]; }
  if (ph.kind === 'ht') {
    return [Step.call(() => { bigText(['HALF TIME', `${S.score[0]} - ${S.score[1]}`]); addLog(`half time ${S.score[0]}-${S.score[1]}`); comment('halftime', null, { tm: tnm(S.h), opp: tnm(S.a) }); }),
      Step.wait(1.2), Step.call(() => { S.half = 2; comment('second', null); }), Step.reset(1)];
  }
  if (ph.kind === 'ft') {
    return [Step.call(() => {
      bigText(['FULL TIME', `${tag(S.h)} ${S.score[0]} - ${S.score[1]} ${tag(S.a)}`], 99);
      addLog(`full time ${S.score[0]}-${S.score[1]}` + (S.m.motm ? `, player of the match ${byHandle(S.m.motm)?.label || S.m.motm}` : ''));
      { const w = S.score[0] === S.score[1] ? null : S.score[0] > S.score[1] ? 0 : 1; comment(w === null ? 'fullDraw' : 'fullWin', null, { tm: NATIONS[w === 1 ? S.a : S.h].name, opp: NATIONS[w === 1 ? S.h : S.a].name }); }
      S.excite = 2; S.done = true; renderList();
    }), Step.wait(99)];
  }
  return [];
}

// ---------- simulation tick ----------
// camera: eases toward the ball (or the trick star), once per simulation step so it moves together with the players
function camStep(real) {
  const fol = window.__follow && byHandle(window.__follow);   // proof videos only: the camera stays with one player
  const gc = window.__goalCam;   // reel only (promo pages): in this match-clock window the camera frames the ball and the goal close up, so the goal, the net and the keeper are easy to see
  if (gc && S.el >= gc.from && S.el <= gc.to) { const k = 1 - Math.pow(0.9, real * 60), b = S.ball, bx = b.mode === 'screen' && b.scr ? b.scr.x : px(b.x), by = b.mode === 'screen' && b.scr ? b.scr.y : py(b.y), gx = px(goalX(gc.team));
    S.cam.z = 2; S.cam.x += ((bx + gx) / 2 - S.cam.x) * k; S.cam.y += (by - S.cam.y) * k; return; }
  if (fol) { const k = 1 - Math.pow(0.9, real * 60); S.cam.z = 2; S.cam.x += (px(fol.x) - S.cam.x) * k; S.cam.y += (py(fol.y) - 6 * G - S.cam.y) * k; return; }
  const star = S.actors.find((q) => q.trick);
  if (star) { const k = 1 - Math.pow(0.9, real * 60);
    let sx = px(star.x); if (PORTRAIT) { const gx = goalX(star.ti); if (Math.abs(gx - star.x) < 24) sx = px((star.x + gx) / 2); }   // phone: keep the goal in the picture (the star in the middle of a narrow window hid it)
    S.cam.x += (sx - S.cam.x) * k; S.cam.y += (py(star.y) - 10 * G - S.cam.y) * k; }
  else if (G > 1) { // bigger players: the camera follows the ball like a TV camera
    const fa = PORTRAIT && (S.foulA || S.actors.find((q) => q.card && S.t < q.card.until));   // phone video: a foul or a card is shown close up
    if (PORTRAIT) S.cam.z = fa || (S.goalBuild && Math.abs(goalX(S.goalBuild.team) - S.ball.x) < 30) ? 2 : 1;   // and: punch in when the build-up of an open-play goal reaches the box (passes, finish)
    const b = S.ball, bx = b.mode === 'screen' && b.scr ? b.scr.x : px(b.x), by = b.mode === 'screen' && b.scr ? b.scr.y : py(b.y), k = 1 - Math.pow(0.95, real * 60);
    let tx = bx; if (fa) { tx = px(fa.x); S.cam.y += (py(fa.y) - 6 * G - S.cam.y) * k; } else if (PORTRAIT && S.goalBuild && S.cam.z > 1) { const gx = goalX(S.goalBuild.team); tx = bx + (px(gx) - bx) * 0.45; }   // zoomed attack: the goal stays in view
    S.cam.x += (tx - S.cam.x) * k; S.cam.y += (by - S.cam.y) * k;
  }
}
function update(dt) {
  if (!S) return;
  const real = dt;
  dt *= S.slow || 1;                    // slow motion slows the world, not the live clock
  S.t += dt;
  camStep(real);
  if (S.live) { S.el += real; S.minute = Math.floor(clockMinute(S.el)); }
  // director
  if (S.live && S.el < 0) { /* warm-up before kick-off */ }
  else if (!S.step) {
    if (!S.steps.length) {
      S.phase = S.live ? nextLivePhase() : S.phases.shift();
      if (!S.phase) return;
      S.steps = phaseSteps(S.phase); S.phaseT = 0; S.phaseLen = Math.max(1, S.steps.length * 1.1);
    }
    S.step = S.steps.shift();
    S.step.start?.();
  }
  if (S.step && S.step.update(dt)) S.step = null;
  S.phaseT += dt;
  const ph = S.phase;
  if (ph && !S.live) S.minute = Math.max(S.minute, Math.floor(ph.m0 + (ph.m1 - ph.m0) * Math.min(1, S.phaseT / S.phaseLen)));

  // ball
  const b = S.ball;
  if (b.mode === 'fly') {
    b.t += dt; const p = Math.min(1, b.t / b.dur);
    b.x = b.fx + (b.tx - b.fx) * p; b.y = b.fy + (b.ty - b.fy) * p; b.z = (b.z0 || 0) * (1 - p) + b.arc * 4 * p * (1 - p);
    if (p >= 1) { b.mode = 'loose'; b.z = 0; }
  } else if (b.mode === 'held' && b.holder) {
    b.x = b.holder.x + b.holder.fx * 0.9; b.y = b.holder.y + 0.4; b.z = 0;
  }

  // players
  const pressers = [0, 1].map((ti) => (holderTeam() === ti || S.resetting ? null : nearest(mates(ti).filter((q) => !q.gk && !q.force), b.x, b.y)));
  for (const a of S.actors) {
    if (a.trick) continue;
    let tx, ty, sp = 7;
    const home = homeOf(a);
    if (a.force) {
      if (a.force.follow) { tx = a.force.follow.x - Math.sign(a.x - a.force.follow.x || 1) * 1.6; ty = a.force.follow.y + ((a.slot % 3) - 1) * 1.5; }
      else { tx = a.force.x; ty = a.force.y; }
      sp = a.force.sp || 8;
    } else if (S.ball.holder === a) { tx = a.x; ty = a.y; }
    else if (S.resetting) { tx = home.x; ty = home.y; sp = 9; }
    else if (a.gk) {
      const own = dirOf(a.ti) === 1 ? 0 : 105;
      tx = own + dirOf(a.ti) * (2 + Math.abs(b.x - own) * 0.06); ty = clamp(34 + (b.y - 34) * 0.25, 30, 38);
    } else if (pressers[a.ti] === a) {
      tx = b.x - dirOf(a.ti) * 1.5; ty = b.y; sp = 8;
    } else {
      tx = home.x + (b.x - 52.5) * 0.55 + Math.sin((S.minute + S.t * 0.25 + a.slot) * 0.7) * 1.2;
      ty = home.y + (b.y - 34) * 0.3;
      // the side with the ball pushes up and its forwards and midfielders join the attack near the box; the other side drops a little
      const att = holderTeam() === a.ti, deep = att ? dirOf(a.ti) * (b.x - 52.5) : 0;
      if (att) { tx += dirOf(a.ti) * (a.slot >= 5 ? 7 : 3); if (deep > 20 && a.slot >= 5) { tx += dirOf(a.ti) * 5; ty = 34 + (ty - 34) * 0.7; } }
      else if (holderTeam() >= 0) tx -= dirOf(a.ti) * 2;
    }
    tx = clamp(tx, -3, 108); ty = clamp(ty, 1, 67);
    if (!a.gk) {   // outfield players stay on the pitch: never behind the goal line, never inside the goal mouth
      tx = clamp(tx, 2.5, 102.5);
      if (ty > 28.5 && ty < 39.5 && (tx < 4.5 || tx > 100.5)) tx = tx < 52.5 ? 4.5 : 100.5;
    }
    if (a.anim === 'fall' || (a.anim === 'dive' && a.animT > 0 && !a.force)) { a.animT -= dt; if (a.animT <= 0) a.anim = 'idle'; continue; }
    const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
    const stepLen = Math.min(d, sp * dt);
    if (d > 0.25) {
      a.x += (dx / d) * stepLen; a.y += (dy / d) * stepLen;
      if (Math.abs(dx) > 0.2) a.fx = Math.sign(dx);
      a.walk += stepLen * 1.4;
      if (a.anim === 'idle' || a.anim === 'run') a.anim = 'run';
    } else if (a.anim === 'run') a.anim = 'idle';
    if (a.anim === 'idle') a.fx = Math.sign(b.x - a.x) || a.fx;      // idle players watch the ball
    else if (a.gk && a.anim !== 'cheer' && !(b.mode === 'held' && b.holder === a)) a.fx = Math.sign(b.x - a.x) || a.fx;   // a keeper always looks at the ball, also while he runs or dives
    if (['kick', 'cheer', 'dive'].includes(a.anim)) { a.animT -= dt; if (a.animT <= 0) a.anim = 'idle'; }
  }

  if (!S.kicked && (!S.live || S.el >= 0)) { S.kicked = true; comment('kickoff', null, { tm: tnm(S.h), opp: tnm(S.a) }); }
  if (S.say) { S.say.t -= dt; if (S.say.t <= 0) S.say = null; }
  if (S.toast) { S.toast.t -= dt; if (S.toast.t <= 0) S.toast = null; }
  if (S.big) { S.big.t -= dt; if (S.big.t <= 0) S.big = null; }
  S.netShake = S.netShake.map((v) => Math.max(0, v - dt));
  S.excite = Math.max(0, S.excite - dt);
}

// ---------- drawing ----------
const crowd = [];
{
  const r = makeRng(42);
  const rows = Math.floor((PY0 - 8) / 4);
  for (let y = 0; y < 2; y++) for (let x = 0; x < BW; x += 2 * LT) for (let row = 0; row < rows; row++) crowd.push({ x, y: y ? PY0 + PH + 8 + row * 4 : 2 + row * 4, c: r.int(6), ph: r() * 6 });
}

function drawStands(t) {
  ctx.fillStyle = '#1b1b22'; ctx.fillRect(0, 0, BW, PY0 - 6); ctx.fillRect(0, PY0 + PH + 6, BW, BH);
  const cols = [S.kits[0].shirt, S.kits[1].shirt, S.kits[0].shorts, '#6a6a78', '#d9b08c', '#3a3a48'];
  for (const c of crowd) {
    const jump = S.excite > 0 && Math.sin(t * 14 + c.ph) > 0.3 ? -1 : 0;
    const wob = Math.sin(t * 2 + c.ph) > 0.92 ? -1 : 0;
    ctx.fillStyle = cols[c.c]; ctx.fillRect(c.x, c.y + jump + wob, 2 * LT, 2);
    ctx.fillStyle = '#d9b08c'; ctx.fillRect(c.x, c.y - 1 + jump + wob, LT, 1);
  }
  // advertising boards
  ctx.fillStyle = '#0e2a4a'; ctx.fillRect(0, PY0 - 8, BW, 7); ctx.fillRect(0, PY0 + PH + 1, BW, 7);
  const msg = 'PIXKICKER LEAGUE   CLAIM YOUR PLAYER   PIXKICKER LEAGUE   CLAIM YOUR PLAYER   ';
  const pm = (window.PATRON_MSGS || []).filter(Boolean);   // patron messages on the LED board (preview; the web feeds the real list)
  if (pm.length) {
    const txt = pm.map((m) => `${m.n}: ${m.t}`).join('     -     ') + '     -     ', w = textWidth(txt, 1), off = (t * 14) % w;
    ctx.fillStyle = '#071a30'; ctx.fillRect(0, PY0 - 8, BW, 7);
    for (let k = 0; k < 3; k++) drawText(ctx, txt, Math.round(-off + k * w), PY0 - 7, '#ffd84a', 1);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; for (let x = 0; x < BW; x += 2) ctx.fillRect(x, PY0 - 8, 1, 7);   // LED dot grid
  } else drawText(ctx, msg.repeat(Math.ceil(G)), 8 - ((t * 10) % 120), PY0 - 7, '#9fd0ff', 1);
  drawText(ctx, 'PLAY FREE ON INSTAGRAM   ' .repeat(4 * Math.ceil(G)), -((t * 8) % 100), PY0 + PH + 2, '#f2d22e', 1);
}

function drawPitch() {
  // grass with mowing stripes and a light dither
  ctx.fillStyle = '#2f7a2f'; ctx.fillRect(0, PY0 - 2, BW, PH + 4);
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 ? '#357f33' : '#3d8c39';
    ctx.fillRect(Math.round(PX0 - 8 * G + i * 21.2 * G), PY0 - 2, Math.round(21.2 * G) + 1, PH + 4);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = PY0 - 2; y < PY0 + PH + 2; y += 2) for (let x = Math.round(PX0 - 8 * G) + ((y >> 1) % 2); x < PX0 + PW + 8 * G; x += 6) ctx.fillRect(x, y, 1, 1);
  const L = '#e6efe0';
  ctx.fillStyle = L;
  const hl = (x0, x1, y) => ctx.fillRect(Math.round(px(x0)), Math.round(py(y)), Math.round(px(x1) - px(x0)) + LT, LT);
  const vl = (x, y0, y1) => ctx.fillRect(Math.round(px(x)), Math.round(py(y0)), LT, Math.round(py(y1) - py(y0)) + LT);
  hl(0, 105, 0); hl(0, 105, 68); vl(0, 0, 68); vl(105, 0, 68); vl(52.5, 0, 68);
  for (const [x0, x1] of [[0, 16.5], [88.5, 105]]) { hl(x0, x1, 13.84); hl(x0, x1, 54.16); vl(x0 === 0 ? x1 : x0, 13.84, 54.16); }
  for (const [x0, x1] of [[0, 5.5], [99.5, 105]]) { hl(x0, x1, 24.84); hl(x0, x1, 43.16); vl(x0 === 0 ? x1 : x0, 24.84, 43.16); }
  for (let a = 0; a < 64 * G * G; a++) {
    const ang = (a / (64 * G * G)) * Math.PI * 2;
    ctx.fillRect(Math.round(px(52.5 + Math.cos(ang) * 9.15)), Math.round(py(34 + Math.sin(ang) * 9.15)), LT, LT);
  }
  for (const x of [11, 94, 52.5]) ctx.fillRect(Math.round(px(x)), Math.round(py(34)), LT + 1, LT);
  // goals with nets
  for (const side of [0, 1]) {
    const gd = Math.round(6 * G), gx = side ? px(105) : px(0) - gd;
    const y0 = Math.round(py(30.34)), y1 = Math.round(py(37.66));
    const shake = S.netShake[side] > 0 ? Math.round(Math.sin(S.netShake[side] * 40)) : 0;
    ctx.fillStyle = 'rgba(230,240,230,0.55)';
    for (let y = y0; y <= y1; y += 2) ctx.fillRect(Math.round(gx) + shake * (side ? 1 : -1), y, gd, 1);
    for (let x = 0; x <= gd; x += 2) ctx.fillRect(Math.round(gx) + x + shake * (side ? 1 : -1), y0, 1, y1 - y0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(px(side ? 105 : 0)), y0 - LT, side ? gd + 1 : -gd - 1, LT);
    ctx.fillRect(Math.round(px(side ? 105 : 0)), y1 + 1, side ? gd + 1 : -gd - 1, LT);
    ctx.fillRect(Math.round(px(side ? 105 : 0)), y0 - LT, LT, y1 - y0 + 1 + 2 * LT);
  }
}

// detailed players (24/32 px): the pose renderer from proto/hd.html, poses from the actor state
function poseOf(a, t) {
  const s = Math.sin(a.walk * Math.PI / 2);
  switch (a.anim) {
    case 'run': return { ...poseAt([[0, {}]], 0), h: 6 - 0.35 * Math.abs(s), r: -8, lt: 32 * s, rt: -32 * s, ls: 10 + 35 * Math.max(0, -s), rs: 10 + 35 * Math.max(0, s), la: -35 * s, le: 40, ra: 35 * s, re: 40 };
    case 'kick': return { ...poseAt([[0, {}]], 0), r: 8, lt: -10, ls: 10, rt: 60, rs: -5, la: -50, ra: 50 };
    case 'cheer': return { ...poseAt([[0, {}]], 0), h: 6 + Math.max(0, Math.sin(t * 9)) * 1.2, la: 165, ra: 175, le: 10, re: 10 };
    // nobody lies on the pitch any more (visual only): a tackled player staggers and holds his leg, a keeper jumps on the spot with his hands up
    case 'fall': { const w = Math.sin(t * 7) * 0.6; return { ...poseAt([[0, {}]], 0), h: 5.2 + w * 0.3, r: -16, lt: 22, ls: 34, rt: -6, rs: 8, la: 115 + w * 10, ra: 70, le: 40 }; }
    case 'dive': { const up = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (1.2 - a.animT) / 0.75)))); return { ...poseAt([[0, {}]], 0), h: 6 + up * 4.5, r: -6, lt: -16, rt: 16, ls: 18 + up * 20, rs: 18 + up * 20, la: 170, ra: 175, le: 8, re: 8 }; }
    default: { const b = Math.sin(t * 2.5 + a.slot) * 0.15; return { ...poseAt([[0, {}]], 0), h: 6 - Math.abs(b), la: -12 + b * 20, ra: 12 - b * 20, lt: -4, rt: 4 }; }
  }
}
function lookOf(a, kit) {
  if (!a.look) {
    const hh = hash(a.p.handle);
    a.look = { hairStyle: HAIRS[(hh >>> 7) % HAIRS.length], boot: ['#f2d22e', '#ffffff', '#ff5a4a', '#3fa0ff'][(hh >>> 11) % 4] };
    if (BRAND) { // brand style: big heads; real players show items bought in the shop (demo: picked from the handle)
      a.look.chibi = true;
      if (a.p.style) Object.assign(a.look, a.p.style);
      else if (!a.p.ai && (hh >>> 13) % 5 < 2) { a.look.hat = HATS[(hh >>> 15) % HATS.length]; a.look.hatCol = ['#d63a3a', '#2a55c9', '#f2f2f2', '#3fbf5a', '#e83a9a', '#f2d22e'][(hh >>> 18) % 6]; }
      if (!a.p.style && !a.p.ai && (hh >>> 21) % 3 === 0) { const B = [['#ff6a1a', '#1e1e1e'], ['#2a9df4', '#f2f2f2'], ['#c8ff2a', '#1e1e1e'], ['#e83a9a', '#f2f2f2'], ['#f2d22e', '#c8962a'], ['#f2f2f2', '#d63a3a']][(hh >>> 23) % 6]; a.look.bootBody = B[0]; a.look.boot = B[1]; }
    }
  }
  return { ...a.look, kit, skin: a.skin || SKIN[1], hair: a.hair || HAIR[0], stripes: kit.stripes };
}
// ---------- PixelLab test sprites ----------
const SPR = { strips: {}, cache: new Map() };
const SRC = { // how to find kit pixels in the generated sprite
  p1: (h, sa, l) => (sa > 0.4 && (h < 18 || h > 340) && l > 0.2 ? 'shirt' : sa < 0.18 && l > 0.78 ? 'shorts' : null),
  p2: (h, sa, l) => (sa > 0.45 && h > 38 && h < 70 ? 'shirt' : sa > 0.35 && h > 195 && h < 250 ? 'shorts' : sa < 0.15 && l > 0.8 ? 'socks' : null),
};
if (SPRITE) for (const an of ['run', 'kick', 'bicycle']) { const im = new Image(); im.src = new URL(`./sprites/${SPRITE}_${an}.png`, import.meta.url).href; SPR.strips[an] = im; }
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const sa = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, sa, l];
}
function strip(an, kit) {
  const key = an + kit.shirt + kit.shorts + kit.socks;
  if (SPR.cache.has(key)) return SPR.cache.get(key);
  const im = SPR.strips[an]; if (!im || !im.complete || !im.naturalWidth) return null;
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, cls = [], ref = { shirt: [], shorts: [], socks: [] };
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) { cls.push(null); continue; }
    const [h, sa, l] = hsl(p[i], p[i + 1], p[i + 2]), k = SRC[SPRITE](h, sa, l); cls.push(k ? [k, l] : null); if (k) ref[k].push(l);
  }
  // drop tiny patches (eye whites, highlights): a kit area has at least 4 connected pixels of its class
  const W2 = c.width, seen = new Uint8Array(cls.length);
  for (let j = 0; j < cls.length; j++) if (cls[j] && !seen[j]) {
    const k = cls[j][0], st = [j], comp = []; seen[j] = 1;
    while (st.length) {
      const q = st.pop(); comp.push(q); const qx = q % W2;
      for (const n of [q - 1, q + 1, q - W2, q + W2]) if (n >= 0 && n < cls.length && !seen[n] && cls[n] && cls[n][0] === k && Math.abs((n % W2) - qx) <= 1 && (n % W2 >= 0)) { seen[n] = 1; st.push(n); }
    }
    if (comp.length < 4 || comp.some((q) => (q % W2) % 64 === 63 || (q % W2) % 64 === 0)) for (const q of comp) cls[q] = null;
  }
  for (const k in ref) ref[k] = [];
  cls.forEach((q) => q && ref[q[0]].push(q[1]));
  const med = (v) => (v.sort((q, w) => q - w)[v.length >> 1] || 0.5);
  const R = { shirt: med(ref.shirt), shorts: med(ref.shorts), socks: med(ref.socks) };
  cls.forEach((q, j) => {
    if (!q) return;
    const [k, l] = q, t = rgb(kit[k]), f = l / R[k], i = j * 4;
    for (let ch = 0; ch < 3; ch++) p[i + ch] = Math.round(f > 1 ? t[ch] + (255 - t[ch]) * Math.min(1, (f - 1) * 1.5) : t[ch] * f);
  });
  x.putImageData(d, 0, 0); SPR.cache.set(key, c); return c;
}
function drawSpriteActor(a, kit, x, y) {
  let an = 'run', fr = 0;
  if (a.trick) { an = a.trick.id === 'chip' ? 'kick' : 'bicycle'; const n = an === 'bicycle' ? 13 : 9; fr = Math.min(n - 1, Math.floor((a.trick.t / a.trick.T.end) * n)); }
  else if (a.anim === 'run') fr = 1 + (Math.floor(a.walk * 2) % 8);
  else if (a.anim === 'kick') { an = 'kick'; fr = clamp(Math.floor((1 - a.animT / 0.3) * 6) + 2, 1, 8); }
  else if (a.anim === 'fall' || a.anim === 'dive') { fr = 0; if (a.anim === 'dive') y -= 5 * Math.sin(Math.PI * Math.min(1, Math.max(0, (1.2 - a.animT) / 0.75))); }   // upright in the same view as the other players (the standing sprite), a short hop for the dive
  const s = strip(an, kit); if (!s) return false;
  const flip = a.trick ? a.trick.flip : a.fx < 0;
  ctx.save(); ctx.translate(x, 0); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(s, fr * 64, 0, 64, 64, -32, y - 58, 64, 64);
  ctx.restore(); return true;
}
// ---------- code-drawn CUTE 20 style ----------
const CUTE_CACHE = new Map();
function cuteLook(a, kit) {
  if (!a.cute) {
    const hh = hash(a.p.handle);
    a.cute = { hairStyle: ['short', 'curly', 'long', 'buzz', 'mohawk', 'short', 'bald'][(hh >>> 7) % 7] };
    if (a.p.style) Object.assign(a.cute, a.p.style); // live game: what the player bought in the shop
    else if (!a.p.ai && (hh >>> 13) % 5 < 2) { a.cute.hat = CUTE_HATS[(hh >>> 15) % 5]; a.cute.hatCol = ['#d63a3a', '#2a55c9', '#f2f2f2', '#3fbf5a', '#e83a9a', '#f2d22e'][(hh >>> 18) % 6]; }
    if (!a.p.style && !a.p.ai && (hh >>> 21) % 3 === 0) { const B = [['#ff6a1a', '#1e1e1e'], ['#2a9df4', '#f2f2f2'], ['#c8ff2a', '#1e1e1e'], ['#e83a9a', '#f2f2f2'], ['#f2d22e', '#c8962a'], ['#f2f2f2', '#d63a3a']][(hh >>> 23) % 6]; a.cute.bootBody = B[0]; a.cute.boot = B[1]; }
  }
  const pb = a.perk && a.perk.boots ? { boot: a.perk.boots[0], bootBody: a.perk.boots[1] } : null;
  return { ...a.cute, ...pb, kit, skin: a.skin || SKIN[1], hair: a.hair || HAIR[0], number: true };
}
function cuteCanvas(a, kit, pose) {
  const key = a.p.handle + pose + kit.shirt + kit.shorts + (a.perk && a.perk.boots ? a.perk.boots[0] : '');
  let c = CUTE_CACHE.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = 48; c.height = 48;
    const x = c.getContext('2d');
    for (const p of buildSprite(VARIANTS.G, cuteLook(a, kit), pose)) { x.fillStyle = p.c; x.fillRect(24 + p.x, 40 + p.y, 1, 1); }
    CUTE_CACHE.set(key, c);
  }
  return c;
}
function drawCute(a, kit, x, y) {
  let posed = null, ox = 0, flip = a.fx < 0, pose = 'idle', hop = 0;
  if (a.trick) { const tr = a.trick, p = poseAt(tr.keys, tr.t); posed = p; ox = Math.round((p.x - tr.x0) * G); flip = tr.flip; }
  else if (a.anim === 'fall' || a.anim === 'dive') { const up = a.anim === 'dive' ? Math.sin(Math.PI * Math.min(1, Math.max(0, (1.2 - a.animT) / 0.75))) : 0; pose = up > 0.35 ? 'cheer' : 'idle'; hop = Math.round(up * 6); }   // same front-facing body as everyone else: a hop with the arms up, no side-view pose
  else if (a.anim === 'run') pose = ['idle', 'run1', 'idle', 'run3'][Math.floor(a.walk) % 4];
  else if (a.anim === 'kick') pose = 'kick';
  else if (a.anim === 'cheer') pose = 'cheer';
  if (posed) {
    for (const t of (a.trick && a.trick.T.view === 'front' ? buildFrontPosed : buildPosed)(VARIANTS.G, cuteLook(a, kit), posed)) { ctx.fillStyle = t.c; ctx.fillRect(x + (flip ? -(t.x + ox) : t.x + ox), y + t.y, 1, 1); }
    return;
  }
  const c = cuteCanvas(a, kit, pose);
  ctx.save(); ctx.translate(x, y - hop); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(c, -24, -40); ctx.restore();
}
function drawPlayer(a) {
  const x = Math.round(px(a.x)), y = Math.round(py(a.y));
  if (a.perk === undefined) a.perk = a.p.perks?.trail ? { trail: a.p.perks.trail } : null;   // a patron's boot trail
  if (a.perk && a.perk.trail && a.anim === 'run' && !a.trick && S.t - (a.perk.lastT || 0) >= 0.025) {   // a boot trail while sprinting (cosmetic only)
    a.perk.lastT = S.t; const k = a.perk.trail, n = (a.perk.n = (a.perk.n || 0) + 1), bx = x - a.fx * 2, R = Math.random;
    const SP = (o) => (S.sparks = S.sparks || []).push({ t: S.t, k, n, ...o });
    if (k === 'spark' || k === 'gold') SP({ x: bx + (R() - 0.5) * 3, y: y - R() * 3, life: 0.6, c: ['#ffd84a', '#f29a2a', '#fff3b8'][n % 3] });
    else if (k === 'neon') SP({ x: bx + (R() - 0.5) * 3, y: y - R() * 3, life: 0.6, c: ['#5fe0ff', '#7a8cff', '#e6ffff'][n % 3] });
    else if (k === 'streak') SP({ x: bx, y: y - 2 - Math.floor(R() * 9), life: 0.35, w: 5 + Math.floor(R() * 6), d: -a.fx, c: n % 2 ? '#ffffff' : '#ffd84a' });
    else if (k === 'fire') for (const o of [-2, 2]) SP({ x: bx + o * 0.5, y: y - 1 + (R() - 0.5) * 2, life: 0.75, v: 5 + R() * 4 });
    else if (k === 'rainbow') SP({ x: bx, y: y - 1, life: 1.0, d: -a.fx });
    else if (k === 'stars' && n % 2) SP({ x: bx + (R() - 0.5) * 6, y: y - 2 - R() * 6, life: 0.9, c: n % 4 === 1 ? '#fff3b8' : '#ffd84a' });
  }
  const kit = a.gk ? S.keeperKits[a.ti] : S.kits[a.ti];
  if (CUTE) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x - 5, y, 11, 1); ctx.fillRect(x - 3, y + 1, 7, 1);
    drawCute(a, kit, x, y); return;
  }
  if (SPRITE) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x - Math.round(3 * G), y, Math.round(7 * G), LT);
    if (drawSpriteActor(a, kit, x, y)) return;
  }
  if (G > 1) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x - Math.round(3 * G), y, Math.round(7 * G), LT); ctx.fillRect(x - Math.round(2 * G), y + LT, Math.round(5 * G), 1);
    if (a.trick) {
      const tr = a.trick, p = poseAt(tr.keys, tr.t);
      drawPoseHD(ctx, p, lookOf(a, kit), y, x + (tr.flip ? -1 : 1) * (p.x - tr.x0) * G, tr.flip, G);
    } else drawPoseHD(ctx, poseOf(a, S.t), lookOf(a, kit), y, x, a.fx < 0, G);
    return;
  }
  if (a.trick) {
    const tr = a.trick, p = poseAt(tr.keys, tr.t);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x - 3, y, 7, 1);
    drawPose(ctx, { ...p, x: p.x - tr.x0 }, { kit, skin: a.skin, hair: a.hair }, y, x, tr.flip);
    return;
  }
  const P = (dx, dy, c, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x + dx * a.fx - (a.fx < 0 ? w - 1 : 0), y + dy, w, h); };
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x - 2, y + 1, 5, 1);
  if (false && (a.anim === 'fall' || a.anim === 'dive')) { // lying / diving body (horizontal), no longer used
    const lift = a.anim === 'dive' && a.animT > 0.9 ? -3 : 0;
    P(-5, -3 + lift, a.hair, 1, 2); P(-4, -3 + lift, a.skin, 2, 2); P(-2, -4 + lift, kit.shirt, 4, 3);
    P(2, -4 + lift, kit.shorts, 2, 3); P(4, -3 + lift, kit.socks, 3, 1); P(4, -2 + lift, kit.socks, 3, 1);
    if (a.anim === 'dive') P(-7, -4 + lift, a.skin, 2, 1);
    return;
  }
  const f = a.anim === 'run' ? Math.floor(a.walk) % 4 : 0;
  const bob = a.anim === 'run' && f % 2 ? -1 : 0;
  const yy = (d) => d + bob;
  // legs (4-frame run)
  const legs = [[[-2, 0], [1, 0]], [[-3, 0], [2, -1]], [[-2, 0], [1, 0]], [[-1, -1], [0, 0]]][f];
  for (const [lx, ly] of legs) { P(lx, -3 + ly, kit.socks, 1, 2); P(lx, -1 + ly, '#1a1a1a'); }
  if (a.anim === 'kick') P(2, -2, kit.socks, 2, 1);
  // shorts, shirt, arms, head
  P(-2, yy(-5), kit.shorts, 4, 2);
  P(-2, yy(-9), kit.shirt, 4, 4);
  if (a.anim === 'cheer') { P(-3, yy(-12), a.skin, 1, 3); P(2, yy(-12), a.skin, 1, 3); }
  else { P(-3, yy(-8), kit.shirt, 1, 1); P(2, yy(-8), kit.shirt, 1, 1); P(-3, yy(-7), a.skin); P(2, yy(-7), a.skin); }
  P(-1, yy(-12), a.skin, 3, 3); P(-1, yy(-13), a.hair, 3, 1); P(-2, yy(-12), a.hair, 1, 1);
  P(1, yy(-11), '#2a1a12');
}

function ballHD(x, y) {
  const r = 1.5 * G;
  for (let dy = -Math.ceil(r) - 1; dy <= Math.ceil(r) + 1; dy++) for (let dx = -Math.ceil(r) - 1; dx <= Math.ceil(r) + 1; dx++) {
    const d = Math.hypot(dx + 0.5, dy + 0.5);
    if (d > r + 1) continue;
    ctx.fillStyle = d > r ? '#14100c' : (dx + dy + Math.floor(S.ball.x * 4)) % 4 === 0 ? '#2a2a2a' : dx + dy < -1 ? '#ffffff' : '#dcdcdc';
    ctx.fillRect(x + dx, y + dy, 1, 1);
  }
}
// the ball never jumps: when its position changes by a lot in one step (a loose ball handed to a player far away, a restart), it glides there instead (visual only, the match state is untouched)
function drawBall() {
  const b = S.ball, g = S._gb;
  if (g && b.mode !== 'fly' && b.mode !== 'screen') { const d = Math.hypot(b.x - g.x, b.y - g.y); if (d > 6) S.gl = { ox: g.x - b.x, oy: g.y - b.y, t0: S.t, dur: Math.min(0.6, Math.max(0.18, d / 90)) }; }
  S._gb = { x: b.x, y: b.y };
  const q = S.gl, p = q ? (S.t - q.t0) / q.dur : 1;
  if (!q || p >= 1) { S.gl = null; return drawBallRaw(); }
  const x0 = b.x, y0 = b.y, e = (1 - p) * (1 - p); b.x = x0 + q.ox * e; b.y = y0 + q.oy * e;
  try { return drawBallRaw(); } finally { b.x = x0; b.y = y0; }
}
function drawBallRaw() {
  const b = S.ball;
  if (G > 1) {
    if (b.mode === 'screen' && b.scr) return ballHD(Math.round(b.scr.x), Math.round(b.scr.y));
    const x = Math.round(px(b.x)), y = Math.round(py(b.y));
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x - Math.round(1.5 * G), y + 1, Math.round(3 * G), LT);
    return ballHD(x, y - Math.round(1.5 * G) - Math.round(b.z * ZP));
  }
  if (b.mode === 'screen' && b.scr) {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(b.scr.x) - 1, Math.round(b.scr.y) - 1, 2, 2);
    ctx.fillStyle = '#222'; ctx.fillRect(Math.round(b.scr.x), Math.round(b.scr.y) - 1, 1, 1);
    return;
  }
  const x = Math.round(px(b.x)), y = Math.round(py(b.y));
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x - 1, y + 1, 3, 1);
  const z = Math.round(b.z * ZP);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 2 - z, 3, 2); ctx.fillRect(x, y - 3 - z, 1, 1);
  ctx.fillStyle = '#222'; ctx.fillRect(x + ((Math.floor(b.x * 3) % 2) ? 0 : -1), y - 2 - z, 1, 1);
}

function label(a, color = '#fff') {
  const s = a.label.slice(0, 14);
  const x = Math.round(px(a.x) - textWidth(s) / 2), y = Math.round(py(a.y) - (a.trick ? 34 : 21) * G);
  drawText(ctx, s, x, y, color, 1, '#10141a');
}

const NOHUD = /[?#&]nohud=1/.test(location.search + location.hash); // promo backdrop: no score bar, banners or labels
function drawHud() {
  if (NOHUD) return;
  // scoreboard
  ctx.fillStyle = '#10141a'; ctx.fillRect(4, 4, 104, 13);
  ctx.fillStyle = S.kits[0].shirt; ctx.fillRect(6, 6, 3, 9);
  ctx.fillStyle = S.kits[1].shirt; ctx.fillRect(65, 6, 3, 9);
  drawText(ctx, `${tag(S.h)} ${S.score[0]}-${S.score[1]}`, 11, 8, '#fff');
  drawText(ctx, tag(S.a), 70, 8, '#fff');
  const clock = S.live && S.el < 0 ? '--' : S.live && isHalfTime(S.el) ? 'HT' : `${String(Math.min(90, S.minute)).padStart(2, '0')}'`;
  drawText(ctx, clock, 88, 8, '#f2d22e');
  if (S.live && !S.done && S.el >= 0) {
    ctx.fillStyle = '#10141a'; ctx.fillRect(110, 4, 24, 13);
    ctx.fillStyle = Math.floor(S.t * 2) % 2 ? '#ff5a4a' : '#7a2a22'; ctx.fillRect(113, 9, 3, 3);
    drawText(ctx, 'LIVE', 118, 8, '#ff5a4a');
  }
  if (S.live && S.el < 0) {
    const left = Math.ceil(-S.el), mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
    const t1 = `KICK-OFF ${new URLSearchParams(QS).get('ko') || hhmm(S.live)} UTC`, t2 = `IN ${mm}:${ss}`;
    ctx.fillStyle = 'rgba(16,20,26,0.6)'; ctx.fillRect(0, 33, W, 34);
    drawText(ctx, t1, (W - textWidth(t1, 2)) / 2, 37, '#fff', 2, '#10141a');
    drawText(ctx, t2, (W - textWidth(t2, 2)) / 2, 52, '#f2d22e', 2, '#3a2a00');
  }
  if (!new URLSearchParams(QS).has('embed') && (CUTE || SPRITE || G > 1 || new URLSearchParams(QS).has('size'))) { const s = CUTE ? 'STYLE F - CUTE 20' : SPRITE ? `PIXELLAB TEST ${SPRITE.toUpperCase()}` : `${SIZE} PX PLAYERS${BRAND ? ' - BRAND STYLE' : ''}`; ctx.fillStyle = 'rgba(16,20,26,0.8)'; ctx.fillRect(4, H - 18, textWidth(s) + 8, 12); drawText(ctx, s, 8, H - 15, '#f2d22e'); }
  if (S.highlights) drawText(ctx, 'HIGHLIGHTS', W - 46, 8, '#9fd0ff', 1, '#10141a');
  if (S.say && !S.done && !new URLSearchParams(location.search).has('nosay')) {   // commentary strip (nosay=1: a video with its own narration shows no match commentary): wrapped to the screen width
    const words = S.say.text.split(' '), lines = []; let cur = '';
    for (const w of words) { const n = cur ? `${cur} ${w}` : w; if (textWidth(n) > W - 16 && cur) { lines.push(cur); cur = w; } else cur = n; }
    lines.push(cur);
    const h = lines.length * 9 + 4; ctx.fillStyle = 'rgba(16,20,26,0.85)'; ctx.fillRect(4, H - 32 - h + 9, W - 8, h);
    lines.forEach((l, i) => drawText(ctx, l, 8, H - 32 - h + 9 + 3 + i * 9, '#f4f1e4'));
  }
  if (S.toast) {
    const w = textWidth(S.toast.text) + 8;
    ctx.fillStyle = 'rgba(16,20,26,0.85)'; ctx.fillRect((W - w) / 2, H - 46, w, 11);
    drawText(ctx, S.toast.text, (W - w) / 2 + 4, H - 43, S.toast.color);
  }
  if (S.big) {
    const [t1, ...rest] = S.big.lines;
    const r = rest.filter(Boolean);
    ctx.fillStyle = 'rgba(16,20,26,0.45)'; ctx.fillRect(0, 33, W, 27 + r.length * 8);
    const bs = textWidth(t1, 3) > W - 6 ? 2 : 3;   // portrait: smaller headline so it fits
    drawText(ctx, t1, (W - textWidth(t1, bs)) / 2, 36, '#f2d22e', bs, '#3a2a00');
    r.forEach((s, i) => drawText(ctx, s, (W - textWidth(s)) / 2, 54 + i * 8, '#fff', 1, '#10141a'));
  }
}

function draw(t) {
  ctx = bctx; ctx.imageSmoothingEnabled = false;
  drawStands(t);
  drawPitch();
  const list = [...S.actors].sort((p, q) => p.y - q.y);
  for (const a of list) drawPlayer(a);
  for (const a of list) if (a.card && S.t < a.card.until) {   // the referee shows a card: a big yellow or red rectangle over the player
    const cx = Math.round(px(a.x)), cy = Math.round(py(a.y) - 30 * G), up = Math.min(1, (a.card.until - S.t) * 3);
    ctx.fillStyle = '#000'; ctx.fillRect(cx - 4, cy - 1, 9, 12); ctx.fillStyle = a.card.c; ctx.fillRect(cx - 3, cy, 7, 10); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(cx - 3, cy, 2, 10);
  }
  drawBall();
  const h = S.ball.holder;
  if (S.sparks && S.sparks.length) {
    S.sparks = S.sparks.filter((q) => S.t - q.t < q.life);
    const FIRE = ['#fff3b8', '#ffd84a', '#ff9a2a', '#e0402a', '#7a2a22'], RB = ['#e83a3a', '#ff9a2a', '#ffd84a', '#3fbf5a', '#2a9df4', '#9a5cf0'];
    for (const q of S.sparks) {
      const age = (S.t - q.t) / q.life; ctx.globalAlpha = 1 - age * age;
      if (q.k === 'streak') { ctx.fillStyle = q.c; ctx.fillRect(q.d > 0 ? q.x : q.x - q.w * (1 - age), q.y, Math.max(1, q.w * (1 - age)), 1); }
      else if (q.k === 'fire') { ctx.fillStyle = FIRE[Math.min(4, Math.floor(age * 5))]; const z = age < 0.5 ? 2 : 1; ctx.fillRect(Math.round(q.x), Math.round(q.y - age * q.v), z, z); }
      else if (q.k === 'rainbow') { for (let r = 0; r < 6; r++) { ctx.fillStyle = RB[r]; ctx.fillRect(Math.round(q.x), Math.round(q.y - 6 + r), 2, 1); } }
      else if (q.k === 'stars') { const yy = Math.round(q.y - age * 8), xx = Math.round(q.x); ctx.fillStyle = Math.floor(age * 6) % 2 ? q.c : '#ffffff'; ctx.fillRect(xx, yy - 1, 1, 3); ctx.fillRect(xx - 1, yy, 3, 1); }
      else { ctx.fillStyle = q.c; ctx.fillRect(q.x, q.y - age * q.life * 6, 2, 2); }
    }
    ctx.globalAlpha = 1;
  }
  const star = S.actors.find((q) => q.trick);
  const mine = ME_H && !NOHUD && S.actors.find((q) => q.p.handle === ME_H);
  if (mine) {   // a gold ring at the feet, a bobbing arrow and YOU above the head, always visible
    const X = Math.round(px(mine.x)), Y = Math.round(py(mine.y)), bob = Math.round(Math.sin(S.t * 6) * 1.5 * G);
    ctx.fillStyle = Math.floor(S.t * 3) % 2 ? '#f2d22e' : '#ffe98a';
    for (let i = 0; i < 28; i++) { const an = i / 28 * Math.PI * 2; ctx.fillRect(Math.round(X + Math.cos(an) * 8 * G), Math.round(Y + Math.sin(an) * 3.2 * G), Math.max(1, G), Math.max(1, G)); }
    const ay = Y - 31 * G + bob; for (let r = 0; r < 4; r++) ctx.fillRect(X - (3 - r) * G, ay + r * G, (3 - r) * 2 * G + G, G);
    const t = 'YOU', tx = Math.round(X - textWidth(t) / 2), ty = Y - 25 * G;
    drawText(ctx, t, tx, ty, '#f2d22e', 1, '#10141a');
  }
  if (NOHUD) {} else if (star) label(star, '#f2d22e'); else if (h && !S.big) label(h, h.p.ai ? '#bbbbbb' : '#ffffff');
  // camera: whole pitch, or a 2x close-up that follows the trick
  const z = S.cam.z, vw = W / z, vh = H / z;
  // the camera moves in update() (same fixed steps as the players), here it only crops: no rounding to whole pixels,
  // so players and camera no longer round at different moments (that made everything hop by 1 px while the camera moved)
  const cx = clamp(S.cam.x - vw / 2, 0, BW - vw), cy = clamp(S.cam.y - vh / 2, 0, BH - vh);
  window.__view = { cx, cy, z, W, H };
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(buf, cx, cy, vw, vh, 0, 0, W, H);
  ctx = sctx;
  drawHud();
  if (star) {
    ctx.fillStyle = 'rgba(16,20,26,0.8)'; ctx.fillRect(W - 66, H - 18, 62, 12);
    ctx.fillStyle = Math.floor(t * 3) % 2 ? '#ff5a4a' : '#7a2a22'; ctx.fillRect(W - 62, H - 14, 3, 3);
    drawText(ctx, star.trick && star.trick.T.perk ? 'PATRON' : 'SLOW MOTION', W - 56, H - 15, star.trick && star.trick.T.perk ? '#ffd84a' : '#fff');
  }
  ctx = bctx;
}

// ---------- UI ----------
let speed = 1, hide = true, last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (S && S.live) {   // live: follow the real clock (also catches up after the tab was in the background)
    const target = (Date.now() - S.live) / 1000; let n = 0;
    while (S.el < target && n++ < 3000) update(1 / 60);
  } else {
    acc += dt * speed;
    while (acc > 1 / 60) { update(1 / 60); acc -= 1 / 60; }
  }
  if (S) draw(now / 1000);
  requestAnimationFrame(frame);
}

const logEl = document.getElementById('log');
function logReset() { S.log = []; logEl.innerHTML = ''; }
function addLog(s) { S.log.push(s); const li = document.createElement('li'); li.textContent = s; logEl.prepend(li); }

function renderList() {
  const el = document.getElementById('matches');
  el.innerHTML = '';
  matches.forEach((mm, i) => {
    const done = S && S.idx === i && S.done;
    const sc = hide && !done ? '? - ?' : `${(mm.m || mm.fm).score[0]} - ${(mm.m || mm.fm).score[1]}`;
    const real = (c) => `${team(c).squad.length}`;
    const b = document.createElement('button');
    b.className = S && S.idx === i ? 'on' : '';
    b.innerHTML = `<span class="kit" style="background:${NATIONS[mm.h].kit.shirt}"></span>${NATIONS[mm.h].name} <small>(${real(mm.h)})</small>
      <b>${sc}</b> <small>(${real(mm.a)})</small> ${NATIONS[mm.a].name}<span class="kit" style="background:${NATIONS[mm.a].kit.shirt}"></span>`;
    b.onclick = () => { startMatch(i, document.getElementById('hl').checked); renderList(); };
    el.appendChild(b);
  });
}

document.getElementById('speed').onchange = (e) => { speed = +e.target.value; };
document.getElementById('spoil').onchange = (e) => { hide = !e.target.checked; renderList(); };
document.getElementById('hl').onchange = (e) => { if (S) { startMatch(S.idx, e.target.checked); renderList(); } };

const q = new URLSearchParams(QS);
if (q.get('embed')) { document.body.classList.add('embed'); addEventListener('hashchange', () => location.reload()); }
// ?live=<kick-off ms> or ?liveAt=<seconds since kick-off> joins the match where it is right now
const liveStart = q.get('live') ? +q.get('live') : q.get('liveAt') ? Date.now() - +q.get('liveAt') * 1000 : null;
startMatch(+(q.get('m') || 0), q.get('hl') === '1', liveStart);
if (liveStart) { S.el = Math.min(0, (Date.now() - liveStart) / 1000); const target = (Date.now() - liveStart) / 1000; catchingUp = true; sfx.mute(true); while (S.el < target) update(1 / 30); catchingUp = false; sfx.mute(false); }
if (q.get('hl') === '1') document.getElementById('hl').checked = true;
if (q.get('speed')) speed = +q.get('speed');
renderList();
if (!q.get("rec")) requestAnimationFrame(frame); // rec=1: frames are stepped by the recorder

// test hook for screenshots: advance the simulation without waiting
window.__advance = (sec) => { for (let i = 0; i < sec * 60; i++) update(1 / 60); draw(performance.now() / 1000); };
window.__state = () => S;
window.__tick = (dt) => update(dt);
window.__redraw = () => draw(S.t);
