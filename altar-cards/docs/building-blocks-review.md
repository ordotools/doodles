# Building blocks review

Reviewed 2026-12-01, at `0a6d7af`. The goal: an editor whose elements and functions work as building blocks for altar cards, with maths choosing sizes, rhythms and colours so the pieces look as if they belong together.

Border-specific bugs already in `docs/border-designer-followups.md` aren't repeated here.

## Verdict

**The border half is most of the way there. The rest of the card isn't yet.**

- A border is already put together from parts: a JSON spec, one renderer, and three kinds of element (a tile repeated along a side, an element that follows a path, a piece placed at a point). That's a good grammar.
- The maths in place is the right kind: whole-number repeats, concentric insets, and analytic crossings. It's why the rope, plait and vine look good.
- What's missing is a **shared proportion system**. Nearly every size is its own hand-tuned constant. Parts fit because someone tuned them one at a time, not because they come from one measure. So a new element or a user's change can fall out of harmony.
- The blocks are **closed**. A new motif means new SVG code. The designer can only pick from the list, and initials, the frame, the column arch and the type scale don't use the border's blocks, units or colour slots.

## Strengths

- **The spec is the border.** `cleanSpec` makes any input drawable, palette slots let one design work in any palette, and the generator, ready-made borders and designer all produce the same spec.
- **A small, clear set of element kinds:**
  - tiles via `Art.along`, used by `MOTIFS` and `motifRing`
  - path elements via `pathOne`: rope, plait, scroll
  - pieces via `pieceSVG`: boss, rosette, medallion, cartouche

  Each kind is a function of (length, width, colours, index), so it already has the shape a building block needs.
- **Maths that already makes things fit:**
  - `along` stretches each tile so a whole number fit on each side: no half tiles at the corners.
  - `pathAlong` gives every side a whole number of waves, so curves end at the corners.
  - `topY` insets share arc centres, so arched bands are truly concentric and never pinch.
  - `ropePieces` makes neighbouring pieces share their cut lines, so a bend gets trapezoids with no gaps or pile-ups.
  - `plaitCrossings` solves the crossings in closed form (n_i − n_j ∝ cos(…)), so over and under alternate exactly.
  - `scrollGeom` builds the vine's curls as logarithmic spirals, each shrinking to ¼ of its radius.
  - `u = 0.5 × H` scales ornament the same way on all three cards.
- **Determinism.** Seeded `rng`, with separate streams for band picks, band seeds and painted extras, so the same seed gives the same border and small changes don't reshuffle everything.
- **Guardrails, not a blank canvas.** The bands' total width is capped at 0.2u, busyness notes name what to change, and nothing overhangs into the text.
- **Tests for the geometry** in `node test.js` (passing). The rendering is also fast enough to stay usable (`svgImg`, `holdOld`).

## Shortcomings

### 1. No proportion system: sizes are separate constants
These are measured independently and don't come from one another:

| What | Value | Where |
|---|---|---|
| Outer margin before the first band | 0.03u | `borderSVG`, `bandsInset` |
| Text inset inside the border | 0.04u | `faceSVG` |
| Column gutter | 0.035H (= 0.07u) | `geometry` |
| Frieze height | 0.075u | `borderSVG`, `piecePlaces` |
| Divider width | 0.022–0.032u | `dividerSVG` |
| Band widths (designer) | any value in 0.012–0.09u | `cleanBand` |
| Band widths (generator) | 0.016, 0.02, 0.032, 0.05, 0.06 | `genBorder` |
| Column ratio | 1 : 1.15 : 1 | `Art.columns` |
| Pointed arch / low arch | R = 0.8W / rise 0.2W | `topY` |
| Motif tile lengths | 0.5, 0.9, 1, 1.05, 1.1, 1.3, 1.7, 1.8 × w | `MOTIFS` |
| Type scale | 2.3, 1.42, 1.35, 0.78, 0.76 em | `style.css` `.b-*` |

### 2. Bands don't share a rhythm
Each band picks its own tile length and stretches it to fit its own side. On the default border (seed 11, side card), the repeats per band are 6.9, 20.0, 40.8 and 8.6 px. The ratios are 2.9, 2.04 and 0.21, so beads, twists and scallops never line up across bands. Every corner starts each band at an arbitrary point in its repeat.

