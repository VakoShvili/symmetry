# Symmetry — hero section concept

A hero section concept for beauty-themed sites (aesthetic clinics, skin care, fashion, magazines); don't call it a template (client's request, 2026-12-19). The demo client is a fictional Paris clinic, "Symmetry" (renamed from "Ivoire" → "Ivory" → "Symmetry" on 2026-12-17). The logo is `assets/img/logo.svg`, built by `scripts/logo.py` from Zalando Sans Expanded 500 at .10em tracking: the second M's rising diagonal is extended into one slash, on the same angle, running one cap height above and below the word, with an even cut either side. Its size is set by `--logo` on `.brand` (18px; 14px on phones). Rebuild it with the scratch venv's fontTools/uharfbuzz/shapely. Static HTML/CSS/vanilla JS: no build step, no framework, no dependencies in the browser.

Read `PRODUCT.md` for audience, tone and goals. Keep any new work in that voice: quiet, warm, unhurried, editorial.

## Two versions of the homepage (both are kept on purpose)

| File | Concept | Status |
|---|---|---|
| `index.html` | **Final, approved by the client (2026-12-17), revised the same day.** The photo is cut on one vertical line through her body, and the cut sits exactly on the page's centre line. To the right of the cut, decorative black text recreates her missing half: every line starts at the cut and ends on her outline. Headline at top left (left-aligned, no eyebrow), intro and CTA on the right. | Final. Change only on request. |
| `archive/version-a/index.html` | Version A. The full figure is centred, and headline, intro and lists on both sides trace her silhouette in mixed sizes. | **Archived** (2026-12-17) at the client's request. Don't work on it. |

