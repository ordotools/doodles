# Border designer and painted borders

Date: 2026-11-30. Status: draft for approval.

## Why

Today's generated borders are good but look made by a computer: every tile is identical, every stroke has one width, colours are flat, nothing overlaps, and there is no light. The antique chromolithographed altar cards this app imitates look hand-painted. Borders are the most important ornament on the cards, so they need two things:

1. **A painted look**, for generated borders as well as custom ones.
2. **A "create your own" designer**, a new full-screen view where the user starts from a generated border and edits it in depth. The finished border replaces the generated one for the whole set and can be saved under a name.

Eventually the app will go online and offer users a set of good default borders to choose from. This work should make those defaults easy to add later, but going online is not part of it.

## Goals

- Borders read as hand-painted. These techniques were tried in mockups and approved:
  - **Dark keylines** round every shape, with the colour printed a hair off-register from the line.
  - **Light and shade**: a highlight and a shaded side on strands, beads and leaves, lit from the top left.
  - **Drop shadows**: the whole border casts a shadow onto the paper, and ornament lifts off its band. Do **not** shadow each crossing in a plait; that made the strands look as if they piled up.
  - **Patterned grounds** behind a band, such as a diamond grid with gold studs, instead of flat colour.
  - **Gilt bands**: ochre gold with fine hatching, a bright top edge, a dark lower edge and pinpoint highlights.
  - **Hand wobble and grain**: slightly wavering edges, uneven washes and fine grain in flat colour. Use it gently; too much looks like a filter.
- New band elements, all approved in mockups:
  - **Interlace plait**: three strands. Over and under alternates along each strand and holds everywhere two strands touch, not only at the exact crossing, so the peaks don't pile up.
  - **Rope**: see the rope section below.
  - **Scrolling vine**: a wavy stem. At each crest a tapering branch curls into the hollow and ends in a flower. Leaves are single or three-lobed and vary in size and angle.
- Rope, plait and vine can follow a **path curve** within their band: straight, wave (sine) or swag (loops hanging between studs). Curves run between corners, with a whole number of waves or loops per side.
- The **"create your own" view** described below, which saves named borders and applies them to the whole set.
- A few **built-in borders** with good defaults, chosen from the same list as saved ones.

## Non-goals

- Online accounts, sharing, or a server-side gallery. Saved borders live in this browser and in the saved set file.
- Free drawing, or importing artwork for ornament.
- Changing how text, paper, aging or the altar view work.
- Ornament that breaks into the text area. This may come later, but text never has to flow round a border piece in this work.

## Anti-goals (failure even if it works)

- Borders that still look generated: identical repeats, uniform strokes, effects that read as a Photoshop filter.
- A designer that lets the user make something ugly or unprintable. DESIGN.md's core promise holds: every control is a slider with plain-word ends or a short list of good choices, and the app holds the limits.
- Editing that lags. Dragging a slider has to feel immediate.
- Breaking print: true size, crop marks, and the blank outer ¼ in (`EDGE`).

## Constraints (from DESIGN.md and the code)

- No build step and no backend. Classic `<script>` tags, and it runs from `file://`.
- Colours stay **palette slots**, not hex values, so changing the palette recolours the same design.
- Everything loaded from storage or a file passes through `sanitize`. Every new state key needs an entry in `ENUMS` or `RANGES`, and a border spec needs its own cleaner in the same style.
- Ornament scales with `u = 0.5 × H`, and the existing shapes (square, round, pointed, segmental) must keep working, with concentric insets.
- Aging and SVG filters print. Wobble, grain and shadows must print too, and look the same on paper as on screen.
- Center card: in one-frame mode the divider reuses the innermost band. In three-frame mode each column gets the full border.
- `node test.js` covers non-trivial logic: add one assert per new piece of geometry.
- Copy follows DESIGN.md: sentence case, plain verbs, the user's own words ("border", "band", "corner", "rope"). No feature names.

## The rope (decided in detail with the user)

- Each piece is a **rectangle rotated about 57° to the rope's direction, with its top-left and bottom-right corners rounded** (radius about 0.75 of the piece's thickness, length about 1.9 × thickness). Pieces stack so each one's long straight edge rests on the next. The rounded ends form the rope's bumpy outline.
- The rope is a **free-standing object inside its band**, with the ground showing round it. It is never clipped flat to the band edges.
- **Thickness** is a slider. Too big was the user's main complaint.
- **On curves, pieces become trapezoids.** The edge two neighbours share is a line through the rope's centre path, at the rope angle to the local tangent, placed halfway between the two piece centres. Each piece's ends stay square to its own axis. On a bend the shared edges tilt apart or together, so there are no gaps on the outside of a curve and no pile-ups on the inside.
- Shading follows each piece: dark at both ends where it tucks under, lit along its leading edge. Use per-piece gradients in user space, or an equivalent.
- `docs/superpowers/specs/2026-11-30-border-designer-mockup.html` has working code for this, along with the plait, vine, keylines, grounds, gilt, wobble and grain. Treat it as a reference, not production code. The two PNGs next to it show the approved look. The plait in the vine/plait PNG still has the per-crossing shadows the user rejected.

## Data: a border becomes an explicit spec

