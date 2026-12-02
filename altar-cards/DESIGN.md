# Cartagloria design scheme

Read this before changing how the app or the cards look. It records the decisions that keep every set printable and decent.

## Core promise

The user can change a lot, but can't make a set that looks bad or prints out of proportion. Each new control is a slider or a short list of good choices, never a free-form value. The app holds the limits.

The one exception is card size. Cards get framed after printing, so the user gives a card height, mat and moulding width for a matched √2 set, or types each exact cut size (or picks a common frame size from a menu), and the app chooses the paper.

## The cards (what gets printed)

### Size and paper
- **Matched set (√2)**, the default (`paper.fit = 'root2'`): the user gives the card height, the mat width and the moulding width, and `Art.root2Set` works out both card widths. Each framed and matted side card is √2 tall to 1 wide, and the center one √2 wide to 1 tall, so two side frames side by side exactly cover the center frame. The mat covers the card's outer 1/4 in and is the same width all round. The center width comes from the snapped side width, so the cover is exact and only the √2 is off by rounding. When the set won't fit Super B, the height gives way (or rises, to keep side cards at least 3 in wide); if no height works, the mat gives way. The app says so in a toast. The default is 10 in tall with a 2 in mat and 1 in moulding: 5½ × 10 side cards on Letter and a 16½ × 10 center card on Tabloid.
- The sidebar shows the **framer's numbers** for a √2 set: each card's cut size, the mat opening and the frame's outside size.
- **Custom sizes** (`'custom'`): the user sets exact cut sizes in 1/8 in steps: one **height** shared by all three cards, plus a side-card width and a center-card width, or picks a common frame size from the menu. Sets saved before the √2 set open in custom mode with their exact sizes. Switching between the modes never makes sizes jump: custom keeps the derived widths, and √2 keeps the height.
- Each card prints portrait or landscape to match its own shape, with at least 1/4 in of paper round it. If a card outgrows its paper, `paperFor` moves it to the smallest paper that fits, from the same family (US or A) when possible, and the app says so. It never moves to a smaller paper by itself. Sizes are capped at what Super B holds; widths give way first, since the height is shared.
- The outer **1/4 in of every card stays blank** (`EDGE`), because a frame's lip or a mat covers it. The whole design is laid out in that inner face. A faint cut line backs up the crop marks, since a 1/4 in margin is too narrow for full marks.
- The center card has columns in the ratio **1 : 1.15 : 1** (≈ 2/√3, `MID_COL`) with two gutters of s5 (0.068u) across its face, in both modes.
- Ornament scales with `u = 0.5 × min(H, 1.25 × side width)`, shared by all three cards. Narrow side cards bring it down, so their border never eats the text column.
- **One scale.** Every size inside the card is a step of `s_k = 0.012 × √2^k` (k = 0–6) in units of u: band widths, the outer margin (s3), the text inset (s4), the gutter and frieze (s5), and the dividers (s2–s3). The table is `Border.SCALE` in `border.js`, the one place these numbers live. Type sizes follow the same ratio around the body size: title 2em, subtitle and large capitals 1.41em, rubric and note 0.71em.
- Geometry is in inches at 96 px/in, which is why print scale is exact. Work in inches in `geometry()` and px everywhere after it.

### Center card modes (`border.center`)
- **One frame** (the default): a single generated border around the whole card. Between the columns it uses `border.divider`:
  - `band` (Ornament): the border's innermost band, at 0.022–0.032u wide, so it always matches the frame;
  - `rule` (Line): a double hairline;
  - `gap`: blank space.
- In one-frame mode the outer frame is always square-topped. An arched shape applies to each column's top, drawn as tinted spandrels under a double rule.
- **Three frames**: each column gets its own full border with the chosen shape, as on the antique cards.

### Shapes
- Square (the default), round, pointed (R = 0.8W) and segmental (rise 0.2W).
- Insets are concentric because they share the arc centres. Keep this when adding a shape, or the bands will pinch.

