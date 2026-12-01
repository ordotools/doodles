'use strict';
const { PALETTES, PAPERS, archCarve, dropCap, frameSVG, topY, hash, eighth } = Art;
const { genBorder, borderSVG } = Border;
const $ = s => document.querySelector(s);
const PX = 96, PT = 96 / 72;            // CSS px per inch, per point
const KEY = 'cartagloria.v1', IMGKEY = 'cartagloria.images.v1';
const f2 = n => +n.toFixed(2);
const EIGHTHS = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞'];
const inch = v => Math.floor(v) + EIGHTHS[Math.round(v % 1 * 8) % 8]; // sizes are whole eighths
const EDGE = Art.EDGE;

// Common frame sizes [w, h, frame that takes it with a mat]; picking one sets the card width and the shared height.
const FRAME_SIZES = {
  side: [[5, 7, '8 × 10'], [8, 10, '11 × 14'], [8.5, 11, '11 × 14'], [9, 12, '12 × 16'], [11, 14, '16 × 20']],
  center: [[10, 8, '14 × 11'], [12, 9, '16 × 12'], [13, 10, '18 × 14'], [14, 11, '20 × 16'], [16, 12, '20 × 16']],
};
const PAPER_COLORS = [['Bright white', '#fbfbf7'], ['Natural', '#f4efe1'], ['Ivory', '#f1e7cf'], ['Cream', '#ecdcb8'], ['Parchment', '#e4cfa3'], ['Grey vellum', '#e4e2da']];
const FONTS = {
  body: ['Old Standard TT', 'EB Garamond', 'Cormorant Garamond', 'Libre Caslon Text', 'IM Fell English', 'Crimson Pro', 'Libre Bodoni'],
  title: ['UnifrakturMaguntia', 'UnifrakturCook', 'Pirata One', 'Grenze Gotisch', 'Cinzel', 'Old Standard TT'],
  rubric: ['Zilla Slab', 'Oswald', 'Alegreya SC', 'Old Standard TT', 'Cinzel'],
  dc: ['Uncial Antiqua', 'UnifrakturMaguntia', 'Cinzel Decorative', 'Old Standard TT', 'EB Garamond'],
};
const SHAPES = [['round', 'Round'], ['pointed', 'Gothic'], ['segmental', 'Low arch'], ['square', 'Square']];
const DC_STYLES = [['illuminated', 'Illuminated'], ['filigree', 'Penwork'], ['gilded', 'Reversed'], ['framed', 'Framed'], ['plain', 'Plain']];
const FRAMES = [['cresting', 'Gilt crest'], ['gilt', 'Gilt'], ['walnut', 'Walnut'], ['none', 'None']];
const TYPES = [['prayer', 'Prayer with initial'], ['verse', 'Verse'], ['rubric', 'Rubric'], ['title', 'Title'], ['subtitle', 'Subtitle'], ['emphasis', 'Large capitals'], ['note', 'Small red note']];
const PLACEHOLDER = { prayer: 'Oremus. Type the prayer here.', verse: 'Type the verse here.', rubric: 'Rubric', title: 'Titulus', subtitle: 'Subtitulus', emphasis: 'VERBA', note: 'Nota' };
// The red for rubrics, titles and notes is typography, not part of a palette: these are the reds the palettes used to carry.
const REDS = [['Vermilion', '#cf5f36'], ['Gothic red', '#b1261c'], ['Madder', '#b63f2d'], ['Letterpress red', '#bd2e23'], ['Requiem brown', '#6e5836']];
// The palette in use, built-in or the set's own, with the set's red. Every palette lookup goes through here.
function palOf(st = state) {
  const b = st.border, base = b.palette === 'custom' && b.custom ? b.custom : PALETTES[b.palette] || PALETTES.chromolith;
  return { ...base, rubric: st.type.red };
}
const palKey = (st = state) => JSON.stringify(palOf(st));
const palChips = p => `<i>${[...p.colors.slice(0, 4), p.gold].map(c => `<b style="background:${c}"></b>`).join('')}</i>`;
// Palette tiles for a radio group: the built-in palettes, then the set's own once it has one.
function palTiles(name, mark = true) {
  const b = state.border, list = [...Object.entries(PALETTES), ...(b.custom ? [['custom', b.custom]] : [])];
  return list.map(([k, p]) => `<label><input type="radio" name="${name}" value="${k}"${mark && k === b.palette ? ' checked' : ''}><span>${p.name}${palChips(p)}</span></label>`).join('') +
    '<button type="button" class="newpal">New palette…</button>';
}

