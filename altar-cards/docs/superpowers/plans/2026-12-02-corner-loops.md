# Corner Loops Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Path bands (rope, plait, scroll, strands) run as one continuous band round the ring, looping at each corner (Off / Loop / Knot), on by default.

**Architecture:** Each path band's four sides, as `pathAlong` already draws them, are joined into one polyline: a corner loop (or bend) sits between consecutive sides, and one chained rider phase runs over the whole ring. Each rider (`ropeSVG`, `plaitSVG`, `strandsSVG`, `scrollSVG`) is called once on the ring. Riders already take `(pts, ph)`, so they need no change. At each corner, the outgoing pass is redrawn on top, clipped to a disc. The ring's seam sits at the bottom-left crossing, so that redraw hides it.

**Tech Stack:** Plain browser JS in `border.js` (an IIFE exporting `API`), `designer.js`, Node self-check `node test.js` (assert, no framework).

**Spec:** `docs/superpowers/specs/2026-12-02-corner-loops-design.md`

## Global Constraints

- A band with `loop: 0` draws exactly as today: the SVG is identical once the `b<hash>` id prefix is normalised. A border with no path bands is byte-identical.
- The loop never reaches past `d = 0`, the visible edge of the design. Every centreline point of a loop stays at least `w / 2` inside the drawing rectangle `[0, W] × [0, H]`.
- No visible seam anywhere round the ring. The rider phase is whole (within 1e-6 periods) at every loop's two ends, and continuous across the seam.
- The rider's pace on a loop or bend stays within 0.75–1.35 × its nominal period.
- The existing `borderSVG under 150 ms` test (`test.js:166`) still passes, with that heavy spec's path bands looping.
- `genBorder` picks for an existing seed don't change, apart from the new `loop` field. It draws from a new stream, `rng(seed ^ 0x100b)`.
- Repeating-pattern bands, the frieze and the divider are untouched.
- Wording in the designer: a row labelled **Corners** with tiles **Off · Loop · Knot**.

## Review Focus

1. **The outermost path band on a narrow card** (`W = 300`, as in `test.js:108`): there's no room for a loop. Expect a smooth bend, not a broken or clipped loop. Test in Task 3.
2. **A "stop and curl" piece near a corner** on a looping band: the cut gap and collar still draw, and the ring's seam doesn't show. Test in Task 4.
3. **Two path bands on one border**, both looping: the inner band's loop lies over the outer band, and both corner blocks still sit on top. Test in Task 4.
4. **The low (segmental) arch:** the springing gets a fillet, so the rider doesn't kink. Test in Task 3 (the turning-angle check covers segmental).
5. **An old saved spec with a string `loop`**, such as `"2"` from a designer radio: it cleans to the number. Test in Task 1.

---

### Task 1: The `loop` field: cleaning, ready-made borders, generator

**Files:**
- Modify: `border.js` (`cleanBand` ~line 53, `genBorder` ~line 1071)
- Test: `test.js` (append)

**Interfaces:**
- Produces: `b.loop ∈ {0, 1, 2}` on every cleaned path band, absent on every other band. Exported `LOOPS = [0, 1, 2]` on `API`.

- [ ] **Step 1: Record today's drawings before touching anything.** Run this throwaway script and paste its output into the test in Step 2 as `BEFORE`:

```bash
node -e "
const A=require('./art.js'),B=require('./border.js'),pal=A.PALETTES.chromolith;
const norm=s=>s.replace(/\bb\d{6,10}-/g,'bID-'), h=s=>A.hash(norm(s));
const specs=[...B.BUILTIN.map(e=>e.spec),...[0,1,2,3,4,5,6,7].map(s=>B.cleanSpec(B.genBorder(s,0.8,pal)))];
console.log(JSON.stringify(specs.map(sp=>['square','round','segmental'].map(sh=>h(B.borderSVG(sp,pal,sh,700,900,300).svg)))));"
```

- [ ] **Step 2: Write the failing tests**

