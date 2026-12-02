# Rhythm: one common unit for every pattern on a border

Follows the roadmap in `docs/building-blocks-review.md` (review §2 "Bands don't share a rhythm", to-do 3). Agreed with the user on 2026-12-02.

## Why

Each band picks its own spacing today and stretches it to fit its own side. On the default border the repeats are 6.9, 20.0, 40.8 and 8.6 px, so beads, twists and dots drift past each other and never line up.

The user: *"I would like the patterns to have proportional spacing so that they can be shifted at a common unit and always line up on top, below or between each other."* And: *"it is something that should be shared throughout the entire border design pattern system."*

The user looked at three mockups (`.superpowers/brainstorm/…/rhythm.html`: today's drift; a common unit with everything lined up on top; the same with the dots shifted half a unit into the eyes of the twist). They chose the shifted one: *"C is visually more appealing because it hints at an illusion of random."* The aim, then, is ordered underneath and loose on the surface, with things sitting in each other's gaps.

## Goals

1. **One unit per border.** Every repeating thing on a border has a spacing that is a multiple of half that unit. As a result, any two patterns line up: each one's elements land on, or exactly halfway between, the other's.
2. **Every pattern kind uses it:**
   - tile patterns (`MOTIFS`: dots, beads, florets, meander and so on);
   - Shapes bands;
   - rope (its bar pitch);
   - the plait's weave and the vine's waves;
   - Strands (their period, so their crossings);
   - the Wave and Swag paths a band rides on (`pathAlong`, `cusps`);
   - the bottom frieze;
   - the center card's ornament divider.
3. **A shift per band: On or Between.** On puts an element on the middle of the side. Between puts the middle of the side halfway between two elements, which is a shift of half the band's own spacing. The band's elements then sit in the gaps of the bands beside it (mockup C, where dots one unit apart moved half a unit). The generator picks shifts that give C's staggered look.
4. **Lined up from the middle of each side.** The grid is centred on each side's midpoint, so the two halves of a side mirror each other, as pieces already do. On an arched top, the middle is the apex.
5. **A whole number of units per side.** The unit stretches slightly from side to side so each side holds a whole number of units, as tiles stretch now. All bands on one side share that side's stretched unit exactly, so they line up across bands within 1 px (the review's test).
6. **Saved and ready-made borders move to the unit.** The user: *"everything should move to the common unit."* Old specs are migrated in `cleanSpec` to the nearest spacing and draw slightly differently. They must still look like themselves: the same elements, colours, widths and roughly the same spacing.

## Non-goals

- **Drop caps.** Shelved (roadmap item 4).
- **Corners that turn the motif** (a mitre, or a meander turning the corner). Still left for later.
- **New pattern kinds.** This changes spacing only.
- **Free spacing.** No continuous spacing slider survives where it would break the grid.

## Anti-goals

- **Anything that fails to line up.** If two bands on a side are both patterned, their elements fall on or exactly between each other's, on every side, every card shape and every frame mode.
- **Broken drawing from the new spacing.** Strands' limits (`clampStrand`), rope's minimum curve and the shapes' "never crowd" rule still hold. Where a limit can't be met at a spacing, the limit wins by stepping to the next allowed spacing, not by leaving the grid.
- **Slower drawing.** The designer stays responsive while sliders move.
- **Changing text layout.** Spacing never moves text.

## How it works

### The unit
- One length `p` per border, in units of `u`, from `Border.SCALE`. It's the same on all three cards of a set (they share `u`), so side cards and the center card keep the same pace.
- Per side, `p` stretches to `p_side = len_mid / round(len_mid / p)`. Here `len_mid` is the side's length along a reference line, so every band on that side uses the same `p_side`.
  - **Reference line:** the builder picks one, such as the border's midline or the innermost band's centreline.
  - **Constraint:** the stretch is shared by every band on the side, so bands at other insets don't restretch independently.
- **Arched tops:** bands on an arch are concentric (`topY`), so they line up by angle, not by length. The arch's unit is an angle, and each band's tile length on the arch scales with its radius, like spokes. Each straight part of the side (left and right, up to the springing) has its own `p_side` as above.

### A band's spacing
- **Spacing:** the distance between two identical elements, as a multiple of `p`, from ¼, ½, 1, 1½, 2, 3 and 4. *(My call: the user spoke of ½, 1, 2 and 3. The extra steps 1½ and 4 help old patterns map closely. ¼ was added while planning, for fine patterns on narrow bands. Everything still lands on a quarter-unit grid.)*
- **A pattern never overlaps itself.** Each pattern has a smallest tile, as a fraction of its band's width. When a band is widened past what its spacing allows, drawing steps up to the next spacing that fits. Cleaning keeps the spacing as set, as for strands. *(Added while planning.)*
- **Shift:** On or Between. A band with spacing `s` places elements at `middle + (k + shift) · s` for whole `k`, with shift 0 (On) or ½ (Between). Both are symmetric about the middle. Between on a ½-unit band lands on quarter units, which is still exactly between its neighbours' elements. *(My call: shifting by half a unit regardless of spacing would make a side lopsided for spacings other than 1.)*
- **What "spacing" means per kind:**
  - Tile and Shapes bands: the tile length.
  - Rope: the bar pitch, in whole bars per unit or units per bar.
  - Plait: the weave period.
  - Vine (scroll): the wave period.
  - Strands: the period P, so their crossings fall on the grid.
  - Wave and Swag paths: the path's period. The element riding the path keeps its own spacing.
