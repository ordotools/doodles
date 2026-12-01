# Symmetry Part 1: Shape Library and Pieces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A library of painted shapes (circle to fleur-de-lis) that can be dropped on a border as pieces, slid along a side, made to overhang into the text (covering it, with a warning), used as corner pieces, and that bands can stop and curl around.

**Architecture:**
- **Shapes:** a `SHAPES` table in `border.js` of unit outlines, with one drawing function `shapeSVG` that layers them by complexity through the existing `paint` painter.
- **Placement:** `piecePlaces` gains position, overhang growth and rotation modes. All of it is pure and checked in `node test.js`.
- **Layering:** `borderSVG` returns a second layer, `top`, holding every corner and placed piece. `app.js` puts that layer inside the same `.ink` group as the text, after it, so pieces cover text but still multiply onto the paper.
- **Bands stopping:** cuts slice each band around a piece. Path bands end at a collar with two tapering curls.

**Tech Stack:** Plain JS, classic `<script>` tags, no build, no dependencies. Tests are `node test.js` (plain `assert`). UI checks happen in Chrome by hand: headless Chrome screenshots work here (`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --screenshot=… file://…`). The Yab tools don't (see memory).

**Spec:** `docs/superpowers/specs/2026-12-01-symmetry-design.md` (Part 1 sections, "Constraints" and the mockup `2026-12-01-symmetry-mockup-pieces.png`).

## Global Constraints

- **Colours** are palette slots (0–5, 9 paper, −1 none), never hex. Shapes are drawn with `paint`, so keylines, shine, shadow and wobble apply.
- **Sizes** come from `Border.SCALE` or fractions of the band width or `u`. No loose pixel values.
- **Old borders unchanged.** Every saved border, built-in and saved set draws as before. New spec fields are optional, and their defaults reproduce today. `cleanSpec` stays idempotent, and specs stay `v: 1`. Cleaning leaves a missing optional field missing rather than adding a default, so old specs clean to themselves.
- **Text layout never changes** because of pieces. Only band widths move text, as now.
- **Pieces may cover text.** An overhanging piece is drawn above the text. That top layer never takes mouse events.
- **Outward,** a piece never reaches past the card face (x = 0 / x = W in `borderSVG`).
- **The overhang warning** is a busyness note: it warns and never blocks. It shows in the designer's Notes and in the sidebar's Border section.
- **At most six pieces,** as `cleanSpec` caps them now.
- **Copy** is sentence case and plain words, with no maths terms: "Overhang", "Stop and curl", "Base to the text".
- **Load order** is unchanged: `text.js`, `art.js`, `border.js`, `app.js`, `designer.js`, `palette.js`.
- **Speed:** keep `borderSVG under 150 ms` passing.

## Decisions this plan makes (within what the spec leaves to the builder)

- **Size slider 0.3–2.**
  - Up to 1 it means exactly what it means today: r = size × R0, with R0 half the border's width.
  - From 1 to 2 it grows the radius linearly to `Rmax`, which puts the piece's inner edge one s5 past the text start when its outer edge is on the face edge: `Rmax = (textStart + SCALE.steps[5]·u) / 2`, where `textStart = B + SCALE.inset·u` (B = bands' inner edge from the face edge).
  - This replaces the spec's "1.8 × border width". 1.8× hardly reaches the text on a narrow border, while a fixed reach past the text behaves the same on every border.
- **Overhang growth:** the centre's inset from the face edge is `max(c, r)`, where c = m0 + R0 (the midline). So a piece sits on the midline until its outer edge touches the face, then grows inward only.
- **The warning fires** when a piece's inner edge passes `textStart`. The text inset is the check, not the real text lines.
- **Rotation field** `turn`: `'upright'` (the default, which is today's behaviour), `'text'` (base towards the text: the side's tangent angle, as tiles turn) or `'out'` (that plus 180°). The final angle is the base angle plus `rot`. "Alternating" belongs to Part 2's bands.
- **The diamond** is a lozenge 0.6 across to 1 along its local x (mockup A). With `'text'` its long axis follows the side. As a corner shape it is drawn square (aspect 1), as in mockup C.
- **Piece colours:** optional `fg`/`fg2` slots on a piece. Without them a piece takes the widest band's colours, as now. The designer writes them explicitly when it adds a piece.
- **Every corner and placed piece goes to the top layer**, not only overhanging ones. It's one rule, and the `img.border` count per card stays constant, which `holdOld` relies on: always emit the top image, even when it's empty.
- **Corner fields:**
  - `corner` gains the shape names;
  - `cornerOn` is `'all' | 'top'` (default `'all'`);
  - `cornerSize` is 0.3–2 (default 1, the same growth rule);
  - `cornerLevel` is 1–3 (default 2).
  - With `'top'`, the bottom two corners get blocks.
- **Piece cut field** `cut`: `'under'` (the default) or `'stop'`. The bands a piece covers are those whose inset range overlaps the piece's `[inset − r, inset + r]`.

