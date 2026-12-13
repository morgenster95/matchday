"""Sound for a PIXKICKER day cut-down (promo/day.html), all synthesized in code like the sounds in proto/sfx.js.
Usage: python3 promo/dayaudio.py <reel.json> <out.wav> [audio/c]
  reel.json = window.REEL written by tools/record-day.cjs: dur, clips (from/to) and every sound the viewer logged
  ({n: kick|net|goal|save|miss|whistle|say, a: power|count|line id, t: seconds in the video}).
  The commentary lines are the ElevenLabs mp3 files in audio/c/<id>.mp3 (never talks over a more important line)."""
import sys, json, wave, subprocess
import numpy as np
SR = 44100
R = json.load(open(sys.argv[1])); OUT = sys.argv[2]; CDIR = sys.argv[3] if len(sys.argv) > 3 else 'audio/c'
DUR = R['dur']; N = int(DUR * SR); rng = np.random.default_rng(11)
mix = np.zeros(N)

def add(sig, at, gain=1.0):
    i = int(at * SR)
    if i >= N or i < 0: return
    j = min(N, i + len(sig)); mix[i:j] += sig[: j - i] * gain

def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[(f < lo) | (f > hi)] = 0; return np.fft.irfft(X, len(x))

def pink(n):
    X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); X *= 1 / np.sqrt(np.maximum(f, 40)); x = np.fft.irfft(X, n); return x / np.std(x)

def smooth(n, sec):   # slow random drift 0..1
    k = max(2, int(n / (sec * SR)) + 2); pts = rng.random(k); return np.interp(np.linspace(0, k - 1, n), np.arange(k), pts)

# ---- crowd bed: three soft layers drifting on their own, only while a clip plays ----
bed = band(pink(N), 160, 4000) * 0.6 + band(pink(N), 600, 1400) * 0.5 + band(pink(N), 1800, 3800) * 0.18
bed *= (0.55 + 0.9 * smooth(N, 1.7)) * (0.7 + 0.5 * smooth(N, 4.3))
base = np.zeros(N)
for c in R['clips']:
    a, b = int(c['from'] * SR), min(N, int(c['to'] * SR)); base[a:b] = 0.035
    f = int(0.35 * SR); base[a:a + f] *= np.linspace(0, 1, f); base[b - f:b] *= np.linspace(1, 0, f)
lvl = base.copy()
def swell(at, peak, up, hold, down):   # the crowd gets louder, then falls back (same shape as sfx.js)
    i = int(at * SR); n = int((up + hold + down) * SR); e = np.concatenate([np.linspace(0, 1, int(up * SR)), np.ones(int(hold * SR)), np.linspace(1, 0, int(down * SR))])
    j = min(N, i + len(e))
    if i < N: lvl[i:j] = np.maximum(lvl[i:j], (base[i:j] + (peak - 0.035) * e[: j - i]) * (base[i:j] > 0))

def env(n, a=0.004, r=0.1):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na); nr = min(n, int(r * SR)); e[-nr:] *= np.linspace(1, 0, nr); return e
def thump(at, fa, fb, d, g):
    n = int(d * SR); t = np.arange(n) / SR; f = fa * (fb / fa) ** (t / d); ph = 2 * np.pi * np.cumsum(f) / SR
    add(np.sin(ph) * np.exp(-t * 5 / d) * g, at)
def burst(at, d, lo, hi, g):
    n = int(d * SR); x = band(rng.standard_normal(n), lo, hi); x /= max(1e-6, np.max(np.abs(x))); add(x * np.exp(-np.arange(n) / SR * 5 / d) * g, at)

def kick(at, p):
    p = max(0.1, min(1, p)); at += 0.05
    thump(at, 170 + 90 * p, 55, 0.09 + 0.07 * p, 0.2 + 0.7 * p)
    burst(at, 0.035 + 0.04 * p, 1500, 1500 + 1500 * p + 800, 0.06 + 0.55 * p)
    if p > 0.7: thump(at, 90, 40, 0.22, 0.35)
