# Border Designer and Painted Borders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Borders look hand-painted. Users can design their own border in a new full-screen view, save it under a name, and apply it to the whole set.

**Architecture:** A border becomes an explicit, sanitized JSON **spec** stored in `state.border.spec`. The generator, the built-in borders and the designer all produce specs. One renderer, `Border.borderSVG`, draws any spec. Border code moves out of `art.js` into a new `border.js`. Rope, plait and the scrolling vine follow a per-side **path** (straight, wave or swag). Painted effects are per-instance SVG defs. The designer is a new `designer.js` overlay view that edits the spec through the existing `commit()` undo history.

**Tech Stack:** Plain JS with classic `<script>` tags, SVG strings, localStorage, and `node test.js` with `assert`. No build step, no dependencies.

**Spec:** `docs/superpowers/specs/2026-11-30-border-designer-design.md`. Working reference code for every element and effect is in `docs/superpowers/specs/2026-11-30-border-designer-mockup.html`. Port the algorithms from it; don't copy its structure.

## Global Constraints

- No build, no backend, classic `<script>` tags, runs from `file://`. Load order: `text.js`, `art.js`, `border.js`, `app.js`, `designer.js`.
- Colours are palette **slots**: 0–4 are palette colours, 5 is `pal.gold`, 9 is paper (`#fff`, which multiplies to paper), −1 is none. Never store hex values in a spec.
- Everything loaded from storage or a file passes through a sanitizer (`sanitize` in app.js, `Border.cleanSpec` and `Border.cleanLibrary` in border.js). Unknown values fall back to defaults and never throw.
- Every control is a slider with plain-word ends or a short list or tiles. No free-form values except border names, which are text of at most 60 characters.
- Ornament scales with `u = 0.5 × H` (px). Band widths in a spec are multiples of `u`, before the global `state.border.width` multiplier (0.6–1.5).
- Placed pieces, corners and capitals never extend past the border's inner edge (`inset`). Text layout is unchanged.
- No per-crossing drop shadow on the plait.
- SVG ids inside a border must be unique per rendered instance. Prefix them with `'b' + Art.hash(memoKey)`.
- Copy: sentence case, plain verbs, the user's words ("border", "band", "corner", "rope", "vine"). No feature names.
- `node test.js` must print `ok` after every task. Add one assert per new piece of geometry.
- Commit after every task, ending the message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Sets saved before this change** (localStorage `cartagloria.v1` or an opened `.json` with only `border.seed` and `border.richness`) open without errors, with a generated spec from that seed. Test in Task 2.
2. **Tiny and huge cards, and every shape.** A 3 in card and an 18½ in card, square and pointed. Rope, plait and vine stay inside their band, each side gets at least one whole wave, and pieces stay inside `inset`. Test in Tasks 3–7.
3. **The same border at different sizes on one page.** Side card, center frame and three center columns must not share SVG ids with different contents. Otherwise gradients and filters from one card bleed into another in print. Test in Task 2.
4. **Hostile or corrupt spec in a file:** an unknown element, 500 bands, NaN widths, a string where a number belongs, or a hex colour in a slot. All are cleaned to something drawable. Test in Task 2.
5. **Slider drags on the heaviest border** (rope + plait + vine, all effects, 18½ × 13 in center card) stay responsive. `borderSVG` must finish in under 150 ms in node. Test in Task 8.

---

### Task 1: Move border code into `border.js`

A pure refactor: identical output, so the app looks exactly as it does today.

**Files:**
- Create: `border.js`
- Modify: `art.js` (remove `MOTIFS`, `genBorder`, `motifRing`, `borderSVG`, `dividerSVG`, `col`; export `walker`, `along`, `f`)
- Modify: `app.js:2,176,229-230,243` (use `Border.*`)
- Modify: `index.html` (add `<script src="border.js">` after `art.js`)
- Test: `test.js`

**Interfaces:**
- Produces: global `Border` (and `module.exports` in node) with `MOTIFS`, `col(pal, slot)`, `genBorder(seed, richness)`, `borderSVG(spec, pal, shape, W, H, u)`, `dividerSVG(spec, pal, kind, u)`. Signatures are unchanged for now. `border.js` reads `Art` from `root.Art` in the browser and from `require('./art.js')` in node.
- `Art` additionally exports `walker(pts) -> { len, at(s) -> [x, y, angleDeg] }`, `along(pts, tile, pad, draw)` and `f(n)`.

- [ ] **Step 1:** In `test.js`, change `A.genBorder` and `A.dividerSVG` to `B.genBorder` and `B.dividerSVG` with `const B = require('./border.js');`, and add:
```js
assert.strictEqual(typeof A.walker, 'function');
assert.ok(!('borderSVG' in A), 'border code lives in border.js');
```
- [ ] **Step 2:** Run `node test.js`. Expected: FAIL with `Cannot find module './border.js'`.
- [ ] **Step 3:** Move the code. Same IIFE pattern as `art.js`: `(function (root) { const Art = root.Art || require('./art.js'); ... })(this);`.
- [ ] **Step 4:** Run `node test.js`. Expected: `ok`. Open `index.html` and check that the cards look unchanged (screenshot command below).
- [ ] **Step 5:** Commit: `Move border drawing into border.js`.