// ---------- state ----------
const uid = () => Math.random().toString(36).slice(2, 10);
const getK = (o, k) => k.split('.').reduce((a, p) => (a == null ? a : a[p]), o);
const setK = (o, k, v) => { const ps = k.split('.'), last = ps.pop(); ps.reduce((a, p) => a[p], o)[last] = v; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const DEFAULTS = () => ({
  v: 1,
  paper: { side: 'letter', center: 'tabloid', color: '#f1e7cf', fit: 'root2', height: 10, sideW: 5.5, centerW: 16.5, mat: 2, moulding: 1, shape: 'square' },
  border: { seed: 11, richness: 0.8, palette: 'chromolith', custom: null, width: 1, center: 'single', divider: 'band', origin: 'generated', name: '', spec: genBorder(11, 0.8, PALETTES.chromolith) },
  type: { body: 'Old Standard TT', title: 'UnifrakturMaguntia', rubric: 'Zilla Slab', dcFont: 'Uncial Antiqua', dcStyle: 'illuminated', dcLines: 3, size: 12, leading: 1.28, tracking: 0, wordSpacing: 0, justify: true, hyphens: true, cross: '✠', red: '#cf5f36', ink: '#2a2521' },
  age: { wear: 0, toning: 0.2, foxing: 0 },
  frame: 'cresting',
  sheets: Latin.defaultSheets().map(s => ({ name: s.name, panels: s.panels.map(p => ({ blocks: p.blocks.map(b => ({ id: uid(), ...b })) })) })),
});

// Everything loaded from storage or a file passes through here: unknown values fall back to defaults.
const ENUMS = {
  'paper.side': Object.keys(PAPERS), 'paper.center': Object.keys(PAPERS), 'paper.shape': SHAPES.map(x => x[0]), 'paper.fit': ['root2', 'custom'],
  'border.palette': [...Object.keys(PALETTES), 'custom'], 'type.red': REDS.map(r => r[1]), 'type.ink': [...new Set(Object.values(PALETTES).map(p => p.ink))], 'border.center': ['single', 'triple'], 'border.divider': ['band', 'rule', 'gap'], 'border.origin': ['generated', 'custom', 'saved', 'builtin'], 'type.body': FONTS.body, 'type.title': FONTS.title, 'type.rubric': FONTS.rubric,
  'type.dcFont': FONTS.dc, 'type.dcStyle': DC_STYLES.map(x => x[0]), 'type.cross': ['✠', '†'], frame: FRAMES.map(x => x[0]),
};
const RANGES = {
  'paper.height': [3, Art.MAX_LONG], 'paper.sideW': [3, Art.MAX_LONG], 'paper.centerW': [3, Art.MAX_LONG], 'paper.mat': [0, 4], 'paper.moulding': [0.25, 3], 'border.seed': [0, 2 ** 31], 'border.richness': [0, 1], 'border.width': [0.6, 1.5],
  'type.size': [7, 16], 'type.leading': [1.05, 1.6], 'type.tracking': [-0.03, 0.08], 'type.wordSpacing': [-0.08, 0.4], 'type.dcLines': [2, 5],
  'age.wear': [0, 1], 'age.toning': [0, 1], 'age.foxing': [0, 1],
};
const ID = /^[\w-]{1,40}$/;
function cleanBlock(b) {
  if (!b || typeof b !== 'object') return null;
  const id = ID.test(b.id) ? b.id : uid();
  if (b.type === 'image') {
    if (typeof b.img !== 'string' || !ID.test(b.img)) return null;
    return { id, type: 'image', img: b.img, place: ['arch', 'wide', 'left', 'right'].includes(b.place) ? b.place : 'wide', size: clamp(+b.size || 0.8, 0.2, 1), style: ['original', 'engraving', 'duotone'].includes(b.style) ? b.style : 'original' };
  }
  return TYPES.some(t => t[0] === b.type) && typeof b.text === 'string' ? { id, type: b.type, text: b.text.slice(0, 20000) } : null;
}
function sanitize(raw) {
  const d = DEFAULTS(), s = raw && typeof raw === 'object' ? raw : {};
  if (raw && typeof raw === 'object') d.paper.fit = 'custom'; // sets saved before the √2 set keep their exact sizes
  for (const [k, list] of Object.entries(ENUMS)) { const v = getK(s, k); if (list.includes(v)) setK(d, k, v); }
  for (const [k, [lo, hi]] of Object.entries(RANGES)) { const v = getK(s, k); if (typeof v === 'number' && isFinite(v)) setK(d, k, clamp(v, lo, hi)); }
  for (const k of ['type.justify', 'type.hyphens']) { const v = getK(s, k); if (typeof v === 'boolean') setK(d, k, v); }
  if (/^#[0-9a-f]{6}$/i.test(getK(s, 'paper.color'))) d.paper.color = s.paper.color.toLowerCase();
  const rb = s.border && typeof s.border === 'object' ? s.border : {};
  d.border.custom = Art.cleanPalette(rb.custom);
  if (d.border.palette === 'custom' && !d.border.custom) d.border.palette = 'chromolith';
  // sets saved before the red and text ink moved to typography keep their palette's
  const old = PALETTES[d.border.palette];
  if (old && getK(s, 'type.red') === undefined) d.type.red = old.rubric;
  if (old && getK(s, 'type.ink') === undefined) d.type.ink = old.ink;
  if (typeof rb.name === 'string') d.border.name = rb.name.slice(0, 60);
  // sets saved before borders became specs carry only a seed and richness: generate their spec once
  if (rb.spec && typeof rb.spec === 'object') d.border.spec = Border.cleanSpec(rb.spec);
  else { d.border.spec = genBorder(d.border.seed, d.border.richness, palOf(d)); d.border.origin = 'generated'; }
  if (Array.isArray(s.sheets) && s.sheets.length === d.sheets.length) {
    d.sheets.forEach((def, i) => {
      const ps = s.sheets[i] && s.sheets[i].panels;
      if (Array.isArray(ps) && ps.length === def.panels.length) def.panels = ps.map(p => ({ blocks: (p && Array.isArray(p.blocks) ? p.blocks : []).map(cleanBlock).filter(Boolean) }));
    });
  }
  fitSize(d.paper);
  return d;
}
// Snap sizes to 1/8 in, keep every card printable on some paper (widths give way, since the height is shared),
// and move a card up to larger paper when it outgrows its own. A √2 set first derives its widths from the height, mat
// and moulding (Art.root2Set says why if the height or mat had to give way). Returns { moved: card kinds whose paper
// changed, why }.
function fitSize(P) {
  let why = null;
  if (P.fit === 'root2') {
    const r = Art.root2Set(P.height, P.mat, P.moulding);
    why = r.why;
    Object.assign(P, { height: r.height, sideW: r.sideW, centerW: r.centerW, mat: r.mat, moulding: r.moulding });
  }
  P.height = eighth(clamp(P.height, 3, Art.MAX_LONG));
  const moved = [];
  for (const k of ['side', 'center']) {
    const wk = k + 'W';
    P[wk] = eighth(clamp(P[wk], 3, Art.MAX_LONG));
    if (Math.min(P[wk], P.height) > Art.MAX_SHORT) P[wk] = Art.MAX_SHORT;
    const p = Art.paperFor(P[k], P[wk], P.height);
    if (p !== P[k]) { P[k] = p; moved.push(k); }
  }
  return { moved, why };
}
function cleanImages(raw) {
  const out = {};
  if (raw && typeof raw === 'object') for (const [id, im] of Object.entries(raw)) {
    if (ID.test(id) && im && typeof im.src === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(im.src) && im.w > 0 && im.h > 0) out[id] = { src: im.src, w: +im.w, h: +im.h };
  }
  return out;
}
const readLS = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let state = sanitize(readLS(KEY));
// saved borders live in their own key, so they outlast any one set
const LIBKEY = 'cartagloria.borders.v1';
let library = Border.cleanLibrary(readLS(LIBKEY));
function saveLibrary() {
  try { localStorage.setItem(LIBKEY, JSON.stringify(library)); }
  catch { toast('This browser has no room left to keep your borders. Use “Save file” to keep this one with the set.'); }
}
const images = cleanImages(readLS(IMGKEY));

// undo history of serialized states; images live outside it so snapshots stay small
let saved = JSON.stringify(state);
const past = [], future = [];
function commit() {
  const now = JSON.stringify(state);
  if (now === saved) return;
  past.push(saved);
  if (past.length > 100) past.shift();
  future.length = 0;
  saved = now;
  persist();
  updateUndo();
}
function travel(from, to) {
  if (!from.length) return;
  endEdit(false);
  to.push(saved);
  saved = from.pop();
  state = JSON.parse(saved);
  refreshAll();
}
const undo = () => travel(past, future), redo = () => travel(future, past);
function updateUndo() { $('#undo').disabled = !past.length; $('#redo').disabled = !future.length; }
function usedImages() {
  const out = {};
  for (const s of state.sheets) for (const p of s.panels) for (const b of p.blocks) if (b.type === 'image' && images[b.img]) out[b.img] = images[b.img];
  return out;
}
let persistT;
function persist() {
  clearTimeout(persistT);
  persistT = setTimeout(() => {
    try { localStorage.setItem(KEY, saved); localStorage.setItem(IMGKEY, JSON.stringify(usedImages())); }
    catch { toast('This browser has no room left to keep your images. Use “Save file” to keep your work.'); }
  }, 300);
}

// ---------- geometry (inches) ----------
// The user sets each card's exact cut size; all cards share one height. The design sits EDGE inside the cut,
// so panels are measured from that inner box. u is the unit that ornament and spacing scale with, the same on every card.
function geometry(st = state) {
  const P = st.paper, H = P.height, u = Art.unit(H, P.sideW), ih = H - 2 * EDGE;
  const sheets = st.sheets.map(data => {
    const center = data.panels.length > 1, W = center ? P.centerW : P.sideW, paper = PAPERS[center ? P.center : P.side], land = W > H;
    const cols = center ? Art.columns(W - 2 * EDGE, Border.SCALE.gutter * u) : [{ x: 0, w: W - 2 * EDGE }];
    return { data, panels: cols.map(c => ({ ...c, h: ih })), page: center ? 'center' : 'side', paperName: paper[0], land,
      pageW: land ? paper[2] : paper[1], pageH: land ? paper[1] : paper[2], cardW: W, cardH: H, u };
  });
  return { H, u, sheets };
}

// ---------- rendering ----------
const stage = $('#stage'), work = $('#work'), bar = $('#blockbar'), wrap = $('#designWrap');
let G = null, view = 'design', sel = null, editing = null, drag = null;
let fitCache = {}, layoutPrev = '', fontsTick = 0, zoom = 0, curZ = 1, panX = 0, panY = 0;
const borderCache = new Map(), dcCache = new Map(), processed = new Map();
const memo = (map, key, fn) => { if (!map.has(key)) { if (map.size > 300) map.clear(); map.set(key, fn()); } return map.get(key); };
// Ornament is shown as an <img> of its SVG, not inline: one image instead of tens of thousands of nodes, so the page
// repaints fast while you type or pan. Chrome still prints it as vectors. Past 80 URLs, the oldest one not on the page is freed.
const imgURLs = new Map();
function svgImg(svg, W, H, vb = `0 0 ${f2(W)} ${f2(H)}`, cls = 'border') {
  const key = vb + svg;
  let url = imgURLs.get(key);
  if (url) imgURLs.delete(key);
  else url = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${f2(W)}" height="${f2(H)}" viewBox="${vb}">${svg}</svg>`], { type: 'image/svg+xml' }));
  imgURLs.set(key, url);
  if (imgURLs.size > 80) for (const [k, u] of imgURLs) if (!document.querySelector(`img[src="${u}"]`)) { imgURLs.delete(k); loaded.delete(u); URL.revokeObjectURL(u); break; }
  return `<img class="${cls}" src="${url}" width="${f2(W)}" height="${f2(H)}" alt="" draggable="false">`;
}
// A new border image takes a moment to load. Until it has, each card keeps showing the picture it had, so nothing blinks.
const loaded = new Set();
function holdOld(shown) {
  stage.querySelectorAll('img.border').forEach((img, i) => {
    const url = img.src, old = shown[i];
    if (!old || old === url || loaded.has(url)) return;
    img.src = old;
    const n = new Image();
    n.src = url;
    n.decode().catch(() => {}).then(() => {
      loaded.add(url);
      if (img.isConnected && img.src === old) { img.src = url; if (view === 'altar') schedule(); }
    });
  });
}

let raf = 0, pending = false;
function schedule() {
  if (editing) { pending = true; return; }
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); });
}

