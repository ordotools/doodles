// Self-check for the non-trivial logic: node test.js
const assert = require('assert');
const L = require('./text.js');
const A = require('./art.js');
const B = require('./border.js');
assert.strictEqual(typeof A.walker, 'function');
assert.ok(!('borderSVG' in A), 'border code lives in border.js');

const hy = w => L.hyphenate(w, '-');
assert.strictEqual(hy('principio'), 'prin-ci-pio');
assert.strictEqual(hy('sæculorum'), 'sæ-cu-lo-rum');
assert.strictEqual(hy('omnipotentem'), 'om-ni-po-ten-tem');
assert.strictEqual(hy('sanguinis'), 'san-gui-nis');
assert.strictEqual(hy('Patris'), 'Pa-tris');
assert.strictEqual(hy('magnam'), 'ma-gnam');
assert.strictEqual(hy('Deus'), 'Deus'); // short words untouched
assert.strictEqual(L.inline('bene+dic [hic] <b>', { cross: '†' }),
  'bene<span class="rub x">†</span>dic <span class="rub">(hic)</span> &lt;b&gt;');
assert.deepStrictEqual(L.splitInitial('Deus, qui'), { cap: 'D', word: 'eus', rest: ', qui' });

// arch geometry: insets stay concentric and springs sit on the sides
for (const shape of ['round', 'pointed', 'segmental', 'square']) {
  const W = 600, d = 30;
  const apex = A.topY(shape, W, d, W / 2);
  // a pointed arch's inset apex drops further than d (concentric arcs meet lower); the others sit at d
  assert.ok(shape === 'pointed' ? apex > d : Math.abs(apex - d) < 1e-6, `${shape} apex at inset`);
  assert.ok(A.topY(shape, W, d, d) >= apex, `${shape} spring below apex`);
}
// carve floats leave the column fully open below the spring
const c = A.archCarve('round', 600, 40, 520, 0);
assert.strictEqual(c[0].w, 260);                                        // closed above the first line
assert.ok(c.slice(1).every((s, i, a) => i === 0 || s.w <= a[i - 1].w));  // opens steadily toward the spring
assert.ok(Math.abs(c.reduce((y, s) => y + s.h, 0) - (A.topY('round', 600, 40, 40) - 40)) < 1e-6);
assert.strictEqual(A.archCarve('square', 600, 40, 520, 0), null);

// border generator is deterministic per seed and always has a main band
const b1 = B.genBorder(42, 0.9, A.PALETTES.chromolith), b2 = B.genBorder(42, 0.9, A.PALETTES.chromolith);
assert.deepStrictEqual(b1, b2);
assert.ok(B.genBorder(1, 0, A.PALETTES.chromolith).bands.length === 1);

// single-frame center card: every divider has a width and draws inside its strip
for (const k of ['band', 'rule', 'gap']) {
  const dv = B.dividerSVG(b1, A.PALETTES.chromolith, k, 300, 1);
  assert.ok(dv.w > 0 && typeof dv.draw(10, 10, 400) === 'string', k);
}
assert.strictEqual(A.columnArch('square', 200, 500, 300, A.PALETTES.chromolith), '');
assert.ok(A.columnArch('round', 200, 500, 300, A.PALETTES.chromolith).includes('<path'));
// paper: keep the chosen paper while the card fits, else step up to the smallest that does, same family first
assert.strictEqual(A.paperFor('letter', 8, 10), 'letter');      // default side card
assert.strictEqual(A.paperFor('tabloid', 13, 10), 'tabloid');   // default center card, landscape
assert.strictEqual(A.paperFor('letter', 13, 10), 'tabloid');    // too big: up, never sideways to Legal
assert.strictEqual(A.paperFor('letter', 8.5, 11), 'tabloid');   // full-sheet size leaves no margin on Letter or Legal
assert.strictEqual(A.paperFor('a4', 11, 15), 'a3');             // A sizes stay A sizes
assert.strictEqual(A.paperFor('a4', 12, 17), 'superb');         // past A3, fall back to US
assert.strictEqual(A.paperFor('superb', 8, 10), 'superb');      // never steps down on its own
assert.ok(A.paperFor('letter', A.MAX_SHORT, A.MAX_LONG) === 'superb');
// center columns fill the width exactly, middle one 1.15× the others
const cols = A.columns(12.5, 0.35), last = cols[2];
assert.ok(Math.abs(last.x + last.w - 12.5) < 1e-9);
assert.ok(Math.abs(cols[1].w / cols[0].w - 1.15) < 1e-9 && cols[0].w === cols[2].w);
assert.strictEqual(A.eighth(8.06), 8);
assert.strictEqual(A.eighth(8.07), 8.125);
// border spec: sanitized, versioned, the generator's output is already clean
const ds = B.defaultSpec();
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(ds))), ds);           // clean is idempotent
const bad = B.cleanSpec({ v: 1, bands: Array(500).fill({ el: 'lava', w: NaN, bg: '#ff0000', fg: 'x' }), fx: { grain: 9 }, pieces: 'no' });
assert.ok(bad.bands.length >= 1 && bad.bands.length <= 6);
assert.ok(bad.bands.every(b => B.ELEMENTS.includes(b.el) && b.w >= 0.012 && b.w <= 0.09 && Number.isInteger(b.bg)));
assert.strictEqual(bad.fx.grain, 1);
assert.deepStrictEqual(bad.pieces, []);
assert.deepStrictEqual(B.cleanSpec(null), ds);
assert.deepStrictEqual(B.genBorder(42, 0.9, A.PALETTES.chromolith), B.genBorder(42, 0.9, A.PALETTES.chromolith));
// the generator spaces its tile bands on the unit and staggers them
for (const seed of [1, 7, 42, 99]) {
  const g = B.genBorder(seed, 0.9, A.PALETTES.chromolith), grid = g.bands.filter(B.onGrid);
  assert.strictEqual(g.v, 2);
  assert.ok(grid.every(b => B.SPACES.includes(b.space)));
  const patterned = g.bands.filter(b => b.el !== 'plain');
  assert.ok(patterned.every((b, i) => b.shift === (i % 2 ? 'between' : 'on')));
  assert.ok(g.bands.filter(b => B.PATH_ELEMENTS.includes(b.el)).every(b => B.PATH_SPACES.includes(b.pathSpace)));
  assert.deepStrictEqual(B.cleanSpec(g).bands.map(b => b.space), g.bands.map(b => b.space), 'cleaning keeps the generator\'s spacing');
}
assert.deepStrictEqual(B.cleanSpec(B.genBorder(7, 0.6, A.PALETTES.chromolith)), B.genBorder(7, 0.6, A.PALETTES.chromolith));    // generator output is already clean
assert.strictEqual(B.col(A.PALETTES.gothic, 5), A.PALETTES.gothic.gold);
// paths along a side: whole waves per side, ending at the corners
const seg = [[0, 0], [600, 0]];
for (const cv of ['straight', 'wave', 'swag']) {
  const p = B.pathAlong(seg, cv, 130, 8);
  const end = cv === 'swag' ? -8 : 0; // a swag ends on a stud, on the outer side of the corner
  assert.ok(Math.hypot(p[0][0], p[0][1] - end) < 1e-6 && Math.hypot(p.at(-1)[0] - 600, p.at(-1)[1] - end) < 1e-6, cv + ' meets corners');
  assert.ok(p.every(([, y]) => Math.abs(y) <= 8 + 1e-6), cv + ' stays within amp');
}
const w = B.pathAlong(seg, 'wave', 130, 8), crossings = w.slice(1).filter((q, i) => Math.sign(q[1]) !== Math.sign(w[i][1]) && q[1] !== 0).length;
assert.ok(crossings >= 8 && crossings <= 10);                              // 600/130 → 5 whole waves: 9 sign changes, plus leaving the start
assert.strictEqual(B.pathAlong([[0, 0], [40, 0]], 'wave', 130, 8).length > 2, true); // short side still gets a whole wave
assert.strictEqual(B.sides('pointed', 300, 500, 20).length, 4);
// painted effects: filters only when used, keylines in ink, gilt grounds, ids unique per instance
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
// rope: trapezoid pieces that share their cut lines with their neighbours, even on bends
const wave = B.pathAlong([[0, 50], [600, 50]], 'wave', 120, 10), Wr = 14, rp = B.ropePieces(wave, Wr);
assert.ok(rp.length > 20);
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
for (let k = 0; k + 1 < rp.length; k++) {                     // neighbours share one cut line, even on bends
  const p = rp[k], q = rp[k + 1];
  assert.ok(Math.abs(cross(p.UL, p.DL, q.UT)) < 1e-6 * Wr * Wr && Math.abs(cross(p.UL, p.DL, q.DT)) < 1e-6 * Wr * Wr, 'shared edge ' + k);
}
assert.ok(rp.every(p => [p.UT, p.UL, p.DL, p.DT].every(([, y]) => Math.abs(y - 50) <= 10 + Wr)), 'rope stays in its band');
const rp2 = B.ropePieces(wave, Wr, 2); // longer bars: about half as many, still sharing their cut lines
assert.ok(Math.abs(rp2.length - rp.length / 2) <= 1, 'pitch 2 halves the pieces');
for (let k = 0; k + 1 < rp2.length; k++) {
  const p = rp2[k], q = rp2[k + 1];
  assert.ok(Math.abs(cross(p.UL, p.DL, q.UT)) < 1e-6 * Wr * Wr && Math.abs(cross(p.UL, p.DL, q.DT)) < 1e-6 * Wr * Wr, 'pitch 2 shared edge ' + k);
}
assert.ok(rp2.every(p => [p.UT, p.UL, p.DL, p.DT].every(([, y]) => Math.abs(y - 50) <= 10 + Wr)), 'pitch 2 rope stays in its band');
const sw = B.ropePieces(B.pathAlong([[0, 50], [600, 50]], 'swag', 110, 10), Wr);   // no spikes at the swag's cusps
assert.ok(sw.every(p => [p.UT, p.UL, p.DL, p.DT].every(q => Math.hypot(q[0] - p.c[0], q[1] - p.c[1]) <= 0.7 * Wr)), 'swag pieces stay compact');
// plait: over and under alternates along each strand; scrolling vine is seeded and stays in its band
const xs = B.plaitCrossings(600, 16, 110, 11);
for (const i of [0, 1, 2]) {
  const mine = xs.filter(x => x.i === i || x.j === i).sort((p, q) => p.s - q.s).map(x => x.over === i);
  assert.ok(mine.length > 6 && mine.every((v, k) => k === 0 || v !== mine[k - 1]), 'strand ' + i + ' alternates');
}
assert.ok(xs.every(x => x.a <= x.s && x.s <= x.b && x.b - x.a <= 2 * 110 / 3 + 1e-9));
const sv = B.scrollSVG([[0, 50], [600, 50]], 26, { fg: '#3d7a56', fg2: '#dc7444', bg: '#4c8aa3' }, ds.fx, 480, 9, 0.5);
assert.strictEqual(sv, B.scrollSVG([[0, 50], [600, 50]], 26, { fg: '#3d7a56', fg2: '#dc7444', bg: '#4c8aa3' }, ds.fx, 480, 9, 0.5)); // deterministic
assert.ok(B.scrollCurls([[0, 50], [600, 50]], 26, 9, 0.5).every(([, y]) => Math.abs(y - 50) <= 13), 'vine stays in its band');
// placed pieces sit on the border's midline and never overhang it
const withPieces = B.cleanSpec({ ...ds, pieces: [{ kind: 'medallion', at: 'top', size: 1, rot: 45 }, { kind: 'boss', at: 'sides', size: 1, rot: 0 }] });
for (const [shape, W, H] of [['square', 288, 288], ['pointed', 1700, 1250], ['round', 700, 900]]) {
  const u = H / 2, o = B.borderSVG(withPieces, pal, shape, W, H, u, 1.5);
  const pl = B.piecePlaces(withPieces, shape, W, H, u, 1.5);
  assert.strictEqual(pl.length, 3);
  assert.ok(pl.every(p => p.r > 0 && p.r <= (o.inset - 0.03 * u) / 2 + 1e-9), shape + ' pieces stay inside the border');
}
// painted generator, built-in borders, busyness notes, complementary colours, saved-border cleaning, speed
assert.ok(B.genBorder(3, 0.95, A.PALETTES.chromolith).fx.keyline > 0);
{ // rich borders mostly get rope, plait, vine or a gilt ground
  let rich = 0;
  for (let s = 0; s < 200; s++) if (B.genBorder(s, 0.95, A.PALETTES.chromolith).bands.some(b => B.PATH_ELEMENTS.includes(b.el) || b.bg === 5)) rich++;
  assert.ok(rich >= 140, 'rich borders get painted features: ' + rich);
}
assert.strictEqual(B.BUILTIN.length, 4);
assert.ok(B.BUILTIN.every(e => JSON.stringify(B.cleanSpec(e.spec)) === JSON.stringify(e.spec)), 'built-ins are clean');
assert.deepStrictEqual(B.busyness(B.BUILTIN.find(e => e.id === 'simple-rule').spec, 1), []);
const busy = B.cleanSpec({ ...ds, bands: [0, 1, 2].map(() => ({ ...ds.bands[0], el: 'plait', w: 0.06 })) });
assert.strictEqual(B.busyness(busy, 1).length, 2);
const lp = A.PALETTES.letterpress; assert.ok([0, 1, 2, 3, 4, 5].includes(B.complement(lp, 1)));
assert.notStrictEqual(B.complement(A.PALETTES.chromolith, 0), 0);
assert.deepStrictEqual(B.cleanLibrary([{ id: 'x', name: '  ', spec: null }, 'junk']), [{ id: 'x', name: 'Untitled border', spec: ds }]);
// speed: heaviest border on the largest center card
const heavy = B.cleanSpec({ ...B.BUILTIN[0].spec, bands: [...['rope', 'plait', 'scroll'].map(el => ({ ...ds.bands[0], el, w: 0.05, curve: 'wave' })),
  { ...ds.bands[0], el: 'shapes', w: 0.012, shape: { kind: 'star8', size: 1, level: 3, turn: 'upright' }, shape2: { kind: 'fleur', size: 1, level: 3, turn: 'alt' }, links: 'diagonal', density: 1 },
  { ...ds.bands[0], el: 'strands', w: 0.05, strand: { n: 4, wave: 0.85, cross: 8, lobe: 0.2, loop: 0.6, look: 'smooth' } },
  { ...ds.bands[0], el: 'strands', w: 0.05, strand: { n: 2, wave: 0.6, cross: 3, lobe: 0, loop: 0, look: 'rope' } }] });