Screenshot command, reused by later tasks (scratch path is yours to choose):
```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --window-size=1500,1000 --virtual-time-budget=4000 --screenshot="$SCRATCH/shot.png" "file://$PWD/index.html"
```

---

### Task 2: The border spec, its sanitizer, and state migration

**Files:**
- Modify: `border.js` (add `defaultSpec`, `cleanSpec`, `ELEMENTS`, `PATH_ELEMENTS`; the colour slot 5 = gold in `col`; `genBorder` returns the new format; `borderSVG` and `dividerSVG` take the new format plus `width`; per-instance id prefix)
- Modify: `app.js` (DEFAULTS, ENUMS, `sanitize`, `render()` layout key, `sheetHTML` memo keys, `#shuffle`)
- Test: `test.js`

**Interfaces:**
- Spec format (v1), exact field names:
```
{ v: 1, palette: <PALETTES key>,
  fx: { keyline, shade, shadow, wobble, grain },            // each 0..1
  bands: [ { el, w, bg, fg, fg2, ground, curve, period, amp, size, density, seed } ],  // outer → inner, 1..6
  corner: 'block'|'boss'|'rosette'|'capitals'|'none',
  pieces: [ { kind, at, size, rot } ],                        // 0..6
  frieze: null | { el, bg, fg, fg2 } }
```
  - `el` ∈ `ELEMENTS = ['plain','dots','beads','florets','rosette','meander','chevron','twist','vine','laurel','checker','scallop','rope','plait','scroll']`. `scroll` is the new scrolling vine; `vine` is the existing small tile vine. `PATH_ELEMENTS = ['rope','plait','scroll']`.
  - `w` is 0.012–0.09 (× u). `bg` ∈ {−1, 0..5, 9}. `fg` and `fg2` ∈ {0..5, 9}.
  - `ground` ∈ `'flat'|'diamond'|'dots'`; `'flat'` fills `bg`, and `bg` −1 means no ground at all.
  - `curve` ∈ `'straight'|'wave'|'swag'`, used only by path elements. `period` is 1.5–8 (× band width). `amp` is 0–0.35 (× band width).
  - `size` is 0.3–1 (rope thickness or element scale, as a fraction of band width). `density` is 0–1. `seed` is an integer from 0 to 2³¹.
  - `kind` ∈ `'boss'|'rosette'|'medallion'|'cartouche'`, `at` ∈ `'sides'|'top'|'bottom'`, `size` is 0.3–1 (× border inset), `rot` is −180 to 180.
