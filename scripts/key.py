#!/usr/bin/env python3
"""Chroma-key the green-screen hero into a clean RGBA cut-out, graded for a white page.
usage: key.py in.png out_rgba.png [--no-grade]
  --no-grade  keep the photo's own colours (skip the cream grade for pure-white gowns)"""
import sys, numpy as np, cv2
args = [a for a in sys.argv[1:] if not a.startswith('--')]
GRADE = '--no-grade' not in sys.argv
src, dst = args[0], args[1]
bgr = cv2.imread(src, cv2.IMREAD_COLOR).astype(np.float32)
B, G, R = bgr[..., 0], bgr[..., 1], bgr[..., 2]
g = G - np.maximum(R, B)                      # "greenness"
H, W = g.shape

def largest(mask):
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), 8)
    k = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); return lab == k

def fill_small_holes(mask, max_area, green=None, green_ref=None):
    """Fill pin-holes inside the subject, but never a pocket of real backdrop
    (green showing between hair strands, or between fingers and fabric)."""
    inv = (~mask).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(inv, 4)
    out = mask.copy()
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] >= max_area: continue
        hole = lab == i
        if green is not None and green[hole].mean() > 0.4 * green_ref[hole].mean(): continue
        out[hole] = True
    return out

# local background colour, inpainted under the subject
bg_seed = g > 40
small = 8
bm = cv2.resize(bg_seed.astype(np.uint8), (W//small, H//small), interpolation=cv2.INTER_NEAREST)
bs = cv2.resize(bgr, (W//small, H//small), interpolation=cv2.INTER_AREA)
inp = cv2.inpaint(np.clip(bs, 0, 255).astype(np.uint8), (1 - bm).astype(np.uint8), 15, cv2.INPAINT_TELEA).astype(np.float32)
bg_col = cv2.resize(cv2.GaussianBlur(inp, (0, 0), 6), (W, H), interpolation=cv2.INTER_LINEAR)
bg_g = bg_col[..., 1] - np.maximum(bg_col[..., 2], bg_col[..., 0])

# raw alpha from greenness relative to the local backdrop
lo = 8.0
alpha = 1.0 - np.clip((g - lo) / np.maximum(bg_g * 0.85 - lo, 1.0), 0, 1)

# solid subject: largest blob, pin-holes filled, interior forced opaque
solid = largest(alpha > 0.5)
solid = fill_small_holes(solid, 4000, g, bg_g)
interior = cv2.erode(solid.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))).astype(bool)
band = cv2.dilate(solid.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))).astype(bool)
alpha[interior] = 1.0
alpha[~band] = 0.0
# soften stair-steps at the edge (only inside the band)
soft = cv2.GaussianBlur(alpha, (0, 0), 1.1)
edge = band & ~interior
alpha[edge] = soft[edge]

# unmix + despill
a3 = alpha[..., None]
fg = np.clip((bgr - (1 - a3) * bg_col) / np.maximum(a3, 0.08), 0, 255)
# warm-neutral despill: G may not exceed the warm midpoint of R and B
fg[..., 1] = np.minimum(fg[..., 1], (fg[..., 2] + fg[..., 0]) / 2 + (fg[..., 2] - fg[..., 0]) * 0.4 + 1)

# edge decontamination. The opaque pixels right at the outline still carry some backdrop
# (hair strands over green), so the reference colour comes from deeper inside the subject.
inside = (alpha >= 0.5).astype(np.uint8)
dist = cv2.distanceTransform(inside, cv2.DIST_L2, 5)
deep = ((alpha > 0.97) & (dist > 24)).astype(np.float32)
ref = np.zeros_like(fg); have = np.zeros((H, W), bool)
for sig in (12, 30, 80):
    den = cv2.GaussianBlur(deep, (0, 0), sig)
    num = cv2.GaussianBlur(fg * deep[..., None], (0, 0), sig)
    col = num / np.maximum(den, 1e-4)[..., None]
    take = (den > 0.01) & ~have
    ref[take] = col[take]; have |= take
# 1) see-through pixels (stray hair, fabric fuzz) take the subject's colour
t = np.clip((alpha - 0.55) / 0.42, 0, 1)[..., None]
fg = np.where((alpha < 0.97)[..., None], ref * (1 - t) + fg * t, fg)
# 2) near the outline, green and blue may not exceed the subject's own ratio to red,
#    so strands keep their light and shade but lose the green cast
zone = (alpha > 0) & (dist < 28) & have
Rr = np.maximum(ref[..., 2], 1)
gmax = fg[..., 2] * ref[..., 1] / Rr * 1.04
bmax = fg[..., 2] * ref[..., 0] / Rr * 1.08
fg[..., 1] = np.where(zone, np.minimum(fg[..., 1], gmax), fg[..., 1])
fg[..., 0] = np.where(zone, np.minimum(fg[..., 0], bmax), fg[..., 0])

# cream grade: bright, low-saturation pixels (the gown) are warmed & lowered so the
# silhouette reads on a pure-white page; skin & hair are left almost untouched.
mx, mn = fg.max(2), fg.min(2)
bright = np.clip((mx - 150) / 60, 0, 1)
neutral = np.clip(1 - (mx - mn - 18) / 30, 0, 1)
w = (bright * neutral)[..., None]
k = np.array([0.895, 0.925, 0.955], np.float32)  # B,G,R multipliers -> warm cream
if GRADE:
    fg = fg * (1 - w) + fg * k * w
fg = np.clip(fg, 0, 255)
out = np.dstack([fg, alpha * 255]).round().astype(np.uint8)
cv2.imwrite(dst, out)
ys, xs = np.where(alpha > 0.02)
print('bbox', xs.min(), xs.max(), ys.min(), ys.max())