// warm first: the designer redraws while a slider moves, so the budget is for a redraw, not the first draw after load
B.borderSVG(heavy, pal, 'pointed', 18.5 * 96, 13 * 96, 6.5 * 96, 1.5);
const t0 = Date.now(); B.borderSVG(heavy, pal, 'pointed', 18.5 * 96, 13 * 96, 6.5 * 96, 1.5); assert.ok(Date.now() - t0 < 150, 'borderSVG under 150 ms');
const ink = sp => (B.borderSVG(B.cleanSpec(sp), pal, 'round', 700, 900, 300).svg.match(/stroke="#2a2521"/g) || []).length; // capitals are painted too
assert.ok(ink({ ...on, corner: 'capitals' }) - ink({ ...on, corner: 'none' }) >= 18, 'capitals have keylines');
const dots = sp => (B.borderSVG(B.cleanSpec({ ...off, bands: [{ ...ds.bands[0], el: 'dots', space: sp }] }), pal, 'square', 700, 900, 300).svg.match(/<circle/g) || []).length;
assert.ok(dots(0.5) > dots(1) && dots(1) > dots(2), 'spacing spaces dots');
// bands can't add up to more than the card can hold: total width is capped, and cleaning stays idempotent
const wide = B.cleanSpec({ ...ds, bands: Array(6).fill({ ...ds.bands[0], w: 0.09 }) });
assert.ok(wide.bands.reduce((a, b) => a + b.w, 0) <= 0.2 + 1e-9, 'band widths capped');
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(wide))), wide);
// one scale: each step √2 times the last; bands sit on steps, wherever they come from
const S = B.SCALE;
S.steps.slice(1).forEach((s, i) => assert.ok(Math.abs(s / S.steps[i] - Math.SQRT2) < 1e-12));
const one = w => B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], w }] }).bands[0].w;
assert.strictEqual(one(0.03), S.bands[3]);
assert.strictEqual(one(0.013), S.bands[0]);
assert.strictEqual(one(0.2), S.bands[6]);
const snapped = B.cleanSpec({ ...ds, bands: [0.015, 0.03, 0.07].map(w => ({ ...ds.bands[0], w })) });
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(snapped))), snapped);
for (let seed = 0; seed < 60; seed++) assert.ok(B.genBorder(seed, seed / 59, A.PALETTES.chromolith).bands.every(b => S.bands.includes(b.w)), 'generator on the scale');
assert.ok(B.BUILTIN.every(e => e.spec.bands.every(b => S.bands.includes(b.w))));
assert.ok(wide.bands.every(b => S.bands.includes(b.w)), 'capping steps bands down');
// shape count is what makes a border slow to draw: the vine's curls are one outline each, not a stroke per segment
const vine = B.borderSVG(B.cleanSpec({ ...on, corner: 'none', bands: [{ ...ds.bands[0], el: 'scroll', w: 0.05, space: 3 }] }), pal, 'square', 1200, 912, 480).svg; // its natural spacing, not the dots band's
assert.ok((vine.match(/<(path|circle|rect|ellipse)\b/g) || []).length < 6000, 'vine stays under 6000 shapes');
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
// colour maths: OKLCH round trip, gamut mapping, WCAG contrast, palette cleaning
for (const p of Object.values(A.PALETTES)) for (const c of [...p.colors, p.gold, p.ink]) assert.strictEqual(A.hexOf(A.oklch(c)), c, 'oklch round trip ' + c);
assert.ok(Math.abs(A.oklch('#ffffff')[0] - 1) < 1e-3 && A.oklch('#ffffff')[1] < 1e-3);
assert.match(A.hexOf([0.7, 0.4, 145]), /^#[0-9a-f]{6}$/);                 // far out of gamut: chroma gives way
assert.ok(Math.abs(A.oklch(A.hexOf([0.7, 0.4, 145]))[0] - 0.7) < 0.01, 'gamut mapping keeps lightness');
assert.ok(Math.abs(A.contrast('#000000', '#ffffff') - 21) < 1e-9);
assert.strictEqual(A.contrast('#4c8aa3', '#4c8aa3'), 1);
const goodPal = { colors: ['#4C8AA3', '#3d7a56', '#dc7444', '#5b3b29', '#a8cdd9'], gold: '#c4963e', rule: '#26332f', ink: '#2a2521' };
assert.deepStrictEqual(A.cleanPalette(goodPal), { name: 'Custom', ...goodPal, colors: goodPal.colors.map(c => c.toLowerCase()) });
assert.strictEqual(A.cleanPalette({ ...goodPal, colors: goodPal.colors.slice(0, 4) }), null);
assert.strictEqual(A.cleanPalette({ ...goodPal, gold: 'red' }), null);
assert.strictEqual(A.cleanPalette('nope'), null);
// the palette generator: every palette follows the lightness rules
const CR = A.contrast, Lof = h => A.oklch(h)[0];
const legal = (p, why) => {
  const all = [...p.colors, p.gold, p.rule, p.ink];
  assert.ok(all.every(c => /^#[0-9a-f]{6}$/.test(c)), why + ': hex');
  const [m0, m1, m2, dk, lt] = p.colors.map(Lof);
  assert.ok(dk < Math.min(m0, m1, m2) && lt > Math.max(m0, m1, m2), why + ': dark < middles < light');
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) assert.ok(CR(p.colors[a], p.colors[b]) >= 1.3, why + `: middles ${a},${b} apart`);
  assert.ok(CR(p.colors[3], p.colors[4]) >= 4.5, why + ': dark and light far apart');
  const [, gc, gh] = A.oklch(p.gold);
  assert.ok(gh >= 60 && gh <= 100 && gc >= 0.06, why + ': gold is gold');
  assert.ok(p.colors.slice(0, 3).every(c => A.oklch(c)[1] <= 0.14 + 1e-3), why + ': chroma capped');
  assert.ok(Lof(p.ink) < 0.3 && Lof(p.rule) < Lof(p.colors[3]), why + ': ink and rule dark');
};
for (let s = 0; s < 200; s++) legal(A.genPalette(s), 'seed ' + s);
assert.deepStrictEqual(A.genPalette(7), A.genPalette(7), 'deterministic');
assert.notDeepStrictEqual(A.genPalette(7).colors, A.genPalette(8).colors);
// locks are kept exactly, and the rest still fits
for (let s = 0; s < 50; s++) {
  const p = A.genPalette(s, { locks: { 0: '#2d5b99', 5: '#c49a45' } });
  assert.strictEqual(p.colors[0], '#2d5b99'); assert.strictEqual(p.gold, '#c49a45');
  legal(p, 'locked ' + s);
}
const odd = A.genPalette(3, { locks: { 3: '#ffffff', 1: '#808080', 2: '#808080' } });   // locks that break the rules
assert.ok([...odd.colors, odd.gold, odd.rule, odd.ink].every(c => /^#[0-9a-f]{6}$/.test(c)));
assert.deepStrictEqual([odd.colors[3], odd.colors[1], odd.colors[2]], ['#ffffff', '#808080', '#808080']);
assert.ok(CR(odd.colors[0], '#808080') >= 1.3, 'unlocked middle clears the locked ones');
// picture colours: hues come from the picture, the palette is still legal
const src = ['#7a2f2a', '#c9a46a', '#3f5d7a', '#e8dcc0'];
const hueNear = (c, list) => list.some(s => A.oklch(s)[1] < 0.02 || Math.min(Math.abs(A.oklch(c)[2] - A.oklch(s)[2]), 360 - Math.abs(A.oklch(c)[2] - A.oklch(s)[2])) <= 20);
for (let s = 0; s < 50; s++) {
  const p = A.genPalette(s, { source: src });
  legal(p, 'source ' + s);
  assert.ok(p.colors.slice(0, 3).every(c => hueNear(c, src)), 'middles take the picture\'s hues');
}
legal(A.genPalette(1, { source: ['#808080'] }), 'one grey source');
// clustering picture pixels
const px = (...cols) => Uint8ClampedArray.from(cols.flatMap(([c, n, a = 255]) => Array(n).fill(0).flatMap(() => [...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), a])));
const two = A.clusterColours(px(['#b1261c', 300], ['#2d5b99', 100]));
assert.ok(two.length >= 2 && two.length <= 8);
assert.ok(CR(two[0], '#b1261c') < 1.1 && two.some(c => CR(c, '#2d5b99') < 1.1), 'finds both colours, commonest first');
assert.deepStrictEqual(A.clusterColours(px(['#123456', 0, 0], ['#ff0000', 10, 0])), [], 'transparent: nothing');
assert.strictEqual(A.clusterColours(px(['#808080', 1])).length, 1, '1x1 grey');
assert.strictEqual(A.clusterColours(px(['#808080', 500])).length, 1, 'flat colour merges to one');
// colour roles by lightness: no vanishing motifs, no merged neighbours, for built-in and generated palettes
const roleCheck = (pal, seeds, why) => {
  for (const seed of seeds) {
    const sp = B.genBorder(seed, 0.8, pal), g = b => B.col(pal, b.bg);
    sp.bands.forEach((b, i) => {
      if (b.bg >= 0) assert.ok(A.contrast(g(b), B.col(pal, b.fg)) >= 1.5, `${why} seed ${seed} band ${i}: motif on ground`);
      const n = sp.bands[i + 1], gp = x => (x.bg >= 0 ? g(x) : B.col(pal, 9)); // no ground: paper shows through
      if (n && (b.bg >= 0 || n.bg >= 0)) assert.ok(A.contrast(gp(b), gp(n)) >= 1.3, `${why} seed ${seed} bands ${i},${i + 1}: grounds apart`);
    });
    const z = sp.frieze;
    if (z && z.bg >= 0) assert.ok(A.contrast(B.col(pal, z.bg), B.col(pal, z.fg)) >= 1.5, `${why} seed ${seed}: frieze`);
  }
};
const seeds200 = Array.from({ length: 200 }, (_, i) => i);
for (const [k, p] of Object.entries(A.PALETTES)) roleCheck(p, seeds200, k);
for (let s = 0; s < 40; s++) roleCheck(A.genPalette(s), seeds200.slice(0, 40), 'generated ' + s);
for (let s = 0; s < 20; s++) roleCheck(A.genPalette(s, { source: ['#7a2f2a', '#c9a46a', '#3f5d7a'] }), seeds200.slice(0, 40), 'picture ' + s);
assert.deepStrictEqual(B.genBorder(11, 0.8, A.PALETTES.gothic), B.genBorder(11, 0.8, A.PALETTES.gothic), 'deterministic');
assert.deepStrictEqual(B.genBorder(11, 0.8, A.PALETTES.gothic).bands.map(b => b.el), B.genBorder(11, 0.8, A.PALETTES.marian).bands.map(b => b.el), 'palette changes colours, not patterns');
// complement weighs lightness
for (const p of Object.values(A.PALETTES)) for (let s = 0; s <= 5; s++) {
  const c = B.complement(p, s), ok = [0, 1, 2, 3, 4, 5].some(i => A.contrast(B.col(p, i), B.col(p, s)) >= 1.5);
  if (ok) assert.ok(A.contrast(B.col(p, c), B.col(p, s)) >= 1.5, 'complement stands out');
}
// a saved border can carry a custom palette
const cp = A.genPalette(4), withCustom = B.cleanSpec({ ...B.defaultSpec(), palette: 'custom', custom: cp });
assert.deepStrictEqual([withCustom.palette, withCustom.custom], ['custom', cp]);
assert.deepStrictEqual(B.cleanSpec(withCustom), withCustom, 'idempotent');
assert.strictEqual(B.cleanSpec({ palette: 'custom', custom: { colors: [] } }).palette, 'chromolith');
assert.ok(!('custom' in B.cleanSpec({ palette: 'gothic' })), 'no custom field unless custom');

// ---------- symmetry part 1: shapes and pieces ----------
// Golden hashes of borderSVG output, recorded at 0a41caf before the symmetry work and re-recorded for the rhythm work (spec v2,
// tiles on the common unit) and again when path bands gained a shift (the bands after them restagger; the path bands' empty tile groups move). Re-recorded for
// Rhythm Part 2 (paths and their riders on the common unit) after checking them in Chrome. Bands-only output must not change by accident.
const GOLD_BANDS = [["b:gilt-plait","square",2604538654],["b:gilt-plait","round",940132022],["b:rope-swag","square",2110358094],["b:rope-swag","round",3852316807],["b:scrolling-vine","square",3351252969],["b:scrolling-vine","round",3624363720],["b:simple-rule","square",1178036701],["b:simple-rule","round",2178131381],["g:0","square",1340042636],["g:0","round",2260257464],["g:1","square",2281964873],["g:1","round",812948794],["g:2","square",4025932608],["g:2","round",1915863154],["g:3","square",2235595379],["g:3","round",2411487446],["g:4","square",3704012941],["g:4","round",3455635219],["g:5","square",1779582579],["g:5","round",2928882037]];
// GOLD_PIECES re-recorded when pieces moved to their own layer (svg + top), after checking in Chrome that they look the same, and for Rhythm Part 2 after the same check.
const GOLD_PIECES = [["B:rope-swag","square",2752773360],["B:rope-swag","round",2233608693],["B:scrolling-vine","square",4281944888],["B:scrolling-vine","round",740596268],["P","square",2495609690],["P","round",1440538961]];
const goldSpec = name => {
  const [k, v] = name.split(':');
  if (k === 'b') return B.cleanSpec({ ...B.BUILTIN.find(e => e.id === v).spec, corner: 'block' });
  if (k === 'g') return { ...B.genBorder(+v, 0.8, pal), corner: 'block' };
  if (k === 'B') return B.BUILTIN.find(e => e.id === v).spec;
  return B.cleanSpec({ ...ds, pieces: [{ kind: 'medallion', at: 'top', size: 1, rot: 45 }, { kind: 'boss', at: 'sides', size: 1, rot: 0 }] });
};
// the goldens are loops-off drawings: strip the corner-loop field so ids and output match what they were recorded from
const noLoop = sp => ({ ...sp, bands: sp.bands.map(({ loop, ...b }) => b) });
const goldSVG = (name, shape, top) => { const o = B.borderSVG(noLoop(goldSpec(name)), pal, shape, 700, 900, 300, 1); return top ? o.svg + (o.top || '') : o.svg; };
GOLD_BANDS.forEach(([name, shape, h]) => assert.strictEqual(A.hash(goldSVG(name, shape)), h, 'unchanged: ' + name + ' ' + shape));
// shape library: every outline fits the unit circle, studs sit inside, complexity adds layers
const names = ['circle', 'square', 'diamond', 'triangle', 'hexagon', 'star5', 'star6', 'star8', 'cross', 'quatrefoil', 'fleur'];
assert.deepStrictEqual(Object.keys(B.SHAPES), names);
assert.deepStrictEqual(names.filter(k => B.SHAPES[k].turns), ['triangle', 'star5', 'fleur']);
assert.deepStrictEqual(Object.keys(B.SHAPE_NAMES), names);
for (const k of names) {
  const nums = B.SHAPES[k].d.match(/-?\d*\.?\d+/g).map(Number); // A-arc flags are 0/1, inside the circle anyway
  assert.ok(nums.every(v => Math.abs(v) <= 1 + 1e-9), k + ' fits the unit circle');
  assert.ok(B.SHAPES[k].studs.every(([x, y]) => Math.hypot(x, y) < 1), k + ' studs inside');
  const Q = B.painter({ fx: ds.fx, u: 300, ink: '#2a2521', idp: 't' }), c = { fg: '#3d7a56', fg2: '#dc7444', bg: '#4c8aa3', gold: '#c4963e' };
  const n = l => (B.shapeSVG(k, 20, { level: l }, c, Q).match(/<path/g) || []).length;
  assert.ok(n(1) < n(2) && n(2) < n(3), k + ' complexity adds layers');
  assert.strictEqual(B.shapeSVG(k, 20, { level: 2 }, c, Q), B.shapeSVG(k, 20, { level: 2 }, c, Q));
}
// pieces: old fields place exactly as before; new fields are optional and cleaned
const oldP = B.cleanSpec({ ...ds, pieces: [{ kind: 'boss', at: 'sides', size: 1, rot: 0 }] });
assert.deepStrictEqual(Object.keys(oldP.pieces[0]), ['kind', 'at', 'size', 'rot']);
const junk = B.cleanSpec({ ...ds, pieces: [{ kind: 'dragon', at: 'sides', size: 9, rot: 0, pos: NaN, turn: 'sideways', cut: 1, fg: 7, level: 9 }] });
assert.deepStrictEqual(junk.pieces[0], { kind: 'boss', at: 'sides', size: 2, rot: 0 });
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(junk))), junk);
const fl = B.cleanSpec({ ...ds, pieces: [{ kind: 'fleur', at: 'sides', size: 1.5, rot: 0, pos: 0.5, turn: 'text', cut: 'stop', fg: 5, fg2: 0, level: 3 }] });
assert.deepStrictEqual(fl.pieces[0], { kind: 'fleur', at: 'sides', size: 1.5, rot: 0, pos: 0.5, level: 3, turn: 'text', fg: 5, fg2: 0, cut: 'stop' });
assert.deepStrictEqual(B.cleanSpec(fl), fl);
// position slides along the side, both sides mirror, and a piece never leaves its straight side
// (a pointed arch as wide as 1700 x 1250 springs below the card and has no straight side, so the arched case is a column)
for (const [shape, W, H] of [['square', 288, 288], ['pointed', 560, 1250], ['round', 700, 900]]) {
  const u = H / 2, top = B.sides(shape, W, H, 0)[1][0][1];
  for (const pos of [-1, 0, 1]) for (const size of [0.3, 1, 2]) {
    const sp = B.cleanSpec({ ...ds, corner: 'boss', pieces: [{ kind: 'diamond', at: 'sides', size, rot: 0, pos }] }), pl = B.piecePlaces(sp, shape, W, H, u, 1);
    assert.strictEqual(pl.length, 2);
    assert.ok(Math.abs(pl[0].y - pl[1].y) < 1e-9 && Math.abs(pl[0].x - (W - pl[1].x)) < 1e-9, 'sides mirror');
    for (const p of pl) assert.ok(p.x - p.r >= -1e-9 && p.x + p.r <= W + 1e-9, 'never past the face');
    const R0 = (B.borderSVG(sp, pal, shape, W, H, u, 1).inset - B.SCALE.margin * u) / 2;
    assert.ok(pl[0].y - pl[0].r >= top + R0 - 1e-6 && pl[0].y + pl[0].r <= H - R0 + 1e-6, shape + ' clear of the corners');
  }
  const at = pos => B.piecePlaces(B.cleanSpec({ ...ds, pieces: [{ kind: 'diamond', at: 'sides', size: 1, rot: 0, pos }] }), shape, W, H, u, 1)[0].y;
  assert.ok(at(1) < at(0) && at(0) < at(-1), shape + ' position 1 is up');
}
// size ≤ 1 is today's size; size 2 reaches one s5 past the text start, outer edge on the face edge
{
  const u = 300, sp = s => B.cleanSpec({ ...ds, pieces: [{ kind: 'circle', at: 'sides', size: s, rot: 0 }] });
  const o = B.borderSVG(sp(1), pal, 'square', 700, 900, u, 1), m0 = B.SCALE.margin * u, R0 = (o.inset - m0) / 2;
  const p1 = B.piecePlaces(sp(1), 'square', 700, 900, u, 1)[0], p2 = B.piecePlaces(sp(2), 'square', 700, 900, u, 1)[0];
  assert.ok(Math.abs(p1.r - R0) < 1e-9 && Math.abs(p1.x - (m0 + R0)) < 1e-9);
  assert.ok(Math.abs(p2.x - p2.r) < 1e-9, 'grows inward once it touches the face');
  assert.ok(Math.abs(p2.x + p2.r - (o.inset + B.SCALE.inset * u + B.SCALE.steps[5] * u)) < 1e-6);
}
// rotation: upright keeps rot; base to the text follows the side; outward is that plus 180
{
  const rot = turn => B.piecePlaces(B.cleanSpec({ ...ds, pieces: [{ kind: 'fleur', at: 'sides', size: 1, rot: 15, turn }] }), 'square', 700, 900, 300, 1).map(p => Math.round(p.rot));
  assert.deepStrictEqual(rot('upright'), [15, 15]);
  assert.deepStrictEqual(rot('text'), [-75, 105]);
  assert.deepStrictEqual(rot('out'), [105, 285]);
}
// the warning: none at size 1, one note at size 2; the sidebar's width can push a piece in
{
  const sp = s => B.cleanSpec({ ...ds, pieces: [{ kind: 'diamond', at: 'sides', size: s, rot: 0 }] });
  assert.ok(B.pieceReach(sp(1), 1).every(r => r.into <= 0));
  assert.ok(B.pieceReach(sp(2), 1)[0].into > 0);
  assert.ok(B.busyness(sp(2), 1).includes('The diamond on the sides reaches into the text. Make it smaller.'));
  const edge = B.cleanSpec({ ...ds, pieces: [{ kind: 'diamond', at: 'sides', size: 1.6, rot: 0 }] });
  // reach and text start both move with the bands, so width never pushes a piece into the text: size alone decides
  assert.ok(Math.abs(B.pieceReach(edge, 0.6)[0].into - B.pieceReach(edge, 1.5)[0].into) < 1e-12, 'width leaves the reach alone');
}
// pieces move to the top layer; the bands below them are unchanged
{
  const two = B.borderSVG(withPieces, pal, 'round', 700, 900, 300, 1), pcs = t => (t.match(/data-pc/g) || []).length;
  const none = B.borderSVG(B.cleanSpec({ ...withPieces, pieces: [] }), pal, 'round', 700, 900, 300, 1);
  assert.strictEqual((two.svg.match(/<g /g) || []).length, (none.svg.match(/<g /g) || []).length, 'no pieces left in the band layer');
  assert.ok(pcs(two.svg) === 0 && pcs(two.top) === 3, 'pieces on top');
  assert.ok(!/\s[\w-]+(?=[\s/>])(?!=)/.test(two.top.replace(/"[^"]*"/g, '""')), 'every attribute has a value: an SVG image must be valid XML');
  assert.strictEqual(B.borderSVG(B.cleanSpec({ ...ds, corner: 'block' }), pal, 'round', 700, 900, 300, 1).top, '');
  GOLD_PIECES.forEach(([name, shape, h]) => assert.strictEqual(A.hash(goldSVG(name, shape, true)), h, 'pieces unchanged: ' + name + ' ' + shape));
  // a piece's own colours win over the widest band's
  const own = B.cleanSpec({ ...ds, pieces: [{ kind: 'circle', at: 'top', size: 1, rot: 0, fg: 4, fg2: 2, level: 1 }] });
  assert.ok(B.borderSVG(own, pal, 'square', 700, 900, 300, 1).top.includes(B.col(pal, 4)));
}
// corners from the library: four, or the top two over blocks; old corner values unchanged; junk cleaned
{
  const cs = o => B.cleanSpec({ ...ds, corner: 'diamond', ...o });
  const tops = sp => (B.borderSVG(sp, pal, 'square', 700, 900, 300, 1).top.match(/data-pc/g) || []).length;
  const rects = sp => (B.borderSVG(sp, pal, 'square', 700, 900, 300, 1).svg.match(/<rect/g) || []).length;
  assert.strictEqual(tops(cs({})), 4);
  assert.strictEqual(tops(cs({ cornerOn: 'top' })), 2);
  assert.ok(rects(cs({ cornerOn: 'top' })) > rects(cs({})), 'bottom corners get blocks');
  assert.strictEqual(rects(cs({ cornerOn: 'top' })) * 2 - rects(cs({})), rects(B.cleanSpec({ ...ds, corner: 'block' })), 'two blocks, not four');
  const cj = B.cleanSpec({ ...ds, corner: 'fleur', cornerOn: 'x', cornerSize: 'big', cornerLevel: 0 });
  assert.deepStrictEqual([cj.corner, 'cornerOn' in cj, 'cornerSize' in cj, 'cornerLevel' in cj], ['fleur', false, false, false]);
  assert.deepStrictEqual(B.cleanSpec(cs({ cornerOn: 'top', cornerSize: 1.4, cornerLevel: 3 })), cs({ cornerOn: 'top', cornerSize: 1.4, cornerLevel: 3 }));
  assert.ok(!('cornerOn' in B.cleanSpec(ds)), 'old specs gain no corner fields');
  assert.ok(B.pieceReach(cs({ cornerSize: 2 }), 1).some(r => r.place === 'corners' && r.into > 0));
  assert.ok(B.pieceReach(cs({}), 1).every(r => r.into <= 0));
  assert.ok(B.busyness(cs({ cornerSize: 2 }), 1).includes('The diamond on the corners reaches into the text. Make it smaller.'));
  // a big corner stays on the face, centred on the diagonal
  const big = B.borderSVG(cs({ cornerSize: 2 }), pal, 'square', 700, 900, 300, 1).top.match(/translate\(([\d.]+) ([\d.]+)\)/);
  assert.ok(Math.abs(+big[1] - +big[2]) < 1e-6 || Math.abs(+big[1] - (900 - +big[2])) < 1e-6, 'corner on the diagonal');
}
// a volute stays inside its band and short of the piece
for (const side of [-1, 1]) {
  const v = B.voluteGeom([100, 50], [0, -1], side, 20);
  assert.ok(v.every(([x]) => Math.abs(x - 100) <= 10 + 1e-9), 'volute inside the band');
  assert.ok(v.every(([, y]) => y <= 50 + 1e-9 && 50 - y <= 0.6 * 20), 'volute ahead of the collar, short of the piece');
  assert.ok(Math.sign(v.at(-1)[0] - 100) === side, 'curls to its side');
}
assert.deepStrictEqual(B.subPath([[0, 0], [10, 0], [10, 10]], 5, 15), [[5, 0], [10, 0], [10, 5]]);
assert.deepStrictEqual(A.along([[0, 0], [100, 0]], 10, 5, (L, i) => i).length, A.along([[0, 0], [100, 0]], 10, 5, (L, i) => i, 5).length, 'end padding defaults to the start padding');
// "stop and curl": no motif tile and no rope inside the cut; "run under" draws the band as before
{
  const rope = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'rope', w: 0.06, size: 0.6 }], corner: 'none' });
  const run = B.cleanSpec({ ...rope, pieces: [{ kind: 'diamond', at: 'sides', size: 1, rot: 0, turn: 'text' }] });
  const stop = B.cleanSpec({ ...rope, pieces: [{ kind: 'diamond', at: 'sides', size: 1, rot: 0, turn: 'text', cut: 'stop' }] });
  const a = B.borderSVG(run, pal, 'square', 700, 900, 300, 1), b = B.borderSVG(stop, pal, 'square', 700, 900, 300, 1);
  const bare = s => s.replace(/b\d+-/g, 'ID-'); // ids hash the whole spec, pieces included
  assert.strictEqual(bare(a.svg), bare(B.borderSVG(rope, pal, 'square', 700, 900, 300, 1).svg), 'run under leaves the band alone');
  const p = B.piecePlaces(stop, 'square', 700, 900, 300, 1)[0];
  const near = svg => [...svg.matchAll(/translate\(([\d.]+) ([\d.]+)\) rotate/g)].map(m => [+m[1], +m[2]]).filter(([x]) => Math.abs(x - p.x) < 15);
  assert.ok(near(a.svg).some(([, y]) => Math.abs(y - p.y) < p.r), 'run under draws rope under the piece');
  assert.ok(near(b.svg).every(([, y]) => Math.abs(y - p.y) > p.r), 'nothing of the band drawn under the piece');
  assert.ok(near(b.svg).length > 20, 'the rest of the side is still drawn');
  const dots = B.cleanSpec({ ...stop, bands: [{ ...ds.bands[0], el: 'dots', w: 0.06 }] });
  const t = near(B.borderSVG(dots, pal, 'square', 700, 900, 300, 1).svg);
  assert.ok(t.length > 10 && t.every(([, y]) => Math.abs(y - p.y) > p.r), 'tiles stop short of the piece');
  for (const el of ['plait', 'scroll']) B.borderSVG(B.cleanSpec({ ...stop, bands: [{ ...ds.bands[0], el, w: 0.06 }] }), pal, 'round', 700, 900, 300, 1); // draws without throwing
}
// final review fixes
{ // the fleur's layers are mirror-symmetric (H/V take one number, so parse by command)
  const xsOf = d => { const xs = []; let x = 0; for (const [, c, a] of d.matchAll(/([MLHVCAZ])([^MLHVCAZ]*)/g)) { const n = (a.match(/-?\d*\.?\d+/g) || []).map(Number); if (c === 'H') xs.push(x = n[0]); else if (c === 'V' || c === 'Z') continue; else if (c === 'A') for (let i = 0; i < n.length; i += 7) xs.push(x = n[i + 5]); else for (let i = 0; i < n.length; i += 2) xs.push(x = n[i]); } return xs; };
  const Q = B.painter({ fx: { ...ds.fx, keyline: 0 }, u: 300, ink: '#000', idp: 't' }), c = { fg: '#111111', fg2: '#222222', gold: '#333333' };
  for (const d of [...B.shapeSVG('fleur', 100, { level: 3 }, c, Q).matchAll(/<path d="([^"]+)"/g)].map(m => m[1])) {
    // each part's centre has a mirror partner (the side petals pair up; the rest sit on the axis)
    const cs = d.split(/(?=M)/).map(xsOf).map(xs => (Math.min(...xs) + Math.max(...xs)) / 2).sort((a, b) => a - b);
    cs.forEach((cx, i) => assert.ok(Math.abs(cx + cs[cs.length - 1 - i]) < 1e-6, 'fleur layer symmetric: ' + cs.join(' ')));
  }
}
{ // a bottom piece over a frieze keeps its old size: size x min(R0, frieze/2)
  const u = 300, sp = s => B.cleanSpec({ ...ds, frieze: { el: 'rosette', bg: 3, fg: 1, fg2: 2 }, pieces: [{ kind: 'boss', at: 'bottom', size: s, rot: 0 }] });
  const o = B.borderSVG(sp(1), pal, 'square', 700, 900, u, 1), R0 = (o.inset - B.SCALE.margin * u) / 2, fb = B.SCALE.frieze * u;
  for (const s of [0.3, 0.6, 1]) assert.ok(Math.abs(B.piecePlaces(sp(s), 'square', 700, 900, u, 1)[0].r - s * Math.min(R0, fb / 2)) < 1e-9, 'frieze piece size ' + s);
}
{ // a side piece stops short of an enlarged library corner
  for (const cornerSize of [1.5, 2]) for (const size of [0.6, 1, 2]) for (const pos of [-1, 1]) {
    const sp = B.cleanSpec({ ...ds, corner: 'diamond', cornerSize, pieces: [{ kind: 'circle', at: 'sides', size, rot: 0, pos }] });
    const p = B.piecePlaces(sp, 'square', 700, 900, 300, 1)[0], top = B.borderSVG(sp, pal, 'square', 700, 900, 300, 1).top;
    const cs = [...top.matchAll(/data-pc="1" transform="translate\(([\d.]+) ([\d.]+)\)/g)].map(m => [+m[1], +m[2]]).slice(0, 4);
    const m0 = B.SCALE.margin * 300, inset = B.borderSVG(sp, pal, 'square', 700, 900, 300, 1).inset, R0 = (inset - m0) / 2, Rmax = (inset + B.SCALE.inset * 300 + B.SCALE.steps[5] * 300) / 2, rc = R0 + (cornerSize - 1) * (Rmax - R0);
    for (const [x, y] of cs) assert.ok(Math.hypot(x - p.x, y - p.y) >= p.r + rc - 1e-6, `clear of a size-${cornerSize} corner (size ${size}, pos ${pos})`);
  }
}
{ // on a wave the collar sits on the rope's end, not on the straight centreline
  const u = 300, wave = B.cleanSpec({ ...ds, corner: 'none', bands: [{ ...ds.bands[0], el: 'rope', w: 0.06, size: 0.6, curve: 'wave', period: 3, amp: 0.35 }], pieces: [{ kind: 'diamond', at: 'sides', size: 1, rot: 0, turn: 'text', cut: 'stop' }] });
  const b0 = wave.bands[0], w = b0.w * u, c = B.SCALE.margin * u + w / 2, side = B.sides('square', 700, 900, c)[0], units = B.borderUnits(wave, 'square', 700, 900, u, 1);
  const g = B.sideGrid(side, 0, 'square', units), path = B.pathAlong(side, 'wave', B.pathPhase(g.len, g.mid, B.drawnPath(b0, units[0].p, w) * g.U, b0.shift === 'between' ? 0.5 : 0), 0.35 * w);
  const collars = [...B.borderSVG(wave, pal, 'square', 700, 900, u, 1).svg.matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\)">/g)].map(m => [+m[1], +m[2]]).filter(([x, y]) => x < 60 && y > 5); // skip paint's tiny keyline offsets
  assert.ok(collars.length >= 2, 'collars drawn');
  for (const [x, y] of collars) assert.ok(Math.min(...path.map(([px, py]) => Math.hypot(px - x, py - y))) < 0.5, 'collar on the rope path');
}
// shapes bands: new fields only on shapes bands, cleaned and idempotent
assert.ok(!('shape' in B.cleanSpec(ds).bands[0]), 'other bands gain nothing');
const sb = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'shapes' }] }).bands[0];
assert.deepStrictEqual([sb.shape, sb.shape2, sb.links, sb.link], [{ kind: 'circle', size: 0.7, level: 1, turn: 'text' }, undefined, 'none', 5]);
const sj = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'shapes', shape: { kind: 'dragon', size: 9, level: 7, turn: 'sideways' }, shape2: 'x', links: 'wiggle', link: 12 }] });
assert.deepStrictEqual(sj.bands[0].shape, { kind: 'circle', size: 1, level: 1, turn: 'text' });
assert.ok(!('shape2' in sj.bands[0]) && sj.bands[0].links === 'none' && sj.bands[0].link === 5);
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(sj))), sj);
const sp2 = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'shapes', shape: { kind: 'fleur', size: 0.9, level: 2, turn: 'alt' }, shape2: { kind: 'cross', size: 0.4, level: 1, turn: 'upright' }, links: 'zigzag', link: 0 }] });
assert.deepStrictEqual(B.cleanSpec(sp2), sp2);
assert.deepStrictEqual(sp2.bands[0].shape2, { kind: 'cross', size: 0.4, level: 1, turn: 'upright' });
assert.strictEqual(B.cleanSpec({ ...ds, frieze: { el: 'shapes', bg: 3, fg: 1, fg2: 2 } }).frieze.el, 'rosette', 'no shapes frieze');
// shapes bands draw: direction, odd runs, divider, speed
assert.deepStrictEqual(['text', 'out', 'upright'].map(t => B.shapeTurn(t, -90, 0)), [0, 180, 90]);
assert.deepStrictEqual([0, 1, 2, 3].map(k => B.shapeTurn('alt', 0, k)), [0, 180, 0, 180]);
const shp = (o = {}) => B.cleanSpec({ ...ds, corner: 'block', bands: [{ ...ds.bands[0], el: 'shapes', w: 0.05, ...o }] });
const pairs = shp({ shape2: { kind: 'circle', size: 0.4, level: 1, turn: 'text' } });
assert.ok(B.borderSVG(pairs, pal, 'square', 700, 900, 300).svg.length > B.borderSVG(shp({ el: 'plain' }), pal, 'square', 700, 900, 300).svg.length, 'shapes draw');
// anything that alternates (a second shape, every other turned, a zigzag) repeats over 2 or 4 tiles
const fleurOf = (turn = 'text') => ({ kind: 'fleur', size: 0.9, level: 1, turn });
const tpOf = o => B.tilesPer(shp(o).bands[0]);
assert.deepStrictEqual([{}, { shape: fleurOf('alt') }, { links: 'zigzag' }, { shape2: fleurOf() }, { shape: fleurOf('alt'), shape2: fleurOf() }, { shape2: fleurOf('alt') }].map(tpOf), [1, 2, 2, 2, 4, 4]);
assert.strictEqual(tpOf({ shape: { ...B.SHAPE_BANDS[0].band.shape, turn: 'alt' } }), 1, 'a circle never turns');
// one side at a time, through a stub painter that draws each shape as one <s/>
const Qs = { cx: { idp: 't' }, paint: () => '<s/>', strand: () => '' }, allCut = [[-1, 1e4]];
const sideOf = (b, cuts) => B.motifRing('square', 700, 900, 20, 16, b, { fg: 'a', fg2: 'b', link: 'c' }, false, Qs, cuts, B.sideUnits('square', 700, 900, 20, 14.4));
const tilesIn = cuts => (sideOf(pairs.bands[0], cuts).match(/<use /g) || []).length;
assert.strictEqual(tilesIn([[], allCut, allCut, allCut]) % 2, 1, 'one run, centred on a tile: odd');
// the tiles along a side, each as its shape and turn (defs stripped), read the same from either end
const tileSeq = svg => svg.split('<g transform="translate(').slice(1).map(t => t.replace(/^[^>]*>/, '').replace(/<defs>.*?<\/defs>/g, ''));
for (const o of [{ shape: fleurOf('alt') }, { shape: fleurOf('alt'), shape2: fleurOf() }]) for (const sh of ['on', 'between']) for (const k of [0, 1, 2, 3]) {
  const cuts = [0, 1, 2, 3].map(j => (j === k ? [] : allCut)), seq = tileSeq(sideOf({ ...shp(o).bands[0], shift: sh }, cuts));
  assert.ok(seq.length > 3 && seq.join('|') === [...seq].reverse().join('|') && new Set(seq).size > 1, `every other turned, mirrored about the middle: ${sh}, side ${k}`);
}
// each shape's markup is drawn once and reused, so a band of tiny detailed shapes stays light
const tiny = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'shapes', w: 0.012, shape: { kind: 'circle', size: 0.3, level: 3, turn: 'text' }, links: 'diagonal', density: 1 }] });
const tinySVG = B.borderSVG(tiny, pal, 'pointed', 18.5 * 96, 13 * 96, 6.5 * 96, 1.5).svg;
assert.ok((tinySVG.match(/<[a-z]/g) || []).length < 15000, 'a worst-case shapes band stays under 15,000 elements');
assert.ok(B.dividerSVG(shp(), pal, 'band', 300).draw(0, 0, 400).length > B.dividerSVG(shp({ el: 'plain' }), pal, 'band', 300).draw(0, 0, 400).length, 'divider draws shapes');
assert.ok(B.busyness(B.cleanSpec({ ...ds, bands: [0, 1, 2].map(() => ({ ...ds.bands[0], el: 'shapes', w: 0.03, shape: { kind: 'star8', size: 1, level: 2, turn: 'text' } })) })).some(t => /detailed/.test(t)));
// links stay inside their tile and near the band's edges, and join tile to tile on the centreline
const xyOf = d => (d.match(/-?\d*\.?\d+/g) || []).map(Number);
for (const k of ['line', 'diagonal', 'zigzag']) for (const i of [0, 1]) {
  const n = xyOf(B.linkPath(k, 40, 20, i));
  for (let j = 0; j < n.length; j += 2) assert.ok(Math.abs(n[j]) <= 20 + 1e-9 && Math.abs(n[j + 1]) <= 0.38 * 20 + 1e-9, k + ' inside its tile');
  assert.ok(n[1] === 0 && n[n.length - 1] === 0, k + ' starts and ends on the centreline');
}
assert.strictEqual(B.linkPath('none', 40, 20, 0), '');
assert.notStrictEqual(B.linkPath('zigzag', 40, 20, 0), B.linkPath('zigzag', 40, 20, 1), 'zigzag alternates');
const lk = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'shapes', w: 0.05, links: 'diagonal' }] });
const svgL = B.borderSVG(lk, pal, 'square', 700, 900, 300).svg, svgN = B.borderSVG({ ...lk, bands: [{ ...lk.bands[0], links: 'none' }] }, pal, 'square', 700, 900, 300).svg;
assert.ok(svgL.includes(`stroke="${B.col(pal, 5)}"`) && svgL.length > svgN.length, 'links drawn in gold');
// ready-made shape patterns: eight, unique, already clean, and they draw
assert.strictEqual(B.SHAPE_BANDS.length, 8);
assert.strictEqual(new Set(B.SHAPE_BANDS.map(p => p.id)).size, 8);
for (const p of B.SHAPE_BANDS) {
  const sp = B.cleanSpec({ ...ds, bands: [{ ...ds.bands[0], el: 'shapes', ...p.band }] }), b = sp.bands[0];
  for (const k of Object.keys(p.band)) assert.deepStrictEqual(b[k], p.band[k], p.id + ' is clean');
  assert.ok(B.borderSVG(sp, pal, 'round', 700, 900, 300).svg.length > 0);
}
// ---------- symmetry part 3: twisted strands ----------
// strands bands: the field only on strands bands, cleaned and idempotent; no swag; no strands frieze
assert.ok(!('strand' in B.cleanSpec(ds).bands[0]), 'other bands gain nothing');
const stb = o => B.cleanSpec({ ...ds, corner: 'none', bands: [{ ...ds.bands[0], el: 'strands', w: 0.05, ...o }] });
assert.ok(B.PATH_ELEMENTS.includes('strands'));
assert.deepStrictEqual(stb().bands[0].strand, { n: 2, wave: 0.7, lobe: 0, loop: 0, look: 'smooth' }); // crossings come from the spacing
const sjk = stb({ strand: { n: 9.5, wave: 'x', cross: -2, lobe: 'x', loop: -1, look: 'chain' }, curve: 'swag' });
assert.deepStrictEqual(sjk.bands[0].strand, { n: 2, wave: 0.7, lobe: 0, loop: 0, look: 'smooth' });
assert.deepStrictEqual(stb({ strand: { n: 4, wave: 0.05, cross: 2.5, lobe: 0.3, loop: 1.6, look: 'rope' } }).bands[0].strand, { n: 4, wave: 0.1, lobe: 0.3, loop: 1.6, look: 'rope' }); // ranges only: the limits are for drawing
assert.strictEqual(stb({ strand: { n: 1, wave: 0.05, cross: 2, lobe: 0, loop: 0, look: 'smooth' } }).bands[0].strand.wave, 0.1, 'wave cleans up to 0.1');
assert.strictEqual(sjk.bands[0].curve, 'straight', 'strands never swag');
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(sjk))), sjk);
const { cross: _c, ...noCross } = B.STRAND;
assert.deepStrictEqual(stb({ strand: 'junk' }).bands[0].strand, noCross);
assert.strictEqual(B.cleanSpec({ ...ds, frieze: { el: 'strands', bg: 3, fg: 1, fg2: 2 } }).frieze.el, 'rosette', 'no strands frieze');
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
// a redraw through a crossing never reaches another crossing of its strand, where that strand may go under
{
  const L = B.strandLayout([[0, 0], [900, 0]], 40, { keyline: 1 }, 800, FS); // w = 0.05u, full outlines
  assert.ok(L.redraws.length > 20 && L.redraws.every(r => r.a < r.m && r.m < r.b && r.a2 <= r.a && r.b <= r.b2));
  assert.ok(L.redraws.every(r => r.pc.events.every(m => m === r.m || m < r.a || m > r.b)), 'redraws stop short of the next crossing');
}
// a strands band draws, on square and arched cards, and splits round a piece
const sb2 = stb();
for (const shape of ['square', 'pointed']) assert.ok(B.borderSVG(sb2, pal, shape, 700, 900, 300).svg.length > B.borderSVG(stb({ el: 'plain' }), pal, shape, 700, 900, 300).svg.length, 'strands draw ' + shape);
B.borderSVG(B.cleanSpec({ ...sb2, pieces: [{ kind: 'diamond', at: 'sides', size: 1, rot: 0, turn: 'text', cut: 'stop', pos: 0.9 }] }), pal, 'square', 700, 900, 300); // draws without throwing
const collars = (pos, loop) => { // gold collar discs at the band's cut ends, one per drawn run end beside a stop piece
  const sp = B.cleanSpec({ ...sb2, bands: sb2.bands.map(b => ({ ...b, loop })), pieces: [{ kind: 'diamond', at: 'sides', size: 1, rot: 0, turn: 'text', cut: 'stop', pos }] });
  return B.borderSVG(sp, pal, 'square', 700, 900, 300).svg.split(`r="${+(0.25 * sp.bands[0].w * 300).toFixed(2)}" fill="${pal.gold}"`).length - 1;
};
assert.ok(collars(0, 0) === 4 && collars(1, 0) === 2 && collars(-1, 0) === 2, 'a run too short to draw strands gets no collar or curls');
assert.ok(collars(0, 1) === 4 && collars(1, 1) === 4 && collars(-1, 1) === 4, 'with corner loops the run near a corner carries on round it');
assert.ok(B.busyness(B.cleanSpec({ ...ds, bands: [0, 1, 2].map(() => ({ ...ds.bands[0], el: 'strands', w: 0.03 })) })).some(t => /detailed/.test(t)));
// limits: no strands side by side, loops stay open, rope never bends tighter than it is thick
assert.deepStrictEqual(B.clampStrand(TW), TW, 'the twist is fine as it is');
assert.ok(B.clampStrand({ ...TW, wave: 0.8, cross: 3, lobe: 0.5 }).lobe < 0.5, 'the spike\'s ogee twist runs side by side');
assert.ok(B.clampStrand({ ...LO, loop: 1.05 }).loop < 1, 'a loop too small to stay open is dropped');
assert.ok(!B.strandCheck({ ...TW, wave: 0.1 }) && B.clampStrand({ ...TW, wave: 0.1 }).wave > 0.1, 'flat strands would lie side by side');
assert.ok(B.clampStrand({ ...TW, look: 'rope', cross: 8 }).cross < 8, 'rope can\'t bend that tight');
assert.strictEqual(B.strandCrossings(B.strandCurves(TW, 900, 40).lines, 0, 900).length, 26, 'two crossings per period, none doubled or dropped');
const rr = A.rng(7);
for (let k = 0; k < 25; k++) {
  const kr = [0, 0, 0.15, 0.45][k % 4];
  const t = B.clampStrand({ n: 1 + Math.floor(rr() * 4), wave: +(0.1 + 0.9 * rr()).toFixed(2), cross: 1 + Math.round(rr() * 28) / 4, lobe: +rr().toFixed(2), loop: +(2 * rr()).toFixed(2), look: rr() < 0.5 ? 'smooth' : 'rope' }, kr);
  assert.ok(B.strandCheck(t, kr), 'clamped settings pass ' + JSON.stringify(t));
  // side by side judged at P0 and at 1.5·P0, the longest drawn period (strandFault0 judges at 0.75·P0 of its cross);
  // strandCheck at those crosses would also judge side at 2·P0 and 3·P0, which never draw
  for (const cross of [t.cross * 0.75, t.cross / 2]) assert.ok(!B.strandFault0({ ...t, cross }, kr, true, false), 'not side by side at P0 or 1.5·P0 ' + JSON.stringify(t));
  assert.deepStrictEqual(B.clampStrand(t, kr), t, 'clamping is idempotent');
  if (!kr) alt(t);
}
// Complexity and Loops run over what can be drawn: each value with the most crossings (up to the set ones) it fits at;
// loop sizes that close up are skipped
{
  const reachOk = (t, key, kr = 0) => {
    const R = B.strandReach(t, key, kr), tag = key + ' ' + JSON.stringify(t);
    assert.ok(R.length >= 1 && R[0].v === 0 && R.every((e, k) => !k || e.v > R[k - 1].v), 'reach ascends from 0 ' + tag);
    for (const { v, cross } of R) {
      const o = { ...t, cross, [key]: v }, fits = c => { const p = { ...t, cross: c, [key]: v }; return JSON.stringify(B.clampStrand(p, kr)) === JSON.stringify(p); };
      assert.ok(cross <= t.cross, 'reach never adds crossings ' + tag);
      if (v || fits(cross)) assert.ok(fits(cross), 'drawn as listed ' + JSON.stringify(o));
      else for (let c = t.cross; c >= 1; c -= 0.25) assert.ok(!B.strandCheck({ ...t, cross: c, [key]: 0 }, kr), 'v = 0 listed at the set crossings only when nothing fits ' + tag); // fits(c) ⇔ the check passes
    }
    return R;
  };
  const tl = reachOk(TW, 'loop').map(e => e.v), tb = reachOk(TW, 'lobe').map(e => e.v);
  assert.ok(!tl.some(v => v > 0.75 && v < 1.6) && tl.some(v => v >= 1.6), 'loops skip the sizes that close up ' + tl);
  assert.ok(Math.max(...tb) >= 0.15 && Math.max(...tb) <= 0.3, 'the twist lobes only a little ' + tb);
  assert.ok(Math.max(...reachOk(PL, 'lobe').map(e => e.v)) >= 0.55, 'the plait lobes more');
  const rm = A.rng(11);
  for (let k = 0; k < 4; k++) { // a few, with crossings up to 5, to keep the run short
    const t = { n: 1 + Math.floor(rm() * 4), wave: +(0.1 + 0.9 * rm()).toFixed(2), cross: 1 + Math.round(rm() * 16) / 4, lobe: +rm().toFixed(2), loop: +(2 * rm()).toFixed(2), look: rm() < 0.5 ? 'smooth' : 'rope' };
    reachOk(t, k % 2 ? 'lobe' : 'loop', [0, 0, 0.15, 0.45][k]);
  }
  // the designer's ceiling: let go at 0.5@1.75 and the reach from the crossings the drag began with (3) is the same list,
  // big loops included, so the handle stays put; from the stored 1.75 the big loops would be gone
  const R3 = B.strandReach(TW, 'loop'), at = R3.find(e => e.v === 0.5);
  assert.deepStrictEqual(B.strandReach({ ...TW, loop: at.v, cross: 3 }, 'loop'), R3);
  assert.ok(at.cross < 3 && !B.strandReach({ ...TW, loop: at.v, cross: at.cross }, 'loop').some(e => e.v >= 1.6), 'without the ceiling, crossings ratchet down');
  // the other field held at its drawn value: big loops at 3 crossings, Crossings lowered to 1.5, Complexity still moves
  const big = { ...TW, loop: 1.8, cross: 1.5 };
  assert.strictEqual(B.strandReach(big, 'lobe').length, 1, 'held at the stored loop, nothing fits');
  assert.ok(B.strandReach({ ...big, loop: B.clampStrand(big).loop }, 'lobe').length > 1, 'held at the drawn loop, Complexity moves');
}
// cleaning keeps a value past the limits as set; drawing applies them, so a slider dragged past a limit draws the limit
const og = { ...TW, wave: 0.8, cross: 3, lobe: 1 };
const { cross: _og, ...ogSet } = og;
assert.deepStrictEqual(stb({ strand: og }).bands[0].strand, ogSet, 'lobe 1 survives cleaning');
assert.notDeepStrictEqual(B.clampStrand(og), og);
const cc = { fg: '#3d7a56', fg2: '#dc7444', paper: '#ffffff', gold: '#c4963e', ink: '#2a2521' };
assert.strictEqual(B.strandsSVG([[0, 50], [600, 50]], 20, cc, ds.fx, 300, 't', og), B.strandsSVG([[0, 50], [600, 50]], 20, cc, ds.fx, 300, 't', B.clampStrand(og, Math.round(0.005 * 300 / 20 * 20) / 20)));
// the narrowest band with full outlines: inside the band, and within the limits for its outline
{
  const s0 = B.cleanSpec({ ...ds, fx: { ...ds.fx, keyline: 1 }, bands: [{ ...ds.bands[0], el: 'strands', w: 0.012, strand: FS }] });
  B.borderSVG(s0, pal, 'round', 700, 900, 300); // draws without throwing
  assert.ok(B.strandCheck(B.clampStrand(FS, 0.4), 0.4), 'narrowest band with outlines stays within the limits');
}
// strands on the grid: a ladder of spacings, the limits step along it, never off it, at every allowed spacing
const sB = o => ({ el: 'strands', w: B.SCALE.bands[4], strand: TW, space: 1.5, ...o });
assert.deepStrictEqual(B.strandLadder(sB()).map(e => e.space), [1.5, 2, 3, 4, 6, 8]);
assert.strictEqual(B.strandLadder(sB())[0].cross, 3.33);
// no ladder: crosses still clamp to 1-8 first, as before (unclamped, 0.5 would draw at 0.5)
for (const [c, d] of [[0.5, 1], [20, 8]]) assert.deepStrictEqual(B.clampStrand({ ...TW, cross: c }), B.clampStrand({ ...TW, cross: d }), 'no ladder: crosses still clamp to 1-8');
assert.deepStrictEqual(B.strandReach({ ...TW, cross: 0.5 }, 'loop'), B.strandReach({ ...TW, cross: 1 }, 'loop'), 'no ladder: reach starts from 1 at most');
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
const tinyFit = B.strandFit(sB({ w: B.SCALE.bands[0], strand: B.STRAND_BANDS.find(p => p.id === 'loops').strand, space: 0.25 }), 0.4);
assert.ok(B.strandLadder(sB({ w: B.SCALE.bands[0], space: 0.25 })).some(e => e.space === tinyFit.space));
// ready-made patterns on the designer's band (s5) draw as set
for (const p of B.STRAND_BANDS) {
  const b = { el: 'strands', w: B.SCALE.bands[5], strand: p.strand, space: B.spaceForCross(B.SCALE.bands[5], p.strand.cross) }, f = B.strandFit(b, 0.05);
  assert.deepStrictEqual([f.space, f.t.n, f.t.wave, f.t.lobe, f.t.loop], [b.space, p.strand.n, p.strand.wave, p.strand.lobe, p.strand.loop], p.id + ' draws as set');
}
// every step Complexity and Loops store (the designer's reachFor, ladder spacings 6 and 8 included) survives cleaning
// and draws as stored
for (const p of B.STRAND_BANDS) for (const w of [B.SCALE.bands[0], B.SCALE.bands[5], B.SCALE.bands[6]]) for (const key of ['lobe', 'loop']) {
  const kr = 0.05, other = key === 'lobe' ? 'loop' : 'lobe', { cross, ...st } = p.strand, b = { el: 'strands', w, strand: st, space: B.spaceForCross(w, cross) };
  const L = B.strandLadder(b), t = { ...st, cross: L[0].cross, [other]: B.strandFit(b, kr).t[other] };
  for (const r of B.strandReach(t, key, kr, L.map(e => e.cross))) {
    const space = L.find(e => e.cross === r.cross).space, tag = `${p.id} w ${w} ${key} ${r.v} space ${space}`;
    const c = B.cleanSpec({ ...ds, bands: [{ ...b, space, strand: { ...st, [other]: t[other], [key]: r.v } }] }).bands[0], f = B.strandFit(c, kr);
    assert.strictEqual(c.space, space, 'stored spacing survives cleaning: ' + tag);
    assert.deepStrictEqual([f.space, f.t[key]], [space, r.v], 'draws as stored: ' + tag);
  }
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
// ready-made strand patterns: seven, unique, already within the limits, alternating, and they draw
assert.strictEqual(B.STRAND_BANDS.length, 7);
assert.strictEqual(new Set(B.STRAND_BANDS.map(p => p.id)).size, 7);
for (const p of B.STRAND_BANDS) {
  const { cross, ...set } = p.strand;
  assert.deepStrictEqual(stb({ strand: p.strand }).bands[0].strand, set, p.id + ' is clean');
  assert.deepStrictEqual(B.clampStrand(p.strand), p.strand, p.id + ' is within the limits');
  alt(p.strand);
}
assert.ok(B.STRAND_BANDS.find(p => p.id === 'loops').strand.loop > 1, 'Loops really loops');
assert.ok(B.STRAND_BANDS.find(p => p.id === 'ogee').strand.lobe >= 0.15, 'Ogee twist is really lobed');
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
// spec v2: tile bands carry a spacing and a shift, derived for old specs, kept as set when valid
const v1spec = B.defaultSpec(); v1spec.v = 1; for (const b of v1spec.bands) { delete b.space; delete b.shift; }
const v2 = B.cleanSpec(v1spec);
assert.strictEqual(v2.v, 2);
assert.deepStrictEqual(v2.bands.map(b => [b.space, b.shift]), [[0.5, 'on'], [1, 'between'], [0.5, 'on']]);
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(v2))), v2, 'idempotent');
const junkSp = B.cleanSpec({ ...B.defaultSpec(), bands: [{ ...B.defaultSpec().bands[0], space: 'x', shift: 7 }] });
assert.deepStrictEqual([junkSp.bands[0].space, junkSp.bands[0].shift], [0.5, 'on']);
const kept = B.cleanSpec({ ...B.defaultSpec(), bands: [{ ...B.defaultSpec().bands[0], space: 3, shift: 'between' }] });
assert.deepStrictEqual([kept.bands[0].space, kept.bands[0].shift], [3, 'between']);
// path bands: a spacing (not rope), a shift and a path spacing, worked out from how they drew; kept as set when valid
const pb = o => ({ el: 'plain', w: B.SCALE.bands[4], bg: 0, fg: 1, fg2: 2, ...o });
const pv = B.cleanSpec({ ...ds, bands: [pb({ el: 'rope', curve: 'swag', period: 2.6 }), pb({ el: 'plait' }), pb({ el: 'scroll', density: 0.5 }), pb({ el: 'strands', strand: { ...B.STRAND, cross: 3 } })] });
assert.deepStrictEqual(pv.bands.map(b => [b.space, b.shift, b.pathSpace]), [[undefined, 'on', 3], [2, 'between', 3], [3, 'on', 3], [1.5, 'between', 3]]);
assert.ok(!('space' in pv.bands[0]), 'rope bars follow its thickness');
assert.deepStrictEqual(B.cleanSpec(JSON.parse(JSON.stringify(pv))), pv, 'idempotent');
const pj = B.cleanSpec({ ...ds, bands: [pb({ el: 'rope', space: 1, shift: 7, pathSpace: 5 }), pb({ el: 'strands', space: 'x', shift: 'between', pathSpace: 6 })] });
assert.deepStrictEqual(pj.bands.map(b => [b.space, b.shift, b.pathSpace]), [[undefined, 'on', 3], [1.5, 'between', 6]]);
assert.ok(!('shift' in B.cleanSpec({ ...ds, bands: [pb({ shift: 'on' })] }).bands[0]), 'plain bands carry no shift');
// the designer's strand presets: a spacing from the pattern's crossings at the band's width, and no stored crossings
for (const p of B.STRAND_BANDS) for (const w of [B.SCALE.bands[2], B.SCALE.bands[5]]) {
  const s = B.cleanSpec({ ...ds, bands: [pb({ el: 'strands', w, strand: p.strand, space: B.spaceForCross(w, p.strand.cross) })] }).bands[0];
  assert.ok(B.SPACES.includes(s.space) && !('cross' in s.strand), p.id);
}
assert.strictEqual(B.drawnPath({ el: 'rope', w: 0.09, pathSpace: 1 }, 14.4, 0.09 * 300), 3, 'a path never draws tighter than 1.5 band widths'); // 3 × 14.4 ≥ 1.5 × 27
assert.deepStrictEqual([0.5, 1.2, 5, 100].map(B.snapPath), [1, 1, 6, 12]);
const noGrid = B.cleanSpec({ ...B.defaultSpec(), bands: ['plain', 'rope', 'strands'].map(el => ({ ...B.defaultSpec().bands[0], el, space: 1, shift: 'on' })) });
assert.ok(!('space' in noGrid.bands[0]) && !('shift' in noGrid.bands[0]) && !('space' in noGrid.bands[1]) && noGrid.bands[1].shift === 'on' && noGrid.bands[2].space === 1, 'plain carries nothing, rope no spacing');
assert.ok(B.BUILTIN.every(e => e.spec.bands.every(b => !B.onGrid(b) || (B.SPACES.includes(b.space) && ['on', 'between'].includes(b.shift)))));
// every tile on every band sits on the quarter-unit grid through the middle of each side, at either Width
const centres = (svg, rot) => [...svg.matchAll(new RegExp(`translate\\(([-\\d.]+) ([-\\d.]+)\\) rotate\\(${rot}\\)`, 'g'))].map(m => [+m[1], +m[2]]);
for (const width of [1, 1.5]) for (const full of [B.cleanSpec(B.defaultSpec()), ...B.BUILTIN.map(e => e.spec)]) {
  const spec = { ...full, bands: full.bands.filter(B.onGrid) }; // rope bars and vine leaves carry their own rotate()
  const U = B.borderUnits(spec, 'square', 700, 900, 300, width)[1].unit, svg = B.borderSVG(spec, pal, 'square', 700, 900, 300, width).svg;
  const xs = centres(svg, 0).filter(([x]) => Math.abs(x - 350) <= 150);
  assert.ok(xs.length > 3);
  for (const [x] of xs) {
    const q = (x - 350) / (U / 4);
    assert.ok(Math.abs(q - Math.round(q)) * U / 4 <= 1, `on the grid within 1 px at width ${width}`);
  }
}
// each side is symmetric about its middle, On and Between, also for alternating shapes
const Qr = { cx: { idp: 'r' }, paint: () => '<s/>', strand: () => '' }, uS = B.sideUnits('square', 700, 900, 20, 14.4);
const ringX = (b, cuts = [[], [], [], []]) => centres(B.motifRing('square', 700, 900, 20, 16, b, { fg: 'a', fg2: 'b', link: 'c' }, false, Qr, cuts, uS), 0).map(([x]) => x).sort((p, q) => p - q);
const dotsB = shift => ({ ...B.cleanSpec(B.defaultSpec()).bands[0], space: 1, shift });
for (const b of [dotsB('on'), dotsB('between'), { ...B.cleanSpec(shp({ shape: fleurOf('alt'), shape2: fleurOf() })).bands[0], shift: 'between' }]) {
  const xs = ringX(b);
  assert.ok(xs.length > 3 && xs.every((x, i) => Math.abs(x + xs[xs.length - 1 - i] - 700) < 0.02), 'symmetric about the middle: ' + b.shift);
}
assert.ok(ringX(dotsB('on')).some(x => Math.abs(x - 350) < 0.02) && !ringX(dotsB('between')).some(x => Math.abs(x - 350) < 0.02), 'On sits on the middle, Between beside it');
assert.ok(ringX(dotsB('between')).some(x => Math.abs(x - 350 - uS[1].unit / 2) < 0.02), 'Between moves half the spacing');
// a piece's cut leaves the other tiles where they were
const cutX = ringX(dotsB('on'), [[], [[200, 300]], [], []]), wholeX = ringX(dotsB('on'));
assert.ok(cutX.length < wholeX.length && cutX.every(x => wholeX.some(y => Math.abs(x - y) < 0.02)), 'bands keep the grid through a piece');
// a band with no space (switched from a path element in the designer) draws at its natural spacing
const bareB = { ...dotsB('on') }; delete bareB.space;
assert.deepStrictEqual(ringX(bareB), ringX({ ...bareB, space: B.naturalSpace(bareB) }));
// arched tops line up by angle: two bands at the same spacing put their tiles on the same spokes
const archSp = B.cleanSpec({ ...B.defaultSpec(), corner: 'none', bands: [B.SCALE.bands[2], B.SCALE.bands[4]].map(w => ({ ...B.defaultSpec().bands[0], el: 'dots', w, space: 1, shift: 'on' })) });
const spokes = [...B.borderSVG(archSp, pal, 'round', 700, 900, 300).svg.matchAll(/translate\(([-\d.]+) ([-\d.]+)\) rotate/g)].map(m => [+m[1], +m[2]])
  .filter(([, y]) => y < 340).map(([x, y]) => [Math.hypot(x - 350, y - 350), Math.atan2(y - 350, x - 350) * 180 / Math.PI]).filter(([, a]) => a > -150 && a < -30);