def net(at): burst(at + 0.12, 0.4, 100, 900, 0.35); thump(at + 0.1, 70, 35, 0.3, 0.3)
def whistle(at, n):
    for i in range(n):
        d = 0.42 if n > 1 else 0.6; t0 = at + i * (0.55 if n > 1 else 0); m = int(d * SR); t = np.arange(m) / SR
        ph = 2 * np.pi * np.cumsum(2900 + 140 * np.sin(2 * np.pi * 34 * t)) / SR; add(np.sin(ph) * env(m, 0.03, 0.12) * 0.18, t0)
def chime(at, notes=(72, 76, 79, 84)):
    for k, m in enumerate(notes):
        f = 440 * 2 ** ((m - 69) / 12); n = int(0.5 * SR); t = np.arange(n) / SR; add(np.sin(2 * np.pi * f * t) * np.exp(-t * 6) * 0.12, at + k * 0.09)

# ---- sounds logged by the viewer ----
for s in R['sfx']:
    t = s['t']; n = s['n']
    if n == 'kick': kick(t, s['a'] or 0.3)
    elif n == 'net': net(t)
    elif n == 'goal': net(t); swell(t, 0.2, 0.4, 2.2, 3.4)
    elif n == 'save': thump(t, 110, 60, 0.1, 0.3); swell(t, 0.085, 0.3, 0.7, 1.6)
    elif n == 'miss': swell(t, 0.07, 0.3, 0.5, 1.8)
    elif n == 'whistle': whistle(t, int(s['a'] or 1))
    elif n == 'whoosh': burst(t, 0.35, 300, 3000, 0.22)
    elif n == 'pop': thump(t, 520, 260, 0.1, 0.35); burst(t, 0.04, 2000, 4500, 0.12)
    elif n == 'stamp': thump(t, 150, 50, 0.25, 0.8); burst(t, 0.12, 200, 2500, 0.35)
    elif n == 'tick':   # a stat grows: a short rising blip + a coin clink
        f = 440 * 2 ** ((60 + (int(s['a'] or 0) % 8) * 2 - 69) / 12); m = int(0.09 * SR); tt = np.arange(m) / SR; add(np.sin(2 * np.pi * f * tt) * np.exp(-tt * 28) * 0.16, t); burst(t + 0.02, 0.06, 3500, 7000, 0.1)
chime(0.2); chime(DUR - 12.5 if R['fmt'] == 'h' else DUR - 7.5, (79, 84, 88))

# ---- commentary: ElevenLabs lines, never over a more important one ----
def load(name):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{CDIR}/{name}.mp3', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True)
    return np.frombuffer(p.stdout, dtype=np.float32).astype(np.float64)
busy = []   # (start, end, prio) of lines that play
voice = np.zeros(N)
import os
for s in sorted((x for x in R['sfx'] if x['n'] == 'say' and not os.environ.get('NOSAY')), key=lambda x: x['t']):   # NOSAY=1: the video has its own narration, no match commentary under it
    try: x = load(s['a'])
    except Exception: continue
    if len(x) == 0: continue
    t0 = s['t']; t1 = t0 + len(x) / SR; pr = s.get('p', 2)
    if any(a < t1 and t0 < b and p >= pr for a, b, p in busy): continue          # an equal or more important line is still going
    for k, (a, b, p) in enumerate(busy):
        if a < t1 and t0 < b and p < pr: busy[k] = (a, t0, p)                       # a more important line cuts the earlier one
    busy.append((t0, t1, pr)); i = int(t0 * SR); j = min(N, i + len(x))
    if i < N: voice[i:j] += x[: j - i] * 0.95
for a, b, p in busy:   # cut lines get a short fade at the cut
    i = int(b * SR)
    if i < N and i > 2000: voice[i - 1500:i] *= np.linspace(1, 0, 1500)