```js
// corner loops: the loop field
{
  const pal = A.PALETTES.chromolith, norm = s => s.replace(/\bb\d{6,10}-/g, 'bID-'), h = s => A.hash(norm(s));
  const clean = b => B.cleanSpec({ bands: [b] }).bands[0];
  assert.strictEqual(clean({ el: 'rope', w: 0.048 }).loop, 1, 'old path band loops');
  assert.strictEqual(clean({ el: 'plait', w: 0.048, loop: 0 }).loop, 0);
  assert.strictEqual(clean({ el: 'strands', w: 0.048, loop: '2' }).loop, 2, 'designer radio string');
  assert.strictEqual(clean({ el: 'scroll', w: 0.048, loop: 7 }).loop, 1, 'invalid cleans to 1');
  assert.ok(!('loop' in clean({ el: 'dots', w: 0.024, loop: 2 })), 'tile bands never carry it');
  assert.ok(B.BUILTIN.every(e => e.spec.bands.every(b => B.PATH_ELEMENTS.includes(b.el) ? b.loop === 1 : !('loop' in b))));
  const seen = new Set();
  for (let s = 0; s < 60; s++) for (const b of B.genBorder(s, 0.9, pal).bands) if (B.PATH_ELEMENTS.includes(b.el)) seen.add(b.loop);
  assert.deepStrictEqual([...seen].sort(), [1, 2], 'generator picks Loop and Knot');
  // loops off draw exactly as before
  const BEFORE = /* paste Step 1 output */ [];
  const specs = [...B.BUILTIN.map(e => e.spec), ...[0, 1, 2, 3, 4, 5, 6, 7].map(s => B.cleanSpec(B.genBorder(s, 0.8, pal)))];
  const off = sp => ({ ...sp, bands: sp.bands.map(b => ('loop' in b ? { ...b, loop: 0 } : b)) });
  specs.forEach((sp, i) => ['square', 'round', 'segmental'].forEach((sh, j) =>
    assert.strictEqual(h(B.borderSVG(off(sp), pal, sh, 700, 900, 300).svg), BEFORE[i][j], `loop 0 unchanged: spec ${i} ${sh}`)));
}
```

- [ ] **Step 3: Run it to make sure it fails.** Run `node test.js`. Expected: an AssertionError at `old path band loops`.

- [ ] **Step 4: Implement it.**
  - In `cleanBand`, for `PATH_ELEMENTS` only, add `loop: LOOPS.includes(Number(b.loop)) ? Number(b.loop) : 1`. Note that `Number(undefined)` is NaN, which gives 1.
  - In `genBorder`, inside the `PATH_ELEMENTS` branch of `out`, set `o.loop = rl() < 0.5 ? 1 : 2`, where `const rl = rng(seed ^ 0x100b)` is declared next to `rp`.
  - Export `LOOPS`.
  - `BUILTIN` inherits 1 through `cleanSpec`.

- [ ] **Step 5: Run the tests to make sure they pass.** Run `node test.js`. Expected: no output, exit 0. The `loop 0 unchanged` lines pass because no drawing reads `loop` yet.

- [ ] **Step 6: Commit**

```bash
git add border.js test.js
git commit -m "Give path bands a corner loop setting, on by default"
```

---

### Task 2: Loop and knot curves

**Files:**
- Modify: `border.js` (new functions after `voluteGeom`, ~line 764)
- Test: `test.js`

**Interfaces:**
- Produces:
  - `cornerLoop(C: [x,y], dIn: [dx,dy], dOut: [dx,dy], R: number, level: 1|2) -> [[x,y], ...]`, a polyline sampled every ≤ 2 px. It starts and ends exactly at `C`, leaves along unit `dIn` and arrives along unit `dOut`. It lies on the outward side, the side `dIn − dOut` points to. Its farthest point from `C` is at distance `R`.
  - `curveRadius(pts) -> number`, the smallest radius of curvature along a polyline (from triples of points).
  - Both exported.