function render(opt = {}) {
  pending = false;
  const before = opt.flip ? rects() : null;
  G = geometry();
  applyVars();
  const pal = palOf();
  const spec = state.border.spec;
  const shown = [...stage.querySelectorAll('img.border')].map(i => i.src);
  stage.innerHTML = G.sheets.map((s, si) => sheetHTML(s, si, spec, pal)).join('');
  holdOld(shown);
  const key = JSON.stringify([state.paper.side, state.paper.center, state.paper.height, state.paper.sideW, state.paper.centerW, state.paper.shape,
    state.border.spec, state.border.width, state.border.center, state.border.divider, state.type, state.sheets, fontsTick]);
  if (key !== layoutPrev) { fitAll(); layoutPrev = key; } else applyFit();
  pageCSS();
  layoutStage();
  if (view === 'altar') renderAltar();
  if (before) flip(before);
  placeBar();
}

function applyVars() {
  const T = state.type, s = work.style, A = state.age;
  const vars = {
    '--paper': state.paper.color, '--ink': T.ink, '--rubric': T.red,
    '--body': `"${T.body}", serif`, '--title': `"${T.title}", serif`, '--rubricf': `"${T.rubric}", serif`,
    '--lh': T.leading, '--track': T.tracking + 'em', '--ws': T.wordSpacing + 'em', '--dcl': T.dcLines,
    '--align': T.justify ? 'justify' : 'left', '--toning': A.toning, '--foxing': A.foxing,
  };
  for (const [k, v] of Object.entries(vars)) s.setProperty(k, v);
  work.classList.toggle('aged', A.wear > 0);
  work.classList.toggle('toned', A.toning > 0 || A.foxing > 0);
  $('#defs').innerHTML = ageDefs(A);
}

function ageDefs(a) {
  const w = a.wear, fx = a.foxing, n = v => v.toFixed(3);
  return `<filter id="f-age" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="1" seed="4" result="fine"/>
<feDisplacementMap in="SourceGraphic" in2="fine" scale="${n(w * 1.8)}" xChannelSelector="R" yChannelSelector="G" result="rough"/>
<feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="3" seed="9" result="blot"/>
<feColorMatrix in="blot" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${n(-1.5 * w)} 0 0 0 ${n(1 + 0.42 * w)}" result="blotA"/>
<feColorMatrix in="fine" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 10 0 0 0 ${n(-10 * (0.3 * w - 0.02))}" result="speck"/>
<feComposite in="rough" in2="blotA" operator="in" result="a"/>
<feComposite in="a" in2="speck" operator="in" result="b"/>
<feColorMatrix in="b" type="saturate" values="${n(1 - 0.35 * w)}"/>
</filter>
<filter id="f-fox" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency="0.085" numOctaves="2" seed="21"/>
<feColorMatrix type="matrix" values="0 0 0 0 .55 0 0 0 0 .36 0 0 0 0 .17 -22 0 0 0 ${n(22 * (0.24 + 0.08 * fx))}"/>
<feGaussianBlur stdDeviation=".5"/>
</filter>`;
}

const TONE = `<svg class="tone" width="100%" height="100%" aria-hidden="true"><defs><radialGradient id="tg" r="72%"><stop offset="55%" stop-color="#8d6534" stop-opacity="0"/><stop offset="100%" stop-color="#7a5326" stop-opacity=".9"/></radialGradient></defs><rect width="100%" height="100%" fill="#c4a36a" class="t-wash"/><rect width="100%" height="100%" fill="url(#tg)" class="t-edge"/><rect width="100%" height="100%" filter="url(#f-fox)" class="t-fox"/></svg>`;

// The border-only drawing for one card face, in face px: { svg, top, W, H, boxes, single }.
// boxes say where each column's text goes; in one-frame mode svg also holds the dividers between columns.
// top is the pieces' layer, drawn above the text: per box (box.top) on cards with a frame per column, face-wide in one-frame mode.
function faceSVG(s, spec, pal) {
  const u = s.u * PX, e = EDGE * PX, fw = s.cardW * PX - 2 * e, fh = s.cardH * PX - 2 * e, wd = state.border.width, shape = state.paper.shape;
  const draw = (sh, W) => memo(borderCache, JSON.stringify([spec, palKey(), sh, W, fh, u, wd]), () => borderSVG(spec, pal, sh, W, fh, u, wd));
  if (single(s)) {
    // one frame round the whole card; the columns sit inside it, split by a narrow band, a line, or a gap
    const o = draw('square', fw), div = Border.dividerSVG(spec, pal, state.border.divider, u, wd), y = o.inset, h = fh - 2 * o.inset - o.bottom;
    const inner = fw - 2 * o.inset - (s.panels.length - 1) * div.w, total = s.panels.reduce((a, g) => a + g.w, 0);
    let x = o.inset, svg = o.svg;
    const boxes = s.panels.map((g, i) => {
      if (i) { svg += div.draw(x, y, h); x += div.w; }
      const b = { x, y, W: inner * g.w / total, H: h };
      x += b.W;
      return { ...b, svg: Art.columnArch(shape, b.W, b.H, u, pal), top: '', ins: Border.SCALE.inset * u, bottom: 0 };
    });
    return { svg, top: o.top, W: fw, H: fh, boxes, single: true };
  }
  const boxes = s.panels.map(g => { const W = g.w * PX, b = draw(shape, W); return { x: g.x * PX, y: 0, W, H: fh, svg: b.svg, top: b.top, ins: b.inset + Border.SCALE.inset * u, bottom: b.bottom }; });
  const at = k => boxes.map(b => `<g transform="translate(${f2(b.x)} 0)">${b[k]}</g>`).join('');
  return { svg: at('svg'), top: at('top'), W: fw, H: fh, boxes, single: false };
}

function sheetHTML(s, si, spec, pal) {
  const pw = s.pageW * PX, ph = s.pageH * PX, cw = s.cardW * PX, ch = s.cardH * PX, cx = (pw - cw) / 2, cy = (ph - ch) / 2, e = EDGE * PX;
  const face = faceSVG(s, spec, pal);
  // One-frame card: the frame, the panels and the pieces share one ink group, so pieces cover text and still multiply onto the paper.
  const cols = s.panels.map((g, pi) => panelHTML(s.data.panels[pi], face.boxes[pi], si, pi, pal)).join('');
  const panels = face.single ? `<div class="ink">${svgImg(face.svg, face.W, face.H)}${cols}${svgImg(face.top, face.W, face.H, undefined, 'border pieces')}</div>` : cols;
  const badges = s.panels.map((g, pi) => `<b class="pt no-print" data-pt="${si}-${pi}" style="left:${f2(cx + e + (g.x + g.w / 2) * PX)}px;top:${f2(cy + ch + 10)}px"></b>`).join('');
  return `<section class="sheet" data-i="${si}" data-page="${s.page}" style="width:${f2(pw)}px;height:${f2(ph)}px">` +
    `<div class="card" style="left:${f2(cx)}px;top:${f2(cy)}px;width:${f2(cw)}px;height:${f2(ch)}px"><div class="face" style="left:${f2(e)}px;top:${f2(e)}px;width:${f2(face.W)}px;height:${f2(face.H)}px">${panels}</div>${TONE}</div>` +
    crop(pw, ph, cx, cy, cw, ch) + badges +
    `<div class="meta no-print">${Latin.esc(s.data.name)}<span>${s.paperName} ${s.land ? 'landscape' : 'portrait'}, card ${inch(s.cardW)} × ${inch(s.cardH)} in</span></div></section>`;
}

