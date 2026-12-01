# Proportions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make a √2 matched set the default card sizing, with a toggle back to custom sizes, and derive every size inside the card from one √2 scale.

**Architecture:** The pure geometry goes in `art.js` (`root2Set`, `framed`, `unit`), next to `paperFor` and `eighth`, so `node test.js` can check it. The scale goes in one exported table, `Border.SCALE`, in `border.js`, and every constant it replaces reads from it. `app.js` keeps `fitSize` as the one place sizes are tidied; in √2 mode it calls `Art.root2Set` first.

**Tech Stack:** Plain JS with classic `<script>` tags, no build. Tests are `node test.js` (plain `assert`).

**Spec:** `docs/superpowers/specs/2026-12-01-proportions-design.md`

## Global Constraints

- New state keys: `paper.fit` (`'root2'` | `'custom'`), `paper.mat` (0–4 in), `paper.moulding` (¼–3 in), all snapped to ⅛ in. Each gets an `ENUMS` or `RANGES` entry.
- `fit` is `'root2'` for a new set and `'custom'` for any loaded set without the key.
- Derived sizes still go through `fitSize` and `paperFor` and stay within Super B (`Art.MAX_LONG` 18½, `Art.MAX_SHORT` 12½). Side card width is never under 3 in.
- Scale: `s_k = 0.012 × √2^k`, k = 0…6, in units of `u`. Band widths are capped at 0.09, so the top band step is 0.09, not 0.096.
- `MAX_TOTAL` (0.2) and the busyness threshold (0.16) stay as they are.
- No file other than `border.js` holds its own copy of a scale number.
- `cleanSpec` stays idempotent.
- Copy: sentence case, plain verbs, the user's words ("card", "frame", "mat"). No feature names.

## Review Focus

