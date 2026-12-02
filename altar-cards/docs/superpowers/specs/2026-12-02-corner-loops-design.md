# Corner loops: path bands that run unbroken round the corners

Follows the roadmap in `docs/building-blocks-review.md` (review §3 "Corners are covered, not solved", to-do 5). Agreed with the user on 2026-12-02.

## Why

Every band stops at the corners today. A block, boss or rosette hides the join. The path bands show this worst. The user: *"I think all of them just don't join up, especially the ropes. That would be the biggest win."* Their screenshot showed a rope whose two sides butt into each other at the corner, and a strands band whose strands end bluntly short of it.

The user's picture of the fix is a flourish corner: lines that loop and cross where the sides meet. *"There should be some sort of looping interaction."*

In the mockups (`.superpowers/brainstorm/…/corner-joins.html` and `corner-complexity.html`), the user compared a plain bend, a corner loop and crossing curls. They chose **the corner loop**: *"B is the closest, as long as it looks like one continuous loop."* They then confirmed **varying complexity** with the two-step sketch: one loop, then a loop with a curl on each side. *"Yes. That is what I mean."*

## Goals

1. **Path bands run as one continuous band round each corner.** Path bands are rope, plait, scroll (vine) and strands, on any curve (Straight, Wave, Swag). Nowhere can you see where one side's drawing ends and the next begins: not at a corner, and not anywhere else round the ring.
2. **The corner is a loop.** The band runs past the corner, swings out in a loop and crosses itself where the two sides meet (mockup B). The loop is symmetric about the corner's diagonal.
3. **The pattern carries through.** The rope's twist, the plait's weave, the strands' crossings and the vine's curls and leaves run on unbroken round the loop, at the same pace as along the sides.
4. **Complexity in steps.** Each path band has a corner setting:
   - **Off:** no loop, the band stops at the corner as it does today;
   - **1, Loop:** one loop;
   - **2, Knot:** the loop, plus a small curl on each side just before the corner. That gives three lobes, like a corner knot (sketch 2).
5. **On by default.** Existing saved borders, the ready-made borders and generated borders all loop without anyone turning it on. The user: *"they should stitch by themselves."*
6. **The loop lies on top.** Where the loop swings out over bands outside it, it's drawn over them. The user: *"it should lie on top."*
7. **The corner piece stays.** A block, boss, rosette or library shape on the corner stays where it is, over the loop's crossing. To see the bare loop, set the corner to None. The user: *"that corner piece should stay there, or the user can remove it himself."*

## Non-goals

- **Strands that act independently at the corner**, such as one strand looping outward and the other inward. The user: *"that is more complex and probably better for another day."*
- **The loop weaving round the outer bands** instead of lying on top. The user: *"later we may do a fancy 'loop around'."*
- **Repeating-pattern bands** (dots, beads, meander, chevrons, Shapes and the other `MOTIFS`). They keep today's corners. The rhythm work already eases their spacing into the corners. A mitre or a turning meander is still for later.
- **Corner loops on the frieze or the divider.** Both are straight runs with no corners.
- **A per-corner setting.** One setting per band applies to all of its corners.

## Anti-goals

- **A visible seam.** A gap, a blunt end, a jump in the twist or a change of pace anywhere round the ring means the work isn't done.
- **A loop under the mat.** The loop never reaches past the visible edge of the design (`d = 0` in border coordinates, the mat opening).
- **Broken drawing in the loop.** The strand limits (`strandFault`/`clampStrand`), the rope's smallest bend and the plait's weave still hold round the loop. If a loop would break them, it's drawn bigger or plainer, never broken (see "When there isn't room").
- **Changing borders with loops Off.** A band set to Off draws exactly as today.
- **Slower drawing.** The designer stays responsive while sliders move.
- **Moving text.** Loops never move text.

## How it works

