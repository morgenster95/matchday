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
vid = None
st, own = call('GET', '/v1/voices'); print('own voices', st)
if st == 200:
    for v in own['voices']:
        if NAME.lower() in v['name'].lower(): vid = v['voice_id']; print('own voice', v['name'], vid); break
if not vid:
    st, sh = call('GET', '/v1/shared-voices?' + urllib.parse.urlencode({'search': NAME, 'page_size': 10})); print('library search', st)
    if st == 200:
        for v in sh.get('voices', []):
            print('  candidate:', v['name'], '|', v.get('category'), '|', v.get('use_case'))
        hit = next((v for v in sh.get('voices', []) if NAME.lower() in v['name'].lower()), None)
        if hit:
            vid = hit['voice_id']; st, r = call('POST', f"/v1/voices/add/{hit['public_owner_id']}/{hit['voice_id']}", {'new_name': hit['name']}); print('add to account', st, '' if st == 200 else r)
    else: print(sh)
if not vid: raise SystemExit('voice not found')
LINES = ["Goooal! Unbelievable! What a strike!", "Imagine that was you.", "Your country. Your player. Every single day.", "Comment your country, and your footballer is ready!"]
os.makedirs('out', exist_ok=True)
for style, stab in (('hype', 0.3), ('steady', 0.5)):
    st, audio = call('POST', f'/v1/text-to-speech/{vid}?output_format=mp3_44100_128', {'text': ' ... '.join(LINES), 'model_id': 'eleven_multilingual_v2', 'voice_settings': {'stability': stab, 'similarity_boost': 0.8, 'style': 0.6 if style == 'hype' else 0.3, 'use_speaker_boost': True}}, raw=True)
    print('tts', style, st, '' if st == 200 else audio)
    if st == 200: open(f'out/el_{NAME.lower()}_{style}.mp3', 'wb').write(audio)
