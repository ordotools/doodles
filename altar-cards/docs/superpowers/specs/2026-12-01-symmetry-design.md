# Pattern and piece symmetry: shapes, pieces and twisted strands

Project 3 of 4 in the roadmap in `docs/building-blocks-review.md`. Agreed with the user on 2026-12-01.

## Why

The user: *"right now what it does is very good. but what would be nice is to have a bunch of pre-built pieces that can just be dropped anywhere, like diamond shapes for the corners or the centers. another thing I would like to do is have more default patterns and generate patterns based on simple math, or make twirls in ropes with a few basic functions that can be modified with sliders."*

Today a border has four fixed pieces (boss, rosette, medallion, cartouche) at fixed places, fifteen hand-drawn band patterns, and one plait and one rope. A new look means new SVG code. This project makes the parts composable: one library of shapes feeds both the pieces and the bands, and twisted strands come from a few functions the user steers with sliders. The app still holds the limits, so the user can't make it ugly (DESIGN.md, "Core promise").

The review's maths terms (frieze groups, rosette groups) stay under the hood. The user sees plain choices: a shape, a second shape, links, rotation, sliders.

## Three parts, built in this order

One design, three plans, each built and merged before the next starts. The user agreed this order.

1. **Shape library and pieces.** Parts 2 and 3 both draw from the shapes, so they come first.
2. **Bands built from shapes.**
3. **Twisted strands.**

## Mockups

All three were throwaway spikes. The user approved the look of each.

- `2026-12-01-symmetry-mockup-pieces.png`: a real rope border with a diamond (A) laid over the band, (B) with the rope splitting into curls around it, (C) on all four corners, (D) on the top two corners with blocks below, and the diamond at complexity 1, 2 and 3. The user: *"that is exactly what i am talking about. all of those look good."*
- `2026-12-01-symmetry-mockup-bands.png`: the shape library and seven example bands.
- `2026-12-01-symmetry-mockup-strands.html`: open it in a browser. Five live sliders and six presets. The user: *"so far it is good. some things are breaking"*. The breakages are what the limits in Part 3 are for.

The spike code isn't kept. The curves and the over-and-under walk in the strands demo are the reference for Part 3.

## Goals

### Part 1: shape library and pieces
1. **A shape library**, drawn painted (keylines, shine, palette slots) like the rest of the border: circle, square, diamond, triangle, hexagon, five-, six- and eight-point stars, cross, quatrefoil and fleur-de-lis. The four current pieces stay as they are, alongside.
2. **Every shape has Size, Complexity and Rotation.**
   - Complexity has three steps, as in the mockup: 1 is a gilt rim round a coloured shape; 2 adds an inner shape and a centre; 3 adds small points or studs.
   - Rotation: *towards the text* (the shape turns with the border, as tiles do now), *outward*, *upright on the page*, and *alternating* (in a band, every other one turned).
3. **Dropping a piece on the border.** In the designer, the user picks a shape and a place (sides, top, bottom), and it appears on the border looking as if it belongs there: the band's colours, painted the same way.
4. **A position slider** moves a piece along its side. On "sides" the two pieces mirror each other, as they do now.
5. **Pieces can overhang.** Size goes past the border's width, so a piece can reach into the text column and out over the outer margin. Text stays where it is. When a piece reaches the text, a busyness note warns; it never blocks. The user: *"text should stay put and there should be a warning."*
6. **Corners from the library.** Any library shape, or a block, can replace the corner pieces, on all four corners or on the top two only, with blocks below (mockups C and D).
7. **Bands react to a piece.** Per piece, the user chooses whether the bands run underneath it (mockup A) or stop and finish around it (mockup B). A rope stops short, splits at a gilt collar, and ends in two smooth, tapering strands that curl outward beside the piece's points. The user: *"ropes have the option to split into two different entities, which curl and terminate nicely below the diamond."*

### Part 2: bands built from shapes
1. **A band made of shapes:** a first shape and an optional second shape that alternates with it, each with its own size, colour slot, complexity and rotation.
2. **Links** between the shapes: none, a centre line, diagonals crossing between neighbours, or a zigzag.
3. **Rotation per shape**, from Part 1. The user: *"being able to control the rotation of shapes like the fleur de lis (bottoms towards text, always upward, etc)."*
4. **A whole number of repeats per side**, as tiles fit now, so nothing is cut at a corner.
5. **More ready-made patterns**, stored as data: named combinations of the above, offered as tiles in the band's pattern picker.

### Part 3: twisted strands
1. **A band of strands** shaped by five sliders:
   - **Strands**, 1–4;
   - **Wave height**;
   - **Crossings**, how often they cross;
   - **Complexity**, a smaller wave on top of the main one, giving lobed curves;
   - **Loops**, where each strand curls back over itself.

   The user: *"when the sliders are moved, the wave of the line, complexity of the twists and number of crossing are changed."*