- [ ] **Step 1: Write the failing tests**

```js
// corner loops: the curves
for (const level of [1, 2]) {
  const C = [100, 100], dIn = [0, -1], dOut = [1, 0], R = 60, p = B.cornerLoop(C, dIn, dOut, R, level), n = p.length - 1;
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), unit = (a, b) => { const l = d(a, b); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  assert.ok(d(p[0], C) < 1e-9 && d(p[n], C) < 1e-9, 'starts and ends at the corner');
  assert.ok(d(unit(p[0], p[1]), dIn) < 0.05 && d(unit(p[n - 1], p[n]), dOut) < 0.05, 'tangents carry on from the sides');
  assert.ok(Math.abs(Math.max(...p.map(q => d(q, C))) - R) < 1, 'reaches R');
  assert.ok(p.every(q => q[0] <= C[0] + 1e-6 || q[1] <= C[1] + 1e-6), 'outward of the corner'); // top-left: up or left of C
  assert.ok(p.every((q, i) => !i || d(q, p[i - 1]) <= 2.01), 'sampled every 2 px');
  // mirror-symmetric about the diagonal through C: (x, y) -> (y, x) about C, reversed
  const m = p.map(([x, y]) => [C[0] + (y - C[1]), C[1] + (x - C[0])]).reverse();
  assert.ok(p.every((q, i) => d(q, m[i]) < 1.5), `level ${level} symmetric`);
  assert.ok(B.curveRadius(p) >= (level === 1 ? 0.25 : 0.12) * R, 'no kinks');
}
```

- [ ] **Step 2: Run it to make sure it fails.** Run `node test.js`. Expected: `TypeError: B.cornerLoop is not a function`.

- [ ] **Step 3: Implement `cornerLoop` and `curveRadius`.**
  - **Level 1** is one cubic Bézier, `C, C + k·dIn, C − k·dOut, C`. Its farthest point is about `0.53k` from `C` (the midpoint is `C + 3k/8·(dIn − dOut)`), so solve for `k` from `R`. Resample it to ≤ 2 px steps.
  - **Level 2** is three lobes, all outward:
    - one along the incoming side's outward normal;
    - one on the diagonal;
    - one along the outgoing side's outward normal.
    
    Chain cubic Béziers C¹-continuously from `C` back to `C`, keeping the start and end tangents and the mirror symmetry. The diagonal lobe reaches `R`, and the side lobes about `0.55R`. Tune the shape against sketch 2 (`.superpowers/brainstorm/*/content/corner-complexity.html`).

