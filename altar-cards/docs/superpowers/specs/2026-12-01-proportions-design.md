# Proportions: the √2 set and one scale for the card

Project 1 of 4 in the roadmap in `docs/building-blocks-review.md`. Agreed with the user on 2026-12-01.

## Why

At the moment every size on the card is its own hand-tuned constant (see the table in the review, §1), so parts fit only because each was tuned separately. The user wants sizes that come from one idea, so elements look as if they belong together, and wants the set itself to have an ideal proportion.

**The ideal proportion is the user's:** lay the two framed and matted side cards next to each other, and they exactly cover the framed and matted center card. Both are the same height, and the center frame is exactly twice as wide as a side frame. The only rectangle whose half has its own shape is the √2 rectangle (as with A paper: two A5 make an A4). So:

- each side frame's outside is √2 tall to 1 wide;
- the center frame's outside is √2 wide to 1 tall.

The user has frames and mats made to measure, as they believe most people do. Antique frames are the exception, which is why exact custom sizes must stay.

## Goals

1. **A √2 set is the default.** The user gives a card height, a mat width and a moulding width, and the app works out both card widths.
2. **One scale inside the card.** Band widths, margins, gutter, frieze and type sizes come from one base step and the ratio √2, instead of separate constants.
3. **A toggle back to custom sizes.** With the √2 set off, sizing works exactly as it does today: typed widths and height, plus the frame-size menu.
4. **Framer's numbers.** In √2 mode, show what to hand the framer: each card's cut size, the mat opening, and the frame's outside size.

## Non-goals

- Colour, pattern symmetry and drop caps. These are projects 2–4 in the roadmap.
- Changing the altar view's frames to use the real mat and moulding widths. It would be a good follow-up, so add it to `TODO.md`'s ideas.
- Uneven mats (wider at the bottom). The mat is the same width all round.
- A choice of ratios. The user approved √2 on its own. Other ratios can be added later if wanted.

## Anti-goals

- **Changing existing saved sets' sizes.** A set saved before this work opens in custom mode with its exact card sizes. (The user accepted that its proportions shift a little under the new scale, since the app is new and a second, legacy system isn't worth the complication.)
- **A size the app can't print.** Derived sizes still go through `fitSize` and `paperFor`, and still stay within Super B.
- **Free-form numbers.** The new inputs are bounded and snap to ⅛ in, like the current size boxes (DESIGN.md, "Core promise").

## The √2 set

### Inputs (new state keys under `paper`)

| Key | Meaning | Range | Default |
|---|---|---|---|
| `fit` | `'root2'` or `'custom'` | enum | `'root2'` for a new set; `'custom'` for any loaded set without the key |
| `mat` | visible mat width, from the mat opening to the frame's lip | 0–4 in, ⅛ in steps | 2 |
| `moulding` | visible face width of the frame | ¼–3 in, ⅛ in steps | 1 |

`height` stays as it is. In √2 mode `sideW` and `centerW` are derived, and their inputs are read-only displays. Each new key needs an `ENUMS` or `RANGES` entry (DESIGN.md, "Technical rules").

### The sums
The mat covers the card's outer ¼ in (`EDGE`), so the mat opening is the card minus 2 × `EDGE` each way. Let `b = mat + moulding`.

- Frame outside height: `Ho = H − 2·EDGE + 2b`
- Side card width: `ws = eighth(Ho/√2 − 2b + 2·EDGE)`
- Center card width: `wc = 2·ws + 2b − 2·EDGE`. This is computed from the snapped `ws`, so the "two sides cover the center" fit is exact and only the √2 is off by rounding (at most about 0.5%).
- Side frame outside: `(ws − 2·EDGE + 2b) × Ho`. Center frame outside: `(wc − 2·EDGE + 2b) × Ho`, which is exactly twice the side frame's width.

Worked examples (checked):

| H | mat | moulding | side card | center card | side frame | center frame |
|---|---|---|---|---|---|---|
| 10 | 2 | 1 | 5½ × 10 | 16½ × 10 | 11 × 15½ | 22 × 15½ |
| 10 | 1½ | ¾ | 5⅞ × 10 | 15¾ × 10 | 9⅞ × 14 | 19¾ × 14 |
| 8 | 2 | 1 | 4 × 8 | 13½ × 8 | 9½ × 13½ | 19 × 13½ |

The default (10 / 2 / 1) puts the side cards on Letter and the center card on Tabloid.

### Limits
The center card grows fastest (`wc ≈ 1.41H + 0.83b`), so it hits Super B's 18½ in limit first. At 12 / 2 / 1 it would be 19¼ in. In √2 mode, when the derived center width won't fit, lower the height to the largest ⅛ in that fits and say so in a toast, in the style of `resized()`'s paper messages. If the side card would come out under 3 in (the current minimum), do the same in the other direction. Clamp in one place, alongside `fitSize`.

