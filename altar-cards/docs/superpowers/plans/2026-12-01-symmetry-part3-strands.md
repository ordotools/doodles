# Symmetry Part 3: Twisted Strands Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new band pattern, "Strands": 1–4 strands twisting along the band, shaped by five sliders (Strands, Wave height, Crossings, Complexity, Loops), drawn smooth or as rope. Over and under alternate at every crossing. Limits keep every slider setting from drawing broken. Seven ready-made strand patterns sit in the band's pattern picker.

**Architecture:**
- **Spec:** `'strands'` joins `ELEMENTS` and `PATH_ELEMENTS`. A strands band carries one optional field, `strand: { n, wave, cross, lobe, loop, look }`. `cleanBand` adds it only when `el === 'strands'`, so every other band cleans exactly as now.
- **Drawing:** a strands band is a path element. `pathOne` already gives path elements the band's path (straight or wave), whole runs between pieces, and the collar and curls of "stop and curl". Its `draw` gains a `strandsSVG` branch beside `plaitSVG`, so goal 5 (strands split round a piece) comes for free.
- **Geometry** is worked out in run-local coordinates (x along the run, y across the band), then mapped to the page with the existing `pathFrame`. Crossings are found and over and under are solved in local coordinates. Every length is a fraction of the band width w, so the limits don't depend on card size, only on the slider values and how thick the outline is relative to the band.

**Tech Stack:** Plain JS, classic `<script>` tags, no build, no dependencies. Tests are `node test.js` (plain `assert`, including the gold renders that pin old borders). UI checks use headless Chrome screenshots (`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --screenshot=… file://…`). The Yab tools don't work here (see memory).