Below the hero, `index.html` has only the treatments list and the footer (the Approach and Visit/Book sections were removed at the client's request on 2026-12-17; booking links go to the footer, `#contact`). The archived version A still has all the sections, so their styles stay in `site.css`.

## Type

- Silhouette text: Reckless **Condensed S Book** (`wdth` 50, `CNTR` 10, `wght` 300).
- Intro ("Medical skin care…"): 24px on wide screens, 140% line height.
- Serif everywhere: **Reckless VF** ("Standard M Light": `wdth` 100, `CNTR` 50, `wght` 200), set via `--serif`, `--serif-wght` and `--serif-axes` in `site.css`. All Reckless is set at **110% line height** (`--serif-lh`) with **no letter spacing**, including the silhouette text.
- Hero headline: Reckless **Standard XL Light** (`CNTR` 100, `wght` 200). On landing it is the clinic's own, "Wear your years beautifully."; once the motif changes it names the motif's treatment. The first line is kept whole (in a nowrap `<span>`); see "Each treatment's words". Intro ("Medical skin care…"): **Standard M Regular** (`CNTR` 50, `wght` 400). `assets/fonts/reckless-vf-latin.woff2` is a Latin subset of the **TRIAL** font from the client's machine; a web licence from Displaay is needed before shipping.
- Sans: body text is **Zalando Sans** (`--sans`); links, labels, small uppercase titles and the logo are **Zalando Sans Expanded** (`--sans-x`) (OFL, from Google Fonts, self-hosted in `assets/fonts`). It runs wide, so uppercase tracking is .07em and body text is 15px. Jost and Bodoni Moda, from an older version, were deleted on 2026-12-19.
- No italics and no accent colour in headlines: the client called that "really AI".

## Published

- Public repo: https://github.com/VakoShvili/symmetry (branch `main`). GitHub Pages serves `main` at https://vakoshvili.github.io/symmetry/; the homepage is `index.html`, so the base URL serves it directly (2026-12-19). `split.html` and `motifs.html` are redirects to it that keep their query, so old links (`?edit`, `?tune`, `?motif=`) still work.
- The client chose to publish it as a demo **with the trial Reckless font included** (2026-12-17). `assets/raw/` is git-ignored (256 MB of source photos and model outputs).
- Push to `main` to update the site.
- `README.md` (2026-12-19) has the about-me, YouTube link (@vako.shvili), contact (issues, vako@vakoshvili.com), credits and a note that Reckless is a paid font that needs a licence. Keep its font section in step if the way Reckless is shipped changes.
- `LICENSE` is CC BY 4.0 (2026-12-22, was MIT from 2026-12-19; copies taken under MIT stay MIT), copyright Vako Shvili. The README's Licence section excludes the fonts (own licences) and Vako's portrait (`assets/img/vako-*.webp`). The AI-generated figure is covered by CC BY 4.0.
- Commits in this repo use the GitHub noreply address (set in the repo's git config, 2026-12-19); the 25 commits before that carry the personal Gmail address.

## Run it

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open http://localhost:4173/. `.claude/launch.json` has this as the `site` config.

URL flags:
- `?still` turns off the load animations (use it for screenshots and tests).
- `?edit` opens the **outline editor**; see below.
- `?tune` adds the owner's controls to the string settings floater (a "More" tab and "Copy settings"); see below.

## index.html — how the hero works

The homepage file was `split.html` until 2026-12-19, hence the `split-*` asset names; they stay as they are.

The files are `assets/js/split.js` (layout), `assets/css/split.css` (styles) and `assets/js/split-editor.js` (the editor, loaded only with `?edit`).

1. **Photo.** An `<img>` of the cut-out figure is absolutely placed and clipped with `clip-path: inset(...)` at the crop. The crop sits at `data-crop` on `[data-split]`, as a fraction of the figure's width.
2. **Outline.** `SHAPE` in `split.js` is a list of `[height, x]` pairs, both fractions of the figure's bounding box (0 = top or left, 1 = bottom or right). It is the right-hand edge the text must reach, and a Catmull–Rom curve is drawn through the points. **The client drew it in the editor; don't "improve" it without being asked.**
3. **Line slots.** For each line height from crown to hem, the available width runs from the crop (plus a small gap) to the outline at that height.
4. **Line breaking.** A Knuth–Plass-style dynamic programme over the whole article picks every break at once. Light, morpheme-based hyphenation lives in `hyphenate()`. Each line is then justified with word spacing only (no letter spacing), and a measure-and-correct pass makes it land exactly on the outline. A line holding one word can't stretch, so the optimiser penalises those heavily; a few remain at the neck.
5. **Fill guarantee.** The font size is chosen so the article always over-fills her. Every line must be full, or the silhouette breaks. Whatever doesn't fit is simply dropped: the client treats this text as decoration, and there is no continuation column.
6. **Source text.** The article sits in a hidden `[data-article]` div; split.js reads it from there. Paragraphs run on with no pilcrows. The drawn lines are `aria-hidden`.
7. **Headline and CTA.** `[data-head]` and `[data-cta]` are placed beside her when the white space is wide enough (`.is-placed`); otherwise they stack above her, **centred** on the cut (below about 890px; client's request 2026-12-17). Below 860px the nav shows the logo **centred** with Menu at the right.
8. **Black type.** The copper gradient was removed at the client's request; the text is `--ink`.

The main tuning knobs are all in `layout()` in `split.js`:
- Top offset: `top = clamp(vh * 0.065, 50, 64)`, which puts her crown just under the logo (pulled up at the client's request).
- Figure height: `H = mode === 'wide' ? clamp(vh * 1.84, …)`. This value was scaled down 20% at the client's request, so more of her is visible in the first screen.
- Type size: `clamp(Wf * 0.0168, 7.5, 15.5)`. Small type is fine here; the client treats the hero text as decorative.
- Breakpoints: `wide` ≥1080px, `mid` 700–1079px, `narrow` <700px.

## Strings: the hover interaction

Every silhouette line is a guitar string, pinned at the cut and at her outline. Run the cursor across the lines and they vibrate and sound. Inspired by Marina Budarina's "Chimes" (hanging cloth of letters: Verlet springs, gravity tension), turned on its side: tension is horizontal and both ends are tied.

- `assets/js/split-strings.js`: physics, drawing and input. Each line is a 1D wave equation (finite differences, auto substeps). A line at rest is the HTML line from split.js; while it moves it is swapped for an SVG copy whose glyphs sit at positions measured from the HTML line (they match to 0.01px), lifted and tilted by the string. It rebuilds on `split:layout`.
- **Scroll playing (touch screens, 2026-12-17):** phones and tablets have no hover, so there scrolling plays the lines. An invisible pick lies across the screen at `P.pickAt` (0.55 of its height); every line that scrolls past it swings in one smooth arc (peak a little off-centre, varying by line) and sounds its note, in order, so scrolling plays her outline. Strike strength follows scroll speed (`P.scrollStrength`); notes are capped at about 45 a second on flings. `P.scroll` is `touch` (devices without `(hover: hover)`, default), `always` or `off`; `?scroll=` overrides it. A toolbar resize or a jump of more than a screen plays nothing.
- Modes: **push** (default since 2026-12-17: a soft field, as in the reference; each line bends as one curve, away from the cursor) and **pluck** (the cursor catches a line and lets it slip, a fast move strums). A click or tap on a line plucks it. The client's tuned values are in `DEFAULTS` (loose, heavily damped strings, harp tone, minor scale).
- Push used to choose up or down point by point, which left a letter-by-letter zigzag on loose strings. Don't go back to that. A light smoothing of the shape also runs every frame.
- `assets/js/string-sound.js`: three instruments, all synthesised in the browser (no samples), each with its own body EQ, reverb amount and loudness (`TONES`), over a generated room reverb. Pitch follows line length, quantised to a scale: her outline is the melody.
  - **Harp** (the client loves it, don't change its sound): Karplus–Strong.
  - **Music box** and **Xylophone**: modal synthesis (decaying sine partials at the ratios of a steel tine or a wooden bar, plus a pin or mallet click), an octave up (`oct: 12`).
  - **Each motif starts with its own sound** (client's request 2026-12-19), set in `settings` in split-motifs.js:
    - Text: Harp, Minor on F#3, note length 1.2 (`DEFAULTS`).
    - Silk: Music box, Pentatonic on G#2 (`root: 44`), note length as the text.
    - Shimmer: Xylophone, Pentatonic on D4 (`root: 62`; A3 until 2026-12-27), note length 1.45 (about 20% longer).
    - The panel's Pitch shows the root as written; Music box and Xylophone sound an octave above it.
    - A visitor's change stays with the motif it was made on, like Shimmer's brush.
  - Dropped on 2026-12-19: Nylon and Steel, then Piano, Violin and Glass after the client heard them (they are in the commit "Try: six instruments, drop Nylon and Steel" if wanted again). A saved `tone` that no longer exists falls back to harp.
- Volume: `DEFAULTS.volume` (0.4) with a mouse; `DEFAULTS.touchVolume` (0.05) on touch screens (no `(hover: hover)`, 2026-12-18). `START` in split-strings.js holds this device's starting values; the panel's Reset returns to them, and on a touch screen Copy settings writes the slider into `touchVolume`.
- Sound needs one click, tap or key press (browser rule): the first one anywhere on the page turns it on (pointerdown, pointerup, touchend, click or keydown, as phones only count some of these). A mute from a switch lasts for the visit only (`sessionStorage`, `symmetry.sound`).
- **Sound switch**: a speaker-icon button placed beside the strings, in one of four looks (`P.switch`, the panel's "Sound switch", or `?sound=`): `neck` (default: a round glass button in the hollow beside her neck, label on hover; it takes the height between chin and shoulder where it comes closest to her outline with ~12px of air, centred in the hollow; 2026-12-18, it used to sit low and wide on 1440 screens), `crown` (icon and label beside the first lines), `cursor` (a tag that follows the cursor over the text while sound is off, plus an icon-only button at the crown) and `hem` (an outlined pill with a hint under the last line). With a mouse it shows outside the narrow layout; on touch screens (where scrolling plays the lines) it shows in every layout, as `neck` if the look is `cursor`.
- Off with `prefers-reduced-motion`. Disabled for 2.3s while the lines fade in.
- **String settings floater** (`assets/js/split-tune.js`, styles in `split.css` under `.tune`): a glass button with a lyre icon (the client's SVG, `I.lyre` in split-tune.js) at the bottom right. Hover widens it to say "String settings"; a click opens the panel upward (it stays open while the strings are played; × or Escape closes it). It is a playground for visitors: Drawn as at the top, then two tabs (client's request 2026-12-20): **Basic** (with a cursor, Brush/Pluck, plus Pull for pluck; on touch screens, scroll strength; Instrument; Scale and Pitch) and **All settings** (every control, grouped by theme: cursor, scrolling, how they move, instrument, scale, sound switch, with each Basic control kept in its theme; plus **Copy settings**, shown as "Copy" on phones). A control with `basic: true` in `GROUPS` (split-tune.js) shows in Basic. Strum and Reset are in both. When the panel is taller than the window it scrolls inside, with the buttons pinned at its foot; under 480px of height the open panel may rise over the nav. Visitors' changes last until reload. Hidden with `prefers-reduced-motion`.
- With `?tune` the panel saves changes to `localStorage` (`symmetry.strings.v1`, applied only with `?tune`). Copy settings gives JSON to paste over `DEFAULTS` in split-strings.js; then bump its `?v=`.
- Tests: `window.__strings` has `pluck(i, at, amp)`, `strum()`, `tick(ms)` (advances the physics without waiting for frames; the in-app browser throttles them when hidden), `scrollPast(y0, y1, ms)` (as if the pick moved between two stage heights), `scrolling` and `strings`. The in-app browser's `mobile` preset emulates `hover: none`, so scroll playing is on there.

## Motifs: what the strings are drawn as (in production since 2026-12-18)

`index.html` offers three motifs, chosen with the **service buttons** beside her (see below) or under **Drawn as** at the top of the string settings panel (`split-tune.js`): **Text** (the article, the default; its id stays `article`), **Silk** and **Shimmer**. The client keeps all three in production (2026-12-18). `assets/js/motif-switcher.js` keeps the choice in `localStorage` (`symmetry.motif`) and in `?motif=` (dropped again for Text); an inline script in `split.html` applies it before the first layout. Styles are in `assets/css/motifs.css`. `motifs.html`, where they were explored with a tab bar at the bottom, now redirects to the homepage with its query, so old links still open their motif.

- Motifs, in this order: **Text**, **Silk** and **Shimmer**. DNA, Pearls and Glow were dropped at the client's request (2026-12-18), then Keywords and Harp the same day. The keywords layout (`setLinesKW()`, `data-highlights`) is still in `split.js`, unused; the notes below describe it in case it comes back. The canvas motifs are defined in `assets/js/split-motifs.js` (`window.SplitMotifs`); each gives a row pitch, draws on one canvas from the shared string state, and may run idle. The panel's "Drawn as" tile for Silk reads **Lines** (client's request 2026-12-22); the id stays `silk`, and these notes still call it Silk.
- Physics, input (push, pluck, scroll playing), sound and the settings panel are shared with the text through `split-strings.js`. Its rows come from `__split.slotsFor(pitch, opts)`.
- **Keywords** (dropped): phrases from `data-highlights` on `[data-article]` (separated by `|`) are set large, in `setLinesKW()` in `split.js`. Client rules (2026-12-18):
  - pick phrases that mean something ("good skin", "Collagen", "your face still moves the way your friends expect it to"), not filler words like "quiet", "patience", "daylight" or "ourselves";
  - every line of a highlight runs edge to edge, from the cut to her outline. A word alone reaches it through Reckless's width axis (`wdth` 50–150; it may stop up to 4% short); never a word in a box (the old drop cap read as a rectangle);
  - a phrase is about 1.5–1.8× the text, a word or two as large as allowed: **24px at most above the fold**; below the fold and past her hips, a word or two may go to 40px;
  - a highlight that can't meet these rules stays small. At 820×1180 that happens to "Collagen": her waist is wider than the word at 24px.
  - Highlights are heavier strings (`weight`): slower, and a lower note.
- **Crown** (Silk and Shimmer, client's request 2026-12-18): the rows don't start on the outline's flat top. `crown: { drop, depth }` in a motif's `slot` (`CROWN` in split-motifs.js) starts them a little below the top of her hair at the cut, short, widening in a dome until they meet her outline. `__split.edgeFor(opts)` gives that edge at any height; Shimmer keeps every speck inside it.
- **Silk**: the top of her head stays still so its round outline holds; the drape comes in at her brow (two fifths of the way from crown to the narrowest row at her neck) and runs on down (client's request 2026-12-18; it used to start below the neck and the head looked flat). Its ends taper over a fixed distance in px, so neighbouring threads fall together. `smooth: 0.3` on the motif asks `split-strings.js` for rounder bends: more smoothing, a soft ceiling instead of the hard `maxSwing` clamp (a hard clamp flattened bends into shelves), plucks drawn as an arc rather than a triangle, and short rows swing less. The text doesn't use any of this. The extra shape smoothing runs in passes of at most 0.2: one pass above 0.25 flips a point-to-point zigzag instead of flattening it, and on Silk that grew into rows of wiggles after a mouse pass.
- **Shimmer**: particles, not strings. Every speck is on a spring to its home; the cursor is a soft oval field that pushes them out of its way, and they settle back (`hand`, `advance`). A tap blows them outward (`tap`); on touch screens a row the pick passes jumps (`strike`). The rows still sound under the hand, spaced by distance (`noteGap: 32` in its `settings`, client's request 2026-12-27): one note each time the hand has moved 32px (about three rows; sideways counts half) from where the last one sounded, played by the row nearest the cursor, so small moves stay silent. Text and Silk keep `noteGap: 0`, a note at most every 35 ms while the brush touches a row; on Shimmer's wide brush that was a steady 20 notes a second for any movement. Scroll playing on touch screens doesn't use it. Densest at the cut, fading towards her outline, with a faint rim along it so her shape still reads. It starts with its own brush: **size 104** (60% along its slider) and **strength 7.2** (70%), client's request 2026-12-27; it was 112 and 10 before. Silk and Shimmer also start with their own instrument, scale, pitch and (Shimmer) note length; see Strings above. A motif sets such starting values in `settings` (split-motifs.js); `split-strings.js` keeps each motif's values of them apart, so a change on Shimmer doesn't carry over to Text or Silk, Reset goes back to the current motif's start, and `?tune`'s save and Copy settings keep the text's values (`__strings.startFor()`, `textValues`).
- Tests: `__motifs.choose(id)` (the layout follows a frame or two later); `__strings.pause(true)` stops the clock so `tick(ms)` alone moves the strings and the shimmer particles (screenshots of motion); `SplitMotifs.list.shimmer.tap(x, y)` in stage px.

## Service buttons, each treatment's words, and changing motif (2026-12-22)

**Service buttons** (`[data-services]` in `index.html`, inside `.split__cta`, filled by `motif-switcher.js`, styled in `motifs.css`): two buttons named after treatments, as Chimes' side buttons are named after the next countries. They sit in a row **on top of the intro** (client's request; they were at the page's margins first): left-aligned beside her, centred when the CTA stacks above her. Where the column beside her is too narrow for the two side by side (about 1080–1250px wide), the row first tightens (`svc--tight`: smaller icons and gaps; phones at 360px), then the two stack, icons in line (`svc--stack`). `fitServices()` in `motif-switcher.js` decides after each layout, from the widest pair of names, so it doesn't change from one motif to the next. Each motif stands for a treatment (`service` in `split-motifs.js`):
- Text → **Lines & volume**;
- Silk → **Body contouring** (the threads trace her contours);
- Shimmer → **Laser & light**.

The left button shows the previous one (its motif's icon in a glass circle, then its name), the right one the next.

**Each treatment's words**: the headline names the treatment (client's request), and the intro is about it. They live in `index.html` as `<template data-copy="article|silk|shimmer">`, each with `[data-title]` and `[data-intro]`. The page's own markup holds the clinic's words, shown on landing whatever the motif (client's request, 2026-12-22): "Wear your years beautifully." · "Medical skin care, considered injectables and body treatments, planned by doctors who listen first." The first change brings in the treatment's, and the clinic's don't come back.
- "Lines & volume, / with restraint." · "Injectables dosed with restraint, to soften lines rather than freeze them, planned by doctors who listen first."
- "Body contouring / that fits you." · "Non-surgical sculpting and skin tightening, with results that settle in slowly, like a dress made for you."
- "Laser & light, / in good time." · "Pigment, redness and texture, treated with light chosen for your skin and the season, best begun in winter."
- Second lines are kept short so the headline holds two lines down to 1100px.

With the motif, `motif-switcher.js` (`words()`) takes them away and brings the new ones on (`[data-words]` and `[data-words-look]` in `motifs.css`). A word-by-word fold was tried first and dropped. Changing them quickly, at once, drew the eye away from the motif's change (client, 2026-12-22), so two choices were offered in the string settings panel; the client chose, and the panel's controls were removed (2026-12-22). The choices remain in `DEFAULTS` (`P.words`, `P.wordsWhen` in `split-strings.js`) and as `?words=` and `?wordsWhen=` for comparing:
- **how** (`P.words`): **Rise** (out upward, in from below; the default, the client's pick on 2026-12-22), **Wipe** (a soft-edged gradient mask slides across, left to right, the way the sweep runs), **Hard wipe** (the same with no soft edge), **Fade** and **Soft focus** (fades through a blur);
- **when** (`P.wordsWhen`): **With the sweep** (the default, the client's pick: paced by `SplitChange.timing()`, out as the old motif goes, in as the new one finishes coming in), **After the motif** (they stay until the new motif is in, which `split-change.js` announces with a `change:in` event on the hero, then go in about 1.7 s) and **At once** (the first version: 0.5 s out, 0.8 s in, ahead of the motif). Without a change playing (the plain fade) they go at once.
- The timing sits on the headline and intro themselves (`--words-dur`, `--words-lag`), as `split.js` rewrites the style of their boxes at each layout.

When stacked above her, `split.js` (`lockCopyHeights`) gives them the height of their longest version, so the figure doesn't move. Reduced motion and `?still` swap them at once.

**Changing motif** (`assets/js/split-change.js`): the photo never moves; only the motif changes. Tried and dropped on 2026-12-22:
- a photo turntable (the turning photo looked odd);
- Strum;
- for the text: falling letters, writing-in, Drift and Fold;
- for Shimmer: Dandelion seeds and swaying ("no dandelion shapes or leaning"). Pixie dust was dropped, then brought back as a choice (the client is undecided), without its star-shaped glints ("no oversized cross shapes").

Two ways (`P.change` in `split-strings.js`, or `?change=materials|revolve`). The panel offered them, with Shimmer's way out and the words' choices, under **When the motif changes** until the client chose (2026-12-22); those controls were removed, and the choices remain in `DEFAULTS` and the URL flags:
- **Its own way** (`materials`, the default): a sweep runs along every row from the cut to her outline, crown first. The old motif leaves its own way as the sweep passes, and **the new one follows right behind, so the two never overlap** (client: the Silk to Shimmer change is the model). Between Silk and Shimmer there is no gap: they meet at the sweep's edge. Between Text and Silk, either way, a hairline: no gap in time, but a space of 4px between their edges (the old one's edge runs 4px past her outline, the new one's keeps 4px behind it). None was tried first, then 140 ms, which was too much ("tiny, like 4px"): a gap in time widens as the sweep speeds up, a space stays the same. Out of Shimmer and from Text to Shimmer, a longer gap shows the old motif's vanishing edge. The sweep is measured from her outline (`field()`), so every motif is passed at the same x at the same moment. Measuring it against each motif's own row length let Silk's shorter crown rows run into the text: the overlap the client spotted.
  - **Silk**: each thread shrinks along its own path towards her outline.
  - **Shimmer**, two ways (`P.shimmerChange`, or `?shimmer=breeze|pixie`):
    - **Breeze**: the specks let go and drift straight up and to the right as plain dust, fast (1.5 s sweep, about 1 s each in the air), fading. A 550 ms gap shows its vanishing edge before the next motif.
    - **Pixie dust** (the default, the client's pick on 2026-12-22): a puff blown off a palm streams away to the right, fast, then slowing, swirling as it spreads, its gold glitter flickering as round specks (no star crosses).
    - Anything still in the air fades as the new motif comes near it (`roomFor`).
  - **Text**, **reveal wipe** (as GSAP's mask reveals): each line is wiped away from the cut by a hard edge running with the sweep, and wiped on behind it when the text arrives. It is drawn line by line on a layer of its own (`wipeText`). A 22px soft edge (`FEATHER`) was dropped: the fade on the letters distracted (client, 2026-12-22); `FEATHER` above 0 brings it back.
  - A canvas motif arriving is revealed on the page (`__strings.revealWith(fn)`); new text is drawn on the change's canvas until it is whole.
  - The way out is drawn on a 2D canvas over the hero, from the old motif's own strings (`leave(c, S, env)` in `split-motifs.js`, with `env.q(s)`, `env.since(s, u)`, `env.room(x, y)`) or from a picture of the text.
- **Revolve**: each row is a band round her from the cut to her outline. The old motif rolls round her side out of sight, and the new one comes round from behind the cut (WebGL, pictures of both motifs).

While a change plays, `[data-changing]` on the hero says which: the strings can't be played and the sound switch hides. Picks during a change wait, and only the last one plays; a pick while Shimmer's dust is still floating starts at once and clears it. Falls back to the plain fade with reduced motion, without WebGL, with the hero off screen, or before the text's picture is ready. `?still` and `?edit` never animate a change.
- **Knobs** (top of `split-change.js`), by the motif leaving:
  - `SWEEP` (Text 1600 ms, Silk 1500, Shimmer 1500 either way);
  - `GAP` (Text 260, Silk 0, Shimmer 550 for Breeze, 520 for Pixie dust), and `PAIR` for a pair, a gap in ms and a space in px (Text to Silk and Silk to Text: 0 ms, 4px);
  - `LINGER` (Shimmer 1400 for Breeze, 1800 for Pixie dust);
  - `LAG` 0.45 (crown first) and `REV` for Revolve.
  - `FEATHER` 0 (the text wipe's hard edge).
  - The breeze's and the pixie dust's speed and direction are in Shimmer's `leave()`.
- **Text picture**: an SVG of the measured glyph positions with Reckless embedded as a data URL, made at idle after each layout. It is smoothed as the page is (`-webkit-font-smoothing: antialiased`, from `site.css`); without that macOS drew it about 20% heavier, so the text thickened the moment a change began.
- **Tests:**
  - `__change.hold(ms)` and `resume()` stop a change (or the floating dust) at a moment; play a change with `__motifs.choose(id, dir)` and hold it at once;
  - the words can be held by setting `data-words="out|in"` and `data-words-look` on `[data-head]` and `[data-cta]` and pausing the animations of `.split__title` and `.split__intro`; a held change also holds "After the motif" (it waits for `change:in`);
  - `__change.disable()` forces the fallback.
  - A hidden in-app browser runs about 1 frame a second, so judge timing only with the pane in view.

## Phones (the narrow layout, under 700px; client's request 2026-12-22)

- Order: headline, figure, then the intro and buttons (`.split` becomes a flex column and the CTA is `order: 1`).
- The two motif buttons leave the CTA for the page's sides, level with her face (`--svc-y`, set in `split.js`), name under the icon (`motifs.css`). `fitServices()` does nothing here.
- No string settings button (`split.css`), so visitors can't change the settings on a phone.

## Glass floaters (credits and string settings)

Both are clear white glass (`.credit.glass, .tune.glass` in `site.css`; plain `.glass` is a light grey version with a white sheen, kept in case it's wanted). Closed, the string settings button takes the neck sound button's shadow, as the open card's long one vanishes under a 44px button. They sit as far from the sides as from the bottom on the homepage: `left`/`right` are `var(--fx)`, `bottom` is `var(--fb)` (16px on phones, about 26px at 1440), and `split.css` sets `:root { --fx: var(--fb) }`. The page content, nav and headline keep the wider side margin `--m` (`clamp(16px, 4.4vw, 64px)`, about 63px at 1440), so the headline lines up with the nav links (2026-12-18; a brief try with `--m` equal to `--fb` was undone). In `site.css` `--fx` defaults to `--m`, so the archived version A keeps its floaters in line with its nav. `split.js` reads `--m` from CSS through a probe element, so change it in CSS only. Under 860px only one can be open at a time (`data-floater` on `<html>`); under 560px the credits pill drops "Read more".

**Credits** (bottom left): a glass pill ("Made by Vako Shvili · Read more"). It opens into a card on hover, click or keyboard (`site.js`), with Vako's portrait (`assets/img/vako-portrait-*.webp`, `vako-avatar-*.webp`, from `~/Documents/Profile Photos/Vako Avatar.png`), "Hey, I'm Vako!" and credits: Marina Budarina's Chimes, strings physics "inspired by Liam Egan", and Reckless by Displaay (the logo-idea credit was removed on 2026-12-19). Black-and-white portraits were tried on 2026-12-19; the client kept the colour photo. The card's text is the client's (2026-12-22); its tutorial link goes to the channel (youtube.com/@vako.shvili) until the video's own URL is known.

## The outline editor (index.html?edit)

The editor overlays a red line along the outline and a blue line at the crop:
- **Drag** a point to move it; the text reflows live.
- **Click** the line to add a point.
- **Right-click** a point to delete it.
- **Drag** the blue handle to move the crop.
- **Undo** and **Reset** are in the panel.

Edits are saved in the browser's `localStorage` under the key `ivoire.split.shape.v2`. They apply only while `?edit` is on. **Copy shape** produces JSON like `{"crop":…,"shape":[[h,x],…]}`.

To make a shape permanent:
1. Paste the `shape` values into `SHAPE` in `split.js`.
2. Set `data-crop` in `index.html` to the `crop` value.
3. Bump `split.js?v=` in `index.html`.

If the photo is ever replaced with one framed differently, the shape's fractions no longer match. Fit `x_new = a·x_old + b` (plus a small height offset) by comparing the old and new `figure-contour.js` outlines, then transform `SHAPE` and the crop. That was done once already; the old contour is in `assets/raw/backup-v1/`.

## The photo pipeline

- **Current figure (2026-12-17, later):** `assets/raw/take-4.png`, a single-pass Gemini nano-banana-3 re-render with native alpha (the client picked it). `swap.py` saved it as `assets/raw/cut_full.png`, the source of `figure-*.webp`. It is AI-generated, so the figure is under the repo's licence (CC BY 4.0); only the portrait (`vako-*.webp`) is excluded (2026-12-19). `SHAPE` was refitted to it, and the crop then moved 10px (at 1440) further into her (`data-crop` 0.5481). The previous figure is in `assets/raw/backup-v3/`. `split.js` honours an optional `data-shape` attribute for preview pages.
- **Previous figure:** `assets/raw/u_gpt-image-2.6-flare_a.png`, 2336×3504 with a real alpha channel, made by OpenAI `gpt-image-2.6-flare` (images/edits, `background: transparent`, quality high) from `w_nb3_1.png`. Take B is beside it. The client asked for the model itself to return transparency, with no cutout of our own. Gemini nano-banana-3 does return alpha when the prompt asks for it; `gpt-image-2` refuses transparency; `gpt-image-2.6-sunburst` leaves a grey haze round the hair. The API caps output at about 8.3 MP (long edge ≤ 3840). `SHAPE` and `data-crop` were remapped to it (x_new = 1.148·x_old − 0.115, h + 0.004). The previous figure and contour are in `assets/raw/backup-v2/`.
- **Source of the earlier figures:** `assets/raw/user_ref.jpg`, the photo the client supplied (not used by the current figure).
- **Background removal:** Nano Banana 3 (`gemini-nano-banana-3`) re-rendered the photo on pure white (`assets/raw/w_nb3_1.png`; `w_nb3_2.png` is an alternative).
  - `scripts/matte_white.py` turns that into a transparent PNG: alpha comes from distance-to-white, and colour is un-mixed from white so hair strands stay natural.
  - The client asked for this route because the earlier green-screen key (`scripts/key.py`) made the hair look choppy. **Don't go back to green keying.**
- **Swap:** `python3 scripts/swap.py <transparent.png> --no-grade` exports `assets/img/figure-{1200,1800,2600,3600}.webp` and `assets/js/figure-contour.js`, and updates the srcset, version stamps and img size in `index.html`. If the framing changes, remap `SHAPE` and `data-crop` too (see above).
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

Assets are linked with `?v=…`, and the in-app browser caches hard. After editing `split.js`, `split.css` or the figure, bump the version in `index.html` (and in the two preview pages while they exist).

## Testing checklist

Do this after any change to the hero:
- Screenshot `index.html?still` (or `/?still`) at 1440×900, 1024×768, 820×1180, 390×844 and 360×740.
- Check that every line in the silhouette is full and that its right edge follows the outline smoothly.
- Check for no horizontal page scroll: `document.documentElement.scrollWidth === innerWidth`.
- Check that the headline and CTA don't overlap the photo or the text.
- `window.__split` exposes the layout state for checks: `lines` (each with text, width and spacing), `fs`, `lh`, `Wf`, `H`, `x`, `top`, `crop`.
- Look at the animated load once without `?still`.

## Open items and next steps

- The client approved the split homepage (now `index.html`) as final on 2026-12-17: photo, outline, scale, copper type, headline and CTA. Treat any further change as a new request.
- The neck section of the client's outline is very narrow, so a few lines there hold a single word and look ragged. Ask before changing the shape. Options:
  - shorter words at the start of the article;
  - a smaller minimum line width.
- The hero text is decorative placeholder copy ("In good light"); the client said they'll think about content later.
- **Font swap after the video (client's plan, 2026-12-19):** Reckless stays while the YouTube tutorial is recorded. Once the video is published, replace it with **Noto Serif Display** (Google Fonts, OFL), self-hosted like Zalando Sans. Then remove the Reckless file, its preload in `index.html` and the README's Reckless section, and update the credits (README and the credits card).