- [ ] **Step 4: Run the tests to make sure they pass.** Run `node test.js`. Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add border.js test.js
git commit -m "Draw corner loop and knot curves"
```

---

### Task 3: The joined ring and its chained phase

**Files:**
- Modify: `border.js` (new functions after `pathOne`, ~line 813)
- Test: `test.js`

**Interfaces:**
- Consumes: `cornerLoop`, `curveRadius` (Task 2); `pathAlong`, `pathPhase`, `phaseOf`, `sides`, `sideGrid`, `pathChoices`, `walker` (existing).
- Produces:
  - `chainPhase(parts: [{ len, ph }]) -> phase`, the same shape as `phaseOf`'s result (`t, at, d, inv, from`). Each part's values are offset so that it starts where the previous part ended. `t` is the first part's `t`.
  - `ringPath(b, shape, W, H, c, w, units, choices) -> { pts, ph, len, sides: [{ s0, s1, i0 }], corners: [{ at: [x,y], s1, s2, kind: 'loop'|'knot'|'bend'|'join' }] }`:
    - `pts`: the ring centreline, starting at the bottom-left corner point heading up the left side, and ending back there after the bottom-left loop;
    - `ph`: the rider phase over `pts`' arc length;
    - `sides[k]`: side k's arc span on the ring, and the index of its first point;
    - `corners[k]`: the corner after side k, with its crossing point and the ring arc lengths `s1` (where the loop leaves the point) and `s2` (where it returns). For a bend, `s1` and `s2` are the fillet's ends.
  - Both exported.

- [ ] **Step 1: Write the failing tests**

```js
// corner loops: the ring
{
  const pal = A.PALETTES.chromolith, W = 700, H = 900, u = 300;
  const ring = (el, curve, shape, loop, bands) => {
    const sp = B.cleanSpec({ bands: bands || [{ el: 'dots', w: 0.024 }, { el, w: 0.068, curve, loop, amp: 0.2 }, { el: 'beads', w: 0.024 }] });
    const units = B.borderUnits(sp, shape, W, H, u), m0 = B.SCALE.margin * u;
    let d = m0; const i = sp.bands.findIndex(x => B.PATH_ELEMENTS.includes(x.el));
    for (let k = 0; k < i; k++) d += sp.bands[k].w * u;
    const b = sp.bands[i], w = b.w * u;
    return { b, w, r: B.ringPath(b, shape, W, H, d + w / 2, w, units, B.pathChoices(b, units[0].p, w, u, sp.fx)) };
  };
  for (const el of B.PATH_ELEMENTS) for (const curve of el === 'strands' ? ['straight', 'wave'] : ['straight', 'wave', 'swag'])
    for (const shape of ['square', 'round', 'pointed', 'segmental']) for (const loop of [1, 2]) {
      const { r, w } = ring(el, curve, shape, loop), p = r.pts, tag = `${el} ${curve} ${shape} ${loop}`;
      assert.ok(p.every((q, k) => !k || Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]) <= 2.01), `${tag}: no gaps`);
      assert.ok(Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 1e-6, `${tag}: closed`);
      if (curve !== 'swag') for (let k = 2; k < p.length; k++) { // swag has cusps by design
        const a = Math.atan2(p[k - 1][1] - p[k - 2][1], p[k - 1][0] - p[k - 2][0]), z = Math.atan2(p[k][1] - p[k - 1][1], p[k][0] - p[k - 1][0]);
        assert.ok(Math.abs(Math.atan2(Math.sin(z - a), Math.cos(z - a))) < 0.35, `${tag}: smooth at ${k}`);
      }
      const whole = v => Math.abs(v - Math.round(v)) < 1e-6;
      for (const c of r.corners) if (c.kind !== 'join') assert.ok(whole(r.ph.at(c.s1)) && whole(r.ph.at(c.s2)), `${tag}: whole phase at corner`);
      assert.ok(whole(r.ph.at(r.len) - r.ph.at(0)), `${tag}: whole round the ring`);
      for (const c of r.corners) if (c.kind !== 'join') {
        const pace = (r.ph.at(c.s2) - r.ph.at(c.s1)) / ((c.s2 - c.s1) / r.ph.t);
        assert.ok(pace > 0.75 && pace < 1.35, `${tag}: pace on the loop ${pace}`);
      }
      assert.ok(p.every(([x, y]) => x >= w / 2 - 1e-6 && y >= w / 2 - 1e-6 && x <= W - w / 2 + 1e-6 && y <= H - w / 2 + 1e-6), `${tag}: inside the mat`);
      const kinds = r.corners.map(c => c.kind);
      assert.deepStrictEqual(kinds.filter(k => k === 'join').length, shape === 'square' ? 0 : 2, `${tag}: arches join at the springing`);
    }
  // outermost band with only the margin outside: falls back, never breaks
  const tight = ring('rope', 'straight', 'square', 2, [{ el: 'rope', w: 0.068, loop: 2 }]);
  assert.ok(tight.r.corners.every(c => c.kind !== 'knot'), 'no room for a knot on the outermost band');
  assert.ok(tight.r.pts.every(([x, y]) => x >= tight.w / 2 - 1e-6 && y >= tight.w / 2 - 1e-6));
  // chainPhase
  const P = B.chainPhase([{ len: 100, ph: B.wholePhase(100, 25) }, { len: 50, ph: B.wholePhase(50, 25) }]);
  assert.ok(Math.abs(P.at(150) - P.at(0) - 6) < 1e-9 && Math.abs(P.inv(P.at(120)) - 120) < 1e-6 && Math.abs(P.from(100).at(0) - P.at(100)) < 1e-9);
}
// on generated borders, every loop stays inside the mat
for (let s = 0; s < 200; s++) for (const shape of ['square', 'round']) {
  const pal = A.PALETTES.chromolith, sp = B.cleanSpec(B.genBorder(s, 0.8, pal)), W = 700, H = 900, u = 300, units = B.borderUnits(sp, shape, W, H, u);
  let d = B.SCALE.margin * u;
  for (const b of sp.bands) {
    const w = b.w * u;
    if (B.PATH_ELEMENTS.includes(b.el)) assert.ok(B.ringPath(b, shape, W, H, d + w / 2, w, units, B.pathChoices(b, units[0].p, w, u, sp.fx)).pts.every(([x, y]) => x >= w / 2 - 1e-6 && y >= w / 2 - 1e-6 && x <= W - w / 2 + 1e-6 && y <= H - w / 2 + 1e-6), `seed ${s} ${shape}`);
    d += w;
  }
}
```

- [ ] **Step 2: Run it to make sure it fails.** Run `node test.js`. Expected: `TypeError: B.ringPath is not a function`.

- [ ] **Step 3: Implement `chainPhase` and `ringPath`.**
  - **Sides:** take side k's points as `pathOne` makes them: `pathAlong(side, b.curve, pathPhase(len, mid, ps·U, off), b.amp·w)`. Its rider phase is `pathPhase(arcLen, arcMid, rs·U·arcLen/len, off)`, as in `pathOne`. Factor the shared lines out of `pathOne` into `sidePath(b, seg, w, g) -> { all, cum, pp, rp, len, arcLen }` and use it in both places.
  - **Corners:** the corner after side k sits between side k's last point and side k+1's first point, which are the same point.
    - Square: all four corners.
    - Arched: k = 3 (bottom-right) and k = 0 after the bottom side (bottom-left). The springing corners (k = 0→1 and 1→2) are `'join'`: concatenate directly on round and pointed. On segmental, use a `'bend'` fillet of radius `w`.
  - **Tangents:** `dIn` is side k's end tangent and `dOut` side k+1's start tangent, from their polylines. On Swag, use the side's straight direction (`sides()` segment) instead, since a swag ends on a cusp.
  - **Size and room:** start at `R = 1.75·w` (level 1) or `2·w` (level 2).
    - Shrink R, by bisection or in steps, until every loop point is at least `w / 2` inside `[0, W] × [0, H]`.
    - Don't go below `Rmin`, the R at which `curveRadius(loop) = 0.5·w`.
    - If even `Rmin` doesn't fit, drop a level (2 → 1). At level 1, fall back to `'bend'`.
  - **Bend:** trim `r = w` of arc off both sides at the corner and put a circular fillet between. The fillet's phase increment is exactly the phase the trimmed pieces held, so the next side carries on unchanged.
  - **Loop phase:** `m = max(1, round(loopLen / t))` periods, linear, where `t` is the rider's nominal period, `rs·U` of the incoming side.
  - **Assembly:** concatenate in the order left, corner 0 (top-left), top, corner 1, right, corner 2, bottom, corner 3 (bottom-left). Drop each piece's duplicated first point. Build `ph` with `chainPhase`.

- [ ] **Step 4: Run the tests to make sure they pass.** Run `node test.js`. Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add border.js test.js
git commit -m "Join a path band's sides and corner loops into one ring with one phase"
```

