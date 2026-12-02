'use strict';
// The border designer: a full view over the desk. It edits state.border.spec through commit(), so undo covers it.
const dsec = $('#designer'), dview = $('#dview'), dPaper = $('#dpaper');
let dFace = '', dFaceW = 0, dFaceH = 0, dCrop = null, dTok = 0, dSettle = 0;
let dReach = null, dLadder = null; // Complexity or Loops reach and the spacings it runs over, kept for one drag
// { band, space, sig }: the spacing Complexity and Loops started from on this band, kept while the strand stays as they
// left it (sig), so letting go and dragging again uses the same reach: no jump, and spacing doesn't ratchet wider
let dCeil = null;
let dOpen = false, dSnap = null, dWhich = 'side', dVB = null, dRaf = 0, dStep = -1, dSeed0 = 0, dEdited = false, dBand = 0, dDirty = true;

const dSheet = () => geometry().sheets.find(s => s.page === dWhich);
// inset of the border and the frieze height, in face px
function dMeasure(s) {
  const u = s.u * PX, b = state.border, sp = b.spec, S = Border.SCALE;
  return { u, I: (S.margin + sp.bands.reduce((a, x) => a + x.w, 0) * b.width) * u, fb: sp.frieze ? S.frieze * u * b.width : 0 };
}

function drawDesigner() {
  dRaf = 0;
  if (!dOpen) return;
  const s = dSheet(), face = faceSVG(s, state.border.spec, palOf());
  const arches = face.single ? face.boxes.map(b => `<g transform="translate(${f2(b.x)} ${f2(b.y)})">${b.svg}</g>`).join('') : '';
  dFace = face.svg + arches + face.top; dFaceW = face.W; dFaceH = face.H;
  dPaper.style.background = state.paper.color;
  if (!dVB) { dCrop = null; dPaper.replaceChildren(); dZoomTo('whole'); }
  dRaster();
  dSideSync();
  if (dDirty) dBuildControls(); else dNotes();
}
// rebuild = false while a slider is being dragged, so the controls stay put under the pointer
function redrawDesigner(rebuild = true) { if (rebuild) dDirty = true; if (dOpen && !dRaf) dRaf = requestAnimationFrame(drawDesigner); }

// ---------- the picture: the border as an <img> of the view plus a margin, drawn at the current zoom ----------
// It swaps in once it has loaded, so the old picture stays up meanwhile, and a picture overtaken by a newer one is dropped.
function dRaster() {
  const s = dview.clientWidth / dVB.w, x0 = Math.max(0, dVB.x - dVB.w), y0 = Math.max(0, dVB.y - dVB.h), x1 = Math.min(dFaceW, dVB.x + 2 * dVB.w), y1 = Math.min(dFaceH, dVB.y + 2 * dVB.h);
  if (!(s > 0) || x1 <= x0 || y1 <= y0) return; // hidden, or panned right off the card
  const R = { x: x0, y: y0, w: x1 - x0, h: y1 - y0, s }, tok = ++dTok, img = new Image();
  const url = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${f2(R.w)}" height="${f2(R.h)}" viewBox="${f2(R.x)} ${f2(R.y)} ${f2(R.w)} ${f2(R.h)}">${dFace}</svg>`], { type: 'image/svg+xml' }));
  img.alt = ''; img.draggable = false; img.width = R.w * s; img.height = R.h * s; img.src = url;
  img.decode().catch(() => {}).then(() => {
    URL.revokeObjectURL(url);
    if (tok !== dTok || !dOpen) return;
    dPaper.replaceChildren(img);
    dCrop = R;
    dApplyVB();
  });
}