### Borders
- **The spec is the border.** A border is a small, versioned JSON spec in `state.border.spec`: bands from outer to inner, effect strengths, a corner treatment, placed pieces and an optional bottom frieze. The generator, the ready-made borders and the designer all make specs, and one renderer draws any spec. Everything loaded passes through `Border.cleanSpec`, so a hostile or broken file still draws.
- Colours are **palette slots**, never hex values: 0–4 are the palette's colours, 5 is its gold, 9 is paper, and −1 is none. Changing the palette recolours the same design. New ornament must take its colours from slots too.
- Band widths are steps s0–s6 of the scale (s6 capped at 0.09u), under the sidebar's global width (60–150%). The designer's Width slider moves through the steps, and cleaning snaps any loaded width to the nearest one. When the bands add up to more than 0.2u, the widest steps down until they fit. The width stays live on any border, so the small-text advice to narrow the border always works.
- **Generated borders** come from a seed. Richness picks the number of bands, richer elements and stronger effects, and stays live while the border is generated. Picking a ready-made or saved border hides it; "Generate" brings it back. Sets saved before specs existed generate their spec once from their seed.
- **Paths.** Rope, plait and the scrolling vine follow a path along each side: straight, wave or swag. Every side gets a whole number of waves, so curves end at the corners. A swag's loops hang towards the text and its studs sit on the outer side.
- **Painted look.** Dark keylines with the colour a hair off-register, light from the top left, a drop shadow for the border and for its ornament, patterned grounds, gilt (gold slot with hatching and a bright and a dark edge), hand wobble and grain. The plait never casts a shadow at each crossing: that made the strands look piled up. Effects are kept gentle; too much reads as a filter.
- **The rope** is rounded bars at 57° stacked along the path. On a bend the pieces become trapezoids that share their cut lines, so there are no gaps outside a curve and no pile-ups inside it.
- **Pieces may overhang; text never moves.** A piece's Size runs from Small to Overhang. Up to "as wide as the border" it sits on the border's midline. Past that it grows inward only (its outer edge stays on the card face), up to one s5 past the start of the text. Text layout never changes because of a piece: pieces are drawn on their own layer above the text (`borderSVG(...).top`, an `img.pieces` after the text in the same `.ink` group), so an overhanging piece covers the text and takes no mouse events. A note warns when a piece reaches the text, in the designer's Notes and in the sidebar's Border section (`Border.reachNotes`). Reach depends on Size alone: band widths move the text and the piece together. Capitals stay inside the border.
- **The shape library.** Pieces and corners can be any of eleven painted shapes (`Border.SHAPES`): circle, square, diamond, triangle, hexagon, five-, six- and eight-point stars, cross, quatrefoil and fleur-de-lis, alongside the boss, rosette, medallion and cartouche. Detail 1–3 adds layers: a gilt rim round the main colour; then an inner shape and a centre; then studs and a small heart. Each part of a shape nests about its own centre, so a fleur-de-lis keeps its petals. Colours are slots: a piece takes the widest band's colours unless it has its own `fg`/`fg2`.
- **Bands built from shapes.** A band's pattern can be Shapes: one library shape, or two alternating, with optional links (a centre line, diagonals making a lattice, or a zigzag) drawn under them in their own colour slot (gold by default). The first shape takes the band's Main colour and the second its Second colour. Each shape has a size, detail and, for shapes with a top and bottom, a direction: base to the text, base outward, upright on the page, or every other turned. Shapes go through the same tile machinery as other bands, so they sit on the common unit (see Rhythm) and mirror about each side's middle. Eight ready-made shape patterns (`Border.SHAPE_BANDS`) sit under the pattern tiles; they set shapes and links, never colours. The bottom frieze and the generator don't use Shapes.
- **Twisted strands.** One to four strands follow the band's path (straight or wave), each the same curve shifted along the band. Over and under alternate at every crossing, and the top strand is redrawn through it with no shadow. Strands draw smooth or as rope, and take Main, Second, paper and gold. Their Spacing, and four sliders, shape them, and limits (`Border.clampStrand`) keep them from lying side by side, closing their loops or bending tighter than they are thick. Drawing applies the limits, and saved values are kept as set. Complexity and Loops run over what fits for the current settings (`Border.strandReach`): Spacing steps wider to make room, and loop sizes that would close up are skipped. A run shorter than three-quarters of a period draws no strands. Rope strands use bars 1.5 times longer than the rope band's, so they stay light. Seven ready-made patterns (`Border.STRAND_BANDS`). The frieze and the generator don't use Strands.
- **Placing a piece.** A piece sits on the sides (mirrored), the top or the bottom. Position (−1…1) slides it along its straight side in half-unit steps (see Rhythm), stopping short of the corner pieces; a top piece on an arched card stays at the apex. Direction: Upright (the default for old pieces), Base to the text (turns with the side, as band tiles do) or Base outward; the Turn slider adds to it. Old pieces have none of the new fields and draw exactly as before.
- **Corners from the library.** Any shape can take the corners, on all four or the top two (the bottom two then get blocks), with its own Size (same overhang rule, inward along the diagonal) and Detail. Shapes with a top and bottom point their base at the text.
- **Stop and curl.** Per piece, the bands either run under it or stop round it. Tile bands leave out the tiles the piece covers and keep the rest on the grid. Rope, plait and vine end at a gilt collar with two smooth, tapering curls that bend out and spiral beside the piece's points (`voluteGeom`), inside the band's width. The band's ground carries on behind the piece.
- **Rhythm.** Tile and Shapes bands, the frieze and the divider space their elements on one unit per border (`SCALE.unit`, s4), stretched slightly per side so each side holds a whole number. A band's Spacing is ¼ to 4 units between identical elements (`Border.SPACES`), and its Shift puts an element on the middle of each side (On) or halfway between two (Between); whatever alternates mirrors about the middle. Tiles sit on the grid from each side's middle and ease, by at most a quarter, over the last two tiles into the corners. On an arched top every band holds the same number of units, so they line up by angle. Pieces slide in half-unit steps. A pattern never overlaps itself: drawing steps to a wider spacing when a band is too wide for its spacing, and the saved spacing is kept as set. Specs are v2; old ones get a spacing worked out from how they drew and staggered shifts. Wave and Swag paths, and the rope, plait, vine and strands riding them, follow the same grid. A path has its own spacing (Waves, 1 to 12 units), and the pattern riding it keeps its own spacing along the path. Each eases smoothly over its last three repeats so the sides meet at the corners. Rope bars come out as whole bars per unit from Thickness. Strands' limits step Spacing wider, never off the grid.
- **Corner loops.** Rope, plait, vine and strands run as one continuous band round the whole ring (`Border.ringPath`), so no side visibly ends. Each path band has Corners: Off, Loop (the default, also for old and generated borders) or Knot (the loop plus a curl on each side's line, three lobes). A loop is a round lobe that swings outward past the corner and crosses the band where the sides meet; the band coming out of it is redrawn on top. It lies over the bands outside it, and corner pieces still sit over the crossing. A loop never reaches under the mat and never bends tighter than its pattern can follow (the rope's thickness, 1.4 times the others' reach): with too little room it shrinks, then a knot becomes a loop and a loop a smooth bend. The pattern's pace stays whole round the ring and eases over each corner's stretch. On arched cards only the bottom corners loop; the band runs on through the springing. With Corners Off a band draws exactly as before.
- SVG ids inside a border carry a prefix hashed from everything that shapes it, so two different borders on one page never share a gradient or filter.

### Palettes
- Chromolith, Gothic, Marian, Red and black, and Requiem. Each defines `ink` (keylines and ornament), `rule`, `gold` and five colours: primary, secondary, accent, dark and light. The built-ins keep their hex values.
- **The red is typography, not colour.** Rubrics, titles, notes, ℣. and † use `type.red`, chosen in Lettering from the five reds the palettes once carried, and body text uses `type.ink`. Changing the palette never changes the red. Sets saved before this take their old palette's red and ink when they load. `palOf()` is the only palette lookup, and it adds the red.
- **A set's own palette.** "New palette…" opens a modal with the side card drawn in the set's border. Shuffle (or space) makes a palette, 🔒 keeps a colour, clicking a colour picks one exactly (and keeps it), Recent goes back, and From picture draws colours from an image on the cards. Use puts it on the set as "Custom" in one undo step. It lives in `state.border.custom`, goes with the set file, and travels with a border saved in it. A shared library of palettes is a later project (TODO.md).
- **Generated palettes follow fixed lightness steps** (OKLCH): a clear dark and light, three middles far enough apart to sit side by side, a true gold, chroma capped at 0.14 for a print-like range. `Art.genPalette` is pure and seeded; `Art.clusterColours` finds a picture's colours.
- **Colour roles by lightness.** A generated border picks each band's colours by contrast: a motif at least 1.5:1 against its ground, neighbouring grounds at least 1.3:1, rope on a ground that stands apart from gold. Changing the palette regenerates a generated border so its roles suit the new colours; designed and saved borders keep their slots. "Complementary colour" only offers colours that stand out.

### Type
- Text auto-fits per column, up to "Largest text size". Warn below 6.5 pt, and never let text overflow silently.
- Passage styles set alignment, size and colour. The user picks a style and never formats text directly.
- Inline markup is limited to `[rubric]` and `+` for a cross.
- Latin is hyphenated with its own syllable rules.
- Initials are inline SVG in five styles. Within an arch they are pinned and the arch slices widen around them (see `carveInitials`).

### Paper and aging
- Paper colour is **simulated only**: the ink layer uses `mix-blend-mode: multiply`, and the paper colour is never printed. White in an ornament means "paper".
- Aging (worn ink, toning, foxing) is an SVG filter, and it **does** print.

## The app (around the cards)

- **Feel:** a quiet, green-grey workshop, so the coloured cards are the only loud thing on screen.
- **Tokens:**

  | Token | Value |
  |---|---|
  | `--ui` | `#ebece8` |
  | `--accent` | `#2c5a4a` (deep green) |
  | `--warn` | `#a8432a` |
  | `--desk` | `#62655f` (behind the sheets) |

- **Fonts:** Alegreya Sans for the interface, UnifrakturMaguntia for the brand only.
- **Controls:**
  - Sidebar sections use `<details>`.
  - Sliders have plain-word ends ("Simple / Ornate").
  - Choices are tiles that preview what they make, for example shape icons and initial samples.
- **The border designer** ("Create your own") is a full view over the desk. The canvas shows the side or center card at true size and pans and zooms, with shortcuts to a corner, a side, the bottom and the chosen band. The left menu has bands, colours, effects, corners and pieces, the bottom band, and notes. Every edit goes through the undo history, and "Cancel" puts the border back as it was.
  - Start from the active border, a ready-made one, or a generated one.
  - Saved borders keep their name and the palette they were made in, live in their own storage key so they outlast a set, and appear in the sidebar's chooser after the ready-made ones. The saved set file carries the active border, so a set opens with it on another computer.
  - Busyness notes warn, never block: a border that takes too much of the card, several detailed bands side by side, or effects strong enough to look like a filter. Each note says what to change.
- **On the altar:**
  - Shows the cards cloned into SVG frames (gilt crest, gilt, walnut) on linen against red damask.
  - Frames are never printed.
  - A one-frame center card gets one frame opening.
- **Copy:** sentence case, plain verbs, and the user's own vocabulary: "rubric", "card", "frame". No feature names.

## Technical rules

- No build, no backend, classic `<script>` tags, so it runs from `file://`. Fonts come from Google Fonts.
- Everything loaded from storage or a file passes through `sanitize`, which checks enums, ranges and a colour regex. Every new state key needs an entry in `ENUMS` or `RANGES`.
- If a new state key affects layout, add it to the layout key in `render()`. Otherwise the text won't re-fit.
- Border code lives in `border.js` and the designer in `designer.js`. Load order: `text.js`, `art.js`, `border.js`, `app.js`, `designer.js`.
- `node test.js` checks the non-trivial logic. Add one assert per new piece of geometry.
- **Ornament goes on screen as an `<img>`, not inline SVG.** A rich border runs to tens of thousands of shapes, and inline they make every repaint slow. `svgImg` turns the markup into a blob-URL image (Chrome still prints it as vectors), and `holdOld` keeps the old picture up until a new one has loaded. The designer pans and zooms its picture with a CSS transform and redraws it sharp once a zoom settles. Watch the shape count too: draw a tapering stroke as one outline, not a path per segment.
