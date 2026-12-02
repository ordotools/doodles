# Rhythm Part 2: paths, rope, plait, vine and strands on the common unit: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wave and Swag paths, rope bars, the plait's weave, the vine's waves and strands' periods all repeat on the border's common unit. Each is centred on its side's middle, has an On/Between shift and eases into the corners, so path bands line up with tile bands and with each other.

**Architecture:**
- **One phase per side.** Every path element today computes `2π s / P` with `P = len / round(len / P0)`. Part 2 replaces `s / P` with a *phase* `φ(s)`, in periods, from `pathPhase`. It runs on the grid through the side's middle, eases smoothly over the last three periods, and is whole at both corners, so neighbouring sides still meet as they do today.
- **Two phases per path band.** The path itself (Wave/Swag) gets one phase, over the side's length. The element riding it (rope bars, plait, vine, strands) gets its own, over the path's arc length, so it "keeps its own spacing" (spec). On a straight path the two lengths are the same.
- **Spacing and limits for strands.** `space` replaces `strand.cross`. The strand limits step along a ladder of grid spacings instead of quarter-crossings.
- **Specs.** `pathSpace` replaces `period`. Rope bars come out as whole bars per unit, so rope has no `space`.

**Tech Stack:** Plain JS, classic scripts, no build. Tests are asserts in `node test.js`.

**Spec:** `docs/superpowers/specs/2026-12-02-rhythm-design.md`. Part 1 plan: `docs/superpowers/plans/2026-12-02-rhythm-part1-tiles.md`.

## Global Constraints

- No build or backend. Classic `<script>` tags, runs from `file://`. Border code in `border.js`, designer in `designer.js`.
- Sizes come from `Border.SCALE` or are fractions of the band width or `u`. Never a loose pixel value.
- Every loaded spec passes through `cleanSpec`. New fields are cleaned with ranges and enums, and cleaning stays idempotent.
- Copy: sentence case, plain words, no maths terms. "Unit" is fine, "period" isn't.
- `borderSVG` on the heaviest test border stays under 150 ms (existing assert). `node test.js` stays under about 5 s.
- Strands' limits (`clampStrand`), rope's minimum curve and "a pattern never overlaps itself" still hold. Where a limit fails at a spacing, drawing steps to the next wider spacing, never off the grid.
- Spacing never moves text.
- Each new piece of geometry gets an assert in `node test.js`.
- `GOLD_BANDS`/`GOLD_PIECES` (test.js ~line 300) are re-recorded only where a task says so, after the check it names.

## Decisions taken here (spec "left to the builder")