## Review Focus

1. **Old files draw the same.** Built-ins, generated borders and specs with old-style pieces must look unchanged after every task. Task 1 records golden hashes of today's output, and Tasks 3–5 assert against them.
2. **Big pieces on small or arched cards.** A size-2 piece with position ±1 on a 288 × 288 square card or a pointed arch must stay on its own straight side, clear of the corner piece, and never reach past the face edge. When the side is too short to slide, position does nothing. Test in Task 2.
3. **Text under a piece stays usable.** Clicking, selecting and dragging a passage (⠿) through an overhanging piece still works. Browser check in Task 3.
4. **Width slider pushes a piece into the text** with the designer closed: the sidebar note appears as the slider moves and goes away when it moves back. Unit test in Task 2, browser check in Task 6.
5. **Hostile or old files:** piece fields such as `pos: NaN`, `turn: 'sideways'`, `cut: 1`, `fg: 7`, `level: 9` and `kind: 'dragon'`, and `corner: 'fleur'` with `cornerOn: 'x'`, all clean to safe values without throwing, and cleaning is idempotent. Test in Task 2 (pieces) and Task 4 (corners).

---

### Task 1: Golden hashes and the shape library

**Files:**
- Modify: `border.js`: add `SHAPES`, `SHAPE_NAMES` and `shapeSVG` after `pieceSVG` (~line 311); route library kinds through `pieceSVG`; export.
- Test: `test.js` (before `console.log('ok')`)

**Interfaces:**
- Produces:
  - `Border.SHAPES`: `{ [name]: { d: string, studs: [x, y][], turns: bool } }`. `d` is an SVG path in unit coordinates fitting the unit circle, with "up" at −y. `studs` are unit points for complexity 3. `turns` is true when the shape has a top and bottom.
  - **Names, in this order:** `circle, square, diamond, triangle, hexagon, star5, star6, star8, cross, quatrefoil, fleur`.
  - `Border.SHAPE_NAMES`: `{ circle: 'Circle', square: 'Square', diamond: 'Diamond', triangle: 'Triangle', hexagon: 'Hexagon', star5: 'Five-point star', star6: 'Six-point star', star8: 'Eight-point star', cross: 'Cross', quatrefoil: 'Quatrefoil', fleur: 'Fleur-de-lis' }`.
  - `Border.shapeSVG(kind, r, { level = 2, aspect = 1 }, colors, Q) → string`: centred at (0, 0), fits radius r. `aspect` scales the diamond's across-axis, so the diamond's default is 0.6 and corners pass 1.
  - `pieceSVG(kind, r, colors, fx, idp, u, opts = {})` accepts library names too, passing `opts` (`level`, `aspect`) to `shapeSVG`.

- [ ] **Step 1: Record golden hashes of today's output.**
  - Before changing any code, write a throwaway script. It prints `Art.hash(svg)` for `borderSVG(spec, A.PALETTES.chromolith, shape, 700, 900, 300, 1)` over:
    - each built-in with its corner set to `'block'`;
    - `genBorder(s, 0.8, chromolith)` for s = 0…5, corners `'block'`;
    - each of those in `'square'` and `'round'`.
  - Then print the same for the original built-ins (`rope-swag` has a boss corner, `scrolling-vine` a rosette corner) and for one spec with old pieces: `{ ...ds, pieces: [{ kind: 'medallion', at: 'top', size: 1, rot: 45 }, { kind: 'boss', at: 'sides', size: 1, rot: 0 }] }`.
  - Paste the two lists into `test.js` as constants `GOLD_BANDS` and `GOLD_PIECES`, with a comment saying they were recorded at `0a41caf`.
- [ ] **Step 2: Write the failing tests.**

```js
// golden: bands-only output is untouched by the symmetry work
GOLD_BANDS.forEach(([name, shape, h]) => assert.strictEqual(A.hash(goldSVG(name, shape)), h, 'unchanged: ' + name + ' ' + shape));
// shape library: every outline fits the unit circle, studs sit inside, complexity adds layers
const names = ['circle', 'square', 'diamond', 'triangle', 'hexagon', 'star5', 'star6', 'star8', 'cross', 'quatrefoil', 'fleur'];
assert.deepStrictEqual(Object.keys(B.SHAPES), names);
assert.deepStrictEqual(names.filter(k => B.SHAPES[k].turns), ['triangle', 'star5', 'fleur']);
for (const k of names) {
  const nums = B.SHAPES[k].d.match(/-?\d*\.?\d+/g).map(Number);   // A-arc flags are 0/1, inside the circle anyway
  assert.ok(nums.every(v => Math.abs(v) <= 1 + 1e-9), k + ' fits the unit circle');
  assert.ok(B.SHAPES[k].studs.every(([x, y]) => Math.hypot(x, y) < 1), k + ' studs inside');
  const Q = B.painter({ fx: ds.fx, u: 300, ink: '#2a2521', idp: 't' }), c = { fg: '#3d7a56', fg2: '#dc7444', bg: '#4c8aa3', gold: '#c4963e' };
  const n = l => (B.shapeSVG(k, 20, { level: l }, c, Q).match(/<path/g) || []).length;
  assert.ok(n(1) < n(2) && n(2) < n(3), k + ' complexity adds layers');
  assert.strictEqual(B.shapeSVG(k, 20, { level: 2 }, c, Q), B.shapeSVG(k, 20, { level: 2 }, c, Q));
}
```

  `goldSVG(name, shape)` is a small helper in `test.js` that rebuilds the Step 1 spec by name. Export `painter` from `border.js` for this test.
