# Symmetry Part 2: Bands Built from Shapes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new band pattern, "Shapes": a first shape and an optional second shape alternating with it, joined by links (none, a line, diagonals or a zigzag), each shape with its own size, detail and direction, plus eight ready-made shape patterns in the band's pattern picker.

**Architecture:**
- **Spec:** `'shapes'` joins `ELEMENTS`. A shapes band carries three optional fields, `shape`, `shape2` and `links`/`link`. `cleanBand` adds them only when `el === 'shapes'`, so every other band cleans exactly as now.
- **Drawing:** `shapeBand(b)` returns an object that looks like a `MOTIFS` entry (`tile`, `draw`) plus `under` (the links) and `odd`. `motifRing` and `dividerSVG` use it in place of `MOTIFS[b.el]`. Shapes are drawn with Part 1's `shapeSVG`, so a diamond on a band matches a diamond piece.
- **Tiles:** the shapes go through the existing `along` machinery, which gives them corner padding, whole tiles per run and runs cut round pieces. `along` gains one change: it passes the tangent angle to `draw`, so "Upright" can undo a side's turn.

**Tech Stack:** Plain JS, classic `<script>` tags, no build, no dependencies. Tests are `node test.js` (plain `assert`, including the gold renders that pin old borders). UI checks use headless Chrome screenshots (`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --screenshot=… file://…`). The Yab tools don't work here (see memory).

**Spec:** `docs/superpowers/specs/2026-12-01-symmetry-design.md`: Part 2 goals, "Part 2 in detail", "Constraints", and the mockup `2026-12-01-symmetry-mockup-bands.png`.

## Global Constraints

- **Old borders unchanged.** Every saved border, built-in and saved set draws as before, and the gold renders in `test.js` pass without being re-recorded. Specs stay `v: 1`. `cleanSpec` stays idempotent. A band that isn't `'shapes'` never gains the new fields.
- **Colours** are palette slots (0–5, 9 paper, −1 none), never hex.
- **Sizes** are fractions of the band width `w`. No loose pixel values.
- **Copy** is sentence case and plain words, with no maths terms: "Shapes", "First shape", "Second shape", "Links", "Diagonals", "Zigzag", "Base to the text", "Base outward", "Upright", "Every other turned".
- **Speed:** the test `borderSVG under 150 ms` keeps passing, and gets a heavy shapes band added (Task 2).
- **Load order** is unchanged: `text.js`, `art.js`, `border.js`, `app.js`, `designer.js`, `palette.js`.

## Decisions this plan makes (within what the spec leaves to the builder)

- **Fields** on a shapes band:
  - `shape: { kind, size, level, turn }`, required on a shapes band. The default is `{ kind: 'circle', size: 0.7, level: 1, turn: 'text' }`.
  - `shape2`: the same fields, or absent for none. When the user first picks a second shape it starts as `{ kind, size: 0.4, level: 1, turn: 'text' }`.
  - `links: 'none' | 'line' | 'diagonal' | 'zigzag'`, default `'none'`.
  - `link`: a colour slot, default 5 (gold).
  - Ranges: `kind` is one of `Object.keys(SHAPES)`, `size` runs 0.3–1, `level` is 1–3, and `turn` is `'text' | 'out' | 'upright' | 'alt'`.
- **Shape colours reuse the band's `fg` and `fg2`** instead of adding new slots. The first shape takes `fg` as its main colour and `fg2` inside. The second shape is the other way round. So the band's existing Main and Second swatches are the two shapes' colours, and the designer relabels them "First shape" and "Second shape" on a shapes band. Presets don't change colours.
- **Radius:** R = size × 0.45w. A diamond is drawn tall across the band, as in mockup 2: `shapeSVG('diamond', 0.6R, { aspect: 1 / 0.6 })`.
- **Tile length:** one shape per tile. `tile = 2·Rmax·(2.2 − 1.05·density)`, where Rmax is the larger of the two shapes' R. Density 1 gives 1.15 diameters and density 0 gives 2.2. Density uses the band's existing `density` field and slider.
- **Odd counts with two shapes:** when `shape2` is set, every run holds an odd number of tiles, so it starts and ends on the first shape and both ends of a side match. Shape *j* = i % 2 sits in tile *i*.
- **Direction** (`shapeTurn`), as extra degrees inside the tile's frame, where local −y points outward:
  - `text`: 0;
  - `out`: 180;
  - `upright`: −a, where a is the tangent angle `along` passes;
  - `alt`: 180 on every other occurrence *of that shape* (occurrence k = `shape2 ? floor(i / 2) : i`), else 0.
