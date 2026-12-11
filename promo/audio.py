"""Music and sound for the PIXKICKER promo reels, all synthesized in code (no samples, no rights issues).
Usage: python3 promo/audio.py <v> <reel.json> <vo.mp3> <out.wav>
  reel.json = window.REEL of promo/reel.html (dur + cue times, written by the recorder), vo.mp3 = the voiceover.
  The music ducks under the voice."""
import sys, os, wave, json, subprocess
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
# slower and dramatic (stadium anthem): 90 BPM, A minor: Am F C G, two bars each. Long pads, a big half-time beat, a slow heroic lead.
if V == '4':
    # story music: tension before the goal (drone + heartbeat), then a soft beat that stays far under the voice. No whistles, no chiptune.
    tg = C['goals'][0]
    nt = int(tg * SR); tt = np.arange(nt) / SR
    add(np.sin(2 * np.pi * 55 * tt) * 0.22 * np.minimum(1, tt / 1.5) + np.sin(2 * np.pi * 82.4 * tt) * 0.1 * (tt / tg), 0)
    k = 0
    while 0.2 + k * 0.85 < tg - 0.2:
        g = 0.4 + 0.6 * (0.2 + k * 0.85) / tg; add(kick(), 0.2 + k * 0.85, 0.5 * g); add(kick(), 0.45 + k * 0.85, 0.3 * g); k += 1
    BPM = 108; B = 60 / BPM; t0 = C['music']
    ROOT = [45, 41, 48, 43]
    def clap():
        a = noise(0.2, 0.55, 18) * 0.8; b = noise(0.04, 0.4, 150); a[:len(b)] += b; return a
    bar = 0
    while t0 + bar * 4 * B < DUR - 0.3:
        ci = (bar // 2) % 4; at0 = t0 + bar * 4 * B
        for kk in range(4):
            at = at0 + kk * B
            add(kick(), at, 0.7 if kk in (0, 2) else 0.0)
            if kk in (1, 3): add(clap(), at, 0.35)
            add(noise(0.05, 0.12, 60), at + B / 2, 1.0)
            add(tri(midi(ROOT[ci] - 12), B * 0.9, 0.35), at)
        if bar % 2 == 0: add(pad([ROOT[ci] + 12, ROOT[ci] + 15, ROOT[ci] + 19], 8 * B, 0.12), at0) if 'pad' in globals() else None
        bar += 1
elif V == '5':
    # pick-your-country: light, sporty, 112 BPM in C major (C F G Am). Soft kick on 1 and 3, clap on 2 and 4, round triangle bass, bouncy square arpeggio. Stays under the voice.
    BPM = 112; B = 60 / BPM
    ROOT = [48, 53, 55, 45]
    CH = [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 69]]
    def clap():
        a = noise(0.18, 0.5, 20) * 0.7; b = noise(0.04, 0.35, 150); a[:len(b)] += b; return a
    bar = 0
    while bar * 4 * B < DUR - 0.3:
        ci = bar % 4; at0 = bar * 4 * B
        for kk in range(4):
            at = at0 + kk * B
            if kk in (0, 2): add(kick(), at, 0.55)
            if kk in (1, 3): add(clap(), at, 0.35)
            add(noise(0.03, 0.07, 120), at + B / 2, 1.0)
            add(tri(midi(ROOT[ci] - 12), B * 0.9, 0.34), at)
            for j in range(2): add(square(midi(CH[ci][(kk * 2 + j) % 3] + 12), B / 2 * 0.8, 0.3, 0.05), at + j * B / 2)
        bar += 1