function crop(pw, ph, x, y, w, h) {
  const gap = 9, L = 24;
  let d = '';
  for (const X of [x, x + w]) for (const Y of [y, y + h]) {
    const sx = X === x ? -1 : 1, sy = Y === y ? -1 : 1;
    d += `M${f2(X + sx * gap)},${f2(Y)}h${sx * L}M${f2(X)},${f2(Y + sy * gap)}v${sy * L}`;
  }
  // the margin can be as narrow as 1/4 in, which printers partly clip, so a faint cut line backs up the marks; it falls in the hidden edge
  return `<svg class="crop" width="${f2(pw)}" height="${f2(ph)}" aria-hidden="true"><path d="${d}" stroke="#000" stroke-width=".5" fill="none"/><rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" stroke="#bbb" stroke-width=".5" fill="none"/></svg>`;
}

const single = s => s.page === 'center' && state.border.center === 'single';

// box: where the panel sits on the card (px), its ornament svg, and the inset of its text
function panelHTML(p, box, si, pi, pal) {
  const shape = state.paper.shape, { W, H, ins } = box, u = G.u * PX;
  const cw = W - 2 * ins, th = H - 2 * ins - box.bottom;
  let tymp = '', minTop = 0;
  const tb = p.blocks.find(x => x.type === 'image' && x.place === 'arch' && images[x.img]);
  if (tb) {
    const yc = x => Math.max(0, topY(shape, W, ins, x + ins) - ins), ih = yc(0) + cw * tb.size * 0.6, pts = [];
    for (let k = 0; k <= 40; k++) { const x = cw * k / 40; pts.push(`${f2(x)}px ${f2(yc(x))}px`); }
    pts.push(`${f2(cw)}px ${f2(ih)}px`, `0px ${f2(ih)}px`);
    tymp = `<img class="blk tymp" data-id="${tb.id}" src="${imgSrc(tb)}" alt="" style="left:${f2(ins)}px;top:${f2(ins)}px;width:${f2(cw)}px;height:${f2(ih)}px;clip-path:polygon(${pts.join(',')})">`;
    minTop = ih + Border.SCALE.gap * u;
  }
  const c = archCarve(shape, W, ins, cw, minTop);
  // left/right interleaved: a float may not sit higher than any float before it in the source.
  // The trailing zero-size slice is room for an initial that straddles the spring (see carveInitials).
  const floats = c ? c.map(s => { const st = `width:${f2(s.w)}px;height:${f2(s.h)}px`; return `<i class="arch-l" data-w="${f2(s.w)}" data-h="${f2(s.h)}" style="${st}"></i><i class="arch-r" style="${st}"></i>`; }).join('') + '<i class="arch-l" data-w="0" data-h="0"></i>' : '';
  const blocks = p.blocks.filter(x => x !== tb).map(x => blockHTML(x, pal)).join('');
  return `<div class="panel" data-sheet="${si}" data-panel="${pi}" style="left:${f2(box.x)}px;top:${f2(box.y)}px;width:${f2(W)}px;height:${f2(H)}px"><div class="ink">` +
    `${svgImg(box.svg, W, H)}${tymp}` +
    `<div class="text" lang="la" data-fit="${si}-${pi}" style="left:${f2(ins)}px;top:${f2(ins)}px;width:${f2(cw)}px;height:${f2(th)}px">${floats}${blocks}</div>` +
    `${svgImg(box.top, W, H, undefined, 'border pieces')}</div></div>`;
}

function blockHTML(b, pal) {
  const T = state.type, o = { hyph: T.hyphens && T.justify, cross: T.cross };
  const wrap = inner => `<div class="blk b-${b.type}" data-id="${b.id}"><div class="tx">${inner}</div></div>`;
  if (b.type === 'image') {
    const im = images[b.img];
    if (!im) return '';
    return `<div class="blk b-image place-${b.place === 'arch' ? 'wide' : b.place}" data-id="${b.id}" style="--sz:${b.size}"><img src="${imgSrc(b)}" alt="" style="aspect-ratio:${im.w}/${im.h}"></div>`;
  }
  if (b.type === 'prayer') {
    const sp = Latin.splitInitial(b.text);
    if (sp) {
      const dc = memo(dcCache, [sp.cap, T.dcStyle, palKey(), T.dcFont, b.id].join('|'), () => dropCap(sp.cap, T.dcStyle, pal, T.dcFont, hash(b.id)));
      return wrap(`${dc}<span class="fw">${Latin.esc(sp.word)}</span>${Latin.inline(sp.rest, o)}`);
    }
  }
  return wrap(Latin.inline(b.text, b.type === 'prayer' || b.type === 'verse' ? o : { cross: T.cross }));
}

// Initials are floats, and CSS won't place a float above an earlier one, so inside the arch they would sink
// below the last arch slice. There, pin the initial absolutely and widen the slices beside it instead.
function carveInitials(el) {
  const ls = [...el.querySelectorAll('.arch-l')];
  if (!ls.length) return;
  for (const s of ls) { s.style.width = s.dataset.w + 'px'; s.style.height = s.dataset.h + 'px'; }
  el.querySelectorAll('.dc.abs').forEach(d => { d.classList.remove('abs'); d.style.left = d.style.top = ''; });
  const tail = ls[ls.length - 1], spring = ls.reduce((y, s) => y + +s.dataset.h, 0);
  for (const dc of el.querySelectorAll('.b-prayer .dc')) {
    // a block at the very top has its first line pushed down past the closed first slice
    const cs = getComputedStyle(dc), top = Math.max(dc.closest('.blk').offsetTop, +ls[0].dataset.h) + parseFloat(cs.marginTop);
    if (top >= spring) break;
    const h = parseFloat(cs.height), w = parseFloat(cs.width) + parseFloat(cs.marginRight); // svg has no offset sizes
    let y = 0, x = 0;
    for (const s of ls) { const sh = +s.dataset.h; if (y + sh > top && y < top + h) x = Math.max(x, +s.dataset.w); y += sh; }
    dc.classList.add('abs');
    dc.style.left = x + 'px';
    dc.style.top = top + 'px';
    y = 0;
    for (const s of ls) { const sh = +s.dataset.h; if (y + sh > top && y < top + h) s.style.width = Math.max(+s.dataset.w, x + w) + 'px'; y += sh; }
    if (top + h > spring) { tail.style.height = top + h - spring + 'px'; tail.style.width = x + w + 'px'; }
  }
}

// ---------- fitting: largest size (up to the chosen maximum) at which each panel's text fits ----------
function fitEl(el, max, prev) {
  const avail = el.clientHeight + 0.5;
  const ok = s => { el.style.fontSize = s + 'px'; carveInitials(el); return el.scrollHeight <= avail; };
  if (ok(max)) return max;
  let lo = 2, hi = max;
  if (prev && prev < max) {
    const a = Math.max(2, prev * 0.8), b = Math.min(max, prev * 1.2);
    if (ok(a)) lo = a;
    if (b < max && !ok(b)) hi = b;
  }
  while (hi - lo > 0.04) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; }
  ok(lo);
  return lo;
}
function fitAll() {
  const max = state.type.size * PT;
  stage.querySelectorAll('.text').forEach(el => { fitCache[el.dataset.fit] = fitEl(el, max, fitCache[el.dataset.fit]); });
  badges();
}
function applyFit() {
  stage.querySelectorAll('.text').forEach(el => { const s = fitCache[el.dataset.fit]; if (s) el.style.fontSize = s + 'px'; carveInitials(el); });
  badges();
}
function refitOne(node) {
  const el = node.closest('.text');
  if (!el) return;
  fitCache[el.dataset.fit] = fitEl(el, state.type.size * PT, fitCache[el.dataset.fit]);
  badges();
}
function badges() {
  stage.querySelectorAll('.pt').forEach(b => {
    const px = fitCache[b.dataset.pt];
    if (!px) return;
    const pt = px / PT, full = px <= 2.05;
    b.textContent = full ? 'Too much text' : `${pt.toFixed(1)} pt`;
    b.classList.toggle('warn', pt < 6.5);
    b.title = pt < 6.5 ? 'Small for reading at the altar: use larger paper, a narrower border or less text.' : 'Text size after fitting to the card';
  });
}