### 3. Corners are covered, not solved
Blocks, bosses, rosettes and capitals hide where the sides meet. Corner "None" shows the collisions. A meander or chevron never turns the corner, and the swags on neighbouring sides end apart (see the follow-ups).

### 4. Colours are picked at random, ignoring lightness
`genBorder` shuffles colour roles uniformly. A scan of 200 seeds × 5 palettes at richness 0.8 found:
- **519 of 2,780 bands (19%)** have a motif with less than 1.5:1 contrast against its ground, so it nearly vanishes.
- **307 of 1,220 pairs of neighbouring grounds (25%)** are under 1.3:1 apart, so two bands merge into one.

`complement()` compares hue only and ignores lightness. Palettes are hand-picked hex values, and Red and black repeats colours (slots 0 = 3 and 1 = 2), so some pairs are identical.

### 5. The set of elements is closed
- Motifs are hand-written SVG inside `MOTIFS`. The designer can choose among them but can't make one from smaller parts.
- `size` does nothing except on rope and plait, and `density` only on dots, beads and the vine.
- The rosette always has 8 petals. A piece's symmetry isn't a parameter.

### 6. The card face isn't built from the same blocks
- **Initials** (`Art.dropCap`) use a fixed 100-unit box, read colours straight from `pal.colors[i]` instead of slots, and scatter dots, curls and florets by uniform randomness. Uniform scatter clumps and leaves holes, so these read less "designed" than the borders.
- **Other geometry:** `columnArch`, `frameSVG` and the type scale each have their own constants (see the table).
- **Text** auto-fits by shrinking. It isn't placed on a baseline grid related to the border, so the space between the last line and the bottom band is whatever is left over.

## To do

In order. Each item makes the next one easier.

1. **One table of proportions.** Gather the constants from §1 into a single named table in `border.js`, built from one base step and one ratio (see the ideas). The look stays the same at first, but later changes happen in one place.
2. **Band widths on a scale.** Snap band widths to steps of that scale. The designer's Width slider then moves through steps (Narrow → Wide) rather than continuous values. `cleanSpec` rounds old specs to the nearest step.
3. **A shared repeat per border.** Choose one base repeat `p` per border. Give each band a tile of `p × a/b` for small whole numbers (½, 1, 2, 3), then choose the tile count per side so every band's count divides evenly (see the ideas). Add a test that repeats across bands line up within 1 px.
4. **Colour roles by lightness.** Rank a palette's slots by lightness (OKLab L) and assign roles by rank:
   - a motif's main colour is at least *x* lightness steps from its ground;
   - neighbouring grounds alternate light and dark.

   `complement()` should weigh lightness as well as hue. Turn the scan above into a test: no generated band below 1.5:1, no neighbouring grounds below 1.3:1.
5. **Corners as part of the motif.** Let a motif say how it turns a corner:
   - a mitre: clip both sides on the 45° diagonal and mirror;
   - a corner cell: a square the band's width, holding a piece with fourfold symmetry;
   - a true turn, for the meander and chevron.

   Corner "None" should then look intentional.
6. **Initials in the same system.** Move to palette slots, reuse `paint`/`strand` for keylines and shading, and replace uniform scatter with an even but organic one (see phyllotaxis below). Use the card's `u`, not a fixed 100-unit box.
7. **Type on the same ratio.** Derive title, subtitle and note sizes from the body size and the scale's ratio. Snap the text inset so the text block is a whole number of lines high.
8. **Then open the set of elements**, using frieze groups (below), so new motifs come from data instead of code.

## Ideas: maths that makes things fit

### Proportion
- **One ratio, chosen like a palette.** Offer a short list: *Fifth* 2:3, *Octave* 1:2, *√2* (the A-paper ratio, so it matches the sheet), and *Golden* φ ≈ 1.618. Every size is `base × ratio^k`: band widths, margins, gutter, frieze, type sizes. One choice re-proportions the whole card, and the user still can't make it ugly. This fits the "short list of good choices" promise in DESIGN.md.
- **The column ratio already has a name:** 1.15 ≈ 2/√3 (1.1547), the ratio of an equilateral triangle's side to its height. Write it as that, or tie it to the chosen ratio.
- **Base `u` on the shorter side,** or on √(W·H), so tall or wide cards keep sensible borders. This also fixes the narrow-card follow-up.

