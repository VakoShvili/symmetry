# Symmetry — editorial homepage template

A homepage template for beauty clinics, aesthetic clinics, fashion retail and fashion magazines. The demo client is a fictional Paris clinic, "Symmetry" (renamed from "Ivoire" → "Ivory" → "Symmetry" on 2026-12-17). The logo is `assets/img/logo.svg`, built by `scripts/logo.py` from Zalando Sans Expanded 500 at .10em tracking: the second M's rising diagonal is extended into one slash, on the same angle, running one cap height above and below the word, with an even cut either side. Its size is set by `--logo` on `.brand` (18px; 14px on phones). Rebuild it with the scratch venv's fontTools/uharfbuzz/shapely. Static HTML/CSS/vanilla JS: no build step, no framework, no dependencies in the browser.

Read `PRODUCT.md` for audience, tone and goals. Keep any new work in that voice: quiet, warm, unhurried, editorial.

## Two versions of the homepage (both are kept on purpose)

| File | Concept | Status |
|---|---|---|
| `split.html` | **Final, approved by the client (2026-12-17), revised the same day.** The photo is cut on one vertical line through her body, and the cut sits exactly on the page's centre line. To the right of the cut, decorative black text recreates her missing half: every line starts at the cut and ends on her outline. Headline at top left (left-aligned, no eyebrow), intro and CTA on the right. | Final. Change only on request. |
| `archive/version-a/index.html` | Version A. The full figure is centred, and headline, intro and lists on both sides trace her silhouette in mixed sizes. | **Archived** (2026-12-17) at the client's request. Don't work on it. |

Below the hero, the pages share the same sections (treatments, approach, booking form and visit, footer) and the same `site.css` / `site.js`.

## Type

- Silhouette text: Reckless **Condensed S Book** (`wdth` 50, `CNTR` 10, `wght` 300).
- Intro ("Medical skin care…"): 24px on wide screens, 140% line height.
- Serif everywhere: **Reckless VF** ("Standard M Light": `wdth` 100, `CNTR` 50, `wght` 200), set via `--serif`, `--serif-wght` and `--serif-axes` in `site.css`. All Reckless is set at **110% line height** (`--serif-lh`) with **no letter spacing**, including the silhouette text.
- Hero headline: Reckless **Standard XL Light** (`CNTR` 100, `wght` 200), with "Wear your years" kept on the first line. Intro ("Medical skin care…"): **Standard M Regular** (`CNTR` 50, `wght` 400). `assets/fonts/reckless-vf-latin.woff2` is a Latin subset of the **TRIAL** font from the client's machine; a web licence from Displaay is needed before shipping.
- Sans: body text is **Zalando Sans** (`--sans`); links, labels, small uppercase titles and the logo are **Zalando Sans Expanded** (`--sans-x`) (OFL, from Google Fonts, self-hosted in `assets/fonts`). It runs wide, so uppercase tracking is .07em and body text is 15px. Jost and Bodoni Moda are no longer used.
- No italics and no accent colour in headlines: the client called that "really AI".

## Published

- Public repo: https://github.com/VolkerShmuley/symmetry-template (branch `main`). GitHub Pages serves `main` at https://volkershmuley.github.io/symmetry-template/; `index.html` redirects to `split.html`.
- The client chose to publish it as a demo **with the trial Reckless font included** (2026-12-17). `assets/raw/` is git-ignored (256 MB of source photos and model outputs).
- Push to `main` to update the site.

## Run it

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open http://localhost:4173/split.html. `.claude/launch.json` has this as the `site` config.

URL flags:
- `?still` turns off the load animations (use it for screenshots and tests).
- `?edit` opens the **outline editor**; see below.

## split.html — how the hero works

The files are `assets/js/split.js` (layout), `assets/css/split.css` (styles) and `assets/js/split-editor.js` (the editor, loaded only with `?edit`).