function pageCSS() {
  const s = G.sheets.find(x => x.page === 'side'), c = G.sheets.find(x => x.page === 'center');
  $('#pagecss').textContent = `@page { margin: 0 } @page side { size: ${s.pageW}in ${s.pageH}in; margin: 0 } @page center { size: ${c.pageW}in ${c.pageH}in; margin: 0 }`;
}

// the desk is a pan-and-zoom canvas: zoom 0 means fit and centre, otherwise curZ/panX/panY hold the view
const ZMIN = 0.15, ZMAX = 3;
function layoutStage() {
  const bw = wrap.clientWidth, bh = wrap.clientHeight, w = stage.offsetWidth * curZ, h = stage.offsetHeight * curZ;
  if (!zoom) {
    curZ = Math.min(bw / stage.offsetWidth, bh / stage.offsetHeight) * 0.995;
    panX = (bw - stage.offsetWidth * curZ) / 2;
    panY = (bh - stage.offsetHeight * curZ) / 2;
  } else {
    const m = 120; // keep at least this much of the cards on screen
    panX = Math.min(bw - m, Math.max(m - w, panX));
    panY = Math.min(bh - m, Math.max(m - h, panY));
  }
  stage.style.transform = `translate(${panX}px,${panY}px) scale(${curZ})`;
  $('#zoom').value = curZ;
  placeBar();
}
function zoomAt(z, cx, cy) {
  const r = wrap.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
  z = Math.min(ZMAX, Math.max(ZMIN, z));
  panX = x - (x - panX) * z / curZ;
  panY = y - (y - panY) * z / curZ;
  zoom = curZ = z;
  layoutStage();
}
const panBy = (dx, dy) => { zoom = curZ; panX += dx; panY += dy; layoutStage(); };

// FLIP: blocks glide to their new places after a move, insert or delete
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
function rects() { const m = new Map(); stage.querySelectorAll('.blk').forEach(el => m.set(el.dataset.id, el.getBoundingClientRect())); return m; }
function flip(before) {
  if (reduceMotion.matches) return;
  stage.querySelectorAll('.blk').forEach(el => {
    const a = before.get(el.dataset.id);
    if (!a) return;
    const b = el.getBoundingClientRect(), dx = (a.left - b.left) / curZ, dy = (a.top - b.top) / curZ;
    if (Math.abs(dx) + Math.abs(dy) < 1) return;
    el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.7,.2,1)' });
  });
}

// ---------- the altar preview ----------
function renderAltar() {
  const A = $('#altar'), row = document.createElement('div');
  row.className = 'altar-row';
  const gap = 0.12 * G.H * PX;
  let totalW = 0, maxH = 0;
  G.sheets.forEach((s, si) => {
    const src = stage.querySelector(`.sheet[data-i="${si}"] .card`);
    if (!src) return;
    const cw = s.cardW * PX, ch = s.cardH * PX, card = src.cloneNode(true);
    card.querySelectorAll('[contenteditable]').forEach(e => e.removeAttribute('contenteditable'));
    card.querySelectorAll('.sel').forEach(e => e.classList.remove('sel'));
    card.style.left = card.style.top = '0px';
    const fr = single(s) ? frameSVG(state.frame, cw, ch, [{ x: 0, w: cw, h: ch }], 'square', G.u * PX)
      : frameSVG(state.frame, cw, ch, s.panels.map(g => ({ x: (g.x + EDGE) * PX, y: EDGE * PX, w: g.w * PX, h: g.h * PX })), state.paper.shape, G.u * PX);
    if (fr.clip) card.style.clipPath = `path('${fr.clip}')`;
    const item = document.createElement('div');
    item.className = 'altar-item';
    item.style.cssText = `width:${cw}px;height:${ch}px;margin:0 ${gap / 2 + fr.pad}px`;
    item.innerHTML = '<div class="altar-shadow"></div>';
    item.append(card);
    item.insertAdjacentHTML('beforeend', fr.svg);
    row.append(item);
    totalW += cw + gap + 2 * fr.pad;
    maxH = Math.max(maxH, ch + 2 * fr.pad);
  });
  A.replaceChildren(row);
  const k = Math.min(A.clientWidth * 0.94 / totalW, A.clientHeight * 0.68 / maxH);
  row.style.transform = `translateX(-50%) scale(${k})`;
}
function setView(v) {
  endEdit();
  view = v;
  document.querySelectorAll('#viewSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
  work.classList.toggle('mode-altar', v === 'altar');
  $('#altar').hidden = v !== 'altar';
  if (v === 'altar') renderAltar();
  placeBar();
}

// ---------- images ----------
async function addImage(file) {
  try {
    const url = URL.createObjectURL(file), img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const id = uid();
    images[id] = { src: c.toDataURL('image/jpeg', 0.86), w: c.width, h: c.height };
    return id;
  } catch {
    toast('That file could not be opened as an image.');
    return null;
  }
}
const newImageBlock = img => ({ id: uid(), type: 'image', img, place: 'wide', size: 0.8, style: 'original' });

// Engraving = Atkinson-dithered single ink; duotone = continuous single ink. Both print in the palette's ink.
function imgSrc(b) {
  const im = images[b.img];
  if (!im) return '';
  if (b.style === 'original') return im.src;
  const ink = palOf().ink, key = b.img + b.style + ink;
  if (processed.has(key)) return processed.get(key) || im.src;
  processed.set(key, null);
  treat(im.src, b.style, ink).then(url => { processed.set(key, url); schedule(); }).catch(() => processed.delete(key));
  return im.src;
}
async function treat(src, style, ink) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const k = Math.min(1, (style === 'engraving' ? 700 : 1400) / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h), p = d.data, L = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) L[i] = 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2];
  if (style === 'engraving') {
    for (let i = 0; i < L.length; i++) L[i] = (L[i] - 128) * 1.2 + 142;
    const nb = [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, o = L[i], nv = o < 128 ? 0 : 255, e = (o - nv) / 8;
      L[i] = nv;
      for (const [dx, dy] of nb) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < w && yy < h) L[yy * w + xx] += e; }
    }
  }
  const [ir, ig, ib] = [1, 3, 5].map(j => parseInt(ink.slice(j, j + 2), 16));
  for (let i = 0; i < w * h; i++) {
    const t = clamp(L[i] / 255, 0, 1);
    p[4 * i] = ir + (255 - ir) * t; p[4 * i + 1] = ig + (255 - ig) * t; p[4 * i + 2] = ib + (255 - ib) * t; p[4 * i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return c.toDataURL('image/png');
}

// ---------- blocks: find, edit, move ----------
function find(id) {
  for (let si = 0; si < state.sheets.length; si++) for (let pi = 0; pi < state.sheets[si].panels.length; pi++) {
    const panel = state.sheets[si].panels[pi], index = panel.blocks.findIndex(b => b.id === id);
    if (index >= 0) return { si, pi, panel, index, block: panel.blocks[index] };
  }
  return null;
}
function select(id) { sel = id; placeBar(); }

function startEdit(blk, x, y) {
  const f = find(blk.dataset.id), tx = blk.querySelector('.tx');
  if (!f || !tx) return;
  tx.textContent = f.block.text;
  tx.contentEditable = 'plaintext-only';
  if (tx.contentEditable !== 'plaintext-only') tx.contentEditable = 'true';
  editing = { id: f.block.id, tx, orig: f.block.text };
  tx.focus();
  const r = document.createRange(), pos = x != null && caretAt(x, y);
  if (Object.values(PLACEHOLDER).includes(f.block.text)) r.selectNodeContents(tx);
  else if (pos && tx.contains(pos.node)) { r.setStart(pos.node, pos.offset); r.collapse(true); }
  else { r.selectNodeContents(tx); r.collapse(false); }
  getSelection().removeAllRanges();
  getSelection().addRange(r);
  tx.addEventListener('input', onEditInput);
  tx.addEventListener('keydown', onEditKey);
  tx.addEventListener('blur', () => endEdit());
  refitOne(tx);
  placeBar();
}
function caretAt(x, y) {
  if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); return p && { node: p.offsetNode, offset: p.offset }; }
  const r = document.caretRangeFromPoint && document.caretRangeFromPoint(x, y);
  return r && { node: r.startContainer, offset: r.startOffset };
}
function onEditInput() {
  const f = editing && find(editing.id);
  if (!f) return;
  f.block.text = editing.tx.innerText.replace(/\n$/, '');
  refitOne(editing.tx);
  placeBar();
}
function onEditKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); endEdit(); }
  else if (e.key === 'Escape') { const f = find(editing.id); if (f) f.block.text = editing.orig; endEdit(); }
}
function endEdit(doRender = true) {
  if (!editing) return;
  const ed = editing;
  editing = null;
  const f = find(ed.id);
  if (f) {
    const t = f.block.text.trim();
    if (!t) { f.panel.blocks.splice(f.index, 1); if (sel === ed.id) sel = null; }
    else f.block.text = t;
  }
  commit();
  if (doRender) render({ flip: true });
}