---

### Task 4: Draw looping bands as one ring

**Files:**
- Modify: `border.js` (`pathBand` ~line 814, `pathOne`, `borderSVG` ~line 1242)
- Test: `test.js`

**Interfaces:**
- Consumes: `ringPath`, `chainPhase` (Task 3), the riders (unchanged).
- Produces: `ringSlice(ring, s0, s1) -> { pts, ph }`, a stretch of the ring that wraps through the seam when `s0 < 0`. `borderSVG` draws looping bands through it.

- [ ] **Step 1: Write the failing tests**

```js
// corner loops: drawing
{
  const pal = A.PALETTES.chromolith, mk = (loop, extra = {}) => B.cleanSpec({ corner: 'none', bands: [{ el: 'dots', w: 0.024 }, { el: 'strands', w: 0.068, loop }, { el: 'beads', w: 0.024 }], ...extra });
  const svg = sp => B.borderSVG(sp, pal, 'square', 700, 900, 300).svg;
  const on = svg(mk(1)), off = svg(mk(0));
  assert.notStrictEqual(on, off, 'looping draws differently');
  assert.strictEqual((on.match(/<clipPath/g) || []).length, 4, 'one crossing redraw per corner');
  const sw = B.cleanSpec({ bands: [{ el: 'rope', w: 0.068, curve: 'swag', loop: 1 }] }), sw0 = { ...sw, bands: [{ ...sw.bands[0], loop: 0 }] };
  const studs = s => (s.match(/<g transform="translate\([^)]*\)">/g) || []).length; // studs: a translate with no rotate
  assert.strictEqual(studs(svg(sw0)) - studs(svg(sw)), 4, 'swag drops its four corner studs');
  // the loop lies over the rules: the first crossing redraw comes after the innermost rule ring
  const inner = A.pathD(A.outlinePts('square', 700, 900, B.SCALE.margin * 300 + (0.024 + 0.068 + 0.024) * 300));
  assert.ok(on.indexOf('<clipPath') > on.lastIndexOf(inner), 'loops above the rules');
  // a stop-and-curl piece near a corner still cuts the ring and keeps its collar
  const cut = mk(1, { pieces: [{ kind: 'boss', at: 'sides', pos: 0.9, size: 1, cut: 'stop' }] });
  assert.ok(svg(cut).length > 0 && svg(cut) !== on);
  // two path bands both loop
  const two = B.cleanSpec({ bands: [{ el: 'rope', w: 0.048, loop: 1 }, { el: 'plait', w: 0.068, loop: 1 }] });
  assert.strictEqual((svg(two).match(/<clipPath/g) || []).length, 8);
}
```