1. **Photo.** An `<img>` of the cut-out figure is absolutely placed and clipped with `clip-path: inset(...)` at the crop. The crop sits at `data-crop` on `[data-split]`, as a fraction of the figure's width.
2. **Outline.** `SHAPE` in `split.js` is a list of `[height, x]` pairs, both fractions of the figure's bounding box (0 = top or left, 1 = bottom or right). It is the right-hand edge the text must reach, and a Catmull–Rom curve is drawn through the points. **The client drew it in the editor; don't "improve" it without being asked.**
3. **Line slots.** For each line height from crown to hem, the available width runs from the crop (plus a small gap) to the outline at that height.
4. **Line breaking.** A Knuth–Plass-style dynamic programme over the whole article picks every break at once. Light, morpheme-based hyphenation lives in `hyphenate()`. Each line is then justified with word spacing only (no letter spacing), and a measure-and-correct pass makes it land exactly on the outline. A line holding one word can't stretch, so the optimiser penalises those heavily; a few remain at the neck.
5. **Fill guarantee.** The font size is chosen so the article always over-fills her. Every line must be full, or the silhouette breaks. Whatever doesn't fit is simply dropped: the client treats this text as decoration, and there is no continuation column.
6. **Source text.** The article sits in a hidden `[data-article]` div; split.js reads it from there. Paragraphs run on with no pilcrows. The drawn lines are `aria-hidden`.
7. **Headline and CTA.** `[data-head]` and `[data-cta]` are placed beside her when the white space is wide enough (`.is-placed`); otherwise they stack above her (phones).
8. **Black type.** The copper gradient was removed at the client's request; the text is `--ink`.