const rMax = Math.max(...spokes.map(([r]) => r)), rMin = Math.min(...spokes.map(([r]) => r));
const outerA = spokes.filter(([r]) => r > rMax - 5).map(([, a]) => a), innerA = spokes.filter(([r]) => r < rMin + 5).map(([, a]) => a);
assert.ok(outerA.length > 3 && outerA.every(a => innerA.some(b => Math.abs(a - b) < 0.5)), 'same spokes on a round arch');
for (const shape of ['pointed', 'segmental']) assert.ok(B.borderSVG(archSp, pal, shape, 700, 900, 300).svg.length > 0);
// a piece slides in half-unit steps from the middle, so it lines up with the bands
const onGridSpec = B.cleanSpec({ ...B.defaultSpec(), pieces: [{ kind: 'diamond', at: 'sides', size: 1, pos: 0.37 }] });
const Uside = B.borderUnits(onGridSpec, 'square', 700, 900, 300)[0].unit;
for (const p of B.piecePlaces(onGridSpec, 'square', 700, 900, 300)) {
  const q = (p.y - 450) / (Uside / 2);
  assert.ok(Math.abs(q - Math.round(q)) < 1e-6 && Math.round(q) !== 0, 'piece on a half-unit step');
}
// review fixes: Between changes what sits on the middle for bands that repeat over 2 or 4 tiles, and stays mirrored
const Qk = { cx: { idp: 'k' }, paint: (fn, k) => '<s ' + k + '/>', strand: (d, k) => '<p ' + d + '/>' };
const sideK = (b, k = 1) => B.motifRing('square', 700, 900, 20, 16, b, { fg: 'a', fg2: 'b', link: 'c' }, false, Qk, [0, 1, 2, 3].map(j => (j === k ? [] : [[-1, 1e4]])), uS);
const flor = { ...dotsB('on'), el: 'florets' };
for (const o of [flor, shp({ shape2: fleurOf() }).bands[0], shp({ links: 'zigzag' }).bands[0], shp({ shape: fleurOf('alt') }).bands[0], shp({ shape: fleurOf('alt'), shape2: fleurOf() }).bands[0], shp({ shape2: fleurOf('alt') }).bands[0]]) {
  assert.notStrictEqual(sideK({ ...o, shift: 'on' }), sideK({ ...o, shift: 'between' }), 'Between differs from On: ' + o.el + ' ' + B.tilesPer(o));
  for (const sh of ['on', 'between']) { // links go down in their own pass first: each pass mirrors on its own
    const seq = tileSeq(sideK({ ...o, shift: sh })), passes = [seq.filter(x => x.startsWith('<p')), seq.filter(x => !x.startsWith('<p'))];
    for (const ps of passes) assert.ok(ps.join('|') === [...ps].reverse().join('|'), `mirrored: ${o.el} q${B.tilesPer(o)} ${sh}`);
  }
}
// neighbouring tiles touch across the eased stretch, so joined patterns (meander, links) don't break near the corners
for (const [a, b, mid, t, off] of [[0, 103, 51.5, 10, 0], [8, 641, 330, 14.3, 0.5], [0, 600, 287, 23, 1]]) {
  const g = B.tileGrid(a, b, mid, t, off);
  for (let i = 1; i < g.length; i++) assert.ok(Math.abs(g[i - 1].s + g[i - 1].L / 2 - (g[i].s - g[i].L / 2)) < 1e-9, 'tiles touch');
}
// one band draws at one spacing on every side, whatever each side's stretch
const close = B.cleanSpec({ ...B.defaultSpec(), corner: 'none', bands: [{ ...B.defaultSpec().bands[0], el: 'dots', w: B.SCALE.bands[2], space: 0.25 }] });
const svgC = B.borderSVG(close, pal, 'round', 700, 900, 300).svg, pitch = rot => { const xs = centres(svgC, rot).map(([x, y]) => (rot === 0 || rot === 180 ? x : y)).sort((p, q) => p - q); return xs[Math.floor(xs.length / 2) + 1] - xs[Math.floor(xs.length / 2)]; };
assert.ok(Math.abs(pitch(-90) - pitch(180)) < 0.5, 'same spacing on the sides and the bottom');
// no pattern overlaps itself at any width and size, two alternating shapes included
for (const w of B.SCALE.bands) for (const size of [0.3, 0.7, 1]) for (const o of [{}, { shape2: { kind: 'circle', size } }, { shape: { kind: 'fleur', size, level: 1, turn: 'alt' }, shape2: { kind: 'circle', size } }]) {
  const b = { el: 'shapes', w, density: 0.5, space: 0.25, links: 'none', shape: { kind: 'circle', size, level: 1, turn: 'text' }, ...o }, U = B.SCALE.unit * 300;
  assert.ok(B.drawnSpace(b, U, w * 300) * U / B.tilesPer(b) >= B.minTile(b) * w * 300 - 1e-9, `no overlap at w ${w} size ${size} q ${B.tilesPer(b)}`);
}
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
// end to end: the rope swag's studs on the top side sit on the quarter-unit grid, at either Width, through the stretch
// that doesn't ease into the corners (the last 3 periods at each end)
for (const width of [1, 1.5]) {
  const rs = B.BUILTIN.find(e => e.id === 'rope-swag').spec, units = B.borderUnits(rs, 'square', 700, 900, 300, width), U = units[1].unit, rb = rs.bands[1];
  const g = B.sideGrid(B.sides('square', 700, 900, (B.SCALE.margin + rs.bands[0].w + rb.w / 2) * 300 * width)[1], 1, 'square', units), t = B.drawnPath(rb, units[0].p, rb.w * 300 * width) * g.U;
  const studs = [...B.borderSVG({ ...rs, corner: 'none' }, pal, 'square', 700, 900, 300, width).svg.matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\)">/g)].map(m => [+m[1], +m[2]]).filter(([x, y]) => Math.abs(x - 350) <= g.len / 2 - 3 * t && y < 80);
  assert.ok(studs.length >= 2 && studs.every(([x]) => { const q = (x - 350) / (U / 4); return Math.abs(q - Math.round(q)) * U / 4 <= 1; }), 'studs on the grid at width ' + width);
}
// end to end: Gilt plait's crossings on the top side (the middles of the short redrawn strands) sit a twelfth into each
// sixth of a repeat of its drawn spacing, from the side's middle, at either Width, away from the eased ends
for (const width of [1, 1.5]) {
  const gp = B.cleanSpec({ ...B.BUILTIN.find(e => e.id === 'gilt-plait').spec, corner: 'none' }), units = B.borderUnits(gp, 'square', 700, 900, 300, width), pb = gp.bands[1], w = pb.w * 300 * width;
  const g = B.sideGrid(B.sides('square', 700, 900, (B.SCALE.margin + gp.bands[0].w + pb.w / 2) * 300 * width)[1], 1, 'square', units);
  const t = B.pathChoices(pb, units[0].p, w, 300, gp.fx).rs * g.U, off = pb.shift === 'between' ? 0.5 : 0;
  const xs = [...B.borderSVG(gp, pal, 'square', 700, 900, 300, width).svg.matchAll(/<path d="M([^"]+)" fill="none" stroke="[^"]+" stroke-width="[\d.]+"\/>/g)].map(m => m[1].split('L').map(p => p.split(',').map(Number)))
    .filter(q => q.every(([, y]) => y < 120) && q.at(-1)[0] - q[0][0] < t).map(q => (q[0][0] + q.at(-1)[0]) / 2).filter(x => Math.abs(x - 350) <= g.len / 2 - 3 * t);
  assert.ok(xs.length > 20 && xs.every(x => { const q = 6 * ((x - 350) / t - off) - 0.5; return Math.abs(q - Math.round(q)) * t / 6 <= 1; }), 'plait crossings on the grid at width ' + width);
}
// a path frieze is on the bottom side's grid: a rope frieze's bars (Shift On) are centred half a bar off the middle, a
// whole number of bars of the bottom side's unit apart, away from the eased ends
{
  const fz = B.cleanSpec({ ...ds, frieze: { el: 'rope', bg: 3, fg: 1, fg2: 2 } }), o = B.borderSVG(fz, pal, 'square', 700, 900, 300), y = 900 - o.inset - o.bottom / 2;
  const units = B.borderUnits(fz, 'square', 700, 900, 300), line = [[o.inset, y], [700 - o.inset, y]], g = B.sideGrid(line, 3, 'square', units), w = B.SCALE.frieze * 0.86 * 300;
  const T = B.pathChoices({ el: 'rope', w: B.SCALE.frieze * 0.86, size: 0.7 }, units[3].p, w, 300, fz.fx).rs * g.U, mx = o.inset + g.mid;
  const bars = [...o.svg.matchAll(/translate\(([\d.]+) ([\d.]+)\) rotate/g)].map(m => [+m[1], +m[2]]).filter(([x, yy]) => Math.abs(yy - y) < 0.5 && Math.abs(x - mx) <= g.len / 2 - 3 * T);
  assert.ok(bars.length > 10 && bars.every(([x]) => { const q = (x - mx) / T - 0.5; return Math.abs(q - Math.round(q)) * T <= 1; }), 'rope frieze bars on the bottom side\'s grid');
}
// arched tops: path bands at two insets hold the same number of units on the arch, so they line up by angle
const uA = B.sideUnits('round', 700, 900, 30, 14.4), gA = B.sideGrid(B.sides('round', 700, 900, 20)[1], 1, 'round', uA), gB = B.sideGrid(B.sides('round', 700, 900, 40)[1], 1, 'round', uA);
assert.ok(Math.abs(gA.len / gA.U - gB.len / gB.U) < 1e-9);
for (const shape of ['round', 'pointed', 'segmental']) for (const el of ['rope', 'plait', 'scroll', 'strands'])
  B.borderSVG(B.cleanSpec({ ...ds, corner: 'none', bands: [pb({ el, w: B.SCALE.bands[0], curve: 'wave', amp: 0.2 }), pb({ el, w: B.SCALE.bands[5], curve: el === 'rope' ? 'swag' : 'wave', amp: 0.2 })] }), pal, shape, 700, 900, 300); // draws