- [ ] **Step 2: Run it to make sure it fails.** Run `node test.js`. Expected: AssertionError `looping draws differently`.

- [ ] **Step 3: Implement it.**
  - **`pathBand`:** when `b.loop > 0`, build the ring once and draw `rider(ring.pts, ring.ph)` once. The rider dispatch is the same as `draw` in `pathOne`, so factor that dispatch out to share it.
  - **Crossing on top:** at each corner that isn't a `'join'`, redraw `ringSlice(ring, c.s2 − 1.5·w, c.s2 + 1.5·w)` through the rider, inside `<clipPath id="${idp}-L${bandIndex}-${k}"><circle cx cy r="${0.75·w}"/></clipPath>`, centred on `c.at`. At the bottom-left corner, `c.s2 = ring.len`. Its slice wraps (tail, then head), which hides the seam.
  - **Cuts:** map each side cut `[s0, s1]` to ring arc length through `ring.sides[k]`, the same way `pathOne` maps side s to `cum`. When there are cuts, draw the runs between them on the ring, with collars and volutes exactly as `pathOne` does. Rotate the ring so its start lies inside the first cut, so no run crosses the seam. Skip the crossing redraw for a corner inside a cut.
  - **Swag studs:** draw `cusps` per side as now, minus the first and last cusp of each side (the corners).
  - **Layering in `borderSVG`:** a band with `loop > 0` writes its ground in the loop over the bands as now, but its path content and its corner blocks (from `motifRing`) go into a `late` string. `late` is appended after the rule rings, inside `<g${S}>`, keeping the bands' outer-to-inner order. Bands with `loop: 0` draw where they do now.