### Rhythm
- **A shared repeat by search.** For a card, choose the tile length `t` that minimises the worst stretch over all four sides and all bands (`t_k = t × a_k/b_k`). With repeats in small whole-number ratios (1:2:3), the bands line up at every common multiple, like harmonics. The search is a small loop over whole numbers per side.
- **Harmonic bands:** inner bands at the base repeat, outer ones at 2× or 3×. Fine detail sits next to the text, broad rhythm on the outside, the way antique cards are built.
- **Richer wave profiles:** add a second harmonic to `pathAlong`, `a·sin(nθ) + b·sin(2nθ)`. Small `b` gives ogee and lobed curves while keeping a whole number of waves per side.

### Symmetry
- **Frieze groups for bands.** There are exactly seven ways a strip pattern can repeat: translation, glide reflection, vertical mirror, horizontal mirror, half turn, and combinations. Define a motif as a small *cell* (a few shapes) plus one of the seven groups. Twelve cells × seven groups gives dozens of motifs, all regular by construction, and the designer can offer "Repeat: plain / mirrored / alternating / turned" as tiles.
- **Rosette groups for pieces.** Make n-fold symmetry a parameter of boss, rosette and medallion (n in {4, 5, 6, 8, 12}, with or without mirrors). Corner pieces want 4- or 8-fold symmetry. A piece on a band could take n from the band's tile count, so the two agree.
- **Knotwork from a grid.** A plait generalises to knotwork: lay a grid along the band, mark breaks, and trace the strands with alternating over/under. It turns corners naturally and comes from a few integers, much as `plaitCrossings` already does.

### Colour
- **OKLCH palettes.** Store each palette as a hue family with fixed lightness steps. Then "contrast between ground and motif" and "alternate light and dark" become simple rules on L, and harmonies (complementary, split, triad) are hue rotations at equal perceived lightness. The five hand-picked palettes can be refitted to this without changing how they look much.
- **Gold as its own value step.** Gilt reads best against a dark ground. Make "gold sits next to a dark slot" a generator rule.

### Organic but ordered
- **Phyllotaxis for scatter.** Place point *i* at angle i × 137.5° (the golden angle) and radius ∝ √i. Points spread evenly with no clumps but don't look like a grid. Use it for the dots in illuminated initials, florets, and seeded grounds.
- **Low-discrepancy jitter** (a Halton sequence) for hand wobble and foxing positions: even coverage without visible repeats.
- **Epicycloid and spirograph rosettes:** one formula, `(R−r)` and `r` in a whole-number ratio, gives closed petal curves with exact n-fold symmetry. Good for medallions and the centre of initials.
- **Superellipses** (|x|ⁿ + |y|ⁿ = 1) for cartouches and medallion rims, so a piece moves smoothly between round and square to match the card's shape.

## Roadmap

Agreed with the user on 2026-12-01. There are four projects, done in order, each in its own chat. A project with a design goes straight to planning. The others start by talking it through, beginning from the decisions recorded here.

### 1. Proportions: built
Design: `docs/superpowers/specs/2026-12-01-proportions-design.md`.
- The √2 matched set is the default: two framed and matted side cards, side by side, exactly cover the framed and matted center card.
- Custom sizes remain as a toggle, for antique frames.
- One √2 scale for band widths, margins, gutter, frieze and type sizes.

### 2. Colour: built
Design: `docs/superpowers/specs/2026-12-01-colour-design.md`. Plan: `docs/superpowers/plans/2026-12-01-colour.md`. The decisions below were the starting point. Generated palettes belong to one set for now, and a shared library comes later.

Decided before the design:
- Palettes on a perceptual scale (OKLCH), so contrast and light–dark alternation become rules.
- Colour roles assigned by lightness, so a motif stands out from its ground and neighbouring bands don't merge. Use the 19% / 25% scan above as tests.
- `complement()` weighs lightness as well as hue.
- **A "new palette" button** that generates a palette.
- **A palette from a picture:** from an uploaded image, or from an image already on one of the cards.

Open: how generated palettes are named, saved and shared alongside the five built-in ones, and how many colours to pull from a picture.

