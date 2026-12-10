# ElevenLabs voice test (runs in Actions with the secret ELEVENLABS_API_KEY; the key is never printed).
# Finds the voice by name (own voices first, then the shared library, adds it to the account), speaks the test lines to out/el_<name>.mp3.
import os, sys, json, urllib.request, urllib.parse, urllib.error
KEY = os.environ.get('ELEVENLABS_API_KEY', '')
if not KEY: raise SystemExit('ELEVENLABS_API_KEY is not set')
NAME = sys.argv[1] if len(sys.argv) > 1 else 'Larry'
API = 'https://api.elevenlabs.io'
def call(method, path, body=None, raw=False):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None, headers={'xi-api-key': KEY, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg' if raw else 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r: return r.status, (r.read() if raw else json.load(r))
    except urllib.error.HTTPError as e: return e.code, e.read().decode()[:400]
st, me = call('GET', '/v1/user/subscription'); print('subscription', st, me if st != 200 else {k: me.get(k) for k in ('tier', 'character_count', 'character_limit')})
st, own = call('GET', '/v1/voices'); print('own voices', st)
voices = own['voices'] if st == 200 else []
for v in voices: print('  voice:', v['name'], '|', v.get('category'), '|', (v.get('labels') or {}).get('descriptive', ''), '|', (v.get('labels') or {}).get('use_case', ''))
WANT = [w.lower() for w in sys.argv[1:]] or ['charlie', 'josh', 'liam', 'adam', 'brian', 'george']
pick = [v for v in voices if any(w in v['name'].lower() for w in WANT)]
LINES = {'v2': "Goooal! Unbelievable! What a strike! ... Imagine that was you. ... Your country. Your player. Every single day. ... Comment your country, and your footballer is ready!",
         'v3': "[shouting] Goooal! [excited] Unbelievable! What a strike! [softly] Imagine... that was you. [excited] Your country. Your player. Every single day! [energetic] Comment your country, and your footballer is ready!"}
os.makedirs('out', exist_ok=True)
for v in pick:
    for model, key, vs in (('eleven_v3', 'v3', {'stability': 0.3}), ('eleven_multilingual_v2', 'v2', {'stability': 0.3, 'similarity_boost': 0.8, 'style': 0.7, 'use_speaker_boost': True})):
        st, audio = call('POST', f"/v1/text-to-speech/{v['voice_id']}?output_format=mp3_44100_128", {'text': LINES[key], 'model_id': model, 'voice_settings': vs}, raw=True)
        print('tts', v['name'], model, st, '' if st == 200 else audio)
        if st == 200: open(f"out/el_{v['name'].split()[0].lower()}_{key}.mp3", 'wb').write(audio)
