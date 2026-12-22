# Product

Status: drafted from the brief, without the init interview. Lines marked *(inferred)* are assumptions to confirm.

## What it is

A hero section concept for beauty-themed sites: aesthetic clinics, skin care, fashion and magazines. The demo content is a fictional Paris aesthetic clinic, "Symmetry".

## Platform

Static web: HTML, CSS and vanilla JS. No build step and no framework.

## Signature

A magazine spread. A front-facing woman in an ivory draped gown stands in the centre of a white page, and the text on both sides traces her silhouette line by line. The inner edge of each column follows her outline; the outer edge is straight.

## Audience

- Designers and developers building beauty and fashion sites, looking for a hero idea *(inferred)*.
- Their visitors: mostly women 30–60 considering aesthetic treatment, who read on phones as often as on desktop *(inferred)*.

## Goals

- The first screen looks like an editorial page, not a clinic website.
- Every word stays readable at every viewport. No text ever touches the figure.
- The main action is "Book a consultation".

## Tone

Quiet, warm, unhurried. Medical credibility without clinical coldness; no promises of youth.

## Surfaces

| Surface | Mode | Notes |
|---|---|---|
| Homepage, final (`index.html`) | Persuade | Cropped photo + article in the shape of her other half, then treatments, approach, booking and visit |
| Homepage, version A (`archive/version-a/index.html`) | Persuade | Full figure with text tracing both sides; archived |

## Constraints

- The hero figure is `assets/raw/take-4.png` (saved by `swap.py` as `assets/raw/cut_full.png`, from which the `figure-*.webp` files are exported): a single-pass Gemini Nano Banana 3 render with native transparency. It is AI-generated, so it is released with the code under CC BY 4.0 (since 2026-12-22). `user_ref.jpg` and `w_nb3_1.png` belong to earlier figures and are not used.
- To swap the image, run `python3 scripts/swap.py <image>` from the project root. It takes a green-screen photo or a transparent PNG, and the text re-traces the new outline automatically. Tested with a side profile and a front pose with arms at her sides.
- Demo content (names, address, copy) is fictional and must be replaced.
