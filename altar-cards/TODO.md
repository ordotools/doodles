# To do

## Verify
- [ ] A real print and a PDF export: true size, crop marks, and the right portrait or landscape page for each card.
- [ ] Dragging a passage by ⠿ with a real mouse (so far only tested with simulated events).
- [ ] Firefox and Safari (so far only tested in Chrome).
- [ ] Image placements inside a one-frame center card, especially "In the arch".
- [ ] Print painted borders on a real printer: shadows, wobble and grain at full strength, and whether they match the screen.
- [ ] A PDF export with filters from Safari and Firefox.
- [ ] The border designer with a real mouse and trackpad: wheel zoom, drag, double-click.

## Known issues
- [ ] Building blocks and proportion: what holds up, what doesn't, and an ordered plan are in `docs/building-blocks-review.md`.
- [ ] Border designer follow-ups: known problems, decisions to revisit and ideas are in `docs/border-designer-followups.md`.
- [ ] The selection outline of a passage at the top of an arched card reaches into the closed apex.
- [ ] Past 80 image URLs, `svgImg` frees the oldest one not on the page, including tiles built for the same render but not yet inserted, so some pattern tiles show blank on the designer's first open (the strand tiles make this more likely).

## Ideas
- [ ] A different drop-cap style on a single passage.
- [ ] A one-column center card option.
- [ ] Bundle the fonts so it works offline.
- [ ] Text flowing round border pieces that overhang into it (pieces can overhang now, but they cover the text).
- [ ] An online gallery of good default borders (the ready-made list is built for this).
- [ ] A shared library of palettes and borders that others can use, so good designs can be shared. For now a generated palette belongs to one set (see `docs/superpowers/specs/2026-12-01-colour-design.md`, Non-goals). Revisit after the colour work: naming, saving, and how people share and find palettes.
- [ ] On the altar, draw the frames with the set's real mat and moulding widths.

- [ ] Corner loops, later: strands acting independently at a corner (one looping out, one in).
- [ ] Corner loops, later: the loop weaving round the outer bands instead of lying on top.
- [ ] Clean corners for repeating-pattern bands (dots, beads, meander, chevrons, Shapes): a mitre or a turning meander.

## Done
- [x] Corner loops: path bands run unbroken round the corners, looping or knotting where there's room.
- [x] Rhythm: every pattern on a border on one common unit (tiles, Shapes, frieze, divider, paths, rope, plait, vine, strands).
- [x] Painted borders, rope, plait and scrolling vine, and the border designer with saved borders.
- [x] One-frame center card with an ornament, line or gap between columns (now the default).
- [x] Square tops as the default shape.
- [x] Design scheme recorded in DESIGN.md.