- [ ] **Step 4: Run the tests to make sure they pass.** Run `node test.js`. Expected: exit 0, including Task 1's `loop 0 unchanged` and the 150 ms test.

- [ ] **Step 5: Look at it.** Render each element × curve at loops 1 and 2 on a square card, and a strands band on round and segmental cards. Use headless Chrome:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --screenshot=$SCRATCH/corners.png --window-size=1400,1000 file://$SCRATCH/corners.html
```

  Here `corners.html` is a throwaway page that inlines `borderSVG(...).svg` for each case, zoomed on a corner. Check four things:
  - there's no seam at the bottom-left, including with a "stop and curl" piece near a corner;
  - the twist carries through each loop;
  - the corner piece sits over the crossing;
  - the loop lies over the outer band.
  
  Tune the curve shapes and sizes in Tasks 2 and 3 if something reads wrong, then re-run the tests.
  - **Strands:** the clipped redraw of a strands slice solves its own over and under, which can come out flipped against the full ring inside the disc. If it does, start the slice at a whole-phase point (`ph.inv(Math.floor(ph.at(s2 − 1.5·w)))`) and check again. If it still flips, run the slice from the ring's start: the seam corner first, the others with the longest slice that fits.

- [ ] **Step 6: Commit**

```bash
git add border.js test.js
git commit -m "Draw looping path bands as one ring, crossings on top"
```

---

### Task 5: Designer control and documentation

**Files:**
- Modify: `designer.js:276-278` (the band panel); `DESIGN.md` (Borders section); `docs/building-blocks-review.md` (Roadmap); `TODO.md` (Ideas)
- Test: `test.js`

**Interfaces:**
- Consumes: `b.loop` (Task 1).

- [ ] **Step 1: Write the failing test.** `designer.js` isn't loaded in Node. This test checks the panel source:

```js
{
  const src = require('fs').readFileSync(__dirname + '/designer.js', 'utf8');
  assert.ok(/'loop'.*\[\['0', 'Off'\], \['1', 'Loop'\], \['2', 'Knot'\]\]/.test(src), 'designer has Corners: Off · Loop · Knot');
}
```

- [ ] **Step 2: Run it to make sure it fails.** Run `node test.js`. Expected: AssertionError `designer has Corners`.

- [ ] **Step 3: Implement it.** In the `path ? …` branch of the band panel, after the Path tiles, add:

```js
`<div class="field"><span class="lbl">Corners</span>${dTiles(P + 'loop', String(b.loop ?? 1), [['0', 'Off'], ['1', 'Loop'], ['2', 'Knot']], 'three')}</div>`
```

  The radio writes a string, which `cleanBand` turns into a number (Task 1).

- [ ] **Step 4: Update the docs.**
  - **DESIGN.md**, Borders section, a "Corner loops" entry: path bands run unbroken round the ring; Off, Loop or Knot per band, Loop by default; the loop lies over the outer bands; corner pieces sit on top; with no room, a loop shrinks, then simplifies to a bend.
  - **`docs/building-blocks-review.md` Roadmap:**
    - mark "1. Proportions" as built;
    - add "### 6. Corner loops: designed and built", pointing to the spec and this plan.
  - **TODO.md:**
    - under Done, add "Corner loops: path bands run unbroken round the corners";
    - under Ideas, add the three deferred items: independent strands at the corner, the loop weaving round the outer bands, and clean corners for repeating-pattern bands.

- [ ] **Step 5: Run the tests and check in a browser.** Run `node test.js` and expect exit 0. Then open `index.html` and the border designer. Pick a rope band and click Off, Loop and Knot. The corners should change, and the setting should survive a reload.

- [ ] **Step 6: Commit**

```bash
git add designer.js DESIGN.md docs/building-blocks-review.md TODO.md test.js
git commit -m "Add the Corners control to path bands and document corner loops"
```