- [ ] **Step 3: Run `node test.js`.** It should fail on `B.SHAPES` being undefined. The golden asserts pass.
- [ ] **Step 4: Implement `SHAPES`, `SHAPE_NAMES` and `shapeSVG`.**
  - **Outlines:** take them from the spike `/private/tmp/claude-501/-Users-gregorybarnes-github-doodles-altar-cards/c922231f-3c58-467a-af33-ff059b31d8be/scratchpad/mock2.js` (`SH`) if it still exists; otherwise draw them fresh. Two changes:
    - the diamond becomes `M-1,0L0,-.6L1,0L0,.6Z`, long along x;
    - the quatrefoil becomes one outline, not four overlapping circles. Overlapping circles showed internal keylines in the spike.
  - **Layering for every shape (`d` scaled by r):**
    - level 1: a gold rim at scale 1, then `colors.fg` at 0.78;
    - level 2 adds `colors.fg2` at 0.5 and a gold centre circle of 0.2r;
    - level 3 adds gold studs of 0.09r at `studs` × r, and a small `colors.fg` copy at 0.28.
  - **The fleur:** if its nested copies read badly at r = 12 px, it may define its own layers, as long as each level still adds at least one `<path>`.
  - **Paths:** each layer is one `<path>` through `Q.paint(…, fill, shine)`.
- [ ] **Step 5: Run `node test.js`.** Expected: `ok`.
- [ ] **Step 6: Commit:** `git commit -am "Add the shape library: eleven painted shapes with three steps of detail"`.

---

### Task 2: Piece fields, placement, overhang and the warning

**Files:**
- Modify: `border.js`:
  - `cleanSpec`'s `pieces` line (~line 71);
  - `piecePlaces` (~lines 314–326);
  - `busyness` (~line 440);
  - new `pieceReach`;
  - API.
- Test: `test.js`

**Interfaces:**
- Consumes: `SHAPES`, `SHAPE_NAMES` (Task 1).
- Produces:
  - **Cleaned piece:** `{ kind, at, size, rot }`, plus any of these that were present and valid in the input:
    - `pos` ∈ [−1, 1];
    - `level` ∈ {1, 2, 3};
    - `turn` ∈ `'upright' | 'text' | 'out'`;
    - `fg`, `fg2`: palette slots;
    - `cut` ∈ `'under' | 'stop'`.

    `kind` ∈ `KINDS ∪ Object.keys(SHAPES)`. `size` ∈ [0.3, 2].
  - `piecePlaces(spec, shape, W, H, u, width = 1) → [{ x, y, r, rot, kind, level, aspect, side, s, piece }]`.
    - `side` is the index into `sides(...)`: 0 left, 1 top, 2 right, 3 bottom.
    - `s` is the arc length of the centre along that side's centreline at the piece's inset.
    - `piece` is the cleaned piece object.
  - `pieceReach(spec, width = 1) → [{ name, place, into }]` in units of u. `into` is how far the inner edge passes the text start; it's positive when the piece reaches the text. Corner shapes are included, with `place: 'corners'`.
  - `busyness` appends, for each entry with `into > 0`: `` `The ${name.toLowerCase()} on the ${place} reaches into the text. Make it smaller.` `` For the four old pieces, `name` is "Boss", "Rosette", "Medallion" or "Cartouche".

- [ ] **Step 1: Write the failing tests.**

