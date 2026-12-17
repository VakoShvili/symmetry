#!/usr/bin/env python3
"""Crop the cut-out, export responsive WebPs and the silhouette contour (JSON + JS).
usage: export.py cut_full.png"""
import sys, json, numpy as np
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA')
a = np.asarray(im)[..., 3]
ys, xs = np.where(a > 8)
m = 40
x0, x1 = xs.min() - m, xs.max() + m + 1
y0, y1 = ys.min() - m, ys.max() + m + 1
crop = im.crop((x0, y0, x1, y1))
W, H = crop.size
print('crop', (x0, y0, x1, y1), 'size', W, H, 'aspect', round(W / H, 4))
crop.save('assets/raw/figure_crop.png')
for h in (1200, 1800, 2600, 3600):
    w = round(W * h / H)
    crop.resize((w, h), Image.LANCZOS).save(f'assets/img/figure-{h}.webp', 'WEBP', quality=86, method=6, alpha_quality=100)
    print('webp', h, w)

# --- contour: outermost opaque pixel per row ---
A = np.asarray(crop)[..., 3] > 127
N = 1000                          # samples along the height
L = np.ones(N); R = np.zeros(N)   # empty rows: L=1, R=0
edges = np.linspace(0, H, N + 1).round().astype(int)
for i in range(N):
    band = A[edges[i]:max(edges[i + 1], edges[i] + 1)]
    cols = np.where(band.any(0))[0]
    if len(cols):
        L[i] = cols.min() / W; R[i] = (cols.max() + 1) / W
data = {'w': W, 'h': H, 'n': N,
        'L': [round(float(v), 4) for v in L], 'R': [round(float(v), 4) for v in R]}
json.dump(data, open('assets/img/figure-contour.json', 'w'), separators=(',', ':'))
open('assets/js/figure-contour.js', 'w').write('window.FIGURE_CONTOUR=' + json.dumps(data, separators=(',', ':')) + ';\n')
# debug overlay
dbg = Image.new('RGBA', crop.size, (255, 255, 255, 255)); dbg.alpha_composite(crop)
d = np.asarray(dbg.convert('RGB')).copy()
for i in range(N):
    yy = min(H - 1, edges[i])
    if R[i] > 0:
        d[yy, max(0, int(R[i] * W) - 1):int(R[i] * W) + 3] = (255, 0, 0)
        d[yy, int(L[i] * W):int(L[i] * W) + 4] = (0, 0, 255)
Image.fromarray(d).resize((W // 3, H // 3)).save(sys.argv[2] if len(sys.argv) > 2 else 'assets/raw/contour_debug.png')