duck = 1 - 0.45 * np.clip(np.convolve(np.abs(voice) > 0.01, np.ones(int(0.25 * SR)) / (0.25 * SR), 'same') * 3, 0, 1)
mix += bed * lvl * duck * R.get('crowd', 1.0)   # R.crowd: a video with a narration wants the crowd much lower
mix += voice
if len(sys.argv) > 4:   # a narration track (ElevenLabs) laid over the whole video
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[4], '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True); x = np.frombuffer(p.stdout, dtype=np.float32).astype(np.float64)
    mix[: min(N, len(x))] += x[:N] * 1.0
if R.get('music'):   # a very quiet synthesized bed under the narration: a warm pad on four chords and a soft pluck arpeggio (own track, no licence)
    BAR = 3.2; CH = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]; mus = np.zeros(N); f = lambda m: 440 * 2 ** ((m - 69) / 12)
    for b in range(int(DUR / BAR) + 2):
        t0 = b * BAR; ch = CH[b % 4]; n = int((BAR + 1.2) * SR); tt = np.arange(n) / SR
        e = np.minimum(1, tt / 1.1) * np.clip((BAR + 1.2 - tt) / 1.2, 0, 1)
        pad = sum(np.sin(2 * np.pi * f(m) * tt) + 0.5 * np.sin(2 * np.pi * f(m) * 1.004 * tt) + 0.18 * np.sin(2 * np.pi * f(m) * 2 * tt) for m in ch) * e
        add_to = int(t0 * SR); j = min(N, add_to + n)
        if add_to < N: mus[add_to:j] += pad[: j - add_to] * 0.05
        for k in range(8):   # soft plucks, two octaves up
            m = ch[(k * 2) % 3] + 12 + (12 if k % 4 == 3 else 0); tk = np.arange(int(0.55 * SR)) / SR; note = np.sin(2 * np.pi * f(m) * tk) * np.exp(-tk * 5) * np.minimum(1, tk / 0.006)
            i0 = int((t0 + k * BAR / 8) * SR); j0 = min(N, i0 + len(note))
            if i0 < N: mus[i0:j0] += note[: j0 - i0] * 0.045
    if R['music'] == 'beat' or R['music'] is True:   # a light four-on-the-floor beat (118 BPM): soft kick, offbeat hat, a little bass; far under the voice
        BT = 60 / 118; rr = np.random.default_rng(5)
        tk = np.arange(int(0.28 * SR)) / SR; kick = np.sin(2 * np.pi * (48 * tk + 70 * (1 - np.exp(-tk * 22)) / 22 * 22 * 0.12 + 40 * tk)) * np.exp(-tk * 13)
        th = np.arange(int(0.05 * SR)) / SR; hat = np.diff(rr.standard_normal(len(th) + 1)) * np.exp(-th * 90)
        for q in range(int(DUR / BT) + 1):
            i0 = int(q * BT * SR); j0 = min(N, i0 + len(kick))
            if i0 < N: mus[i0:j0] += kick[: j0 - i0] * 0.11
            i1 = int((q + 0.5) * BT * SR); j1 = min(N, i1 + len(hat))
            if i1 < N: mus[i1:j1] += hat[: j1 - i1] * 0.05
    fi = int(1.5 * SR); fo = int(2.2 * SR); mus[:fi] *= np.linspace(0, 1, fi); mus[-fo:] *= np.linspace(1, 0, fo)
    mix += (mus * duck * 0.9 + mus * 0.1) * R.get('musicGain', 1.0)
pk = np.max(np.abs(mix)); mix = np.tanh(mix * 0.95)   # soft limiter
with wave.open(OUT, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32000).astype('<i2').tobytes())
print('audio', OUT, round(DUR, 1), 's, commentary lines', len(busy), 'peak', round(float(pk), 2))