### Data
- A new band field, **`loop`**, holding `0` (Off), `1` (Loop) or `2` (Knot). Only path bands carry it.
- **`cleanBand`:** a path band with a missing or invalid `loop` gets `1`. Tile bands never carry it. Old specs therefore loop at step 1 when opened (goal 5).
- **Ready-made borders** (`READY` in `border.js`): their path bands loop at 1. *(My call: the ready-made list doesn't set `loop` and inherits 1. Its makers can set 2 where it suits a design.)*
- **`genBorder`:** gives each path band 1 or 2 from its seeded streams, without reshuffling the existing picks. Adding a pick in the middle of a stream would change every later pick for the same seed. *(My call: 1 or 2 with equal odds. Whatever reads best on the generated borders can tune this.)*

### Shape of the band's centreline
- The four sides are already one chain in `sides()`: left (bottom to top), top, right (top to bottom), bottom (right to left). Each corner is where one side's end meets the next side's start.
- **A corner loop** replaces the meeting point with a closed lobe:
  - the incoming side runs on past the corner point;
  - it swings outward round the corner (away from the text, along the diagonal);
  - it comes back through the corner point, crossing its own incoming run;
  - it carries on as the next side.
  
  The curve is smooth: the tangent is continuous where it leaves one side and joins the next. On Wave sides, which end on the centreline at an angle, the loop starts along that end tangent. Swag sides end on a cusp, where the direction already flips: there the loop leaves from the cusp, and a rope swag's stud on that corner cusp is dropped, since the loop takes its place. *(My call.)*
- **Step 2** adds a small curl on each side, a little before the corner, also on the outward side, as in sketch 2. The loop and curls are mirror images across the diagonal.
- **Size:** the loop's size scales with the band's width, about as in the sketches: the lobe reaches roughly 1.5 to 2 band widths outward from the corner point. Exact proportions are the builder's, tuned by eye.

### When there isn't room
- The loop must stay inside `d ≥ 0` (anti-goal: never under the mat). An outermost path band has only the margin (`SCALE.margin`, about 0.034u) outside it, so its loop may have to be smaller than a loop on an inner band.
- **The order of fallbacks:**
  1. shrink the loop down to the smallest size its pattern still draws cleanly at (the strand, rope and plait limits);
  2. if even that doesn't fit, drop that band's corners one step, from Knot to Loop to a plain smooth bend with no loop (mockup A).
  
  A bend still joins the sides unbroken, so goal 1 holds even when there's no room for a loop.
  
  *(My call. The user didn't speak to the no-room case. A bend keeps the one thing they asked for most: a band that joins up.)*
- If the designer shows a busyness or reach note for this, it says plainly that the corner was simplified for lack of room. *(My call. Optional.)*

### Drawing it as one band
- **Each path band draws as one continuous path round the whole ring:** the four sides joined by their corner loops (or by smooth bends at the arch's springing; see "Arched cards"). It doesn't draw four separate pieces. This is what makes the pattern carry through (goal 3).
- **The pace stays whole:**
  - The path phase (`pathPhase`) and the rider phase are already whole at each side's ends.
  - Each loop (or bend) gets a whole number of rider periods. Its length is stretched slightly to fit, so the phase is whole entering and leaving it.
  - The wave offset is zero along the loop: the loop is the band's centreline itself.
  
  The rider then runs continuously from one side through the loop into the next.
- **The seam:** a closed ring still has a start and an end where the drawing begins and finishes. It must not show. The builder picks how:
  - put it where the phase is whole and make both ends meet with the same cut line and tangent (rope pieces already share cut lines; `ropePieces`);
  - or give the riders closed-path support.
- **Crossings:** where the loop crosses its own band, the later part of the band goes over. A strict over/under alternation through the loop's crossings is welcome but not required, given the band's own crossings. *(My call, from the sketches. Revisit if it reads wrong.)*
- **Pieces that cut a band** ("stop and curl"): cuts work on the joined path's arc length. A run that reaches a corner carries on through its loop.
- **Layering:**
  - A band's loop goes in the same layer as its band, after all bands' sides, so it lies over the outer bands (goal 6).
  - Corner blocks (`motifRing`), bosses, rosettes and library corner pieces (the top layer) draw over the loop, as today (goal 7).

### Arched cards
- Arched shapes (`round`, `pointed`, `segmental`) loop only at the two **bottom** corners.
- At the springing, the band carries on round the arch as part of the same continuous path:
  - The round and pointed arches already meet the sides with a continuous tangent.
  - The low arch (`segmental`) meets them at an angle. There the band gets a short rounded join so the rider doesn't kink. *(My call.)*
- Square tops loop at all four corners.

### Designer
- A path band's settings gain a **Corners** row of tiles: **Off · Loop · Knot**, in the style of the other tile choices.
- *(My call: it's per band, because a border can hold two path bands.)*

### Tests (`node test.js`)
- **Continuity:** for every path element × curve × shape, with `loop` 1 and 2:
  - the joined centreline has no gap over 2 px anywhere round the ring;
  - its tangent turns by no more than a small angle between neighbouring samples, except where it is meant to cross.
- **Phase:** the rider phase is whole (within 1e-6 periods) at each loop's two ends, and continuous across the seam.
- **Inside the mat:** over the generator's seeds 0–199 in every palette and shape, every loop's outline stays at `d ≥ 0`.
- **Limits:** strands on a loop pass `strandCheck`. The rope and plait don't draw below their smallest bend.
- **Fallbacks:** an outermost band with no room draws a bend, not a broken loop.
- **Off is today:** with `loop: 0`, a border's SVG is byte-identical to the current drawing.
- **Tile bands untouched:** a border with no path bands draws byte-identical to today.
- **Cleaning:** an old spec gets `loop: 1` on path bands and none on tile bands. Invalid values clean to 1.

### Documentation
- **DESIGN.md:** a "Corner loops" entry in the Borders section: path bands run unbroken round the ring; Off/Loop/Knot; the loop lies over outer bands; corner pieces sit on top; loops shrink, then simplify, when there's no room.
- **The review's roadmap:** add this as project 6, and mark project 1 (Proportions) built while there.
- **TODO.md:** under Ideas, add the deferred items: independent strands at the corner, the loop weaving round outer bands, and clean corners for repeating-pattern bands.

## Left to the builder
- The exact loop and curl curves (Bézier, spline or spiral), and their proportions, tuned by eye against the sketches.
- Where the ring's seam goes and how it's hidden.
- How the riders take a closed or joined path: a shared helper, or each rider's own.
- Whether the plan splits into parts (for example rope first, then plait, strands and vine).
