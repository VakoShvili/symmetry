"""Build the SYMMETRY wordmark (assets/img/logo.svg) from Zalando Sans Expanded.

The second M's rising diagonal is replaced by one long slash on the same line,
running as far above the cap height as below the baseline, with an even cut
either side of it. Units are font units (1000/em); at 18px the cap height is 12.9px.
Needs fontTools, brotli, uharfbuzz, shapely.  Run:  python scripts/logo.py
"""
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import RecordingPen
from shapely.geometry import Polygon
from shapely import affinity
import io

TEXT, WGHT, TRACK = 'SYMMETRY', 500, 100        # tracking in units (.10em)
CAP = 714
OVER = CAP * 1.0                                 # slash runs one cap height past top and bottom
SLASH = 0.7                                      # slash weight as a share of the M's diagonal stroke
GAP = 70                                         # white cut either side of the slash (horizontal)

f = TTFont('assets/fonts/zalando-sans-expanded-latin.woff2')
font = instantiateVariableFont(f, {'wght': WGHT}); font.flavor = None
buf = io.BytesIO(); font.save(buf); data = buf.getvalue()
hbf = hb.Font(hb.Face(data)); b = hb.Buffer(); b.add_str(TEXT); b.guess_segment_properties()
hb.shape(hbf, b, {'kern': True})
gs = font.getGlyphSet(); order = font.getGlyphOrder()

TOP = CAP + OVER
def flip(x, y): return (x, TOP - y)              # font y-up -> svg y-down

# the M's rising diagonal, measured from its outline (inner and outer edges, averaged)
K = ((760.655 - 477.597) / (714 - 75.718) + (841.803 - 557.466) / 629.824) / 2   # dx/dy
cx_mid = ((477.597 + K * (357 - 75.718)) + (557.466 + K * 357)) / 2               # centre x at half cap
HW = ((557.466 + K * 357) - (477.597 + K * (357 - 75.718))) / 2                   # half the stroke, horizontal

paths, x, m_seen = [], 0, 0
for info, pos in zip(b.glyph_infos, b.glyph_positions):
    name = order[info.codepoint]; ox = x + pos.x_offset
    if TEXT[info.cluster] == 'M': m_seen += 1
    if TEXT[info.cluster] == 'M' and m_seen == 2:
        rec = RecordingPen(); gs[name].draw(rec)
        pts = [p[0] for op, p in rec.value if op in ('moveTo', 'lineTo')]
        M = Polygon(pts).buffer(0)
        line_x = lambda y: cx_mid + K * (y - CAP / 2)
        def band(hw, y0, y1):
            return Polygon([(line_x(y0) - hw, y0), (line_x(y0) + hw, y0), (line_x(y1) + hw, y1), (line_x(y1) - hw, y1)])
        rest = M.difference(band(HW * SLASH + GAP, -OVER - 10, CAP + OVER + 10))
        slash = band(HW * SLASH, -OVER, CAP + OVER)
        for poly in list(getattr(rest, 'geoms', [rest])) + [slash]:
            poly = affinity.translate(poly, ox, 0)
            c = [flip(px, py) for px, py in poly.exterior.coords[:-1]]
            paths.append('M' + 'L'.join(f'{px:.1f} {py:.1f}' for px, py in c) + 'Z')
    else:
        pen = SVGPathPen(gs); gs[name].draw(TransformPen(pen, (1, 0, 0, -1, ox, TOP)))
        paths.append(pen.getCommands())
    x += pos.x_advance + TRACK
W = x - TRACK
# trim left/right side bearings so the mark sits flush
from fontTools.pens.boundsPen import BoundsPen
bp = BoundsPen(gs); gs[order[b.glyph_infos[0].codepoint]].draw(bp); L = bp.bounds[0]
bp = BoundsPen(gs); last = order[b.glyph_infos[-1].codepoint]; gs[last].draw(bp)
R = W - (font['hmtx'][last][0] - bp.bounds[2])
H = TOP + OVER
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{L:.0f} 0 {R - L:.0f} {H:.0f}" '
       f'width="{(R - L) / 1000 * 18:.1f}" height="{H / 1000 * 18:.1f}" fill="currentColor" role="img" aria-label="Symmetry">'
       f'<title>Symmetry</title><path d="{" ".join(paths)}"/></svg>\n')
open('assets/img/logo.svg', 'w').write(svg)
print('viewBox', L, R - L, H, 'size at 18px', round((R - L) / 1000 * 18, 1), round(H / 1000 * 18, 1), 'K', round(K, 4))
