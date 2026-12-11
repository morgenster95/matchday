// Stadium sound made in the browser (Web Audio, no files): crowd bed, kicks, net, whistles, crowd reactions.
// Switched by the SOUND button on the TV (same switch as the spoken commentary). Everything here is called from game.js at the moment the thing happens on the pitch.
let sink = null;   // recording (day cut-downs): effects are logged with their time instead of played; promo/dayaudio.py makes the sound
export const setSink = (f) => { sink = f; };
let quiet = false;
export const mute = (v) => { quiet = !!v; };   // silent while a match is fast-forwarded to 'now'
let ctx = null, master, ambG, noise, on = false, timer = 0;
function mk() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
  const len = ctx.sampleRate * 7, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;   // pink noise (soft, no hum)
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.05; d[i] = (b0 + b1 + b2 + w * 0.18) * 0.22; }
  noise = b;
  // browsers (esp. phones, background tabs, long sessions) can suspend the audio context on their own: bring it back whenever sound is switched on
  ctx.onstatechange = () => { if (on && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  setInterval(() => { if (on && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }, 2000);
  for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, () => { if (on && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }, true);
}
const src = (loop = false) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = loop; if (loop) s.loopStart = Math.random() * 2; return s; };
const BASE = 0.035;
let layers = [];
function startAmb() {
  if (ambG) return;
  ambG = ctx.createGain(); ambG.gain.value = BASE; ambG.connect(master);
  // three soft layers at different pitches, each with its own slow random drift, so it never sounds like one steady tone
  for (const [fq, q, lv] of [[330, 0.4, 1], [900, 0.35, 0.7], [2600, 0.5, 0.25]]) {
    const s = src(true), f = ctx.createBiquadFilter(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q; lp.type = 'lowpass'; lp.frequency.value = Math.min(4000, fq * 3);
    g.gain.value = lv; s.playbackRate.value = 0.9 + Math.random() * 0.2; s.connect(f); f.connect(lp); lp.connect(g); g.connect(ambG); s.start(0, Math.random() * 6);
    layers.push({ g, f, lv, fq });
  }
  drift(); timer = setInterval(murmur, 5200); driftT = setInterval(drift, 1700);
}
let driftT = 0;
function drift() { if (!on) return; const t = ctx.currentTime; for (const L of layers) { L.g.gain.setTargetAtTime(L.lv * (0.55 + Math.random() * 0.9), t, 0.9); L.f.frequency.setTargetAtTime(L.fq * (0.8 + Math.random() * 0.45), t, 1.2); } }
function stopAmb() { clearInterval(timer); clearInterval(driftT); timer = 0; driftT = 0; }
// crowd level: ramp up, hold, ramp down (and open the filter a bit for a roar)
function swell(peak, up, hold, down) {
  if (!on || quiet || !ambG) return; const t = ctx.currentTime, g = ambG.gain;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(peak, t + up); g.setValueAtTime(peak, t + up + hold); g.linearRampToValueAtTime(BASE, t + up + hold + down);
}
function murmur() { if (on && Math.random() < 0.5) swell(BASE * (1.5 + Math.random() * 0.8), 1.4, 0.8, 2.2); if (on && Math.random() < 0.12) clap(); }
function burst(dur, fq, q, gain, type = 'bandpass', at = 0) {
  if (quiet) return;
  const t = ctx.currentTime + at, s = src(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = type; f.frequency.value = fq; f.Q.value = q; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 2, dur + 0.05);
}
function thump(fa, fb, dur, gain, at = 0) {
  if (quiet) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(fa, t); o.frequency.exponentialRampToValueAtTime(fb, t + dur); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function clap() { for (let i = 0; i < 7; i++) burst(0.05, 1800 + Math.random() * 900, 0.7, 0.025, 'bandpass', i * 0.11 + Math.random() * 0.05); }
export function enable(v) {
  on = !!v;
  if (on) { if (!ctx) mk(); ctx.resume(); startAmb(); } else { stopAmb(); ctx && ctx.suspend(); }
}
// power 0..1: a soft pass is quiet and dull, a shot is loud and sharp
export function kick(power) {
  if (sink) return sink('kick', power);
  if (!on || quiet) return; const p = Math.max(0.1, Math.min(1, power)), at = 0.05;
  thump(170 + 90 * p, 55, 0.09 + 0.07 * p, 0.2 + 0.7 * p, at);
  burst(0.035 + 0.04 * p, 1500 + 1500 * p, 0.8, 0.06 + 0.55 * p, 'bandpass', at);
  if (p > 0.7) thump(90, 40, 0.22, 0.35, at);
}
export function net() {
  if (sink) return sink('net'); if (!on) return; burst(0.4, 700, 0.5, 0.35, 'lowpass', 0.12); thump(70, 35, 0.3, 0.3, 0.1); }
export function goal() {
  if (sink) return sink('goal'); if (!on) return; net(); swell(0.2, 0.4, 2.2, 3.4); setTimeout(() => on && clap(), 1800); }
export function save() {
  if (sink) return sink('save'); if (!on) return; thump(110, 60, 0.1, 0.3); swell(0.085, 0.3, 0.7, 1.6); }
export function miss() {
  if (sink) return sink('miss'); if (!on) return; swell(0.07, 0.3, 0.5, 1.8); }
export function whistle(n = 1) {
  if (sink) return sink('whistle', n);
  if (!on) return;
  for (let i = 0; i < n; i++) {
    const t = ctx.currentTime + i * (n > 1 ? 0.55 : 0), o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 2900; lfo.frequency.value = 34; lg.gain.value = 140; lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.03); g.gain.setValueAtTime(0.18, t + (n > 1 ? 0.3 : 0.5)); g.gain.exponentialRampToValueAtTime(0.0001, t + (n > 1 ? 0.42 : 0.6));
    o.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + 0.7); lfo.stop(t + 0.7);
  }
}
