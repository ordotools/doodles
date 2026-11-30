# Border designer: follow-ups

Notes from building the border designer and painted borders (plan: `docs/superpowers/plans/2026-11-30-border-designer.md`, spec: `docs/superpowers/specs/2026-11-30-border-designer-design.md`). Merged to main on 2026-11-30. Use this list when making it more robust.

## Known problems (left as they are)

- **Divider ignores path elements.** In a one-frame center card, the "Ornament" divider reuses the innermost band. When that band is rope, plait or vine, the divider shows only the band's ground. Fix: draw the divider with the same path code on a vertical line (`pathOne` in `border.js`).
- **Cancel after opening a set.** Opening a saved set while the designer is open leaves the designer's snapshot from the old set, so Cancel puts the old border onto the new set. Fix: close the designer, or retake the snapshot, when a set is opened or reset.
- **Ticks in the plait.** Faint marks appear where the top strand is redrawn at each crossing. The shade and highlight strokes are offset in page space (from the mockup's `strand`), so the redrawn piece doesn't line up with the strand under it. Fix: offset shade and highlight along the strand's own normal, or clip the redraw to the crossing.
- **Narrow, tall cards.** Ornament scales with `u = 0.5 × H`, so a 3 × 18½ in card gets a border deeper than half its width. This was true before this work. Fix: base `u` on the shorter side, or cap the inset as a fraction of the width.
- **Swags at corners.** A swag ends on a stud just outside the corner, so the swags on two neighbouring sides end slightly apart. Corner pieces usually cover this, but corner "None" shows it.
- **Saved borders aren't in the undo history.** Deleting a saved border can't be undone, and saving under an existing name overwrites it without asking.

## Problems found and fixed during the build

- Rope pieces at swag cusps stuck out as spikes (the approved mockup has them too). They now fall back to a plain bar. Test: `swag pieces stay compact`.
- Column capitals stayed flat, unpainted shapes next to painted bands. Test: `capitals have keylines`.
- Bands could add up to more than the card: 6 bands at the widest, at 150%, left −86 px for text. All bands together are now capped at 0.2u in `cleanSpec`, and the designer's width slider stops at the room left. Test: `band widths capped`.
- Picking Wave or Swag on a band with no height looked like nothing happened. Such a band now starts at height 0.2.
- Two of the plan's own tests were wrong: the swag corner check, and the wave crossing count (it also counts leaving the start point). Both were corrected to match the approved look.

## Decisions worth revisiting

These were calls made during the build. Each one is cheap to change.

- **Swag geometry:** studs on the outer side, which follows the approved mockup over the plan's "meet the corner on the centreline".
- **Plait weave and vine wave** use their own fixed lengths (2.1 × and 2.6 × band width, stretched to whole waves per side). The band's "Waves" and "Height" drive the path the element rides on, not the weave itself.
- **Over and under in the plait** follows the plan's rule, which is the mirror image of the mockup's. Both alternate correctly.
- **The plait's third strand** is paper white, because a band has only two colours plus its ground.
- **Thickness** shows only for rope and plait. Other patterns don't use size yet, so the slider would do nothing there.
- **Density** now spaces dots and beads (0.5 keeps the old look), as well as the vine's waves.
- **Grain** stays a fixed size on paper; wash and wobble scale with the card.
- **Effects on band edges:** with outlines on, band edge lines become ink-coloured and thicker, as in the mockup.
- **Rope pieces** stretch so a whole number fit each side, ending cleanly at the corners.
- **Generated rope** is always gold, and generated path bands are 0.06u wide.
- **Pieces** take the widest band's colours with gold rims. A bottom piece on a frieze is capped at the frieze's height.
- **The frieze** can also be rope, plait or vine.
- **The generator** uses three random streams (picks, band seeds, painted extras), so a seed's band picks stay stable when the painted extras change.
- **Designer layout:** it covers the desk and sidebar but not the top bar, so Undo and Redo stay in reach. Print and the view buttons are clickable while designing.
- **Starters:** generated starters use the set's richness and palette; ready-made ones bring their own palette.
- **Saving** needs a name, holds at most 100 borders, and Delete leaves the border on the set as "Your own".
- **Palette changes** in the designer don't make a border "Your own", matching the sidebar. The palette is recorded in the spec on Save.
- **Chooser row** is labelled "Style", because the section is already called "Border".
- **Duplicate ids:** the same border at the same size (the two side cards, the altar view's clones) repeats identical SVG ids. That's harmless because their contents match, but it's worth knowing before changing the id prefix.

## Not yet verified

- A real print on paper, and whether shadows, wobble and grain match the screen. The Chrome PDF was checked: true sizes, crop marks, effects visible. It's 12 MB because filters rasterize.
- Safari and Firefox, including their PDF export with filters, and whether they print an `<img>` SVG as vectors the way Chrome does.
- The designer with a real mouse and trackpad: wheel zoom, drag, double-click.
- A fresh-eyes code review. The final review was a self-review; running `/code-review` on the merged range (`89a5a40..84e6f76`) would add one.

## Ideas for making it sturdier

- **Keep the browser checks.** The designer was checked with throwaway scripts in headless Chrome (chooser, undo, save and reload, Cancel, zoom shortcuts, busy notes). A checked-in `check.html` that runs those steps and prints pass or fail would cover the UI the way `node test.js` covers the geometry. In headless Chrome, `requestAnimationFrame` may not run, so such a script should call `drawDesigner()` directly.
- **A spec v2 path.** Specs are versioned (`v: 1`). When the format changes, `cleanSpec` should migrate v1 rather than replace unknown fields with defaults.
- **Undo for the saved-border library**, or a confirm-free "Undo" toast after Delete and overwrite.
- **Smoother slider drags:** the designer now draws only the zoomed region (plus a margin) as an image, and pans without redrawing. Dropping wobble, grain and shadow while a slider moves would save about another third per step.
- **Fewer shapes:** the vine's curls are now one outline each (17,000 shapes down to 4,400). Next in line: `paint()` wraps each offset fill in its own `<g>`, and the plait samples its strands every 1.5 px (about 800 KB per band).
- **Pieces that overhang into the text**, with text flowing round them (needs `archCarve`-style floats for each piece).
- **An online gallery** of good default borders. `Border.BUILTIN` already has the `{ id, name, spec }` shape the gallery would serve.