- **Links** are drawn under the shapes, in a separate `along` pass. Each tile draws only inside its own −L/2 to L/2, at reach e = 0.38w from the centreline:
  - `line`: (−L/2, 0) to (L/2, 0);
  - `diagonal`: two V's, (−L/2, 0) to (0, −e) to (L/2, 0) and (−L/2, 0) to (0, e) to (L/2, 0). Together they make the diamond lattice of mockup 4, with each shape in a cell and the lines crossing between neighbours;
  - `zigzag`: one V per tile, pointing to −e on even tiles and +e on odd ones, so the line runs shape to shape along alternate edges.

  Because `along` already pads each side by w/2, links never enter a corner's square.
  - Each link is drawn with `Q.strand`, width 0.05w, in slot `link`: one path per tile, with both V's of `diagonal` in one `d`.
- **The bottom frieze doesn't offer Shapes** (it has no shape fields). `cleanSpec` cleans `frieze.el` against `ELEMENTS` minus `'shapes'`.
- **The divider** reuses the innermost band, as now, so a shapes innermost band draws shapes down the divider.
- **The generator doesn't pick Shapes bands** in this part. Adding them to its pick lists would change every seed's output and the colour-role tests. This is left for later.
- **Busyness:** a shapes band counts as "detailed" when its links aren't `'none'` or either shape has level ≥ 2.
- **Direction tiles show only for shapes with a top and bottom** (`SHAPES[kind].turns`: triangle, five-point star, fleur-de-lis), as for pieces in Part 1.
- **Switching a band from Shapes to another pattern drops its shape fields** (`cleanSpec` runs on every change). Switching back starts from the defaults again.

## Review Focus

1. **A piece set to "stop and curl" over a shapes band:** each run still holds whole, odd tiles. A run too short for half a tile draws nothing, and links never spill past the cut. *(Test in Task 2.)*
2. **Arched tops:** shapes follow the arch, and "Upright" keeps a fleur-de-lis standing up all the way round the curve. *(Test in Task 2 via `shapeTurn` and a render, check in Task 4.)*
3. **The narrowest band (s0) with detail 3 and diagonals** draws without error and inside the 150 ms budget. *(Test in Task 2.)*
4. **A shapes band as the innermost band on a one-frame center card:** the divider draws shapes, not an empty strip. *(Test in Task 2.)*
5. **Old specs, and a hand-edited file with junk shape fields,** clean to something drawable and idempotent, and a `frieze.el` of `'shapes'` falls back. *(Test in Task 1.)*

---

### Task 1: Spec fields for a shapes band