1. **Mat + moulding over 6½ in.** No height then gives a side card ≥ 3 in and a center card ≤ 18½ in. Expected: the mat gives way in ⅛ in steps until a set fits, and a toast says so. Test in Task 1.
2. **A √2 height typed above 12½ in** (center card's short side). Expected: the height is lowered to the largest that fits, with a toast. Test in Task 1.
3. **Old sets with off-scale or over-wide bands.** Expected: they snap to steps, stay under 0.2u, and a second clean changes nothing. Test in Task 2.
4. **Dragging a band's Width past the room the others leave.** Expected: the slider stops on the largest step that fits, never below s0. Browser check in Task 3.
5. **Switching √2 → custom → √2.** Expected: custom keeps the derived widths as typed values, and going back re-derives from the height with no drift. Browser check in Task 4.

---

### Task 1: √2 set geometry and the card unit

**Files:**
- Modify: `art.js:198-221` (paper and card sizes section, `API` export)
- Modify: `app.js:10` (`EDGE` now comes from `Art`)
- Test: `test.js`

**Interfaces:**
- Produces:
  - `Art.EDGE = 0.25` (moved from `app.js`; `app.js` line 10 becomes `const EDGE = Art.EDGE;`, so `designer.js` keeps working).
  - `Art.root2Set(height, mat, moulding) → { height, sideW, centerW, mat, moulding, why }`. All values are in inches, snapped to ⅛. `why` is `null`, `'lowered'` (height reduced so the center card fits), `'raised'` (height increased so the side card is ≥ 3 in) or `'mat'` (mat reduced because no height worked).
  - `Art.framed(w, h, border) → { opening: [w, h], outside: [w, h] }`, where `border = mat + moulding`, `opening = card − 2·EDGE` each way and `outside = opening + 2·border`.
  - `Art.unit(height, sideW) → 0.5 * Math.min(height, U_SIDE * sideW)`, with `const U_SIDE = 1.25` named and commented as the tuning knob.

- [ ] **Step 1: Write the failing tests** (append before `console.log('ok')`)

```js
// √2 set: two side frames exactly cover the center frame, and each frame is a √2 rectangle to within rounding
const r2 = (H, mat, mo) => A.root2Set(H, mat, mo);
for (const [H, mat, mo, ws, wc, sf, cf, fh] of [[10, 2, 1, 5.5, 16.5, 11, 22, 15.5], [10, 1.5, 0.75, 5.875, 15.75, 9.875, 19.75, 14], [8, 2, 1, 4, 13.5, 9.5, 19, 13.5]]) {
  const s = r2(H, mat, mo), b = mat + mo, fs = A.framed(s.sideW, H, b).outside, fc = A.framed(s.centerW, H, b).outside;
  assert.deepStrictEqual([s.height, s.sideW, s.centerW, s.why], [H, ws, wc, null]);
  assert.deepStrictEqual([fs, fc], [[sf, fh], [cf, fh]]);
  assert.strictEqual(fc[0], 2 * fs[0]);
  assert.ok(Math.abs(fs[1] / fs[0] / Math.SQRT2 - 1) < 0.006);
}
assert.deepStrictEqual(A.framed(5.5, 10, 3).opening, [5, 9.5]);
assert.strictEqual(A.paperFor('tabloid', 16.5, 10), 'tabloid');                    // the default center card fits Tabloid
const tall = r2(12, 2, 1);                                                          // center would be 19¼ in
assert.deepStrictEqual([tall.height, tall.sideW, tall.centerW, tall.why], [11.5, 6.5, 18.5, 'lowered']);
assert.strictEqual(r2(15, 0, 0.25).why, 'lowered');                                 // never above Super B's short side
assert.ok(r2(15, 0, 0.25).height <= A.MAX_SHORT);
const low = r2(3, 2, 1);
assert.ok(low.sideW >= 3 && low.why === 'raised');
const fat = r2(10, 4, 3);                                                           // no height fits a 7 in border
assert.ok(fat.why === 'mat' && fat.mat < 4 && fat.sideW >= 3 && fat.centerW <= A.MAX_LONG);
assert.deepStrictEqual(r2(10.03, 2.06, 0.9), r2(10, 2, 0.875));                     // inputs snap to ⅛ in
// the card unit: unchanged for 8 × 10, narrower for a narrow side card
assert.strictEqual(A.unit(10, 8), 5);
assert.strictEqual(A.unit(10, 5.5), 3.4375);
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test.js`
Expected: FAIL with `TypeError: A.root2Set is not a function`

- [ ] **Step 3: Implement in `art.js`**

`root2Set` snaps and clamps its inputs (mat 0–4, moulding ¼–3, height 3–`MAX_SHORT`, where going past `MAX_SHORT` sets `why = 'lowered'`), then derives with the spec's sums:

```
b  = mat + moulding,  Ho = H − 2·EDGE + 2b
ws = eighth(Ho/√2 − 2b + 2·EDGE),  wc = 2·ws + 2b − 2·EDGE
```

Both widths grow with `H`, so step `H` in ⅛ in: down while `wc > MAX_LONG` (`'lowered'`), then up while `ws < 3` (`'raised'`). If no height in 3–`MAX_SHORT` meets both, lower `mat` by ⅛ (`'mat'`) and try again. Stop at mat 0; moulding ≤ 3 always has a solution. Add `EDGE`, `root2Set`, `framed` and `unit` to `API`. In `app.js`, replace line 10 with `const EDGE = Art.EDGE;`.

- [ ] **Step 4: Run to verify it passes**

Run: `node test.js`
Expected: `ok`

- [ ] **Step 5: Commit**

```bash
git add art.js app.js test.js
git commit -m "Work out a √2 set's card sizes and the card unit"
```

---

### Task 2: One scale in `border.js`

**Files:**
- Modify: `border.js:15-55` (`BAND`, default spec, `cleanBand`, `capWidths`), `:295-298` (`bandsInset`, `piecePlaces`), `:354-401` (`genBorder`, `BUILTIN`), `:476-505` (`borderSVG` `m0`, frieze), `:530-536` (`dividerSVG`), and the `API` export
- Test: `test.js`

**Interfaces:**
- Produces: `Border.SCALE`, frozen, defined near the top of the module:

```js
// One scale for everything inside the card, in units of u: each step is √2 times the last.
const STEPS = [0, 1, 2, 3, 4, 5, 6].map(k => 0.012 * Math.SQRT2 ** k);
const SCALE = Object.freeze({
  steps: STEPS,                                   // s0…s6
  bands: STEPS.map(s => Math.min(s, 0.09)),       // band widths: s0…s6, s6 capped at 0.09
  margin: STEPS[3], inset: STEPS[3], gutter: STEPS[5], frieze: STEPS[5],
  rule: STEPS[2], gap: STEPS[3], divider: [STEPS[2], STEPS[3]],
});
```

- `app.js` and `designer.js` read `Border.SCALE.inset`, `.gutter`, `.margin`, `.frieze` and `.bands` (Task 3).

- [ ] **Step 1: Write the failing tests**

```js
// one scale: each step √2 times the last; bands sit on steps, wherever they come from
const S = B.SCALE;
S.steps.slice(1).forEach((s, i) => assert.ok(Math.abs(s / S.steps[i] - Math.SQRT2) < 1e-12));
const one = w => B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], w }] }).bands[0].w;
assert.strictEqual(one(0.03), S.bands[3]);
assert.strictEqual(one(0.013), S.bands[0]);
assert.strictEqual(one(0.2), S.bands[6]);
const snapped = B.cleanSpec({ ...ds, bands: [0.015, 0.03, 0.07].map(w => ({ ...ds.bands[0], w })) });
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(snapped))), snapped);
for (let seed = 0; seed < 60; seed++) assert.ok(B.genBorder(seed, seed / 59).bands.every(b => S.bands.includes(b.w)), 'generator on the scale');
assert.ok(B.BUILTIN.every(e => e.spec.bands.every(b => S.bands.includes(b.w))));
assert.ok(wide.bands.every(b => S.bands.includes(b.w)), 'capping steps bands down');
```

Put this after the existing `wide` test (around `test.js:149`), since it reuses `wide`.

- [ ] **Step 2: Run to verify it fails**

Run: `node test.js`
Expected: FAIL with `TypeError: Cannot read properties of undefined (reading 'steps')`

- [ ] **Step 3: Implement**

- `cleanBand`: after clamping `w` to 0.012–0.09, snap it to the nearest value in `SCALE.bands`.
- `capWidths`: while the sum is over `MAX_TOTAL`, step the widest band down one step (the first one on a tie; never below `SCALE.bands[0]`). Six bands at s0 add up to 0.072, so the loop always ends. Update the comment above it.
- Move the widths onto steps through `SCALE.bands[k]`, not literals:
  - `BAND.w` 0.03 → s3;
  - the default spec's 0.022 / 0.05 / 0.022 → s2 / s4 / s2;
  - `genBorder`'s 0.05 / 0.032 / 0.02 / 0.016 / 0.06 → s4 / s3 / s2 / s1 / s5;
  - `BUILTIN`'s 0.022 / 0.02 / 0.06 → s2 / s2 / s5.
- Replace the literal constants:
  - `0.03 * u` (in `bandsInset`, `piecePlaces` and `borderSVG`'s `m0`) → `SCALE.margin * u`;
  - `0.075 * u` (frieze, in `piecePlaces` and `borderSVG`) → `SCALE.frieze * u`;
  - `dividerSVG`: gap → `SCALE.gap`, rule → `SCALE.rule`, band → `b.w` clamped to `SCALE.divider`.
- Export `SCALE` in `API`.

- [ ] **Step 4: Run to verify it passes**

Run: `node test.js`
Expected: `ok`. The existing asserts (`0.012 ≤ w ≤ 0.09`, the sum ≤ 0.2, idempotence, generator output already clean) must still pass unchanged.

- [ ] **Step 5: Commit**

```bash
git add border.js test.js
git commit -m "Put border sizes on one √2 scale"
```

---

### Task 3: The card uses the scale and the new unit

**Files:**
- Modify: `app.js:157-167` (`geometry`), `:268` and `:279`, `:283` (`faceSVG`)
- Modify: `designer.js:9-11` (`dMeasure`), `:211` (Width slider), `:259-263` (width room check)
- Modify: `art.js:214-219` (`columns`)
- Modify: `style.css:188-192`
- Modify: `DESIGN.md` ("Size and paper": the gutter and `u` lines; "Borders": band widths)

**Interfaces:**
- Consumes: `Art.unit` (Task 1), `Border.SCALE` (Task 2).
- Produces: each sheet from `geometry()` carries `u` (inches), the same on all three sheets. `faceSVG` and `dMeasure` use `s.u * PX` instead of computing `0.5 * s.cardH * PX`.

- [ ] **Step 1: `geometry`**

`u = Art.unit(H, P.sideW)`, gutter `Border.SCALE.gutter * u` (replacing `0.035 * H`), and add `u` to every sheet object.

- [ ] **Step 2: `faceSVG` and `dMeasure`**

`u = s.u * PX`. The text inset `0.04 * u` (both places in `faceSVG`) → `Border.SCALE.inset * u`. In `dMeasure`, `0.03` → `Border.SCALE.margin` and `0.075` → `Border.SCALE.frieze`.

- [ ] **Step 3: The designer's Width slider moves through steps**

`dSlider('Width', P + 'w', Border.SCALE.bands.indexOf(b.w), 0, 6, 1, ['Narrow', 'Wide'])`. In the input handler for `bands.N.w`, read the slider value as a step index `i`. While `i > 0` and `SCALE.bands[i]` is more than `0.2 − others`, lower `i`. Set `el.value = i` and store `SCALE.bands[i]`.

- [ ] **Step 4: Name the column ratio in `art.js`**

`const MID_COL = 1.15; // middle column's width over a side column's, ≈ 2/√3`. Use it in the `[1, MID_COL, 1]` array and the divisor `2 + MID_COL`. Don't change the ratio.

- [ ] **Step 5: Type sizes in `style.css`**

- `.b-title` → `2em`
- `.b-subtitle`, `.b-emphasis` → `1.41em`
- `.b-rubric`, `.b-note` → `.71em`

- [ ] **Step 6: Check that no copies are left, and run the tests**

Run: `grep -nE "0\.5 \* (s\.)?cardH|0\.5 \* H\b|0\.035 \* H|0\.04 \* u|0\.075 \* u|0\.03 \* u" app.js designer.js border.js; node test.js`
Expected: no grep matches, then `ok`.

- [ ] **Step 7: Look at it in the browser**

Open `index.html` from `file://`. Set the sizes to 5½ × 10 (side) and 16½ × 10 (center) by typing them (√2 mode arrives in Task 4). Check:
- the side card keeps a comfortable text column with the default border;
- the border doesn't look thin. If it does, raise `U_SIDE` in `art.js`;
- choose the text inset step by eye: `SCALE.inset` is s3; switch it to `STEPS[4]` if the text crowds the border;
- rubric and note lines don't trigger the 6.5 pt warning more than before. If they do, use `.75em` and note that in DESIGN.md;
- in the designer, drag a band's Width to the top with other bands wide (Review Focus 4). It should stop on a step.

Check the default 8 × 10 set too: it should look as it did before, apart from the band snapping and type sizes.

- [ ] **Step 8: Update DESIGN.md**

- Gutter: "two gutters of s5 (0.068u)".
- `u`: "`u = 0.5 × min(H, 1.25 × side width)`, shared by all three cards".
- Band widths: "steps s0–s6 of the √2 scale in `Border.SCALE`, the one place the scale's numbers live".

- [ ] **Step 9: Commit**

```bash
git add app.js designer.js art.js style.css DESIGN.md
git commit -m "Size the card from one scale and base the unit on the side card too"
```

---

### Task 4: The √2 set in state and the sidebar

**Files:**
- Modify: `app.js:36-56` (`DEFAULTS`, `ENUMS`, `RANGES`), `:67-69` (`sanitize`), `:87-100` (`fitSize`), `:723-730` (`syncControls`), `:754-759` (`resized`, `SIZE_KEYS`)
- Modify: `index.html:30-48` (size section)
- Modify: `DESIGN.md` ("Core promise" exception, "Size and paper"), `TODO.md` (Ideas), `docs/border-designer-followups.md:10`

**Interfaces:**
- Consumes: `Art.root2Set`, `Art.framed` (Task 1), and the existing `inch(v)` formatter.
- Produces: `fitSize(P) → { moved: string[], why: null | 'lowered' | 'raised' | 'mat' }`. Its only callers are `sanitize`, which ignores the result, and `resized`.

- [ ] **Step 1: State**

- `DEFAULTS().paper` gains `fit: 'root2', mat: 2, moulding: 1`. Change `sideW: 5.5, centerW: 16.5`, so "Start over" (which skips `sanitize`) is already consistent.
- Add `'paper.fit': ['root2', 'custom']` to `ENUMS`.
- Add `'paper.mat': [0, 4]` and `'paper.moulding': [0.25, 3]` to `RANGES`.
- In `sanitize`, right after `const d = DEFAULTS()`: `if (raw && typeof raw === 'object') d.paper.fit = 'custom'; // sets saved before the √2 set keep their exact sizes`. The `ENUMS` loop then restores a saved `fit`.

- [ ] **Step 2: `fitSize`**

When `P.fit === 'root2'`, first apply `Art.root2Set(P.height, P.mat, P.moulding)` to `P` (height, both widths, mat and moulding), then run the existing loop unchanged. Return `{ moved, why }`.

- [ ] **Step 3: `resized` and `SIZE_KEYS`**

- Add `'paper.fit'`, `'paper.mat'` and `'paper.moulding'` to `SIZE_KEYS`.
- In `resized`, put a sentence for `why` before the existing paper messages:
  - `lowered`: "The cards are now {inch(height)} in tall, so the center card fits on the largest paper."
  - `raised`: "The cards are now {inch(height)} in tall, so the side cards are at least 3 in wide."
  - `mat`: "The mat is now {inch(mat)} in, so the set fits on the largest paper."
- Custom → √2 keeps the height and derives the widths. √2 → custom keeps the widths. Both happen with no extra code, because the values stay in `state.paper`.

- [ ] **Step 4: Sidebar**

In `index.html`, at the top of the size section, add a radio pair `name="paper.fit"`: "Matched set (√2)" (`root2`) and "Custom sizes" (`custom`). The existing radio sync and `onControl` handle radios by `name`.

Below it, add `<div id="root2Fields">` with:
- number inputs `data-k="paper.mat"` (min 0, max 4) and `data-k="paper.moulding"` (min 0.25, max 3), both `step="0.125"`, labelled "Mat" and "Frame moulding";
- a note: "Two side frames side by side are exactly as wide as the center frame.";
- `<p id="framer">`.

In `syncControls`, when `fit === 'root2'`:
- show `#root2Fields`;
- hide both `select[data-preset]`;
- set `readOnly` on both width inputs.

Fill `#framer` from `Art.framed` with `inch()`, one line per card. For example:

> Side cards: cut 5½ × 10 in, mat opening 5 × 9½ in, frame 11 × 15½ in.
> Center card: cut 16½ × 10 in, mat opening 16 × 9½ in, frame 22 × 15½ in.

Custom mode looks exactly as it does today.

- [ ] **Step 5: Run the tests and check in the browser**

Run: `node test.js`
Expected: `ok`

Clear `localStorage` (or press "Start over") and check:
1. The default is √2, 5½ × 10 and 16½ × 10, on Letter and Tabloid, and the framer lines match the example above.
2. In the console, `sanitize({ paper: { height: 10, sideW: 8, centerW: 13 } }).paper.fit` returns `'custom'`, with widths 8 and 13. (`sanitize` needs the DOM, so this check stays in the browser.)
3. Height 12 lowers to 11½ with a toast. Mat 4 with moulding 3 lowers the mat with a toast.
4. √2 → custom keeps 5½ and 16½ editable, with the frame menu back. Typing 6 for the side card, then going back to √2, gives 5½ again (Review Focus 5).
5. A set saved before this change opens in custom mode with its sizes unchanged.

- [ ] **Step 6: Docs**

- DESIGN.md "Core promise": the exception now covers the √2 set (height, mat and moulding) as well as custom sizes.
- DESIGN.md "Size and paper": add the √2 set (two side frames cover the center frame; widths are derived; the height or mat gives way to fit Super B, with a toast), the framer's numbers, and the new default sizes.
- TODO.md "Ideas": "- [ ] On the altar, draw the frames with the set's real mat and moulding widths."
- `docs/border-designer-followups.md`: mark "Narrow, tall cards" as fixed (`u` now uses `min(H, 1.25 × side width)`).

- [ ] **Step 7: Commit**

```bash
git add app.js index.html DESIGN.md TODO.md docs/border-designer-followups.md
git commit -m "Make a √2 matched set the default, with the framer's numbers"
```