function insertAfter(block, edit) {
  const f = sel && find(sel);
  if (f) f.panel.blocks.splice(f.index + 1, 0, block);
  else state.sheets[1].panels[1].blocks.push(block);
  sel = block.id;
  commit();
  render({ flip: true });
  const el = stage.querySelector(`.blk[data-id="${block.id}"]`);
  if (el) { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (edit) startEdit(el); }
}
function moveBy(dir) {
  const f = find(sel);
  if (!f) return;
  const sheet = state.sheets[f.si];
  f.panel.blocks.splice(f.index, 1);
  let pi = f.pi, idx = f.index + dir;
  if (idx < 0) { if (pi > 0) { pi--; idx = sheet.panels[pi].blocks.length; } else idx = 0; }
  else if (idx > sheet.panels[pi].blocks.length) { if (pi < sheet.panels.length - 1) { pi++; idx = 0; } else idx = sheet.panels[pi].blocks.length; }
  sheet.panels[pi].blocks.splice(idx, 0, f.block);
  commit();
  render({ flip: true });
}
function moveTo(id, t) {
  const f = find(id);
  if (!f || t.id === id) return;
  f.panel.blocks.splice(f.index, 1);
  if (t.id) { const g = find(t.id); g.panel.blocks.splice(g.index + (t.after ? 1 : 0), 0, f.block); }
  else state.sheets[t.si].panels[t.pi].blocks.push(f.block);
  commit();
  render({ flip: true });
}
function del() {
  const f = sel && find(sel);
  if (!f) return;
  f.panel.blocks.splice(f.index, 1);
  sel = null;
  commit();
  render({ flip: true });
  toast('Deleted. Undo brings it back.');
}

function placeBar() {
  stage.querySelectorAll('.blk.sel').forEach(e => e.classList.remove('sel'));
  const el = sel && view === 'design' && stage.querySelector(`.blk[data-id="${sel}"]`), f = el && find(sel);
  if (!f) { bar.hidden = true; return; }
  el.classList.add('sel');
  const img = f.block.type === 'image';
  $('#bbType').style.display = img ? 'none' : '';
  $('#bbImg').style.display = img ? '' : 'none';
  if (img) { $('#bbPlace').value = f.block.place; $('#bbSize').value = f.block.size; $('#bbStyle').value = f.block.style; }
  else $('#bbType').value = f.block.type;
  bar.hidden = false;
  const r = el.getBoundingClientRect(), bh = bar.offsetHeight, bw = bar.offsetWidth;
  let top = r.top - bh - 10;
  if (top < 52) top = Math.min(r.bottom + 10, innerHeight - bh - 52);
  bar.style.top = top + 'px';
  bar.style.left = clamp(r.left, 8, innerWidth - bw - 8) + 'px';
}

