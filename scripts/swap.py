#!/usr/bin/env python3
"""Put a new hero figure into the page in one step.

usage: python3 scripts/swap.py <image> [--no-grade]
  <image>      either a photo on a flat green background (it is keyed out),
               or a PNG that already has a transparent background (used as is).
  --no-grade   keep the photo's own colours (by default a pure-white gown is warmed
               to cream so it reads on the white page).

Run it from the template's root folder. It writes:
  assets/raw/cut_full.png        the cut-out
  assets/img/figure-*.webp       the responsive images
  assets/js/figure-contour.js    her outline, which the text traces
  split.html                     srcset widths, version stamps and img size, updated to the new figure
"""
import re, subprocess, sys, time
from pathlib import Path
import numpy as np
from PIL import Image

HEIGHTS = (1200, 1800, 2600, 3600)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    flags = [a for a in sys.argv[1:] if a.startswith('--')]
    if len(args) != 1 or set(flags) - {'--no-grade'}:
        sys.exit(__doc__)
    src = Path(args[0])
    if not src.is_file():
        sys.exit(f'not found: {src}')
    root = Path.cwd()
    if not (root / 'split.html').is_file() or not (root / 'scripts').is_dir():
        sys.exit('run this from the template root (the folder with split.html)')
    here = Path(__file__).resolve().parent
    cut = root / 'assets/raw/cut_full.png'
    cut.parent.mkdir(parents=True, exist_ok=True)

    im = Image.open(src)
    alpha = np.asarray(im.convert('RGBA'))[..., 3] if 'A' in im.getbands() else None
    if alpha is not None and (alpha < 250).mean() > 0.05:
        print('transparent background found: skipping the green-screen key')
        im.convert('RGBA').save(cut)
    else:
        print('keying out the green background…')
        subprocess.run([sys.executable, str(here / 'key.py'), str(src), str(cut), *flags], check=True)

    print('exporting images and outline…')
    subprocess.run([sys.executable, str(here / 'export.py'), str(cut)], check=True)

    crop = Image.open(root / 'assets/raw/figure_crop.png')
    W, H = crop.size
    widths = {h: round(W * h / H) for h in HEIGHTS}
    ver = format(int(time.time()), 'x')          # cache-buster: browsers fetch the new figure
    html = (root / 'split.html').read_text()
    html, n = re.subn(r'figure-(\d+)\.webp(?:\?v=\w+)? (\d+)w',
                      lambda m: f'figure-{m[1]}.webp?v={ver} {widths.get(int(m[1]), int(m[2]))}w', html)
    html = re.sub(r'(figure-\d+\.webp)(?:\?v=\w+)?"', rf'\1?v={ver}"', html)
    html = re.sub(r'figure-contour\.js(?:\?v=\w+)?', f'figure-contour.js?v={ver}', html)
    html = re.sub(r'width="\d+" height="\d+"( fetchpriority)', rf'width="{W}" height="{H}"\1', html)
    (root / 'split.html').write_text(html)
    print(f'updated {n} srcset entries in split.html (version {ver})')
    print(f'done: figure {W}×{H} (aspect {W / H:.3f}). Reload the page; the text re-traces her outline.')
    if not 0.2 < W / H < 0.6:
        print('warning: the layout is tuned for a tall, full-length figure (aspect 0.25–0.45).')


if __name__ == '__main__':
    main()
