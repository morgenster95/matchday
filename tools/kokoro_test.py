# Free open-source neural TTS (Kokoro-82M) voice samples for the promo reels. Runs in GitHub Actions (workflow tts2); output in out/k_<voice>.mp3.
import sys, numpy as np, soundfile as sf, subprocess, os
from kokoro import KPipeline
os.makedirs('out', exist_ok=True)
LINES = ["Goooal! Unbelievable! What a strike!", "Imagine that was you.", "Your country. Your player. Every single day.", "Comment your country, and your footballer is ready!"]
pipe = {}
for voice in sys.argv[1:]:
    lang = voice[0]   # a = American, b = British
    p = pipe.setdefault(lang, KPipeline(lang_code=lang))
    parts = []
    for line in LINES:
        for _, _, audio in p(line, voice=voice, speed=1.08):
            parts.append(np.concatenate([audio, np.zeros(int(24000 * 0.45))]))
    wav = np.concatenate(parts); sf.write(f'out/k_{voice}.wav', wav, 24000)
    subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'out/k_{voice}.wav', '-b:a', '128k', f'out/k_{voice}.mp3'])
    print(voice, len(wav) / 24000, 's')
