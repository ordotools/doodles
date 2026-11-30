# Cartagloria design scheme

Read this before changing how the app or the cards look. It records the decisions that keep every set printable and decent.

## Core promise

The user can change a lot, but can't make a set that looks bad or prints out of proportion. Each new control is a slider or a short list of good choices, never a free-form value. The app holds the limits.

The one exception is card size. Cards get framed after printing, so the user types the exact cut size, or picks a common frame size from a menu, and the app chooses the paper.

## The cards (what gets printed)

### Size and paper
- The user sets exact cut sizes in 1/8 in steps: one **height** shared by all three cards, plus a side-card width and a center-card width. The default is 8 × 10 (side) and 13 × 10 (center), both common frame sizes.
- Each card prints portrait or landscape to match its own shape, with at least 1/4 in of paper round it. If a card outgrows its paper, `paperFor` moves it to the smallest paper that fits, from the same family (US or A) when possible, and the app says so. It never moves to a smaller paper by itself. Sizes are capped at what Super B holds; widths give way first, since the height is shared.
- The outer **1/4 in of every card stays blank** (`EDGE`), because a frame's lip or a mat covers it. The whole design is laid out in that inner face. A faint cut line backs up the crop marks, since a 1/4 in margin is too narrow for full marks.
- The center card has columns in the ratio **1 : 1.15 : 1** with two gutters of 0.035H across its face, in both modes.
- Ornament scales with `u = 0.5 × H`, so all three cards match.
- Geometry is in inches at 96 px/in, which is why print scale is exact. Work in inches in `geometry()` and px everywhere after it.

### Center card modes (`border.center`)
- **One frame** (the default): a single generated border around the whole card. Between the columns it uses `border.divider`:
  - `band` (Ornament): the border's innermost band, at 0.022–0.032u wide, so it always matches the frame;
  - `rule` (Line): a double hairline;
  - `gap`: blank space.
- In one-frame mode the outer frame is always square-topped. An arched shape applies to each column's top, drawn as tinted spandrels under a double rule.
- **Three frames**: each column gets its own full border with the chosen shape, as on the antique cards.

### Shapes
- Square (the default), round, pointed (R = 0.8W) and segmental (rise 0.2W).
- Insets are concentric because they share the arc centres. Keep this when adding a shape, or the bands will pinch.

### Borders
- Seeded generator with 1–4 bands. The main band is about 0.05u wide, and narrower bands sit outside and inside it.
- Colours are **palette indices**, not hex values, so changing the palette recolours the same design. New ornament must take its colours from the palette too.
- Corner squares, or capitals at the springs, and an optional bottom frieze.

### Palettes
- Chromolith, Gothic, Marian, Red and black, and Requiem.
- Each one defines `ink`, `rubric`, `rule`, `gold` and five colours: primary, secondary, accent, dark and light.

### Type
- Text auto-fits per column, up to "Largest text size". Warn below 6.5 pt, and never let text overflow silently.
- Passage styles set alignment, size and colour. The user picks a style and never formats text directly.
- Inline markup is limited to `[rubric]` and `+` for a cross.
- Latin is hyphenated with its own syllable rules.
- Initials are inline SVG in five styles. Within an arch they are pinned and the arch slices widen around them (see `carveInitials`).

### Paper and aging
- Paper colour is **simulated only**: the ink layer uses `mix-blend-mode: multiply`, and the paper colour is never printed. White in an ornament means "paper".
- Aging (worn ink, toning, foxing) is an SVG filter, and it **does** print.

## The app (around the cards)

- **Feel:** a quiet, green-grey workshop, so the coloured cards are the only loud thing on screen.
- **Tokens:**

  | Token | Value |
  |---|---|
  | `--ui` | `#ebece8` |
  | `--accent` | `#2c5a4a` (deep green) |
  | `--warn` | `#a8432a` |
  | `--desk` | `#62655f` (behind the sheets) |

- **Fonts:** Alegreya Sans for the interface, UnifrakturMaguntia for the brand only.
- **Controls:**
  - Sidebar sections use `<details>`.
  - Sliders have plain-word ends ("Simple / Ornate").
  - Choices are tiles that preview what they make, for example shape icons and initial samples.
- **On the altar:**
  - Shows the cards cloned into SVG frames (gilt crest, gilt, walnut) on linen against red damask.
  - Frames are never printed.
  - A one-frame center card gets one frame opening.
- **Copy:** sentence case, plain verbs, and the user's own vocabulary: "rubric", "card", "frame". No feature names.

## Technical rules

- No build, no backend, classic `<script>` tags, so it runs from `file://`. Fonts come from Google Fonts.
- Everything loaded from storage or a file passes through `sanitize`, which checks enums, ranges and a colour regex. Every new state key needs an entry in `ENUMS` or `RANGES`.
- If a new state key affects layout, add it to the layout key in `render()`. Otherwise the text won't re-fit.
- `node test.js` checks the non-trivial logic. Add one assert per new piece of geometry.
