# ElevenLabs music (Eleven Music API) + sound effect test. Runs in Actions (secret ELEVENLABS_API_KEY, never printed). Output out/music_*.mp3, out/sfx_*.mp3.
import os, sys, json, urllib.request, urllib.error
KEY = os.environ['ELEVENLABS_API_KEY']
def post(path, body):
    req = urllib.request.Request('https://api.elevenlabs.io' + path, method='POST', data=json.dumps(body).encode(), headers={'xi-api-key': KEY, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=300) as r: return r.status, r.read()
    except urllib.error.HTTPError as e: return e.code, e.read().decode()[:500]
os.makedirs('out', exist_ok=True)
SFX = '/v1/sound-generation?output_format=mp3_44100_128'
# the Music API needs a paid plan (402 on the free one); sound effects work on the free plan
JOBS = [('sfx', SFX, 'sfx_roar', {'text': 'huge football stadium crowd roar and cheering after a goal scored, loud, then fading out', 'duration_seconds': 6}),
        ('sfx', SFX, 'sfx_murmur', {'text': 'football stadium crowd murmur, tense expectant atmosphere, low chanting, steady', 'duration_seconds': 12}),
        ('sfx', SFX, 'sfx_cheer', {'text': 'football crowd cheering and clapping happily, medium volume, fading out', 'duration_seconds': 4})]
for kind, path, name, body in JOBS:
    st, data = post(path, body); print(kind, st, '' if st == 200 else data)
    if st == 200: open(f'out/{name}.mp3', 'wb').write(data)
