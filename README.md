# Alpine Black — site redesign

A dark, scroll-driven redesign concept for Alpine Black ceramic coatings: a fast loader, a pinned 3D stage whose scenes travel along the Z axis as you scroll, subtle cursor parallax, glassmorphic cards, and automotive effects (light trails, a scroll-speed tachometer, a swirl-mark before/after slider and water-beading cards).

Plain HTML, CSS and ES modules. No build step and no dependencies.

## Run locally

```bash
python -m http.server 5180
```

Then open http://localhost:5180. ES modules need to be served over HTTP; opening `index.html` straight from disk won't run the scripts.

## Single-file preview

```bash
node tools/build-single.js
```

This writes `dist/alpine-black-preview.html`, the whole site with CSS, JS, images and the hero video inlined, so it opens on a phone without a server. `dist/` is git-ignored.

## Layout

- `index.html`: markup for the loader, nav, the 3D journey scenes and the content sections
- `css/base.css`: tokens, buttons, glass, loader, nav, tachometer
- `css/sections.css`: the 3D stage, scenes and section layouts, with responsive and reduced-motion rules
- `js/main.js`: boot, the loader, and one shared rAF loop with smoothed scroll
- `js/depth.js`: Z-depth scene transitions
- `js/tilt.js`: cursor parallax and card tilt with glare
- `js/car-fx.js`: light trails, tachometer, compare slider, water beads
- `js/ui.js`: menu, FAQ, the record ledger, and quote-form validation (the form doesn't send anything yet)

Imagery, the logo and the hero video come from alpineblackcoatings.com.
