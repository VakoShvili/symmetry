#!/usr/bin/env python3
"""Generate an image with the Gemini (Nano Banana) image API.
usage: gen.py --model M --out path.png --prompt "..." [--aspect 9:16] [--size 4K] [--ref img.png ...]
"""
import argparse, base64, json, os, sys, urllib.request, mimetypes, time

p = argparse.ArgumentParser()
p.add_argument('--model', default='gemini-nano-banana-3')
p.add_argument('--out', required=True)
p.add_argument('--prompt', required=True)
p.add_argument('--aspect', default='9:16')
p.add_argument('--size', default='4K')
p.add_argument('--ref', nargs='*', default=[])
a = p.parse_args()

parts = []
for r in a.ref:
    mt = mimetypes.guess_type(r)[0] or 'image/png'
    parts.append({'inlineData': {'mimeType': mt, 'data': base64.b64encode(open(r, 'rb').read()).decode()}})
parts.append({'text': a.prompt})
cfg = {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': a.aspect}}
if a.size:
    cfg['imageConfig']['imageSize'] = a.size
body = {'contents': [{'role': 'user', 'parts': parts}], 'generationConfig': cfg}
url = f'https://generativelanguage.googleapis.com/v1beta/models/{a.model}:generateContent'
req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={
    'Content-Type': 'application/json', 'x-goog-api-key': os.environ['GEMINI_API_KEY']})
t = time.time()
try:
    resp = json.load(urllib.request.urlopen(req, timeout=600))
except urllib.error.HTTPError as e:
    print('HTTP', e.code, e.read().decode()[:800]); sys.exit(1)
n = 0
for c in resp.get('candidates', []):
    for part in c.get('content', {}).get('parts', []):
        if 'inlineData' in part:
            out = a.out if n == 0 else a.out.replace('.png', f'_{n}.png')
            open(out, 'wb').write(base64.b64decode(part['inlineData']['data']))
            print('saved', out, f'{time.time()-t:.0f}s'); n += 1
        elif 'text' in part:
            print('text:', part['text'][:300])
if not n:
    print('no image', json.dumps(resp)[:800]); sys.exit(1)
