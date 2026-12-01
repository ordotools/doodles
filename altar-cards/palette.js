'use strict';
// New palette: a modal over everything, with a card preview drawn in the set's own border. Shuffles here never touch
// the set or its undo history; "Use these colours" puts the palette on the set as one undo step.
const pmod = $('#palModal'), pprev = $('#palPreview');
const SLOTS = ['Primary', 'Second', 'Accent', 'Dark', 'Light', 'Gold'];
let pCur = null, pLocks = {}, pRecent = [], pSource = null, pPic = '', pPics = new Map(), pTok = 0;

const slotHex = (p, i) => (i === 5 ? p.gold : p.colors[i]);
function setSlot(p, i, hex) { const q = structuredClone(p); if (i === 5) q.gold = hex; else q.colors[i] = hex; return q; }

function openPalette() {
  const { name, colors, gold, rule, ink } = palOf();
  pCur = { name, colors: [...colors], gold, rule, ink };
  pLocks = {}; pRecent = [pCur]; pSource = null; pPic = ''; pPics = new Map();
  pmod.hidden = false;
  for (const el of document.body.children) if (el !== pmod) el.inert = true; // focus and clicks stay in the modal
  addEventListener('keydown', palKeys, true);
  palDraw();
  $('#palShuffle').focus();
}
function closePalette(use) {
  if (use) {
    applyPalette('custom', Art.cleanPalette(pCur));
    commit();
    dcTiles();
    syncControls();
    schedule();
    redrawDesigner(true);
  }
  pmod.hidden = true;
  for (const el of document.body.children) el.inert = false;
  removeEventListener('keydown', palKeys, true);
}
function palShuffle() {
  pCur = Art.genPalette(Math.floor(Math.random() * 2 ** 31), { locks: pLocks, source: pSource });
  pRecent.push(pCur);
  if (pRecent.length > 8) pRecent.shift();
  palDraw();
}
// While open, keys stay in the modal: undo, redo and the designer's shortcuts never reach the set underneath.
// Space shuffles, except in a field or on a button, which it presses as usual (Shuffle's own press shuffles once).
function palKeys(e) {
  const t = e.target, own = t.closest && t.closest('input, select, textarea, [contenteditable], button');
  if (e.key === 'Escape') { e.preventDefault(); closePalette(false); }
  else if (e.key === ' ' && !own) { e.preventDefault(); palShuffle(); }
  e.stopPropagation();
}

function palDraw() {
  $('#palSwatches').innerHTML = SLOTS.map((n, i) => `<div class="palsw"><input type="color" data-slot="${i}" value="${slotHex(pCur, i)}" aria-label="${n} colour">` +
    `<button type="button" class="lock" data-slot="${i}" aria-pressed="${!!pLocks[i]}" aria-label="Keep ${n.toLowerCase()} when shuffling" title="Keep when shuffling">${pLocks[i] ? '🔒' : '🔓'}</button>${n}</div>`).join('');
  $('#palRecent').innerHTML = pRecent.map((p, i) => `<button type="button" data-recent="${i}" aria-label="Palette ${i + 1}" aria-pressed="${p === pCur}">${palChips(p)}</button>`).join('');
  const pics = Object.entries(usedImages());
  $('#palPics').innerHTML = `<button type="button" data-pic="" aria-pressed="${!pPic}">Any colours</button>` +
    pics.map(([id, im]) => `<button type="button" data-pic="${id}" aria-pressed="${pPic === id}" aria-label="Colours from this picture"><img src="${im.src}" alt=""></button>`).join('') +
    (pics.length ? '' : '<p class="note">Add a picture to a card to take colours from it.</p>');
  palPreview();
}