```js
// pieces: old fields place exactly as before; new fields are optional and cleaned
const oldP = B.cleanSpec({ ...ds, pieces: [{ kind: 'boss', at: 'sides', size: 1, rot: 0 }] });
assert.deepStrictEqual(Object.keys(oldP.pieces[0]), ['kind', 'at', 'size', 'rot']);
const junk = B.cleanSpec({ ...ds, pieces: [{ kind: 'dragon', at: 'sides', size: 9, rot: 0, pos: NaN, turn: 'sideways', cut: 1, fg: 7, level: 9 }] });
assert.deepStrictEqual(junk.pieces[0], { kind: 'boss', at: 'sides', size: 2, rot: 0 });
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(junk))), junk);
const fl = B.cleanSpec({ ...ds, pieces: [{ kind: 'fleur', at: 'sides', size: 1.5, rot: 0, pos: 0.5, turn: 'text', cut: 'stop', fg: 5, fg2: 0, level: 3 }] });
assert.deepStrictEqual(B.cleanSpec(fl), fl);
// position slides along the side, both sides mirror, and a piece never leaves its straight side
for (const [shape, W, H] of [['square', 288, 288], ['pointed', 1700, 1250], ['round', 700, 900]]) {
  const u = H / 2, top = B.sides(shape, W, H, 0)[1][0][1];
  for (const pos of [-1, 0, 1]) for (const size of [0.3, 1, 2]) {
    const sp = B.cleanSpec({ ...ds, corner: 'boss', pieces: [{ kind: 'diamond', at: 'sides', size, rot: 0, pos }] }), pl = B.piecePlaces(sp, shape, W, H, u, 1);
    assert.strictEqual(pl.length, 2);
    assert.ok(Math.abs(pl[0].y - pl[1].y) < 1e-9 && Math.abs(pl[0].x - (W - pl[1].x)) < 1e-9, 'sides mirror');
    for (const p of pl) assert.ok(p.x - p.r >= -1e-9 && p.x + p.r <= W + 1e-9, 'never past the face');
    const R0 = (B.borderSVG(sp, pal, shape, W, H, u, 1).inset - B.SCALE.margin * u) / 2;
    assert.ok(pl[0].y - pl[0].r >= top + R0 - 1e-6 && pl[0].y + pl[0].r <= H - R0 + 1e-6, shape + ' clear of the corners');
  }
}
// size ≤ 1 is today's size; size 2 reaches one s5 past the text start, outer edge on the face edge
{
  const u = 300, sp = s => B.cleanSpec({ ...ds, pieces: [{ kind: 'circle', at: 'sides', size: s, rot: 0 }] });
  const o = B.borderSVG(sp(1), pal, 'square', 700, 900, u, 1), m0 = B.SCALE.margin * u, R0 = (o.inset - m0) / 2;
  const p1 = B.piecePlaces(sp(1), 'square', 700, 900, u, 1)[0], p2 = B.piecePlaces(sp(2), 'square', 700, 900, u, 1)[0];
  assert.ok(Math.abs(p1.r - R0) < 1e-9 && Math.abs(p1.x - (m0 + R0)) < 1e-9);
  assert.ok(Math.abs(p2.x - p2.r) < 1e-9, 'grows inward once it touches the face');
  assert.ok(Math.abs(p2.x + p2.r - (o.inset + B.SCALE.inset * u + B.SCALE.steps[5] * u)) < 1e-6);
}
// rotation: upright keeps rot; base to the text follows the side; outward is that plus 180
{
  const rot = turn => B.piecePlaces(B.cleanSpec({ ...ds, pieces: [{ kind: 'fleur', at: 'sides', size: 1, rot: 15, turn }] }), 'square', 700, 900, 300, 1).map(p => p.rot);
  assert.deepStrictEqual(rot('upright'), [15, 15]);
  assert.deepStrictEqual(rot('text'), [-75, 105]);
  assert.deepStrictEqual(rot('out'), [105, 285]);
}
// the warning: none at size 1, one note at size 2; the sidebar's width can push a piece in
{
  const sp = s => B.cleanSpec({ ...ds, pieces: [{ kind: 'diamond', at: 'sides', size: s, rot: 0 }] });
  assert.ok(B.pieceReach(sp(1), 1).every(r => r.into <= 0));
  assert.ok(B.pieceReach(sp(2), 1)[0].into > 0);
  assert.ok(B.busyness(sp(2), 1).includes('The diamond on the sides reaches into the text. Make it smaller.'));
  const edge = B.cleanSpec({ ...ds, pieces: [{ kind: 'diamond', at: 'sides', size: 1.6, rot: 0 }] });
  assert.ok(B.pieceReach(edge, 0.6)[0].into !== B.pieceReach(edge, 1.5)[0].into, 'width moves the reach');
}
```

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL on the first new assert.
- [ ] **Step 3: Implement cleaning.**
  - Clean each optional field only when it's present and valid, and leave it out otherwise, so old specs clean to themselves. The `junk` test shows the expected result.
  - Raise the size range to [0.3, 2]. Add the library names to the allowed kinds.
- [ ] **Step 4: Implement `piecePlaces` with the growth, position and rotation rules from "Decisions".**
  - `r = size ≤ 1 ? size·R0 : R0 + (size − 1)·(Rmax − R0)`.
  - Inset `o = max(m0 + R0, r)`. Sides come from `sides(shape, W, H, o)`.
  - **Sides:** the centre is the middle of the straight segment, plus `pos × range` upward on both sides. `range = max(0, len/2 − r − R0 − SCALE.gap·u)`, with `len` the straight segment's length at inset o. `side` is 0 and 2.
  - **Top:** the apex at inset o. `pos` moves along x only when `shape === 'square'`, with the same range rule along the top.
  - **Bottom:**
    - with a frieze, keep today's frieze rule, with `r` capped at `fb/2`;
    - without one, use inset o on side 3, with `pos` along x.
  - **Rotation:** the base angle is the walker's tangent at `s` on that side (left side −90°, top 0, right 90°, bottom 180°). `'upright'` uses 0 and `'out'` adds 180. Return `base + rot`.
  - **Diamond aspect:** set `aspect: 0.6` for the diamond, and 1 for everything else.
