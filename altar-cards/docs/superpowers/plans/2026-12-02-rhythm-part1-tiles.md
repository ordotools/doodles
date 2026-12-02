# Rhythm Part 1: the common unit for tile and Shapes bands — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every tile and Shapes band, the bottom frieze and the divider space their elements on one common unit per border, centred on each side's middle, with a per-band Spacing and an On/Between shift, so bands line up on or between each other.

**Architecture:** A small rhythm core in `border.js`:
- `borderUnits` gives each side its stretched unit and its anchor point.
- `tileGrid` places whole tiles from the anchor outward, easing over the last two tiles into the corners.

`motifRing`, the frieze and `dividerSVG` all draw through it. Bands gain `space` and `shift`, which `cleanSpec` derives for old specs (now `v: 2`). Path bands (rope, plait, vine, strands) don't change until Part 2.

**Tech Stack:** Plain JS, classic scripts, no build. Tests are asserts in `node test.js`.

**Spec:** `docs/superpowers/specs/2026-12-02-rhythm-design.md`

## Global Constraints

- No build or backend. Classic `<script>` tags, runs from `file://`. Border code in `border.js`, designer in `designer.js`.
- Sizes come from `Border.SCALE` or are fractions of the band width or `u`. Never a loose pixel value.
- Every loaded spec passes through `cleanSpec`. New fields are cleaned with ranges and enums.
- Copy: sentence case, plain words, no maths terms. "Unit" is fine, "period" isn't.
- Colours are palette slots.
- `borderSVG` on the heaviest test border stays under 150 ms (existing assert).
- Path bands (`PATH_ELEMENTS`) and plain bands carry no `space`/`shift` and draw exactly as today.
- Each new piece of geometry gets an assert in `node test.js`.

## Review Focus

1. **A band switched in the designer from rope to dots has no `space` field.** It should draw at its natural spacing, and the Spacing slider should show that value. *(Task 3 test: no `space` draws the same as `space: naturalSpace(b)`.)*
2. **Very short runs:** a small center column or a narrow custom card, where a side holds fewer than four tiles. The run should fill evenly with no NaN and no empty side. *(Task 1 test on `tileGrid(0, 25, …)`.)*
3. **A band widened past what its spacing allows.** Drawing should step to a wider spacing so elements never overlap. *(Task 1 test on `drawnSpace`.)*
4. **The sidebar's Width multiplier (`width` 1.5).** The unit should scale with it and bands should still line up. *(Task 3 alignment test runs at width 1 and 1.5.)*
5. **An imported file with junk `space`/`shift`.** The spec should clean to the derived values, not throw. *(Task 2 test.)*

---

### Task 1: The rhythm core

**Files:**
- Modify: `border.js`: add to `SCALE` (line ~17); new helpers after `runsOf` (~line 600); export in `API`.
- Test: `test.js`

**Interfaces:**
- Produces:
  - `SCALE.unit = STEPS[4]` (0.048, in u).
  - `SPACES = [0.25, 0.5, 1, 1.5, 2, 3, 4]`.
  - `snapSpace(x: number) -> number`: nearest in SPACES on a log scale, clamped to the ends.
  - `tilesPer(b) -> 1|2|4`: tiles in one repeat. `MOTIFS[el].q || 1`. For shapes, today's `fit[0]` rule: two shapes with either alternating turn → 4; two shapes → 2; one shape turning every other, or zigzag links → 2; else 1.
  - `naturalTile(b) -> number`, in band widths per tile:
    - dots and beads: `MOTIFS[el].tile × (1.6 − 1.2 × density)`;
    - shapes: `2 × 0.45 × maxSize × (2.2 − 1.05 × density)`;
    - otherwise `MOTIFS[el].tile`.
  - `minTile(b) -> number`, in band widths: `MOTIFS[el].min`; for shapes, `0.99 × maxSize`.
  - `naturalSpace(b) -> number`: `snapSpace(naturalTile(b) × b.w × tilesPer(b) / SCALE.unit)`.
  - `drawnSpace(b, U, wPx) -> number`: start from `b.space ?? naturalSpace(b)` and step up through SPACES while `space × U / tilesPer(b) < minTile(b) × wPx`. Stop at 4.
  - `sideUnits(shape, W, H, cRef, p) -> [{ unit, len, at: [x, y] }] × 4` (left, top, right, bottom, as `sides`). For side k at inset `cRef`: `len` is its length, `unit = len / max(1, rnd(len / p))`, and `at` is its midpoint.
  - `tileGrid(a, b, mid, t, off) -> [{ s, L, k }]`: whole tiles on [a, b]. Tile k is centred where ψ(s) = k, with `ψraw(s) = (s − mid)/t − off`.
