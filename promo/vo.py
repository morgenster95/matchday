# Voiceover for promo reels (runs in GitHub Actions, workflow vo: the TTS host is not reachable from Claude's sandbox).
# promo/vo.json: voices {key: [edge-tts voice, rate]}, scripts {name: [[start_s, sentence], ...]}.
# Output in out/: vo_<script>_<voice>.mp3 (whole track, each sentence at its start time) and
# vo_<script>_<voice>.json (real length of every sentence, to check the timing before render).
import asyncio, json, re, subprocess, sys, os
import edge_tts

cfg = json.load(open('promo/vo.json'))
only = set(filter(None, (os.environ.get('VOICES') or '').split(',')))
os.makedirs('out/parts', exist_ok=True)

def dur(f):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).decode().strip())

async def main():
    for key, (voice, rate, *pitch) in cfg['voices'].items():
        pitch = pitch[0] if pitch else '+0Hz'
        if only and key not in only: continue
        for name, lines in cfg['scripts'].items():
            if os.environ.get('SCRIPTS') and name not in os.environ['SCRIPTS'].split(','): continue
            parts, info = [], []
            for i, (t, text) in enumerate(lines):
                f = f'out/parts/{name}_{key}_{i}.mp3'
                for tries in range(4):   # the service sometimes drops the connection: try again
                    try:
                        await edge_tts.Communicate(re.sub(r'\[[^\]]*\]\s*', '', text), voice, rate=rate, pitch=pitch).save(f); break   # the [excited] tags are for ElevenLabs only
                    except Exception as e:
                        print(f'  retry {name}/{key}/{i}: {e.__class__.__name__}'); await asyncio.sleep(3 + 3 * tries)
                else: raise SystemExit(f'{name}/{key}/{i}: no audio')
                # a sentence never starts before the previous one ended (+0.12 s breath); the real start goes to the json
                if info: t = max(t, info[-1]['t'] + info[-1]['len'] + 0.12)
                t = round(t, 2)
                parts.append((t, f)); info.append({'t': t, 'len': round(dur(f), 2), 'text': text})
            ins = sum([['-i', f] for _, f in parts], [])
            flt = ''.join(f'[{i}:a]adelay={int(t * 1000)}|{int(t * 1000)}[d{i}];' for i, (t, _) in enumerate(parts))
            flt += ''.join(f'[d{i}]' for i in range(len(parts))) + f'amix=inputs={len(parts)}:normalize=0[o]'
            out = f'out/vo_{name}_{key}.mp3'
            subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', *ins, '-filter_complex', flt, '-map', '[o]', '-ac', '1', '-b:a', '160k', out])
            json.dump(info, open(f'out/vo_{name}_{key}.json', 'w'), indent=1)
            print(f'{out}: {dur(out):.1f} s')

asyncio.run(main())