- [ ] **Step 5: Implement `pieceReach` in units of u.** Do the same arithmetic with u = 1 and a straight side, comparing the inner edge `o + r` with `SCALE.margin + Σ(b.w)·width + SCALE.inset`. Append its notes in `busyness`. Corner shapes are added to `pieceReach` in Task 4.
- [ ] **Step 6: Run `node test.js`.** Expected: `ok`. The old "pieces stay inside the border" assert still holds for size ≤ 1.
- [ ] **Step 7: Commit:** `git commit -am "Let pieces slide along a side, turn with it, and overhang into the text with a warning"`.

---

### Task 3: Draw pieces on a top layer that covers the text

**Files:**
- Modify:
  - `border.js` `borderSVG` (~lines 512–564): move corner and placed pieces into `top`;
  - `app.js` `faceSVG`, `sheetHTML`, `panelHTML` (~lines 296–365);
  - `designer.js` `drawDesigner` (~line 17);
  - `style.css` (~line 191).
- Test: `test.js`

**Interfaces:**
- Consumes: `piecePlaces` (Task 2), `pieceSVG` with `opts` (Task 1).
- Produces:
  - `borderSVG(...) → { svg, top, inset, bottom }`. `top` is a self-contained SVG body: its own `<defs>` from `fxDefs`, with the same wobble and `ds2` wrappers and the shadow filter as the main layer. It is `''` when there are no corner pieces and no placed pieces.
  - Each corner or placed piece's outer group is `<g data-pc transform="translate(x y) rotate(a)">`. `data-pc` is how tests count pieces, because `along` tiles and `paint`'s keyline offset also write `<g transform="translate…`.
  - `faceSVG(...) → { svg, top, W, H, boxes, single }`. Each `box` gains `top`.

- [ ] **Step 1: Write the failing tests.**

```js
// pieces move to the top layer; the bands below them are unchanged
const two = B.borderSVG(withPieces, pal, 'round', 700, 900, 300, 1), pcs = t => (t.match(/data-pc/g) || []).length;
const none = B.borderSVG(B.cleanSpec({ ...withPieces, pieces: [] }), pal, 'round', 700, 900, 300, 1);
assert.strictEqual((two.svg.match(/<g /g) || []).length, (none.svg.match(/<g /g) || []).length, 'no pieces left in the band layer');
assert.ok(pcs(two.svg) === 0 && pcs(two.top) === 3, 'pieces on top');
assert.strictEqual(B.borderSVG(B.cleanSpec({ ...ds, corner: 'block' }), pal, 'round', 700, 900, 300, 1).top, '');
GOLD_PIECES.forEach(([name, shape, h]) => assert.strictEqual(A.hash(goldSVG(name, shape, true)), h, 'pieces unchanged: ' + name));
// a piece's own colours win over the widest band's
const own = B.cleanSpec({ ...ds, pieces: [{ kind: 'circle', at: 'top', size: 1, rot: 0, fg: 4, fg2: 2, level: 1 }] });
assert.ok(B.borderSVG(own, pal, 'square', 700, 900, 300, 1).top.includes(B.col(pal, 4)));
```

  `goldSVG(name, shape, true)` returns `svg + top`, with the pieces' markup canonicalised. Re-record `GOLD_PIECES` in this task, **after** checking in Chrome (Step 6) that the cards look the same as at `0a41caf`. Note in the commit message that it was re-recorded and why.
- [ ] **Step 2: Run `node test.js`.** Expected: FAIL on "pieces on top".
- [ ] **Step 3: Implement the split in `borderSVG`.** Today's `pcs` string becomes the body of `top`. The library kinds pass `{ level, aspect }`, and a piece's `fg`/`fg2` slots, when present, override `ca`.
- [ ] **Step 4: Implement the layer in `app.js`.**
  - **Per-panel cards (side cards, three-frame center):** in `panelHTML`, append `svgImg(box.top, W, H)` with class `border top` **after** the `.text` div, inside the same `.ink`.
  - **One-frame center card:** in `sheetHTML`, wrap the frame image, the panels and the face-level top image in one `<div class="ink">`, in that order. Today the frame `.ink` sits separately before the panels. With this change, pieces cover the panels' text and the whole group still multiplies onto the paper.
  - Always emit the top image, even with an empty SVG, so `holdOld`'s per-index matching stays aligned.
  - `svgImg` takes an optional class: `svgImg(svg, W, H, vb, cls = 'border')`.