**Files:**
- Modify: `border.js` (`ELEMENTS`, `cleanBand`, `cleanSpec`'s frieze line, `API`)
- Modify: `designer.js:176` (`EL_NAMES` gains `shapes: 'Shapes'`), `designer.js:205` (`elTiles` takes an optional list, and the frieze call passes `Border.ELEMENTS` without `'shapes'`)
- Test: `test.js` (append after the Part 1 piece tests)

**Interfaces:**
- Produces: `Border.ELEMENTS` ending in `'shapes'`; `Border.LINKS = ['none', 'line', 'diagonal', 'zigzag']`; `Border.BAND_TURNS = ['text', 'out', 'upright', 'alt']`; a cleaned shapes band `{ ...BAND fields, shape: {kind, size, level, turn}, shape2?: {…}, links, link }`.

- [ ] **Step 1: Write the failing tests**

```js
// shapes bands: new fields only on shapes bands, cleaned and idempotent
assert.ok(!('shape' in B.cleanSpec(ds).bands[0]), 'other bands gain nothing');
const sb = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'shapes' }] }).bands[0];
assert.deepStrictEqual([sb.shape, sb.shape2, sb.links, sb.link], [{ kind: 'circle', size: 0.7, level: 1, turn: 'text' }, undefined, 'none', 5]);
const sj = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'shapes', shape: { kind: 'dragon', size: 9, level: 7, turn: 'sideways' }, shape2: 'x', links: 'wiggle', link: 12 }] });
assert.deepStrictEqual(sj.bands[0].shape, { kind: 'circle', size: 1, level: 1, turn: 'text' });
assert.ok(!('shape2' in sj.bands[0]) && sj.bands[0].links === 'none' && sj.bands[0].link === 5);
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(sj))), sj);
const s2 = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'shapes', shape: { kind: 'fleur', size: 0.9, level: 2, turn: 'alt' }, shape2: { kind: 'cross', size: 0.4, level: 1, turn: 'upright' }, links: 'zigzag', link: 0 }] });
assert.deepStrictEqual(B.cleanSpec(s2), s2);
assert.strictEqual(B.cleanSpec({ ...ds, frieze: { el: 'shapes', bg: 3, fg: 1, fg2: 2 } }).frieze.el, 'rosette', 'no shapes frieze');
```

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL at "other bands gain nothing" or the default-shape assert.

- [ ] **Step 3: Implement the cleaning in `border.js`.** Use a helper `cleanBandShape(raw, d)` with `num`/`one` as `cleanPiece` does. A missing, non-object or junk `shape` falls back field by field to the default. A non-object `shape2` is dropped. Add the `designer.js` lines from **Files** above, so the picker doesn't show "undefined".

- [ ] **Step 4: Run `node test.js`.** Expected: all pass, gold renders included.

- [ ] **Step 5: Commit** `border.js designer.js test.js`: "Add the Shapes band's fields and clean them".

---

### Task 2: Draw a shapes band

**Files:**
- Modify: `art.js:202` (`along` calls `draw(step, i, a)`)
- Modify: `border.js`:
  - new `shapeTurn`, `fitCount` and `shapeBand` near `MOTIFS`;
  - `motifRing` takes the band `b` in place of `motif` and `density`;
  - `colorsOf` gains `link`;
  - `borderSVG`'s `motifRing` call;
  - `dividerSVG`;
  - `busyness`'s detailed check;
  - `API`.
- Test: `test.js`, and add to the heavy speed test at `test.js:145`.

**Interfaces:**
- Consumes: Task 1's band fields; Part 1's `shapeSVG(kind, r, { level, aspect }, colors, Q)`.
- Produces:
  - `shapeTurn(turn, a, k) -> degrees`;
  - `fitCount(len, tile, odd) -> n`: n ≥ 1, the nearest count to `len / tile`, and odd when `odd` is true (from an even nearest count, step to whichever odd neighbour is nearer to `len / tile`);
  - `shapeBand(b) -> { tile, odd, draw(L, w, c, i, Q, a), under(L, w, c, i, Q) }`, where `tile` is in units of w like `MOTIFS` (Task 3 fills in `under`; until then it returns `''`);
  - `motifRing(shape, W, H, c, w, b, colors, blocks, Q, cuts)`.

- [ ] **Step 1: Write the failing tests**

```js
// shapes bands draw: direction, odd runs, divider, speed
assert.deepStrictEqual(['text', 'out', 'upright'].map(t => B.shapeTurn(t, -90, 0)), [0, 180, 90]);
assert.deepStrictEqual([0, 1, 2, 3].map(k => B.shapeTurn('alt', 0, k)), [0, 180, 0, 180]);
for (const len of [100, 130, 190, 260, 333]) { const n = B.fitCount(len, 30, true); assert.ok(n % 2 === 1 && Math.abs(len / 30 - n) <= 1, 'odd and nearest'); }
assert.strictEqual(B.fitCount(120, 30, false), 4);
assert.strictEqual(B.fitCount(5, 30, true), 1);
const shp = (o = {}) => B.cleanSpec({ ...ds, corner: 'block', bands: [{ ...ds.bands[0], el: 'shapes', w: 0.05, ...o }] });
const pairs = shp({ shape2: { kind: 'circle', size: 0.4, level: 1, turn: 'text' } });
assert.ok(B.borderSVG(pairs, pal, 'square', 700, 900, 300).svg.length > B.borderSVG(shp({ el: 'plain' }), pal, 'square', 700, 900, 300).svg.length, 'shapes draw');
// with two shapes every run is odd, also either side of a cut: a stub painter counts tiles (level 1 = two paints per shape)
const Qs = { paint: () => '<s/>', strand: () => '' }, all = [[-1, 1e4]];
const tilesIn = cuts => (B.motifRing('square', 700, 900, 20, 16, pairs.bands[0], { fg: 'a', fg2: 'b', link: 'c' }, false, Qs, cuts).match(/<s\/>/g) || []).length / 2;
assert.strictEqual(tilesIn([[], all, all, all]) % 2, 1, 'one run: odd');
assert.strictEqual(tilesIn([[[300, 340]], all, all, all]) % 2, 0, 'two odd runs either side of a cut');
assert.ok(B.dividerSVG(shp(), pal, 'band', 300).draw(0, 0, 400).length > B.dividerSVG(shp({ el: 'plain' }), pal, 'band', 300).draw(0, 0, 400).length, 'divider draws shapes');
assert.ok(B.busyness(B.cleanSpec({ ...ds, bands: [0, 1, 2].map(() => ({ ...ds.bands[0], el: 'shapes', w: 0.03, shape: { kind: 'star8', size: 1, level: 2, turn: 'text' } })) })).some(t => /detailed/.test(t)));
```

Also change the speed test at `test.js:145`, so `heavy` holds a fourth band, `{ el: 'shapes', w: 0.012, shape: { kind: 'star8', size: 1, level: 3, turn: 'upright' }, shape2: { kind: 'fleur', size: 1, level: 3, turn: 'alt' }, links: 'diagonal', density: 1 }`. `capWidths` narrows the others to fit.

The odd-runs check needs `motifRing` added to `API`. A cut that covers a whole side leaves no run there, so `all` isolates side 0.

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL with `B.shapeTurn is not a function`.

- [ ] **Step 3: Implement.**
  - `shapeBand(b)`: radius, diamond aspect, tile length, colour swap and `shapeTurn` exactly as in "Decisions". `draw` wraps `shapeSVG` in `<g transform="rotate(…)">` only when the turn isn't 0.
  - In `motifRing`, take `M = b.el === 'shapes' ? shapeBand(b) : MOTIFS[b.el] || MOTIFS.plain`, and keep the dots/beads density factor as it is.
  - When `M.odd`, each run's tile is `runLen / fitCount(runLen, tile, true)`, where runLen is the run's length minus its pads. Then `along`'s own rounding lands on that count.
  - Call `along` twice per run when `M.under` exists: links first, then shapes.
  - `dividerSVG` picks `M` the same way. The `along` change in `art.js` is the one-argument addition, and every existing caller ignores it.

- [ ] **Step 4: Run `node test.js`.** Expected: all pass, the gold renders unchanged and the speed test under 150 ms.

- [ ] **Step 5: Commit** `art.js border.js test.js`: "Draw Shapes bands: one or two shapes, direction, whole runs".

---

### Task 3: Links between the shapes

**Files:**
- Modify: `border.js` (new `linkPath`; `shapeBand`'s `under`; `API`)
- Test: `test.js`

**Interfaces:**
- Consumes: `shapeBand` from Task 2.
- Produces: `linkPath(links, L, w, i) -> d` (an SVG path string, `''` for `'none'`), with tile-local coordinates.

- [ ] **Step 1: Write the failing tests**

```js
// links stay inside their tile and near the band's edges, and join tile to tile
const xy = d => (d.match(/-?\d*\.?\d+/g) || []).map(Number);
for (const k of ['line', 'diagonal', 'zigzag']) for (const i of [0, 1]) {
  const n = xy(B.linkPath(k, 40, 20, i));
  for (let j = 0; j < n.length; j += 2) assert.ok(Math.abs(n[j]) <= 20 + 1e-9 && Math.abs(n[j + 1]) <= 0.38 * 20 + 1e-9, k + ' inside its tile');
  assert.ok(n[1] === 0 && n[n.length - 1] === 0, k + ' starts and ends on the centreline');
}
assert.strictEqual(B.linkPath('none', 40, 20, 0), '');
assert.notStrictEqual(B.linkPath('zigzag', 40, 20, 0), B.linkPath('zigzag', 40, 20, 1), 'zigzag alternates');
const lk = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'shapes', w: 0.05, links: 'diagonal' }] });
const svgL = B.borderSVG(lk, pal, 'square', 700, 900, 300).svg, svgN = B.borderSVG({ ...lk, bands: [{ ...lk.bands[0], links: 'none' }] }, pal, 'square', 700, 900, 300).svg;
assert.ok(svgL.indexOf(B.col(pal, 5)) >= 0 && svgL.length > svgN.length, 'links drawn in gold');
```

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL with `B.linkPath is not a function`.

- [ ] **Step 3: Implement `linkPath`** using the geometry in "Decisions". Set `shapeBand`'s `under` to `Q.strand(linkPath(b.links, L, w, i), c.link, 0.05 * w)`, or `''` when `links` is `'none'`.

- [ ] **Step 4: Run `node test.js`.** Expected: all pass.

- [ ] **Step 5: Commit** `border.js test.js`: "Link shapes with a line, diagonals or a zigzag".

---

### Task 4: Ready-made shape patterns and the designer

**Files:**
- Modify: `border.js` (new `SHAPE_BANDS` table, exported)
- Modify: `designer.js`, `dBuildControls` band section and the `change` handler
- Modify: `DESIGN.md`, Borders section (one new bullet)
- Test: `test.js`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: `Border.SHAPE_BANDS: [{ id, name, band: { shape, shape2?, links, density } }]`.

- [ ] **Step 1: Write the failing test**

```js
// ready-made shape patterns: eight, unique, already clean, and they draw
assert.strictEqual(B.SHAPE_BANDS.length, 8);
assert.strictEqual(new Set(B.SHAPE_BANDS.map(p => p.id)).size, 8);
for (const p of B.SHAPE_BANDS) {
  const b = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'shapes', ...p.band }] }).bands[0];
  for (const k of Object.keys(p.band)) assert.deepStrictEqual(b[k], p.band[k], p.id + ' is clean');
}
```

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL with `Cannot read properties of undefined (reading 'length')`.

- [ ] **Step 3: Add `SHAPE_BANDS`**, the spec's seven patterns plus one, with these ids and names:
  - `circles` "Circles": circle 0.7, no links;
  - `diamond-dot` "Diamond and dot": diamond 0.9 + circle 0.35;
  - `fleur-turned` "Fleurs turned": fleur 0.9, `alt`;
  - `diamond-lattice` "Diamond lattice": diamond 0.7, diagonals;
  - `quatrefoil-lattice` "Quatrefoil lattice": quatrefoil 0.85 at level 2, + circle 0.3, diagonals;
  - `star-line` "Stars on a line": star6 0.75, line;
  - `fleur-cross` "Fleur and cross": fleur 0.9 + cross 0.45, zigzag;
  - `cross-dot` "Cross and dot": cross 0.6 + circle 0.3, line.

  Level 1 and density 0.5 apply unless stated otherwise.

- [ ] **Step 4: Run `node test.js`.** Expected: all pass.

- [ ] **Step 5: Build the designer controls** in the Bands section, all through `setK`, `dTouched` and `dDone`, so undo works as now:
  - **"Shape patterns"** tiles under Pattern, always shown, with each preview from `dStrip({ ...b, el: 'shapes', ...p.band }, …)`. Picking one (a local radio, `name="dpreset"`) does `Object.assign(b, { el: 'shapes' }, structuredClone(p.band))` and deletes `b.shape2` when the preset has none.
  - When `b.el === 'shapes'`:
    - **"First shape":** shape tiles from `dPieceThumb` on `bands.N.shape.kind`; Size (`shape.size`, 0.3–1, labelled "Small" to "Full"); Detail (`shape.level`, 1–3); Direction, only when `SHAPES[kind].turns`, with four tiles: "Base to the text", "Base outward", "Upright", "Every other turned";
    - **"Second shape":** a "None" tile plus the shape tiles (a local radio, `name="dshape2"`). "None" deletes `b.shape2`, and a shape sets `b.shape2 = { ...(b.shape2 || { size: 0.4, level: 1, turn: 'text' }), kind }`. When set, it has the same Size, Detail and Direction controls on `bands.N.shape2.*`;
    - **"Links":** four tiles (None, Line, Diagonals, Zigzag), then `dSwatches('Links', P + 'link', b.link)` when they aren't None;
    - **the Density slider:** add `'shapes'` to the `['scroll', 'dots', 'beads']` list;
    - **the swatch labels:** Main and Second read "First shape" and "Second shape".

- [ ] **Step 6: Add the DESIGN.md bullet** after "The shape library": **"Bands built from shapes."** Say that a Shapes band holds one or two alternating library shapes with links. It uses the band's Main and Second colours. Runs hold whole tiles, an odd count when there are two shapes. Direction is per shape. The frieze and the generator don't use it.

- [ ] **Step 7: Check in Chrome.** Use headless screenshots of a square card and a pointed-arch card, with the designer open on a Shapes band, for each of the eight presets.
  - Each looks like its row in `2026-12-01-symmetry-mockup-bands.png`.
  - Fleurs set to "Upright" stand up on all four sides and round the arch.
  - No link enters a corner block.
  - A "stop and curl" diamond on the sides leaves whole shapes either side.
  - A one-frame center card with the Shapes band innermost shows shapes down the divider.
  - Switching to Rope and back to Shapes gives circles.

- [ ] **Step 8: Run `node test.js` once more, then commit** `border.js designer.js DESIGN.md test.js`: "Add ready-made shape patterns and the Shapes controls in the designer".