**Spec:** `docs/superpowers/specs/2026-12-01-symmetry-design.md`: Part 3 goals, "Part 3 in detail", "Constraints", and the spike `2026-12-01-symmetry-mockup-strands.html` (its curve and its over-and-under walk are the reference; the code isn't kept).

## Global Constraints

- **Old borders unchanged.** Every saved border, built-in and saved set draws as before. The gold renders in `test.js` pass without being re-recorded. Specs stay `v: 1`. `cleanSpec` stays idempotent. A band that isn't `'strands'` never gains `strand`. Today's `plait`, `twist` and `rope` keep their code and stay in the picker.
- **Colours** are palette slots, never hex. Strand *i* takes `fg`, `fg2`, paper (slot 9) and gold (slot 5) in that order.
- **Sizes** are fractions of the band width `w`, or of `u` for outlines (as `strand` and `paint` do now). No loose pixel values.
- **Copy** is sentence case and plain words, with no maths terms. Use "Strands", "Wave height", "Crossings", "Complexity", "Loops", "Look", "Smooth", "Rope", "Strand patterns", "First strand", "Second strand", with slider ends "One"–"Four", "Flat"–"Full", "Few"–"Many", "Simple"–"Lobed" and "None"–"Big".
- **No shadow at each crossing** (DESIGN.md, the plait rule).
- **Speed:** the test `borderSVG under 150 ms` keeps passing with strands bands added to `heavy` (Tasks 2 and 4).
- **Load order** is unchanged: `text.js`, `art.js`, `border.js`, `app.js`, `designer.js`, `palette.js`.

## Decisions this plan makes (within what the spec leaves to the builder)

- **Fields:** `strand: { n, wave, cross, lobe, loop, look }`.
  - The default, which is also the Twist preset, is `{ n: 2, wave: 0.7, cross: 3, lobe: 0, loop: 0, look: 'smooth' }`. (The spike's Twist used 4 crossings. At the 0.75·P0 margin that sits just inside "too tight", so 3.).
  - Ranges: `n` is one of 1–4 (anything else falls back to the default); `wave` runs 0.1–1; `cross` 1–8; `lobe` 0–1; `loop` 0–2; `look` is `'smooth' | 'rope'`.
  - `cleanBand` cleans each field, then applies `clampStrand` (Task 3).
- **Path:** strands follow the band's path, straight or wave. A strands band with `curve: 'swag'` cleans to `'straight'`, because the swag's cusps are tighter than any strand can bend. The designer's Path tiles show only Straight and Wave for strands.
- **The bottom frieze and the generator don't use Strands,** as for Shapes. `cleanSpec` cleans `frieze.el` against `ELEMENTS` minus `'shapes'` and `'strands'`. Adding strands to the generator would change every seed's output and the colour-role tests, so that's left for later.
- **Strand width** `sw = w × [0.16, 0.16, 0.13, 0.11][n − 1]`, times 1.4 for rope. The keyed width `kw = sw + 0.005·u·fx.keyline` is the strand with its outline, as `plaitSVG` computes it. As a fraction of w, the outline part is `kr = 0.005·u·fx.keyline / w`.
- **The curve** (the spec's formula), for strand i of n, with the run running from x = 0 to len:
  - P0 = 5w / cross. The number of periods is `max(1, min(round(len / P0), floor(len / (0.75·P0))))`, and P = len / periods. So P is never below 0.75·P0, and the limits are checked at 0.75·P0. A run shorter than 0.75·P0 draws no strands, like a tile run that's too short.
  - θ = 2πt/P + 2πi/n;
  - y = A · (cos θ + lobe · cos 3θ) / (1 + lobe), with A = wave · lim and lim = w/2 − kw/2. Since |cos θ + B cos 3θ| ≤ 1 + B, the strand and its outline stay inside the band by construction.
  - x = t + r · sin θ, with r = loop · P / 2π.
  - Sample t over [−r, len + r], with dt = min(0.0375w, P/64) / (1 + loop).
  - Drawing clips each strand to 0 ≤ x ≤ len (interpolating the cut point), so a loop never reaches past a corner or a collar. A clipped strand may come back as more than one polyline.
- **Crossings:** test segment pairs between strands, and within a strand when the two segments are at least 2 samples apart. Bucket segments by x into cells as wide as the widest segment, and test only the same and neighbouring cells. Without buckets, a long side with four looped strands is too slow. Keep a crossing only when its x is inside the run.
- **Over and under:** number each strand's crossing events in order along the strand (by sample index), m = 0, 1, 2, …. An event is over when (m + s[strand]) is even, so each strand alternates by construction. The two events of one crossing must differ, so s_i ⊕ s_j = 1 ⊕ ((m_a + m_b) mod 2). Solve for s by walking the strands breadth-first from s = 0. A self-crossing (i = j) needs m_a + m_b to be odd, which always holds.
  - Any set of strands in a strip can be drawn alternating, so a conflict means a crossing was missed or counted twice. The tests assert there are no conflicts.
- **Drawing the top strand through a crossing:** as `plaitSVG` does, `strand(seg(a − e, b + e), col, sw, cx, seg(a, b))`, so the outline goes along the shorter piece and the colour along the longer one, with e = 0.003u.
  - The half-length in arc length along the top strand is g = min(P/4, kw / sin φ), where φ is the angle between the two tangents.
  - Rope look redraws the top strand's own rope pieces whose centres fall within g of the crossing, so the bars line up with the ones beneath.
- **Limits** (`strandCheck`, at w = 1 over three periods of P = 0.75·P0, judging the middle period against all three), on settings already cleaned to their ranges:
  - **side by side:** two samples are closer than kw, their tangents are within 15° of parallel or antiparallel, and they aren't within 3·kw of arc on the same strand. This covers both "running side by side" and "a loop too small to stay open";
  - **too tight:** the radius of curvature, from three consecutive samples, is below sw/2 (smooth) or sw (rope; the spec's "rope breaks up where the radius is less than about its thickness");
  - **fit** holds by construction and is asserted separately.
- **Clamping** (`clampStrand(t, kr)`), memoized on the rounded settings. For n′ = n, then n − 1, down to 1, try in order:
  1. raise `wave` in steps of 0.05 until no strands are side by side (with lobe and loop at 0, ignoring curvature);
  2. lower `cross` in steps of 0.25 until it isn't too tight (lobe and loop at 0);
  3. lower `lobe` in steps of 0.05 until the whole check passes (loop at 0);
  4. lower `loop` in steps of 0.05 until the whole check passes.

  Return the first n′ that passes. If none do, return `{ ...t, n: 1, wave: 0.5, cross: 2, lobe: 0, loop: 0 }`, which passes for any kr ≤ 0.5. Values are rounded to two places.
  - The order means moving Loops never changes Complexity, and moving Complexity never changes Crossings.
  - A loop just past 1 is too tight and steps down below 1, so loops appear only once they're big enough to stay open.
  - `cleanBand` clamps with kr = 0. Drawing clamps again with the border's real kr (rounded to 0.05), so a narrow band with strong outlines draws within the limits while the spec keeps what the user chose.
- **Colours:** `[c.fg, c.fg2, col(pal, 9), c.gold]`. `pathOne` passes `colors`, so add `paper: '#ffffff'` to `colorsOf`.
- **Rope look:** `ropeSVG` along each strand's clipped polyline, at Wr = sw, with `colors.fg` set to that strand's colour.
- **Busyness:** `'strands'` joins `DETAILED`.
- **Presets** (`STRAND_BANDS`): the spike's six plus "Twisted rope", stored as data and offered as tiles. Each must already pass `clampStrand`, and the builder lowers values until it does.
- **The old plait and twist stay in the picker.** The spec allows hiding them once the presets match. Not doing that: it saves nothing.

## Review Focus

1. **A short run between a "stop and curl" piece and a corner:** it draws nothing if it's shorter than 0.75·P0, and it's never tighter than the limits allow otherwise. *(Test in Task 2.)*
2. **A narrow band (s0) with full outlines:** the outline is a large share of the band there, so the drawing clamps with the real kr. Strands with their outline stay inside the band, and the clamped settings still pass the check. *(Test in Task 3.)*
3. **Dragging a slider past a limit:** the designer draws the uncleaned spec while the slider moves, so `strandsSVG` must clamp too. A lobe of 1 draws exactly as the clamped lobe. *(Test in Task 3.)*
4. **Crossings at the edge of a run:** a crossing just outside the window doesn't count, and those inside still alternate, for a window that isn't a whole number of periods. *(Test in Task 2.)*
5. **Rope look under "stop and curl":** no rope bar is drawn inside the cut, and the rest of the side is drawn. *(Test in Task 4.)*

---

### Task 1: Spec fields for a strands band

**Files:**
- Modify: `border.js` (`ELEMENTS`, `PATH_ELEMENTS`, new `STRAND`/`STRAND_LOOKS`/`cleanStrand` beside `cleanBandShape`, `cleanBand`, `cleanSpec`'s frieze line, `API`)
- Modify: `designer.js:176` (`EL_NAMES` gains `strands: 'Strands'`), `designer.js:268` (the frieze `elTiles` filter also drops `'strands'`), `designer.js:239` (Path tiles drop Swag when `b.el === 'strands'`)
- Test: `test.js` (append a new section after the Part 2 tests)

**Interfaces:**
- Produces:
  - `Border.ELEMENTS` ending in `'strands'`, and `Border.PATH_ELEMENTS` including it;
  - `Border.STRAND_LOOKS = ['smooth', 'rope']`;
  - `Border.STRAND`, the default `strand` object;
  - a cleaned strands band `{ ...BAND fields, strand: { n, wave, cross, lobe, loop, look } }`.

- [ ] **Step 1: Write the failing tests**

```js
// ---------- symmetry part 3: twisted strands ----------
// strands bands: the field only on strands bands, cleaned and idempotent; no swag; no strands frieze
assert.ok(!('strand' in B.cleanSpec(ds).bands[0]), 'other bands gain nothing');
const stb = o => B.cleanSpec({ ...ds, corner: 'none', bands: [{ ...ds.bands[0], el: 'strands', w: 0.05, ...o }] });
assert.ok(B.PATH_ELEMENTS.includes('strands'));
assert.deepStrictEqual(stb().bands[0].strand, { n: 2, wave: 0.7, cross: 3, lobe: 0, loop: 0, look: 'smooth' });
const sjk = stb({ strand: { n: 9.5, wave: 'x', cross: -2, lobe: 'x', loop: -1, look: 'chain' }, curve: 'swag' });
assert.deepStrictEqual(sjk.bands[0].strand, { n: 2, wave: 0.7, cross: 1, lobe: 0, loop: 0, look: 'smooth' }); // already within the limits, so Task 3's clamp leaves it
assert.strictEqual(sjk.bands[0].curve, 'straight', 'strands never swag');
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(sjk))), sjk);
assert.deepStrictEqual(stb({ strand: 'junk' }).bands[0].strand, B.STRAND);
assert.strictEqual(B.cleanSpec({ ...ds, frieze: { el: 'strands', bg: 3, fg: 1, fg2: 2 } }).frieze.el, 'rosette', 'no strands frieze');
```

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL at `B.PATH_ELEMENTS.includes('strands')`.

- [ ] **Step 3: Implement the cleaning** with `num`, `one` and `obj`, as `cleanBandShape` does. `n` is kept only when it is one of `[1, 2, 3, 4]`. The swag rule goes in `cleanBand`'s `curve` line. Add the three `designer.js` lines from **Files** above, so the picker doesn't show "undefined" and the frieze doesn't offer Strands. Until Task 2, `pathOne` draws a strands band as rope (its `draw` falls through to `ropeSVG`). That's acceptable for one commit.

- [ ] **Step 4: Run `node test.js`.** Expected: all pass, gold renders included.

- [ ] **Step 5: Commit** `border.js designer.js test.js`: "Add the Strands band's fields and clean them".

---

### Task 2: Strand curves, over and under, and smooth drawing

**Files:**
- Modify: `border.js`:
  - new `strandWidth`, `strandCurves`, `strandCrossings`, `strandsSVG` after `plaitSVG`;
  - `pathOne`'s `draw` gains `b.el === 'strands' ? strandsSVG(pts, w, colors, fx, u, idp, b.strand)`;
  - `colorsOf` gains `paper: '#ffffff'`;
  - `DETAILED` gains `'strands'`;
  - `API`.
- Test: `test.js`, and add a strands band to `heavy` at `test.js:145`.

**Interfaces:**
- Consumes: Task 1's `strand` field; `pathFrame`, `lineOf`, `strand`, `walker`.
- Produces:
  - `strandWidth(n, look) -> sw / w`;
  - `strandCurves(t, len, w, kw) -> { lines, P, P0, sw } | null`. `lines[i]` is strand i's full sample list of `[x, y]` over t ∈ [−r, len + r], in run-local coordinates with +y outward. `kw` defaults to `sw` and is the strand with its outline, used for `lim`. It returns `null` when `len < 0.75·P0`;
  - `strandCrossings(lines, x0, x1) -> [{ i, j, ki, kj, x, y, phi, over }]`, sorted by x. `ki`/`kj` are segment indices on strands i and j, `phi` is the angle between the tangents in radians, and `over` is `'i'` or `'j'`, the event on top;
  - `strandsSVG(pts, w, colors, fx, u, idp, t) -> string`: draws one run along polyline `pts`.

- [ ] **Step 1: Write the failing tests**

```js
// strand curves: inside the band with their outline, whole periods, never tighter than 0.75·P0, short runs draw nothing
const TW = { n: 2, wave: 0.7, cross: 3, lobe: 0, loop: 0, look: 'smooth' }, PL = { n: 3, wave: 0.8, cross: 3, lobe: 0, loop: 0, look: 'smooth' };
const LO = { n: 1, wave: 0.9, cross: 2, lobe: 0, loop: 2, look: 'smooth' }, FS = { n: 4, wave: 0.85, cross: 2.5, lobe: 0.2, loop: 0, look: 'smooth' };
for (const t of [TW, PL, LO, FS]) for (const len of [130, 333, 900]) {
  const c = B.strandCurves(t, len, 40, 40 * B.strandWidth(t.n, t.look) + 3);
  assert.strictEqual(c.lines.length, t.n);
  assert.ok(Math.abs(len / c.P - Math.round(len / c.P)) < 1e-9 && c.P >= 0.75 * c.P0 - 1e-9, 'whole periods, not too tight');
  for (const l of c.lines) assert.ok(l.every(([, y]) => Math.abs(y) + (c.sw + 3) / 2 <= 20 + 1e-9), 'inside the band');
}
assert.strictEqual(B.strandCurves(TW, 30, 40), null, 'a run shorter than 0.75·P0 draws nothing');
// over and under alternate along every strand, loops included, also in a window that isn't whole periods
const alt = (t, x0 = 0, x1 = 900) => {
  const xs = B.strandCrossings(B.strandCurves(t, 900, 40).lines, x0, x1);
  assert.ok(xs.every(x => x.x >= x0 && x.x <= x1), 'crossings inside the window');
  for (let i = 0; i < t.n; i++) {
    const ev = xs.flatMap(x => [x.i === i && [x.ki, x.over === 'i'], x.j === i && [x.kj, x.over === 'j']]).filter(Boolean).sort((a, b) => a[0] - b[0]).map(e => e[1]);
    assert.ok(ev.every((v, k) => k === 0 || v !== ev[k - 1]), JSON.stringify(t) + ': strand ' + i + ' alternates');
  }
  return xs;
};
assert.ok(alt(TW).length > 20 && alt(PL).length > 20 && alt(FS).length > 20);
assert.ok(alt(LO).some(x => x.i === x.j), 'a loop crosses itself');
alt(FS, 37, 811); alt(LO, 37, 811);
// a strands band draws, on square and arched cards, and splits round a piece
const sb2 = stb();
for (const shape of ['square', 'pointed']) assert.ok(B.borderSVG(sb2, pal, shape, 700, 900, 300).svg.length > B.borderSVG(stb({ el: 'plain' }), pal, shape, 700, 900, 300).svg.length, 'strands draw ' + shape);
B.borderSVG(B.cleanSpec({ ...sb2, pieces: [{ kind: 'diamond', at: 'sides', size: 1, rot: 0, turn: 'text', cut: 'stop', pos: 0.9 }] }), pal, 'square', 700, 900, 300); // draws without throwing
assert.ok(B.busyness(B.cleanSpec({ ...ds, bands: [0, 1, 2].map(() => ({ ...ds.bands[0], el: 'strands', w: 0.03 })) })).some(t => /detailed/.test(t)));
```

Also add a fifth band to `heavy` at `test.js:145`: `{ ...ds.bands[0], el: 'strands', w: 0.05, strand: { n: 4, wave: 0.85, cross: 8, lobe: 0.2, loop: 0.6, look: 'smooth' } }`.

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL with `B.strandCurves is not a function` (or at the first strands assert).

- [ ] **Step 3: Implement** the curve, crossings and over and under exactly as in "Decisions".
  - `strandsSVG`:
    1. build `F = pathFrame(pts)` and `strandCurves(t, F.len, w, kw)`, returning `''` for `null`;
    2. map every sample through `F.at(x, y)`;
    3. draw each strand's clipped polylines with `strand(lineOf(…), cols[i], sw, cx)`;
    4. for each crossing, redraw the top strand's piece through it.
  - Keep `seg(i, a, b)` in arc length on the mapped, clipped strand, as `plaitSVG`'s `seg` does in s.
  - In this task, `strandsSVG` uses `t` as given. Task 3 adds the clamp.

- [ ] **Step 4: Run `node test.js`.** Expected: all pass, gold renders unchanged, and the speed test under 150 ms.

- [ ] **Step 5: Commit** `border.js test.js`: "Draw Strands bands: curves, alternating crossings, whole periods".

---

### Task 3: Limits

**Files:**
- Modify: `border.js` (new `strandCheck` and `clampStrand` after `strandCrossings`; `cleanStrand` ends with `clampStrand(o, 0)`; `strandsSVG` starts with `t = clampStrand(t, kr)`; `API`)
- Test: `test.js`

**Interfaces:**
- Consumes: `strandCurves`, `strandWidth` from Task 2.
- Produces:
  - `strandCheck(t, kr = 0) -> boolean`: the side-by-side and too-tight checks in "Decisions", at w = 1;
  - `clampStrand(t, kr = 0) -> t'`: memoized and idempotent, with `strandCheck(t', kr) === true`.

- [ ] **Step 1: Write the failing tests**

```js
// limits: no strands side by side, loops stay open, rope never bends tighter than it is thick
assert.deepStrictEqual(B.clampStrand(TW), TW, 'the twist is fine as it is');
assert.ok(B.clampStrand({ ...TW, wave: 0.8, cross: 3, lobe: 0.5 }).lobe < 0.5, 'the spike\'s ogee twist runs side by side');
assert.ok(B.clampStrand({ ...LO, loop: 1.05 }).loop < 1, 'a loop too small to stay open is dropped');
assert.ok(!B.strandCheck({ ...TW, wave: 0.1 }) && B.clampStrand({ ...TW, wave: 0.1 }).wave > 0.1, 'flat strands would lie side by side');
assert.ok(B.clampStrand({ ...TW, look: 'rope', cross: 8 }).cross < 8, 'rope can\'t bend that tight');
const rr = A.rng(7);
for (let k = 0; k < 25; k++) {
  const kr = [0, 0, 0.15, 0.45][k % 4];
  const t = B.clampStrand({ n: 1 + Math.floor(rr() * 4), wave: +(0.1 + 0.9 * rr()).toFixed(2), cross: 1 + Math.round(rr() * 28) / 4, lobe: +rr().toFixed(2), loop: +(2 * rr()).toFixed(2), look: rr() < 0.5 ? 'smooth' : 'rope' }, kr);
  assert.ok(B.strandCheck(t, kr), 'clamped settings pass ' + JSON.stringify(t));
  assert.deepStrictEqual(B.clampStrand(t, kr), t, 'clamping is idempotent');
  if (!kr) alt(t);
}
// cleaning applies the limits; drawing applies them too, so a slider dragged past a limit draws the limit
const og = { ...TW, wave: 0.8, cross: 3, lobe: 1 };
assert.deepStrictEqual(stb({ strand: og }).bands[0].strand, B.clampStrand(og));
const Qc = B.painter({ fx: ds.fx, u: 300, ink: '#2a2521', idp: 't' }), cc = { fg: '#3d7a56', fg2: '#dc7444', paper: '#ffffff', gold: '#c4963e', ink: '#2a2521' };
assert.strictEqual(B.strandsSVG([[0, 50], [600, 50]], 20, cc, ds.fx, 300, 't', og), B.strandsSVG([[0, 50], [600, 50]], 20, cc, ds.fx, 300, 't', B.clampStrand(og, Math.round(0.005 * 300 / 20 * 20) / 20)));
// the narrowest band with full outlines: inside the band, and within the limits for its outline
const s0 = B.cleanSpec({ ...ds, fx: { ...ds.fx, keyline: 1 }, bands: [{ ...ds.bands[0], el: 'strands', w: 0.012, strand: FS }] });
B.borderSVG(s0, pal, 'round', 700, 900, 300); // draws without throwing
```

The last `strandsSVG` assert passes `kr` rounded the way `strandsSVG` rounds it, `Math.round(kr * 20) / 20`. Here 0.005 × 300 / 20 = 0.075, which rounds to 0.1.

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL with `B.clampStrand is not a function`.

- [ ] **Step 3: Implement** `strandCheck` and `clampStrand` exactly as in "Decisions".
  - Bucket the side-by-side pairs the same way as the crossings, so one check stays near 1 ms. A new memo key can take up to about 100 checks, which keeps a slider drag responsive.
  - The memo key is `JSON.stringify([n, wave, cross, lobe, loop, look, kr])`, after rounding to the ranges.
  - If "the twist is fine as it is" or "the ogee twist runs side by side" fails, tune the 15° angle or the 3·kw arc window, not the tests: the spec names both cases.

- [ ] **Step 4: Run `node test.js`.** Expected: all pass, the speed test included. The `heavy` strands band is now clamped, so it can only get cheaper.

- [ ] **Step 5: Commit** `border.js test.js`: "Keep strands from running side by side, closing their loops or bending too tight".

---

### Task 4: Rope look

**Files:**
- Modify: `border.js`:
  - `ropeSVG` gains a last parameter `keep = null`;
  - `strandsSVG` gets a rope branch;
  - `borderSVG` sets `use.rope = true` for a strands band in rope look, next to the existing `b.el === 'rope'` line.
- Test: `test.js`, and add a rope strands band to `heavy`.

**Interfaces:**
- Consumes: `ropePieces`, `ropeSVG`; `strandsSVG` and `strandCrossings` from Task 2.
- Produces: `ropeSVG(pts, Wr, colors, fx, u, idp, seed, keep)`, where `keep(k, piece) -> boolean` picks which pieces to draw. The rng is still drawn once per piece, so a kept piece has the same tone as when it was drawn in full. `keep = null` draws every piece, exactly as now.

- [ ] **Step 1: Write the failing tests**

```js
// rope look: today's rope pieces along each strand; ropeSVG unchanged without keep; nothing inside a cut
const rwv = B.pathAlong([[0, 50], [600, 50]], 'wave', 120, 10), rc = { fg: '#c4963e', ink: '#2a2521' };
assert.strictEqual(B.ropeSVG(rwv, 14, rc, ds.fx, 480, 'b0', 3), B.ropeSVG(rwv, 14, rc, ds.fx, 480, 'b0', 3, null));
const half = B.ropeSVG(rwv, 14, rc, ds.fx, 480, 'b0', 3, k => k % 2 === 0), full = B.ropeSVG(rwv, 14, rc, ds.fx, 480, 'b0', 3);
assert.ok(half.length < full.length && full.includes(half.slice(0, 200)), 'kept pieces draw as they do in full');
const RT = { n: 2, wave: 0.6, cross: 2, lobe: 0, loop: 0, look: 'rope' };
const ropeSt = stb({ strand: RT, w: 0.06 });
assert.ok(B.borderSVG(ropeSt, pal, 'square', 700, 900, 300).svg.includes('-rx)'), 'rope look uses the rope shading');
{
  const stop = B.cleanSpec({ ...ropeSt, pieces: [{ kind: 'diamond', at: 'sides', size: 1, rot: 0, turn: 'text', cut: 'stop' }] });
  const p = B.piecePlaces(stop, 'square', 700, 900, 300, 1)[0];
  const near = [...B.borderSVG(stop, pal, 'square', 700, 900, 300, 1).svg.matchAll(/translate\(([\d.]+) ([\d.]+)\) rotate/g)].map(m => [+m[1], +m[2]]).filter(([x]) => Math.abs(x - p.x) < 15);
  assert.ok(near.length > 20 && near.every(([, y]) => Math.abs(y - p.y) > p.r), 'rope strands stop short of the piece');
}
```

Also add a sixth band to `heavy`: `{ ...ds.bands[0], el: 'strands', w: 0.05, strand: { n: 2, wave: 0.6, cross: 3, lobe: 0, loop: 0, look: 'rope' } }`.

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL at "rope look uses the rope shading".

- [ ] **Step 3: Implement.**
  - **The rope branch:** draw `ropeSVG(poly, sw, { ...colors, fg: cols[i] }, fx, u, idp, i)` for each clipped polyline of strand i. Then, for each crossing, redraw the top strand's pieces whose centres lie within g of the crossing in arc length, with `keep`.
  - **Rope pieces in arc length:** `ropePieces` spaces them evenly over the polyline, so piece k's centre sits at (k + 0.5) · len / count.
  - **If the speed test fails** with the rope band added, reuse each piece's markup the way Part 2 reused each shape's (commit `99bd3fc`). Don't raise the budget.

- [ ] **Step 4: Run `node test.js`.** Expected: all pass, gold renders unchanged and under 150 ms.

- [ ] **Step 5: Commit** `border.js test.js`: "Let strands draw as rope".

---

### Task 5: Ready-made strand patterns and the designer

**Files:**
- Modify: `border.js` (new `STRAND_BANDS` table after `SHAPE_BANDS`, exported)
- Modify: `designer.js` (`strandControls(b, P)` beside `shapeControls`; a `presetStrand` helper beside `presetBand`; a "Strand patterns" tiles row; the `change` handler; swatch labels)
- Modify: `DESIGN.md`, Borders section (one new bullet after "Bands built from shapes"); `docs/building-blocks-review.md` (roadmap §3 status)
- Test: `test.js`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces: `Border.STRAND_BANDS: [{ id, name, strand: { n, wave, cross, lobe, loop, look } }]`.

- [ ] **Step 1: Write the failing test**

```js
// ready-made strand patterns: seven, unique, already within the limits, alternating, and they draw
assert.strictEqual(B.STRAND_BANDS.length, 7);
assert.strictEqual(new Set(B.STRAND_BANDS.map(p => p.id)).size, 7);
for (const p of B.STRAND_BANDS) {
  assert.deepStrictEqual(stb({ strand: p.strand }).bands[0].strand, p.strand, p.id + ' is clean');
  alt(p.strand);
}
assert.ok(B.STRAND_BANDS.find(p => p.id === 'loops').strand.loop > 1, 'Loops really loops');
assert.ok(B.STRAND_BANDS.find(p => p.id === 'ogee').strand.lobe >= 0.15, 'Ogee twist is really lobed');
```

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL with `Cannot read properties of undefined (reading 'length')`.

- [ ] **Step 3: Add `STRAND_BANDS`.** Start from the spike's values (n, wave, cross, lobe, loop) and lower lobe, loop or cross until each is clean:
  - `twist` "Twist": 2, 0.7, 3, 0, 0, the same as `Border.STRAND`;
  - `plait` "Plait": 3, 0.8, 3, 0, 0;
  - `loops` "Loops": 1, 0.9, 3, 0, 1.6. If 1.6 is too tight, raise `loop` towards 2 or lower `cross`, rather than dropping below 1;
  - `ogee` "Ogee twist": 2, 0.8, 3, 0.5, 0, with lobe lowered to the largest clean value;
  - `looped-cable` "Looped cable": 2, 0.9, 2, 0.3, 1.4;
  - `four-strand` "Four-strand": 4, 0.85, 2.5, 0.25, 0.6;
  - `twisted-rope` "Twisted rope": 2, 0.6, 2, 0, 0, rope.

  Look is smooth unless stated.

- [ ] **Step 4: Run `node test.js`.** Expected: all pass.

- [ ] **Step 5: Build the designer controls** in the Bands section, all through `setK`, `dTouched` and `dDone`, so undo works as now:
  - **"Strand patterns"** tiles under "Shape patterns", always shown, with each preview from `dStrip(presetStrand(b, p), …)`. Picking one (a local radio, `name="dspreset"`) sets `sp.bands[dBand] = presetStrand(b, p)`. That is `{ ...b, el: 'strands', strand: structuredClone(p.strand), curve: b.curve === 'swag' ? 'straight' : b.curve }`, so colours and width stay.
  - When `b.el === 'strands'`, `strandControls` shows:
    - Strands (`strand.n`, 1–4, step 1, "One" to "Four");
    - Wave height (`strand.wave`, 0.1–1, "Flat" to "Full");
    - Crossings (`strand.cross`, 1–8, step 0.25, "Few" to "Many");
    - Complexity (`strand.lobe`, 0–1, "Simple" to "Lobed");
    - Loops (`strand.loop`, 0–2, "None" to "Big");
    - "Look" tiles: Smooth and Rope.
  - **Swatch labels:** Main and Second read "First strand" and "Second strand" on a strands band. Add the note *"A third strand is paper white and a fourth is gold."* when n ≥ 3.
  - **The Thickness slider** stays rope and plait only.

- [ ] **Step 6: Write the docs.**
  - **DESIGN.md:** add **"Twisted strands."** One to four strands follow the band's path (straight or wave), each the same curve shifted along the band. Over and under alternate at every crossing, and the top strand is redrawn through it with no shadow. Strands draw smooth or as rope, and take Main, Second, paper and gold. Five sliders shape them, and limits (`Border.clampStrand`) keep them from lying side by side, closing their loops or bending tighter than they are thick. Cleaning and drawing both apply the limits. Seven ready-made patterns (`Border.STRAND_BANDS`). The frieze and the generator don't use Strands.
  - **`docs/building-blocks-review.md`, roadmap §3:** the heading becomes "designed, parts 1 and 2 built, part 3 planned". Replace "Parts 2 … and 3 … are still to plan" with the Part 2 plan path (built) and this plan's path.

- [ ] **Step 7: Check in Chrome.** Use headless screenshots of a square card and a pointed-arch card, with the designer open on a Strands band, for each of the seven presets and at the slider extremes.
  - Each preset looks like its spike counterpart, painted.
  - Over and under visibly alternate, with no ink ticks across a strand at a crossing.
  - Strands follow the arch.
  - A "stop and curl" diamond on the sides gives a collar and curls either side.
  - On the Loops preset, dragging Loops slowly from 0 to 2 never shows a closed blob.
  - Narrowest width with Outlines at Strong still reads.
  - Switching to Rope and back to Strands gives the Twist.

- [ ] **Step 8: Run `node test.js` once more, then commit** `border.js designer.js DESIGN.md docs/building-blocks-review.md test.js`: "Add ready-made strand patterns and the Strands controls in the designer".