- Add to each `MOTIFS` entry: florets and checker get `q: 2`. Each entry gets `min`:
  - plain 0, dots 0.5, beads 0.5, florets 0.75, rosette 0.9, meander 0.6;
  - chevron 0.5, twist 1, vine 1.2, laurel 0.6, checker 0.25, scallop 0.4.

`tileGrid` algorithm (the tests don't pin it down):
```
rnd = x => Math.sign(x) * Math.round(Math.abs(x))          // half away from zero: keeps both ends symmetric
if (b - a < t / 2) return []
if (b - a < 4 * t): n = max(1, round((b - a) / t)); n even tiles on [a, b]; k = rnd(ψraw(centre))
else:
  A = rnd(ψraw(a) - 0.5) + 0.5, B = rnd(ψraw(b) - 0.5) + 0.5, Z = 2 * t
  ψ(s) = ψraw(s) + (A - ψraw(a)) * max(0, 1 - (s - a)/Z) + (B - ψraw(b)) * max(0, 1 - (b - s)/Z)
  ψ is piecewise linear with knots a, a+Z, b-Z, b: invert by interpolating between knots
  for k = A + 0.5 … B - 0.5: s = ψ⁻¹(k), L = ψ⁻¹(k + 0.5) - ψ⁻¹(k - 0.5)
```

- [ ] **Step 1: Write the failing tests** (append to `test.js`)

```js
// rhythm core: spacings snap on a log scale, tiles sit on the grid from the middle and ease into the ends
assert.deepStrictEqual([0, 0.3, 0.65, 0.75, 1.2, 2.4, 100].map(B.snapSpace), [0.25, 0.25, 0.5, 1, 1, 2, 4]);
assert.strictEqual(B.SCALE.unit, B.SCALE.steps[4]);
const g0 = B.tileGrid(0, 100, 50, 10, 0.5); // fits exactly: no ease
assert.deepStrictEqual(g0.map(x => +x.s.toFixed(6)), [5, 15, 25, 35, 45, 55, 65, 75, 85, 95]);
assert.ok(g0.every(x => Math.abs(x.L - 10) < 1e-9));
const g1 = B.tileGrid(0, 103, 51.5, 10, 0);
assert.strictEqual(g1.length, 11);
assert.ok(Math.abs(g1[0].s - g1[0].L / 2) < 1e-9 && Math.abs(g1[10].s + g1[10].L / 2 - 103) < 1e-9, 'whole tiles end at the run ends');
assert.ok(g1.every(x => x.L >= 7.5 - 1e-9 && x.L <= 12.5 + 1e-9), 'the ease stays within a quarter');
assert.ok(g1.filter(x => Math.abs(x.s - 51.5) <= 25).every(x => Math.abs(x.L - 10) < 1e-9 && Math.abs((x.s - 51.5) / 10 - x.k) < 1e-9), 'on the grid away from the ends');
assert.ok(g1.every((x, i) => Math.abs(x.s + g1[10 - i].s - 103) < 1e-9 && x.k === -g1[10 - i].k), 'symmetric about the middle');
const g2 = B.tileGrid(0, 25, 12.5, 10, 0); // a short run fills evenly
assert.ok(g2.length >= 2 && Math.abs(g2.reduce((a, x) => a + x.L, 0) - 25) < 1e-9 && g2.every(x => isFinite(x.s)));
assert.deepStrictEqual(B.tileGrid(0, 4, 2, 10, 0), []);
const su = B.sideUnits('square', 700, 900, 20, 14.4);
assert.ok(Math.abs(su[1].len - 660) < 1e-6 && Math.abs(su[1].unit - 660 / 46) < 1e-9 && Math.abs(su[1].at[0] - 350) < 1e-6);
// a pattern never overlaps itself: a wide band steps up from a spacing too close for it
const wideDots = { el: 'dots', w: B.SCALE.bands[6], space: 0.25, density: 0.5 }, Uq = 0.048 * 300, wq = wideDots.w * 300;
assert.ok(B.drawnSpace(wideDots, Uq, wq) * Uq / B.tilesPer(wideDots) >= B.minTile(wideDots) * wq && B.drawnSpace(wideDots, Uq, wq) > 0.25);
assert.strictEqual(B.drawnSpace({ ...wideDots, w: B.SCALE.bands[0], space: 1 }, Uq, B.SCALE.bands[0] * 300), 1);
assert.deepStrictEqual(['dots', 'florets', 'checker'].map(el => B.tilesPer({ el })), [1, 2, 2]);
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test.js`
Expected: FAIL with `B.snapSpace is not a function`.

- [ ] **Step 3: Implement the interfaces above in `border.js` and add them to `API`**

- [ ] **Step 4: Run to verify it passes**

Run: `node test.js`
Expected: no output, exit 0.

- [ ] **Step 5: Commit**

```bash
git add border.js test.js
git commit -m "Add the rhythm core: one unit per side, whole tiles from the middle, eased into the corners"
```

### Task 2: Band fields `space` and `shift`, and spec v2

**Files:**
- Modify: `border.js` `cleanBand` (~line 53) and `cleanSpec` (~line 92). Add `onGrid`.
- Test: `test.js`

**Interfaces:**
- Consumes: `SPACES`, `naturalSpace` (Task 1).
- Produces:
  - `onGrid(b) -> boolean`: `!PATH_ELEMENTS.includes(b.el) && b.el !== 'plain'`.
  - Cleaned `onGrid` bands carry `space` (in SPACES) and `shift` (`'on' | 'between'`). Other bands carry neither.
  - `cleanSpec` returns `v: 2`.

Rules:
- `space`: kept if it's in SPACES, else `naturalSpace` of the cleaned band.
- `shift`: kept if valid, else alternating over the spec's `onGrid` bands in order: first `'on'`, next `'between'`, and so on.
  - Do this in `cleanSpec` after `cleanBand`. Count only bands that lacked a valid shift, so a v1 multi-band border gets mockup C's stagger.
- Cleaning stays idempotent.

- [ ] **Step 1: Write the failing tests**

```js
// spec v2: tile bands carry a spacing and a shift, derived for old specs, kept as set when valid
const v2 = B.cleanSpec(B.defaultSpec());
assert.strictEqual(v2.v, 2);
assert.deepStrictEqual(v2.bands.map(b => [b.space, b.shift]), [[0.5, 'on'], [1, 'between'], [0.5, 'on']]);
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(v2))), v2, 'idempotent');
const junk = B.cleanSpec({ ...B.defaultSpec(), bands: [{ ...B.defaultSpec().bands[0], space: 'x', shift: 7 }] });
assert.deepStrictEqual([junk.bands[0].space, junk.bands[0].shift], [0.5, 'on']);
const kept = B.cleanSpec({ ...B.defaultSpec(), bands: [{ ...B.defaultSpec().bands[0], space: 3, shift: 'between' }] });
assert.deepStrictEqual([kept.bands[0].space, kept.bands[0].shift], [3, 'between']);
const noGrid = B.cleanSpec({ ...B.defaultSpec(), bands: ['plain', 'rope', 'strands'].map(el => ({ ...B.defaultSpec().bands[0], el, space: 1, shift: 'on' })) });
assert.ok(noGrid.bands.every(b => !('space' in b) && !('shift' in b)), 'plain and path bands stay as today');
assert.ok(B.BUILTIN.every(e => e.spec.bands.every(b => !B.onGrid(b) || (B.SPACES.includes(b.space) && ['on', 'between'].includes(b.shift)))));
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test.js`
Expected: FAIL on `v2.v` (1 !== 2).

- [ ] **Step 3: Implement in `cleanBand`/`cleanSpec`; export `onGrid` and `SPACES`**

- [ ] **Step 4: Run to verify it passes**

Run: `node test.js`
Expected: exit 0. Existing asserts that compare whole cleaned specs (for example `cleanLibrary`, which uses `ds`) still pass, because `ds` is itself cleaned.

- [ ] **Step 5: Commit**

```bash
git add border.js test.js
git commit -m "Give tile bands a spacing and a shift, derived for old borders (spec v2)"
```

### Task 3: Draw tile and Shapes bands, the frieze and the divider on the grid

**Files:**
- Modify: `border.js`:
  - `shapeBand` (~line 855): drop `tile` and `fit`, add `q`.
  - Replace `runTiles` and `motifRing` (~line 1022–1047).
  - `borderSVG` (~1075): the motifRing call, plus the frieze block.
  - `dividerSVG`.
  - Remove `fitCount` from code and `API`.
- Test: `test.js`. Replace the asserts that pinned the old fitting:
  - `density spaces dots` (~line 160);
  - `fitCount` (~474–478);
  - `fitOf` (~486–493);
  - the odd-count and "starts and ends unturned" loops (~494–503).

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  - `borderUnits(spec, shape, W, H, u, width = 1) -> sideUnits(shape, W, H, cRef, SCALE.unit × u × width)`, with `cRef = (m0 + B) / 2`, `m0 = SCALE.margin × u`, `B = m0 + Σ b.w × u × width`. Exported.
  - `motifRing(shape, W, H, c, w, b, colors, blocks, Q, cuts, units)`: the new last parameter `units` comes from `borderUnits`. For side k:
    - `seg = sides(...)[k]`, `len`, and `mid = nearestS(seg, units[k].at)`;
    - `U = units[k].unit`, times `len / units[k].len` on the top of an arched card (k = 1, shape ≠ 'square');
    - `R = drawnSpace(b, U, w) × U`, `q = tilesPer(b)`, `off = b.shift === 'between' ? q/2 : 0`;
    - tiles = `tileGrid(w/2, len − w/2, mid, R/q, off)`, minus any tile whose extent `[s − L/2, s + L/2]` overlaps a cut. Runs are not refitted, so bands keep the grid through a piece.
    - Each tile draws at `walker(seg).at(s)` with `draw(L, i, a)`, where `i = ((k + base) % 4 + 4) % 4`, base 1 when only the second shape turns every other, else 0. *(Corrected in review: the original `k + floor(off)` cancelled the shift, so Between did nothing on bands repeating over 2 or 4 tiles. The drawn spacing is also chosen once per band from the nominal unit, not per side.)* Links (`under`) go first in their own pass, as now.
  - **Frieze:** the bottom side's unit and anchor, with `{ el: z.el, w: SCALE.frieze × 0.86, density: 0.5, shift: 'on' }` and its `naturalSpace`, on `[x0, x1]` (the ends ease).
  - **Divider:** the innermost band's `space`/`shift`, the unit `SCALE.unit × u × width`, and `tileGrid(w/2, h − w/2, h/2, …)`.

- [ ] **Step 1: Write the failing tests**

```js
// every tile on every band sits on the quarter-unit grid through the middle of each side, at either Width
const centres = (svg, rot) => [...svg.matchAll(new RegExp(`translate\\(([-\\d.]+) ([-\\d.]+)\\) rotate\\(${rot}\\)`, 'g'))].map(m => [+m[1], +m[2]]);
for (const width of [1, 1.5]) for (const full of [B.cleanSpec(B.defaultSpec()), ...B.BUILTIN.map(e => e.spec)]) {
  const spec = { ...full, bands: full.bands.filter(B.onGrid) }; // rope bars and vine leaves carry their own rotate()
  const U = B.borderUnits(spec, 'square', 700, 900, 300, width)[1].unit, svg = B.borderSVG(spec, pal, 'square', 700, 900, 300, width).svg;
  for (const [x] of centres(svg, 0).filter(([x]) => Math.abs(x - 350) <= 150)) {
    const q = (x - 350) / (U / 4);
    assert.ok(Math.abs(q - Math.round(q)) * U / 4 <= 1, `on the grid within 1 px at width ${width}`);
  }
}
// each side is symmetric about its middle, On and Between, also for alternating shapes
const Qr = { cx: { idp: 'r' }, paint: () => '<s/>', strand: () => '' }, uS = B.sideUnits('square', 700, 900, 20, 14.4);
const ring = (b, cuts = [[], [], [], []]) => centres(B.motifRing('square', 700, 900, 20, 16, b, { fg: 'a', fg2: 'b', link: 'c' }, false, Qr, cuts, uS), 0).map(([x]) => x).sort((p, q) => p - q);
const dotsB = shift => ({ ...B.cleanSpec(B.defaultSpec()).bands[0], space: 1, shift });
for (const b of [dotsB('on'), dotsB('between'), { ...B.cleanSpec(shp({ shape: fleurOf('alt'), shape2: fleurOf() })).bands[0], shift: 'between' }]) {
  const xs = ring(b);
  assert.ok(xs.every((x, i) => Math.abs(x + xs[xs.length - 1 - i] - 700) < 0.02), 'symmetric about the middle: ' + b.shift);
}
assert.ok(ring(dotsB('on')).some(x => Math.abs(x - 350) < 0.02) && !ring(dotsB('between')).some(x => Math.abs(x - 350) < 0.02), 'On sits on the middle, Between beside it');
assert.ok(ring(dotsB('between')).some(x => Math.abs(x - 350 - uS[1].unit / 2) < 0.02), 'Between moves half the spacing');
// a piece's cut leaves the other tiles where they were
const cut = ring(dotsB('on'), [[], [[200, 300]], [], []]), whole = ring(dotsB('on'));
assert.ok(cut.length < whole.length && cut.every(x => whole.some(y => Math.abs(x - y) < 0.02)), 'bands keep the grid through a piece');
// a band with no space (switched from a path element in the designer) draws at its natural spacing
const bare = { ...dotsB('on') }; delete bare.space;
assert.deepStrictEqual(ring(bare), ring({ ...bare, space: B.naturalSpace(bare) }));
// arched tops line up by angle: two bands at the same spacing put their tiles on the same spokes
const arch = B.cleanSpec({ ...B.defaultSpec(), corner: 'none', bands: [B.SCALE.bands[2], B.SCALE.bands[4]].map(w => ({ ...B.defaultSpec().bands[0], el: 'dots', w, space: 1, shift: 'on' })) });
const ang = B.borderSVG(arch, pal, 'round', 700, 900, 300).svg.matchAll(/translate\(([-\d.]+) ([-\d.]+)\) rotate/g);
const spokes = [...ang].map(m => [+m[1], +m[2]]).filter(([, y]) => y < 340).map(([x, y]) => [Math.hypot(x - 350, y - 350), Math.atan2(y - 350, x - 350) * 180 / Math.PI]).filter(([, a]) => a > -150 && a < -30);
const outer = spokes.filter(([r]) => r > Math.max(...spokes.map(([r]) => r)) - 5).map(([, a]) => a), inner = spokes.filter(([r]) => r < Math.min(...spokes.map(([r]) => r)) + 5).map(([, a]) => a);
assert.ok(outer.length > 3 && outer.every(a => inner.some(b => Math.abs(a - b) < 0.5)), 'same spokes on a round arch');
for (const shape of ['pointed', 'segmental']) assert.ok(B.borderSVG(arch, pal, shape, 700, 900, 300).svg.length > 0);
```

`shp` and `fleurOf` are the existing helpers near line 480. If this block has to sit above them, move them up.

- [ ] **Step 2: Run to verify it fails**

Run: `node test.js`
Expected: FAIL with `B.borderUnits is not a function`.

- [ ] **Step 3: Implement `borderUnits`, the new `motifRing`, the frieze and the divider; remove `runTiles` and `fitCount`; replace the old fitting asserts listed under Files**

Pass `borderUnits(...)` from `borderSVG` into `motifRing`. Keep the existing asserts for shapes reuse (`< 15,000 elements`), links, divider and speed passing unchanged.

- [ ] **Step 4: Run to verify it passes**

Run: `node test.js`
Expected: exit 0, including `borderSVG under 150 ms`.

- [ ] **Step 5: Commit**

```bash
git add border.js test.js
git commit -m "Draw tile and Shapes bands, the frieze and the divider on the common unit"
```

### Task 4: Pieces sit on the grid

**Files:**
- Modify: `border.js` `piecePlaces` (~line 764, the `slide` helper).
- Test: `test.js`, next to "position slides along the side" (~line 327).

**Interfaces:**
- Consumes: `borderUnits` (Task 3).
- Produces: unchanged `piecePlaces` output. The offset from the side's middle, `dir × pos × range`, snaps toward zero to a multiple of half that side's unit (`units[k].unit / 2`), so it never leaves its range.

- [ ] **Step 1: Write the failing test**

```js
// a piece slides in half-unit steps from the middle, so it lines up with the bands
const onGridSpec = B.cleanSpec({ ...B.defaultSpec(), pieces: [{ kind: 'diamond', at: 'sides', size: 1, pos: 0.37 }] });
const Uside = B.borderUnits(onGridSpec, 'square', 700, 900, 300)[0].unit;
for (const p of B.piecePlaces(onGridSpec, 'square', 700, 900, 300)) {
  const q = (p.y - 450) / (Uside / 2);
  assert.ok(Math.abs(q - Math.round(q)) < 1e-6 && Math.round(q) !== 0, 'piece on a half-unit step');
}
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test.js`
Expected: FAIL `piece on a half-unit step`.

- [ ] **Step 3: Snap the slide offset in `piecePlaces`**

- [ ] **Step 4: Run to verify it passes**

Run: `node test.js`
Expected: exit 0, including the existing "never leaves its straight side" asserts.

- [ ] **Step 5: Commit**

```bash
git add border.js test.js
git commit -m "Slide pieces in half-unit steps so they line up with the bands"
```

### Task 5: Generator, designer controls and docs

**Files:**
- Modify: `border.js` `genBorder` (~line 905).
- Modify: `designer.js`:
  - `dBuildControls` (~line 275);
  - the `input` handler (~line 348);
  - `presetBand` (~line 212).
- Modify: `DESIGN.md` (Borders section), `docs/building-blocks-review.md` (Roadmap), `TODO.md`.
- Test: `test.js`

**Interfaces:**
- Consumes: `SPACES`, `naturalSpace`, `onGrid` (Tasks 1–2).
- Produces:
  - `genBorder` returns `v: 2`. Every `onGrid` band gets `space: naturalSpace(o)` and alternating `shift` (`'on'`, `'between'`, … over the `onGrid` bands in order).
  - In the designer, for `onGrid` bands:
    - `dSlider('Spacing', P + 'space', Border.SPACES.indexOf(b.space ?? Border.naturalSpace(b)), 0, 6, 1, ['Close', 'Wide'])`;
    - `<div class="field"><span class="lbl">Shift</span>${dTiles(P + 'shift', b.shift || 'on', [['on', 'On'], ['between', 'Between']], 'two')}</div>`.
  - The `input` handler maps `/^bands\.\d+\.space$/` from index to `Border.SPACES[v]`.
  - Density shows only for `scroll`.
  - `presetBand` sets `o.space = Border.naturalSpace(o)`.

- [ ] **Step 1: Write the failing test**

```js
// the generator spaces its tile bands on the unit and staggers them
for (const seed of [1, 7, 42, 99]) {
  const g = B.genBorder(seed, 0.9, A.PALETTES.chromolith), grid = g.bands.filter(B.onGrid);
  assert.strictEqual(g.v, 2);
  assert.ok(grid.every(b => B.SPACES.includes(b.space)) && grid.every((b, i) => b.shift === (i % 2 ? 'between' : 'on')));
  assert.deepStrictEqual(B.cleanSpec(g).bands.map(b => b.space), g.bands.map(b => b.space), 'cleaning keeps the generator\'s spacing');
}
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test.js`
Expected: FAIL on `g.v` (1 !== 2).

- [ ] **Step 3: Implement the generator change, then the designer controls**

- [ ] **Step 4: Run to verify it passes**

Run: `node test.js`
Expected: exit 0. The colour-role tests still pass, since colours come from their own stream.

- [ ] **Step 5: Check the designer in headless Chrome**

Use a throwaway script, as the earlier parts did. Open `index.html` and call `drawDesigner()` directly. Then:
- select the meander band, step Spacing from Close to Wide, and switch Shift to Between;
- switch a band from Rope to Dots;
- add a Shapes preset.

Expected: no console errors, Spacing and Shift appear only on tile and Shapes bands, Density appears only on the vine, and the dots band shows a Spacing slider set to its natural spacing.

- [ ] **Step 6: Docs**

- **DESIGN.md, Borders:** add **"Rhythm."** "Tile and Shapes bands, the frieze and the divider space their elements on one unit per border (`SCALE.unit`), stretched slightly per side so each side holds a whole number. A band's Spacing is ¼ to 4 units between identical elements, and its Shift puts an element on the middle of each side (On) or halfway between two (Between). Tiles sit on the grid from each side's middle and ease over the last two tiles into the corners. On an arched top, bands line up by angle. Pieces slide in half-unit steps. A pattern never overlaps itself: drawing steps to a wider spacing when a band is too wide for its spacing. Path bands join in Part 2."
- **Review doc, Roadmap:** add a "5. Rhythm" entry naming the spec and this plan, with "Part 1 built" once merged.
- **TODO.md:** under Known issues, "Rhythm Part 2: paths, rope, plait, vine and strands on the common unit (see the rhythm spec)."

- [ ] **Step 7: Commit**

```bash
git add border.js designer.js test.js DESIGN.md docs/building-blocks-review.md TODO.md
git commit -m "Space generated borders on the unit, and add Spacing and Shift to the designer"
```