- [ ] **Step 5: Add the CSS.**

```css
.ink .ink { mix-blend-mode: normal; filter: none; }   /* a panel inside the one-frame card's ink group: blend and age once */
.ink > .border.top { pointer-events: none; }
```

  Then `drawDesigner` sets `dFace = face.svg + arches + face.top`.
- [ ] **Step 6: Check in Chrome.** Use a set with a boss corner and a top medallion, in side, one-frame and three-frame modes, with aging on.
  - The pieces look as they did at `0a41caf`: check out that commit in a temporary worktree and compare screenshots.
  - With a temporary size-2 side piece, the piece covers the text.
  - Clicking a passage under it still selects it, and ⠿ still drags it.
  - **Print preview:** pieces are present and drawn above the text.
- [ ] **Step 7: Run `node test.js`.** Expected: `ok`.
- [ ] **Step 8: Commit:** `git commit -am "Draw pieces on their own layer above the text"`.

---

### Task 4: Corners from the library

**Files:**
- Modify: `border.js`: `CORNERS`, `cleanSpec`, the corner code in `borderSVG` (~lines 516 and 553–554), `motifRing`'s `blocks`, `pieceReach`.
- Test: `test.js`

**Interfaces:**
- Consumes: `shapeSVG` (Task 1), the top layer (Task 3), the growth rule (Task 2).
- Produces:
  - `spec.corner ∈ CORNERS ∪ Object.keys(SHAPES)`.
  - Optional fields, left out unless set and valid:
    - `spec.cornerOn ∈ 'all' | 'top'`;
    - `spec.cornerSize ∈ [0.3, 2]`;
    - `spec.cornerLevel ∈ {1, 2, 3}`.
  - The defaults (`'all'`, 1, 2) apply when drawing.

- [ ] **Step 1: Write the failing tests.**

```js
// corners from the library: four, or the top two over blocks; old corner values unchanged; junk cleaned
const cs = (o) => B.cleanSpec({ ...ds, corner: 'diamond', ...o });
const tops = sp => (B.borderSVG(sp, pal, 'square', 700, 900, 300, 1).top.match(/data-pc/g) || []).length;
assert.strictEqual(tops(cs({})), 4);
assert.strictEqual(tops(cs({ cornerOn: 'top' })), 2);
assert.ok(B.borderSVG(cs({ cornerOn: 'top' }), pal, 'square', 700, 900, 300, 1).svg.includes('<rect'), 'bottom corners get blocks');
const cj = B.cleanSpec({ ...ds, corner: 'fleur', cornerOn: 'x', cornerSize: 'big', cornerLevel: 0 });
assert.deepStrictEqual([cj.corner, 'cornerOn' in cj, 'cornerSize' in cj, 'cornerLevel' in cj], ['fleur', false, false, false]);
assert.deepStrictEqual(B.cleanSpec(cs({ cornerOn: 'top', cornerSize: 1.4, cornerLevel: 3 })), cs({ cornerOn: 'top', cornerSize: 1.4, cornerLevel: 3 }));
assert.ok(B.pieceReach(cs({ cornerSize: 2 }), 1).some(r => r.place === 'corners' && r.into > 0));
```

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Position:** a corner shape is centred where the boss and rosette corners sit today (`cc` on both axes; `sy` for the top on arched shapes). For `cornerSize > 1`, the centre moves inward along the diagonal by the same growth rule, so the outer edge stays on the face.
  - **Drawing:** `{ level: cornerLevel, aspect: 1 }`, with no rotation for symmetric shapes. Shapes with `turns` get their base towards the text along the diagonal: −45°, 45°, 135° and −135° clockwise from the top left.
  - **Blocks:** with `'top'`, `motifRing` still draws blocks, but only at the two bottom corners. Pass which corners get blocks instead of a boolean.
  - **Reach:** `pieceReach` adds `{ name, place: 'corners', into }`.
- [ ] **Step 4: Run `node test.js`.** Expected: `ok`, including `GOLD_BANDS` and `GOLD_PIECES`.
- [ ] **Step 5: Commit:** `git commit -am "Let any library shape take the corners, on all four or the top two"`.

---

### Task 5: Bands stop and curl around a piece

**Files:**
- Modify:
  - `art.js` `along` (~line 195): optional end padding;
  - `border.js`: `motifRing`, `pathBand`/`pathOne`, `borderSVG`'s band loop, plus new `subPath`, `nearestS`, `voluteGeom` and `tendrilSVG`.
- Test: `test.js`