// ---------- pan and zoom: dVB is the box of the card in view, in face px; the picture follows it by a CSS transform ----------
function dApplyVB() {
  const s = dview.clientWidth / dVB.w, c = dCrop;
  if (c) dPaper.style.transform = `translate(${f2((c.x - dVB.x) * s)}px, ${f2((c.y - dVB.y) * s)}px) scale(${s / c.s})`;
  clearTimeout(dSettle);
  dSettle = setTimeout(() => { // once the view rests, redraw if the zoom changed or the view left the picture
    if (!dOpen || !c || c !== dCrop) return;
    const vx0 = Math.max(0, dVB.x), vy0 = Math.max(0, dVB.y), vx1 = Math.min(dFaceW, dVB.x + dVB.w), vy1 = Math.min(dFaceH, dVB.y + dVB.h), e = 0.5;
    if (Math.abs(s / c.s - 1) > 0.01 || vx0 < c.x - e || vy0 < c.y - e || vx1 > c.x + c.w + e || vy1 > c.y + c.h + e) dRaster();
  }, 150);
}
function dSetVB(x, y, w, h) { // grow the box to the canvas's proportions, so what you frame is what you see
  const r = dview.clientWidth / dview.clientHeight || 1;
  if (w / h < r) { const nw = h * r; x -= (nw - w) / 2; w = nw; } else { const nh = w / r; y -= (nh - h) / 2; h = nh; }
  dVB = { x, y, w, h };
  dApplyVB();
}
function dZoomTo(k) {
  const s = dSheet(), e = EDGE * PX, W = s.cardW * PX - 2 * e, H = s.cardH * PX - 2 * e, { u, I, fb } = dMeasure(s), sp = state.border.spec;
  const bi = Math.min(dBand, sp.bands.length - 1), d0 = (Border.SCALE.margin + sp.bands.slice(0, bi).reduce((a, x) => a + x.w, 0) * state.border.width) * u, w = sp.bands[bi].w * state.border.width * u;
  const r = {
    whole: [0, 0, W, H], corner: [0, 0, 2.5 * I, 2.5 * I], side: [0, H / 2 - 1.5 * I, 2.5 * I, 3 * I],
    bottom: [W / 2 - 2.25 * (I + fb), H - 2 * (I + fb), 4.5 * (I + fb), 2 * (I + fb)], band: [W / 2 - 6 * w, d0 - 1.5 * w, 12 * w, 4 * w],
  }[k], m = k === 'whole' ? 0.04 : 0.08;
  dSetVB(r[0] - r[2] * m, r[1] - r[3] * m, r[2] * (1 + 2 * m), r[3] * (1 + 2 * m));
}
dview.addEventListener('wheel', e => {
  e.preventDefault();
  const k = Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 16 : 1), -60, 60) * 0.01), r = dview.getBoundingClientRect(), s = dVB.w / dview.clientWidth;
  const p = { x: dVB.x + (e.clientX - r.left) * s, y: dVB.y + (e.clientY - r.top) * s };
  if (dVB.w * k < 40 || dVB.w * k > 20000) return;
  dVB = { x: p.x - (p.x - dVB.x) * k, y: p.y - (p.y - dVB.y) * k, w: dVB.w * k, h: dVB.h * k };
  dApplyVB();
}, { passive: false });
dview.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  dview.setPointerCapture(e.pointerId);
  dview.classList.add('panning');
  let x = e.clientX, y = e.clientY;
  const move = m => { const k = dVB.w / dview.clientWidth; dVB.x -= (m.clientX - x) * k; dVB.y -= (m.clientY - y) * k; x = m.clientX; y = m.clientY; dApplyVB(); };
  const up = () => { dview.classList.remove('panning'); dview.removeEventListener('pointermove', move); dview.removeEventListener('pointerup', up); dview.removeEventListener('pointercancel', up); };
  dview.addEventListener('pointermove', move);
  dview.addEventListener('pointerup', up);
  dview.addEventListener('pointercancel', up);
});
dview.addEventListener('dblclick', () => dZoomTo('whole'));
$('#dZoom').addEventListener('click', e => { const b = e.target.closest('button'); if (b) dZoomTo(b.dataset.z); });
$('#dWhich').addEventListener('change', e => { dWhich = e.target.value; dVB = null; redrawDesigner(); });
addEventListener('resize', () => { if (dOpen && dVB) dSetVB(dVB.x, dVB.y, dVB.w, dVB.h); });

// ---------- starters: the ready-made borders, then generated ones ----------
function dStarter(i) {
  dStep = Math.max(0, i);
  if (dEdited) toast('Undo brings your border back.');
  dEdited = false;
  const B = Border.BUILTIN, b = state.border;
  if (dStep < B.length) applyBorder(B[dStep], 'builtin');
  else {
    b.seed = (dSeed0 + dStep - B.length) % 2 ** 31;
    Object.assign(b, { spec: genBorder(b.seed, b.richness, palOf()), origin: 'generated', name: '' });
    commit();
    syncControls();
  }
  redrawDesigner();
}
$('#dPrev').addEventListener('click', () => dStarter(dStep - 1));
$('#dNext').addEventListener('click', () => dStarter(dStep + 1));

