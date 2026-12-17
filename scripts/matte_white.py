#!/usr/bin/env python3
"""Cut a figure off a pure-white background (e.g. a Nano Banana 3 edit that replaced the backdrop
with #FFFFFF). Alpha comes from how far each pixel is from white; colour is un-mixed from white,
so fine hair strands keep their real colour and fade naturally.
usage: python3 scripts/matte_white.py in.png out_rgba.png"""
import sys
import numpy as np
from PIL import Image
import cv2

src, dst = sys.argv[1], sys.argv[2]
rgb = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
d = (255.0 - rgb).max(axis=2)                       # distance from white
a = np.clip((d - 3.0) / 34.0, 0, 1)
# solid inside the figure: fill pale highlights enclosed by the silhouette
m = (a > 0.5).astype(np.uint8)
h, w = m.shape
flood = np.pad(m, 1).copy()
cv2.floodFill(flood, np.zeros((h + 4, w + 4), np.uint8), (0, 0), 2)
solid = (flood[1:-1, 1:-1] != 2).astype(np.uint8)              # everything not reachable from outside
solid = cv2.erode(solid, np.ones((7, 7), np.uint8)).astype(bool)
a = np.where(solid, 1.0, a)
a3 = a[..., None]
fg = np.where(a3 > 0.02, (rgb - (1 - a3) * 255.0) / np.maximum(a3, 1e-3), 255.0)
out = np.dstack([np.clip(fg, 0, 255), a * 255]).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(dst)
print('saved', dst, out.shape)
