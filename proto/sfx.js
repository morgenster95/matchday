// Stadium sound made in the browser (Web Audio, no files): crowd bed, kicks, net, whistles, crowd reactions.
// Switched by the SOUND button on the TV (same switch as the spoken commentary). Everything here is called from game.js at the moment the thing happens on the pitch.
let ctx = null, master, ambG, ambF, noise, on = false, timer = 0;
function mk() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
  const len = ctx.sampleRate * 3, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  let l = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; l = (l * 0.97 + w * 0.03); d[i] = w * 0.5 + l * 6; }   // white + brown mix = crowd-like rumble
  noise = b;
}
const src = (loop = false) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = loop; if (loop) s.loopStart = Math.random() * 2; return s; };
function startAmb() {
  if (ambG) return;
  const s = src(true), f = ctx.createBiquadFilter(), g = ctx.createGain(), hp = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 0.45; hp.type = 'highpass'; hp.frequency.value = 120;
  g.gain.value = 0.11; s.connect(f); f.connect(hp); hp.connect(g); g.connect(master); s.start(); ambG = g; ambF = f;
  timer = setInterval(murmur, 4500);
}
function stopAmb() { clearInterval(timer); timer = 0; }
// crowd level: ramp up, hold, ramp down (and open the filter a bit for a roar)
function swell(peak, up, hold, down, fq = 650) {
  if (!on || !ambG) return; const t = ctx.currentTime, g = ambG.gain, f = ambF.frequency;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(peak, t + up); g.setValueAtTime(peak, t + up + hold); g.linearRampToValueAtTime(0.11, t + up + hold + down);
  f.cancelScheduledValues(t); f.setValueAtTime(f.value, t); f.linearRampToValueAtTime(fq, t + up); f.setValueAtTime(fq, t + up + hold); f.linearRampToValueAtTime(650, t + up + hold + down);
}
function murmur() { if (on && Math.random() < 0.6) swell(0.16 + Math.random() * 0.06, 0.8, 0.6, 1.6, 750); if (on && Math.random() < 0.25) clap(); }
function burst(dur, fq, q, gain, type = 'bandpass', at = 0) {
  const t = ctx.currentTime + at, s = src(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = type; f.frequency.value = fq; f.Q.value = q; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 2, dur + 0.05);
}
function thump(fa, fb, dur, gain, at = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(fa, t); o.frequency.exponentialRampToValueAtTime(fb, t + dur); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function clap() { for (let i = 0; i < 7; i++) burst(0.05, 1800 + Math.random() * 900, 0.7, 0.05, 'bandpass', i * 0.11 + Math.random() * 0.05); }
export function enable(v) {
  on = !!v;
  if (on) { if (!ctx) mk(); ctx.resume(); startAmb(); } else { stopAmb(); ctx && ctx.suspend(); }
}
// power 0..1: a soft pass is quiet and dull, a shot is loud and sharp
export function kick(power) {
  if (!on) return; const p = Math.max(0.1, Math.min(1, power)), at = 0.05;
  thump(170 + 90 * p, 55, 0.09 + 0.07 * p, 0.2 + 0.7 * p, at);
  burst(0.035 + 0.04 * p, 1500 + 1500 * p, 0.8, 0.06 + 0.55 * p, 'bandpass', at);
  if (p > 0.7) thump(90, 40, 0.22, 0.35, at);
}
export function net() { if (!on) return; burst(0.4, 700, 0.5, 0.35, 'lowpass', 0.12); thump(70, 35, 0.3, 0.3, 0.1); }
export function goal() { if (!on) return; net(); swell(0.62, 0.35, 2.2, 3.2, 1400); setTimeout(() => on && clap(), 1800); }
export function save() { if (!on) return; thump(110, 60, 0.1, 0.3); swell(0.3, 0.3, 0.7, 1.4, 1000); }
export function miss() { if (!on) return; swell(0.26, 0.25, 0.5, 1.8, 520); }
export function whistle(n = 1) {
  if (!on) return;
  for (let i = 0; i < n; i++) {
    const t = ctx.currentTime + i * (n > 1 ? 0.55 : 0), o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 2900; lfo.frequency.value = 34; lg.gain.value = 140; lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.03); g.gain.setValueAtTime(0.18, t + (n > 1 ? 0.3 : 0.5)); g.gain.exponentialRampToValueAtTime(0.0001, t + (n > 1 ? 0.42 : 0.6));
    o.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + 0.7); lfo.stop(t + 0.7);
  }
}