- **Alternating patterns** (second shape, every other turned, zigzag, florets' two colours) repeat every 2 tiles. Shapes bands' `fit` rule, which keeps both ends of a side matching, becomes "the pattern is symmetric about the side's middle".

### Ends of a side and corners
- **Centred, easing into the corners.** Tiles sit exactly on the grid through the middle of a side. Over the last two tiles at each corner end, the spacing eases by up to a quarter, so whole tiles end exactly at the corner square, as they do today. There's no gap at corner "None". *(Changed while planning. A gap of up to a whole tile looked worse than a slight ease, and paths need the same ease so their curves meet at the corners.)*
- **Paths at the corners:** rope, plait, vine and strands are on the grid through the middle and ease over their last two periods, so each side ends at the same point in the curve and neighbouring sides meet, as they do now.

### Pieces and cuts
- **Bands keep the grid through a piece.** When a piece is set to "stop and curl", the tiles under it are left out. The runs either side are no longer refitted to their own whole counts (today's `runsOf` + `runTiles` refit), so the bands still line up on both sides of the piece.
- **Piece position** steps in half units. A piece sits on the grid, so it lines up with the bands' elements. *(My call. It keeps Position as a slider, just stepped.)*

### Generator
- `genBorder` picks each band's spacing from the allowed set and alternates shifts so neighbouring patterned bands are usually Between each other (mockup C).
- Every seed's output changes. The colour-role tests still pass, because colours are unaffected.

### Designer
- **Each patterned band gets:**
  - **Spacing:** a stepped choice, ½ to 4 units (sentence-case labels, no maths, for example "Close" … "Wide" at the ends);
  - **Shift:** "On" / "Between".
- **Sliders that set spacing today** are replaced by Spacing or stepped onto the grid: Density on dots, beads, vine and Shapes; Waves on Wave and Swag paths; Crossings on Strands. The builder decides which, keeping the strands' reach behaviour (`reachSlider`) working. Wave height, size, complexity and loops are unaffected.
- **No new control for the unit itself.** *(My call. A border-level "Pace" control could come later. The unit comes from the scale.)*

### Specs
- **New band fields:** `space` (in units, from the set above) and `shift` (`'on'` or `'between'`). The border gets nothing new unless the unit is stored, which the builder may decide.
- **Migration:** `period`, `density`, rope pitch and `strand.cross` change meaning or are replaced. `cleanSpec` maps an old band to the spacing nearest what it drew before, at its old width, and sets `shift` from the band's index (alternating), so old multi-band borders get the C look.
  - **Spec version:** bump to `v: 2` with a v1 → v2 migration in `cleanSpec`, as `border-designer-followups.md` ("A spec v2 path") asks. v1 fields aren't silently replaced with defaults.
  - **Ready-made borders** (`Border.BUILTIN`, `STRAND_BANDS`, `SHAPE_BANDS`) are rewritten with explicit `space` and `shift`, tuned to look as good as now.

## Constraints

From DESIGN.md and the earlier designs:
- **Files:** no build, classic scripts, runs from `file://`. Border code goes in `border.js`, the designer in `designer.js`.
- **Sizes:** from `Border.SCALE` or fractions of the band width or `u`. Never a loose pixel value.
- **Loading:** every spec passes through `cleanSpec`.
- **Copy:** sentence case, plain words, no maths terms ("unit" is fine; "frieze group", "period" aren't).
- **Tests (`node test.js`):**
  - on the default border and every ready-made one, element positions across bands on each side fall on the quarter-unit grid, centred on the middle, within 1 px;
  - each side's tiles are symmetric about its middle;
  - Between moves a band by exactly half its spacing, and stays symmetric about the middle;
  - an arched top lines up by angle;
  - a v1 spec migrates to v2 and draws without errors;
  - strands still pass their existing limit tests at every allowed spacing.
- **DESIGN.md:** add a "Rhythm" entry to the Borders section: one unit per border, spacing in half units, On or Between, centred on each side's middle, leftovers at the corners, pieces on the grid.

## Left to the builder

- The unit's value (a `SCALE` step, or a fraction of the widest patterned band) and whether it's stored in the spec. It must make today's patterns map to nearby spacings.
- The reference line for each side's stretch.
- How each path kind maps "spacing" onto its own geometry (rope bars, plait weave, vine waves, strand period), within "falls on the grid".
- Which of today's sliders become Spacing and which become stepped.
- Exact migration numbers and the tuned ready-made borders.
- How the arch's angular unit meets the straight parts at the springing.
- **The plan is split in two** (decided while planning). Part 1: the unit, tile and Shapes bands, the frieze, the divider, pieces, migration, the generator and the designer controls for those. Part 2: paths (Wave and Swag), rope, plait, vine and strands. Until Part 2, path bands draw as today.
