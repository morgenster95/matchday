# Speaks every commentary line (proto/commentary.js) with ElevenLabs: audio/c/<kind>_<n>.mp3. Existing files are skipped (re-run after a quota stop).
# Runs in Actions (secret ELEVENLABS_API_KEY, never printed). Usage: python3 tools/gen_commentary.py [voice name part, default adam]
import os, sys, json, subprocess, time, urllib.request, urllib.error
KEY = os.environ['ELEVENLABS_API_KEY']; VOICE = sys.argv[1] if len(sys.argv) > 1 else 'adam'
lines = json.loads(subprocess.check_output(['node', '-e', "import('./proto/commentary.js').then(m=>console.log(JSON.stringify(m.LINES)))"]))
def call(method, path, body=None, raw=False):
    req = urllib.request.Request('https://api.elevenlabs.io' + path, method=method, data=json.dumps(body).encode() if body is not None else None, headers={'xi-api-key': KEY, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r: return r.read() if raw else json.load(r)
vid = next(v['voice_id'] for v in call('GET', '/v1/voices')['voices'] if VOICE.lower() in v['name'].lower())
os.makedirs('audio/c', exist_ok=True); done = skipped = 0
for kind, lst in lines.items():
    for i, text in enumerate(lst):
        f = f'audio/c/{kind}_{i}.mp3'
        if os.path.exists(f): skipped += 1; continue
        for tries in range(4):
            try:
                open('/tmp/raw.mp3', 'wb').write(call('POST', f'/v1/text-to-speech/{vid}?output_format=mp3_44100_128', {'text': text, 'model_id': 'eleven_v3', 'voice_settings': {'stability': 0.35}}, raw=True)); break
            except urllib.error.HTTPError as e:
                msg = e.read().decode()[:200]; print(f'  retry {kind}_{i}: HTTP {e.code} {msg}')
                if e.code in (401, 402, 429) and 'quota' in msg.lower(): raise SystemExit(f'quota/permission stop after {done} new files')
                time.sleep(3 + 3 * tries)
        else: raise SystemExit(f'{kind}_{i}: no audio')
        subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/raw.mp3', '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5', '-ac', '1', '-ar', '32000', '-b:a', '56k', f])
        done += 1
print('new', done, 'skipped', skipped, 'total', sum(len(l) for l in lines.values()))