**Interfaces:**
- Consumes: `piecePlaces` (`side`, `s`, `r`, `piece.cut`) from Task 2.
- Produces:
  - `Art.along(pts, tile, pad, draw, pad2 = pad)`: `pad` at the start, `pad2` at the end.
  - `Border.subPath(pts, s0, s1) → pts`: the polyline between arc lengths s0 and s1.
  - `Border.voluteGeom(p, dir, side, w) → [x, y][]`. `p` is the collar point, `dir` a unit vector towards the piece, and `side` ±1 (which way it curls).
  - `tendrilSVG(pts, w0, w1, colors, Q) → string`: one tapering outline, filled with `colors.fg` and painted.
  - `pathOne(b, side, w, colors, Q, cuts = [])` and `motifRing(..., cuts = [[], [], [], []])`. Cuts are `[s0, s1]` intervals per side, in arc length along that band's centreline.

- [ ] **Step 1: Write the failing tests.**

```js
// a volute stays inside its band and short of the piece
for (const side of [-1, 1]) {
  const v = B.voluteGeom([100, 50], [0, -1], side, 20);
  assert.ok(v.every(([x, y]) => Math.abs(x - 100) <= 10 + 1e-9), 'volute inside the band');
  assert.ok(v.every(([, y]) => y <= 50 + 1e-9 && 50 - y <= 0.6 * 20), 'volute ahead of the collar, short of the piece');
  assert.ok(Math.sign(v.at(-1)[0] - 100) === side, 'curls to its side');
}
assert.deepStrictEqual(B.subPath([[0, 0], [10, 0], [10, 10]], 5, 15), [[5, 0], [10, 0], [10, 5]]);
// "stop and curl": no motif tile and no rope inside the cut; "run under" draws the band as before
{
  const rope = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'rope', w: 0.06, size: 0.6 }], corner: 'none' });
  const run = B.cleanSpec({ ...rope, pieces: [{ kind: 'diamond', at: 'sides', size: 1, rot: 0, turn: 'text' }] });
  const stop = B.cleanSpec({ ...rope, pieces: [{ kind: 'diamond', at: 'sides', size: 1, rot: 0, turn: 'text', cut: 'stop' }] });
  const a = B.borderSVG(run, pal, 'square', 700, 900, 300, 1), b = B.borderSVG(stop, pal, 'square', 700, 900, 300, 1);
  assert.strictEqual(a.svg, B.borderSVG(rope, pal, 'square', 700, 900, 300, 1).svg, 'run under leaves the band alone');
  const p = B.piecePlaces(stop, 'square', 700, 900, 300, 1)[0];
  const ys = [...b.svg.matchAll(/translate\(([\d.]+) ([\d.]+)\)/g)].map(m => [+m[1], +m[2]]).filter(([x]) => Math.abs(x - p.x) < 15);
  assert.ok(ys.every(([, y]) => Math.abs(y - p.y) > p.r), 'nothing of the band drawn under the piece');
  const dots = B.cleanSpec({ ...stop, bands: [{ ...ds.bands[0], el: 'dots', w: 0.06 }] });
  const t = [...B.borderSVG(dots, pal, 'square', 700, 900, 300, 1).svg.matchAll(/translate\(([\d.]+) ([\d.]+)\) rotate/g)].map(m => [+m[1], +m[2]]);
  assert.ok(t.filter(([x]) => Math.abs(x - p.x) < 15).every(([, y]) => Math.abs(y - p.y) > p.r), 'tiles stop short of the piece');
}
```

  The rope-check regex depends on how `ropeSVG` writes its transforms. Adjust it to whatever marks a rope piece's centre, but keep the assertion's meaning.
- [ ] **Step 2: Run `node test.js`.** Expected: FAIL on `voluteGeom`.
- [ ] **Step 3: Implement `subPath`, `nearestS` and `voluteGeom`.**
  - The volute is the spike's curve, scaled by w:
    - a quadratic Bézier from `p`, with its control at `p + dir·0.24w`, ending at `q = p + dir·0.34w + n·0.17w`, where `n` is `dir` turned towards `side`;
    - then a logarithmic spiral from `q` with tangent `q − control`, start radius 0.1w, 1.25 turns, shrinking by 3.4, turning outward (towards `side`).
  - **Taper:** `tendrilSVG` tapers from 0.13w to 0.035w as one outline, like `curlOutline`.
- [ ] **Step 4: Implement the cuts in `borderSVG`.**
  - **Which bands:** for each piece with `cut: 'stop'`, and each band whose inset range overlaps `[o − r, o + r]`, project the piece centre onto that band's side centreline (`nearestS`).
  - **Tile bands:** the cut is `[s − r − g, s + r + g]`, where `g = SCALE.steps[1]·u`.
  - **Path bands:** the cut is `[s − r − 0.6w, s + r + 0.6w]`, which leaves room for the curls.
  - **Tile bands, drawing:** `motifRing` draws each side as the runs outside its cuts, with `along(run, tile, w/2 at a corner end, 0 at a cut end)`.
  - **Path bands, drawing:**
    - `pathOne` computes `pathAlong` over the whole side as now, so the waves still fit the side. It slices the result at the cut ends; `pathAlong` samples uniformly in s, so slice by index.
    - It draws rope, plait or vine on each run, and skips swag studs inside a cut.
    - At each cut end it adds a collar, `pieceSVG('boss', 0.21w)`, and two `tendrilSVG(voluteGeom(end, towards the piece, ±1, w))`.
  - **Ground:** the band's ground is untouched, so it shows behind the piece.