- Produces: `Border.defaultSpec() -> spec`, `Border.cleanSpec(raw) -> spec`, `Border.genBorder(seed, richness) -> spec` (new format, still built from today's motifs only), `Border.borderSVG(spec, pal, shape, W, H, u, width = 1) -> { svg, inset, bottom }`, `Border.dividerSVG(spec, pal, kind, u, width = 1)`.
- `state.border` becomes `{ palette, width, center, divider, richness, seed, origin, name, spec }`, with `origin` ∈ `'generated'|'custom'|'saved'|'builtin'` and `name` a string of up to 60 characters.

- [ ] **Step 1: Write the failing tests**
```js
const ds = B.defaultSpec();
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(ds))), ds);           // clean is idempotent
const bad = B.cleanSpec({ v: 1, bands: Array(500).fill({ el: 'lava', w: NaN, bg: '#ff0000', fg: 'x' }), fx: { grain: 9 }, pieces: 'no' });
assert.ok(bad.bands.length >= 1 && bad.bands.length <= 6);
assert.ok(bad.bands.every(b => B.ELEMENTS.includes(b.el) && b.w >= 0.012 && b.w <= 0.09 && Number.isInteger(b.bg)));
assert.strictEqual(bad.fx.grain, 1);
assert.deepStrictEqual(bad.pieces, []);
assert.deepStrictEqual(B.cleanSpec(null), ds);
assert.deepStrictEqual(B.genBorder(42, 0.9), B.genBorder(42, 0.9));
assert.deepStrictEqual(B.cleanSpec(B.genBorder(7, 0.6)), B.genBorder(7, 0.6));    // generator output is already clean
assert.strictEqual(B.col(A.PALETTES.gothic, 5), A.PALETTES.gothic.gold);
```
  (The id-uniqueness test lives in Task 4, the first task whose borders contain ids.)
  For the app migration, which isn't reachable from node: in Step 4, open a page with `localStorage['cartagloria.v1'] = '{"border":{"seed":5,"richness":0.4}}'` and check that it renders. Note the result in the commit message.
- [ ] **Step 2:** Run `node test.js`. Expected: FAIL with `B.defaultSpec is not a function`.
- [ ] **Step 3: Implement.**
  - `cleanSpec` checks each field against the enums and ranges above. Clamp numbers, take integers for slots, cut arrays to their maximum length, and replace any band whose `el` is unknown with a default band.
  - `genBorder` maps today's band picks into the new format with `ground: 'flat'`, `curve: 'straight'`, `period: 3`, `amp: 0`, `size: 0.6`, `density: 0.5`, `seed: <from rng>`, `corner: capitals ? 'capitals' : 'block'`, and `fx: { keyline: 0, shade: 0, shadow: 0, wobble: 0, grain: 0 }`. Effects stay at 0 until Task 8, so the look is unchanged.
  - Every id in `borderSVG` gets the instance prefix.
  - In app.js:
    - `DEFAULTS` adds `origin: 'generated', name: '', spec: Border.genBorder(11, 0.8)`.
    - `ENUMS['border.origin']` is the origin list.
    - `sanitize` cleans `name` (a string, cut to 60) and `spec` (`Border.cleanSpec`). If the raw state has no object `border.spec`, it sets `spec = Border.genBorder(seed, richness)` and `origin = 'generated'`.
    - `render()` passes `state.border.spec`, and the layout key replaces `seed, richness` with `state.border.spec`.
    - `#shuffle` sets a new seed, `spec = Border.genBorder(seed, richness)`, `origin = 'generated'` and `name = ''`.
    - The richness slider regenerates the spec when `origin === 'generated'`. Handle it in `onControl` for `k === 'border.richness'`.
- [ ] **Step 4:** Run `node test.js`, then take a screenshot. Expected: `ok`, and the cards look unchanged.
- [ ] **Step 5:** Commit: `Store the border as a sanitized spec`.

---

### Task 3: Paths along each side (straight, wave, swag)

**Files:**
- Modify: `border.js` (add `sides`, `pathAlong`)
- Test: `test.js`

**Interfaces:**
- Produces:
  - `Border.sides(shape, W, H, c) -> pts[][]`: the band centreline at inset `c`, split into the same four segments `motifRing` uses (left, top/arch, right, bottom), each a polyline. Refactor `motifRing` to use it.
  - `Border.pathAlong(seg, curve, period, amp) -> pts`: the polyline displaced along its normal by the curve, sampled every ≤ 2 px. Each segment gets `n = max(1, round(len / period))` whole waves, so a curve always meets the corner on the centreline.
    - wave: `amp · sin(2π s n / len)`.
    - swag: `amp − 2·amp·|sin(π s n / len)|`. The loops hang inward (towards the text); the cusps (studs) sit on the outer side.
    - straight: returns `seg` resampled.

- [ ] **Step 1: Write the failing tests**
```js
const seg = [[0, 0], [600, 0]];
for (const cv of ['straight', 'wave', 'swag']) {
  const p = B.pathAlong(seg, cv, 130, 8);
  assert.ok(Math.hypot(p[0][0], p[0][1]) < 1e-6 && Math.hypot(p.at(-1)[0] - 600, p.at(-1)[1]) < 1e-6, cv + ' meets corners');
  assert.ok(p.every(([, y]) => Math.abs(y) <= 8 + 1e-6), cv + ' stays within amp');
}
const w = B.pathAlong(seg, 'wave', 130, 8), crossings = w.slice(1).filter((q, i) => Math.sign(q[1]) !== Math.sign(w[i][1]) && q[1] !== 0).length;
assert.ok(crossings >= 7 && crossings <= 9);                               // 600/130 → 5 whole waves ≈ 9 sign changes
assert.strictEqual(B.pathAlong([[0, 0], [40, 0]], 'wave', 130, 8).length > 2, true); // short side still gets a whole wave
assert.strictEqual(B.sides('pointed', 300, 500, 20).length, 4);
```
- [ ] **Step 2:** Run `node test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement with `Art.walker` for arc length and tangent. The normal is the tangent rotated −90°, so it points outward, matching `along`'s "local −y points outward".
- [ ] **Step 4:** Run `node test.js`. Expected: `ok`.
- [ ] **Step 5:** Commit: `Lay bands along per-side paths`.

---

### Task 4: Painted effects on every band

**Files:**
- Modify: `border.js` (an `fx` layer in `borderSVG`, grounds, gilt)
- Test: `test.js`

**Interfaces:**
- Consumes: the spec's `fx` and the band's `ground` and `bg`.
- Produces: internal helpers that Tasks 5–7 reuse, with exact names:
  - `paint(el, fill, fx, opts) -> string`: draws a filled shape. `el` is `attrs => svg`; `opts` is `{ shine: bool, idp }`. It draws the colour offset by `(0.0019u, 0.0015u)` when `fx.keyline > 0`, a radial-gradient shine when `opts.shine && fx.shade > 0`, then the keyline `stroke = pal.ink`, `width = 0.0023u · fx.keyline`.
  - `strand(d, color, w, fx, dKey = d) -> string`: a stroked strand. Keyline underneath at width `w + 0.005u·fx.keyline`, the colour, then highlight and shade strokes inside the strand with opacity scaled by `fx.shade`. Port `strand` from the mockup.
  - `fxDefs(fx, u, idp) -> string`:
    - shine gradient;
    - drop shadow `#idp-ds`: dx 0.0027u, dy 0.0035u, std 0.002u, opacity 0.6·shadow;
    - border-on-paper shadow `#idp-ds2`: dy 0.005u, std 0.0037u, opacity 0.4·shadow;
    - wobble `#idp-wb`: fractalNoise 0.022 at u = 480, scaled by 480/u; displacement 0.006u·wobble; `color-interpolation-filters="sRGB"`;
    - grain `#idp-gr` and wash `#idp-wash`;
    - diamond pattern `#idp-dia` and dots pattern `#idp-dot`, sized 0.025u;
    - gilt hatch `#idp-hat`.
  - Each filter is defined and referenced only when its strength is > 0.
- Gilt: any band or frieze whose ground slot is 5 gets the hatch, a bright top edge (`#f6e3a6`) and a dark lower edge (`#6e4c12`). The whole border is wrapped in `ds2`, then the wobble filter. Grain and wash cover the band area only.

- [ ] **Step 1: Write the failing tests**
```js
const pal = A.PALETTES.chromolith, off = { ...ds, fx: { keyline: 0, shade: 0, shadow: 0, wobble: 0, grain: 0 } };
const on = { ...ds, fx: { keyline: 1, shade: 1, shadow: 1, wobble: 1, grain: 1 } };
const s0 = B.borderSVG(off, pal, 'square', 700, 900, 300).svg, s1 = B.borderSVG(on, pal, 'square', 700, 900, 300).svg;
assert.ok(!/<filter/.test(s0), 'no filters when every effect is off');
for (const k of ['-ds"', '-ds2"', '-wb"', '-gr"']) assert.ok(s1.includes(k), 'defines ' + k);
assert.ok((s1.match(/stroke="#2a2521"/g) || []).length > 20, 'keylines in ink colour');
const gilt = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], bg: 5 }] });
assert.ok(B.borderSVG(gilt, pal, 'square', 700, 900, 300).svg.includes('-hat)'), 'gold ground is gilt');
// same spec at two sizes: ids exist and none are shared
const ids = s => [...s.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
const s2 = B.borderSVG(on, pal, 'square', 300, 900, 300).svg;
assert.ok(ids(s1).length > 3 && ids(s1).every(i => !ids(s2).includes(i)));
```
- [ ] **Step 2:** Run `node test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement. Route every existing motif's fills through `paint` and its strokes through `strand`: change the `MOTIFS[*].draw` signature to `draw(L, w, c, i, P)`, where `P = { paint, strand }` is bound to the band's fx. Ornament groups get `filter="url(#idp-ds)"` when shadow > 0.
- [ ] **Step 4:** Run `node test.js`, then take a screenshot with a temporary spec that has every effect at 1. Compare it against strip 4 of the mockup (`2026-11-30-border-designer-mockup.html`).
- [ ] **Step 5:** Commit: `Paint borders: keylines, light, shadow, grounds, gilt, wobble, grain`.

---

### Task 5: Rope

**Files:**
- Modify: `border.js` (add `ropeSVG`; dispatch `el === 'rope'` in `borderSVG`)
- Test: `test.js`

**Interfaces:**
- Consumes: `pathAlong`, `strand` and `paint` conventions, `fxDefs` ids.
- Produces: `Border.ropePieces(pts, Wr) -> [{ UT, UL, DL, DT, c, ang }]` (pure geometry, so it's testable), and `ropeSVG(pts, Wr, colors, fx, u, idp) -> string`.

Geometry, decided with the user, so port it exactly from the mockup's rope block:
- Rope angle 57°.
- Piece thickness `T = Wr / (1.9·sin57° + cos57°)`, length `L = 1.9T`, pitch along the path `T / sin57°`, corner radius `0.75T`.
- The shared cut line between neighbours passes through the path point halfway between their centres, along the tangent rotated by +57°.
- Each piece's ends are square to its own axis, at ±L/2 from its centre.
- Corners are the intersections of the two cut lines with the two end lines. Round UL (leading, inner) and DT (trailing, outer), with cut-back fractions 0.75 along the end and 0.39 along the cut, using a cubic with handles at 0.55.

Shading (decided here): draw each piece inside `<g transform="translate(c) rotate(ang)">`, with its corners converted into that local frame. Two shared `objectBoundingBox` gradients then work for every piece: `#idp-rx` along it (dark ends) and `#idp-ry` across it (lit leading edge). No per-piece defs. Colour varies per piece among `fg` and ±4% lightness, picked by `rng(band.seed)`. `Wr = band width × size`.

- [ ] **Step 1: Write the failing tests**
```js
const wave = B.pathAlong([[0, 50], [600, 50]], 'wave', 120, 10), Wr = 14, rp = B.ropePieces(wave, Wr);
assert.ok(rp.length > 20);
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
for (let k = 0; k + 1 < rp.length; k++) {                     // neighbours share one cut line, even on bends
  const p = rp[k], q = rp[k + 1];
  assert.ok(Math.abs(cross(p.UL, p.DL, q.UT)) < 1e-6 * Wr * Wr && Math.abs(cross(p.UL, p.DL, q.DT)) < 1e-6 * Wr * Wr, 'shared edge ' + k);
}
assert.ok(rp.every(p => [p.UT, p.UL, p.DL, p.DT].every(([, y]) => Math.abs(y - 50) <= 10 + Wr)), 'rope stays in its band');
```
- [ ] **Step 2:** Run `node test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement `ropePieces`, then `ropeSVG`. In `borderSVG`, for a rope band: for each of `sides(...)`, run `pathAlong(side, curve, period·w, amp·w)` and then `ropeSVG`. When `curve === 'swag'`, place a boss (Task 7's `pieceSVG('boss', …)`, or a plain painted circle until Task 7 lands) at each cusp. The whole rope gets the `ds` filter; individual pieces don't.
- [ ] **Step 4:** Run `node test.js`. Take a screenshot with a temporary rope spec (straight and wave) and compare it against `2026-11-30-border-designer-mockup-rope.png`.
- [ ] **Step 5:** Commit: `Add rope bands built from trapezoid pieces`.

---

### Task 6: Plait and scrolling vine

**Files:**
- Modify: `border.js` (add `plaitCrossings`, `plaitSVG`, `scrollSVG`)
- Test: `test.js`

**Interfaces:**
- Produces:
  - `Border.plaitCrossings(len, A, P, kw) -> [{ s, over, i, j, a, b }]`: crossings of three strands `n_i(s) = A·sin(2πs/P + 2πi/3)` along a path of length `len`. `over` is the strand on top. `[a, b]` is the whole stretch where `|n_i − n_j| < kw`, capped at ±P/3.
  - `plaitSVG(pts, w, colors, fx, u)`: maps (s, n) to points via `Art.walker`. It draws all three strands, then redraws `over` across `[a − 0.003u, b + 0.003u]`, with the keyline across `[a, b]`.
  - `Border.scrollCurls(pts, w, seed, density) -> [[x, y], ...]`: every stem, branch, leaf-tip and flower-centre point in world coordinates (pure geometry, for the test). `scrollSVG` draws from it.
  - `scrollSVG(pts, w, colors, fx, u, seed, density) -> string`: the mockup's rinceau. At each crest the branch curls into the hollow on the inner side (`dir = sign of the stem's offset`). It tapers from 3 to 1.2 px × u/480, makes 2.4–2.8 turns, and ends in a flower 70% of the time. There are two leaves per curl (single or three-lobed) and one stem leaf per gap. `density` scales the wave count: period = `band period × (1.3 − 0.6·density)`.
- Over/under rule: strand i is over strand j at a crossing when `(n_i is moving outward) XOR (crossing is on the inner half)`. This alternates along each strand.
- Plait strand width is `0.17` × band width, and `A = 0.32` × band width × size.

- [ ] **Step 1: Write the failing tests**
```js
const xs = B.plaitCrossings(600, 16, 110, 11);
for (const i of [0, 1, 2]) {
  const mine = xs.filter(x => x.i === i || x.j === i).sort((p, q) => p.s - q.s).map(x => x.over === i);
  assert.ok(mine.length > 6 && mine.every((v, k) => k === 0 || v !== mine[k - 1]), 'strand ' + i + ' alternates');
}
assert.ok(xs.every(x => x.a <= x.s && x.s <= x.b && x.b - x.a <= 2 * 110 / 3 + 1e-9));
const sv = B.scrollSVG([[0, 50], [600, 50]], 26, { fg: '#3d7a56', fg2: '#dc7444', bg: '#4c8aa3' }, ds.fx, 480, 9, 0.5);
assert.strictEqual(sv, B.scrollSVG([[0, 50], [600, 50]], 26, { fg: '#3d7a56', fg2: '#dc7444', bg: '#4c8aa3' }, ds.fx, 480, 9, 0.5)); // deterministic
assert.ok(B.scrollCurls([[0, 50], [600, 50]], 26, 9, 0.5).every(([, y]) => Math.abs(y - 50) <= 13), 'vine stays in its band');
```
- [ ] **Step 2:** Run `node test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement, porting from the mockup's `plait` and `vine` blocks, with no per-crossing shadow. Dispatch both in `borderSVG` per side, as with rope.
- [ ] **Step 4:** Run `node test.js`. Take a screenshot with a plait spec and a scroll spec, and compare against `2026-11-30-border-designer-mockup-vine-plait.png`.
- [ ] **Step 5:** Commit: `Add plait and scrolling vine bands`.

---

### Task 7: Corners, placed pieces, frieze

**Files:**
- Modify: `border.js` (add `pieceSVG`; corner treatments; place pieces; the frieze uses the new spec)
- Test: `test.js`

**Interfaces:**
- Produces:
  - `Border.pieceSVG(kind, r, colors, fx, idp) -> string`: centred at (0, 0) with radius `r`. Kinds:
    - `boss`: a domed circle with a rim.
    - `rosette`: today's rosette motif.
    - `medallion`: a circle with a Greek cross.
    - `cartouche`: a rounded rectangle 1.6r × r with scroll ends.
  - `Border.piecePlaces(spec, shape, W, H, u, width) -> [{ x, y, r, rot, kind }]`: pure geometry, used for the test.
- Placement: pieces sit on the border's midline `(m0 + inset) / 2`, with `r = size × (inset − m0) / 2`, so they never overhang. `sides` means the middle of the left and right segments. `top` is `x = W/2` on the top segment (the apex on arches). `bottom` is the bottom segment's middle, or the frieze's centre when there is a frieze.
- Corners:
  - `block` is today's square.
  - `boss` and `rosette` use `pieceSVG` at the four corners.
  - `capitals` is today's capitals on arched shapes, and falls back to `block` on square.
  - `none` draws nothing; path elements still end at the corners.

- [ ] **Step 1: Write the failing tests**
```js
const withPieces = B.cleanSpec({ ...ds, pieces: [{ kind: 'medallion', at: 'top', size: 1, rot: 45 }, { kind: 'boss', at: 'sides', size: 1, rot: 0 }] });
for (const [shape, W, H] of [['square', 288, 288], ['pointed', 1700, 1250], ['round', 700, 900]]) {
  const u = H / 2, o = B.borderSVG(withPieces, pal, shape, W, H, u, 1.5);
  const pl = B.piecePlaces(withPieces, shape, W, H, u, 1.5);
  assert.strictEqual(pl.length, 3);
  assert.ok(pl.every(p => p.r > 0 && p.r <= (o.inset - 0.03 * u) / 2 + 1e-9), shape + ' pieces stay inside the border');
}
```
- [ ] **Step 2:** Run `node test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement. Rotation is applied as `rotate(rot)` around the piece centre. Pieces are drawn after the bands, inside the `ds` shadow group.
- [ ] **Step 4:** Run `node test.js`, then take a screenshot.
- [ ] **Step 5:** Commit: `Add corner treatments, placed pieces and the frieze to specs`.

---

### Task 8: Painted generator, built-in borders, busyness, complement

**Files:**
- Modify: `border.js` (`genBorder` v2, `BUILTIN`, `busyness`, `complement`, `cleanLibrary`)
- Test: `test.js`

**Interfaces:**
- Produces:
  - `genBorder(seed, richness)` now:
    - picks main bands from `rope|plait|scroll|twist|meander|laurel` once richness > 0.45;
    - uses grounds `diamond|dots` with probability 0.5·richness;
    - uses a gilt outer band (bg 5) with probability 0.6 once richness > 0.5;
    - sets fx `{ keyline: 1, shade: 0.8, shadow: 0.7, wobble: 0.35, grain: 0.35 }`, scaled by `0.4 + 0.6·richness`.
  - `Border.BUILTIN: [{ id, name, spec }]`: four entries, ids `'gilt-plait'`, `'rope-swag'`, `'scrolling-vine'` and `'simple-rule'`, each a hand-written spec. The first three match mockup strips 11 and 12 and the rope swag. `simple-rule` is one plain band with dots, for small cards.
  - `Border.busyness(spec, width) -> string[]`: user-facing notes.
    - When `Σ band.w × width > 0.16`: "The border takes a lot of the card, so the text will be small. Narrow a band or remove one."
    - When ≥ 3 adjacent bands have elements in `rope|plait|scroll|vine|meander|twist|laurel|rosette|florets`: "Several detailed bands sit together. Make one of them plain or dots."
    - When `shade + shadow + wobble + grain > 3.2`: "The effects are strong enough to look like a filter. Ease one of them off."
  - `Border.complement(pal, slot) -> slot`: among slots 0–5, the one whose hue is furthest from `slot`'s hue (HSL from hex). Ties go to the higher saturation. If every slot has the same hue, return `slot`.
  - `Border.cleanLibrary(raw) -> [{ id, name, spec }]`: at most 100 entries; `id` matches `/^[\w-]{1,40}$/`; `name` is a trimmed string cut to 60 characters (empty becomes 'Untitled border'); `spec` goes through `cleanSpec`.

- [ ] **Step 1: Write the failing tests**
```js
assert.ok(B.genBorder(3, 0.95).fx.keyline > 0 && B.genBorder(3, 0.95).bands.some(b => B.PATH_ELEMENTS.includes(b.el) || b.bg === 5));
assert.strictEqual(B.BUILTIN.length, 4);
assert.ok(B.BUILTIN.every(e => JSON.stringify(B.cleanSpec(e.spec)) === JSON.stringify(e.spec)), 'built-ins are clean');
assert.deepStrictEqual(B.busyness(B.BUILTIN.find(e => e.id === 'simple-rule').spec, 1), []);
const busy = B.cleanSpec({ ...ds, bands: [0, 1, 2].map(() => ({ ...ds.bands[0], el: 'plait', w: 0.06 })) });
assert.strictEqual(B.busyness(busy, 1).length, 2);
const lp = A.PALETTES.letterpress; assert.ok([0, 1, 2, 3, 4, 5].includes(B.complement(lp, 1)));
assert.notStrictEqual(B.complement(A.PALETTES.chromolith, 0), 0);
assert.deepStrictEqual(B.cleanLibrary([{ id: 'x', name: '  ', spec: null }, 'junk']), [{ id: 'x', name: 'Untitled border', spec: ds }]);
// speed: heaviest border on the largest center card
const heavy = B.cleanSpec({ ...B.BUILTIN[0].spec, bands: ['rope', 'plait', 'scroll'].map(el => ({ ...ds.bands[0], el, w: 0.05, curve: 'wave' })) });
const t0 = Date.now(); B.borderSVG(heavy, pal, 'pointed', 18.5 * 96, 13 * 96, 6.5 * 96, 1.5); assert.ok(Date.now() - t0 < 150, 'borderSVG under 150 ms');
```
- [ ] **Step 2:** Run `node test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement. If the speed assert fails, profile first. The usual cost is string building in the rope and plait loops.
- [ ] **Step 4:** Run `node test.js`. Click "Generate a new border" about five times in the browser at ornate richness and screenshot each result. They should read as painted, never as filters.
- [ ] **Step 5:** Commit: `Generate painted borders; add built-in borders, busyness notes and complements`.

---

### Task 9: Border chooser and saved borders in the sidebar

**Files:**
- Modify: `index.html` (Border section: a chooser `<select id="borderPick">`, a `Create your own` button `#designBorder`, and the richness field wrapped in `id="richField"`)
- Modify: `app.js` (library storage key `cartagloria.borders.v1`, chooser, richness visibility, applying an entry)
- Test: manual and screenshot (the logic is in Task 8's `cleanLibrary`)

**Interfaces:**
- Produces (globals that designer.js uses):
  - `library` (array, cleaned on load).
  - `saveLibrary()`.
  - `applyBorder(entry, origin)`: sets `state.border.spec = structuredClone(entry.spec)`, `palette = entry.spec.palette`, `origin`, and `name = entry.name`, then calls `commit()`, `syncControls()` and `schedule()`.
  - `faceSVG(sheet, spec, pal) -> { svg, W, H }`: the border-only drawing for one card face, factored out of `sheetHTML` (single-frame with dividers, or three frames). `sheetHTML` now uses it.
- Chooser options: "Generated" (when origin is generated), then a "Ready-made" optgroup from `Border.BUILTIN`, then "Yours" from `library`. Selecting one calls `applyBorder`. `#richField` is hidden unless `origin === 'generated'`.
- The saved set file already carries `state.border.spec`. Nothing more is needed beyond Task 2's sanitize.

- [ ] **Step 1:** Implement the chooser, `applyBorder`, `faceSVG` and the library load (`Border.cleanLibrary(readLS('cartagloria.borders.v1'))`).
- [ ] **Step 2:** Run `node test.js` (expected `ok`). Then check in the browser that choosing "Rope swag" changes all three cards and the palette, that richness hides, that "Generate" brings it back, that undo restores the previous border, and that the cards look unchanged before any choice. Take a screenshot.
- [ ] **Step 3:** Commit: `Choose ready-made and saved borders from the sidebar`.

---

### Task 10: The designer view: canvas, zoom, starters, save

**Files:**
- Create: `designer.js`
- Modify: `index.html` (`<section id="designer" hidden>` containing `<aside id="dside">` and `<div id="dcanvas">`; `<script src="designer.js">` last)
- Modify: `style.css` (designer layout; reuse `--ui`, `--accent`, `--desk`, the `<details>` styles and the tiles)

**Interfaces:**
- Consumes: `state`, `commit`, `schedule`, `toast`, `geometry`, `faceSVG`, `applyBorder`, `library`, `saveLibrary`, `Border.*`.
- Produces: `openDesigner()` and `closeDesigner(keep: bool)`. Opening snapshots `state.border`. "Use this border" closes with `keep = true`. "Cancel" restores the snapshot and commits. `location.hash === '#border'` opens the designer on load, which also gives verification screenshots a way in.
- Canvas:
  - Draws `faceSVG` for the side sheet, or the center sheet via a two-tile switch ("Side card", "Center card"), at true px on `--paper`, inside one `<svg>` whose `viewBox` does the pan and zoom.
  - Wheel zooms around the cursor, drag pans, double-click fits.
  - Zoom shortcuts (buttons): "Whole", "Corner" (top-left, 2.5 × inset square), "Side" (middle of the left side), "Bottom" (bottom edge, frieze included) and "This band" (the selected band's top-middle).
- Top of `#dside`:
  - Starter row: "‹ Another ›" steps through `[...Border.BUILTIN, generated(seed), generated(seed + 1), …]`. Each step replaces the spec through `commit()`, and once the user has edited since the last step it toasts "Undo brings your border back."
  - Save row: a name field plus "Save". Save upserts into `library` by name (case-insensitive) and sets `origin = 'saved'`. "Delete" appears for saved entries.
- Re-render on every `input` event, coalesced with `requestAnimationFrame`. Call `commit()` on `change`.

- [ ] **Step 1:** Implement the view shell, canvas, pan and zoom, starters, and save and delete.
- [ ] **Step 2:** Run `node test.js` (expected `ok`), then screenshot `file://$PWD/index.html#border`. Check that the whole border shows, each zoom shortcut frames the right region, a saved border appears in the sidebar chooser after a reload, and Cancel restores the original.
- [ ] **Step 3:** Commit: `Add the border designer view`.

---

### Task 11: Designer controls: bands, colours, effects, corners, pieces, frieze, notes

**Files:**
- Modify: `designer.js`, `index.html` (`#dside` sections), `style.css`

**Interfaces:**
- Consumes: Task 10's view, and `Border.ELEMENTS`, `PATH_ELEMENTS`, `busyness` and `complement`.
- `#dside` sections, all `<details>`, in this order:
  - **Bands**: the list outer to inner, with select, ↑ and ↓, "Add a band" (inserts a copy of the selected one beneath it) and "Remove" (disabled at one band). For the selected band:
    - element tiles, each a 64 × 24 preview rendered with `borderSVG` of a one-band spec;
    - "Width" (Narrow / Wide, 0.012–0.09);
    - colour swatches for ground, main and second (slots 0–5 and 9, plus "None" for ground);
    - ground tiles (Flat / Diamonds / Dots);
    - for path elements only: path tiles (Straight / Wave / Swag), "Waves" (Few / Many → period 8 to 1.5) and "Height" (Flat / Tall → amp 0 to 0.35);
    - "Thickness" (Thin / Full → size), and "Density" (Sparse / Dense) for scroll, dots and beads.
  - **Colours**: the palette tiles (same markup as `#palSw`) and a "Complementary colour" button that sets the selected band's `fg` to `Border.complement(pal, band.bg >= 0 ? band.bg : band.fg)`.
  - **Effects**: five sliders. "Outlines" (None / Strong), "Light and shade" (Flat / Modelled), "Shadow" (None / Deep), "Hand wobble" (None / Loose), "Grain" (None / Heavy).
  - **Corners and pieces**: corner tiles (Block / Boss / Rosette / Capitals / None); "Add a piece" (kind tiles × place tiles); each piece has "Size" (Small / Full) and "Turn" (−180° / 180°, step 15) and Remove.
  - **Bottom**: frieze on or off, element tiles and colour swatches.
  - **Notes**: `Border.busyness(spec, state.border.width)` as a list in `--warn`, and "Nothing too busy." when empty.
- Any edit sets `origin = 'custom'` unless the border is a saved one being edited, which keeps `'saved'` and its name until "Save".

- [ ] **Step 1:** Implement the sections. Every slider is a `<input type="range">` with a `<span class="ends">`, as in the main sidebar.
- [ ] **Step 2:** Run `node test.js` (expected `ok`). In the browser, build a border from scratch: gilt outer band, rope on a swag, scroll on diamonds, a medallion at the top turned 45°. Save it, apply it, reload, and check that it is still applied and listed. Push three detailed bands together and check that the note appears. Take screenshots of the designer and the cards.
- [ ] **Step 3:** Commit: `Edit bands, colours, effects and pieces in the designer`.

---

### Task 12: Docs and the final check

**Files:**
- Modify: `DESIGN.md` (Borders: the spec, slots including 5 = gold, paths, effects, no-overhang rule, the designer under "The app"), `TODO.md` (Verify: printing painted borders and a PDF with filters; Ideas: pieces overhanging into the text, online gallery of defaults)

- [ ] **Step 1:** Update both docs in DESIGN.md's voice. Record the decisions, not the implementation.
- [ ] **Step 2:** Run `node test.js` (expected `ok`). Open print preview in Chrome for a set with the "gilt-plait" built-in at full effects, and check true size, crop marks and that the filters show. Save it as a PDF to your scratch folder and look at it.
- [ ] **Step 3:** Commit: `Record the border designer in DESIGN.md`.