// ---------- save under a name, or delete a saved border ----------
const dSaved = () => state.border.origin === 'saved' && library.find(e => e.name.toLowerCase() === state.border.name.toLowerCase());
function dSideSync() {
  if (document.activeElement !== $('#dName')) $('#dName').value = state.border.origin === 'saved' || state.border.origin === 'custom' ? state.border.name : '';
  $('#dDelete').hidden = !dSaved();
}
function dSave() {
  const name = $('#dName').value.trim().slice(0, 60);
  if (!name) { $('#dName').focus(); toast('Give the border a name to save it.'); return; }
  const old = library.find(e => e.name.toLowerCase() === name.toLowerCase()), spec = { ...structuredClone(state.border.spec), palette: state.border.palette, ...(state.border.palette === 'custom' ? { custom: structuredClone(state.border.custom) } : {}) };
  if (!old && library.length >= 100) { toast('You have 100 saved borders. Delete one to save another.'); return; }
  if (old) Object.assign(old, { name, spec });
  else library.push({ id: uid(), name, spec });
  saveLibrary();
  Object.assign(state.border, { spec: structuredClone(spec), origin: 'saved', name });
  commit();
  syncControls();
  dEdited = false;
  redrawDesigner();
  toast(`Saved “${name}”.`);
}
$('#dSave').addEventListener('click', dSave);
$('#dName').addEventListener('keydown', e => { if (e.key === 'Enter') dSave(); });
$('#dDelete').addEventListener('click', () => {
  const e = dSaved();
  if (!e) return;
  library.splice(library.indexOf(e), 1);
  saveLibrary();
  state.border.origin = 'custom';
  commit();
  syncControls();
  redrawDesigner();
  toast(`Deleted “${e.name}” from your borders.`);
});

// ---------- open and close ----------
function openDesigner() {
  endEdit();
  select(null);
  dSnap = structuredClone(state.border);
  dOpen = true; dStep = -1; dEdited = false; dSeed0 = state.border.seed + 1; dVB = null;
  dsec.hidden = false;
  dBand = 0;
  dDirty = true;
  drawDesigner();
}
function closeDesigner(keep) {
  if (!keep) { state.border = dSnap; commit(); }
  dOpen = false;
  dsec.hidden = true;
  if (location.hash === '#border') history.replaceState(null, '', location.pathname + location.search);
  dcTiles();
  syncControls();
  schedule();
}
$('#designBorder').addEventListener('click', openDesigner);
$('#dUse').addEventListener('click', () => closeDesigner(true));
$('#dCancel').addEventListener('click', () => closeDesigner(false));

// ---------- the controls: bands, colours, effects, corners and pieces, bottom, notes ----------
const dctl = $('#dcontrols'), dPreviews = new Map(), dOpenSecs = new Set(['Bands']);
let dAddKind = 'boss', dAddAt = 'sides';
const EL_NAMES = { plain: 'Plain', dots: 'Dots', beads: 'Beads', florets: 'Florets', rosette: 'Rosettes', meander: 'Key', chevron: 'Chevrons', twist: 'Twist', vine: 'Sprig', laurel: 'Laurel', checker: 'Checks', scallop: 'Scallops', rope: 'Rope', plait: 'Plait', scroll: 'Vine', shapes: 'Shapes', strands: 'Strands' };
const SLOT_NAMES = { '-1': 'None', 0: 'Main colour', 1: 'Second colour', 2: 'Accent', 3: 'Dark', 4: 'Light', 5: 'Gold', 9: 'Paper' };
const PLACE_NAMES = { sides: 'Sides', top: 'Top', bottom: 'Bottom' };
// a piece drawn small, in the widest band's colours, for the tiles
function dPieceThumb(kind) {
  const pal = palOf(), sp = state.border.spec, b = sp.bands.reduce((a, x) => (x.w > a.w ? x : a)), fx = { ...sp.fx, wobble: 0, grain: 0 };
  const c = { fg: Border.col(pal, b.fg), fg2: Border.col(pal, b.fg2), ink: pal.ink, gold: pal.gold };
  return svgImg(memo(dPreviews, JSON.stringify(['pc', kind, c, fx]), () => Border.pieceSVG(kind, 11, c, fx, 'p', 160, { level: 2, aspect: kind === 'diamond' ? 0.6 : 1 })), 26, 26, '-13 -13 26 26');
}

// a band drawn as a short strip: the top edge of a small square border, cropped
function dStrip(band, vb, wpx, hpx) {
  const pal = palOf(), fx = state.border.spec.fx;
  const sp = Border.cleanSpec({ fx: { ...fx, wobble: 0, grain: 0 }, corner: 'none', bands: [{ ...band, w: Border.SCALE.bands[5] }] });
  return svgImg(memo(dPreviews, JSON.stringify([sp, palKey()]), () => Border.borderSVG(sp, pal, 'square', 400, 300, 200, 1).svg), wpx, hpx, vb);
}
const esc = Latin.esc;
const dTiles = (sp, cur, opts, cls = '') => `<div class="tiles ${cls}">` + opts.map(([v, label, inner = '']) =>
  `<label title="${esc(label)}"><input type="radio" name="${sp}" data-sp="${sp}" value="${v}"${v === cur ? ' checked' : ''}><span>${inner}${esc(label)}</span></label>`).join('') + '</div>';
