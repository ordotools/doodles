'use strict';
// The border designer: a full view over the desk. It edits state.border.spec through commit(), so undo covers it.
const dsec = $('#designer'), dsvg = $('#dsvg');
let dOpen = false, dSnap = null, dWhich = 'side', dVB = null, dRaf = 0, dStep = -1, dSeed0 = 0, dEdited = false, dBand = 0;

const dSheet = () => geometry().sheets.find(s => s.page === dWhich);
// inset of the border and the frieze height, in face px
function dMeasure(s) {
  const u = 0.5 * s.cardH * PX, b = state.border, sp = b.spec;
  return { u, I: (0.03 + sp.bands.reduce((a, x) => a + x.w, 0) * b.width) * u, fb: sp.frieze ? 0.075 * u * b.width : 0 };
}

function drawDesigner() {
  dRaf = 0;
  if (!dOpen) return;
  const s = dSheet(), face = faceSVG(s, state.border.spec, PALETTES[state.border.palette]);
  const arches = face.single ? face.boxes.map(b => `<g transform="translate(${f2(b.x)} ${f2(b.y)})">${b.svg}</g>`).join('') : '';
  dsvg.innerHTML = `<rect width="${f2(face.W)}" height="${f2(face.H)}" fill="${state.paper.color}"/><g class="dink">${face.svg}${arches}</g>`;
  if (!dVB) dZoomTo('whole');
  dSideSync();
  if (typeof dControlsSync === 'function') dControlsSync();
}
function redrawDesigner() { if (dOpen && !dRaf) dRaf = requestAnimationFrame(drawDesigner); }

// ---------- pan and zoom: the svg's viewBox is the view ----------
const dApplyVB = () => dsvg.setAttribute('viewBox', `${f2(dVB.x)} ${f2(dVB.y)} ${f2(dVB.w)} ${f2(dVB.h)}`);
function dSetVB(x, y, w, h) { // grow the box to the canvas's proportions, so what you frame is what you see
  const r = dsvg.clientWidth / dsvg.clientHeight || 1;
  if (w / h < r) { const nw = h * r; x -= (nw - w) / 2; w = nw; } else { const nh = w / r; y -= (nh - h) / 2; h = nh; }
  dVB = { x, y, w, h };
  dApplyVB();
}
function dZoomTo(k) {
  const s = dSheet(), e = EDGE * PX, W = s.cardW * PX - 2 * e, H = s.cardH * PX - 2 * e, { u, I, fb } = dMeasure(s), sp = state.border.spec;
  const bi = Math.min(dBand, sp.bands.length - 1), d0 = (0.03 + sp.bands.slice(0, bi).reduce((a, x) => a + x.w, 0) * state.border.width) * u, w = sp.bands[bi].w * state.border.width * u;
  const r = {
    whole: [0, 0, W, H], corner: [0, 0, 2.5 * I, 2.5 * I], side: [0, H / 2 - 1.5 * I, 2.5 * I, 3 * I],
    bottom: [W / 2 - 2.25 * (I + fb), H - 2 * (I + fb), 4.5 * (I + fb), 2 * (I + fb)], band: [W / 2 - 6 * w, d0 - 1.5 * w, 12 * w, 4 * w],
  }[k], m = k === 'whole' ? 0.04 : 0.08;
  dSetVB(r[0] - r[2] * m, r[1] - r[3] * m, r[2] * (1 + 2 * m), r[3] * (1 + 2 * m));
}
dsvg.addEventListener('wheel', e => {
  e.preventDefault();
  const k = Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 16 : 1), -60, 60) * 0.01), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(dsvg.getScreenCTM().inverse());
  if (dVB.w * k < 40 || dVB.w * k > 20000) return;
  dVB = { x: p.x - (p.x - dVB.x) * k, y: p.y - (p.y - dVB.y) * k, w: dVB.w * k, h: dVB.h * k };
  dApplyVB();
}, { passive: false });
dsvg.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  dsvg.setPointerCapture(e.pointerId);
  dsvg.classList.add('panning');
  let x = e.clientX, y = e.clientY;
  const move = m => { const k = dVB.w / dsvg.clientWidth; dVB.x -= (m.clientX - x) * k; dVB.y -= (m.clientY - y) * k; x = m.clientX; y = m.clientY; dApplyVB(); };
  const up = () => { dsvg.classList.remove('panning'); dsvg.removeEventListener('pointermove', move); dsvg.removeEventListener('pointerup', up); dsvg.removeEventListener('pointercancel', up); };
  dsvg.addEventListener('pointermove', move);
  dsvg.addEventListener('pointerup', up);
  dsvg.addEventListener('pointercancel', up);
});
dsvg.addEventListener('dblclick', () => dZoomTo('whole'));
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
    Object.assign(b, { spec: genBorder(b.seed, b.richness), origin: 'generated', name: '' });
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
  const old = library.find(e => e.name.toLowerCase() === name.toLowerCase()), spec = { ...structuredClone(state.border.spec), palette: state.border.palette };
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
  if (typeof dBuildControls === 'function') dBuildControls();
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
if (location.hash === '#border') openDesigner();
