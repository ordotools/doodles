# Colour: a palette generator that shuffles, locks and reads pictures

Project 2 of 4 in the roadmap in `docs/building-blocks-review.md`. Agreed with the user on 2026-12-01.

## Why

The user's own words: *"I just wished that I could cycle through a bunch of colors and hope I find one that looks right."* Right now there are five hand-picked palettes and nothing else. The first need is speed: press, look, press again.

Cycling only works if what comes up is worth looking at. Today it often isn't. The review (§4) found that **19% of generated bands** have a motif under 1.5:1 contrast against its ground, so the motif nearly disappears, and **25% of neighbouring grounds** are under 1.3:1 apart, so two bands merge into one. This happens because `genBorder` hands out colour roles at random and `complement()` looks only at hue. So the same project also has to give colours their roles by lightness, or a generator would just produce more of the same problem.

## Goals

1. **Shuffle.** One press makes a new palette, and the preview recolours straight away. Every palette it makes follows the lightness rules below.
2. **Lock.** Lock one or more swatches, and later shuffles keep them and build the rest to fit.
3. **From a picture.** Choose an image that is already on the set's cards (a side-card image or a centerpiece), and shuffles then draw their colours from that picture.
4. **Colour roles by lightness**, for every palette, built-in or generated: a band's motif stands out from its ground, and neighbouring grounds don't merge. The review's scan becomes a test.
5. **The rubric red stays put.** The user: rubric red "is a typography thing that should be separate". Changing the palette never changes the red text.

## Non-goals

- **A shared or saved library of palettes.** The user wants one later ("a common library that others can use so that all the good designs are sharable"), but for now a generated palette belongs to **this set only**.
- Uploading a picture just to take colours from it. Only images already on the cards are used.
- Pattern symmetry, corners and drop-cap generation. These are projects 3 and 4.
- Re-tuning the five built-in palettes. They keep their colours (see "Built-in palettes").

## Anti-goals