### The sidebar
- A toggle at the top of the size section, labelled in plain words. My suggestion: "Proportion: Matched set (√2) / Custom sizes".
- **√2 mode** shows:
  - height, mat and moulding inputs;
  - the derived card sizes;
  - the framer's numbers (cut size, mat opening, frame outside);
  - a one-line note explaining that two side frames together cover the center frame.

  The frame-size menu is hidden.
- **Custom mode** is today's controls, unchanged.
- Switching from custom to √2 keeps the height and derives the widths. Switching back keeps the current widths as typed values, so nothing jumps.

## One scale inside the card

### The unit `u`
Today `u = 0.5 × H`. Narrow side cards then get borders far too deep: at 5½ × 10 the border could take most of the width (this is also an existing follow-up, "Narrow, tall cards"). Change to:

`u = 0.5 × min(H, 1.25 × sideW)`

All three cards still share one `u`. Today's default 8 × 10 gives `min(10, 10)`, so its look is unchanged. A √2 default set gets `u = 3.44 in` instead of 5. Apply this in both modes, since it fixes the narrow-card problem everywhere. The constant 1.25 is the builder's to tune if the √2 default looks thin; the test is that a 5½ × 10 side card keeps a comfortable text column with the default border.

### The scale
Steps are `s_k = s0 × √2^k`, in units of `u`, with `s0 = 0.012` (today's narrowest band):

| k | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| s_k (×u) | 0.012 | 0.017 | 0.024 | 0.034 | 0.048 | 0.068 | 0.096 |

Map each constant from the review's table to its nearest step:

| What | Today | Step |
|---|---|---|
| Band widths | any 0.012–0.09 | s0–s6, with s6 capped at 0.09 by `cleanBand` |
| Outer margin `m0` | 0.03 | s3 (0.034) |
| Text inset | 0.04 | s3 (0.034) or s4 (0.048), the builder's call by eye |
| Column gutter | 0.07u | s5 (0.068) |
| Frieze height | 0.075 | s5 (0.068) |
| Divider width | 0.022–0.032 | s2–s3 |
| Generator band widths | 0.016 / 0.02 / 0.032 / 0.05 / 0.06 | s1 / s2 / s3 / s4 / s5 |

- Put the scale and these assignments in **one named table** in `border.js` (exported, since `app.js` needs the gutter and text inset). No other file should hold its own copy of these numbers.
- The 0.2u cap on total band width (`MAX_TOTAL`) and the busyness threshold of 0.16 stay as they are; they're limits, not proportions.
- **Band widths snap to steps.**
  - The designer's Width slider moves through s0–s6 (Narrow → Wide) instead of continuous values.
  - `cleanBand` snaps any loaded width to the nearest step.
  - The generator picks steps directly.
  - The 0.2u cap still applies after snapping. If capping pushes a band off a step, step it down rather than scaling everything.
- **Type sizes** in `style.css` move to the same ratio around the body size (1em):

  | Style | Today | New |
  |---|---|---|
  | `.b-title` | 2.3em | 2em (√2²) |
  | `.b-subtitle`, `.b-emphasis` | 1.35em, 1.42em | 1.41em (√2) |
  | `.b-rubric`, `.b-note` | 0.76em, 0.78em | 0.71em (1/√2) |

  If 0.71em fails the 6.5 pt legibility warning more often than before, the builder may use 0.75em and note it.
- The center card's columns stay 1 : 1.15 : 1. Rename the constant to say what it is (≈ 2/√3) and don't change the ratio. This is my call, not a user decision.
- **The scale is always on.** The √2 toggle governs only card sizes, so custom mode lets the side and center cards have independent measurements. The scale inside the card stays on in both modes (the user's decision).

## Compatibility
- Old sets load with `fit: 'custom'` and their exact sizes.
- Band widths in saved sets and saved borders snap to the nearest step when cleaned, and the new type sizes apply. These small, visible changes to old sets are accepted by the user. Don't keep the old proportions anywhere.
- `u` changes only where `1.25 × sideW < H`: sets with narrow side cards get narrower borders.
- `cleanSpec` stays idempotent: cleaning a snapped spec gives the same spec.

## Tests (`node test.js`)
One assert per new piece of geometry:
- the worked examples above (sizes to ⅛ in, and center frame width = 2 × side frame width exactly);
- the height is lowered when the center card would exceed Super B;
- every scale step is √2 times the one before it;
- `cleanBand` snaps a width to the nearest step, and cleaning twice gives the same result;
- the generator's band widths are all on the scale;
- `u` is unchanged for 8 × 10 and smaller for 5½ × 10;
- a set without `fit` sanitizes to `'custom'`.

## Docs to update when done
- DESIGN.md: "Size and paper" (the √2 set and the framer's numbers), the `u` rule, band widths as steps, and the scale table's location.
- TODO.md: the altar-view follow-up from the non-goals.
- `docs/border-designer-followups.md`: mark "Narrow, tall cards" as fixed.

## Left to the builder
- Exact sidebar wording and layout, within DESIGN.md's copy rules.
- The text inset step (s3 or s4) and the `u` constant (1.25), both chosen by eye on the default √2 set.
- Where the clamp and derivation live, as long as there's one place.