elif V == '3':
    # energetic sports anthem: 120 BPM, four on the floor, clap on 2 and 4, driving bass, a simple chant melody. No whistle, no riser at the start.
    BPM = 120; B = 60 / BPM
    ROOT = [45, 41, 48, 43]
    CHANT = [[(76, 1), (76, 1), (79, 1), (76, 1), (74, 2), (72, 2)], [(77, 1), (77, 1), (81, 1), (77, 1), (76, 2), (74, 2)],
             [(79, 1), (79, 1), (84, 1), (79, 1), (76, 2), (74, 2)], [(79, 1), (79, 1), (83, 1), (79, 1), (78, 2), (74, 2)]]
    def clap():
        a = noise(0.2, 0.55, 18) * 0.8; b = noise(0.04, 0.4, 150); a[:len(b)] += b; return a
    def stab(notes, d, vol=0.06):
        out = 0
        for m in notes: out = out + square(midi(m), d, 0.4, vol)
        return out
    bar = 0
    while bar * 4 * B < DUR - 0.3:
        ci = (bar // 2) % 4; at0 = bar * 4 * B
        for k in range(4):
            at = at0 + k * B
            add(kick(), at, 0.85)
            if k in (1, 3): add(clap(), at, 0.5)
            add(noise(0.05, 0.16, 60), at + B / 2, 1.0)                              # off-beat hat
            for h in (0, 1):                                                         # driving 8th bass
                add(tri(midi(ROOT[ci] - 12), B * 0.45, 0.42), at + h * B / 2)
            if k in (0, 2): add(stab([ROOT[ci] + 12, ROOT[ci] + 15, ROOT[ci] + 19], B * 0.35, 0.05), at + B * 0.75)
        if bar % 2 == 0:
            t_ = at0
            for m, bt in CHANT[ci]:
                add(square(midi(m), bt * B * 0.85, 0.3, 0.075), t_); t_ += bt * B
        bar += 1
else:
    BPM = 90; B = 60 / BPM
    ROOT = [45, 41, 48, 43]                                   # bass roots (A F C G)
    TRI = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]]
    LEAD = [[(69, 2), (72, 1), (76, 1), (74, 2), (72, 2)], [(72, 2), (69, 1), (65, 1), (69, 4)],
            [(76, 2), (79, 1), (76, 1), (74, 2), (72, 2)], [(74, 2), (71, 1), (67, 1), (71, 4)]]   # (note, beats) per 2-bar chord
    def pad(notes, d, vol=0.09):
        n = int(d * SR); tt = np.arange(n) / SR; x = np.zeros(n)
        for m in notes:
            for det in (-0.004, 0.004):
                f = midi(m) * (1 + det); x += (2 * ((tt * f) % 1.0) - 1) * 0.5 + np.sin(2 * np.pi * f * tt) * 0.5
        x = lowpass(x, 14) * vol / len(notes)
        return x * np.minimum(1, tt / 0.35) * np.minimum(1, (d - tt) / 0.5)
    def lead(m, d, vol=0.11):
        n = int(d * SR); tt = np.arange(n) / SR
        f = midi(m) * (1 + 0.004 * np.sin(2 * np.pi * 5.2 * tt) * np.minimum(1, tt / 0.4))   # slow vibrato after the attack
        ph = (np.cumsum(f) / SR) % 1.0
        return np.where(ph < 0.3, 1.0, -1.0) * vol * env(n, 0.02, min(0.25, d * 0.4))
    def clap():
        a = noise(0.22, 0.5, 16) * 0.8; b = noise(0.04, 0.4, 150); a[:len(b)] += b; return a
    def tom(f0=90):
        n = int(0.35 * SR); tt = np.arange(n) / SR; f = f0 * np.exp(-tt * 6) + 55
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 8) * 0.9
    bar = 0
    while bar * 4 * B < DUR - 0.3:
        ci = (bar // 2) % 4; at0 = bar * 4 * B
        if bar % 2 == 0:
            add(pad(TRI[ci], 8 * B + 0.4), at0)
            t_ = at0
            for m, bt in LEAD[ci]:
                if at0 > 3.0: add(lead(m + 0, bt * B * 0.95), t_)             # the melody comes in after the first 3 s
                t_ += bt * B
        for k in range(4):
            at = at0 + k * B
            if k in (0, 2): add(kick(), at, 0.7 if k == 0 else 0.5)          # half-time: kick on 1 and 3
            if k == 2: add(clap(), at, 0.45)                                  # big clap on 3
            add(noise(0.03, 0.08, 120), at + B / 2, 1.0)                      # soft hat
            add(tri(midi(ROOT[ci] - 12), B * 0.95, 0.38), at)                 # long bass
        bar += 1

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

def riser(at, d):
    n = int(d * SR); tt = np.arange(n) / SR; x = rng.uniform(-1, 1, n)
    x = lowpass(x, 6) * (tt / d) ** 2 * 0.35
    add(x, at)
    for i in range(4): add(tom(80 + i * 8) * 0.6, at + d - 0.6 + i * 0.15, 0.8)   # drum roll into the hit
def sfxfile(name):   # ElevenLabs sound effect (promo/vo/sfx_<name>.mp3, free plan) or None
    p = os.path.join(os.path.dirname(VOF), f'sfx_{name}.mp3')
    if not os.path.exists(p): return None
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'])
    return np.frombuffer(raw, dtype=np.int16).astype(float) / 32768
def blip(at, m=84): add(square(midi(m), 0.05, 0.25, 0.08), at)

music = mix.copy(); mix[:] = 0   # sound effects go to their own track

if V == '5':
    for i, tk in enumerate(C['ticks']): blip(tk, 72 + (i % 5) * 3)                 # slot machine ticks
    thump(C['land']); chime(C['land'], (72, 76, 79, 84)); crowd(C['land'], 2.0, 0.4)  # lands on Brazil
    for tk in C['countTicks']: blip(tk, 84)
    thump(C['count1']); n_ = int(0.9 * SR); tr_ = np.arange(n_) / SR; add(lowpass(rng.uniform(-1, 1, n_), 6) * (tr_ / 0.9) ** 2 * 0.35, C['s3'] - 0.9)   # swell into the live matches
    for i in range(6): blip(C['type'] + i / 9, 90)
    chime(C['reply'], (67, 72, 76)); chime(C['player'], (72, 76, 79, 84))
    thump(C['end']); cheer = sfxfile('cheer'); (add(cheer, C['end'], 0.9) if cheer is not None else crowd(C['end'], 3.0, 0.6))
elif V == '4':
    g0 = C['goals'][0]
    n = int(1.7 * SR); tr = np.arange(n) / SR; add(lowpass(rng.uniform(-1, 1, n), 5) * (tr / 1.7) ** 2 * 0.4, g0 - 1.7)   # swell into the goal
    roar, murmur, cheer = sfxfile('roar'), sfxfile('murmur'), sfxfile('cheer')
    thump(g0)
    if roar is not None: add(roar, g0 - 0.2, 0.9)
    else: crowd(g0, 4.0, 0.75)
    if murmur is not None: add(np.tile(murmur, 3)[: int((g0 + 0.3) * SR)], 0, 0.5 * 1.0)   # tense crowd under the build-up
    for g in C['goals'][1:]:
        thump(g - 0.05)
        if cheer is not None: add(cheer, g - 0.1, 0.8)
        else: crowd(g, 2.2, 0.45)
    for i in range(6): blip(C['type'] + i / 9, 90)
    chime(C['hit'], (67, 72, 76, 79)); chime(C['gold'])
elif V == '3':
    for g in C['goals']: thump(g - 0.05); crowd(g, 2.4, 0.55)   # every goal: hit + crowd roar
    chime(C['gold'])
    for i in range(32): blip(C['end'] + i / 24, 72 + (i % 8) * 2)
    whistle(DUR - 0.9, 0.6)
elif V == '1':
    whistle(0.05, 0.35)
    riser(C['contact'] - 1.6, 1.6)                              # tension before the bicycle kick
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
mm = 0.3 if V == '4' else 0.55
mix = music * mm * duck + sfx * 0.7 * np.where(hold, 0.6, 1.0) + vo * 1.6

fade = np.ones(N); fade[-int(0.6 * SR):] = np.linspace(1, 0, int(0.6 * SR)); mix *= fade
mix = mix / np.max(np.abs(mix)) * 0.89
with wave.open(OUT, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print(OUT, DUR, 's')