const dLocalTiles = (name, cur, opts, cls = '') => `<div class="tiles ${cls}">` + opts.map(([v, label, inner = '']) =>
  `<label><input type="radio" name="${name}" value="${v}"${v === cur ? ' checked' : ''}><span>${inner}${esc(label)}</span></label>`).join('') + '</div>';
function dSwatches(label, sp, cur, none) {
  const pal = palOf(), fill = k => (k < 0 ? 'repeating-linear-gradient(45deg,#fff 0 3px,#c9cdc6 3px 5px)' : k === 9 ? state.paper.color : Border.col(pal, k));
  return `<div class="field"><span class="lbl">${label}</span><div class="swatches dsw">` + [...(none ? [-1] : []), 0, 1, 2, 3, 4, 5, 9].map(k =>
    `<label title="${SLOT_NAMES[k]}"><input type="radio" name="${sp}" data-sp="${sp}" data-num value="${k}"${k === cur ? ' checked' : ''} aria-label="${label}: ${SLOT_NAMES[k]}"><span style="background:${fill(k)}"></span></label>`).join('') + '</div></div>';
}
const dSlider = (label, sp, v, lo, hi, step, ends, neg) =>
  `<label class="field"><span class="lbl">${label}</span><input type="range" data-sp="${sp}"${neg ? ' data-neg' : ''} min="${lo}" max="${hi}" step="${step}" value="${neg ? -v : v}"><span class="ends"><i>${ends[0]}</i><i>${ends[1]}</i></span></label>`;
const dSection = (name, body) => `<details data-sec="${name}"${dOpenSecs.has(name) ? ' open' : ''}><summary>${name}</summary>${body}</details>`;
const elTiles = (sp, band, els = Border.ELEMENTS) => dTiles(sp, band.el, els.map(el => [el, EL_NAMES[el], dStrip({ ...band, el, curve: band.curve === 'swag' && el !== 'rope' ? 'straight' : band.curve }, '60 3 48 18', 64, 24)]), 'els');