- **Ease.** Paths ease over the last **three** periods with a smoothstep, not two with a straight line as tiles do. A curve needs a smooth change of pace, or it kinks where the ease starts. Smoothstep over three periods changes the pace by at most a quarter, the same limit as the tiles' ease over two.
- **Riders keep their own spacing along the path.** The rider's unit is the side's unit times `arcLen / len`, so each side holds the same number of rider repeats however wavy the path is. On straight paths, riders are exactly on the grid.
- **Rope has no Spacing.** Its bars follow Thickness, rounded to whole bars per unit (`m = max(1, round(p / naturalBarStep))`, using `ropePieces`' existing `pitch` to keep the rope's width). Rope still gets a Shift and, on Wave/Swag, a path spacing.
- **Path spacings** are `PATH_SPACES = [1, 1.5, 2, 3, 4, 6, 8, 12]` units. Old periods ran 1.5–8 band widths, which is 0.4 to 15 units across the band widths. The smallest a path may draw is 1.5 band widths (today's minimum).
- **What sits on the grid** is where a phase is whole: a wave crossing the centreline, a swag's stud, a rope bar's edge, and the start of a plait, vine or strand repeat. Each curve's other features fall at the same fraction of every repeat. There are no per-kind phase offsets, because those put crossings exactly on the corners.

## Review Focus

1. **A band switched in the designer from a tile pattern to strands or plait** keeps the tile band's `space` (say ½). That spacing is far too close for strands, so drawing should step wider without throwing, and the Spacing slider should show the stored value. *(Task 3 test: `strandFit` on a ¼ spacing and on a band with no `strand` field.)*
2. **Short sides:** a narrow center column or a short top, where a side holds fewer than six periods. The repeats should share the side evenly, with no NaN, and strands on a run under ¾ of a period should draw nothing. *(Task 1 and Task 3 tests.)*
3. **A "stop and curl" piece on a path band.** Each run should keep the side's phase, so bars, crossings and studs on both sides of the piece sit where the uncut band has them. *(Task 4 test: rope pieces on a run built with `ph.from(a)`.)*
4. **The narrowest band (s0) with the Loops pattern at spacing ¼.** Fitting should end on the widest step without throwing, and the border should draw. *(Task 3 and Task 4 tests.)*
5. **An imported or older file:** junk `pathSpace`/`space`/`shift` on path bands, or a v2 file from Part 1 with `period` and `strand.cross`. It should clean to the derived values, then drop the old fields, idempotently. *(Task 2 and Task 4 tests.)*

---

### Task 1: The phase core

**Files:**
- Modify: `border.js`: new helpers after `tileGrid` (~line 664); `motifRing` (~line 1106) uses `sideGrid`; export in `API`.
- Test: `test.js` (append).

**Interfaces:**
- Produces:
  - `Phase = { t, at(s), d(s), inv(v), from(a) }`:
    - `t`: the nominal period, in px;
    - `at(s)`: the phase in periods;
    - `d(s)`: its derivative;
    - `inv(v)`: the `s` where `at(s) = v`;
    - `from(a)`: the same phase seen from `a`, so `from(a).at(x) = at(x + a)`, and likewise for `d` and `inv` (`inv` minus `a`).
    - Beyond `[0, len]` the phase carries on in a straight line with slope `d(0)` or `d(len)`.
  - `pathPhase(len, mid, t, off) -> Phase`.
  - `wholePhase(len, P) -> Phase`: today's behaviour. `n = max(1, round(len / P))`, `at(s) = n·s / len`, `t = len / n`.
  - `sideGrid(seg, k, shape, units) -> { len, U, mid }`: the per-side lines lifted from `motifRing`:
    - `len = walker(seg).len`;
    - `U = units[k].unit × (k === 1 && shape !== 'square' ? len / units[k].len : 1)`;
    - `mid = nearestS(seg, units[k].at)`.

`pathPhase` algorithm (the tests don't pin it down):
```
raw(s) = (s − mid)/t − off
if len < 6t: n = max(1, round(len / t)); at(s) = n·s/len               // shared evenly, whole at both ends
else:
  Z = 3t, dA = rnd(raw(0)) − raw(0), dB = rnd(raw(len)) − raw(len)     // rnd: half away from zero (existing)
  g(x) = x ≥ 1 ? 0 : 1 − x²(3 − 2x)                                    // smoothstep down: g' = 0 at 0 and 1
  at(s) = raw(s) + dA·g(s/Z) + dB·g((len − s)/Z)
inv: straight-line formula outside [at(0), at(len)]; bisection on [0, len] inside (φ is increasing)
```

- [ ] **Step 1: Write the failing tests**

```js
// path phase: on the grid through the middle, whole at both corners, easing smoothly by at most a quarter
const ph0 = B.pathPhase(103, 51.5, 10, 0);
assert.deepStrictEqual([ph0.at(0), ph0.at(103)].map(v => +v.toFixed(9)), [-5, 5]);
for (let s = 30; s <= 73; s += 0.5) assert.ok(Math.abs(ph0.at(s) - (s - 51.5) / 10) < 1e-9, 'on the grid away from the ends');
for (let s = 0; s <= 103; s += 0.25) {
  assert.ok(ph0.d(s) >= 0.075 - 1e-9 && ph0.d(s) <= 0.125 + 1e-9, 'pace within a quarter');
  assert.ok(Math.abs(ph0.at(s) + ph0.at(103 - s)) < 1e-9, 'symmetric about the middle');
  assert.ok(Math.abs(ph0.inv(ph0.at(s)) - s) < 1e-6, 'inverse');
}
assert.ok(Math.abs(ph0.d(0) - 0.1) < 1e-9 && Math.abs(ph0.at(-5) - (-5.5)) < 1e-9, 'carries on in a straight line past the corner');
const phB = B.pathPhase(103, 51.5, 10, 0.5); // Between: half a period over, whole at the ends, still mirrored
assert.ok(Math.abs(phB.at(51.5) + 0.5) < 1e-9 && Number.isInteger(+phB.at(0).toFixed(9)) && Number.isInteger(+phB.at(103).toFixed(9)));
assert.ok([0, 10, 37, 51.5].every(s => Math.abs(phB.at(s) + phB.at(103 - s) + 1) < 1e-9));
const phS = B.pathPhase(25, 12.5, 10, 0.5); // a short side shares its periods evenly
assert.ok(phS.at(0) === 0 && Number.isInteger(phS.at(25)) && phS.at(25) >= 2 && isFinite(phS.inv(1)));
assert.ok(Math.abs(ph0.from(40).at(3) - ph0.at(43)) < 1e-12 && Math.abs(ph0.from(40).inv(ph0.at(43)) - 3) < 1e-6);
const wp = B.wholePhase(600, 130);
assert.deepStrictEqual([wp.at(600), wp.t], [5, 120]);
const sg = B.sideGrid(B.sides('square', 700, 900, 20)[1], 1, 'square', B.sideUnits('square', 700, 900, 20, 14.4));
assert.ok(Math.abs(sg.len - 660) < 1e-6 && Math.abs(sg.U - 660 / 46) < 1e-9 && Math.abs(sg.mid - 330) < 1e-6);
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test.js`
Expected: FAIL with `B.pathPhase is not a function`.

- [ ] **Step 3: Implement `pathPhase`, `wholePhase` and `sideGrid`; make `motifRing` use `sideGrid`; add all three to `API`**

- [ ] **Step 4: Run to verify it passes**

Run: `node test.js`
Expected: `ok`, with `GOLD_BANDS` unchanged (`motifRing` draws the same).

- [ ] **Step 5: Commit**

```bash
git add border.js test.js
git commit -m "Add a path phase: on the grid from each side's middle, easing smoothly into the corners"
```

### Task 2: Path bands carry a spacing, a shift and a path spacing

**Files:**
- Modify: `border.js`:
  - `cleanBand` (~line 52), `staggerBands` (~74);
  - `naturalTile`/`minTile` (~627);
  - `genBorder` (~1011, the `out` map);
  - new helpers next to `SPACES`.
- Test: `test.js`:
  - replace the Part 1 `noGrid` assert (~line 699);
  - in the generator test (~line 75), shifts now alternate over every patterned band.

**Interfaces:**
- Consumes: `SPACES`, `snapSpace`, `naturalSpace`, `onGrid`, `SHIFTS` (Part 1).
- Produces:
  - `hasSpace(b) -> boolean`: `b.el !== 'plain' && b.el !== 'rope'`. Such a band carries `space`.
  - Shift: every band with `b.el !== 'plain'` carries `shift`. `staggerBands` alternates over those bands.
  - `PATH_SPACES = [1, 1.5, 2, 3, 4, 6, 8, 12]`.
  - `snapPath(x)`: nearest in `PATH_SPACES` on a log scale.
  - `naturalPath(b) = snapPath(num(b.period, 1.5, 8, 3) × b.w / SCALE.unit)`.
  - `drawnPath(b, U, wPx)`: start from `b.pathSpace ?? naturalPath(b)` and step up through `PATH_SPACES` while `ps × U < 1.5 × wPx`. Stop at 12.
  - `spaceForCross(w, cross) = snapSpace(5 × w / (cross × SCALE.unit))`, with `w` in u.
  - `naturalTile`, in band widths:
    - plait: `2.1`;
    - scroll: `2.6 × (1.3 − 0.6 × density)`;
    - strands: `5 / ((b.strand && b.strand.cross) || STRAND.cross)`.
  - `minTile`: plait `1.5`, scroll `1.8`, strands `0` (strands step by their limits, Task 3).
  - `cleanBand`:
    - `hasSpace` bands keep a valid `space`, else `naturalSpace` (strands work it out from the raw `strand.cross` before cleaning);
    - patterned bands keep a valid `shift`;
    - `PATH_ELEMENTS` bands keep a `pathSpace` that is in `PATH_SPACES`, else `naturalPath`.
    - `period` and `strand.cross` are still emitted (Task 4 drops them, once drawing stops reading them).
  - `genBorder`:
    - path bands get `pathSpace: naturalPath(o)`, and `space: naturalSpace(o)` if `hasSpace`;
    - `staggerBands` covers them.
    - The draws from `rp` and `rs` stay in the same order, so the patterns and colours don't move.

- [ ] **Step 1: Write the failing tests**

```js
// path bands: a spacing (not rope), a shift and a path spacing, worked out from how they drew; kept as set when valid
const pb = o => ({ el: 'plain', w: B.SCALE.bands[4], bg: 0, fg: 1, fg2: 2, ...o });
const pv = B.cleanSpec({ ...ds, bands: [pb({ el: 'rope', curve: 'swag', period: 2.6 }), pb({ el: 'plait' }), pb({ el: 'scroll', density: 0.5 }), pb({ el: 'strands', strand: { ...B.STRAND, cross: 3 } })] });
assert.deepStrictEqual(pv.bands.map(b => [b.space, b.shift, b.pathSpace]), [[undefined, 'on', 3], [2, 'between', 3], [3, 'on', 3], [1.5, 'between', 3]]);
assert.ok(!('space' in pv.bands[0]), 'rope bars follow its thickness');
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(pv))), pv, 'idempotent');
const pj = B.cleanSpec({ ...ds, bands: [pb({ el: 'rope', space: 1, shift: 7, pathSpace: 5 }), pb({ el: 'strands', space: 'x', shift: 'between', pathSpace: 6 })] });
assert.deepStrictEqual(pj.bands.map(b => [b.space, b.shift, b.pathSpace]), [[undefined, 'on', 3], [1.5, 'between', 6]]);
assert.ok(!('shift' in B.cleanSpec({ ...ds, bands: [pb({ shift: 'on' })] }).bands[0]), 'plain bands carry no shift');
assert.strictEqual(B.drawnPath({ el: 'rope', w: 0.09, pathSpace: 1 }, 14.4, 0.09 * 300), 3, 'a path never draws tighter than 1.5 band widths'); // 3 × 14.4 ≥ 1.5 × 27
assert.deepStrictEqual([0.5, 1.2, 5, 100].map(B.snapPath), [1, 1, 6, 12]);
```

Replace the generator test's shift line (~line 76) with:
```js
const patterned = g.bands.filter(b => b.el !== 'plain');
assert.ok(patterned.every((b, i) => b.shift === (i % 2 ? 'between' : 'on')));
assert.ok(g.bands.filter(b => B.PATH_ELEMENTS.includes(b.el)).every(b => B.PATH_SPACES.includes(b.pathSpace)));
```

Replace the `noGrid` assert (~line 699) with:
```js
assert.ok(!('space' in noGrid.bands[0]) && !('shift' in noGrid.bands[0]) && !('space' in noGrid.bands[1]) && noGrid.bands[1].shift === 'on' && noGrid.bands[2].space === 1, 'plain carries nothing, rope no spacing');
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test.js`
Expected: FAIL on the `pv` deepStrictEqual (path bands have no `shift`).

- [ ] **Step 3: Implement the interfaces above; export `hasSpace`, `PATH_SPACES`, `snapPath`, `naturalPath`, `drawnPath`, `spaceForCross`**

- [ ] **Step 4: Re-record the golden hashes, then run to verify it passes**

Drawing doesn't change in this task. The hashes move only because each SVG's id prefix comes from a hash of the spec, and the cleaned spec gained fields. Check this before re-recording: for each `GOLD_BANDS`/`GOLD_PIECES` entry, the SVG from `git stash` and the new SVG should match with `/\b[bd]\d+-/g` replaced by `''`. Then re-record both arrays and update their comment.

Run: `node test.js`
Expected: `ok`.

- [ ] **Step 5: Commit**

```bash
git add border.js test.js
git commit -m "Give path bands a spacing, a shift and a path spacing, worked out for old borders"
```

### Task 3: Strand limits step along grid spacings

**Files:**
- Modify: `border.js`:
  - `rangeStrand` (~line 47);
  - `clampStrand`, `strandReach`, `limitStrand` (~381–426);
  - `strandCurves` (~266), `strandLayout` (~429), `strandsSVG` (~492).
- Test: `test.js`, after the strand-limit block (~line 630).

**Interfaces:**
- Consumes: `DRAWN`, `naturalSpace`, `spaceForCross` (Task 2), `pathPhase` (Task 1).
- Produces:
  - `strandLadder(b) -> [{ space, cross }]`:
    - the `DRAWN` spacings from `b.space ?? naturalSpace(b)` upward (falling back to `naturalSpace` when the stored value isn't in `DRAWN`);
    - `cross = r2(5 × b.w / (space × SCALE.unit))`;
    - crosses come out descending. Width × 1.5 doesn't change the ladder, because only `b.w` enters.
  - `rangeStrand`: the cross range widens to `[0.1, 40]`, so every ladder value survives cleaning to its range.
  - `clampStrand(raw, kr = 0, crosses = null)` and `strandReach(raw, key, kr = 0, crosses = null)`:
    - With `crosses` (descending), every place that steps cross down by 0.25 to a floor of 1 steps to the next entry instead, with a floor of the last entry. That covers `limitStrand`'s `fix('cross', …)`, its last resort (`cross: crosses.at(-1)`) and `strandReach`'s inner loop.
    - Cross values come from the ladder already rounded, so `r2` leaves them alone.
    - Memo keys include `crosses`. With `crosses` null, everything is exactly as today.
  - `strandFit(b, kr) -> { space, t }`:
    - `L = strandLadder(b)`;
    - `t = clampStrand({ ...(b.strand || STRAND), cross: L[0].cross }, kr, L.map(e => e.cross))`;
    - `space` is the entry whose cross is `t.cross`.
  - `strandCurves(t, len, w, kw, ph = null)`. With `ph` (a `Phase` over the run):
    - `P = P0 = ph.t`, and the result is `null` when `len < 0.75 × ph.t`;
    - `th = 2π·ph.at(s) + 2πi/n`;
    - the loop radius is local, `r(s) = loop / (2π·ph.d(s))`, so an eased stretch keeps the judged loop shape;
    - `s` is sampled over `[−r̂, len + r̂]`, with `r̂ = loop × ph.t / (1.5π)` (the largest `r(s)`).
    - Without `ph`, it works as today.
  - `strandLayout(pts, w, fx, u, t, ph = null)` and `strandsSVG(pts, w, colors, fx, u, idp, t, ph = null)` pass `ph` through.

- [ ] **Step 1: Write the failing tests**

```js
// strands on the grid: a ladder of spacings, the limits step along it, never off it, at every allowed spacing
const sB = o => ({ el: 'strands', w: B.SCALE.bands[4], strand: TW, space: 1.5, ...o });
assert.deepStrictEqual(B.strandLadder(sB()).map(e => e.space), [1.5, 2, 3, 4, 6, 8]);
assert.strictEqual(B.strandLadder(sB())[0].cross, 3.33);
assert.deepStrictEqual(B.clampStrand(TW, 0, null), B.clampStrand(TW), 'no ladder: as before');
for (const p of B.STRAND_BANDS) for (const w of [B.SCALE.bands[1], B.SCALE.bands[4], B.SCALE.bands[6]]) for (const space of B.SPACES) {
  const b = sB({ w, strand: p.strand, space }), f = B.strandFit(b, 0.1), L = B.strandLadder(b), tag = `${p.id} w ${w} space ${space}`;
  assert.ok(L.some(e => e.space === f.space && e.cross === f.t.cross), 'drawn on a step of the ladder: ' + tag);
  assert.ok(f.space >= space, 'never closer than set: ' + tag);
  assert.ok(B.strandCheck(f.t, 0.1) || f.space === L.at(-1).space, 'within the limits, or the widest step: ' + tag);
}
// a tile band's close spacing carried over to strands steps wider; no strand field draws the default
assert.ok(B.strandFit(sB({ space: 0.25 }), 0.05).space > 0.25);
const bare = sB(); delete bare.strand;
assert.deepStrictEqual(B.strandFit(bare, 0.05), B.strandFit(sB({ strand: B.STRAND }), 0.05));
// the narrowest band with big loops at the closest spacing ends on the widest step without throwing
const tiny = B.strandFit(sB({ w: B.SCALE.bands[0], strand: B.STRAND_BANDS.find(p => p.id === 'loops').strand, space: 0.25 }), 0.4);
assert.ok(B.strandLadder(sB({ w: B.SCALE.bands[0], space: 0.25 })).some(e => e.space === tiny.space));
// ready-made patterns on the designer's band (s5) draw as set
for (const p of B.STRAND_BANDS) {
  const b = { el: 'strands', w: B.SCALE.bands[5], strand: p.strand, space: B.spaceForCross(B.SCALE.bands[5], p.strand.cross) }, f = B.strandFit(b, 0.05);
  assert.deepStrictEqual([f.space, f.t.n, f.t.wave, f.t.lobe, f.t.loop], [b.space, p.strand.n, p.strand.wave, p.strand.lobe, p.strand.loop], p.id + ' draws as set');
}
// curves on a phase: whole repeats from the grid, inside the band, crossings alternate and fall at the same place in every repeat
const sph = B.pathPhase(900, 450, 60, 0);
for (const t of [TW, LO, FS]) {
  const c = B.strandCurves(t, 900, 40, 40 * B.strandWidth(t.n, t.look) + 3, sph);
  for (const l of c.lines) assert.ok(l.every(([, y]) => Math.abs(y) + (c.sw + 3) / 2 <= 20 + 1e-9), 'inside the band');
}
const twx = B.strandCrossings(B.strandCurves(TW, 900, 40, undefined, sph).lines, 0, 900).filter(x => x.x >= 180 && x.x <= 720);
assert.ok(twx.length > 10 && twx.every(x => { const q = 2 * (sph.at(x.x) - 0.25); return Math.abs(q - Math.round(q)) < 1e-3; }), 'two strands cross a quarter into each repeat');
assert.strictEqual(B.strandCurves(TW, 30, 40, undefined, B.pathPhase(30, 15, 60, 0)), null, 'a run under ¾ of a repeat draws nothing');
```

If a ready-made pattern fails "draws as set", retune its `cross` in `STRAND_BANDS` (the ladder, not the pattern, is what changed). Keep the existing `clampStrand(p.strand)` and "Loops really loops" / "Ogee is lobed" asserts passing.

- [ ] **Step 2: Run to verify it fails**

Run: `node test.js`
Expected: FAIL with `B.strandLadder is not a function`.

- [ ] **Step 3: Implement the interfaces above; export `strandLadder` and `strandFit`**

- [ ] **Step 4: Run to verify it passes**

Run: `node test.js`
Expected: `ok`, golden hashes unchanged (drawing doesn't call the new paths yet), whole run under about 5 s.

- [ ] **Step 5: Commit**

```bash
git add border.js test.js
git commit -m "Step strand limits along grid spacings; let strand curves follow a phase"
```

### Task 4: Draw paths and their riders on the grid

**Files:**
- Modify: `border.js`:
  - `pathAlong` (~1072), `cusps` (~219);
  - `ropePieces`/`ropeSVG` (~176–217);
  - `plaitCrossings`/`plaitSVG` (~238–262);
  - `scrollGeom`/`scrollCurls`/`scrollSVG` (~512–583);
  - `pathOne`/`pathBand` (~688–712);
  - `borderSVG` (the `pathBand` call and the frieze);
  - `cleanBand` and `cleanStrand` drop `period` and `strand.cross`, and `BAND` drops `period`;
  - `genBorder` drops `period` but keeps its `rp` draw, now turned into `pathSpace` via `snapPath(draw × W[5] / SCALE.unit)`.
- Test: `test.js`:
  - the collar-on-the-wave test (~line 461) rebuilds its path from the band's phase (`B.sideGrid`, `B.drawnPath`, `B.pathPhase`);
  - strand clean asserts that list `cross` drop it (`stb(...)` ~537, `B.STRAND` ~539, the presets' "is clean" ~661).

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces:
  - `pathAlong(seg, curve, period, amp)` and `cusps(seg, period, amp)`: `period` may be a `Phase` over the side's length, used in place of `s·n/len`. A number means `wholePhase(len, period)`, as today. Studs sit at every `s` in `[0, len]` where the phase is whole.
  - `ropePieces(pts, Wr, pitch = 1, ph = null)`: with `ph` (over the arc length of `pts`), cut lines go at `0`, `len` and every interior `s` (not within 1e-6 of an end) where `ph.at(s)` is whole. Pieces lie between consecutive cuts, keeping today's `T`/`h` from `pitch`. `ropeSVG(..., pitch, ph)` passes it on.
  - `plaitCrossings(len, A, P, kw)`: `P` may be a `Phase` (a number means `wholePhase`). A crossing sits where `ph.at(s) = 1/4 + k/2 − (i + j)/6`, and `half` uses the local period `1 / ph.d(s)`.
  - `plaitSVG(pts, w, colors, fx, u, idp, size, ph)`: `ph` defaults to `wholePhase(len, 2.1w)`.
  - `scrollGeom`, `scrollCurls` and `scrollSVG` gain a last `ph`, defaulting to `wholePhase(len, 2.6w(1.3 − 0.6·density))`:
    - the stem is `A sin(2π ph.at(s))`;
    - curls sit at every `s` in `[0, len)` where `ph.at(s) ≡ 1/4 (mod 1/2)`;
    - the stem leaf goes at `ph.inv(ph.at(sc) + 1/4)` plus today's jitter.
  - `pathChoices(b, p, w, u, fx) -> { ps, rs, pitch?, t? }`: the spacings chosen once per band from the nominal unit `p` (px):
    - `ps = drawnPath(b, p, w)`;
    - plait and scroll: `rs = drawnSpace(b, p, w)`;
    - strands: `{ space: rs, t } = strandFit(b, round(0.005·u·fx.keyline / w × 20) / 20)`;
    - rope: `Wr = w·size`, `step = Wr / ((1.9 sin57° + cos57°) · sin57°)`, `m = max(1, round(p / step))`, `rs = 1/m`, `pitch = (p/m) / step`.
  - `pathOne(b, side, w, colors, Q, cuts, g)`, where `g = { ...sideGrid(...), ...pathChoices(...) }`:
    ```
    off = b.shift === 'between' ? 0.5 : 0
    pp  = pathPhase(len, mid, ps·U, off); all = pathAlong(side, b.curve, pp, b.amp·w)
    cum = arc lengths along all; arcLen = cum.at(-1); arcMid = cum at the sample for s = mid (all is sampled evenly in s)
    rp  = pathPhase(arcLen, arcMid, rs·U·arcLen/len, off)
    no cuts: draw(all, rp) + studs at cusps(side, pp, amp·w)
    cuts: each run [a, z] → sample indices i0..i1 as today → draw(all.slice(i0, i1 + 1), rp.from(cum[i0]))
    ```
    `draw(pts, ph)` calls the rider with `ph`: rope with `g.pitch`, strands with `g.t`. Collars, curls and studs inside cuts work as today.
  - `pathBand(b, shape, W, H, c, w, colors, Q, cuts, units)`: `choices = pathChoices(b, units[0].p, w, Q.cx.u, Q.cx.fx)` once, then each side with `sideGrid(seg, k, shape, units)`.
  - Frieze: a path frieze draws through `pathOne` on its line, with `sideGrid(line, 3, shape, units)` and `pathChoices({ ...BAND, el: z.el, w: SCALE.frieze × 0.86, size: 0.7, shift: 'on' }, units[3].p, w, …)` at its natural spacings.
  - `cleanBand` no longer emits `period`, and `cleanStrand` no longer emits `cross`. Both were turned into `pathSpace` and `space` first (Task 2), so a v2 file from Part 1 migrates and stays clean.

- [ ] **Step 1: Write the failing tests**

```js
// paths on the grid: wave and swag follow the band's phase, still meet the corners, studs on the grid, mirrored
const seg6 = [[0, 0], [600, 0]], ph6 = B.pathPhase(600, 300, 70, 0);
for (const cv of ['wave', 'swag']) {
  const p = B.pathAlong(seg6, cv, ph6, 8), end = cv === 'swag' ? -8 : 0;
  assert.ok(Math.hypot(p[0][0], p[0][1] - end) < 1e-6 && Math.hypot(p.at(-1)[0] - 600, p.at(-1)[1] - end) < 1e-6, cv + ' meets corners on the grid');
}
const studX = ph => B.cusps(seg6, ph, 8).map(([x]) => x);
assert.ok(studX(ph6).some(x => Math.abs(x - 300) < 1e-6) && studX(ph6).filter(x => Math.abs(x - 300) <= 90).every(x => Math.abs((x - 300) / 70 - Math.round((x - 300) / 70)) < 1e-6), 'On: a stud on the middle');
const sbx = studX(B.pathPhase(600, 300, 70, 0.5));
assert.ok(sbx.some(x => Math.abs(x - 335) < 1e-6) && sbx.every((x, i) => Math.abs(x + sbx[sbx.length - 1 - i] - 600) < 1e-6), 'Between: half over, mirrored');
// rope bars: cut lines where the phase is whole; a run cut by a piece keeps the side's bars
const line6 = B.pathAlong(seg6, 'straight', ph6, 0), phr = B.pathPhase(600, 300, 70 / 4, 0), rpz = B.ropePieces(line6, 14, 1, phr);
assert.ok(rpz.filter(p => Math.abs(p.s - 300) < 200).every(p => Math.abs(phr.at(p.s) - 0.5 - Math.round(phr.at(p.s) - 0.5)) < 1e-6), 'bars on the grid');
const run = B.ropePieces(B.subPath(line6, 100, 400), 14, 1, phr.from(100));
assert.ok(run.slice(1, -1).every(p => rpz.some(q => Math.abs(q.s - (p.s + 100)) < 1e-6)), 'a run keeps the side\'s bars');
// plait: crossings a twelfth into each sixth of a repeat, on every repeat
assert.ok(B.plaitCrossings(600, 16, ph6, 11).filter(x => Math.abs(x.s - 300) <= 90).every(x => { const q = 6 * ph6.at(x.s) - 0.5; return Math.abs(q - Math.round(q)) < 1e-6; }));
// end to end: the rope swag's studs on the top side sit on the quarter-unit grid, at either Width
for (const width of [1, 1.5]) {
  const rs = B.BUILTIN.find(e => e.id === 'rope-swag').spec, U = B.borderUnits(rs, 'square', 700, 900, 300, width)[1].unit;
  const studs = [...B.borderSVG({ ...rs, corner: 'none' }, pal, 'square', 700, 900, 300, width).svg.matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\)">/g)].map(m => [+m[1], +m[2]]).filter(([x, y]) => Math.abs(x - 350) <= 150 && y < 80);
  assert.ok(studs.length > 3 && studs.every(([x]) => { const q = (x - 350) / (U / 4); return Math.abs(q - Math.round(q)) * U / 4 <= 1; }), 'studs on the grid at width ' + width);
}
// arched tops: path bands at two insets hold the same number of units on the arch, so they line up by angle
const uA = B.sideUnits('round', 700, 900, 30, 14.4), gA = B.sideGrid(B.sides('round', 700, 900, 20)[1], 1, 'round', uA), gB = B.sideGrid(B.sides('round', 700, 900, 40)[1], 1, 'round', uA);
assert.ok(Math.abs(gA.len / gA.U - gB.len / gB.U) < 1e-9);
for (const shape of ['round', 'pointed', 'segmental']) for (const el of ['rope', 'plait', 'scroll', 'strands'])
  B.borderSVG(B.cleanSpec({ ...ds, corner: 'none', bands: [pb({ el, w: B.SCALE.bands[0], curve: 'wave', amp: 0.2 }), pb({ el, w: B.SCALE.bands[5], curve: el === 'rope' ? 'swag' : 'wave', amp: 0.2 })] }), pal, shape, 700, 900, 300); // draws
// old fields migrate and go
const old = B.cleanSpec({ ...ds, bands: [pb({ el: 'rope', curve: 'wave', period: 2.6 }), pb({ el: 'strands', strand: { ...B.STRAND, cross: 3 } })] });
assert.ok(old.bands.every(b => !('period' in b)) && !('cross' in old.bands[1].strand) && old.bands[0].pathSpace === 3 && old.bands[1].space === 1.5);
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test.js`
Expected: FAIL in `pathAlong` with a `Phase` argument.

- [ ] **Step 3: Implement the interfaces above; export `pathChoices`**

- [ ] **Step 4: Look at it in Chrome before re-recording the goldens**

Use headless Chrome with a throwaway script, as the earlier parts did. Open `index.html`, load each `BUILTIN` border and generator seeds 0–5 on square and round cards, and screenshot:
- the default border;
- Gilt plait, Rope swag and Scrolling vine;
- a strands band (every `STRAND_BANDS` pattern);
- a rope swag with a "stop and curl" piece.

Expected:
- each border still looks like itself (the same elements, roughly the same spacing);
- corners meet with no kink or gap;
- no lopsided side;
- the plait, vine and strands sit with their repeats lined up against the tile bands beside them.

If a ready-made border looks worse, give it an explicit `space`/`pathSpace`/`shift` in `BUILTIN`. Then re-record `GOLD_BANDS` and `GOLD_PIECES`, noting in their comment that they were re-recorded for Rhythm Part 2 after this check.

- [ ] **Step 5: Run to verify it passes**

Run: `node test.js`
Expected: `ok`, including `borderSVG under 150 ms`.

- [ ] **Step 6: Commit**

```bash
git add border.js test.js
git commit -m "Draw Wave and Swag paths, rope, plait, vine and strands on the common unit"
```

### Task 5: Designer controls and docs

**Files:**
- Modify: `designer.js`:
  - `dBuildControls` (~line 255);
  - `strandControls` (~236), `reachFor`/`reachSlider` (~224–234), `presetStrand` (~218), `dCeil`;
  - the `input` handler (~331).
- Modify: `DESIGN.md` (Borders: Twisted strands, Rhythm), `docs/building-blocks-review.md` (Roadmap §5), `TODO.md`.
- Test: `test.js` (the strand preset helper only).

**Interfaces:**
- Consumes: `hasSpace`, `PATH_SPACES`, `spaceForCross`, `strandLadder`, `strandFit`, `strandReach(…, crosses)`.
- Produces, in the designer:
  - **Spacing** (the Part 1 slider) for `Border.hasSpace(b)`, so plait, vine and strands gain it. **Shift** for every band but plain.
  - Strands lose **Crossings**: Spacing replaces it. The vine loses **Density**.
  - **Waves** steps through the path spacings: `dSlider('Waves', P + 'pathSpace', i, -(Border.PATH_SPACES.length - 1), 0, 1, ['Few', 'Many'], true)`, with `i = PATH_SPACES.indexOf(b.pathSpace ?? Border.naturalPath(b))`. The `input` handler maps `/^bands\.\d+\.pathSpace$/` from index to `Border.PATH_SPACES[v]`.
  - Complexity and Loops:
    - `reachFor` builds the ladder from the held spacing (`dCeil = { band, space, sig }`, `space` in place of `cross`).
    - It calls `Border.strandReach(t, key, kr, L.map(e => e.cross))` with `t.cross = L[0].cross`, and takes the other field's drawn value from `Border.strandFit(b, kr).t`.
    - On input, it stores `r.v` and `space` = the ladder entry whose cross is `r.cross`, never `strand.cross`.
    - `reachSlider`'s "drawn now" also comes from `strandFit`.
  - `presetStrand(b, p)` sets the strand without `cross`, and `space: Border.spaceForCross(b.w, p.strand.cross)`.

- [ ] **Step 1: Write the failing test**

```js
// the designer's strand presets: a spacing from the pattern's crossings at the band's width, and no stored crossings
for (const p of B.STRAND_BANDS) for (const w of [B.SCALE.bands[2], B.SCALE.bands[5]]) {
  const s = B.cleanSpec({ ...ds, bands: [pb({ el: 'strands', w, strand: p.strand, space: B.spaceForCross(w, p.strand.cross) })] }).bands[0];
  assert.ok(B.SPACES.includes(s.space) && !('cross' in s.strand), p.id);
}
```

(This passes once Tasks 2–4 are in. It pins what `presetStrand` relies on, so write it, see it pass, and go on: the designer itself has no node tests.)

- [ ] **Step 2: Run it**

Run: `node test.js`
Expected: `ok`.

- [ ] **Step 3: Implement the designer changes**

- [ ] **Step 4: Check the designer in headless Chrome**

Use a throwaway script, as the earlier parts did. Open `index.html` and call `drawDesigner()`. Then:
- on the Gilt plait border, select the plait: step Spacing from Close to Wide, switch Shift, set Path to Wave and step Waves from Few to Many;
- switch a band from Dots to Strands, then apply each strand pattern;
- on a strands band, drag Complexity and Loops end to end and back;
- switch a band to Rope.

Expected:
- no console errors;
- Spacing appears on tile, Shapes, plait, vine and strands bands, but not on rope or plain;
- Shift appears on every band but plain;
- there's no Crossings or Density slider;
- Complexity and Loops move Spacing wider to make room, and land back where they started on the way back;
- every redraw stays responsive.

- [ ] **Step 5: Docs**

- **DESIGN.md, Borders, "Rhythm":** replace "Path bands join in Part 2 (…)" with: "Wave and Swag paths, and the rope, plait, vine and strands riding them, follow the same grid. A path has its own spacing (Waves, 1 to 12 units), and the pattern riding it keeps its own spacing along the path. Each eases smoothly over its last three repeats so the sides meet at the corners. Rope bars come out as whole bars per unit from Thickness. Strands' limits step Spacing wider, never off the grid."
- **DESIGN.md, "Twisted strands":** Crossings becomes Spacing, and "Crossings drops to make room" becomes "Spacing steps wider to make room".
- **Review doc, Roadmap §5:** "Part 1 and Part 2 built."
- **TODO.md:** remove the Rhythm Part 2 line from Known issues. Add to Done: "Rhythm: every pattern on a border on one common unit (tiles, Shapes, frieze, divider, paths, rope, plait, vine, strands)."

- [ ] **Step 6: Commit**

```bash
git add designer.js test.js DESIGN.md docs/building-blocks-review.md TODO.md
git commit -m "Add Spacing and Shift to path bands in the designer, step Waves on the grid; document Rhythm Part 2"
```