The main tuning knobs are all in `layout()` in `split.js`:
- Top offset: `top = clamp(vh * 0.065, 50, 64)`, which puts her crown just under the logo (pulled up at the client's request).
- Figure height: `H = mode === 'wide' ? clamp(vh * 1.84, …)`. This value was scaled down 20% at the client's request, so more of her is visible in the first screen.
- Type size: `clamp(Wf * 0.0168, 7.5, 15.5)`. Small type is fine here; the client treats the hero text as decorative.
- Breakpoints: `wide` ≥1080px, `mid` 700–1079px, `narrow` <700px.

## The outline editor (split.html?edit)

The editor overlays a red line along the outline and a blue line at the crop:
- **Drag** a point to move it; the text reflows live.
- **Click** the line to add a point.
- **Right-click** a point to delete it.
- **Drag** the blue handle to move the crop.
- **Undo** and **Reset** are in the panel.

Edits are saved in the browser's `localStorage` under the key `ivoire.split.shape.v2`. They apply only while `?edit` is on. **Copy shape** produces JSON like `{"crop":…,"shape":[[h,x],…]}`.

To make a shape permanent:
1. Paste the `shape` values into `SHAPE` in `split.js`.
2. Set `data-crop` in `split.html` to the `crop` value.
3. Bump `split.js?v=` in `split.html`.

If the photo is ever replaced with one framed differently, the shape's fractions no longer match. Fit `x_new = a·x_old + b` (plus a small height offset) by comparing the old and new `figure-contour.js` outlines, then transform `SHAPE` and the crop. That was done once already; the old contour is in `assets/raw/backup-v1/`.

## The photo pipeline

- **Current figure (2026-12-17, later):** `assets/raw/take-4.png`, a single-pass Gemini nano-banana-3 re-render with native alpha (the client picked it). `SHAPE` was refitted to it, and the crop then moved 10px (at 1440) further into her (`data-crop` 0.5481). The previous figure is in `assets/raw/backup-v3/`. `split.js` honours an optional `data-shape` attribute for preview pages.
- **Previous figure:** `assets/raw/u_gpt-image-2.6-flare_a.png`, 2336×3504 with a real alpha channel, made by OpenAI `gpt-image-2.6-flare` (images/edits, `background: transparent`, quality high) from `w_nb3_1.png`. Take B is beside it. The client asked for the model itself to return transparency, with no cutout of our own. Gemini nano-banana-3 does return alpha when the prompt asks for it; `gpt-image-2` refuses transparency; `gpt-image-2.6-sunburst` leaves a grey haze round the hair. The API caps output at about 8.3 MP (long edge ≤ 3840). `SHAPE` and `data-crop` were remapped to it (x_new = 1.148·x_old − 0.115, h + 0.004). The previous figure and contour are in `assets/raw/backup-v2/`.
- **Source:** `assets/raw/user_ref.jpg`, the photo the client supplied.
- **Background removal:** Nano Banana 3 (`gemini-nano-banana-3`) re-rendered the photo on pure white (`assets/raw/w_nb3_1.png`; `w_nb3_2.png` is an alternative).
  - `scripts/matte_white.py` turns that into a transparent PNG: alpha comes from distance-to-white, and colour is un-mixed from white so hair strands stay natural.
  - The client asked for this route because the earlier green-screen key (`scripts/key.py`) made the hair look choppy. **Don't go back to green keying.**
- **Swap:** `python3 scripts/swap.py <transparent.png> --no-grade` exports `assets/img/figure-{1200,1800,2600,3600}.webp` and `assets/js/figure-contour.js`, and updates the srcset, version stamps and img size in `split.html`. If the framing changes, remap `SHAPE` and `data-crop` too (see above).
- **Hair and eye fix (2026-12-17):** the client found the hair edge ragged and the eye odd (the original's lashes stick out past her profile).
  - Stitching patches from separate masked model passes into one photo looked like "a frankenstein": each patch had its own render and light. **Don't composite model patches into the face.**
  - What we do instead is a single pass: the whole live figure goes to `gpt-image-2.6-flare` (images/edits, `background: transparent`, 2336×3504, quality high) with one prompt that fixes the hair and the eye together. Three takes are in `assets/raw/take-{1,2,3}.png`.
  - For each take, the client's `SHAPE` and crop were refitted from the live contour (fit error 0.006–0.012).
  - To adopt take N: run `swap.py assets/raw/take-N.png --no-grade`, paste that page's `data-shape` into `SHAPE`, set `data-crop`, then delete the take pages and `assets/img/take-*`.
  - Take 4 is `gemini-nano-banana-3` in one pass, also with **native transparency**. Gemini returns a real RGBA PNG when the prompt asks for a transparent background, with no extra config. (An earlier note here said Gemini can't do alpha; that was wrong.)
  - The Gemini hair retouch from the earlier attempt is kept in `assets/raw/hair_gemini.png`.
- **Generating or editing images:** `scripts/gen.py --model gemini-nano-banana-3 --ref <img> --prompt "…" --aspect 2:3 --size 4K --out out.png`.
  - It reads `GEMINI_API_KEY` from the environment. Never print the key or write it to a file.
- **Backups:** `assets/raw/backup-v1/` holds the previous figure (green-keyed) and its contour.

## Cache busting

Assets are linked with `?v=…`, and the in-app browser caches hard. After editing `split.js`, `split.css` or the figure, bump the version in `split.html` (and in the two preview pages while they exist).

## Testing checklist

Do this after any change to the hero:
- Screenshot `split.html?still` at 1440×900, 1024×768, 820×1180, 390×844 and 360×740.
- Check that every line in the silhouette is full and that its right edge follows the outline smoothly.
- Check for no horizontal page scroll: `document.documentElement.scrollWidth === innerWidth`.
- Check that the headline and CTA don't overlap the photo or the text.
- `window.__split` exposes the layout state for checks: `lines` (each with text, width and spacing), `fs`, `lh`, `Wf`, `H`, `x`, `top`, `crop`.
- Look at the animated load once without `?still`.

## Open items and next steps

- The client approved `split.html` as final on 2026-12-17: photo, outline, scale, copper type, headline and CTA. Treat any further change as a new request.
- The neck section of the client's outline is very narrow, so a few lines there hold a single word and look ragged. Ask before changing the shape. Options:
  - shorter words at the start of the article;
  - a smaller minimum line width.
- The hero text is decorative placeholder copy ("In good light"); the client said they'll think about content later.