Today a border is `genBorder(seed, richness)`, recomputed on every render. From now on the **spec is the border**:

- The generator, the built-in borders and the designer all produce the same spec object, and `borderSVG` draws any spec.
- `state.border` holds the **active spec** for the set. "Generate a new border" replaces it with a fresh generated spec. The designer edits it.
- **The sidebar sliders (my call):**
  - **Width** stays a global "wider / narrower" multiplier applied on top of whatever spec is active: generated, saved, built-in or custom. Picking a saved or built-in border keeps the current width. This keeps the small-text warning's advice to use a narrower border working. Band widths in a spec are relative to it.
  - **Richness** stays live while the border is generated: the seed is kept, and dragging richness regenerates from it. Once the border is custom, saved or built-in, the richness slider is hidden. "Generate" brings it back.
- The spec holds:
  - an ordered list of bands, outer to inner. Each band has: element, width, palette-slot colours, ground pattern, path curve and its settings, and element settings such as thickness and density.
  - global effect strengths: keyline, light and shade, shadow, wobble, grain.
  - corner treatment.
  - placed pieces.
  - the bottom frieze.
- The exact field names and shape are the builder's call, within these limits: it must be plain JSON, versioned (`v`), fully cleaned by a sanitizer with enums and ranges, and small enough to keep many saved borders in localStorage.
- **Saved borders.** A name plus a spec, kept in their own localStorage key so they persist across sets. The saved set file carries the active spec, so a set opens with its border even on another computer.
- **Built-in borders** are specs shipped in code and listed first in the same chooser. They can't be overwritten or deleted. These will become the online defaults later.
- **Palette.** A saved border records the palette it was designed in, and choosing it applies that palette. The user can still change the palette afterwards (my call).
- **Old sets.** A set saved before this change (seed + richness) loads by generating its spec once from that seed, so it looks as close to before as the new renderer allows.

## Painted rendering applies to generated borders too

My call, raised with the user early and not objected to: the generator produces specs with the new effects and elements, so "Generate" gets better too. The richness slider can map to more bands, richer elements and stronger effects.

## The "create your own" view

**Entry.** A "Create your own" button in the Border section next to "Generate a new border" opens a full-screen view. A "Done" (or "Use this border") button returns to the cards with the border applied to the whole set. A way back without applying is the builder's call; undo already covers it.

**Canvas.** One whole border, drawn at the side card's size and current shape, on the paper colour. A switch shows it on the center card instead (one or three frames, as the set has it). The canvas pans and zooms like the design desk does. **Zoom shortcuts** jump to a corner, the middle of a side, the bottom frieze, or a selected band or piece.

**Starter.** The view opens on the active border. "Previous / next" cycles through generated starters (and the built-in borders). Once the user has made edits, cycling asks before replacing them, or relies on undo; builder's call.

**Left menu** (`<details>` sections, as in the main sidebar):

- **Bands.** A list from outer to inner, where the user can add, delete, reorder and select bands. The selected band shows:
  - **element**: a tile list with previews, such as plain, dots, beads, rope, plait, vine, meander, laurel, florets or checker. Existing motifs stay available.
  - **width**.
  - **colours**: palette slots, shown as swatches.
  - **ground**: none, flat, diamond grid or dotted, plus anything else the builder finds worth adding.
  - **path curve**: straight, wave or swag, with sliders for waves per side and height, for elements that follow a path.
  - **element settings**: rope thickness, vine density, and so on.
- **Colours.** The palette tiles, plus a complementary-colour helper. With colours as palette slots, "complementary" means suggesting or applying the slot that best complements the band's main colour. How it suggests is the builder's call, and it must stay within the palette.
- **Effects.** Sliders for keylines, light and shade, shadow, wobble and grain, applied to the whole border.
- **Corners and pieces.** Corner treatment (square block, boss, rosette, or capitals on arched shapes, as today). **Placed pieces** come from a fixed set (boss, rosette, medallion with a cross, small cartouche), placed at the middle of each side, the top centre or the bottom centre, with sliders for size and **rotation**. **Pieces never overhang into the text area** (user's decision for now). Every piece, corner and capital stays within the border's own width, so text layout is unchanged. The size slider's top end is "as wide as the border".
- **Bottom frieze.** On or off, element, and colours.
- **Save.** Save under a name, rename, delete, and choose from saved and built-in borders.

**Busyness warnings.** Like the small-text warning: a quiet note when the border is too busy or too heavy. Examples: the border takes too much of the card width so the text gets small; too many detailed bands sit next to each other; effects are stacked too strongly. Each note names what to change. The exact rules are the builder's call, and they should warn, not block.

**Undo.** Designer edits go through the existing `commit()` and undo history.

## Left to the builder

- File layout. `art.js` is the natural home for rendering and the generator. The designer UI can live in `app.js` or a new classic-script file.
- The spec schema details and the migration from seed-only sets.
- How to keep slider drags fast: memoising per band, rendering only the zoomed region, throttling, or other means.
- The exact busyness rules, the complementary-colour logic, and the visual design of the new view, within DESIGN.md's tokens and tone.
- How elements behave at square corners. Today corner blocks cover the joins, and curves run per side between corners.
- How many built-in borders to ship to start. A handful of good ones beats many average ones.