// The side card at true size, scaled to fit: the set's border (generated borders get the roles they'd get on Use),
// its paper, fonts and initials, and the red, which never changes here.
function palPreview() {
  const s = geometry().sheets.find(x => x.page === 'side'), b = state.border, T = state.type;
  const u = s.u * PX, e = EDGE * PX, fw = s.cardW * PX - 2 * e, fh = s.cardH * PX - 2 * e, shape = state.paper.shape;
  const spec = b.origin === 'generated' ? Border.genBorder(b.seed, b.richness, pCur) : b.spec;
  const o = Border.borderSVG(spec, pCur, shape, fw, fh, u, b.width), ins = o.inset + Border.SCALE.inset * u;
  const top = shape === 'square' ? ins : Math.max(ins, topY(shape, fw, ins, ins));
  const live = stage.querySelector('.text[data-fit="0-0"]'), fs = live ? getComputedStyle(live).fontSize : T.size * PT + 'px';
  const o2 = { hyph: false, cross: T.cross }, text = 'In principio erat Verbum, et Verbum erat apud Deum, et Deus erat Verbum. Hoc erat in principio apud Deum. Omnia per ipsum facta sunt: et sine ipso factum est nihil, quod factum est. [Hic genuflectitur] + Et Verbum caro factum est, et habitavit in nobis.';
  const sp = Latin.splitInitial(text), cap = Art.dropCap(sp.cap, T.dcStyle, { ...pCur, rubric: T.red }, T.dcFont, 5);
  const blk = (type, inner) => `<div class="blk b-${type}"><div class="tx">${inner}</div></div>`;
  pprev.innerHTML = `<div class="palcard" style="width:${f2(fw)}px;height:${f2(fh)}px;background-color:${state.paper.color}">` +
    // border, text and pieces share one ink group, as on the cards, so pieces cover the text
    `<div class="ink">${svgImg(o.svg, fw, fh)}` +
    `<div class="text" lang="la" style="left:${f2(ins)}px;top:${f2(top)}px;width:${f2(fw - 2 * ins)}px;height:${f2(fh - top - ins - o.bottom)}px;font-size:${fs}">` +
    blk('subtitle', 'Initium') + blk('title', 'Sancti Evangelii') + blk('rubric', 'Sacerdos dicit:') +
    blk('prayer', `${cap}<span class="fw">${Latin.esc(sp.word)}</span>${Latin.inline(sp.rest, o2)}`) + '</div>' +
    `${svgImg(o.top, fw, fh, undefined, 'border pieces')}</div></div>`;
  const card = pprev.firstChild, k = Math.min((pprev.clientWidth - 48) / fw, (pprev.clientHeight - 48) / fh);
  for (const v of work.style) if (v.startsWith('--')) card.style.setProperty(v, work.style.getPropertyValue(v)); // the card's fonts, spacing and red
  card.style.transform = `translate(-50%, -50%) scale(${f2(Math.max(0.05, k) * 1000) / 1000})`;
}

$('#palShuffle').addEventListener('click', palShuffle);
$('#palCancel').addEventListener('click', () => closePalette(false));
$('#palUse').addEventListener('click', () => closePalette(true));
$('#palSwatches').addEventListener('input', e => {
  const i = e.target.dataset.slot;
  if (i == null || e.target.type !== 'color') return;
  pCur = setSlot(pCur, +i, e.target.value);
  pLocks[i] = e.target.value;
  e.target.parentNode.querySelector('.lock').setAttribute('aria-pressed', 'true');
  e.target.parentNode.querySelector('.lock').textContent = '🔒';
  palPreview();
});
$('#palSide').addEventListener('click', async e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  // the row is redrawn, so put focus back on the same control afterwards
  const d = btn.dataset, again = d.slot != null ? `.lock[data-slot="${d.slot}"]` : d.recent != null ? `[data-recent="${d.recent}"]` : d.pic != null ? `[data-pic="${d.pic}"]` : '';
  const refocus = () => { const el = again && pmod.querySelector(again); if (el) el.focus(); };
  if (btn.classList.contains('lock')) {
    const i = btn.dataset.slot;
    if (pLocks[i]) delete pLocks[i]; else pLocks[i] = slotHex(pCur, +i);
    palDraw();
    refocus();
  } else if (btn.dataset.recent != null) {
    pCur = pRecent[+btn.dataset.recent];
    for (const i of Object.keys(pLocks)) pLocks[i] = slotHex(pCur, +i);
    palDraw();
    refocus();
  } else if (btn.dataset.pic != null) {
    const id = btn.dataset.pic, tok = ++pTok;
    pPic = id;
    pSource = id ? await picColours(id) : null;
    if (tok !== pTok) return;
    if (pSource && !pSource.length) pSource = null;
    palShuffle();
    refocus();
  }
});
// A picture's main colours, once per picture per visit: drawn small onto a canvas, then clustered.
async function picColours(id) {
  if (!pPics.has(id)) {
    const img = new Image();
    img.src = images[id].src;
    try { await img.decode(); } catch { pPics.set(id, []); return []; }
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 64, 64);
    pPics.set(id, Art.clusterColours(x.getImageData(0, 0, 64, 64).data, 8));
  }
  return pPics.get(id);
}
document.addEventListener('click', e => { if (e.target.closest('.newpal')) openPalette(); });
addEventListener('resize', () => { if (!pmod.hidden) palPreview(); });