// a band turned into a ready-made Shapes band: its shapes and links change, its colours and width stay
function presetBand(b, p) {
  const o = { ...b, el: 'shapes', ...structuredClone(p.band) };
  if (!p.band.shape2) delete o.shape2;
  o.space = Border.naturalSpace(o);
  return o;
}
// a band turned into a ready-made Strands band: its strands change, its colours and width stay; strands never swag
const presetStrand = (b, p) => ({ ...b, el: 'strands', strand: (({ cross, ...t }) => t)(structuredClone(p.strand)), space: Border.spaceForCross(b.w, p.strand.cross), curve: b.curve === 'swag' ? 'straight' : b.curve });
// the outline's share of the band, rounded as strandLayout rounds it, for the limits
const strandKr = b => Math.round(0.005 * state.border.spec.fx.keyline / (b.w * state.border.width) * 20) / 20;
const strandSig = b => [b.space, b.strand.n, b.strand.wave, b.strand.lobe, b.strand.loop, b.strand.look].join();
// what Complexity or Loops (key) slides over: the other held at its drawn value, the ladder from the ceiling's spacing while it holds
function reachFor(b, key) {
  const kr = strandKr(b), other = key === 'lobe' ? 'loop' : 'lobe', held = dCeil && dCeil.band === dBand && dCeil.sig === strandSig(b);
  const L = Border.strandLadder(held ? { ...b, space: dCeil.space } : b), t = { ...b.strand, cross: L[0].cross, [other]: Border.strandFit(b, kr).t[other] };
  return { R: Border.strandReach(t, key, kr, L.map(e => e.cross)), other, t, held, L };
}
// Complexity and Loops step through what can be drawn (Border.strandReach), placed at the value drawn now; nothing fits: off
function reachSlider(label, b, P, key, ends) {
  const { R } = reachFor(b, key), now = Border.strandFit(b, strandKr(b)).t[key];
  const i = R.reduce((a, e, k) => (Math.abs(e.v - now) < Math.abs(R[a].v - now) ? k : a), 0), html = dSlider(label, P + 'strand.' + key, i, 0, R.length - 1, 1, ends);
  return R.length > 1 ? html : html.replace('<input', '<input disabled');
}
// a Strands band's own controls: how many, how high, their lobes and loops, and how they draw
function strandControls(b, P) {
  if (b.el !== 'strands') return '';
  const t = b.strand;
  return dSlider('Strands', P + 'strand.n', t.n, 1, 4, 1, ['One', 'Four']) + dSlider('Wave height', P + 'strand.wave', t.wave, 0.1, 1, 0.01, ['Flat', 'Full']) +
    reachSlider('Complexity', b, P, 'lobe', ['Simple', 'Lobed']) +
    reachSlider('Loops', b, P, 'loop', ['None', 'Big']) +
    `<div class="field"><span class="lbl">Look</span>${dTiles(P + 'strand.look', t.look, [['smooth', 'Smooth'], ['rope', 'Rope']], 'two')}</div>`;
}
// a Shapes band's own controls: each shape's kind, size, detail and (for shapes with a top) direction, then the links
function shapeControls(b, P) {
  if (b.el !== 'shapes') return '';
  const kinds = Object.keys(Border.SHAPES).map(k => [k, Border.SHAPE_NAMES[k], dPieceThumb(k)]);
  const fields = (key, x) => dSlider('Size', P + key + '.size', x.size, 0.3, 1, 0.01, ['Small', 'Full']) + dSlider('Detail', P + key + '.level', x.level, 1, 3, 1, ['Plain', 'Rich']) +
    (Border.SHAPES[x.kind].turns ? `<div class="field"><span class="lbl">Direction</span>${dTiles(P + key + '.turn', x.turn, [['text', 'Base to the text'], ['out', 'Base outward'], ['upright', 'Upright'], ['alt', 'Every other turned']], 'two')}</div>` : '');
  return `<div class="field"><span class="lbl">First shape</span>${dTiles(P + 'shape.kind', b.shape.kind, kinds, 'shapes')}</div>` + fields('shape', b.shape) +
    `<div class="field"><span class="lbl">Second shape</span>${dLocalTiles('dshape2', b.shape2 ? b.shape2.kind : 'none', [['none', 'None'], ...kinds], 'shapes')}</div>` + (b.shape2 ? fields('shape2', b.shape2) : '') +
    `<div class="field"><span class="lbl">Links</span>${dTiles(P + 'links', b.links, [['none', 'None'], ['line', 'Line'], ['diagonal', 'Diagonals'], ['zigzag', 'Zigzag']], 'two')}</div>`;
}
function dBuildControls() {
  dDirty = false;
  const sp = state.border.spec, pal = palOf(), n = sp.bands.length;
  dBand = Math.min(dBand, n - 1);
  const b = sp.bands[dBand], P = `bands.${dBand}.`, path = Border.PATH_ELEMENTS.includes(b.el);
  const list = sp.bands.map((x, i) => `<div class="dband"><label><input type="radio" name="dband" value="${i}"${i === dBand ? ' checked' : ''} aria-label="Band ${i + 1}, ${EL_NAMES[x.el]}"><span>${dStrip(x, '60 5 93 14', 186, 28)}</span></label>` +
    `<button data-act="up" data-i="${i}" title="Move out" aria-label="Move band ${i + 1} out"${i ? '' : ' disabled'}>↑</button><button data-act="down" data-i="${i}" title="Move in" aria-label="Move band ${i + 1} in"${i < n - 1 ? '' : ' disabled'}>↓</button></div>`).join('');
  const bands = `<p class="note">Outside edge at the top, inside edge at the bottom.</p><div class="dbands">${list}</div>` +
    `<div class="dpair"><button data-act="add"${n >= 6 ? ' disabled' : ''}>Add a band</button><button data-act="remove"${n <= 1 ? ' disabled' : ''}>Remove</button></div>` +
    `<div class="field"><span class="lbl">Pattern</span>${elTiles(P + 'el', b)}</div>` +
    `<div class="field"><span class="lbl">Shape patterns</span>${dLocalTiles('dpreset', null, Border.SHAPE_BANDS.map(p => [p.id, p.name, dStrip(presetBand(b, p), '60 3 48 18', 64, 24)]), 'els')}</div>` +
    `<div class="field"><span class="lbl">Strand patterns</span>${dLocalTiles('dspreset', null, Border.STRAND_BANDS.map(p => [p.id, p.name, dStrip(presetStrand(b, p), '60 3 48 18', 64, 24)]), 'els')}</div>` +
    dSlider('Width', P + 'w', Border.SCALE.bands.indexOf(b.w), 0, 6, 1, ['Narrow', 'Wide']) +
    shapeControls(b, P) + strandControls(b, P) +
    dSwatches('Ground', P + 'bg', b.bg, true) + dSwatches(b.el === 'shapes' ? 'First shape' : b.el === 'strands' ? 'First strand' : 'Main', P + 'fg', b.fg) +
    dSwatches(b.shape2 ? 'Second shape' : b.el === 'strands' ? 'Second strand' : 'Second', P + 'fg2', b.fg2) +
    (b.el === 'strands' && b.strand.n >= 3 ? '<p class="note">A third strand is paper white and a fourth is gold.</p>' : '') +
    (b.el === 'shapes' && b.links !== 'none' ? dSwatches('Links', P + 'link', b.link) : '') +
    `<div class="field"><span class="lbl">Ground pattern</span>${dTiles(P + 'ground', b.ground, [['flat', 'Flat'], ['diamond', 'Diamonds'], ['dots', 'Dots']], 'three')}</div>` +
    (path ? `<div class="field"><span class="lbl">Path</span>${dTiles(P + 'curve', b.curve, [['straight', 'Straight'], ['wave', 'Wave'], ...(b.el === 'strands' ? [] : [['swag', 'Swag']])], b.el === 'strands' ? 'two' : 'three')}</div>` +
      // the radio writes a string; cleanBand turns it back into 0, 1 or 2
      `<div class="field"><span class="lbl">Corners</span>${dTiles(P + 'loop', String(b.loop ?? 1), [['0', 'Off'], ['1', 'Loop'], ['2', 'Knot']], 'three')}</div>` +
      (b.curve !== 'straight' ? dSlider('Waves', P + 'pathSpace', Border.PATH_SPACES.indexOf(b.pathSpace ?? Border.naturalPath(b)), -(Border.PATH_SPACES.length - 1), 0, 1, ['Few', 'Many'], true) + dSlider('Height', P + 'amp', b.amp, 0, 0.35, 0.01, ['Flat', 'Tall']) : '') : '') +
    (b.el === 'rope' || b.el === 'plait' ? dSlider('Thickness', P + 'size', b.size, 0.3, 1, 0.01, ['Thin', 'Full']) : '') +
    // a strands band stepped out to 6 or 8 shows as Wide
    (Border.hasSpace(b) ? dSlider('Spacing', P + 'space', Math.min(Border.SPACES.length - 1, Border.SPACES.filter(x => x < (b.space ?? Border.naturalSpace(b))).length), 0, Border.SPACES.length - 1, 1, ['Close', 'Wide']) : '') +
    (b.el !== 'plain' ? `<div class="field"><span class="lbl">Shift</span>${dTiles(P + 'shift', b.shift || 'on', [['on', 'On'], ['between', 'Between']], 'two')}</div>` : '');
  const colours = `<div class="tiles pal">${palTiles('dpalette')}</div>` +
    `<button class="wide" data-act="comp">Complementary colour for this band</button>`;
  const fx = [['Outlines', 'keyline', ['None', 'Strong']], ['Light and shade', 'shade', ['Flat', 'Modelled']], ['Shadow', 'shadow', ['None', 'Deep']], ['Hand wobble', 'wobble', ['None', 'Loose']], ['Grain', 'grain', ['None', 'Heavy']]]
    .map(([l, k, e]) => dSlider(l, 'fx.' + k, sp.fx[k], 0, 1, 0.01, e)).join('');
  const shapes = Object.keys(Border.SHAPES), widest = sp.bands.reduce((a, x) => (x.w > a.w ? x : a));
  const cornerShape = shapes.includes(sp.corner), arched = state.paper.shape !== 'square';
  const pieces = `<div class="field"><span class="lbl">Corners</span>${dTiles('corner', sp.corner, [['block', 'Block'], ['boss', 'Boss'], ['rosette', 'Rosette'], ['capitals', 'Capitals'], ['none', 'None']], 'five')}` +
    `${dTiles('corner', sp.corner, shapes.map(k => [k, Border.SHAPE_NAMES[k], dPieceThumb(k)]), 'shapes')}</div>` +
    (sp.corner === 'capitals' && state.paper.shape === 'square' ? '<p class="note">Capitals need an arched shape; square cards get blocks.</p>' : '') +
    (cornerShape ? `<div class="field"><span class="lbl">On</span>${dTiles('cornerOn', sp.cornerOn || 'all', [['all', 'All four'], ['top', 'Top two']], 'three')}</div>` +
      dSlider('Size', 'cornerSize', sp.cornerSize ?? 1, 0.3, 2, 0.01, ['Small', 'Overhang']) + dSlider('Detail', 'cornerLevel', sp.cornerLevel ?? 2, 1, 3, 1, ['Plain', 'Rich']) : '') +
    sp.pieces.map((p, i) => {
      const P = `pieces.${i}.`, isShape = shapes.includes(p.kind), turns = !isShape || Border.SHAPES[p.kind].turns;
      return `<div class="dpiece"><div class="row"><b>${Border.PIECE_LABELS[p.kind]}, ${PLACE_NAMES[p.at].toLowerCase()}</b><button data-act="rmp" data-i="${i}">Remove</button></div>` +
        dSlider('Size', P + 'size', p.size, 0.3, 2, 0.01, ['Small', 'Overhang']) +
        (p.at === 'top' && arched ? '' : dSlider('Position', P + 'pos', p.pos ?? 0, -1, 1, 0.01, p.at === 'sides' ? ['Down', 'Up'] : ['Left', 'Right'])) +
        (isShape ? dSlider('Detail', P + 'level', p.level ?? 2, 1, 3, 1, ['Plain', 'Rich']) : '') +
        (turns ? `<div class="field"><span class="lbl">Direction</span>${dTiles(P + 'turn', p.turn || 'upright', [['upright', 'Upright'], ['text', 'Base to the text'], ['out', 'Base outward']], 'three')}</div>` : '') +
        dSlider('Turn', P + 'rot', p.rot, -180, 180, 15, ['−180°', '180°']) +
        dSwatches('Main', P + 'fg', p.fg ?? widest.fg) + dSwatches('Second', P + 'fg2', p.fg2 ?? widest.fg2) +
        `<div class="field"><span class="lbl">Bands</span>${dTiles(P + 'cut', p.cut || 'under', [['under', 'Run under'], ['stop', 'Stop and curl']], 'two')}</div></div>`;
    }).join('') +
    (sp.pieces.length < 6 ? `<div class="field"><span class="lbl">Add a piece</span>${dLocalTiles('dpkind', dAddKind, Object.keys(Border.PIECE_LABELS).map(k => [k, Border.PIECE_LABELS[k], dPieceThumb(k)]), 'shapes')}${dLocalTiles('dpat', dAddAt, Object.entries(PLACE_NAMES), 'three')}<button class="wide" data-act="addp">Add a piece</button></div>` : '');
  const z = sp.frieze;
  const bottom = `<label class="check"><input type="checkbox" data-act="frieze"${z ? ' checked' : ''}> A band across the bottom</label>` +
    (z ? `<div class="field"><span class="lbl">Pattern</span>${elTiles('frieze.el', { ...b, ...z, curve: 'straight' }, Border.ELEMENTS.filter(e => e !== 'shapes' && e !== 'strands'))}</div>` + dSwatches('Ground', 'frieze.bg', z.bg, true) + dSwatches('Main', 'frieze.fg', z.fg) + dSwatches('Second', 'frieze.fg2', z.fg2) : '');
  const top = $('#dside').scrollTop;
  dctl.innerHTML = dSection('Bands', bands) + dSection('Colours', colours) + dSection('Effects', fx) + dSection('Corners and pieces', pieces) + dSection('Bottom', bottom) +
    dSection('Notes', '<ul class="dnotes" id="dnotes"></ul>');
  $('#dside').scrollTop = top;
  dNotes();
}
function dNotes() {
  const el = $('#dnotes'), notes = Border.busyness(state.border.spec, state.border.width);
  if (!el) return;
  el.classList.toggle('ok', !notes.length);
  el.innerHTML = notes.length ? notes.map(t => `<li>${esc(t)}</li>`).join('') : '<li>Nothing too busy.</li>';
}
// any edit makes the border the user's own; a saved border keeps its name until it's saved again
function dTouched() {
  const b = state.border;
  dEdited = true;
  if (b.origin !== 'saved') { if (b.origin !== 'custom') b.name = ''; b.origin = 'custom'; }
}
function dDone() {
  state.border.spec = Border.cleanSpec(state.border.spec);
  commit();
  syncControls();
  redrawDesigner(true);
}
dctl.addEventListener('toggle', e => { const s = e.target.dataset.sec; if (s) e.target.open ? dOpenSecs.add(s) : dOpenSecs.delete(s); }, true);
dctl.addEventListener('input', e => {
  const el = e.target;
  if (el.type !== 'range' || !el.dataset.sp) return;
  let v = el.dataset.neg != null ? -el.value : +el.value;
  const rk = el.dataset.sp.match(/^bands\.(\d+)\.strand\.(lobe|loop)$/);
  if (rk) { // a step through what can be drawn; stores what it draws, the other field included
    const b = state.border.spec.bands[rk[1]], P = `bands.${rk[1]}.strand.`;
    if (!dReach) {
      const { R, other, t, held, L } = reachFor(b, rk[2]);
      if (!held) dCeil = { band: dBand, space: b.space };
      setK(state.border.spec, P + other, t[other]);
      dReach = R; dLadder = L;
    }
    const r = dReach[v];
    setK(state.border.spec, el.dataset.sp, r.v);
    setK(state.border.spec, `bands.${rk[1]}.space`, (dLadder.find(e => e.cross === r.cross) || dLadder.at(-1)).space);
    dCeil.sig = strandSig(b);
    dTouched();
    redrawDesigner(false);
    return;
  }
  if (/^bands\.\d+\.space$/.test(el.dataset.sp)) v = Border.SPACES[v]; // the slider steps through the spacings
  if (/^bands\.\d+\.pathSpace$/.test(el.dataset.sp)) v = Border.PATH_SPACES[v];
  if (/^bands\.\d+\.w$/.test(el.dataset.sp)) { // the slider moves through the scale's steps; a band can only widen into the room the others leave
    const bs = state.border.spec.bands, others = bs.reduce((a, b, i) => a + (i === dBand ? 0 : b.w), 0), W = Border.SCALE.bands;
    let i = v;
    while (i > 0 && W[i] > 0.2 - others + 1e-9) i--;
    el.value = i;
    v = W[i];
  }
  setK(state.border.spec, el.dataset.sp, v);
  dTouched();
  redrawDesigner(false);
});
dctl.addEventListener('change', e => {
  const el = e.target, sp = state.border.spec;
  dReach = null;
  if (el.name === 'dband') { dBand = +el.value; dCeil = null; redrawDesigner(true); return; }
  if (el.name === 'dpkind') { dAddKind = el.value; return; }
  if (el.name === 'dpat') { dAddAt = el.value; return; }
  if (el.name === 'dpalette') { applyPalette(el.value); commit(); dcTiles(); syncControls(); redrawDesigner(true); return; }
  if (el.name === 'dspreset') { sp.bands[dBand] = presetStrand(sp.bands[dBand], Border.STRAND_BANDS.find(p => p.id === el.value)); dTouched(); dDone(); return; }
  if (el.name === 'dpreset') { sp.bands[dBand] = presetBand(sp.bands[dBand], Border.SHAPE_BANDS.find(p => p.id === el.value)); dTouched(); dDone(); return; }
  if (el.name === 'dshape2') {
    const b = sp.bands[dBand];
    if (el.value === 'none') delete b.shape2; else b.shape2 = { ...(b.shape2 || { size: 0.4, level: 1, turn: 'text' }), kind: el.value };
    dTouched(); dDone(); return;
  }
  if (el.dataset.act === 'frieze') { sp.frieze = el.checked ? { el: 'rosette', bg: 3, fg: 2, fg2: 4 } : null; dTouched(); dDone(); return; }
  if (!el.dataset.sp) return;
  if (el.type !== 'range') setK(sp, el.dataset.sp, el.dataset.num != null ? +el.value : el.value);
  const b = sp.bands[dBand]; // a wave or swag with no height would look straight
  if (el.dataset.sp.endsWith('.curve') && el.value !== 'straight' && b && !b.amp) b.amp = 0.2;
  dTouched();
  dDone();
});
dctl.addEventListener('click', e => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const sp = state.border.spec, i = +btn.dataset.i, a = btn.dataset.act, bs = sp.bands;
  if (a === 'up' || a === 'down') { const j = a === 'up' ? i - 1 : i + 1; [bs[i], bs[j]] = [bs[j], bs[i]]; dBand = j; }
  else if (a === 'add') { bs.splice(dBand + 1, 0, structuredClone(bs[dBand])); dBand++; }
  else if (a === 'remove') { bs.splice(dBand, 1); dBand = Math.max(0, dBand - 1); }
  else if (a === 'comp') { const b = bs[dBand]; b.fg = Border.complement(palOf(), b.bg >= 0 ? b.bg : b.fg); }
  else if (a === 'addp') { // a new piece starts in the widest band's colours, turned with its side
    const wb = bs.reduce((p, x) => (x.w > p.w ? x : p));
    sp.pieces.push({ kind: dAddKind, at: dAddAt, size: 0.8, rot: 0, pos: 0, turn: 'text', fg: wb.fg, fg2: wb.fg2, ...(Border.SHAPES[dAddKind] ? { level: 2 } : {}) });
  }
  else if (a === 'rmp') sp.pieces.splice(i, 1);
  else return;
  dTouched();
  dDone();
});

if (location.hash === '#border') openDesigner();
