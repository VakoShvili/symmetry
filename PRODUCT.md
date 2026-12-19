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

- The hero figure comes from the photo the client chose (`assets/raw/user_ref.jpg`). Nano Banana 3 re-rendered it on pure white (`assets/raw/w_nb3_1.png`) and `scripts/matte_white.py` cut it out. Confirm the rights to the source photo before using it commercially.
- To swap the image, run `python3 scripts/swap.py <image>` from the project root. It takes a green-screen photo or a transparent PNG, and the text re-traces the new outline automatically. Tested with a side profile and a front pose with arms at her sides.
- Demo content (names, address, copy) is fictional and must be replaced.
