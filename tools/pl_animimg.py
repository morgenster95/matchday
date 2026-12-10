"""Animate a loose sprite with PixelLab pixminimax (one submission, ledger, no retries).
python tools/pl_animimg.py <name> <frame.png> <frames> "<motion>" "<subject>" """
import sys, os, json, time, base64, re, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
import pixellab as P
name, src, n, motion, subj = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4], sys.argv[5]
if any(e.get('kind') == 'animimg' and e.get('name') == name for e in P.ledger()):
    sys.exit(f'{name}: already in ledger, nothing sent')
args = {'first_frame_base64': base64.b64encode(open(src, 'rb').read()).decode(), 'description': motion, 'frame_count': n,
        'no_background': True, 'direction': 'east', 'view': 'side', 'subject_description': subj, 'initial_pose': 'standing'}
out = P.call('animate_image_pixminimax', args)
job = re.search(r'\b([0-9a-f]{8}-[0-9a-f-]{27})\b', out)
with open(P.LEDGER, 'a') as f:
    f.write(json.dumps({'kind': 'animimg', 'name': name, 'frames': n, 'job': job and job.group(1), 'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'desc': motion}) + '\n')
print(out[:500])
if not job: sys.exit('no job id: check manually, DO NOT resend')
d = os.path.join(P.ROOT, 'art', 'pixellab', name); os.makedirs(d, exist_ok=True)
for _ in range(60):
    time.sleep(15)
    r = P.call('get_image', {'job_id': job.group(1)})
    urls = [f"https://api.pixellab.ai/mcp/images/{job.group(1)}/download?index={i}" for i in range(n + 1)] if "status: completed" in r else []
    if len(urls) >= n:
        for i, u in enumerate(urls): urllib.request.urlretrieve(u, f'{d}/{i:02d}.png')
        print('saved', len(urls), d); break
    if 'failed' in r.lower(): sys.exit(r[:600])
else: sys.exit('not ready, job ' + job.group(1))
