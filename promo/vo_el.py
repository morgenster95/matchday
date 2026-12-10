# Voiceover with ElevenLabs (eleven_v3: emotion tags like [shouting], [whispers]) for the promo story reel. Runs in Actions (secret ELEVENLABS_API_KEY).
# promo/vo.json scripts[<name>] = [[start_s, "[tag] sentence"], ...]. Output out/vo_<name>_<voice>.mp3 + .json (same format as promo/vo.py). The key is never printed.
import os, re, sys, json, time, subprocess, urllib.request, urllib.error
KEY = os.environ['ELEVENLABS_API_KEY']; NAME = sys.argv[1]; VOICE = sys.argv[2]
cfg = json.load(open('promo/vo.json')); lines = cfg['scripts'][NAME]
def call(method, path, body=None, raw=False):
    req = urllib.request.Request('https://api.elevenlabs.io' + path, method=method, data=json.dumps(body).encode() if body is not None else None, headers={'xi-api-key': KEY, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r: return r.read() if raw else json.load(r)
vid = next(v['voice_id'] for v in call('GET', '/v1/voices')['voices'] if VOICE.lower() in v['name'].lower())
dur = lambda f: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).decode().strip())
os.makedirs('out/parts', exist_ok=True); parts, info = [], []
for i, (t, text) in enumerate(lines):
    f = f'out/parts/{NAME}_{VOICE}_{i}.mp3'
    for tries in range(4):
        try:
            open(f, 'wb').write(call('POST', f'/v1/text-to-speech/{vid}?output_format=mp3_44100_128', {'text': text, 'model_id': 'eleven_v3', 'voice_settings': {'stability': 0.3}}, raw=True)); break
        except urllib.error.HTTPError as e:
            print(f'  retry {i}: HTTP {e.code} {e.read().decode()[:160]}'); time.sleep(4 + 4 * tries)
    else: raise SystemExit(f'sentence {i}: no audio')
    if info: t = max(t, info[-1]['t'] + info[-1]['len'] + 0.12)
    subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-af', 'apad=pad_dur=0.5', f + '.pad.mp3']); os.replace(f + '.pad.mp3', f)   # a little silence after each sentence: nothing is cut off
    t = round(t, 2); parts.append((t, f)); info.append({'t': t, 'len': round(dur(f), 2), 'text': re.sub(r'\[[^\]]*\]\s*', '', text)})
ins = sum([['-i', f] for _, f in parts], [])
flt = ''.join(f'[{i}:a]adelay={int(t * 1000)}|{int(t * 1000)}[d{i}];' for i, (t, _) in enumerate(parts)) + ''.join(f'[d{i}]' for i in range(len(parts))) + f'amix=inputs={len(parts)}:normalize=0[o]'
out = f'out/vo_{NAME}_{VOICE}.mp3'
subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', *ins, '-filter_complex', flt, '-map', '[o]', '-ac', '1', '-b:a', '160k', out])
json.dump(info, open(f'out/vo_{NAME}_{VOICE}.json', 'w'), indent=1); print(out, round(dur(out), 1), 's'); print(json.dumps([(x['t'], x['len']) for x in info]))