- **A shuffle that gives an unusable palette.** If you regularly have to skip palettes because a band vanished or two bands merged, cycling is no fun and the feature has failed.
- **Changing an existing set's text colours on load.** A saved set keeps its red and its text ink, even when they came from one of the old palettes (see "Moving the rubric red"). Borders don't change on load either: `sanitize` keeps a set's stored spec (`app.js:77`) and rebuilds from the seed only for very old sets with no spec. A generated border gets the new, lightness-based colour roles only when its palette changes or it is regenerated. The user accepted older generated borders recolouring on 2026-12-01, so a set that has no spec may recolour too.
- **Slow cycling.** A press has to feel instant. Drawing the side card's border at preview size takes about 6–10 ms today, so this is about not adding slow work around it.
- **Garish colours.** *(My call; the user didn't raise it.)* Generated colours stay in a pigment-and-print range of chroma, so the cards still look like chromolithographs or illumination, not screen graphics.

## The colour modal

The user chose layout **B** from the mockups: a card preview on the left, with the controls in a plain panel beside it.

**Opening it:** a **"New palette…"** tile after the five built-in palettes in the sidebar's Colours row. The same tile appears in the border designer's colour tiles. *(Both my calls.)*

**Left: the preview.** A card drawn with the set's real border spec, its paper colour and its shape, at modal size. Inside: sample text in the set's body font, with a drop cap in the set's drop-cap style, a red ℣. and † in the rubric red, and a title line. Every shuffle, lock or picture choice redraws it.

**Right: the controls, top to bottom.**
- **Shuffle**, which the space bar also triggers (except while a text field has focus).
- **Six swatches:** primary, secondary, accent, dark, light, gold. Each has a lock toggle. Clicking the swatch itself opens the native colour picker (`<input type="color">`). Choosing a colour there sets that slot and locks it. *(My call.)*
- **Recent:** small chips of the palettes made during this visit to the modal, newest last. Clicking one brings it back, with its locks as they are now. *(The count is the builder's call; about 8.)*
- **From picture:** thumbnails of the images on the set's cards (`usedImages()` in `app.js`), plus an "Any colours" choice that is selected by default. Choosing a thumbnail makes later shuffles draw from that image until "Any colours" is chosen again. With no images on the cards, the row says so and shows only "Any colours".
- **Cancel** and **Use these colours.**

**Opening state:** the swatches show the set's current palette, with nothing locked, so you can lock a colour you already like and shuffle round it.

**Use** puts the palette on the set as its "Custom" palette, as **one undo step** for the whole visit. **Cancel** (or Escape) leaves the set exactly as it was. Shuffles inside the modal never touch the undo history.

## The generator

One function makes every palette: `genPalette(seed, { locks, source })`. In it, `locks` maps slots to fixed colours, and `source` is null or a list of colours taken from a picture. Shuffle, lock and picture are all just different inputs to it. It's pure and seeded, like `genBorder`, so it can be tested in Node.

It works in **OKLCH** (perceptual lightness L, chroma C, hue h). Small, exact OKLab ↔ sRGB conversions go in `art.js`, next to the palettes. No new dependency.

**What a palette must contain.** This is the same shape as today: five colours (0 primary, 1 secondary, 2 accent, 3 dark, 4 light), plus `gold`, `rule` and `ink` (for keylines).

**The rules every generated palette meets** (these are the point of the generator):
- **Lightness steps:** dark is clearly dark, light is clearly light, and primary, secondary and accent sit in the middle. The middle three are far enough apart in L that any two of them can sit next to each other as grounds without merging. The builder chooses the exact steps and tunes them by eye. They must leave the tests below passable.
- **Gold** reads as gold: a warm yellow hue with moderate lightness and chroma, varied a little from palette to palette.
- **`rule`** is a darkened version of the dark slot. **`ink`** is near-black, tinted very slightly toward the palette's hue.
- **Chroma** is capped (see the anti-goals).
- **Every colour** is inside the sRGB gamut, reached by lowering chroma, not by clipping channels.

**Harmony** *(the builder's call on details):* a seeded choice of base hue and one of a few hue layouts (close neighbours, complementary, split complementary, triad), then the lightness steps applied.

**Locks.** A locked slot keeps its exact colour. If a primary, secondary or accent is locked, the base hue comes from it. The other slots are generated around the locks. Lightness checks treat locked colours as fixed. If a locked colour breaks a rule (say, a very light colour locked as "dark"), the generator respects the lock anyway and keeps the remaining slots legal. The user chose that colour.

**From a picture.**
- Downscale the image onto a canvas (about 64 × 64), cluster its pixels in OKLab (k-means or median cut, the builder's call) and keep about **8 candidate colours**. *(My call; the roadmap left this open.)*
- Each shuffle picks hues and chromas from those candidates for the five colour slots, then moves their lightness onto the required steps. The colours keep the picture's character, and the palette still follows the rules.
- Gold is still generated, nudged toward the picture's warmest candidate.
- Extraction runs once per image per modal visit. The canvas work happens in the browser. The cluster step is pure and testable.

## Colour roles by lightness (all palettes)

This changes how colours are given out, not how many colours there are.

- **`genBorder`** stops shuffling colour roles uniformly. It ranks the palette's slots (0–5 and paper, 9) by OKLab L and assigns roles by rank:
  - a band's motif colour is far enough in lightness from its ground;
  - neighbouring bands' grounds alternate lighter and darker;
  - gold goes next to or onto a dark ground where possible.

  Seeded choice remains among the colours that are allowed, so borders still vary. Band picks, band seeds and the painted extras keep their separate random streams, as now.

  Ranking needs the colours, so it becomes `genBorder(seed, richness, pal)`. When the palette changes (a built-in tile, Use in the modal) and the set's border is `origin: 'generated'`, the spec is generated again with the new palette, as a richness change already does (`app.js:802`). Designed, saved and ready-made borders keep their slots as the user chose them. *(My call.)*
- **`complement()`** (the designer's "Complement" button) weighs lightness as well as hue, so it never returns a colour that vanishes against the band.
- **Tests** in `test.js`, over seeds 0–199 at richness 0.8 in each of the five built-in palettes, plus generated palettes from a range of seeds (with and without a fake picture source):
  - no band's main motif colour is under **1.5:1** WCAG contrast against its ground;
  - no two neighbouring grounds are under **1.3:1**.

  Red and black repeats colours (slots 0 = 3 and 1 = 2). The test also applies to it, using paper and the light slot to make up the difference. If a built-in palette really can't pass, the fix goes in its role assignment, not by dropping the test for that palette.

## Moving the rubric red

- The red that rubrics, titles, subtitles, notes, the ℣. and the cross use, and the red in the "plain" and "filigree" drop caps, becomes a **typography setting**: `type.red`, shown in the sidebar's Type section next to the rubric font.
- It's a short list of reds, so it stays within the "short list of good choices" promise: the five reds the built-in palettes use today, labelled by name. Requiem's brown counts as one of them. *(My call.)* The default is today's default, Chromolith's `#cf5f36`, so a new set looks the same as before.
- **Old sets:** a set saved before this change has no `type.red`. On load it takes the rubric of the palette it was saved with, so it opens looking exactly as before.
- **Text ink** moves with it. *(My call; the user didn't object.)* Body text uses a fixed near-black `type.ink` default, not the palette's `ink`. The palette's `ink` is now only for keylines and ornament. An old set takes its palette's `ink` on load, like the red, so nothing changes.
- The palette tiles stop showing a rubric swatch.

## Where a custom palette lives

- `state.border.palette` gains the value `'custom'`. The colours live in `state.border.custom`: `{ colors: [5 hex], gold, rule, ink }`. Both go through `sanitize`: the enum gets `'custom'`, and each colour is checked against the existing `#rrggbb` regex. If any colour is missing or bad, the palette falls back to Chromolith.
- One helper, `palOf(state)`, returns the active palette object, built-in or custom, and replaces the `PALETTES[state.border.palette]` lookups in `app.js` and `designer.js`.
- **Caches** that are keyed by palette name today (`borderCache`, `dcCache`, the designer previews, and the image-style cache at `app.js:543`) must use the palette's colours in the key when it's custom. Otherwise two different custom palettes would share pictures.
- The set file carries `border.custom`, so the palette opens on another computer.
- **Saved borders:** a border saved while a custom palette is active records the custom colours in its spec, so it can bring them back. `cleanSpec` accepts an optional `custom` object and checks it in the same way. Specs stay `v: 1`. The field is optional, and old specs don't have it. *(My call.)*
- "Custom" shows as a sixth tile, with its swatches, once a set has one. Choosing a built-in palette afterwards keeps the custom colours in state, so the tile can switch back.

## Built-in palettes

They keep their hex values, so nothing that exists today changes colour. They get the same OKLCH treatment through the role ranking above. The review's idea of refitting them to fixed lightness steps is dropped for now.

## Left to the builder

- Exact lightness steps, chroma cap, harmony layouts and gold range, tuned by eye against the mockup and the tests.
- The clustering method and the candidate count (about 8).
- The modal's exact styling. It should match the workshop look in DESIGN.md: quiet green-grey, so the card is the loud thing.
- How large the preview is and which sample text it shows, as long as it shows the border, a drop cap, body text and the red.
- Whether to drop wobble and grain from the preview to keep shuffling instant.
- The number of chips in Recent.

## Done when

- Shuffle, lock, colour picker, Recent and From picture all work in the modal, and Use and Cancel behave as described, with one undo step.
- The two lightness tests pass in `node test.js`, for built-in and generated palettes.
- A set saved before the change keeps its red and ink, and a designed or saved border in it opens unchanged.
- The red never changes with the palette.
- DESIGN.md's Palettes section and the roadmap in the review are updated, and `TODO.md` gets "A shared library of palettes and borders" under Ideas.