// ---------- controls ----------
const side = $('#side');
const pct = v => (v ? Math.round(v * 100) + '%' : 'Off');
const FMT = {
  'border.width': v => Math.round(v * 100) + '%', 'type.size': v => v + ' pt', 'type.leading': v => v.toFixed(2),
  'type.tracking': v => (v > 0 ? '+' : '') + v.toFixed(3) + ' em', 'type.wordSpacing': v => (v > 0 ? '+' : '') + v.toFixed(2) + ' em',
  'type.dcLines': v => v + ' lines', 'age.wear': pct, 'age.toning': pct, 'age.foxing': pct,
};
function shapeIcon(v) {
  return `<svg width="22" height="32" viewBox="0 0 22 32" aria-hidden="true"><path d="${Art.pathD(Art.outlinePts(v, 22, 32, 1.5, 24))}" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;
}
function buildControls() {
  side.querySelectorAll('select[data-opts]').forEach(s => {
    const o = s.dataset.opts;
    const items = o === 'papers' ? Object.entries(PAPERS).map(([k, v]) => [k, `${v[0]}, ${v[1]} × ${v[2]} in`]) : FONTS[o].map(n => [n, n]);
    s.innerHTML = items.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  });
  for (const [k, list] of Object.entries(FRAME_SIZES)) {
    $(`select[data-preset="${k}"]`).innerHTML = '<option value="">Frame sizes…</option>' +
      list.map(([w, h, mat], i) => `<option value="${i}">${inch(w)} × ${inch(h)} in, or ${mat} with a mat</option>`).join('');
  }
  $('#paperSw').innerHTML = PAPER_COLORS.map(([n, c]) => `<label title="${n}"><input type="radio" name="paper.color" value="${c}" aria-label="${n}"><span style="background:${c}"></span></label>`).join('') +
    `<input type="color" class="custom" data-k="paper.color" title="Another paper colour" aria-label="Another paper colour">`;
  $('#shapeSw').innerHTML = SHAPES.map(([v, n]) => `<label><input type="radio" name="paper.shape" value="${v}"><span>${shapeIcon(v)}${n}</span></label>`).join('');
  $('#redSw').innerHTML = REDS.map(([n, c]) => `<label title="${n}"><input type="radio" name="type.red" value="${c}" aria-label="${n}"><span style="background:${c}"></span></label>`).join('');
  $('#frameSw').innerHTML = FRAMES.map(([v, n]) => `<label><input type="radio" name="frame" value="${v}"><span>${n}</span></label>`).join('');
  const opts = TYPES.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
  $('#bbType').innerHTML = opts;
  $('#bbAdd').innerHTML = `<option value="">Add below…</option>${opts}<option value="image">Image…</option>`;
}
function dcTiles() {
  const pal = palOf();
  $('#dcSw').innerHTML = DC_STYLES.map(([v, n]) => `<label title="${n}"><input type="radio" name="type.dcStyle" value="${v}" aria-label="${n} initials"><span>${dropCap('D', v, pal, state.type.dcFont, 5)}</span></label>`).join('');
}
function syncControls() {
  // rebuilt only when the set's own palette changes: replacing a radio mid-click would lose its change event
  const tiles = palTiles('border.palette', false);
  if ($('#palSw').dataset.html !== tiles) { $('#palSw').innerHTML = tiles; $('#palSw').dataset.html = tiles; }
  side.querySelectorAll('[data-k]').forEach(el => { const v = getK(state, el.dataset.k); if (el.type === 'checkbox') el.checked = v; else el.value = v; });
  side.querySelectorAll('input[type=radio]').forEach(el => { el.checked = String(getK(state, el.name)) === el.value; });
  $('#dividerField').hidden = state.border.center !== 'single';
  $('#richField').hidden = state.border.origin !== 'generated';
  const P = state.paper, r2 = P.fit === 'root2';
  $('#root2Fields').hidden = $('#framer').hidden = !r2;
  side.querySelectorAll('select[data-preset]').forEach(el => { el.hidden = r2; });
  side.querySelectorAll('[data-k="paper.sideW"], [data-k="paper.centerW"]').forEach(el => { el.readOnly = r2; });
  if (r2) {
    const x = ([w, h]) => `${inch(w)} × ${inch(h)} in`, b = P.mat + P.moulding;
    const line = (name, w) => { const f = Art.framed(w, P.height, b); return `${name}: cut ${x([w, P.height])}, mat opening ${x(f.opening)}, frame ${x(f.outside)}.`; };
    $('#framerNums').innerHTML = line('Side cards', P.sideW) + '<br>' + line('Center card', P.centerW);
  }
  borderOptions();
  outputs();
}
// The border chooser: the generated border (or the user's unsaved one), then the ready-made borders, then the user's saved ones.
function borderOptions() {
  const b = state.border, opt = (v, n) => `<option value="${v}">${Latin.esc(n)}</option>`;
  const cur = b.origin === 'builtin' ? Border.BUILTIN.find(x => x.name === b.name) : b.origin === 'saved' ? library.find(x => x.name.toLowerCase() === b.name.toLowerCase()) : null;
  const value = b.origin === 'generated' ? 'gen' : cur ? (b.origin === 'builtin' ? 'b:' : 's:') + cur.id : 'own';
  $('#borderPick').innerHTML = (value === 'gen' ? opt('gen', 'Generated') : value === 'own' ? opt('own', b.name || 'Your own') : '') +
    `<optgroup label="Ready-made">${Border.BUILTIN.map(x => opt('b:' + x.id, x.name)).join('')}</optgroup>` +
    (library.length ? `<optgroup label="Yours">${library.map(x => opt('s:' + x.id, x.name)).join('')}</optgroup>` : '');
  $('#borderPick').value = value;
}
// Put a ready-made or saved border on the whole set, with the palette it was made in. Undo brings the last one back.
function applyBorder(entry, origin) {
  Object.assign(state.border, { spec: structuredClone(entry.spec), palette: entry.spec.palette, origin, name: entry.name });
  if (entry.spec.palette === 'custom') state.border.custom = structuredClone(entry.spec.custom);
  commit();
  dcTiles();
  syncControls();
  schedule();
}
// Switch palette (a built-in key, or 'custom' with its colours). A generated border is generated again, so its colour
// roles suit the new palette's lightness; designed and saved borders keep their slots. The caller commits.
function applyPalette(key, custom) {
  const b = state.border;
  b.palette = key;
  if (custom) b.custom = custom;
  if (b.origin === 'generated') b.spec = genBorder(b.seed, b.richness, palOf());
}
function outputs() {
  side.querySelectorAll('output[data-for]').forEach(o => { o.textContent = FMT[o.dataset.for](getK(state, o.dataset.for)); });
  const note = $('#borderNote'), reach = Border.reachNotes(state.border.spec, state.border.width); // a piece reaching into the text
  note.textContent = reach.join(' ');
  note.hidden = !reach.length;
  $('#paperName').textContent = (PAPER_COLORS.find(p => p[1] === state.paper.color) || ['Your colour'])[0];
}
// After any size or paper change: tidy the sizes, step up the paper if a card outgrew it, and say so.
function resized() {
  const { moved, why } = fitSize(state.paper), P = state.paper;
  syncControls();
  const WHY = {
    lowered: `The cards are now ${inch(P.height)} in tall, so the center card fits on the largest paper.`,
    raised: `The cards are now ${inch(P.height)} in tall, so the side cards are at least 3 in wide.`,
    mat: `The mat is now ${inch(P.mat)} in and the cards are ${inch(P.height)} in tall, so the set fits on the largest paper.`,
  };
  const says = [why && WHY[why], ...moved.map(k => `${k === 'side' ? 'The side cards now print' : 'The center card now prints'} on ${PAPERS[P[k]][0]} so ${k === 'side' ? 'they fit' : 'it fits'}.`)].filter(Boolean);
  if (says.length) toast(says.join(' '));
}
const SIZE_KEYS = ['paper.height', 'paper.sideW', 'paper.centerW', 'paper.side', 'paper.center', 'paper.fit', 'paper.mat', 'paper.moulding'];
function onControl(e) {
  const el = e.target, k = el.dataset.k || el.name, kind = el.dataset.preset;
  if (kind) {
    if (e.type !== 'change' || !el.value) return;
    const [w, h] = FRAME_SIZES[kind][el.value];
    Object.assign(state.paper, { [kind + 'W']: w, height: h });
    el.value = '';
    resized();
    schedule();
    return;
  }
  if (!k || getK(state, k) === undefined || (el.type === 'radio' && !el.checked)) return;
  if (el.type === 'number') {
    if (e.type === 'input') return; // apply a typed size on Enter or on leaving the box, not mid-number
    if (el.value === '' || !isFinite(+el.value)) { syncControls(); return; }
  }
  setK(state, k, el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? +el.value : el.value);
  if (SIZE_KEYS.includes(k)) resized();
  if (k === 'border.richness' && state.border.origin === 'generated') state.border.spec = genBorder(state.border.seed, state.border.richness, palOf());
  if (k === 'border.palette') applyPalette(el.value);
  if (k === 'border.palette' || k === 'type.dcFont' || k === 'type.red') { dcTiles(); syncControls(); }
  if (k === 'paper.color' || k === 'border.center') syncControls();
  outputs();
  schedule();
}
side.addEventListener('input', onControl);
side.addEventListener('change', e => { onControl(e); commit(); });

function refreshAll() {
  dcTiles();
  syncControls();
  updateUndo();
  persist();
  render({ flip: true });
  if (typeof redrawDesigner === 'function') redrawDesigner();
}

// ---------- stage interaction ----------
stage.addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  const hit = e.target.closest('.blk');
  if (editing && hit && hit.dataset.id === editing.id) return; // caret moves inside the passage being edited
  e.preventDefault();
  if (editing) endEdit();
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const blk = el && el.closest('#stage .blk');
  if (!blk) { select(null); return; }
  select(blk.dataset.id);
  if (!blk.classList.contains('b-image') && !blk.classList.contains('tymp')) startEdit(blk, e.clientX, e.clientY);
});
wrap.addEventListener('scroll', () => {
  const dx = wrap.scrollLeft, dy = wrap.scrollTop;
  wrap.scrollLeft = wrap.scrollTop = 0;
  if (dx || dy) panBy(-dx, -dy);
});
// trackpad: two fingers pan, pinch zooms (Chrome/Firefox send pinch as ctrl+wheel, Safari as gesture events).
// mouse: wheel pans (shift for sideways), ⌘/ctrl+wheel zooms, drag the desk or middle-drag anywhere to pan.
wrap.addEventListener('wheel', e => {
  e.preventDefault();
  const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? wrap.clientHeight : 1;
  if (e.ctrlKey || e.metaKey) zoomAt(curZ * Math.exp(-Math.max(-25, Math.min(25, e.deltaY * k)) * 0.01), e.clientX, e.clientY);
  else if (e.shiftKey && !e.deltaX) panBy(-e.deltaY * k, 0);
  else panBy(-e.deltaX * k, -e.deltaY * k);
}, { passive: false });
let gz = 1;
wrap.addEventListener('gesturestart', e => { e.preventDefault(); gz = curZ; });
wrap.addEventListener('gesturechange', e => { e.preventDefault(); zoomAt(gz * e.scale, e.clientX, e.clientY); });
wrap.addEventListener('pointerdown', e => {
  if (!(e.button === 1 || (e.button === 0 && !e.target.closest('.blk')))) return;
  if (e.button === 1) e.preventDefault(); // no autoscroll
  let x = e.clientX, y = e.clientY; // listen on window, not pointer capture, so the stage still gets its mousedown
  wrap.classList.add('panning');
  const move = m => { panBy(m.clientX - x, m.clientY - y); x = m.clientX; y = m.clientY; };
  const up = () => { wrap.classList.remove('panning'); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
});

bar.addEventListener('mousedown', e => {
  if (editing) endEdit();
  if (e.target.closest('button')) e.preventDefault();
});
$('#bbType').addEventListener('change', e => { const f = find(sel); if (f) { f.block.type = e.target.value; commit(); render({ flip: true }); } });
$('#bbUp').addEventListener('click', () => moveBy(-1));
$('#bbDown').addEventListener('click', () => moveBy(1));
$('#bbDel').addEventListener('click', del);
$('#bbAdd').addEventListener('change', e => {
  const t = e.target.value;
  e.target.value = '';
  if (t === 'image') $('#imgFile').click();
  else if (t) insertAfter({ id: uid(), type: t, text: PLACEHOLDER[t] }, true);
});
$('#bbPlace').addEventListener('change', e => {
  const f = find(sel);
  if (!f) return;
  f.block.place = e.target.value;
  if (f.block.place === 'arch') { f.panel.blocks.splice(f.index, 1); f.panel.blocks.unshift(f.block); if (f.block.size > 0.7) f.block.size = 0.5; }
  commit();
  render({ flip: true });
});
$('#bbSize').addEventListener('input', e => { const f = find(sel); if (f) { f.block.size = +e.target.value; schedule(); } });
$('#bbSize').addEventListener('change', commit);
$('#bbStyle').addEventListener('change', e => { const f = find(sel); if (f) { f.block.style = e.target.value; commit(); render(); } });

// drag a passage by its grip; drop before/after another passage or into an empty part of a card
const grip = $('#bbGrip');
const clearMarks = () => stage.querySelectorAll('.drop-before,.drop-after,.drop-into').forEach(e => e.classList.remove('drop-before', 'drop-after', 'drop-into'));
grip.addEventListener('pointerdown', e => {
  if (!sel) return;
  e.preventDefault();
  try { grip.setPointerCapture(e.pointerId); } catch { /* synthetic or already-released pointer */ }
  drag = { id: sel, target: null };
  document.body.classList.add('dragging');
});
grip.addEventListener('pointermove', e => {
  if (!drag) return;
  clearMarks();
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const b = el && el.closest('#stage .blk:not(.tymp)');
  if (b && b.dataset.id !== drag.id) {
    const r = b.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
    b.classList.add(after ? 'drop-after' : 'drop-before');
    drag.target = { id: b.dataset.id, after };
  } else {
    const p = !b && el && el.closest('#stage .panel');
    drag.target = p ? { si: +p.dataset.sheet, pi: +p.dataset.panel } : null;
    if (p) p.classList.add('drop-into');
  }
});
const endDrag = () => {
  if (!drag) return;
  const d = drag;
  drag = null;
  clearMarks();
  document.body.classList.remove('dragging');
  if (d.target) moveTo(d.id, d.target);
};
grip.addEventListener('pointerup', endDrag);
grip.addEventListener('pointercancel', () => { drag = null; clearMarks(); document.body.classList.remove('dragging'); });

// images: from the "Add below" menu, or dropped straight onto a card
$('#imgFile').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  const id = file && await addImage(file);
  if (id) insertAfter(newImageBlock(id));
});
work.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
work.addEventListener('drop', async e => {
  const file = [...e.dataTransfer.files].find(x => x.type.startsWith('image/'));
  if (!file || view !== 'design') return;
  e.preventDefault();
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const hit = el && el.closest('#stage .blk'), panel = el && el.closest('#stage .panel');
  const id = await addImage(file);
  if (!id) return;
  const blk = newImageBlock(id), g = hit && find(hit.dataset.id), r = panel && panel.getBoundingClientRect();
  const blocks = panel && state.sheets[+panel.dataset.sheet].panels[+panel.dataset.panel].blocks;
  if (panel && e.clientY < r.top + r.height * 0.25 && state.paper.shape !== 'square') { blk.place = 'arch'; blk.size = 0.5; blocks.unshift(blk); }
  else if (g) g.panel.blocks.splice(g.index + 1, 0, blk);
  else if (panel) blocks.push(blk);
  else state.sheets[1].panels[1].blocks.unshift(blk);
  sel = blk.id;
  commit();
  render({ flip: true });
});

// ---------- top bar ----------
$('#viewSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setView(b.dataset.view); });
$('#undo').addEventListener('click', undo);
$('#redo').addEventListener('click', redo);
$('#print').addEventListener('click', () => { endEdit(); select(null); window.print(); });
$('#save').addEventListener('click', () => {
  endEdit();
  const blob = new Blob([JSON.stringify({ app: 'cartagloria', version: 1, state, images: usedImages() })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'altar-cards.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Saved altar-cards.json');
});
$('#open').addEventListener('click', () => $('#jsonFile').click());
$('#jsonFile').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || data.app !== 'cartagloria' || !data.state) throw new Error('not a set');
    Object.assign(images, cleanImages(data.images));
    state = sanitize(data.state);
    sel = null;
    commit();
    refreshAll();
    toast(`Opened ${file.name}`);
  } catch {
    toast('That file is not a saved Cartagloria set.');
  }
});
$('#shuffle').addEventListener('click', () => {
  const b = state.border;
  b.seed = Math.floor(Math.random() * 2 ** 31);
  Object.assign(b, { spec: genBorder(b.seed, b.richness, palOf()), origin: 'generated', name: '' });
  commit();
  syncControls();
  render();
});
$('#borderPick').addEventListener('change', e => {
  const v = e.target.value, id = v.slice(2);
  const entry = v.startsWith('b:') ? Border.BUILTIN.find(x => x.id === id) : v.startsWith('s:') ? library.find(x => x.id === id) : null;
  if (entry) applyBorder(entry, v.startsWith('b:') ? 'builtin' : 'saved');
});
$('#reset').addEventListener('click', () => { state = DEFAULTS(); sel = null; commit(); refreshAll(); toast('Started over. Undo brings your set back.'); });
$('#zoom').addEventListener('input', e => { const r = wrap.getBoundingClientRect(); zoomAt(+e.target.value, r.left + r.width / 2, r.top + r.height / 2); });
$('#zoomFit').addEventListener('click', () => { zoom = 0; layoutStage(); });

document.addEventListener('keydown', e => {
  if (editing) return;
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(), field = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (mod && k === 'y') { e.preventDefault(); redo(); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !field) { e.preventDefault(); del(); }
  else if (e.key === 'Escape') select(null);
});
addEventListener('resize', () => { layoutStage(); if (view === 'altar') renderAltar(); placeBar(); });
document.fonts.addEventListener('loadingdone', () => { fontsTick++; schedule(); });
document.fonts.ready.then(() => { fontsTick++; schedule(); });

let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.hidden = true; }, 3200);
}

// backgrounds: paper grain (screen only) and red damask behind the altar
const svgURL = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
document.documentElement.style.setProperty('--grain', svgURL(`<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .42 0 0 0 0 .35 0 0 0 0 .27 .22 0 0 0 -.06'/></filter><rect width='220' height='220' filter='url(#n)'/></svg>`));
document.documentElement.style.setProperty('--damask', svgURL(`<svg xmlns='http://www.w3.org/2000/svg' width='140' height='180' viewBox='0 0 140 180'><rect width='140' height='180' fill='#6d1215'/><path d='M70 10c26 20 44 40 44 80s-18 62-44 80c-26-18-44-40-44-80s18-60 44-80z' fill='none' stroke='#8a281d' stroke-width='3'/><g fill='#83231b'><path d='M70 46c13 13 19 27 19 44s-6 31-19 44c-13-13-19-27-19-44s6-31 19-44z'/><circle r='17'/><circle cx='140' r='17'/><circle cy='180' r='17'/><circle cx='140' cy='180' r='17'/></g><g fill='#a8792f' opacity='.5'><circle cx='70' cy='90' r='5'/><circle cy='90' r='3'/><circle cx='140' cy='90' r='3'/></g></svg>`));

buildControls();
dcTiles();
syncControls();
updateUndo();
render();