### 3. Pattern and piece symmetry: designed; parts 1–3 built
Design: `docs/superpowers/specs/2026-12-01-symmetry-design.md`. Part 1 (shape library and pieces) plan: `docs/superpowers/plans/2026-12-01-symmetry-part1-pieces.md`, built. Part 2 (bands built from shapes) plan: `docs/superpowers/plans/2026-12-01-symmetry-part2-shape-bands.md`, built. Part 3 (twisted strands) plan: `docs/superpowers/plans/2026-12-01-symmetry-part3-strands.md`, built. The starting points were:
- Bands as a small cell plus one of the seven strip repeats (frieze groups), offered as tiles such as plain, mirrored, alternating and turned.
- Pieces with 4-, 5-, 6-, 8- or 12-fold symmetry, with or without mirrors. Corner pieces take 4- or 8-fold symmetry.
- Corners handled by the motif (mitre, corner cell or true turn), not just covered.

### 4. Drop caps: shelved, rough plan below
Talked through on 2026-12-02. The user: *"they just look bland and don't really look like traditional dropcaps with traditional shapes, geometries, etc. maybe we are going about it the wrong way."* Golden-angle spacing and palette slots alone wouldn't fix that, so the "minimum now" list is folded into one larger project, shelved until the user picks it up.

**The idea (the user's):** a pattern and the letter, combined. Not random decoration scattered round a letter.

**Rough plan.** Not yet a design. Start with brainstorming, beginning from these:
- **No font conversion needed.** SVG can use the `<text>` letter as a `clipPath` or `mask`. That gives the three basic moves:
  - **pattern inside the letter:** a pattern clipped to the letter, such as a gold letter filled with diaper work;
  - **letter cut out of the pattern:** a square ground of vine scroll or tracery, with the letter solid in front;
  - **pattern that follows the letter:** dots or penwork tracing the outline a little way off, like Insular red dotting. This needs the letter's shape. Draw it onto a hidden canvas and measure it, building a distance field from the pixels. No new library, and it works from `file://` because fonts don't taint a canvas. Wait until the font has loaded (`document.fonts.load`).
- **Traditional types to aim at,** each built from the moves above:
  - a gold letter on a blue or red ground with white tracery;
  - a puzzle initial, the letter split into two colours;
  - a vine growing through the letter's open spaces;
  - penwork flourishes hugging the letter;
  - a Lombardic letter with red dotting.
- **Patterns come from the border's blocks:** library shapes, Shapes bands, strands and the vine, drawn with `paint`/`strand`. Initials and borders then match.
- **The earlier list still applies:**
  - palette slots and lightness rules for colours, not `pal.colors[i]`;
  - golden-angle (phyllotaxis) spacing wherever things are scattered;
  - the card's `u` instead of a fixed 100-unit box;
  - epicycloid rosettes.
- **Watch:**
  - Initials are inline SVG today (`art.js` `dropCap`). If one ever goes through `svgImg` as an `<img>`, its webfont won't load inside it, so the letter would need to be a path by then.
  - `carveInitials` pins initials in arches. Keep the box square.
  - Shape count: a ground pattern in every initial on three cards adds up.
- **Open, for the user:** which traditional types come first, and which drop caps they have in mind (from a missal, a book).

### 5. Rhythm: designed; Part 1 and Part 2 built
Design: `docs/superpowers/specs/2026-12-02-rhythm-design.md`. Part 1 (the unit, tile and Shapes bands, frieze, divider, pieces, designer) plan: `docs/superpowers/plans/2026-12-02-rhythm-part1-tiles.md`. Part 2 (path bands on the unit: Spacing, Shift and Waves) plan: `docs/superpowers/plans/2026-12-02-rhythm-part2-paths.md`. Both built. The user: *"I would like the patterns to have proportional spacing so that they can be shifted at a common unit and always line up on top, below or between each other."*

### 6. Corner loops: designed and built
Design: `docs/superpowers/specs/2026-12-02-corner-loops-design.md`. Plan: `docs/superpowers/plans/2026-12-02-corner-loops.md`. The user: *"I think all of them just don't join up, especially the ropes."* Path bands now run as one ring, looping (or knotting) at the corners, with smooth bends where there's no room. Left for later: strands acting independently at a corner, the loop weaving round the outer bands, and clean corners for repeating-pattern bands.

## How these were measured

The contrast and repeat numbers come from a throwaway script that loads `art.js` and `border.js` in Node. It runs `genBorder(seed, 0.8)` over seeds 0–199 in every palette and computes WCAG relative luminance contrast. Item 4 above should turn it into asserts in `test.js`.