- [ ] **Step 5: Run `node test.js`.** Expected: `ok`, with `GOLD_*` unchanged and `borderSVG under 150 ms` still passing.
- [ ] **Step 6: Check in Chrome** against mockup B, using the rope-swag built-in with a straight path and a diamond on the sides set to "stop and curl". Check the plait and the vine too.
  - Curls stay inside the band and don't touch the diamond.
  - No half tile sits next to the cut on a dots band.
- [ ] **Step 7: Commit:** `git commit -am "Let bands stop at a piece: tiles end whole, ropes split and curl"`.

---

### Task 6: Designer controls, the sidebar note and DESIGN.md

**Files:**
- Modify:
  - `designer.js`: `PIECE_NAMES` (~line 177), the `pieces` block in `dBuildControls` (~lines 222–226), and the `addp` handler (~line 292);
  - `index.html`: the Border `<details>` (~line 93);
  - `app.js`: `syncControls` and the `border.width` input path;
  - `style.css`;
  - `DESIGN.md`: the Borders section and "Nothing overhangs";
  - `TODO.md`.
- Test: browser check (UI code has no Node tests here).

**Interfaces:**
- Consumes:
  - `SHAPE_NAMES`, the piece fields and `pieceReach`/`busyness` (Task 2);
  - the corner fields (Task 4);
  - `cut` (Task 5).

- [ ] **Step 1: Pieces in the designer's "Corners and pieces" section.**
  - **Corner tiles:** Block, Boss, Rosette, Capitals, None, then each shape with a small preview drawn by `pieceSVG` through `svgImg`. When the corner is a shape, add:
    - tiles "On: All four / Top two";
    - a Size slider (`cornerSize`, 0.3–2, ends Small / Overhang);
    - a Detail slider (`cornerLevel`, 1–3, step 1, ends Plain / Rich).
  - **Each piece:**
    - Size (0.3–2, ends Small / Overhang);
    - Position (−1…1, ends Down / Up on the sides, Left / Right on the top and bottom). Hide it for a top piece on an arched card;
    - Detail (library shapes only);
    - rotation tiles "Upright / Base to the text / Base outward" (`turn`), shown for the old pieces and for shapes with `turns`;
    - Turn (the existing slider);
    - Main and Second colour swatches (`fg`, `fg2`). When a field is missing, show the widest band's slot;
    - tiles "Bands: Run under / Stop and curl" (`cut`).
  - **Add a piece:** the kind tiles list the old four, then the shapes, with previews. A new piece gets `{ kind, at, size: 0.8, rot: 0, pos: 0, turn: 'text', fg, fg2 }`, with `fg`/`fg2` taken from the widest band. Its `level` is 2 for shapes.
  - Every change goes through `setK`, `dTouched` and `dDone`, as the existing sliders do, so undo covers it.
- [ ] **Step 2: The sidebar note.**
  - Add `<p class="note warn" id="borderNote" hidden></p>` above "Generate a new border".
  - Fill it with the piece-reach lines from `busyness(state.border.spec, state.border.width)`, joined with spaces, and hide it when there are none.
  - Update it in `syncControls` and on every `border.width` input event, so it changes while the slider moves.
- [ ] **Step 3: Update DESIGN.md.**
  - Replace the "Nothing overhangs" bullet with:
    - pieces may overhang up to one s5 past the text start;
    - text never moves;
    - pieces are drawn on a top layer that covers the text and takes no mouse events;
    - a note warns in the designer and the sidebar.
  - Add bullets for:
    - the shape library (names, Detail 1–3, `turn`);
    - piece position;
    - library corners (`cornerOn`, `cornerSize`, `cornerLevel`);
    - "stop and curl".
  - Mark the spec's Part 1 as built in `docs/building-blocks-review.md`'s roadmap, as projects 1 and 2 are marked.
  - Remove the "Border pieces that overhang into the text…" idea from `TODO.md`'s list, or reword it as "with the text flowing round them", since overhang now exists without flow.
- [ ] **Step 4: Check in Chrome.**
  - Add a fleur-de-lis on the sides. Slide it, turn it "Base to the text", raise Detail to 3, then set Size to Overhang. The designer's Notes show the warning, and the piece covers the text.
  - Close the designer and move the sidebar's Width slider. The note appears and disappears live.
  - Set the corners to Diamond, then "Top two". Undo steps back through each change. Cancel restores the border.
  - Reload: everything persists. A border saved before this work opens unchanged.
- [ ] **Step 5: Run `node test.js`.** Expected: `ok`.
- [ ] **Step 6: Commit:** `git commit -am "Add shape pieces, corners and overhang to the designer, and warn in the sidebar"`.