// old fields migrate and go
const old = B.cleanSpec({ ...ds, bands: [pb({ el: 'rope', curve: 'wave', period: 2.6 }), pb({ el: 'strands', strand: { ...B.STRAND, cross: 3 } })] });
assert.ok(old.bands.every(b => !('period' in b)) && !('cross' in old.bands[1].strand) && old.bands[0].pathSpace === 3 && old.bands[1].space === 1.5);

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
  const BEFORE = [[3529511372,3255770294,3297537402],[2282200370,3308680373,1315186218],[4102515832,3155236130,1691606571],[3343522522,28586876,3290918036],[1509848104,3177940808,949950331],[3200361013,191678369,133243255],[3444450784,1408320158,2817582451],[2728920447,744687078,2348055261],[1542532759,228464275,3853552125],[3349464832,2637152541,3916803812],[3719237674,2861756129,1667110136],[3072230134,1823306111,435647736]];
  const specs = [...B.BUILTIN.map(e => e.spec), ...[0, 1, 2, 3, 4, 5, 6, 7].map(s => B.cleanSpec(B.genBorder(s, 0.8, pal)))];
  const off = sp => ({ ...sp, bands: sp.bands.map(b => ('loop' in b ? { ...b, loop: 0 } : b)) });
  specs.forEach((sp, i) => ['square', 'round', 'segmental'].forEach((sh, j) =>
    assert.strictEqual(h(B.borderSVG(off(sp), pal, sh, 700, 900, 300).svg), BEFORE[i][j], `loop 0 unchanged: spec ${i} ${sh}`)));
}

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
  const kindsSeen = new Set();
  for (const el of B.PATH_ELEMENTS) for (const curve of el === 'strands' ? ['straight', 'wave'] : ['straight', 'wave', 'swag'])
    for (const shape of ['square', 'round', 'pointed', 'segmental']) for (const loop of [1, 2]) {
      const { r, w, b } = ring(el, curve, shape, loop), p = r.pts, tag = `${el} ${curve} ${shape} ${loop}`;
      assert.ok(p.every((q, k) => !k || Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]) <= 2.01), `${tag}: no gaps`);
      assert.ok(Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 1e-6, `${tag}: closed`);
      if (curve !== 'swag') for (let k = 2; k < p.length; k++) { // swag has cusps by design, and a pointed arch its apex
        if (shape === 'pointed' && Math.abs(p[k - 1][0] - W / 2) < w && p[k - 1][1] < H / 2) continue;
        const a = Math.atan2(p[k - 1][1] - p[k - 2][1], p[k - 1][0] - p[k - 2][0]), z = Math.atan2(p[k][1] - p[k - 1][1], p[k][0] - p[k - 1][0]);
        assert.ok(Math.abs(Math.atan2(Math.sin(z - a), Math.cos(z - a))) < 0.35, `${tag}: smooth at ${k}`);
      }
      const whole = v => Math.abs(v - Math.round(v)) < 1e-6;
      for (const c of r.corners) { kindsSeen.add(c.kind); assert.ok(c.s1 <= c.x1 && c.x1 <= c.x2 && c.x2 <= c.s2, `${tag}: the crossing inside the corner's stretch`); }
      assert.ok(whole(r.ph.at(r.len) - r.ph.at(0)), `${tag}: whole round the ring`);
      for (const c of r.corners) if (c.kind !== 'join') {
        const pace = (r.ph.at(c.s2) - r.ph.at(c.s1)) / ((c.s2 - c.s1) / r.ph.t);
        assert.ok(pace > 0.75 && pace < 1.35, `${tag}: pace at the ${c.kind} ${pace}`);
      }
      const rr = B.riderReach(b, w, B.pathChoices(b, B.borderUnits(B.cleanSpec({ bands: [b] }), shape, W, H, u)[0].p, w, u, B.defaultSpec().fx));
      assert.ok(p.every(([x, y]) => x >= rr - 1e-6 && y >= rr - 1e-6 && x <= W - rr + 1e-6 && y <= H - rr + 1e-6), `${tag}: inside the mat`);
      assert.strictEqual(r.corners.filter(c => c.kind === 'join').length, shape === 'round' || shape === 'pointed' ? 2 : 0, `${tag}: arches join at the springing`);
    }
  assert.ok(kindsSeen.has('loop'), 'some corners loop');
  // outermost band with only the margin outside: falls back, never breaks
  const tight = ring('rope', 'straight', 'square', 2, [{ el: 'rope', w: 0.068, loop: 2 }]);
  assert.ok(tight.r.corners.every(c => c.kind !== 'knot'), 'no room for a knot on the outermost band');
  const tr = B.riderReach(tight.b, tight.w, {});
  assert.ok(tight.r.pts.every(([x, y]) => x >= tr - 1e-6 && y >= tr - 1e-6));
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
    if (B.PATH_ELEMENTS.includes(b.el)) { const ch = B.pathChoices(b, units[0].p, w, u, sp.fx), rr = B.riderReach(b, w, ch); assert.ok(B.ringPath(b, shape, W, H, d + w / 2, w, units, ch).pts.every(([x, y]) => x >= rr - 1e-6 && y >= rr - 1e-6 && x <= W - rr + 1e-6 && y <= H - rr + 1e-6), `seed ${s} ${shape}`); }
    d += w;
  }
}

