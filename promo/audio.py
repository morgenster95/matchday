"""Music and sound for the PIXKICKER promo reels, all synthesized in code (no samples, no rights issues).
Usage: python3 promo/audio.py <v> <reel.json> <vo.mp3> <out.wav>
  reel.json = window.REEL of promo/reel.html (dur + cue times, written by the recorder), vo.mp3 = the voiceover.
  The music ducks under the voice."""
import sys, wave, json, subprocess
import numpy as np
SR = 44100
rng = np.random.default_rng(3)
V, REEL, VOF, OUT = sys.argv[1:5]
R = json.load(open(REEL)); C = R['cue']
DUR = R['dur']
N = int(DUR * SR)
t_all = np.arange(N) / SR
mix = np.zeros(N)

def add(sig, at, gain=1.0):
    i = int(at * SR); j = min(N, i + len(sig))
    if i < N: mix[i:j] += sig[: j - i] * gain

def env(n, a=0.005, r=0.1):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    nr = min(n, int(r * SR)); e[-nr:] *= np.linspace(1, 0, nr); return e

def square(f, d, duty=0.5, vol=0.2):
    n = int(d * SR); ph = (np.arange(n) * f / SR) % 1.0
    return np.where(ph < duty, 1.0, -1.0) * vol * env(n, 0.003, min(0.08, d * 0.5))

def tri(f, d, vol=0.3):
    n = int(d * SR); ph = (np.arange(n) * f / SR) % 1.0
    return (4 * np.abs(ph - 0.5) - 1) * vol * env(n, 0.003, 0.04)

def noise(d, vol=0.3, decay=30):
    n = int(d * SR); return rng.uniform(-1, 1, n) * vol * np.exp(-np.arange(n) / SR * decay)

def kick():
    n = int(0.18 * SR); tt = np.arange(n) / SR; f = 120 * np.exp(-tt * 25) + 45
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 14) * 0.9

def lowpass(x, k):  # moving average, cheap
    return np.convolve(x, np.ones(k) / k, mode='same')

midi = lambda m: 440 * 2 ** ((m - 69) / 12)
BPM = 132; B = 60 / BPM
# chords: C G Am F (two bars each = 8 beats)
CH = [[48, 55, 60, 64, 67], [43, 50, 55, 59, 62], [45, 52, 57, 60, 64], [41, 48, 53, 57, 60]]
quiet = {'1': [], '2': []}[V]
beat = 0
while beat * B < DUR - 0.3:
    at = beat * B; ch = CH[(beat // 8) % 4]
    add(kick(), at, 0.8 if beat % 2 == 0 else 0.5)
    if beat % 2 == 1: add(noise(0.12, 0.35, 28), at, 0.8)          # snare
    add(noise(0.03, 0.12, 120), at + B / 2, 1.0)                     # off-beat hat
    add(tri(midi(ch[0] - 12), B * 0.9, 0.35), at)                    # bass
    add(tri(midi(ch[0] - 12 + (7 if beat % 2 else 0)), B * 0.45, 0.2), at + B / 2)
    for k in range(4):                                               # 16th arpeggio lead
        add(square(midi(ch[1 + (k + beat) % 4] + 12), B / 4 * 0.9, 0.25, 0.07), at + k * B / 4)
    beat += 1

def crowd(at, d=2.6, vol=0.5):
    n = int(d * SR); x = lowpass(rng.uniform(-1, 1, n), 9)
    e = np.minimum(1, np.arange(n) / (0.25 * SR)) * np.exp(-np.maximum(0, np.arange(n) / SR - 0.6) * 1.4)
    add(x * e * vol, at)

def whistle(at, d=0.5):
    n = int(d * SR); tt = np.arange(n) / SR
    add(np.sin(2 * np.pi * (2900 * tt + 40 * np.sin(2 * np.pi * 28 * tt))) * 0.18 * env(n, 0.01, 0.05), at)

def thump(at):
    add(kick() * 0.6, at); add(noise(0.05, 0.4, 80), at)

def chime(at, notes=(72, 76, 79, 84)):
    for i, m in enumerate(notes): add(square(midi(m), 0.12, 0.125, 0.12), at + i * 0.07)

def blip(at, m=84): add(square(midi(m), 0.05, 0.25, 0.08), at)

music = mix.copy(); mix[:] = 0   # sound effects go to their own track

if V == '1':
    whistle(0.05, 0.35)
    thump(C['contact']); crowd(C['contact'] + 0.25, 3.0, 0.5)   # bicycle kick, roar through the GOAL banner
    crowd(C['backflip'], 2.6, 0.3)                              # backflip
    chime(C['gold'])                                            # card turns gold
    for i in range(32): blip(C['end'] + i / 24, 72 + (i % 8) * 2)
    whistle(DUR - 0.9, 0.6)
else:
    whistle(0.05, 0.35)
    for g in C['goals']: thump(g - 0.3); crowd(g - 0.1, 1.5, 0.45)
    for i in range(6): blip(C['type'] + i / 9, 90)              # typing "Brazil"
    chime(C['hit'], (67, 72, 76, 79))                           # Brazil gets its first player
    for i in range(32): blip(C['end'] + i / 24, 72 + (i % 8) * 2)
    whistle(DUR - 0.9, 0.6)
sfx = mix.copy()

# voiceover: decode, place at 0, duck the music under it (smoothed level, 60 ms attack, 300 ms release)
raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', VOF, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'])
vo = np.frombuffer(raw, dtype=np.int16).astype(float) / 32768
vo = np.pad(vo, (0, max(0, N - len(vo))))[:N]
lvl = np.convolve(np.abs(vo), np.ones(int(0.05 * SR)) / int(0.05 * SR), mode='same') > 0.02
hold = np.convolve(lvl.astype(float), np.ones(int(0.3 * SR)), mode='same') > 0
duck = lowpass(np.where(hold, 0.32, 1.0), int(0.06 * SR))
mix = music * 0.55 * duck + sfx * 0.7 * np.where(hold, 0.6, 1.0) + vo * 1.6

fade = np.ones(N); fade[-int(0.6 * SR):] = np.linspace(1, 0, int(0.6 * SR)); mix *= fade
mix = mix / np.max(np.abs(mix)) * 0.89
with wave.open(OUT, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print(OUT, DUR, 's')