2. **Smooth or rope.** Each strand draws as a smooth painted strand or as today's twisted-bar rope. The user: *"we have to include twisting rope as well."*
3. **Over and under alternate** at every crossing, for any slider settings.
4. **Presets**, among them a twist, a plait, loops and a looped cable.
5. **Strands split around a piece** like the rope in Part 1, goal 7.

## Non-goals

- **Text flowing round pieces.** Overhanging pieces don't move the text. Text flow stays a TODO idea.
- **Dragging pieces freely around the card.** A piece sits on a side, the top or the bottom, and moves along it with a slider.
- **Shapes the user draws.** The library is fixed. New shapes are added in code.
- **Corners that turn the motif** (a mitre, or a meander that turns the corner), from the roadmap's starting list. The user asked for corner pieces instead. Left for later.
- **Knotwork from a grid** (the review's idea). Strands cover the twisting the user asked for.
- **Drop caps.** Those are project 4.

## Anti-goals

- **A slider setting that draws broken:** mangled rope, strands piled up or running side by side, a piece stuck halfway across a corner. If a combination breaks, the limits keep it out of reach. The spikes found two such cases (see the limits in Parts 1 and 3).
- **Changing borders people already have.** Every saved border, ready-made border and saved set draws exactly as before. New fields are optional and default to today's behaviour.
- **Changing text layout.** Pieces, overhang and new bands never move or resize text. Only the band widths do, as now.
- **Slow drawing.** The designer stays responsive while sliders move. Watch the shape count, as DESIGN.md says.

## Part 1 in detail

### The shape library
- One table of shapes in `border.js`. Each entry is a drawing function of (radius, complexity, colours, painter) centred at (0, 0), like `pieceSVG` today. It is drawn with `paint`, so keylines, shine, shadow and wobble apply.
- **Colours** come from palette slots, never hex values, so a palette change recolours every shape. By default a piece takes the widest band's colours, with a gilt rim, as pieces do now. Each piece also gets its own two colour slots. *(My call: needed so a diamond can stand out from the band beneath it. The defaults keep today's look.)*
- **The fleur-de-lis** must read clearly at small size. The spike's outline (a central petal, two curled side petals, a band and a foot) is a fair start.
- Shapes are symmetrical, so rotation only matters for those with a top and bottom: fleur-de-lis, triangle and five-point star.
- **Rotation and today's Turn slider:** the four rotation choices set the base direction, and the existing Turn slider (`rot`, −180° to 180°) stays as a fine turn added on top. Old specs have no rotation choice, so they read as "upright on the page" plus their `rot`. That is exactly how they draw today, so an oblong cartouche on a side doesn't start turning. *(My call.)*

### Placing pieces
- A piece stays `{ kind, at, size, rot }` and gains:
  - **position** along its side, with 0 the middle, as now;
  - **complexity**;
  - **its colour slots**;
  - **what the bands do:** run under, or stop and curl.

  Old specs, which lack these fields, place and draw exactly as now.
- **Position range:** a piece stays on its own side. It can't slide into a corner or onto the curve of an arch (see "Arched cards"), and it stops short of the corner piece.
- **Size range:** at most 1.8 × the border's width. *(The number is my call; the builder can tune it.)*
  - **Outward:** a piece never reaches past the card face (x = 0 in `borderSVG`, since app.js passes the face). The outer 1/4 in is under the mat (DESIGN.md, `EDGE`).
  - **Inward:** a piece may reach into the text column.
  - **How it grows:** a piece sits on the border's midline, as now, until its outer edge touches the face edge. Past that it grows inward only: its outer edge stays on the face edge and its centre moves towards the text. Without this a piece could never reach the text, because the midline sits only one outer margin (s3) from the face edge and the text starts one text inset (s4) past the bands. *(My call; it's what makes the user's overhang possible.)* Band cut-outs, curls and the warning all use the piece's real centre and radius.
- **The warning** is a busyness note naming the piece. It appears when a piece reaches past the text inset, where it may cover text, and says what to change: *"The diamond on the sides reaches into the text. Make it smaller or let the bands run under it."* *(The wording is my call.)*
  - Busyness notes show only in the designer today. This one also shows in the sidebar's Border section, because the sidebar's Width slider can push a piece into the text with the designer closed. *(My call.)*
  - Because text doesn't move, the builder may check against the real text lines rather than the inset. Use the cheaper check if it is good enough.