// corner loops: drawing
{
  const pal = A.PALETTES.chromolith, W = 700, H = 900, u = 300, mk = (loop, extra = {}) => B.cleanSpec({ corner: 'none', bands: [{ el: 'dots', w: 0.048 }, { el: 'strands', w: 0.068, loop }, { el: 'beads', w: 0.024 }], ...extra });
  const svg = sp => B.borderSVG(sp, pal, 'square', W, H, u).svg;
  // corners that really loop (a band without room bends instead, with no crossing to redraw)
  const loops = sp => { const units = B.borderUnits(sp, 'square', W, H, u); let d = B.SCALE.margin * u, n = 0;
    for (const b of sp.bands) { const w = b.w * u; if (B.PATH_ELEMENTS.includes(b.el) && b.loop) n += B.ringPath(b, 'square', W, H, d + w / 2, w, units, B.pathChoices(b, units[0].p, w, u, sp.fx)).corners.filter(c => c.kind === 'loop' || c.kind === 'knot').length; d += w; }
    return n; };
  const clips = s => (s.match(/<clipPath/g) || []).length;
  const on = svg(mk(1)), off = svg(mk(0));
  assert.notStrictEqual(on, off, 'looping draws differently');
  assert.ok(loops(mk(1)) === 4 && clips(on) === 4, 'one crossing redraw per corner');
  const ring = B.ringPath(mk(1).bands[1], 'square', W, H, B.SCALE.margin * u + (0.048 + 0.034) * u, 0.068 * u, B.borderUnits(mk(1), 'square', W, H, u), B.pathChoices(mk(1).bands[1], B.borderUnits(mk(1), 'square', W, H, u)[0].p, 0.068 * u, u, mk(1).fx));
  const bl = ring.corners[3].at;
  assert.ok(Math.hypot(ring.pts[0][0] - bl[0], ring.pts[0][1] - bl[1]) < 1e-6, 'the seam sits at the bottom-left crossing');
  const sw = B.cleanSpec({ corner: 'none', bands: [{ el: 'dots', w: 0.034 }, { el: 'rope', w: 0.068, curve: 'swag', amp: 0.2, loop: 1 }] }), sw0 = { ...sw, bands: sw.bands.map(b => (b.el === 'rope' ? { ...b, loop: 0 } : b)) };
  const studs = s => { // studs: a translate with no rotate; paint's keyline copies sit within a pixel, so count places
    const at = [...s.matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\)">/g)].map(m => [+m[1], +m[2]]), out = [];
    for (const p of at) if (!out.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.5)) out.push(p);
    return out.length; };
  assert.strictEqual(studs(svg(sw0)) - studs(svg(sw)), 8, 'swag drops the two cusp studs at each corner');
  // the loop lies over the rules: the first crossing redraw comes after the innermost rule ring
  const inner = A.pathD(A.outlinePts('square', W, H, B.SCALE.margin * u + (0.048 + 0.068 + 0.024) * u));
  assert.ok(on.indexOf('<clipPath') > on.lastIndexOf(inner), 'loops above the rules');
  // a stop-and-curl piece near a corner still cuts the ring and keeps its collar
  const cut = svg(mk(1, { pieces: [{ kind: 'boss', at: 'sides', pos: 0.9, size: 1, cut: 'stop' }] })), cut0 = svg(mk(0, { pieces: [{ kind: 'boss', at: 'sides', pos: 0.9, size: 1, cut: 'stop' }] }));
  assert.ok(cut !== on && cut !== cut0, 'a cut ring draws');
  const collars = s => (s.match(/<g transform="translate\([^)]*\)"><circle/g) || []).length;
  assert.strictEqual(collars(cut), collars(cut0), 'cut ends keep their collars');
  // two path bands both loop, each over the bands outside it
  const two = B.cleanSpec({ corner: 'block', bands: [{ el: 'dots', w: 0.024 }, { el: 'rope', w: 0.048, loop: 1 }, { el: 'plait', w: 0.068, loop: 1 }] });
  assert.strictEqual(clips(svg(two)), loops(two));
  assert.ok(loops(two) >= 4, 'the inner band loops');
}

// corner loops: the designer offers Corners: Off · Loop · Knot on path bands
{
  const src = require('fs').readFileSync(__dirname + '/designer.js', 'utf8');
  assert.ok(/'loop'.*\[\['0', 'Off'\], \['1', 'Loop'\], \['2', 'Knot'\]\]/.test(src), 'designer has Corners: Off · Loop · Knot');
}
console.log('ok');