- **Where pieces appear:** pieces are drawn after the bands, so they sit on top of them, as now.
- **Pieces cover the text.** When an overhanging piece overlaps text, the piece is on top. The user decided this on 2026-12-01.
  - Today the ornament `<img>` sits under the `.text` div in `panelHTML` (app.js), and the ink layer multiplies, so text would print over a piece.
  - Overhanging pieces must therefore be drawn as a second ornament image above the text: on side cards, center columns and the one-frame center card, in print, and through the image cache (`svgImg`, `holdOld`).
  - A piece that stays inside the border can stay in the main image. Whether to split every piece into the top layer, or only overhanging ones, is the builder's call.
  - The top layer must not take mouse events meant for the text, such as selecting or dragging a passage.

### Corners
- The corner choice becomes: Block, Boss, Rosette, Capitals, None, plus each library shape.
- A new choice, **"On: all four / top two"**, applies when a library shape is chosen. With "top two", the bottom corners get blocks. *(My call, from mockup D: the heavier pieces go up top.)*
- A corner shape sits on the corner where the band centrelines meet, at the border's full width by default. The Size slider applies, with the same overhang rules as above.
- **Old specs:** `corner` values that exist today keep their meaning.

### Bands stopping round a piece
- When a piece is set to "stop and curl", every band it covers is cut out around the piece over its length along the side, plus a small gap. The band's ground carries on behind the piece. Only the motif or path stops.
- **Path bands** (rope, plait, vine, and Part 3's strands): the band ends at a gilt collar on each side of the piece. From the collar, two smooth, tapering strands bend outward and curl into spirals beside the piece's points, as in mockup B.
  - The curls stay inside the band's width.
  - They are smooth strands, not rope. The first spike curled the rope itself, and the rope's pieces broke up on curves tighter than the rope is thick.
  - The spike's curve: a short bend outward (a quadratic Bézier, about 0.17w sideways over 0.34w), then a logarithmic spiral of radius 0.1w, about 1.25 turns, shrinking by about 3.4. Width tapers from about 0.13w to 0.035w, where w is the band width.
- **Tile bands** (dots, beads, meander and so on): the side becomes two runs, one each side of the piece, each with a whole number of tiles, so no tile is cut in half. *(My call.)*
- **Runs too short to draw:** when the piece sits so close to a corner that a run would be too short, that run draws no motif. The position limit should normally prevent this.
- **The other side:** pieces on "sides" make both side bands cut out symmetrically.

### Arched cards and the center card
- On arched shapes, side pieces stay on the straight part of the side. A "top" piece sits at the apex, as now. Corner shapes on arched cards sit where corner pieces sit today, at the springing.
- On the center card, pieces follow today's rules for each frame mode: the one-frame border has the pieces, and in three-frame mode each column's border does. The divider doesn't take pieces.

### The designer
- The "Corners and pieces" section gains:
  - the library shapes in the corner tiles, plus the "all four / top two" choice;
  - for each piece: Position, Complexity, colour tiles, and "Bands: run under / stop and curl";
  - the Size slider's range extended. The part past "as wide as the border" is marked, for example with the end label "Overhang".
- **Adding a piece:** the shape tiles show each shape at small size.
- **Undo:** every change goes through the undo history, as now.
- **Limits:** a piece can still be added up to six times (`cleanSpec`'s cap).

## Part 2 in detail

- **A new element, "Shapes",** in the band's pattern picker. It is drawn by the tile machinery (`along`), so it gets a whole number of repeats per side and the corner padding the other tile bands have.
- **The band's fields:**
  - **first shape:** shape, size, colour slot, complexity, rotation;
  - **second shape (optional):** the same fields, or none;
  - **links:** none, line, diagonals or zigzag, with a colour slot (gold by default);
  - **density:** shapes per length. The tile length comes from the shape sizes and density.
- **Links** are drawn under the shapes, as in the spike:
  - **diagonals** cross between each pair of neighbours, from near one band edge to near the other;
  - **zigzag** runs from shape to shape, alternating edges;
  - **line** runs along the centreline.

  At the corners, links must not cross into the corner piece's square.
- **Rotation on a band:**
  - *towards the text*: today's behaviour, where local −y points outward, so the shape's base faces the text;
  - *outward*: turned 180°;
  - *upright on the page*: undo each side's rotation, so a fleur-de-lis stands up on the left and right sides and on the bottom;
  - *alternating*: every other shape turned 180°.
- **Presets** are a table of named "Shapes" bands, offered as tiles. About eight is enough to start, drawn from the mockup: circles; diamond and dot; fleur-de-lis turned; diamonds on the diagonals; quatrefoil and dot on the diagonals; stars on a line; fleur-de-lis and cross on a zigzag. Choosing a preset fills in the fields, which the user can then change.
- **Colours** follow the colour project's lightness rules: shapes stand out from the ground, at 1.5:1 or more where the generator picks them.
- **The generator** may pick "Shapes" bands at higher richness. *(My call. The builder can leave this out of the first plan if it complicates the colour-role tests.)*
- **Pieces from Part 1** use the same shape drawing, so a diamond on a band and a diamond dropped on the side match.

## Part 3 in detail

### The curve
For strand *i* of *n*, at distance *s* along the side, with period *P*:

- θ = 2πs/P + 2πi/n
- offset across the band: A · (cos θ + B · cos 3θ) / (1 + B)
- shift along the band: r · sin θ, where r = loops · P / 2π. This is a trochoid: loops appear once r · 2π/P > 1.

Here **A** is wave height, **B** is complexity and **loops** is the loops slider. **Crossings** sets *P*, which is rounded so a whole number of periods fits each side, so the strands end cleanly at the corners as the plait does now. *P* scales with the band width: the spike used P ≈ 5 × band width ÷ crossings. The result is scaled so a strand, with its width, stays inside the band.

### Over and under
Find every crossing between strands, and within a strand where it loops. Then walk the crossings in order along the band, so each strand alternates over, under, over. The spike's walk handles strand-to-strand crossings correctly. It only approximates self-crossings at loops, so the builder must get those right too and test both. The top strand at each crossing is redrawn through it:
- first an outline piece, then a slightly longer colour piece that hides the outline's ends. The spike's first try left ink ticks across the strand, and this fixed them;
- with no shadow at each crossing, as DESIGN.md says for the plait.

### Smooth or rope
- **Smooth:** a painted strand, like the plait's strands today (`strand`).
- **Rope:** today's rope pieces (`ropePieces`/`ropeSVG`) laid along each strand's path at the strand's width.
  - Rope pieces break up where the curve's radius is less than about the rope's thickness.
  - So in rope mode, the limits keep the curve looser than that. Either the Loops and Complexity sliders stop short, or the tightest stretches draw smooth. The builder chooses which looks better and is simpler.

### Colours
- Strands cycle through the band's colour slots: fg, fg2, then paper white and gold for strands 3 and 4. *(My call. Today's plait uses fg, fg2 and paper white.)*
- The generator's lightness rules apply.

### Limits (the "can't make it ugly" part)
- **Complexity:** capped where two strands would run side by side for a stretch. The spike's "Ogee twist" (complexity 0.5) shows it.
- **Loops on narrow bands:** capped so a loop stays open: its inner gap is wider than the strand.
- **Fit:** strands always stay inside the band.
- **Tests (`node test.js`):**
  - over and under alternate along every strand, for each preset and for some random settings;
  - strands stay inside the band;
  - each side holds a whole number of periods;
  - no point on a strand is closer than its width to another strand running parallel (the complexity cap).

### Presets and the old plait and twist
- **Presets:** Twist, Plait, Loops, Ogee twist, Looped cable and Four-strand, from the spike, tuned so each sits inside the limits.
- **Old elements:** saved specs with today's `plait` and `twist` elements keep drawing with today's code, so nothing changes for existing borders. Once the strand presets match them, the builder may hide the old two from the picker, but not from `cleanSpec`. *(My call.)*

## Constraints

From DESIGN.md:
- **Files:** no build or backend; classic `<script>` tags; runs from `file://`. Border code in `border.js`, the designer in `designer.js`.
- **Colours** are palette slots.
- **Loading:** every loaded spec passes through `cleanSpec`. New fields need cleaning with ranges and enums, and defaults that reproduce today's drawing.
- **Spec version:** specs are versioned (`v: 1`). Additive optional fields can stay v1. If a field changes meaning, migrate in `cleanSpec`; don't silently replace it (`border-designer-followups.md`, "A spec v2 path").
- **Rendering:** ornament goes on screen as an `<img>` through `svgImg`. Keep the shape count down: a tapering strand is one outline, not a path per segment.
- **Sizes** in the border come from `Border.SCALE` or are fractions of the band width or `u`. Never a loose pixel value.
- **Tests:** one assert per new piece of geometry in `node test.js`.
- **Copy:** sentence case, plain words, no maths terms in the interface.
- **DESIGN.md changes:** this project reverses DESIGN.md's "Nothing overhangs" rule. Part 1 rewrites that entry: pieces may overhang, text never moves, overlapping pieces cover the text, and a note warns. Each part also adds its own rules to DESIGN.md's Borders section.

## Left to the builder

- How the shape table is structured, and how the four old pieces fit into it.
- Exact proportions of each shape at each complexity step, within "painted like the rest" and "reads at small size".
- **The overhang check:** the text inset, or the real text lines.
- **Rope mode:** capping the sliders, or drawing tight stretches smooth.
- **Tile counts:** how a "Shapes" band's tile length comes from shape size and density.
- **Presets:** the exact settings for each Part 2 and Part 3 preset.
- **The generator:** whether it picks "Shapes" or "Strands" bands, and when.
- Whether to split each part's plan further.
