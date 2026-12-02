// Borders: band motifs, the generator, and drawing a border spec. All SVG strings.
(function (root) {
  'use strict';
  const Art = root.Art || require('./art.js');
  const { f, rng, topY, outlinePts, pathD, along, walker } = Art;
  // Colour slots: 0-4 palette colours, 5 gold, 9 paper, -1 none.
  const col = (pal, i) => (i < 0 ? 'none' : i === 9 ? '#ffffff' : i === 5 ? pal.gold : pal.colors[i]);

  // ---------- The spec: a border is plain JSON, and everything loaded passes through cleanSpec ----------
  const ELEMENTS = ['plain', 'dots', 'beads', 'florets', 'rosette', 'meander', 'chevron', 'twist', 'vine', 'laurel', 'checker', 'scallop', 'rope', 'plait', 'scroll', 'shapes', 'strands'];
  const PATH_ELEMENTS = ['rope', 'plait', 'scroll', 'strands'];
  const GROUNDS = ['flat', 'diamond', 'dots'], CURVES = ['straight', 'wave', 'swag'];
  const CORNERS = ['block', 'boss', 'rosette', 'capitals', 'none'], KINDS = ['boss', 'rosette', 'medallion', 'cartouche'], PLACES = ['sides', 'top', 'bottom'];
  const FX = ['keyline', 'shade', 'shadow', 'wobble', 'grain'];
  // One scale for everything inside the card, in units of u: each step is √2 times the last. No other file keeps these numbers.
  const STEPS = [0, 1, 2, 3, 4, 5, 6].map(k => 0.012 * Math.SQRT2 ** k);
  const SCALE = Object.freeze({
    steps: STEPS,                                   // s0…s6
    bands: STEPS.map(s => Math.min(s, 0.09)),       // band widths: s0…s6, s6 capped at 0.09
    margin: STEPS[3], inset: STEPS[4], gutter: STEPS[5], frieze: STEPS[5],
    rule: STEPS[2], gap: STEPS[3], divider: [STEPS[2], STEPS[3]],
    unit: STEPS[4],                                 // the common unit patterns are spaced on
  });
  const W = SCALE.bands;
  const snap = w => W.reduce((a, s) => (Math.abs(s - w) < Math.abs(a - w) ? s : a));
  const BAND = { el: 'plain', w: W[3], bg: 0, fg: 1, fg2: 2, ground: 'flat', curve: 'straight', amp: 0, size: 0.6, density: 0.5, seed: 0 };
  const band = o => ({ ...BAND, ...o });
  const defaultSpec = () => ({
    v: 2, palette: 'chromolith',
    fx: { keyline: 1, shade: 0.8, shadow: 0.7, wobble: 0.35, grain: 0.35 },
    bands: [band({ el: 'dots', w: W[2], bg: 3, fg: 4, fg2: 2, seed: 1, space: 0.5, shift: 'on' }), band({ el: 'meander', w: W[4], bg: 0, fg: 4, fg2: 2, seed: 2, space: 1, shift: 'between' }), band({ el: 'beads', w: W[2], bg: 2, fg: 4, fg2: 3, seed: 3, space: 0.5, shift: 'on' })],
    corner: 'block', pieces: [], frieze: null,
  });
  const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const one = (v, list, d) => (list.includes(v) ? v : d);
  const slot = (v, d, none) => (Number.isInteger(v) && ((v >= 0 && v <= 5) || v === 9 || (none && v === -1)) ? v : d);
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  // A Shapes band: a first shape, an optional second one alternating with it, and links. Only shapes bands carry these.
  const LINKS = ['none', 'line', 'diagonal', 'zigzag'], BAND_TURNS = ['text', 'out', 'upright', 'alt'];
  const BAND_SHAPE = { kind: 'circle', size: 0.7, level: 1, turn: 'text' };
  const cleanBandShape = (raw, d = BAND_SHAPE) => {
    const o = obj(raw) || {};
    return { kind: one(o.kind, Object.keys(SHAPES), d.kind), size: num(o.size, 0.3, 1, d.size), level: [1, 2, 3].includes(o.level) ? o.level : d.level, turn: one(o.turn, BAND_TURNS, d.turn) };
  };
  // A Strands band: n twisted strands. Only strands bands carry this.
  const STRAND_LOOKS = ['smooth', 'rope'], STRAND = { n: 2, wave: 0.7, cross: 3, lobe: 0, loop: 0, look: 'smooth' };
  const rangeStrand = raw => {
    const o = obj(raw) || {};
    return { n: [1, 2, 3, 4].includes(o.n) ? o.n : STRAND.n, wave: num(o.wave, 0.1, 1, STRAND.wave), cross: num(o.cross, 0.1, 40, STRAND.cross), lobe: num(o.lobe, 0, 1, STRAND.lobe), loop: num(o.loop, 0, 2, STRAND.loop), look: one(o.look, STRAND_LOOKS, STRAND.look) };
  };
  // kept as set: only drawing applies the limits; crossings come from the band's spacing
  const cleanStrand = raw => { const { cross, ...t } = rangeStrand(raw); return t; }, STRAND_MEMO = new Map();
  function cleanBand(raw) {
    const b = obj(raw);
    if (!b || !ELEMENTS.includes(b.el)) return band();
    const shapes = b.el !== 'shapes' ? {} : {
      shape: cleanBandShape(b.shape), ...(obj(b.shape2) ? { shape2: cleanBandShape(b.shape2, { ...BAND_SHAPE, size: 0.4 }) } : {}),
      links: one(b.links, LINKS, 'none'), link: slot(b.link, 5),
    };
    const strand = b.el === 'strands' ? { strand: cleanStrand(b.strand) } : {};
    const o = {
      el: b.el, w: snap(num(b.w, W[0], W[6], BAND.w)), bg: slot(b.bg, BAND.bg, true), fg: slot(b.fg, BAND.fg), fg2: slot(b.fg2, BAND.fg2),
      ground: one(b.ground, GROUNDS, 'flat'), curve: one(b.curve, b.el === 'strands' ? ['straight', 'wave'] : CURVES, 'straight'),
      amp: num(b.amp, 0, 0.35, BAND.amp), size: num(b.size, 0.3, 1, BAND.size), density: num(b.density, 0, 1, BAND.density),
      seed: Math.floor(num(b.seed, 0, 2 ** 31, 0)), ...shapes, ...strand,
    };
    // tile and shapes bands: a spacing kept as set (strands up to 8, the top of their ladder), else worked out from how the band drew before the common unit (its
    // old period and crossings, which then go); a missing shift is filled in by cleanSpec, which staggers the bands
    const was = { ...o, period: b.period, strand: rangeStrand(b.strand) };
    if (hasSpace(o)) o.space = (o.el === 'strands' ? DRAWN : SPACES).includes(b.space) ? b.space : naturalSpace(was);
    if (PATH_ELEMENTS.includes(o.el)) o.pathSpace = PATH_SPACES.includes(b.pathSpace) ? b.pathSpace : naturalPath(was);
    if (PATH_ELEMENTS.includes(o.el)) o.loop = LOOPS.includes(Number(b.loop)) ? Number(b.loop) : 1; // corner loops: 0 off, 1 loop, 2 knot
    if (o.el !== 'plain' && SHIFTS.includes(b.shift)) o.shift = b.shift;
    return o;
  }
  const SHIFTS = ['on', 'between'], LOOPS = [0, 1, 2];
  const onGrid = b => !PATH_ELEMENTS.includes(b.el) && b.el !== 'plain';
  const hasSpace = b => b.el !== 'plain' && b.el !== 'rope'; // rope bars follow its thickness
  // Bands without a shift alternate On, Between, On… so an old border gets the staggered look
  function staggerBands(bands) {
    let n = 0;
    for (const b of bands) if (b.el !== 'plain' && !b.shift) b.shift = SHIFTS[n++ % 2];
    return bands;
  }
  // All bands together stay within 0.2u, so a border never crowds the text out. The widest band steps down one step at a
  // time until they fit, so every band stays on the scale (six bands at s0 come to 0.072, so this always ends).
  const MAX_TOTAL = 0.2;
  function capWidths(bands) {
    const out = bands.map(x => ({ ...x }));
    while (out.reduce((a, x) => a + x.w, 0) > MAX_TOTAL + 1e-9) {
      const top = out.reduce((a, x) => (x.w > a.w ? x : a));
      top.w = W[W.indexOf(top.w) - 1];
    }
    return out;
  }
  // A piece keeps today's four fields; the newer ones stay absent unless set and valid, so old specs clean to themselves.
  const TURNS = ['upright', 'text', 'out'], CUTS = ['under', 'stop'];
  function cleanPiece(p) {
    const o = { kind: one(p.kind, [...KINDS, ...Object.keys(SHAPES)], 'boss'), at: one(p.at, PLACES, 'sides'), size: num(p.size, 0.3, 2, 0.6), rot: num(p.rot, -180, 180, 0) };
    if (typeof p.pos === 'number' && isFinite(p.pos)) o.pos = num(p.pos, -1, 1, 0);
    if ([1, 2, 3].includes(p.level)) o.level = p.level;
    if (TURNS.includes(p.turn)) o.turn = p.turn;
    for (const k of ['fg', 'fg2']) if (slot(p[k], null) !== null) o[k] = p[k];
    if (CUTS.includes(p.cut)) o.cut = p.cut;
    return o;
  }
  function cleanSpec(raw) {
    const d = defaultSpec(), s = obj(raw);
    if (!s) return d;
    const fx = obj(s.fx) || {}, pieces = Array.isArray(s.pieces) ? s.pieces : [], z = obj(s.frieze);
    // a border saved in a set's own palette carries its colours; without them it falls back to the default
    const custom = Art.cleanPalette(s.custom);
    let palette = one(s.palette, [...Object.keys(Art.PALETTES), 'custom'], d.palette);
    if (palette === 'custom' && !custom) palette = d.palette;
    return {
      v: 2, palette, ...(palette === 'custom' ? { custom } : {}),
      fx: Object.fromEntries(FX.map(k => [k, num(fx[k], 0, 1, d.fx[k])])),
      bands: staggerBands(capWidths(Array.isArray(s.bands) && s.bands.length ? s.bands.slice(0, 6).map(cleanBand) : d.bands)),
      corner: one(s.corner, [...CORNERS, ...Object.keys(SHAPES)], 'block'),
      ...(['all', 'top'].includes(s.cornerOn) ? { cornerOn: s.cornerOn } : {}),
      ...(typeof s.cornerSize === 'number' && isFinite(s.cornerSize) ? { cornerSize: num(s.cornerSize, 0.3, 2, 1) } : {}),
      ...([1, 2, 3].includes(s.cornerLevel) ? { cornerLevel: s.cornerLevel } : {}),
      pieces: pieces.slice(0, 6).filter(obj).map(cleanPiece),
      frieze: z ? { el: one(z.el, ELEMENTS.filter(e => e !== 'shapes' && e !== 'strands'), 'rosette'), bg: slot(z.bg, 3, true), fg: slot(z.fg, 1), fg2: slot(z.fg2, 2) } : null,
    };
  }

  // ---------- Painting: keylines, light and shade. cx = { fx, u, ink, idp } ----------
  // A filled shape (el is attrs => svg): the colour a hair off-register when keylined, a shine, then the dark keyline.
  function paint(el, fill, cx, opts = {}) {
    const { fx, u } = cx, k = fx.keyline;
    let s = k > 0 ? `<g transform="translate(${f(0.0019 * u)} ${f(0.0015 * u)})">${el(`fill="${fill}"`)}</g>` : el(`fill="${fill}"`);
    if (opts.shine && fx.shade > 0) s += el(`fill="url(#${cx.idp}-sh)" opacity="${f(fx.shade)}"`);
    if (k > 0) s += el(`fill="none" stroke="${cx.ink}" stroke-width="${f(0.0023 * u * k)}"`);
    return s;
  }
  // A stroked strand: keyline underneath, the colour, then shade and highlight inside the strand.
  function strand(d, color, w, cx, dKey = d) {
    const { fx, u } = cx, k = fx.keyline, sh = fx.shade;
    return (k > 0 ? `<path d="${dKey}" fill="none" stroke="${cx.ink}" stroke-width="${f(w + 0.005 * u * k)}"/>` : '') +
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}"/>` +
      (sh > 0 ? `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${f(0.28 * sh)}" stroke-width="${f(w * 0.3)}" transform="translate(0 ${f(w * 0.27)})"/>` +
        `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${f(0.6 * sh)}" stroke-width="${f(w * 0.18)}" transform="translate(${f(-w * 0.1)} ${f(-w * 0.24)})"/>` : '');
  }
  const painter = cx => ({ cx, paint: (el, fill, o) => paint(el, fill, cx, o), strand: (d, c, w, dk) => strand(d, c, w, cx, dk) });
  // Defs for the effects in use; each filter exists only when its strength is above 0. use = { dia, dot, hat }.
  function fxDefs(fx, u, idp, use = {}) {
    const n = v => f(v * u), q = 480 / u, p = n(0.025), h = n(0.0054), fq = v => +(v * q).toFixed(4);
    let s = '';
    if (fx.shade > 0) s += `<radialGradient id="${idp}-sh" cx=".5" cy=".5" r=".5" fx=".32" fy=".3"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient>`;
    if (fx.shadow > 0) s += `<filter id="${idp}-ds"><feDropShadow dx="${n(0.0027)}" dy="${n(0.0035)}" stdDeviation="${n(0.002)}" flood-color="#1a120c" flood-opacity="${f(0.6 * fx.shadow)}"/></filter>` +
      `<filter id="${idp}-ds2"><feDropShadow dx="0" dy="${n(0.005)}" stdDeviation="${n(0.0037)}" flood-color="#1a120c" flood-opacity="${f(0.4 * fx.shadow)}"/></filter>`;
    if (fx.wobble > 0) s += `<filter id="${idp}-wb" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${fq(0.022)}" numOctaves="1" seed="4" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="${n(0.006 * fx.wobble)}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    // grain stays a fixed size on paper; the wash is broad, so it scales with the card
    if (fx.grain > 0) s += `<filter id="${idp}-gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .12  0 0 0 0 .08  0 0 0 0 .04  0 0 0 -2 1.25"/><feComposite in2="SourceGraphic" operator="in"/></filter>` +
      `<filter id="${idp}-wash" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${fq(0.018)} ${fq(0.05)}" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .06  0 0 0 0 .02  0 0 0 -1.4 .8"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;
    if (use.dia) s += `<pattern id="${idp}-dia" width="${p}" height="${p}" patternUnits="userSpaceOnUse"><path d="M0,${f(p / 2)}L${f(p / 2)},0L${p},${f(p / 2)}L${f(p / 2)},${p}Z" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="${n(0.0017)}"/><circle cx="${f(p / 2)}" cy="${f(p / 2)}" r="${n(0.0023)}" fill="#fff" fill-opacity=".45"/>` +
      [[0, 0], [p, 0], [0, p], [p, p]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${n(0.0019)}" fill="#f1d58c"/>`).join('') + '</pattern>';
    if (use.dot) s += `<pattern id="${idp}-dot" width="${p}" height="${p}" patternUnits="userSpaceOnUse"><circle cx="${f(p / 4)}" cy="${f(p / 4)}" r="${n(0.0025)}" fill="#fff" fill-opacity=".4"/><circle cx="${f(p * 0.75)}" cy="${f(p * 0.75)}" r="${n(0.0025)}" fill="#000" fill-opacity=".22"/></pattern>`;
    if (use.rope) s += ropeDefs(idp);
    if (use.hat) s += `<pattern id="${idp}-hat" width="${h}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0V${h}" stroke="#7a5717" stroke-opacity=".55" stroke-width="${n(0.0015)}"/></pattern>`;
    return s;
  }

  // ---------- Colour helpers (hex <-> HSL) ----------
  function toHsl(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
  }
  function toHex(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return '#' + rgb.map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
  }
  const lighten = (hex, dl) => { if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex; const [h, s, l] = toHsl(hex); return toHex(h, s, Math.min(1, Math.max(0, l + dl))); };

  // ---------- Rope: rounded bars at 57deg stacked along a path. On bends the pieces become trapezoids. ----------
  const ROPE = 57 * Math.PI / 180;
  // pitch > 1: bars that many times thicker along the rope, so 1/pitch as many, shortened to keep the rope Wr wide.
  // With a phase ph (over the arc length of pts) the cut lines fall where it is whole, so a run keeps its side's bars.
  function ropePieces(pts, Wr, pitch = 1, ph = null) {
    const sa = Math.sin(ROPE), ca = Math.cos(ROPE), T = pitch * Wr / (1.9 * sa + ca), h = pitch === 1 ? 1.9 * T / 2 : (Wr - T * ca) / (2 * sa), wk = walker(pts);
    let cs = [0]; // the cut lines' arc lengths
    if (ph) { for (let k = Math.floor(ph.at(0)) + 1, s; (s = ph.inv(k)) < wk.len - 1e-6; k++) if (s > 1e-6) cs.push(s); cs.push(wk.len); }
    else { const n = Math.max(1, Math.round(wk.len / (T / sa))), step = wk.len / n; cs = Array.from({ length: n + 1 }, (_, k) => k * step); }
    const frame = s => { const [x, y, a] = wk.at(s), r = a * Math.PI / 180; return [x, y, Math.cos(r), Math.sin(r)]; };
    const axis = (tx, ty) => [tx * ca - ty * sa, tx * sa + ty * ca];
    const meet = (p, d, q, e) => { const den = d[0] * e[1] - d[1] * e[0], k = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den; return [p[0] + d[0] * k, p[1] + d[1] * k]; };
    // the edge two neighbours share: through the path point between them, at the rope angle to the tangent there
    const cuts = cs.map(s => { const [x, y, tx, ty] = frame(s); return [[x, y], axis(tx, ty)]; }), out = [];
    for (let k = 0; k + 1 < cs.length; k++) {
      const m = (cs[k] + cs[k + 1]) / 2, [x, y, tx, ty] = frame(m), D = axis(tx, ty), N = [-D[1], D[0]];
      const top = [x - D[0] * h, y - D[1] * h], bot = [x + D[0] * h, y + D[1] * h], [qt, dt] = cuts[k], [ql, dl] = cuts[k + 1];
      // at a swag's cusp the cut lines swing hard and a corner can fly off: fall back to the plain rectangle's corner there
      const lim = 1.3 * Math.hypot(h, T / 2), keep = (q, end, side) => (Math.hypot(q[0] - x, q[1] - y) <= lim ? q : [end[0] + N[0] * side * T / 2, end[1] + N[1] * side * T / 2]);
      out.push({ UT: keep(meet(qt, dt, top, N), top, 1), UL: keep(meet(ql, dl, top, N), top, -1), DL: keep(meet(ql, dl, bot, N), bot, -1), DT: keep(meet(qt, dt, bot, N), bot, 1), c: [x, y], s: m, ang: Math.atan2(D[1], D[0]) * 180 / Math.PI });
    }
    return out;
  }
  // Each piece is drawn in its own frame, so two shared bounding-box gradients shade every piece:
  // rx along it (dark where it tucks under), ry across it (lit leading edge).
  const ropeDefs = idp => `<linearGradient id="${idp}-rx"><stop offset="0" stop-color="#2a1a06" stop-opacity=".5"/><stop offset=".3" stop-color="#2a1a06" stop-opacity="0"/><stop offset=".72" stop-color="#2a1a06" stop-opacity="0"/><stop offset="1" stop-color="#2a1a06" stop-opacity=".45"/></linearGradient>` +
    `<linearGradient id="${idp}-ry" x2="0" y2="1"><stop offset=".1" stop-color="#fff4cc" stop-opacity=".65"/><stop offset=".45" stop-color="#fff4cc" stop-opacity="0"/><stop offset=".68" stop-color="#3a2405" stop-opacity="0"/><stop offset="1" stop-color="#3a2405" stop-opacity=".5"/></linearGradient>`;
  // keep(k, piece), when given, picks the pieces to draw; the rng still draws once per piece, so each keeps its tone
  function ropeSVG(pts, Wr, colors, fx, u, idp = 'b0', seed = 0, keep = null, pitch = 1, ph = null) {
    const r = rng(seed), ink = colors.ink || '#2a2521', tones = [colors.fg, lighten(colors.fg, 0.04), lighten(colors.fg, -0.04)];
    const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], P2 = a => `${f(a[0])},${f(a[1])}`;
    const round = (U, V, W) => { const p1 = lerp(V, U, 0.75), p2 = lerp(V, W, 0.39), c1 = lerp(p1, V, 0.55), c2 = lerp(p2, V, 0.55); return `L${P2(p1)}C${P2(c1)} ${P2(c2)} ${P2(p2)}`; };
    let s = '';
    for (const [k, p] of ropePieces(pts, Wr, pitch, ph).entries()) {
      const tone = tones[Math.floor(r() * 3)];
      if (keep && !keep(k, p)) continue;
      const t = -p.ang * Math.PI / 180, ct = Math.cos(t), st = Math.sin(t);
      const loc = ([x, y]) => { const dx = x - p.c[0], dy = y - p.c[1]; return [dx * ct - dy * st, dx * st + dy * ct]; };
      const [UT, UL, DL, DT] = [p.UT, p.UL, p.DL, p.DT].map(loc), d = `M${P2(UT)}${round(UT, UL, DL)}L${P2(DL)}${round(DL, DT, UT)}Z`;
      const el = a => `<path d="${d}" ${a}/>`;
      s += `<g transform="translate(${f(p.c[0])} ${f(p.c[1])}) rotate(${f(p.ang)})">${el(`fill="${tone}"`)}` +
        (fx.shade > 0 ? el(`fill="url(#${idp}-ry)" opacity="${f(fx.shade)}"`) + el(`fill="url(#${idp}-rx)" opacity="${f(fx.shade)}"`) : '') +
        (fx.keyline > 0 ? el(`fill="none" stroke="${ink}" stroke-width="${f(0.0024 * u * fx.keyline)}" stroke-linejoin="round"`) : '') + '</g>';
    }
    return s;
  }
  // Points where a swag's loops meet (its studs), on the outer side of a side: wherever the phase is whole.
  // period: a phase over the side, or a number for a whole number of periods.
  function cusps(seg, period, amp) {
    const wk = walker(seg), ph = typeof period === 'number' ? wholePhase(wk.len, period) : period, out = [];
    for (let k = Math.ceil(ph.at(0) - 1e-9); k <= ph.at(wk.len) + 1e-9; k++) { const [x, y, a] = wk.at(Math.min(wk.len, Math.max(0, ph.inv(k)))), r = a * Math.PI / 180; out.push([x + Math.sin(r) * amp, y - Math.cos(r) * amp]); }
    return out;
  }
  // Path coordinates: s along a polyline, n along its outward normal. Returns { len, at(s, n) -> [x, y], ang(s, th) -> world degrees }.
  function pathFrame(pts) {
    const wk = walker(pts);
    return {
      len: wk.len,
      at(s, n) { const [x, y, a] = wk.at(s), r = a * Math.PI / 180; return [x + Math.sin(r) * n, y - Math.cos(r) * n]; },
      ang: (s, th) => wk.at(s)[2] - th, // th measured from +s towards +n (outward)
    };
  }
  const lineOf = pts => 'M' + pts.map(([x, y]) => f(x) + ',' + f(y)).join('L');

  // ---------- Plait: three strands n_i(s) = A sin(2 pi ph(s) + 2 pi i / 3), ph a phase (or a period P) ----------
  // Every crossing, the strand on top, and the whole stretch [a, b] where the two touch (within kw), capped at a third of
  // the local period either side. Strand i is over j when (i is moving outward) XOR (the crossing is on the inner half),
  // which alternates along each strand.
  function plaitCrossings(len, A, P, kw) {
    const ph = typeof P === 'number' ? wholePhase(len, P) : P, th = (i, s) => 2 * Math.PI * ph.at(s) + 2 * Math.PI * i / 3, r = kw / (Math.sqrt(3) * A), out = [];
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) {
      // n_i - n_j is proportional to cos(2 pi ph + pi (i + j) / 3): zero where ph = 1/4 + k/2 - (i + j)/6
      for (let k = Math.floor(2 * (ph.at(0) - 0.25) + (i + j) / 3) - 1; ; k++) {
        const s = ph.inv(0.25 + k / 2 - (i + j) / 6);
        if (s > len) break;
        if (s < 0) continue;
        const Pl = 1 / ph.d(s), half = r >= 1 ? Pl / 3 : Math.min(Pl / 3, Math.asin(r) * Pl / (2 * Math.PI));
        out.push({ s, over: (Math.cos(th(i, s)) > 0) !== (Math.sin(th(i, s)) < 0) ? i : j, i, j, a: s - half, b: s + half });
      }
    }
    return out.sort((p, q) => p.s - q.s);
  }
  function plaitSVG(pts, w, colors, fx, u, idp = 'b0', size = 1, ph = null) {
    const F = pathFrame(pts), cx = { fx, u, ink: colors.ink || '#2a2521', idp }, sw = 0.17 * w, A = 0.32 * w * size;
    ph = ph || wholePhase(F.len, 2.1 * w);
    const kw = sw + 0.005 * u * fx.keyline, cols = [colors.fg, colors.fg2, '#fff'];
    const seg = (i, a, b) => { a = Math.max(0, a); b = Math.min(F.len, b); const m = Math.max(2, Math.ceil((b - a) / 1.5)), q = []; for (let k = 0; k <= m; k++) { const s = a + (b - a) * k / m; q.push(F.at(s, A * Math.sin(2 * Math.PI * ph.at(s) + 2 * Math.PI * i / 3))); } return lineOf(q); };
    let s = '';
    for (let i = 0; i < 3; i++) s += strand(seg(i, 0, F.len), cols[i], sw, cx);
    const e = 0.003 * u; // no shadow at each crossing: it made the strands look piled up
    for (const x of plaitCrossings(F.len, A, ph, kw)) s += strand(seg(x.over, x.a - e, x.b + e), cols[x.over], sw, cx, seg(x.over, x.a, x.b));
    return s;
  }

  // ---------- Strands: 1-4 strands twisting along the band, with loops and lobes, alternating over and under ----------
  const strandWidth = (n, look) => [0.16, 0.16, 0.13, 0.11][n - 1] * (look === 'rope' ? 1.4 : 1);
  // Strand i of n, in run-local coordinates (x along, +y outward), sampled over t in [-r, len + r]. kw: the strand with its outline.
  // With a phase ph the repeats follow it, each loop sized to its local repeat (r is then the largest, at pace 0.75).
  function strandCurves(t, len, w, kw, ph = null) {
    const sw = w * strandWidth(t.n, t.look), P0 = ph ? ph.t : 5 * w / t.cross;
    if (len < 0.75 * P0) return null;
    const P = ph ? P0 : len / Math.max(1, Math.min(Math.round(len / P0), Math.floor(len / (0.75 * P0))));
    const A = t.wave * (w / 2 - (kw ?? sw) / 2), r = t.loop * P / (ph ? 1.5 * Math.PI : 2 * Math.PI), dt = Math.min(0.0375 * w, P / 64) / (1 + t.loop);
    const m = Math.ceil((len + 2 * r) / dt), lines = [];
    for (let i = 0; i < t.n; i++) {
      const l = [];
      for (let k = 0; k <= m; k++) {
        const s = -r + (len + 2 * r) * k / m, th = 2 * Math.PI * (ph ? ph.at(s) : s / P) + 2 * Math.PI * i / t.n;
        l.push([s + (ph ? t.loop / (2 * Math.PI * ph.d(s)) : r) * Math.sin(th), A * (Math.cos(th) + t.lobe * Math.cos(3 * th)) / (1 + t.lobe)]);
      }
      lines.push(l);
    }
    return { lines, P, P0, sw };
  }
  // Every crossing with x0 <= x <= x1, segments bucketed by x. Each strand's events, numbered m along it, are over when
  // m + s is even; s is solved breadth-first so the two events of each crossing differ.
  function strandCrossings(lines, x0, x1) {
    let cw = 1e-9, lo = Infinity, hi = -Infinity, ns = 0;
    for (const l of lines) for (let k = 1; k < l.length; k++) { cw = Math.max(cw, Math.abs(l[k][0] - l[k - 1][0])); lo = Math.min(lo, l[k][0], l[k - 1][0]); hi = Math.max(hi, l[k][0]); ns++; }
    // segments sorted into cells by x (a counting sort): cell c holds slots start[c] .. start[c + 1], each with its strand,
    // index and ends, kept flat so the pair tests run over contiguous memory
    const cell = (l, k) => Math.floor((Math.min(l[k][0], l[k + 1][0]) - lo) / cw), nc = Math.floor((hi - lo) / cw) + 2;
    const start = new Int32Array(nc + 2), si = new Int32Array(ns), sk = new Int32Array(ns), E = new Float64Array(4 * ns), out = [];
    for (const l of lines) for (let k = 0; k + 1 < l.length; k++) start[cell(l, k) + 2]++;
    for (let c = 2; c < start.length; c++) start[c] += start[c - 1];
    lines.forEach((l, i) => { for (let k = 0; k + 1 < l.length; k++) { const n = start[cell(l, k) + 1]++; si[n] = i; sk[n] = k; E[4 * n] = l[k][0]; E[4 * n + 1] = l[k][1]; E[4 * n + 2] = l[k + 1][0]; E[4 * n + 3] = l[k + 1][1]; } });
    const test = (m, n) => {
      const i = si[m], ki = sk[m], j = si[n], kj = sk[n];
      if (i === j && Math.abs(ki - kj) < 2) return;
      const ax = E[4 * m], ay = E[4 * m + 1], bx = E[4 * m + 2], by = E[4 * m + 3], cx = E[4 * n], cy = E[4 * n + 1], dx = E[4 * n + 2], dy = E[4 * n + 3];
      if (Math.max(ay, by) < Math.min(cy, dy) || Math.min(ay, by) > Math.max(cy, dy)) return;
      const ux = bx - ax, uy = by - ay, vx = dx - cx, vy = dy - cy, den = ux * vy - uy * vx;
      if (!den) return;
      const p = ((cx - ax) * vy - (cy - ay) * vx) / den, q = ((cx - ax) * uy - (cy - ay) * ux) / den;
      // a little past each end, so a crossing at a shared sample (common: samples fall on whole fractions of a period) is
      // never missed; found twice, it's merged below
      if (p < -1e-9 || p > 1 + 1e-9 || q < -1e-9 || q > 1 + 1e-9) return;
      const x = ax + ux * p;
      if (x < x0 || x > x1) return;
      const A = [i, ki, ki + Math.min(Math.max(p, 0), 1)], B = [j, kj, kj + Math.min(Math.max(q, 0), 1)], [U, V] = i < j || (i === j && ki < kj) ? [A, B] : [B, A];
      out.push({ i: U[0], j: V[0], ki: U[1], kj: V[1], x, y: ay + uy * p, phi: Math.atan2(Math.abs(den), ux * vx + uy * vy), ea: U[2], eb: V[2] });
    };
    for (let c = 0; c < nc; c++) // segment pairs in this cell, then with the next cell
      for (let a = start[c]; a < start[c + 1]; a++) for (let b = a + 1; b < start[c + 2]; b++) test(a, b);
    out.sort((p, q) => p.x - q.x);
    for (let n = out.length - 1; n > 0; n--) // the same crossing found from two neighbouring segment pairs
      for (let m = n - 1; m >= 0 && out[n].x - out[m].x < 1e-7; m--) if (out[m].i === out[n].i && out[m].j === out[n].j && Math.abs(out[m].y - out[n].y) < 1e-7) { out.splice(n, 1); break; }
    // Number each strand's events in order along it. Where a strand leaves the window and comes back (a loop over its
    // edge), each part inside gets its own s, kept equal to the part before unless a crossing forces otherwise: the parts
    // are separate curves in the window, and tying them can leave no answer (a loop half outside crosses itself once inside).
    let np = 0;
    const part = lines.map(l => { const o = new Int32Array(l.length); for (let k = 0, c = np; k < l.length; k++) o[k] = c += l[k][0] < x0 || l[k][0] > x1; np = o[l.length - 1] + 1; return o; });
    const ev = lines.map(() => []);
    out.forEach((x, n) => { ev[x.i].push([x.ea, n, 'a', part[x.i][x.ki]]); ev[x.j].push([x.eb, n, 'b', part[x.j][x.kj]]); });
    for (const e of ev) e.sort((p, q) => p[0] - q[0]).forEach(([, n, side, pt], m) => Object.assign(out[n], side === 'a' ? { ma: m, pa: pt } : { mb: m, pb: pt }));
    const adj = Array.from({ length: np }, () => []), s = new Int8Array(np).fill(-1);
    for (const x of out) if (x.pa !== x.pb) { const v = 1 ^ ((x.ma + x.mb) & 1); adj[x.pa].push([x.pb, v]); adj[x.pb].push([x.pa, v]); }
    for (const e of ev) e.forEach(([, , , r], k) => {
      if (s[r] >= 0) return;
      s[r] = k ? s[e[k - 1][3]] : 0;
      for (const q = [r]; q.length;) { const a = q.shift(); for (const [b, v] of adj[a]) if (s[b] < 0) { s[b] = s[a] ^ v; q.push(b); } }
    });
    return out.map(({ i, j, ki, kj, x, y, phi, ma, pa }) => ({ i, j, ki, kj, x, y, phi, over: (ma + s[pa]) % 2 === 0 ? 'i' : 'j' }));
  }
  // ---------- Limits, at w = 1 over three periods of P = 0.75·P0, the middle period judged against all three ----------
  // side: two samples closer than kw, their tangents within 15° of parallel either way, and not within 3·kw of arc on
  // one strand (strands running side by side, or a loop too small to stay open). tight: a radius of curvature, from three
  // samples, under sw/2 (sw for rope). Each asked for with its flag; true when any is found.
  const SIN15 = Math.sin(Math.PI / 12);
  function strandFault0(t, kr, side, tight) {
    const sw = strandWidth(t.n, t.look), kw = sw + kr, P = 3.75 / t.cross, len = 3 * P, r = t.loop * P / (2 * Math.PI);
    const { lines } = strandCurves({ ...t, cross: t.cross / 0.75 }, len, 1, kw); // P0 = P here, so three periods of P
    const m = lines[0].length - 1, k0 = Math.ceil((P + r) * m / (len + 2 * r)), k1 = Math.floor((2 * P + r) * m / (len + 2 * r));
    if (tight) {
      const lim = 2 * (t.look === 'rope' ? sw : sw / 2); // R = |ab||bc||ca| / 2|ab x ac| < sw/2 or sw
      for (const l of lines) for (let k = k0; k <= k1; k++) {
        const [ax, ay] = l[k - 1], [bx, by] = l[k], [cx, cy] = l[k + 1];
        if (Math.hypot(bx - ax, by - ay) * Math.hypot(cx - bx, cy - by) * Math.hypot(cx - ax, cy - ay) < lim * Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax))) return true;
      }
    }
    if (!side) return false;
    // every sample with its strand, unit tangent and arc length, bucketed by x into cells kw wide
    const pt = [];
    let lo = Infinity;
    lines.forEach((l, i) => {
      let s = 0;
      for (let k = 0; k <= m; k++) {
        if (k) s += Math.hypot(l[k][0] - l[k - 1][0], l[k][1] - l[k - 1][1]);
        const a = l[Math.max(0, k - 1)], b = l[Math.min(m, k + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        pt.push({ i, k, x: l[k][0], y: l[k][1], tx: (b[0] - a[0]) / d, ty: (b[1] - a[1]) / d, s });
        lo = Math.min(lo, l[k][0]);
      }
    });
    const cells = [], cell = p => Math.floor((p.x - lo) / kw);
    for (const p of pt) (cells[cell(p)] ||= []).push(p);
    for (const p of pt) {
      if (p.k < k0 || p.k > k1) continue;
      const c = cell(p);
      for (let d = -1; d <= 1; d++) for (const q of cells[c + d] || []) {
        if (q.i === p.i && Math.abs(q.s - p.s) < 3 * kw) continue;
        if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 < kw * kw && Math.abs(p.tx * q.ty - p.ty * q.tx) < SIN15) return true;
      }
    }
    return false;
  }
  // Tight bends are worst at the shortest drawn period, 0.75·P0; side by side gets worse as the period grows, so side is
  // judged there and at the longest, 1.5·P0 (a single-period short run): cross / 2 doubles strandFault0's period.
  const strandFault = (t, kr, side, tight) => (tight && strandFault0(t, kr, false, true)) || (side && (strandFault0(t, kr, true, false) || strandFault0({ ...t, cross: t.cross / 2 }, kr, true, false)));
  const strandCheck = (t, kr = 0) => !strandFault(t, kr, true, true);
  // Settings stepped back until they pass, for n, then n - 1, down to 1: raise wave until no strands are side by side,
  // lower cross until it isn't too tight (both with lobe and loop at 0), then lower lobe, then loop, until all passes.
  // Memoized on the settings cleaned to their ranges and rounded to two places. crosses (descending, from strandLadder):
  // cross steps along them instead of down in quarters to 1; without them cross keeps to 1-8.
  const r2 = v => Math.round(v * 100) / 100;
  const nextCross = (c, crosses) => (crosses ? crosses.find(x => x < c) ?? crosses.at(-1) : r2(Math.max(1, c - 0.25)));
  const strandIn = (raw, crosses) => {
    const o = rangeStrand(raw);
    if (!crosses) o.cross = Math.min(8, Math.max(1, o.cross));
    for (const k of ['wave', 'cross', 'lobe', 'loop']) o[k] = r2(o[k]);
    return o;
  };
  function clampStrand(raw, kr = 0, crosses = null) {
    const o = strandIn(raw, crosses);
    const key = JSON.stringify([o.n, o.wave, o.cross, o.lobe, o.loop, o.look, kr, crosses]);
    if (!STRAND_MEMO.has(key)) STRAND_MEMO.set(key, limitStrand(o, kr, crosses));
    return { ...STRAND_MEMO.get(key) };
  }
  // The values of key ('lobe' or 'loop') that draw as set, ascending on the 0.05 grid, each with the most crossings it
  // fits at, from t.cross down to 1 in quarters (or along crosses): what Complexity and Loops run over. Sizes that fit
  // nowhere (loops that close up) are left out; v = 0 always leads, at t.cross when nothing fits. Memoized on t without
  // key, kr and crosses.
  const REACH_MEMO = new Map();
  function strandReach(raw, key, kr = 0, crosses = null) {
    const t = strandIn(raw, crosses), end = crosses ? crosses.at(-1) : 1;
    const id = JSON.stringify([key, { ...t, [key]: 0 }, kr, crosses]);
    if (!REACH_MEMO.has(id)) {
      const out = [];
      for (let j = 0; j * 0.05 <= (key === 'loop' ? 2 : 1) + 1e-9; j++) {
        const v = r2(j * 0.05);
        for (let cross = t.cross; ; cross = nextCross(cross, crosses)) {
          if (strandCheck({ ...t, cross, [key]: v }, kr)) { out.push({ v, cross }); break; }
          if (crosses ? cross === end : r2(cross - 0.25) < 1) break;
        }
      }
      if (!out.length || out[0].v) out.unshift({ v: 0, cross: t.cross });
      REACH_MEMO.set(id, out);
    }
    return REACH_MEMO.get(id).map(e => ({ ...e }));
  }
  function limitStrand(o, kr, crosses) {
    if (strandCheck(o, kr)) return o;
    for (let n = o.n; n >= 1; n--) {
      const t = { ...o, n, lobe: 0, loop: 0 };
      // step field k (next gives its next value) toward end until the asked-for faults are gone; false if end is reached first
      const fix = (k, next, end, side, tight) => {
        while (strandFault(t, kr, side, tight)) { if (t[k] === end) return false; t[k] = next(t[k]); }
        return true;
      };
      if (!fix('wave', v => r2(Math.min(1, v + 0.05)), 1, true, false)) t.wave = o.wave; // too many crossings to clear by height: fewer may
      if (!fix('cross', c => nextCross(c, crosses), crosses ? crosses.at(-1) : 1, false, true)) continue;
      t.lobe = o.lobe;
      if (!fix('lobe', v => r2(Math.max(0, v - 0.05)), 0, true, true)) continue;
      t.loop = o.loop;
      fix('loop', v => r2(Math.max(0, v - 0.05)), 0, true, true); // passes by loop 0 at the latest: that's what the lobe step passed
      return t;
    }
    return { ...o, n: 1, wave: 0.5, cross: crosses ? crosses.at(-1) : 2, lobe: 0, loop: 0 };
  }
  // One run's strands along polyline pts: each strand's clipped pieces (pts, cum arc lengths, grid of written points,
  // events: arc lengths of its crossing events) and, for each crossing, the top strand's redraw: piece pc, strand i,
  // outline stretch [a, b] and colour stretch [a2, b2] in arc length. Null when the run is too short. With a phase ph, t
  // must already be fitted (strandFit): it is drawn as given.
  function strandLayout(pts, w, fx, u, t = STRAND, ph = null) {
    const F = pathFrame(pts), kw0 = 0.005 * u * fx.keyline;
    // the limits for this band's outline, so a slider past one draws it
    if (!ph) t = clampStrand(t, Math.round(kw0 / w * 20) / 20);
    const c = strandCurves(t, F.len, w, w * strandWidth(t.n, t.look) + kw0, ph);
    if (!c) return null;
    const { lines, P, sw } = c, kw = sw + kw0;
    // clip each strand to 0 <= x <= len into pieces of mapped points with their arc lengths; segment k's clipped start is
    // point ci[k] of piece pi[k]
    const strands = lines.map(l => {
      const pieces = [], pi = new Int32Array(l.length), ci = new Int32Array(l.length);
      let cur = null;
      for (let k = 0; k + 1 < l.length; k++) {
        const a = l[k], b = l[k + 1], dx = b[0] - a[0];
        let p0 = 0, p1 = 1;
        if (dx) { const pa = -a[0] / dx, pb = (F.len - a[0]) / dx; p0 = Math.max(0, Math.min(pa, pb)); p1 = Math.min(1, Math.max(pa, pb)); }
        else if (a[0] < 0 || a[0] > F.len) p1 = -1;
        if (p0 > p1) { cur = null; continue; }
        const dy = b[1] - a[1], q1 = F.at(a[0] + dx * p1, a[1] + dy * p1);
        if (!cur || p0 > 0) { cur = { pts: [F.at(a[0] + dx * p0, a[1] + dy * p0)], cum: [0] }; pieces.push(cur); }
        const n = cur.pts.length - 1, q0 = cur.pts[n];
        pi[k] = pieces.length - 1; ci[k] = n;
        cur.pts.push(q1); cur.cum.push(cur.cum[n] + Math.hypot(q1[0] - q0[0], q1[1] - q0[1]));
        if (p1 < 1) cur = null;
      }
      return { pieces, pi, ci };
    });
    // each piece resampled once every 0.04·w or less of arc (0.5 to 1.5) and written out once, so a piece
    // redrawn through a crossing lies exactly on the strand beneath it
    const P2 = ([x, y]) => f(x) + ',' + f(y);
    const point = (pc, s) => { // the point at arc length s
      const { pts: q, cum } = pc;
      let j = 1, hi = cum.length - 1;
      while (j < hi) { const m = (j + hi) >> 1; if (cum[m] < s) j = m + 1; else hi = m; }
      const r = (s - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1), [x0, y0] = q[j - 1], [x1, y1] = q[j];
      return [x0 + (x1 - x0) * r, y0 + (y1 - y0) * r];
    };
    for (const st of strands) for (const pc of st.pieces) {
      const L = pc.cum[pc.cum.length - 1], n = Math.max(2, Math.ceil(L / Math.max(0.5, Math.min(1.5, 0.04 * w))));
      pc.len = L; pc.step = L / n; pc.grid = [];
      if (t.look !== 'rope') for (let k = 0; k <= n; k++) pc.grid.push(P2(point(pc, L * k / n))); // rope draws its own pieces
    }
    const seg = (pc, a, b) => { // the piece between arc lengths a and b
      a = Math.max(0, a); b = Math.min(pc.len, b);
      return 'M' + [P2(point(pc, a)), ...pc.grid.slice(Math.floor(a / pc.step) + 1, Math.ceil(b / pc.step)), P2(point(pc, b))].join('L');
    };
    // where each crossing event sits on its strand's piece
    const e = 0.003 * u, xs = strandCrossings(lines, 0, F.len);
    const place = (i, k, x) => { const st = strands[i], pc = st.pieces[st.pi[k]], q0 = pc.pts[st.ci[k]], [px, py] = F.at(x.x, x.y); return { pc, m: pc.cum[st.ci[k]] + Math.hypot(px - q0[0], py - q0[1]) }; };
    const at = xs.map(x => [place(x.i, x.ki, x), place(x.j, x.kj, x)]);
    for (const st of strands) for (const pc of st.pieces) pc.events = [];
    for (const ev of at) for (const p of ev) p.pc.events.push(p);
    for (const st of strands) for (const pc of st.pieces) { pc.events.sort((p, q) => p.m - q.m).forEach((p, k) => { p.k = k; }); pc.events = pc.events.map(p => p.m); }
    // the top strand's stretch through each crossing, each side capped short of the next event on that strand, so a
    // redraw never covers a crossing where this strand goes under
    const redraws = xs.map((x, n) => {
      const top = x.over === 'i' ? 0 : 1, { pc, m, k } = at[n][top], ev = pc.events;
      const side = gap => { const g = Math.min(P / 4, kw / Math.sin(x.phi), 0.45 * gap); return [g, g + Math.min(e, 0.5 * gap - g)]; };
      const [gl, el] = side(k > 0 ? m - ev[k - 1] : Infinity), [gr, er] = side(k < ev.length - 1 ? ev[k + 1] - m : Infinity);
      return { i: top ? x.j : x.i, pc, m, a: m - gl, b: m + gr, a2: m - el, b2: m + er };
    });
    return { strands, sw, redraws, seg, t };
  }
  const ROPE_PITCH = 1.5;
  function strandsSVG(pts, w, colors, fx, u, idp = 'b0', t = STRAND, ph = null) {
    const L = strandLayout(pts, w, fx, u, t, ph);
    if (!L) return '';
    const cx = { fx, u, ink: colors.ink || '#2a2521', idp }, cols = [colors.fg, colors.fg2, colors.paper, colors.gold], { sw, seg } = L;
    let s = '';
    if (L.t.look === 'rope') { // redraw the top strand's own pieces centred within each stretch, so the bars line up; one pass per piece
      // bars ROPE_PITCH times longer than the rope band's, so far fewer shapes: a little coarser, much lighter
      const rope = (pc, i, keep) => ropeSVG(pc.pts, sw, { ...colors, fg: cols[i] }, fx, u, idp, i, keep, ROPE_PITCH), tops = new Map();
      L.strands.forEach((st, i) => { for (const pc of st.pieces) s += rope(pc, i); });
      for (const r of L.redraws) { if (!tops.has(r.pc)) tops.set(r.pc, { i: r.i, at: [] }); tops.get(r.pc).at.push(r); }
      for (const [pc, { i, at }] of tops) s += rope(pc, i, (k, p) => at.some(r => p.s >= r.a && p.s <= r.b));
      return s;
    }
    L.strands.forEach((st, i) => { for (const pc of st.pieces) s += strand('M' + pc.grid.join('L'), cols[i], sw, cx); });
    // no shadow at each crossing, as for the plait
    for (const r of L.redraws) s += strand(seg(r.pc, r.a2, r.b2), cols[r.i], sw, cx, seg(r.pc, r.a, r.b));
    return s;
  }

  // ---------- Scrolling vine: a wavy stem; at each crest a tapering branch curls into the hollow and ends in a flower ----------
  // ph: the stem's phase (default a whole number of periods); a curl at every crest, where it is 1/4 or 3/4 through
  function scrollGeom(pts, w, seed, density, ph = null) {
    const F = pathFrame(pts), r = rng(seed), k = w / 26, A = 0.2 * w, lim = 0.48 * w;
    ph = ph || wholePhase(F.len, 2.6 * w * (1.3 - 0.6 * density));
    const nAt = s => A * Math.sin(2 * Math.PI * ph.at(s)), stem = [];
    for (let m = Math.max(2, Math.ceil(F.len / 2)), q = 0; q <= m; q++) { const s = F.len * q / m; stem.push(F.at(s, nAt(s))); }
    const curls = [], leaves = [], flowers = [];
    // a leaf at (s, n) pointing th (local degrees); shortened if its tip would leave the band
    const leaf = (s, n, th, sc) => {
      const tone = Math.floor(r() * 3), tre = r() < 0.4, len0 = 0.3 * w * sc, wid = 0.11 * w * sc;
      const lobes = tre ? [[th - 38, 0.7], [th + 38, 0.7], [th, 1]] : [[th, 1]];
      let kk = 1;
      for (const [t, m] of lobes) { const dn = len0 * m * Math.sin(t * Math.PI / 180); if (Math.abs(n + dn) > lim) kk = Math.min(kk, Math.max(0, (Math.sign(dn) * lim - n) / dn)); }
      const len = len0 * kk;
      leaves.push({ lobes: lobes.map(([t, m]) => ({ p: F.at(s, n), ang: F.ang(s, t), len: len * m, wid: wid * (m < 1 ? 0.8 : 1), tip: F.at(s + len * m * Math.cos(t * Math.PI / 180), n + len * m * Math.sin(t * Math.PI / 180)) })), tone });
    };
    for (let v = Math.ceil(2 * ph.at(0) - 0.5 - 1e-9) / 2 + 0.25, sc; (sc = ph.inv(v)) < F.len; v += 0.5) {
      const dir = Math.sign(nAt(sc)) || 1, R0 = A * 1.6, cs = sc + 3 * k, cn = nAt(sc) - dir * R0, turns = 2.4 + r() * 0.4, bb = Math.log(4) / (turns * Math.PI), c = [];
      for (let q = 0; q <= 50; q++) { const t = q / 50, th = t * turns * Math.PI, rr = R0 * Math.exp(-bb * th), al = dir * (Math.PI / 2 - th); c.push([cs + rr * Math.cos(al), cn + rr * Math.sin(al), t]); }
      curls.push(c.map(([s, n, t]) => [...F.at(s, n), t]));
      for (const t of [0.22 + r() * 0.08, 0.5 + r() * 0.1]) { // leaves pointing out from the curl
        const [s, n] = c[Math.round(t * 50)];
        leaf(s, n, Math.atan2(n - cn, s - cs) * 180 / Math.PI + (r() - 0.5) * 30, 0.8 + r() * 0.35);
      }
      const end = c[c.length - 1];
      if (r() < 0.7) flowers.push({ p: F.at(end[0], end[1]), rot: r() * 72 });
      const ls = ph.inv(v + 0.25) + (r() - 0.5) * 8 * k; // one leaf on the stem in each gap
      if (ls < F.len) leaf(ls, nAt(ls), (dir > 0 ? -145 : 145) + (r() - 0.5) * 30, 0.75 + r() * 0.3);
    }
    return { stem, curls, leaves, flowers, k };
  }
  const scrollCurls = (pts, w, seed, density, ph = null) => {
    const g = scrollGeom(pts, w, seed, density, ph);
    return [...g.stem, ...g.curls.flat().map(([x, y]) => [x, y]), ...g.leaves.flatMap(l => l.lobes.map(o => o.tip)), ...g.flowers.map(o => o.p)];
  };
  // The outline of a curl whose width tapers from 3k to 1.2k: one side out, a round cap, the other side back, a round cap.
  function curlOutline(c, k) {
    const n = c.length, L = [], R = [], cap = (x, y, r, a0, out) => { for (let j = 1; j < 6; j++) { const a = a0 + Math.PI * j / 6; out.push([x + r * Math.cos(a), y + r * Math.sin(a)]); } };
    const nrm = q => { const a = c[Math.max(0, q - 1)], b = c[Math.min(n - 1, q + 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2; };
    for (let q = 0; q < n; q++) { const [x, y, t] = c[q], r = 1.5 * k * (1 - 0.6 * t), a = nrm(q); L.push([x + r * Math.cos(a), y + r * Math.sin(a)]); R.push([x - r * Math.cos(a), y - r * Math.sin(a)]); }
    const end = [], start = [], [xe, ye, te] = c[n - 1], [xs, ys] = c[0];
    cap(xe, ye, 1.5 * k * (1 - 0.6 * te), nrm(n - 1), end); // from the left side round the tip to the right side
    cap(xs, ys, 1.5 * k, nrm(0) + Math.PI, start);
    return lineOf([...L, ...end, ...R.reverse(), ...start]) + 'Z';
  }
  function scrollSVG(pts, w, colors, fx, u, seed, density, idp = 'b0', ph = null) {
    const g = scrollGeom(pts, w, seed, density, ph), cx = { fx, u, ink: colors.ink || '#2a2521', idp }, k = g.k;
    const tones = [colors.fg, lighten(colors.fg, 0.05), lighten(colors.fg, -0.05)], vein = fx.keyline > 0 ? cx.ink : lighten(colors.fg, -0.2);
    let back = '', front = '', lv = '', fl = '';
    for (const c of g.curls) { // each curl is one tapering outline with round ends, not a stroke per segment
      const d = curlOutline(c, k);
      if (fx.keyline > 0) back += `<path d="${d}" fill="${cx.ink}" stroke="${cx.ink}" stroke-width="${f(0.0046 * u * fx.keyline)}" stroke-linejoin="round"/>`;
      front += `<path d="${d}" fill="${colors.fg}"/>`;
    }
    for (const l of g.leaves) for (const o of l.lobes) {
      const tr = `translate(${f(o.p[0])} ${f(o.p[1])}) rotate(${f(o.ang)})`;
      lv += paint(a => `<path d="M0,0Q${f(o.len * 0.45)},${f(-o.wid * 1.2)} ${f(o.len)},0Q${f(o.len * 0.5)},${f(o.wid)} 0,0Z" transform="${tr}" ${a}/>`, tones[l.tone], cx) +
        (fx.shade > 0 ? `<path d="M0,0Q${f(o.len * 0.45)},${f(-o.wid * 1.2)} ${f(o.len)},0Z" transform="${tr}" fill="#fff" fill-opacity="${f(0.25 * fx.shade)}"/>` : '') +
        `<path d="M${f(0.04 * o.len)},0Q${f(o.len * 0.5)},${f(-o.wid * 0.15)} ${f(o.len * 0.85)},0" transform="${tr}" fill="none" stroke="${vein}" stroke-width="${f(0.6 * k)}"/>`;
    }
    for (const { p: [x, y], rot } of g.flowers) {
      const pr = 0.085 * w;
      for (let q = 0; q < 5; q++) {
        const a = (rot + q * 72) * Math.PI / 180, px = x + Math.cos(a) * pr, py = y + Math.sin(a) * pr;
        fl += paint(at => `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(pr * 0.95)}" ry="${f(pr * 0.62)}" transform="rotate(${f(rot + q * 72)} ${f(px)} ${f(py)})" ${at}/>`, colors.fg2, cx, shine);
      }
      fl += paint(at => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(pr * 0.55)}" ${at}/>`, colors.gold || '#c4963e', cx, shine);
    }
    return back + strand(lineOf(g.stem), colors.fg, 3.4 * k, cx) + front + lv + fl;
  }

  // A band whose element follows a path along each side (rope, plait, scrolling vine).
  // ---------- Cutting a band round a piece ----------
  // The polyline between arc lengths s0 and s1.
  function subPath(pts, s0, s1) {
    const wk = walker(pts), out = [wk.at(s0).slice(0, 2)];
    let cum = 0;
    for (let i = 1; i < pts.length; i++) {
      cum += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (cum > s0 + 1e-9 && cum < s1 - 1e-9) out.push(pts[i].slice());
    }
    out.push(wk.at(s1).slice(0, 2));
    return out;
  }
  // Arc length along pts of the point nearest to q.
  function nearestS(pts, q) {
    let best = Infinity, at = 0, cum = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1e-12;
      const t = Math.max(0, Math.min(1, ((q[0] - x0) * dx + (q[1] - y0) * dy) / (L * L))), d = Math.hypot(x0 + dx * t - q[0], y0 + dy * t - q[1]);
      if (d < best) { best = d; at = cum + t * L; }
      cum += L;
    }
    return at;
  }
  // The intervals of [0, len] left once cuts ([s0, s1], any order) are taken out: [[a, b], ...].
  function runsOf(len, cuts) {
    const out = [];
    let a = 0;
    for (const [c0, c1] of [...cuts].sort((p, q) => p[0] - q[0])) { if (c0 > a) out.push([a, Math.min(c0, len)]); a = Math.max(a, c1); }
    if (a < len) out.push([a, len]);
    return out.filter(([x, y]) => y - x > 1e-6);
  }
  // ---------- Rhythm: one unit per border; whole tiles from each side's middle, easing into the corners ----------
  // Spacing: units between two identical elements. Every value lands on a quarter-unit grid.
  const SPACES = [0.25, 0.5, 1, 1.5, 2, 3, 4];
  const snapSpace = x => SPACES.reduce((a, v) => (Math.abs(Math.log(v / x)) < Math.abs(Math.log(a / x)) ? v : a));
  const rnd = x => Math.sign(x) * Math.round(Math.abs(x)); // half away from zero, so both ends of a side match
  const alt = s => s && SHAPES[s.kind].turns && s.turn === 'alt';
  // Tiles in one repeat: whatever alternates (a second shape, every other turned, a zigzag, two colours) repeats over 2 or 4
  function tilesPer(b) {
    if (b.el !== 'shapes') return (MOTIFS[b.el] || MOTIFS.plain).q || 1;
    return b.shape2 ? (alt(b.shape) || alt(b.shape2) ? 4 : 2) : alt(b.shape) || b.links === 'zigzag' ? 2 : 1;
  }
  const maxSize = b => Math.max(...[b.shape, b.shape2].filter(Boolean).map(s => s.size));
  // A tile's length as drawn before the common unit, and the shortest it may be, both in band widths
  function naturalTile(b) {
    if (b.el === 'plait') return 2.1;
    if (b.el === 'scroll') return 2.6 * (1.3 - 0.6 * b.density);
    if (b.el === 'strands') return 5 / ((b.strand && b.strand.cross) || STRAND.cross);
    if (b.el === 'shapes') return 2 * 0.45 * maxSize(b) * (2.2 - 1.05 * b.density);
    const t = (MOTIFS[b.el] || MOTIFS.plain).tile;
    return b.el === 'dots' || b.el === 'beads' ? t * (1.6 - 1.2 * b.density) : t;
  }
  const minTile = b => (b.el === 'plait' ? 1.5 : b.el === 'scroll' ? 1.8 : b.el === 'strands' ? 0 : b.el === 'shapes' ? 0.99 * maxSize(b) : (MOTIFS[b.el] || MOTIFS.plain).min);
  const naturalSpace = b => snapSpace(naturalTile(b) * b.w * tilesPer(b) / SCALE.unit);
  // Path bands: the spacing of their pattern, in units, worked out from the period they drew with
  const PATH_SPACES = [1, 1.5, 2, 3, 4, 6, 8, 12];
  const snapPath = x => PATH_SPACES.reduce((a, v) => (Math.abs(Math.log(v / x)) < Math.abs(Math.log(a / x)) ? v : a));
  const naturalPath = b => snapPath(num(b.period, 1.5, 8, 3) * b.w / SCALE.unit);
  // a path never draws tighter than 1.5 band widths: stepped wider until it doesn't, up to 12
  function drawnPath(b, U, wPx) {
    let i = PATH_SPACES.indexOf(b.pathSpace ?? naturalPath(b));
    if (i < 0) i = PATH_SPACES.indexOf(naturalPath(b));
    while (i < PATH_SPACES.length - 1 && PATH_SPACES[i] * U < 1.5 * wPx) i++;
    return PATH_SPACES[i];
  }
  const spaceForCross = (w, cross) => snapSpace(5 * w / (cross * SCALE.unit)); // w in u
  // The spacing a band draws at with unit U px and width wPx: its own, stepped wider until its tiles don't overlap
  // Past 4 it may go on to 6 and 8 (still on the grid), which two alternating shapes on a wide band need.
  const DRAWN = [...SPACES, 6, 8];
  // Strands: the drawn spacings from the band's own upward, each with the crossings it draws at (only b.w enters)
  const strandLadder = b => {
    let i = DRAWN.indexOf(b.space ?? naturalSpace(b));
    if (i < 0) i = DRAWN.indexOf(naturalSpace(b));
    return DRAWN.slice(i).map(space => ({ space, cross: r2(5 * b.w / (space * SCALE.unit)) }));
  };
  // The limits stepped along the ladder: the strands drawn and the spacing they draw at
  function strandFit(b, kr) {
    const L = strandLadder(b), t = clampStrand({ ...(b.strand || STRAND), cross: L[0].cross }, kr, L.map(e => e.cross));
    return { space: L.find(e => e.cross === t.cross).space, t };
  }
  function drawnSpace(b, U, wPx) {
    let i = SPACES.indexOf(b.space ?? naturalSpace(b));
    if (i < 0) i = SPACES.indexOf(naturalSpace(b));
    while (i < DRAWN.length - 1 && DRAWN[i] * U / tilesPer(b) < minTile(b) * wPx) i++;
    return DRAWN[i];
  }
  // Per side at inset cRef: its length, its unit (p stretched so a whole number fit), its middle point and p itself
  const sideUnits = (shape, W, H, cRef, p) => sides(shape, W, H, cRef).map(seg => {
    const wk = walker(seg), len = wk.len, [x, y] = wk.at(len / 2);
    return { unit: len / Math.max(1, rnd(len / p)), len, at: [x, y], p };
  });
  // Whole tiles of length t on [a, b], tile k centred where psi = k, psi = (s - mid) / t - off. On the grid through the
  // middle; over the last 2t at each end psi eases (by at most half a tile, so lengths stay within a quarter) so tile
  // edges land exactly on a and b. A run under 4t is shared out evenly instead. Returns [{ s, L, k }].
  function tileGrid(a, b, mid, t, off) {
    const raw = s => (s - mid) / t - off;
    if (b - a < t / 2) return [];
    if (b - a < 4 * t) {
      const n = Math.max(1, Math.round((b - a) / t)), L = (b - a) / n;
      return Array.from({ length: n }, (_, j) => { const s = a + (j + 0.5) * L; return { s, L, k: rnd(raw(s)) }; });
    }
    const Z = 2 * t, A = rnd(raw(a) - 0.5) + 0.5, Bk = rnd(raw(b) - 0.5) + 0.5;
    const xs = [a, a + Z, b - Z, b], ps = [A, raw(a + Z), raw(b - Z), Bk]; // psi is linear between these knots
    const inv = v => { let j = 0; while (j < 2 && v > ps[j + 1]) j++; return xs[j] + (v - ps[j]) * (xs[j + 1] - xs[j]) / (ps[j + 1] - ps[j]); };
    const out = [];
    for (let k = A + 0.5; k < Bk; k++) { const s0 = inv(k - 0.5), s1 = inv(k + 0.5); out.push({ s: (s0 + s1) / 2, L: s1 - s0, k: Math.round(k) }); } // centred between its edges, so tiles touch
    return out;
  }
  // A phase: how many periods along a side at s. at(s) in periods, d(s) its slope, inv(v) the s where at = v, from(a) the
  // same seen from a. Past [0, len] it runs straight on with the end slopes. t is the nominal period in px.
  function phaseOf(len, t, at0, d0, inv0) {
    const A = at0(0), Bv = at0(len), dA = d0(0), dB = d0(len);
    const ph = {
      t,
      at: s => s < 0 ? A + s * dA : s > len ? Bv + (s - len) * dB : at0(s),
      d: s => s < 0 ? dA : s > len ? dB : d0(s),
      inv: v => v <= A ? (v - A) / dA : v >= Bv ? len + (v - Bv) / dB : inv0(v),
      from: a => ({ t, at: s => ph.at(s + a), d: s => ph.d(s + a), inv: v => ph.inv(v) - a, from: b => ph.from(a + b) })
    };
    return ph;
  }
  // Path phase on [0, len]: on the grid through mid (period t, shifted off periods), whole at both ends. Over the last 3t
  // at each end it eases (smoothstep, by at most half a period, so pace stays within a quarter). A short side shares evenly.
  function pathPhase(len, mid, t, off) {
    const raw = s => (s - mid) / t - off;
    if (len < 6 * t) {
      const n = Math.max(1, Math.round(len / t));
      return phaseOf(len, t, s => n * s / len, () => n / len, v => v * len / n);
    }
    const Z = 3 * t, dA = rnd(raw(0)) - raw(0), dB = rnd(raw(len)) - raw(len);
    const g = x => x >= 1 ? 0 : 1 - x * x * (3 - 2 * x), gd = x => x >= 1 ? 0 : -6 * x * (1 - x);
    const at = s => raw(s) + dA * g(s / Z) + dB * g((len - s) / Z);
    const d = s => 1 / t + dA * gd(s / Z) / Z - dB * gd((len - s) / Z) / Z;
    const inv = v => { let lo = 0, hi = len; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (at(m) < v) lo = m; else hi = m; } return (lo + hi) / 2; };
    return phaseOf(len, t, at, d, inv);
  }
  // Today's path phase: a whole number of periods n = round(len / P), evenly spaced
  function wholePhase(len, P) {
    const n = Math.max(1, rnd(len / P));
    return phaseOf(len, len / n, s => n * s / len, () => n / len, v => v * len / n);
  }
  // Per side k: its length, its unit (stretched on a non-square top) and the s of its middle
  function sideGrid(seg, k, shape, units) {
    const len = walker(seg).len;
    return { len, U: units[k].unit * (k === 1 && shape !== 'square' ? len / units[k].len : 1), mid: nearestS(seg, units[k].at) };
  }
  // A curl where a band stops at a piece: from the collar p, heading dir (unit, towards the piece), a short bend out to
  // side (+1/-1) and then a logarithmic spiral turning further out. Sized by the band width w, inside the band.
  function voluteGeom(p, dir, side, w) {
    const n = [-dir[1] * side, dir[0] * side], k = [p[0] + dir[0] * 0.24 * w, p[1] + dir[1] * 0.24 * w];
    const q = [p[0] + dir[0] * 0.34 * w + n[0] * 0.17 * w, p[1] + dir[1] * 0.34 * w + n[1] * 0.17 * w], out = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20, m = 1 - t; out.push([m * m * p[0] + 2 * m * t * k[0] + t * t * q[0], m * m * p[1] + 2 * m * t * k[1] + t * t * q[1]]); }
    const tl = Math.hypot(q[0] - k[0], q[1] - k[1]), T = [(q[0] - k[0]) / tl, (q[1] - k[1]) / tl], R0 = 0.1 * w, turns = 1.25, b = Math.log(3.4) / (turns * 2 * Math.PI);
    const N = [-T[1] * side, T[0] * side], c = [q[0] + N[0] * R0, q[1] + N[1] * R0], a0 = Math.atan2(q[1] - c[1], q[0] - c[0]);
    const sg = Math.sign(-Math.sin(a0) * T[0] + Math.cos(a0) * T[1]) || 1;
    for (let i = 1; i <= 60; i++) { const th = turns * 2 * Math.PI * i / 60, r = R0 * Math.exp(-b * th), a = a0 + sg * th; out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
    return out;
  }
  // ---------- Corner loops ----------
  // A polyline resampled to equal steps of at most `step` px, keeping both ends exactly.
  function evenPts(pts, step = 2) {
    const wk = walker(pts), n = Math.max(1, Math.ceil(wk.len / step)), out = [];
    for (let k = 0; k <= n; k++) out.push(wk.at(wk.len * k / n).slice(0, 2));
    out[0] = pts[0].slice(); out[n] = pts[pts.length - 1].slice();
    return out;
  }
  // The smallest radius of curvature along a polyline, from each triple of points.
  function curveRadius(pts) {
    let r = Infinity;
    for (let i = 1; i + 1 < pts.length; i++) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
      const cross = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
      if (cross > 1e-12) r = Math.min(r, ab * bc * ca / (2 * cross));
    }
    return r;
  }
  // A corner loop from C back to C: it leaves along dIn (the incoming side's direction, carried on past the corner),
  // swings outward and comes back arriving along dOut, so the band crosses itself at C. Mirror-symmetric about the line
  // through C along dIn - dOut. In (s, n) about C (s along dIn, n outward of the incoming side, along -dOut):
  // level 1 runs on to (r, 0), turns 270 degrees round a circle of radius r centred (r, r) and runs back from (0, r): a
  // round lobe, the widest curve that fits a corner's room. Level 2 (a knot) first curls on each side's line past the
  // corner, the two curls pointing apart (prolate trochoids), then takes the same lobe. R: the farthest the loop reaches
  // from C, which is the lobe's (1 + sqrt 2) r.
  function cornerLoop(C, dIn, dOut, R, level = 1) {
    const r = R / (1 + Math.SQRT2), at = ([s, n]) => [C[0] + s * dIn[0] - n * dOut[0], C[1] + s * dIn[1] - n * dOut[1]];
    const half = [[0, 0]]; // up to the lobe, in (s, n); the rest mirrors it, (s, n) -> (n, s)
    if (level === 2) { // x = s1 + L t + a sin(2 pi t), n = -a (1 - cos(2 pi t))
      const a = 0.45 * r, L = 1.2 * a, s1 = 0.1 * r;
      for (let i = 0; i <= 120; i++) { const t = i / 120; half.push([s1 + L * t + a * Math.sin(2 * Math.PI * t), -a * (1 - Math.cos(2 * Math.PI * t))]); }
    }
    const lobe = [];
    for (let i = 0; i <= 180; i++) { const th = 1.5 * Math.PI * i / 180; lobe.push([r + r * Math.sin(th), r - r * Math.cos(th)]); }
    const sn = [...half, ...lobe, ...half.map(([s, n]) => [n, s]).reverse()], pts = evenPts(sn.map(at));
    pts[0] = C.slice(); pts[pts.length - 1] = C.slice();
    return pts;
  }
  // One tapering outline along pts, width w0 at the start to w1 at the end, painted in the band's main colour.
  function tendrilSVG(pts, w0, w1, colors, Q) {
    const n = pts.length, L = [], R = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], ang = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2, h = (w0 + (w1 - w0) * i / (n - 1)) / 2;
      L.push([pts[i][0] + Math.cos(ang) * h, pts[i][1] + Math.sin(ang) * h]); R.push([pts[i][0] - Math.cos(ang) * h, pts[i][1] - Math.sin(ang) * h]);
    }
    const d = 'M' + [...L, ...R.reverse()].map(([x, y]) => f(x) + ',' + f(y)).join('L') + 'Z';
    return Q.paint(a => `<path d="${d}" ${a}/>`, colors.fg, shine);
  }
  // A path band's spacings, chosen once from the nominal unit p (px) so every side draws alike: ps for the path, rs for
  // what rides it (plait, vine and strands from their spacing, rope a whole number of bars per unit at about its
  // thickness, with the pitch that fits them), and the strands as fitted.
  function pathChoices(b, p, w, u, fx) {
    const ps = drawnPath(b, p, w);
    if (b.el === 'rope') { const step = w * b.size / ((1.9 * Math.sin(ROPE) + Math.cos(ROPE)) * Math.sin(ROPE)), m = Math.max(1, Math.round(p / step)); return { ps, rs: 1 / m, pitch: p / m / step }; }
    if (b.el === 'strands') { const { space, t } = strandFit(b, Math.round(0.005 * u * fx.keyline / w * 20) / 20); return { ps, rs: space, t }; }
    return { ps, rs: drawnSpace(b, p, w) };
  }
  // A path element along one side; cuts ([s0, s1] along the side) leave gaps that end in a collar and two curls.
  // g: the side's grid (sideGrid) and the band's spacings (pathChoices). The path's phase is on the grid from the side's
  // middle; the rider's phase runs along the path's arc length, so a run cut by a piece keeps the side's repeats.
  // One side's path and phases: the path's phase pp over the side, its points all (with arc lengths cum), and the
  // rider's phase rp over the path's arc length, on the grid from the side's middle.
  function sidePath(b, side, w, g) {
    const { len, U, mid } = g, off = b.shift === 'between' ? 0.5 : 0;
    const pp = pathPhase(len, mid, g.ps * U, off), all = pathAlong(side, b.curve, pp, b.amp * w), N = all.length - 1, cum = [0];
    for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]));
    const arcLen = cum[N], j = mid / len * N, i0 = Math.min(N - 1, Math.floor(j)), arcMid = cum[i0] + (cum[i0 + 1] - cum[i0]) * (j - i0);
    return { len, pp, all, N, cum, arcLen, rp: pathPhase(arcLen, arcMid, g.rs * U * arcLen / len, off) };
  }
  // The band's element drawn along pts with phase ph.
  const riderOf = (b, w, colors, Q, g) => {
    const { fx, u, idp } = Q.cx, Wr = w * b.size;
    return (pts, ph) => b.el === 'plait' ? plaitSVG(pts, w, colors, fx, u, idp, b.size, ph) : b.el === 'strands' ? strandsSVG(pts, w, colors, fx, u, idp, g.t, ph) : b.el === 'scroll' ? scrollSVG(pts, w, colors, fx, u, b.seed, b.density, idp, ph) : ropeSVG(pts, Wr, colors, fx, u, idp, b.seed, null, g.pitch, ph);
  };
  // Where a cut ends: a collar and two curls, the band at p heading dir (towards the gap).
  const cutEnd = (p, dir, w, collarR, colors, Q) => tendrilSVG(voluteGeom(p, dir, 1, w), 0.13 * w, 0.035 * w, colors, Q) + tendrilSVG(voluteGeom(p, dir, -1, w), 0.13 * w, 0.035 * w, colors, Q) +
    `<g transform="translate(${f(p[0])} ${f(p[1])})">${pieceSVG('boss', collarR, colors, Q.cx.fx, Q.cx.idp, Q.cx.u)}</g>`;
  function pathOne(b, side, w, colors, Q, cuts, g) {
    const { fx, u, idp } = Q.cx, Wr = w * b.size, { len, pp, all, N, cum, rp } = sidePath(b, side, w, g);
    const draw = riderOf(b, w, colors, Q, g);
    const studs = () => b.el === 'rope' && b.curve === 'swag' ? cusps(side, pp, b.amp * w) : [];
    if (!cuts.length) return draw(all, rp) + studs().map(([x, y]) => `<g transform="translate(${f(x)} ${f(y)})">${pieceSVG('boss', Wr * 0.55, colors, fx, idp, u)}</g>`).join('');
    const runs = runsOf(len, cuts), inCut = s => cuts.some(([c0, c1]) => s > c0 && s < c1);
    const collarR = b.el === 'rope' ? Math.max(0.21 * w, 0.55 * Wr) : 0.25 * w;
    let s = '', ends = '';
    for (const [a, z] of runs) {
      const r0 = Math.round(a / len * N), pts = all.slice(r0, Math.round(z / len * N) + 1);
      const run = pts.length >= 2 ? draw(pts, rp.from(cum[r0])) : '';
      if (!run) continue; // nothing drawn (strands on a run under 0.75·P0): no collar or curls either
      s += run;
      for (const [at, toward] of [[a, -1], [z, 1]]) {
        if (at <= 1e-6 || at >= len - 1e-6) continue; // a corner end, not a cut
        const i = Math.round(at / len * N), [x, y] = all[i], q0 = all[Math.max(0, i - 1)], q1 = all[Math.min(N, i + 1)], tl = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) || 1;
        const dir = [(q1[0] - q0[0]) / tl * toward, (q1[1] - q0[1]) / tl * toward];
        ends += tendrilSVG(voluteGeom([x, y], dir, 1, w), 0.13 * w, 0.035 * w, colors, Q) + tendrilSVG(voluteGeom([x, y], dir, -1, w), 0.13 * w, 0.035 * w, colors, Q);
        ends += `<g transform="translate(${f(x)} ${f(y)})">${pieceSVG('boss', collarR, colors, fx, idp, u)}</g>`;
      }
    }
    for (const [x, y] of studs()) if (!inCut(nearestS(side, [x, y]))) s += `<g transform="translate(${f(x)} ${f(y)})">${pieceSVG('boss', Wr * 0.55, colors, fx, idp, u)}</g>`;
    return s + ends;
  }
  function pathBand(b, shape, W, H, c, w, colors, Q, cuts, units) {
    const choices = pathChoices(b, units[0].p, w, Q.cx.u, Q.cx.fx);
    return sides(shape, W, H, c).map((seg, k) => pathOne(b, seg, w, colors, Q, cuts[k], { ...sideGrid(seg, k, shape, units), ...choices })).join('');
  }

  // ---------- Corner loops: a path band as one ring ----------
  // Phases laid end to end ([{ len, ph }]), each part's values carried on from where the last part ended. Same shape as
  // phaseOf's result; past either end it runs straight on with the end slopes.
  function chainPhase(parts) {
    const A0 = parts.map(p => p.ph.at(0)), S = [0], V = [A0[0]]; // each part's own value at its start, worked out once; the chain starts at the first's, so riders that read the phase itself (the plait) stay on the grid
    parts.forEach((p, i) => { S.push(S[i] + p.len); V.push(V[i] + p.ph.at(p.len) - A0[i]); });
    const n = parts.length, find = (arr, x) => { let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (x > arr[m]) lo = m; else hi = m - 1; } return lo; };
    const at0 = s => { const i = find(S, s), p = parts[i], l = Math.min(p.len, Math.max(0, s - S[i])); return V[i] + p.ph.at(l) - A0[i]; };
    const d0 = s => { const i = find(S, s), p = parts[i]; return p.ph.d(Math.min(p.len, Math.max(0, s - S[i]))); };
    const inv0 = v => { const i = find(V, v), p = parts[i]; return S[i] + Math.min(p.len, Math.max(0, p.ph.inv(v - V[i] + A0[i]))); };
    return phaseOf(S[n], parts[0].ph.t, at0, d0, inv0);
  }
  // How far a band's pattern reaches either side of its centreline (the vine's curls and leaves reach 0.48w).
  function riderReach(b, w, choices) {
    if (b.el === 'rope') return 0.5 * b.size * w;
    if (b.el === 'plait') return (0.32 * b.size + 0.085) * w;
    if (b.el === 'strands') { const t = choices.t || STRAND, sw = w * strandWidth(t.n, t.look); return t.wave * (w / 2 - sw / 2) + sw / 2; }
    return 0.48 * w;
  }
  // The tightest curve a band's pattern takes without folding: the rope's twisted pieces fan out under their own
  // thickness, and an inner strand crushes under 1.4 times the reach.
  const riderFold = (b, w, choices) => (b.el === 'rope' ? 2 : 1.4) * riderReach(b, w, choices);
  const unitDir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const linePts = (a, b) => evenPts([a, b]);
  // A phase over [0, len] rising by inc, its pace dA at the start and dB at the end (a cubic Hermite), so nothing that
  // reads the pace (a strand's loops) jumps where a corner's stretch meets its sides.
  function easedPhase(len, inc, dA, dB, t) {
    const at = s => { const x = s / len, x2 = x * x, x3 = x2 * x; return (x3 - 2 * x2 + x) * len * dA + (-2 * x3 + 3 * x2) * inc + (x3 - x2) * len * dB; };
    const d = s => { const x = s / len; return (3 * x * x - 4 * x + 1) * dA + (-6 * x * x + 6 * x) * inc / len + (3 * x * x - 2 * x) * dB; };
    const inv = v => { let lo = 0, hi = len; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (at(m) < v) lo = m; else hi = m; } return (lo + hi) / 2; };
    return phaseOf(len, t, at, d, inv);
  }
  // A path band's centreline round the whole ring, sides joined at the corners, with one rider phase over it all.
  // Order: left (up), top-left corner, top, top-right, right (down), bottom-right, bottom (leftwards), bottom-left; the
  // ring starts and ends at the bottom-left corner. Corners: 'loop' or 'knot' (cornerLoop at the corner, shrunk to fit
  // inside the drawing, stepping down a level when it can't fit without folding the pattern), 'bend' (a smooth join
  // with no loop) and 'join' (an arch's springing, where the sides already meet smoothly).
  function ringPath(b, shape, W, H, c, w, units, choices) {
    const segs = sides(shape, W, H, c), SP = segs.map((seg, k) => sidePath(b, seg, w, { ...sideGrid(seg, k, shape, units), ...choices }));
    const hr = riderFold(b, w, choices), lim = riderReach(b, w, choices), swag = b.curve === 'swag';
    const inside = pts => pts.every(([x, y]) => x >= lim && y >= lim && x <= W - lim && y <= H - lim);
    const endDir = (k, end) => { const q = swag ? segs[k] : SP[k].all, n = q.length - 1; return end ? unitDir(q[n - 1], q[n]) : unitDir(q[0], q[1]); };
    const kindOf = k => (shape !== 'square' && k < 2 ? (shape === 'segmental' ? 'bend' : 'join') : b.loop === 2 ? 'knot' : 'loop');
    const trim = [0, 0, 0, 0].map(() => [0, 0]), T = w; // arc trimmed off each side's start and end by a bend
    const corners = [0, 1, 2, 3].map(k => {
      const n = (k + 1) % 4, P1 = SP[k].all.at(-1), P2 = SP[n].all[0], dIn = endDir(k, true), dOut = endDir(n, false);
      let kind = kindOf(k);
      // the corner point where the two side lines cross (on a swag both sides end on cusps, apart)
      const den = dIn[0] * dOut[1] - dIn[1] * dOut[0], tt = Math.abs(den) > 1e-9 ? ((P2[0] - P1[0]) * dOut[1] - (P2[1] - P1[1]) * dOut[0]) / den : 0;
      const at = [P1[0] + dIn[0] * Math.max(0, tt), P1[1] + dIn[1] * Math.max(0, tt)];
      let loop = null;
      for (let level = kind === 'knot' ? 2 : 1; kind !== 'bend' && kind !== 'join' && level >= 1; level--) {
        // a loop's shape scales with R, so its tightest curve does too: the smallest R that won't fold the pattern is
        // direct, and the largest that fits inside is found by halving
        const R0 = (1 + Math.SQRT2) * (level === 2 ? 1.6 : 0.8) * w, p0 = cornerLoop(at, dIn, dOut, R0, level), Rmin = hr * R0 / curveRadius(p0);
        if (Rmin > R0) continue;
        const fits = R => { if (R < Rmin * (1 - 1e-9)) return null; const p = cornerLoop(at, dIn, dOut, R, level); return inside(p) ? p : null; };
        let R = R0;
        loop = inside(p0) ? p0 : null;
        if (!loop) {
          let lo = Rmin, hi = R0, best = fits(Rmin);
          if (!best) continue;
          for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2, p = fits(m); if (p) { lo = m; best = p; } else hi = m; }
          loop = best; R = lo;
        }
        // resize so the loop holds a whole number of rider repeats: its length scales with R
        const t = SP[k].rp.t, ll = walker(loop).len, opts = [Math.floor(ll / t), Math.ceil(ll / t)].filter(m => m >= 1).map(m => R * m * t / ll);
        for (const R2 of opts.sort((x, y) => Math.abs(x - R) - Math.abs(y - R))) { const p = fits(R2); if (p) { loop = p; break; } }
        kind = level === 2 ? 'knot' : 'loop';
        break;
      }
      if (!loop && kind !== 'join') kind = 'bend';
      // the corner takes the last stretch of this side and the first of the next, so any change of pace spreads over them
      if (kind !== 'join') { trim[k][1] = Math.max(kind === 'bend' ? T : 0, Math.min(SP[k].rp.t, SP[k].arcLen / 4)); trim[n][0] = Math.max(kind === 'bend' ? T : 0, Math.min(SP[n].rp.t, SP[n].arcLen / 4)); }
      return { k, n, kind, at, P1, P2, dIn, dOut, loop };
    });
    const parts = [], pts = [], sidesOut = [], out = [];
    // a swag's springing cusps sit a hair apart: keep both points there
    const join = q => { const last = pts.at(-1), same = last && Math.hypot(q[0][0] - last[0], q[0][1] - last[1]) < 1e-6; pts.push(...(same ? q.slice(1) : q)); };
    let s = 0;
    for (let k = 0; k < 4; k++) {
      const sp = SP[k], [a, t1] = trim[k], z = sp.arcLen - t1, q = a || t1 ? subPath(sp.all, a, z) : sp.all;
      sidesOut.push({ s0: s, s1: s + (z - a), i0: Math.max(0, pts.length - 1), trim: a, sp });
      join(evenPts(q)); parts.push({ len: z - a, ph: sp.rp.from(a) }); s += z - a;
      const C = corners[k];
      if (C.kind === 'join') { out.push({ at: C.P1, s1: s, s2: s, x1: s, x2: s, kind: 'join' }); continue; }
      const nx = SP[C.n], b0 = trim[C.n][0], tail = evenPts(subPath(sp.all, z, sp.arcLen)), head = evenPts(subPath(nx.all, 0, b0));
      // the phase the trimmed ends held, plus whole repeats for what the corner adds
      let inc = sp.rp.at(sp.arcLen) - sp.rp.at(z) + nx.rp.at(b0) - nx.rp.at(0), mid;
      if (C.kind === 'bend') { // the side runs on to T from the corner, then a quarter-circle-like cubic to T along the next
        const ta = Math.max(z, sp.arcLen - T), tb = Math.min(b0, T), run0 = evenPts(subPath(sp.all, z, ta)), run1 = evenPts(subPath(nx.all, tb, b0));
        const A0 = run0.at(-1), B0 = run1[0], d1 = unitDir(walker(sp.all).at(Math.max(0, ta - 1)).slice(0, 2), A0), d2 = unitDir(B0, walker(nx.all).at(tb + 1).slice(0, 2));
        // control arms of a circular arc between the two tangents: radius from the chord and the turn, k = 4/3 tan(turn/4) R
        const turn = Math.acos(Math.max(-1, Math.min(1, d1[0] * d2[0] + d1[1] * d2[1]))), chord = Math.hypot(B0[0] - A0[0], B0[1] - A0[1]);
        const L = turn > 1e-3 ? 4 / 3 * Math.tan(turn / 4) * chord / (2 * Math.sin(turn / 2)) : chord / 3;
        const c1 = [A0[0] + d1[0] * L, A0[1] + d1[1] * L], c2 = [B0[0] - d2[0] * L, B0[1] - d2[1] * L], cb = [];
        for (let i = 0; i <= 60; i++) { const t = i / 60, v = 1 - t; cb.push([0, 1].map(j => v * v * v * A0[j] + 3 * v * v * t * c1[j] + 3 * v * t * t * c2[j] + t * t * t * B0[j])); }
        mid = [...run0, ...evenPts(cb).slice(1), ...run1.slice(1)];
      } else { // on a swag a run from the cusp to the corner point and back out; the loop between
        const ll = walker(C.loop).len, t = sp.rp.t;
        const lead = Math.hypot(C.at[0] - C.P1[0], C.at[1] - C.P1[1]) > 1e-6 ? linePts(C.P1, C.at) : [C.at], back = Math.hypot(C.at[0] - C.P2[0], C.at[1] - C.P2[1]) > 1e-6 ? linePts(C.at, C.P2) : [C.at];
        const pre = walker([...tail, ...lead.slice(1)]).len;
        mid = [...tail, ...lead.slice(1), ...C.loop.slice(1), ...back.slice(1), ...head.slice(1)];
        C.x1 = s + pre; C.x2 = s + pre + ll;
      }
      mid = mid.filter((p, i) => !i || Math.hypot(p[0] - mid[i - 1][0], p[1] - mid[i - 1][1]) > 1e-9);
      // whole extra repeats that bring the stretch's pace nearest its sides' (the trimmed ends' phase stays in, so the
      // ring's total stays whole)
      const ml = walker(mid).len, s1 = s, tt = sp.rp.t, extra = Math.round(ml / tt - inc);
      inc += Math.max(extra, Math.ceil(0.5 * ml / tt - inc));
      join(mid); parts.push({ len: ml, ph: easedPhase(ml, inc, sp.rp.d(z), nx.rp.d(b0), sp.rp.t) }); s += ml;
      out.push({ at: C.at, s1, s2: s, x1: C.x1 ?? s1, x2: C.x2 ?? s, kind: C.kind });
    }
    const ring = { pts, ph: chainPhase(parts), parts, len: s, sides: sidesOut, corners: out };
    return out[3].kind === 'loop' || out[3].kind === 'knot' ? turnRing(ring, out[3].x2) : ring;
  }
  // The same ring started at arc length s0 (a point on it), so its seam moves there; arc lengths shift to match, and a
  // corner that the new start cuts runs on past the end (s2 > len).
  function turnRing(r, s0) {
    const cum = [0];
    for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    let i0 = 0;
    for (let i = 1; i < cum.length; i++) if (Math.abs(cum[i] - s0) < Math.abs(cum[i0] - s0)) i0 = i;
    const S = cum[i0], L = r.len, sh = x => { const v = x - S; return v < -1e-6 ? v + L : v; };
    const pts = [...r.pts.slice(i0), ...r.pts.slice(1, i0 + 1)];
    // the parts list turned round at S, the part S falls in split in two, so the phase stays one flat chain
    let j = 0, a = S;
    while (j < r.parts.length - 1 && a > r.parts[j].len) a -= r.parts[j++].len;
    const pj = r.parts[j], parts = [{ len: pj.len - a, ph: pj.ph.from(a) }, ...r.parts.slice(j + 1), ...r.parts.slice(0, j), { len: a, ph: pj.ph }].filter(q => q.len > 1e-9);
    const ph = chainPhase(parts);
    const corners = r.corners.map(c => { const s1 = sh(c.s1), x1 = sh(c.x1); let x2 = sh(c.x2), s2 = sh(c.s2); if (x2 < x1) x2 += L; if (s2 < x2) s2 += L; return { ...c, s1, x1, x2: x2 < 1e-6 ? L : x2, s2: s2 < x1 ? s2 + L : s2 }; });
    return { pts, ph, parts, len: L, sides: r.sides.map(sd => ({ ...sd, s0: sh(sd.s0), s1: sh(sd.s0) + (sd.s1 - sd.s0) })), corners };
  }
  // A stretch of a ring from s0 to s1, which may run through the seam (s0 < 0 or s1 > len): { pts, ph }.
  function ringSlice(r, s0, s1) {
    if (!r.cum) { r.cum = [0]; for (let i = 1; i < r.pts.length; i++) r.cum.push(r.cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1])); }
    const L = r.len, P = r.pts, cum = r.cum;
    const idx = x => { let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (cum[m] <= x) lo = m; else hi = m - 1; } return Math.min(lo, cum.length - 2); };
    const pt = x => { const i = idx(x), k = (x - cum[i]) / ((cum[i + 1] - cum[i]) || 1); return [P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k]; };
    const sub = (a, z) => { const out = [pt(a)]; for (let i = idx(a) + 1; i < cum.length && cum[i] < z - 1e-9; i++) out.push(P[i].slice()); out.push(pt(z)); return out; };
    const part = (a, z) => ({ pts: sub(a, z), len: z - a, ph: r.ph.from(a) });
    const ps = s0 < 0 ? [part(L + s0, L), part(0, Math.min(s1, L))] : s1 > L ? [part(s0, L), part(0, s1 - L)] : [part(s0, s1)];
    if (ps.length === 1) return { pts: ps[0].pts, ph: ps[0].ph };
    return { pts: [...ps[0].pts, ...ps[1].pts.slice(1)], ph: chainPhase(ps.map(p => ({ len: p.len, ph: p.ph }))) };
  }

  // The index of the point of P nearest q, looked for within 40 points of a guess.
  function nearestIndex(P, q, guess) {
    const g = Math.round(guess);
    let best = Math.max(0, Math.min(P.length - 1, g));
    for (let i = Math.max(0, g - 40); i <= Math.min(P.length - 1, g + 40); i++) if (Math.hypot(P[i][0] - q[0], P[i][1] - q[1]) < Math.hypot(P[best][0] - q[0], P[best][1] - q[1])) best = i;
    return best;
  }
  // A looping path band drawn as one ring. Each corner's crossing is drawn again on top, clipped to a disc, so the band
  // coming out of the loop goes over; the seam sits at the bottom-left crossing, under that redraw. cuts: per side,
  // [s0, s1] along the side, as for pathOne. k: the band's index, for unique clip ids.
  function ringBand(b, shape, W, H, c, w, colors, Q, cuts, units, k) {
    const { fx, u, idp } = Q.cx, g = pathChoices(b, units[0].p, w, u, fx), r = ringPath(b, shape, W, H, c, w, units, g), draw = riderOf(b, w, colors, Q, g);
    const segs = sides(shape, W, H, c), L = r.len, Wr = w * b.size;
    // side arc s -> ring arc, as pathOne maps s to the path's arc length
    const toRing = (sd, s) => { const { sp } = sd, j = Math.max(0, Math.min(sp.N, s / sp.len * sp.N)), i = Math.min(sp.N - 1, Math.floor(j)), a = sp.cum[i] + (sp.cum[i + 1] - sp.cum[i]) * (j - i); return ((sd.s0 + a - sd.trim) % L + L) % L; };
    // each cut's two ends on the ring, with the side's own path point and direction there, as pathOne places its collars
    const endAt = (sp, s) => { const i = Math.max(0, Math.min(sp.N, Math.round(s / sp.len * sp.N))), q0 = sp.all[Math.max(0, i - 1)], q1 = sp.all[Math.min(sp.N, i + 1)], tl = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) || 1; return { p: sp.all[i], t: [(q1[0] - q0[0]) / tl, (q1[1] - q0[1]) / tl] }; };
    const rc = cuts.flatMap((cs, k2) => cs.map(([c0, c1]) => {
      const sd = r.sides[k2], lo = Math.min(c0, c1), hi = Math.max(c0, c1), a = toRing(sd, lo), z = toRing(sd, hi);
      return { a, z: z < a ? z + L : z, e0: endAt(sd.sp, lo), e1: endAt(sd.sp, hi) };
    }));
    const inCut = x => rc.some(({ a, z }) => (x >= a && x <= z) || (x + L >= a && x + L <= z));
    let o = '', ends = '';
    if (!rc.length) o += draw(r.pts, r.ph);
    else { // runs between the cuts, the one through the seam drawn whole
      const sorted = [...rc].sort((p, q) => p.a - q.a);
      const collarR = b.el === 'rope' ? Math.max(0.21 * w, 0.55 * Wr) : 0.25 * w;
      for (let i = 0; i < sorted.length; i++) {
        const c0 = sorted[i], c1 = sorted[(i + 1) % sorted.length], a = c0.z, z = i + 1 < sorted.length ? c1.a : c1.a + L;
        if (z - a < 1e-6) continue;
        const sl = ringSlice(r, a > L ? a - L : a, a > L ? z - L : z);
        if (sl.pts.length < 2) continue;
        const run = draw(sl.pts, sl.ph);
        if (!run) continue;
        o += run;
        for (const [e, toward] of [[c0.e1, -1], [c1.e0, 1]]) ends += cutEnd(e.p, [e.t[0] * toward, e.t[1] * toward], w, collarR, colors, Q);
      }
    }
    // a rope swag's studs, but none at a looping or bending corner, where the loop takes the cusps' place
    if (b.el === 'rope' && b.curve === 'swag') r.sides.forEach((sd, k2) => {
      const st = cusps(segs[k2], sd.sp.pp, b.amp * w), keep0 = r.corners[(k2 + 3) % 4].kind === 'join', keep1 = r.corners[k2].kind === 'join';
      st.forEach(([x, y], i) => { if ((i === 0 && !keep0) || (i === st.length - 1 && !keep1) || inCut(nearestS(r.pts, [x, y]))) return; o += `<g transform="translate(${f(x)} ${f(y)})">${pieceSVG('boss', Wr * 0.55, colors, fx, idp, u)}</g>`; });
    });
    r.corners.forEach((cn, j) => {
      if ((cn.kind !== 'loop' && cn.kind !== 'knot') || inCut(cn.x2)) return;
      // the redrawn stretch runs on until the band has left the disc for good, so no cut end shows inside it
      // walk the ring's points out from the crossing each way until a band width of them lies clear of the disc
      const rd = 0.75 * w, out = rd + w / 2, P = r.pts, n = P.length - 1, i2 = nearestIndex(P, cn.at, cn.x2 / L * n);
      const reach = dir => { let gone = 0, len = 0; for (let i = i2, m = 0; m < n && len < 8 * w && gone < w; m++) { const j = (i + dir + n) % n, a = P[i], q = P[j]; len += Math.hypot(q[0] - a[0], q[1] - a[1]); gone = Math.hypot(q[0] - cn.at[0], q[1] - cn.at[1]) > out ? gone + Math.hypot(q[0] - a[0], q[1] - a[1]) : 0; i = j; } return Math.max(0.5 * w, len); };
      const e0 = reach(-1), e1 = reach(1);
      const sl = ringSlice(r, cn.x2 - e0, cn.x2 + e1), id = `${idp}-L${k}-${j}`;
      o += `<clipPath id="${id}"><circle cx="${f(cn.at[0])}" cy="${f(cn.at[1])}" r="${f(rd)}"/></clipPath><g clip-path="url(#${id})">${draw(sl.pts, sl.ph)}</g>`;
    });
    return o + ends;
  }

  // ---------- Placed pieces and corner pieces, centred at (0, 0) with radius r ----------
  function pieceSVG(kind, r, colors, fx, idp = 'b0', u = 480, opts = {}) {
    const Q = painter({ fx, u, ink: colors.ink || '#2a2521', idp });
    if (SHAPES[kind]) return shapeSVG(kind, r, opts, colors, Q);
    const gold = colors.gold || '#c4963e', C = (rr, fill, o, x = 0, y = 0) => Q.paint(a => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" ${a}/>`, fill, o);
    if (kind === 'rosette') return MOTIFS.rosette.draw(0, r / 0.42, colors, 0, Q);
    if (kind === 'medallion') {
      const t = 0.26 * r, l = 0.55 * r;
      return C(r, gold, shine) + C(0.82 * r, colors.fg) + Q.paint(a => `<path d="M${f(-t / 2)},${f(-l)}h${f(t)}v${f(l - t / 2)}h${f(l - t / 2)}v${f(t)}h${f(t / 2 - l)}v${f(l - t / 2)}h${f(-t)}v${f(t / 2 - l)}h${f(t / 2 - l)}v${f(-t)}h${f(l - t / 2)}Z" ${a}/>`, colors.fg2, shine);
    }
    if (kind === 'cartouche') {
      const w = 0.8 * r, h = 0.5 * r;
      return C(0.18 * r, gold, shine, -0.82 * r, -0.28 * r) + C(0.18 * r, gold, shine, 0.82 * r, 0.28 * r) +
        Q.paint(a => `<rect x="${f(-w)}" y="${f(-h)}" width="${f(2 * w)}" height="${f(2 * h)}" rx="${f(0.3 * r)}" ${a}/>`, gold, shine) +
        Q.paint(a => `<rect x="${f(-w * 0.8)}" y="${f(-h * 0.66)}" width="${f(1.6 * w)}" height="${f(1.32 * h)}" rx="${f(0.18 * r)}" ${a}/>`, colors.fg);
    }
    return C(r, gold, shine) + C(0.74 * r, colors.fg2, shine) + (fx.shade > 0 ? '' : C(0.2 * r, '#fff', {}, -0.25 * r, -0.25 * r)); // boss: a dome in a gilt rim
  }
  // ---------- The shape library: unit outlines (fit the unit circle, up is -y), drawn in layers by complexity ----------
  const ngon = (n, r1, a0 = -90) => { const m = r1 ? 2 * n : n, p = []; for (let i = 0; i < m; i++) { const r = r1 && i % 2 ? r1 : 1, a = (a0 + 360 * i / m) * Math.PI / 180; p.push(`${f(r * Math.cos(a))},${f(r * Math.sin(a))}`); } return 'M' + p.join('L') + 'Z'; };
  const tips = (n, k, a0 = -90) => Array.from({ length: n }, (_, i) => { const a = (a0 + 360 * i / n) * Math.PI / 180; return [k * Math.cos(a), k * Math.sin(a)]; });
  const SHAPES = {
    circle: { d: 'M-1,0A1,1 0 1 0 1,0A1,1 0 1 0 -1,0Z', studs: tips(4, 0.64), turns: false },
    square: { d: 'M-.7,-.7H.7V.7H-.7Z', studs: tips(4, 0.64, -45), turns: false },
    diamond: { d: 'M-1,0L0,-1L1,0L0,1Z', studs: tips(4, 0.6, 0), turns: false }, // the across axis comes from aspect
    triangle: { d: ngon(3, 0), studs: tips(3, 0.5), turns: true },
    hexagon: { d: ngon(6, 0, 0), studs: tips(6, 0.64, 0), turns: false },
    star5: { d: ngon(5, 0.45), studs: tips(5, 0.64), turns: true },
    star6: { d: ngon(6, 0.55), studs: tips(6, 0.64), turns: false },
    star8: { d: ngon(8, 0.6), studs: tips(8, 0.64), turns: false },
    cross: { d: 'M-.28,-1H.28V-.28H1V.28H.28V1H-.28V.28H-1V-.28H-.28Z', studs: tips(4, 0.64), turns: false },
    // one outline: four lobes of radius .52 centred .45 out, meeting at (±.516, ±.516)
    quatrefoil: { d: 'M-.516,-.516A.52,.52 0 1 1 .516,-.516A.52,.52 0 1 1 .516,.516A.52,.52 0 1 1 -.516,.516A.52,.52 0 1 1 -.516,-.516Z', studs: tips(4, 0.45), turns: false },
    fleur: { d: 'M0,-1C.32,-.62 .3,-.2 0,.12C-.3,-.2 -.32,-.62 0,-1Z' +
      'M.1,.08C.3,-.45 .95,-.5 .92,0C.9,.28 .62,.3 .55,.12C.66,.12 .72,.02 .64,-.08C.48,-.2 .28,-.02 .18,.2Z' +
      'M-.1,.08C-.3,-.45 -.95,-.5 -.92,0C-.9,.28 -.62,.3 -.55,.12C-.66,.12 -.72,.02 -.64,-.08C-.48,-.2 -.28,-.02 -.18,.2Z' +
      'M-.46,.1H.46V.27H-.46Z' +
      'M-.16,.27H.16L.1,.55C.14,.72 .3,.82 .42,.9H-.42C-.3,.82 -.14,.72 -.1,.55Z', studs: [[0, -0.62], [0.72, -0.12], [-0.72, -0.12]], turns: true },
  };
  const SHAPE_NAMES = { circle: 'Circle', square: 'Square', diamond: 'Diamond', triangle: 'Triangle', hexagon: 'Hexagon', star5: 'Five-point star', star6: 'Six-point star', star8: 'Eight-point star', cross: 'Cross', quatrefoil: 'Quatrefoil', fleur: 'Fleur-de-lis' };
  const PIECE_LABELS = { boss: 'Boss', rosette: 'Rosette', medallion: 'Medallion', cartouche: 'Cartouche', ...SHAPE_NAMES };
  // Map an absolute path (M L H V C A Z) by x -> x*sx + tx, y -> y*sy + ty, so keylines keep their width.
  function scalePath(d, sx, sy, tx = 0, ty = 0) {
    const X = x => f(x * sx + tx), Y = y => f(y * sy + ty);
    return d.replace(/([MLHVCAZ])([^MLHVCAZ]*)/g, (m, c, args) => {
      const n = (args.match(/-?\d*\.?\d+/g) || []).map(Number);
      if (c === 'H') return 'H' + X(n[0]);
      if (c === 'V') return 'V' + Y(n[0]);
      if (c === 'A') { const o = []; for (let i = 0; i < n.length; i += 7) o.push(`${f(n[i] * Math.abs(sx))},${f(n[i + 1] * Math.abs(sy))} ${n[i + 2]} ${n[i + 3]} ${n[i + 4]} ${X(n[i + 5])},${Y(n[i + 6])}`); return 'A' + o.join(' '); }
      const o = []; for (let i = 0; i + 1 < n.length; i += 2) o.push(`${X(n[i])},${Y(n[i + 1])}`);
      return c + o.join(' ');
    });
  }
  // A shape's outline scaled by r, each part (subpath) shrunk by k about its own centre, so inner layers nest in every
  // petal of a fleur-de-lis. Parts with arcs shrink about the origin, which is their centre.
  function pathXY(d) {
    const pts = [];
    let x = 0, y = 0;
    for (const [, c, a] of d.matchAll(/([MLHVCAZ])([^MLHVCAZ]*)/g)) {
      const n = (a.match(/-?\d*\.?\d+/g) || []).map(Number);
      if (c === 'H') x = n[0]; else if (c === 'V') y = n[0]; else if (c === 'Z') continue;
      else if (c === 'A') { for (let i = 0; i < n.length; i += 7) { x = n[i + 5]; y = n[i + 6]; } }
      else for (let i = 0; i + 1 < n.length; i += 2) { x = n[i]; y = n[i + 1]; pts.push([x, y]); }
      if (c === 'H' || c === 'V' || c === 'A') pts.push([x, y]);
    }
    return pts;
  }
  function layerPath(d, r, k, aspect) {
    return d.split(/(?=M)/).map(sub => {
      const p = pathXY(sub), xs = p.map(q => q[0]), ys = p.map(q => q[1]);
      const arc = sub.includes('A'), cx = arc ? 0 : (Math.min(...xs) + Math.max(...xs)) / 2, cy = arc ? 0 : (Math.min(...ys) + Math.max(...ys)) / 2;
      return scalePath(sub, r * k, r * k * aspect, r * cx * (1 - k), r * cy * (1 - k) * aspect);
    }).join('');
  }
  // Level 1: a gilt rim round a coloured shape; 2 adds an inner shape and a centre; 3 adds studs and a small heart.
  function shapeSVG(kind, r, { level = 2, aspect = 1 } = {}, colors, Q) {
    const S = SHAPES[kind] || SHAPES.circle, gold = colors.gold || '#c4963e';
    const layer = (k, fill) => Q.paint(a => `<path d="${layerPath(S.d, r, k, aspect)}" ${a}/>`, fill, shine);
    const dot = (x, y, rr) => Q.paint(a => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" ${a}/>`, gold, shine);
    let s = layer(1, gold) + layer(0.78, colors.fg);
    if (level >= 2) s += layer(0.5, colors.fg2);
    if (level >= 3) s += layer(0.28, colors.fg);
    if (level >= 2) s += dot(0, 0, 0.2 * r * Math.min(1, aspect) * (level >= 3 ? 0.6 : 1));
    if (level >= 3) s += S.studs.map(([x, y]) => dot(x * r, y * r * aspect, 0.09 * r)).join('');
    return s;
  }
  const bandsInset = (spec, u, width) => SCALE.margin * u + spec.bands.reduce((a, b) => a + b.w * u * width, 0);
  // Pieces sit on the border's midline, at most as wide as the border, so they never reach the text.
  // Size up to 1 is a fraction of the border's half-width R0, as always. From 1 to 2 the radius grows to the size whose
  // inner edge sits one s5 past the text start with its outer edge on the face edge. A piece sits on the midline until
  // its outer edge reaches the face, then grows inward only. Inset of the centre: max(midline, r). In units of u when u = 1.
  function pieceRadius(size, m0, B, u) {
    const R0 = (B - m0) / 2, Rmax = (B + SCALE.inset * u + SCALE.steps[5] * u) / 2;
    return size <= 1 ? size * R0 : R0 + (size - 1) * (Rmax - R0);
  }
  // How far each piece's inner edge passes the start of the text, in units of u (positive: it reaches the text).
  function pieceReach(spec, width = 1) {
    const m0 = SCALE.margin, B = m0 + spec.bands.reduce((a, b) => a + b.w * width, 0), R0 = (B - m0) / 2, T = B + SCALE.inset;
    const fb = spec.frieze ? SCALE.frieze * width : 0;
    const out = spec.pieces.map(p => {
      const r = pieceRadius(p.size, m0, B, 1), name = PIECE_LABELS[p.kind], place = p.at;
      if (p.at === 'bottom' && fb) { const rr = p.size <= 1 ? p.size * Math.min(R0, fb / 2) : Math.min(r, fb / 2); return { name, place, into: B + fb / 2 + rr - (T + fb) }; }
      return { name, place, into: Math.max(m0 + R0, r) + r - T };
    });
    if (SHAPES[spec.corner]) { const r = pieceRadius(spec.cornerSize || 1, m0, B, 1); out.push({ name: SHAPE_NAMES[spec.corner], place: 'corners', into: Math.max(m0 + R0, r) + r - T }); }
    return out;
  }
  // The busyness note for each piece that reaches into the text; the sidebar shows these too.
  const reachNotes = (spec, width = 1) => pieceReach(spec, width).filter(r => r.into > 1e-9).map(r => `The ${r.name.toLowerCase()} on the ${r.place} reaches into the text. Make it smaller.`);
  // Pieces centred on the border's midline (or inward of it once they overhang), each with the side it sits on (0 left,
  // 1 top, 2 right, 3 bottom) and its arc length s along that side's centreline. Position slides along the straight side,
  // stopping short of the corner pieces; both side pieces mirror. turn: 'upright' (rot only), 'text' (base towards the
  // text, turning with the side), 'out' (that plus 180).
  function piecePlaces(spec, shape, W, H, u, width = 1) {
    const m0 = SCALE.margin * u, B = bandsInset(spec, u, width), R0 = (B - m0) / 2, fb = spec.frieze ? SCALE.frieze * u * width : 0, gap = SCALE.gap * u, out = [];
    const cor = { r: 0, o: 0, sy: 0, topOnly: spec.cornerOn === 'top' }; // a library corner: its radius, inset and top centre
    const units = borderUnits(spec, shape, W, H, u, width);
    if (SHAPES[spec.corner]) { cor.r = pieceRadius(spec.cornerSize || 1, m0, B, u); cor.o = Math.max(m0 + R0, cor.r); cor.sy = sides(shape, W, H, cor.o)[1][0][1]; }
    for (const p of spec.pieces) {
      const r0 = pieceRadius(p.size, m0, B, u), pos = p.pos || 0, turn = p.turn || 'upright';
      let inset = 0; // the centre's distance in from the face edge
      const put = (side, seg, k, r) => { // k: arc length along seg (clamped by the caller)
        const wk = walker(seg), [x, y, a] = wk.at(k), base = turn === 'upright' ? 0 : a + (turn === 'out' ? 180 : 0);
        out.push({ x, y, r, o: inset, rot: base + p.rot, kind: p.kind, level: p.level || 2, aspect: p.kind === 'diamond' ? 0.6 : 1, side, s: k, piece: p });
      };
      // cl0 / cl1: room to keep clear at the segment's start / end (corner piece plus a gap); pos slides towards one end,
      // in half-unit steps of that side (towards the middle, so it stays in range), so the piece lines up with the bands
      const slide = (side, seg, r, dir, cl0 = R0 + gap, cl1 = R0 + gap) => {
        const len = walker(seg).len, range = Math.max(0, len / 2 - r - (dir * pos > 0 ? cl1 : cl0)), off = dir * pos * range, h = units[side].unit / 2;
        return len / 2 + Math.sign(off) * Math.floor(Math.abs(off) / h + 1e-9) * h;
      };
      if (p.at === 'bottom' && fb) { const r = p.size <= 1 ? p.size * Math.min(R0, fb / 2) : Math.min(r0, fb / 2), seg = [[W - B, H - B - fb / 2], [B, H - B - fb / 2]]; inset = B + fb / 2; put(3, seg, slide(3, seg, r, -1), r); continue; }
      const o = Math.max(m0 + R0, r0), sd = sides(shape, W, H, o), syo = sd[1][0][1];
      inset = o;
      // a library corner larger than the border needs more room than R0: clear its centre by both radii
      const libTop = cor.r > 0, libBottom = cor.r > 0 && !cor.topOnly;
      const clTop = libTop ? Math.max(R0, cor.sy - syo + cor.r) + gap : R0 + gap, clBottom = libBottom ? Math.max(R0, cor.o - o + cor.r) + gap : R0 + gap;
      const clAcross = libTop ? Math.max(R0, cor.o - o + cor.r) + gap : R0 + gap;
      if (p.at === 'sides') { put(0, sd[0], slide(0, sd[0], r0, 1, clBottom, clTop), r0); put(2, sd[2], slide(2, sd[2], r0, -1, clTop, clBottom), r0); }
      else if (p.at === 'top') { const len = walker(sd[1]).len; put(1, sd[1], shape === 'square' ? slide(1, sd[1], r0, 1, clAcross, clAcross) : len / 2, r0); }
      else { const clB = libBottom ? Math.max(R0, cor.o - o + cor.r) + gap : R0 + gap; put(3, sd[3], slide(3, sd[3], r0, -1, clB, clB), r0); }
    }
    return out;
  }

  // ---------- Band motifs: draw(L along, w across, colors, index, P = { paint, strand }) centred at origin ----------
  const P = (L, w) => (u, v) => `${f(-L / 2 + u * L)},${f(-w / 2 + v * w)}`;
  const shine = { shine: true };
  const MOTIFS = {
    plain: { tile: 1, min: 0, draw: () => '' },
    dots: { tile: 0.9, min: 0.5, draw: (L, w, c, i, Q) => Q.paint(a => `<circle r="${f(w * 0.2)}" ${a}/>`, c.fg, shine) },
    beads: { tile: 1.3, min: 0.5, draw: (L, w, c, i, Q) => Q.paint(a => `<ellipse rx="${f(L * 0.3)}" ry="${f(w * 0.26)}" ${a}/>`, c.fg, shine) + Q.paint(a => `<circle cx="${f(L / 2)}" r="${f(w * 0.09)}" ${a}/>`, c.fg2) },
    florets: { tile: 1.1, min: 0.75, q: 2, draw: (L, w, c, i, Q) => {
      const k = i % 2 ? c.fg2 : c.fg, d = w * 0.17;
      return [[d, 0], [-d, 0], [0, d], [0, -d]].map(([x, y]) => Q.paint(a => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(w * 0.14)}" ${a}/>`, k, shine)).join('') + Q.paint(a => `<circle r="${f(w * 0.07)}" ${a}/>`, '#fff');
    } },
    rosette: { tile: 1.05, min: 0.9, draw: (L, w, c, i, Q) => {
      const R = w * 0.42;
      let s = Q.paint(a => `<circle r="${f(R)}" ${a}/>`, c.fg, shine) + Q.paint(a => `<circle r="${f(R * 0.8)}" ${a}/>`, '#fff');
      for (let k = 0; k < 8; k++) {
        const t = k * Math.PI / 4, x = f(Math.cos(t) * R * 0.45), y = f(Math.sin(t) * R * 0.45);
        s += Q.paint(a => `<ellipse cx="${x}" cy="${y}" rx="${f(R * 0.3)}" ry="${f(R * 0.13)}" transform="rotate(${k * 45} ${x} ${y})" ${a}/>`, c.fg2, shine);
      }
      return s + Q.paint(a => `<circle r="${f(R * 0.18)}" ${a}/>`, c.fg);
    } },
    meander: { tile: 1, min: 0.6, draw: (L, w, c, i, Q) => { const p = P(L, w); return Q.strand(`M${p(0, .84)}L${p(1, .84)}M${p(.8, .84)}L${p(.8, .16)}L${p(.18, .16)}L${p(.18, .62)}L${p(.56, .62)}L${p(.56, .4)}`, c.fg, w * 0.11); } },
    chevron: { tile: 0.9, min: 0.5, draw: (L, w, c, i, Q) => { const p = P(L, w); return Q.strand(`M${p(0, .78)}L${p(.5, .22)}L${p(1, .78)}`, c.fg, w * 0.14) + Q.paint(a => `<circle cy="${f(w * 0.18)}" r="${f(w * 0.08)}" ${a}/>`, c.fg2, shine); } },
    twist: { tile: 1.7, min: 1, draw: (L, w, c, i, Q) => {
      const p = P(L, w), sw = w * 0.16;
      const a = `M${p(0, .5)}C${p(.2, 0)} ${p(.3, 0)} ${p(.5, .5)}S${p(.8, 1)} ${p(1, .5)}`;
      const b = `M${p(0, .5)}C${p(.2, 1)} ${p(.3, 1)} ${p(.5, .5)}S${p(.8, 0)} ${p(1, .5)}`;
      return Q.strand(b, c.fg2, sw) + Q.strand(a, c.fg, sw) + Q.paint(t => `<circle cx="${f(-L / 4)}" r="${f(w * 0.08)}" ${t}/>`, c.fg, shine) + Q.paint(t => `<circle cx="${f(L / 4)}" r="${f(w * 0.08)}" ${t}/>`, c.fg2, shine);
    } },
    vine: { tile: 1.8, min: 1.2, draw: (L, w, c, i, Q) => {
      const p = P(L, w);
      const leaf = (u, v, rot, k) => { const [x, y] = p(u, v).split(','); return Q.paint(a => `<ellipse cx="${x}" cy="${y}" rx="${f(w * 0.19)}" ry="${f(w * 0.08)}" transform="rotate(${rot} ${x} ${y})" ${a}/>`, k, shine); };
      const berry = (u, v) => { const [x, y] = p(u, v).split(',').map(Number); return [[0, 0], [w * .1, w * .06], [-w * .02, w * .12]].map(([dx, dy]) => Q.paint(a => `<circle cx="${f(x + dx)}" cy="${f(y + dy)}" r="${f(w * 0.06)}" ${a}/>`, c.fg2, shine)).join(''); };
      return Q.strand(`M${p(0, .5)}C${p(.2, .15)} ${p(.3, .15)} ${p(.5, .5)}S${p(.8, .85)} ${p(1, .5)}`, c.fg, w * 0.08) +
        leaf(.2, .3, -35, c.fg) + leaf(.34, .24, 30, c.fg) + leaf(.7, .7, -35, c.fg) + leaf(.84, .76, 30, c.fg) + berry(.12, .62) + berry(.6, .3);
    } },
    laurel: { tile: 1, min: 0.6, draw: (L, w, c, i, Q) => {
      const leaf = s => Q.paint(a => `<ellipse cx="${f(-L * .05)}" cy="${f(s * w * .17)}" rx="${f(L * .32)}" ry="${f(w * .13)}" transform="rotate(${s * 22} ${f(-L * .05)} ${f(s * w * .17)})" ${a}/>`, c.fg, shine);
      return Q.strand(`M${f(-L / 2)},0H${f(L / 2)}`, c.fg, w * 0.06) + leaf(-1) + leaf(1) + Q.paint(a => `<circle cx="${f(L * .38)}" r="${f(w * .07)}" ${a}/>`, c.fg2, shine);
    } },
    checker: { tile: 0.5, min: 0.25, q: 2, draw: (L, w, c, i, Q) => Q.paint(a => `<rect x="${f(-L / 2)}" y="${f(i % 2 ? 0 : -w / 2)}" width="${f(L + 0.4)}" height="${f(w / 2)}" ${a}/>`, c.fg) },
    scallop: { tile: 0.9, min: 0.4, draw: (L, w, c, i, Q) => Q.paint(a => `<path d="M${f(-L / 2)},${f(w * .32)}A${f(L / 2)},${f(w * .62)} 0 0 1 ${f(L / 2)},${f(w * .32)}Z" ${a}/>`, c.fg) + Q.paint(a => `<circle cy="${f(w * .12)}" r="${f(w * .08)}" ${a}/>`, c.fg2 === c.fg ? '#fff' : c.fg2, shine) },
  };

  // ---------- Shapes bands: library shapes along the band, one per tile, alternating with an optional second ----------
  // Extra turn inside a tile (local -y outward): base to the text, base outward, upright on the page (undo the side's
  // angle a), or every other occurrence k of the shape turned.
  const shapeTurn = (turn, a, k) => (turn === 'out' ? 180 : turn === 'upright' ? -a : turn === 'alt' && k % 2 ? 180 : 0);
  // Links inside one tile of length L, shape at the centre: a centre line; diagonals, two V's out to 0.38w either side, so
  // neighbouring tiles make a lattice round each shape; or a zigzag, one V per tile on alternate sides. Every link starts
  // and ends on the centreline at the tile's ends, so tiles join, and none reaches past them into a corner's square.
  function linkPath(links, L, w, i) {
    const h = f(L / 2), e = f(0.38 * w), v = y => `M-${h},0L0,${y}L${h},0`;
    return links === 'line' ? `M-${h},0L${h},0` : links === 'diagonal' ? v('-' + e) + v(e) : links === 'zigzag' ? v(i % 2 ? e : '-' + e) : '';
  }
  // Looks like a MOTIFS entry (tile in units of w, draw). Radius R = size x 0.45w; a diamond stands tall across the band.
  // The first shape is drawn in fg with fg2 inside, the second the other way round.
  // fit [P, r]: each run holds n tiles with n % P === r, so whatever alternates (a second shape, every other turned, a
  // zigzag) occurs an odd number of times and both ends of a side match. With both shapes turning every other, the first wins.
  // Each shape's markup goes into <defs> once and every tile reuses it, so a band of small detailed shapes stays light.
  function shapeBand(b) {
    const list = [b.shape, b.shape2].filter(Boolean), K = 0.45, memo = new Map();
    return {
      ...(b.links !== 'none' ? { under: (L, w, c, i, Q) => Q.strand(linkPath(b.links, L, w, i), c.link, 0.05 * w) } : {}),
      draw: (L, w, c, i, Q, a = 0) => {
        const j = i % list.length, s = list[j], R = s.size * K * w, colors = j ? { ...c, fg: c.fg2, fg2: c.fg } : c;
        const key = [j, w, c.fg, c.fg2].join();
        let defs = '';
        if (!memo.has(key)) {
          const m = s.kind === 'diamond' ? shapeSVG('diamond', 0.6 * R, { level: s.level, aspect: 1 / 0.6 }, colors, Q) : shapeSVG(s.kind, R, { level: s.level }, colors, Q);
          const id = `${Q.cx.idp}-u${Art.hash(m)}`; // named by its markup, so two bands drawing the same shape share one
          memo.set(key, id);
          defs = `<defs><g id="${id}">${m}</g></defs>`;
        }
        const g = `${defs}<use href="#${memo.get(key)}"/>`;
        const t = SHAPES[s.kind].turns ? shapeTurn(s.turn, a, list.length > 1 ? Math.floor(i / 2) : i) : 0; // only shapes with a top and bottom turn
        return t ? `<g transform="rotate(${f(t)})">${g}</g>` : g;
      },
    };
  }
  // Ready-made Shapes bands, offered as tiles in the band's pattern picker. They set the shapes and links, never colours.
  const sh = (kind, size, o = {}) => ({ kind, size, level: 1, turn: 'text', ...o });
  const SHAPE_BANDS = [
    ['circles', 'Circles', sh('circle', 0.7)],
    ['diamond-dot', 'Diamond and dot', sh('diamond', 0.9), sh('circle', 0.35)],
    ['fleur-turned', 'Fleurs turned', sh('fleur', 0.9, { turn: 'alt' })],
    ['diamond-lattice', 'Diamond lattice', sh('diamond', 0.7), null, 'diagonal'],
    ['quatrefoil-lattice', 'Quatrefoil lattice', sh('quatrefoil', 0.85, { level: 2 }), sh('circle', 0.3), 'diagonal'],
    ['star-line', 'Stars on a line', sh('star6', 0.75), null, 'line'],
    ['fleur-cross', 'Fleur and cross', sh('fleur', 0.9), sh('cross', 0.45), 'zigzag'],
    ['cross-dot', 'Cross and dot', sh('cross', 0.6), sh('circle', 0.3), 'line'],
  ].map(([id, name, shape, shape2, links = 'none']) => ({ id, name, band: { shape, ...(shape2 ? { shape2 } : {}), links, density: 0.5 } }));
  // Ready-made Strands bands: the design spike's six and a rope, each already within the limits (and still at a
  // band's usual outline), so a preset draws as it reads. They set the strands, never colours.
  const STRAND_BANDS = [
    ['twist', 'Twist', 2, 0.7, 3, 0, 0],
    ['plait', 'Plait', 3, 0.8, 3, 0, 0],
    ['loops', 'Loops', 1, 0.9, 2.5, 0, 1.9],
    ['ogee', 'Ogee twist', 2, 0.8, 2.25, 0.2, 0],
    ['looped-cable', 'Looped cable', 2, 0.9, 2, 0.1, 1.8],
    ['four-strand', 'Four-strand', 4, 0.85, 2.5, 0.15, 0.1],
    ['twisted-rope', 'Twisted rope', 2, 0.6, 2, 0, 0, 'rope'],
  ].map(([id, name, n, wave, cross, lobe, loop, look = 'smooth']) => ({ id, name, strand: { n, wave, cross, lobe, loop, look } }));
  const tileOf = b => (b.el === 'shapes' ? shapeBand(b) : MOTIFS[b.el] || MOTIFS.plain);

  // ---------- Border generator ----------
  // Colour roles by lightness: a motif stands out from its ground (1.5:1), neighbouring grounds don't merge (1.3:1).
  const MOTIF_MIN = 1.5, GROUND_MIN = 1.3;
  function genBorder(seed, richness, pal) {
    const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
    const n = richness < 0.2 ? 1 : richness < 0.45 ? 2 : richness < 0.75 ? 3 : 4;
    const main = richness < 0.3 ? ['dots', 'laurel', 'beads', 'chevron'] : richness <= 0.45 ? ['meander', 'meander', 'twist', 'vine', 'laurel', 'chevron'] : ['rope', 'plait', 'scroll', 'twist', 'meander', 'laurel'];
    const bands = [{ motif: pick(main), w: W[4] }];
    if (n >= 2) bands.unshift({ motif: pick(['florets', 'dots', 'beads', 'checker', 'scallop']), w: W[3] });
    if (n >= 3) bands.push({ motif: pick(['dots', 'beads', 'scallop', 'checker']), w: W[2] });
    if (n >= 4) bands.unshift({ motif: pick(['checker', 'dots', 'plain']), w: W[1] });
    // colours come from their own stream and are chosen by contrast, so the pattern picks above stay put
    const rc = rng(seed ^ 0xc01e), rpick = a => a[Math.floor(rc() * a.length)];
    const hex = {}, lt = {}, GROUNDS5 = [0, 1, 2, 3, 4], INKS = [0, 1, 2, 3, 4, 5, 9];
    for (const sl of INKS) { hex[sl] = col(pal, sl); lt[sl] = Art.oklch(hex[sl])[0]; }
    const ct = (a, b) => Art.contrast(hex[a], hex[b]), med = GROUNDS5.map(sl => lt[sl]).sort((a, b) => a - b)[2];
    const best = (list, score) => list.reduce((a, x) => (score(x) > score(a) ? x : a));
    const mainOn = g => { const ok = INKS.filter(sl => sl !== g && ct(sl, g) >= MOTIF_MIN); return ok.length ? rpick(ok) : best(INKS.filter(sl => sl !== g), sl => ct(sl, g)); };
    const groundAfter = (prev, extra = () => true, from = GROUNDS5) => {
      let ok = from.filter(sl => (prev < 0 || ct(sl, prev) >= GROUND_MIN) && extra(sl) && INKS.some(m => m !== sl && ct(m, sl) >= MOTIF_MIN));
      if (prev >= 0) { const opp = ok.filter(sl => (lt[sl] > med) !== (lt[prev] > med)); if (opp.length) ok = opp; }
      return ok.length ? rpick(ok) : best(from, sl => (prev < 0 ? 0 : ct(sl, prev)));
    };
    // a gilt outer ground is a colour choice too, made first so the next band's ground keeps clear of gold
    const gilt = richness > 0.5 && bands.length > 1 && rc() < 0.6;
    let prev = -1;
    for (const b of bands) {
      const path = PATH_ELEMENTS.includes(b.motif);
      // a band with no ground shows paper (slot 9), so it may only go bare beside a ground that stands apart from paper
      const bare = !(rc() < 0.72 || b.motif === 'plain') && (prev < 0 || ct(prev, 9) >= GROUND_MIN);
      b.bg = gilt && b === bands[0] ? 5 : bare ? -1 : groundAfter(prev, sl => !path || ct(sl, 5) >= MOTIF_MIN);
      b.fg = mainOn(b.bg >= 0 ? b.bg : 9);
      b.fg2 = rpick(GROUNDS5.filter(sl => sl !== b.fg && sl !== b.bg));
      prev = b.bg >= 0 ? b.bg : 9;
    }
    const rs = rng(seed ^ 0x5eed);
    const capitals = richness > 0.35 && r() < 0.8;
    let frieze = richness > 0.5 && r() < 0.7 ? { el: pick(['rosette', 'rosette', 'florets']) } : null;
    if (frieze) { frieze.bg = groundAfter(-1, () => true, [0, 1, 2, 3]); frieze.fg = mainOn(frieze.bg); frieze.fg2 = rpick(GROUNDS5.filter(sl => sl !== frieze.fg && sl !== frieze.bg)); }
    // painted extras come from their own stream, so the picks above stay put
    const rl = rng(seed ^ 0x100b), rp = rng(seed ^ 0xfa1e), pk = a => a[Math.floor(rp() * a.length)], q = (lo, hi, d) => +(lo + rp() * (hi - lo)).toFixed(d);
    const out = bands.map(b => {
      const o = band({ el: b.motif, w: b.w, bg: b.bg, fg: b.fg, fg2: b.fg2, seed: Math.floor(rs() * 2 ** 31) });
      if (o.bg >= 0 && rp() < 0.5 * richness) o.ground = pk(['diamond', 'dots']);
      if (PATH_ELEMENTS.includes(o.el)) {
        Object.assign(o, { w: W[5], curve: pk(o.el === 'rope' ? ['straight', 'wave', 'swag'] : ['straight', 'wave']), pathSpace: snapPath(q(2.6, 4, 2) * W[5] / SCALE.unit), amp: q(0.15, 0.25, 3), density: q(0.3, 0.7, 2) });
        o.size = o.el === 'rope' ? q(0.45, 0.6, 2) : o.el === 'plait' ? 0.9 : 1;
        if (o.el === 'rope') o.fg = 5;
        o.loop = rl() < 0.5 ? 1 : 2;
      }
      if (hasSpace(o)) o.space = naturalSpace(o);
      return o;
    });
    staggerBands(out);
    const fs = 0.4 + 0.6 * richness;
    return {
      v: 2, palette: 'chromolith', fx: { keyline: fs, shade: 0.8 * fs, shadow: 0.7 * fs, wobble: 0.35 * fs, grain: 0.35 * fs },
      bands: out, corner: capitals ? 'capitals' : 'block', pieces: [], frieze,
    };
  }

  // ---------- Built-in borders: listed first in the chooser, never overwritten ----------
  const PAINTED = { keyline: 1, shade: 0.8, shadow: 0.7, wobble: 0.35, grain: 0.35 };
  const giltDots = band({ el: 'dots', w: W[2], bg: 5, fg: 2, fg2: 3, seed: 1 }), beads = band({ el: 'beads', w: W[2], bg: 2, fg: 4, fg2: 3, seed: 3 });
  const BUILTIN = [
    { id: 'gilt-plait', name: 'Gilt plait', spec: { fx: PAINTED, corner: 'block', bands: [giltDots, band({ el: 'plait', w: W[5], bg: 3, fg: 2, fg2: 4, ground: 'dots', size: 1, seed: 2 }), beads] } },
    { id: 'rope-swag', name: 'Rope swag', spec: { fx: PAINTED, corner: 'boss', bands: [giltDots, band({ el: 'rope', w: W[5], bg: 0, fg: 5, fg2: 2, ground: 'diamond', curve: 'swag', period: 2.6, amp: 0.2, size: 0.42, seed: 5 }), beads] } },
    { id: 'scrolling-vine', name: 'Scrolling vine', spec: { fx: PAINTED, corner: 'rosette', bands: [giltDots, band({ el: 'scroll', w: W[5], bg: 0, fg: 1, fg2: 2, ground: 'diamond', density: 0.5, seed: 9 }), beads] } },
    { id: 'simple-rule', name: 'Simple rule', spec: { fx: { keyline: 0.6, shade: 0.5, shadow: 0.3, wobble: 0.2, grain: 0.2 }, corner: 'block', bands: [band({ el: 'dots', w: W[2], bg: 3, fg: 4, fg2: 2, seed: 4 })] } },
  ].map(e => ({ ...e, spec: cleanSpec(e.spec) }));

  // ---------- Busyness: quiet notes that name what to change ----------
  const DETAILED = ['rope', 'plait', 'scroll', 'vine', 'meander', 'twist', 'laurel', 'rosette', 'florets', 'strands'];
  // a shapes band is detailed once it has links or an inner layer
  const detailedShapes = b => b.el === 'shapes' && (b.links !== 'none' || [b.shape, b.shape2].some(x => x && x.level >= 2));
  function busyness(spec, width = 1) {
    const out = [], fx = spec.fx;
    if (spec.bands.reduce((a, b) => a + b.w, 0) * width > 0.16) out.push('The border takes a lot of the card, so the text will be small. Narrow a band or remove one.');
    let run = 0, most = 0;
    for (const b of spec.bands) { run = DETAILED.includes(b.el) || detailedShapes(b) ? run + 1 : 0; most = Math.max(most, run); }
    if (most >= 3) out.push('Several detailed bands sit together. Make one of them plain or dots.');
    if (fx.shade + fx.shadow + fx.wobble + fx.grain > 3.2) out.push('The effects are strong enough to look like a filter. Ease one of them off.');
    return [...out, ...reachNotes(spec, width)];
  }
  // The slot (0-5) whose hue is furthest round the colour wheel from this one, among those that stand out from it
  // in lightness; ties go to the more saturated.
  function complement(pal, slot) {
    const c0 = col(pal, slot) === 'none' ? '#ffffff' : col(pal, slot), [h0] = toHsl(c0);
    const stands = i => Art.contrast(col(pal, i), c0) >= MOTIF_MIN, any = [0, 1, 2, 3, 4, 5].some(stands);
    let best = slot, bd = any ? -1 : 0, bs = -1;
    for (let i = 0; i <= 5; i++) {
      if (any && !stands(i)) continue;
      const [h, s] = toHsl(col(pal, i)), d = Math.min(Math.abs(h - h0), 360 - Math.abs(h - h0));
      if (d > bd + 1e-9 || (Math.abs(d - bd) <= 1e-9 && d > 0 && s > bs)) { best = i; bd = d; bs = s; }
    }
    return best;
  }
  // Saved borders from storage or a file: at most 100, each { id, name, spec } and cleaned.
  function cleanLibrary(raw) {
    return (Array.isArray(raw) ? raw : []).filter(e => obj(e) && typeof e.id === 'string' && /^[\w-]{1,40}$/.test(e.id)).slice(0, 100)
      .map(e => ({ id: e.id, name: (typeof e.name === 'string' && e.name.trim().slice(0, 60)) || 'Untitled border', spec: cleanSpec(e.spec) }));
  }

  // The band centreline at inset c as four polylines: left (upward), top or arch, right (downward), bottom (leftward).
  function sides(shape, W, H, c) {
    const top = outlinePts(shape, W, H, c).slice(1, -1), sy = top[0][1];
    return [[[c, H - c], [c, sy]], top, [[W - c, sy], [W - c, H - c]], [[W - c, H - c], [c, H - c]]];
  }
  // A side displaced along its outward normal by a curve following a phase over the side (whole at both ends), or a
  // whole number of waves of about period px, sampled every <= 2 px. Swag: cusps (studs) on the outer side, loops
  // hanging in towards the text.
  function pathAlong(seg, curve, period, amp) {
    const wk = walker(seg), len = wk.len, ph = typeof period === 'number' ? wholePhase(len, period) : period, N = Math.max(2, Math.ceil(len / 2));
    const off = curve === 'wave' ? s => amp * Math.sin(2 * Math.PI * ph.at(s))
      : curve === 'swag' ? s => amp - 2 * amp * Math.abs(Math.sin(Math.PI * ph.at(s))) : () => 0;
    const out = [];
    for (let k = 0; k <= N; k++) {
      const s = len * k / N, [x, y, a] = wk.at(s), r = a * Math.PI / 180, o = off(s);
      out.push([x + Math.sin(r) * o, y - Math.cos(r) * o]); // normal = tangent rotated -90deg: points outward
    }
    return out;
  }

  // Band b's tiles along seg with unit U px, centred on s = mid, from a to z, as drawn: [{ s, L, i }]. i counts from the
  // element On puts on the middle, mod 4, so whatever alternates over 2 or 4 tiles mirrors about the middle.
  // space: the band's drawn spacing, chosen once from the nominal unit so every side draws alike. On puts element 0 on the
  // middle (element 1 when only the second shape turns every other: a B is the only middle that mirrors); Between
  // moves by half a repeat, which for 2 or 4 tiles brings the next kind of element onto the middle.
  function bandTiles(b, w, U, mid, a, z, space) {
    const q = tilesPer(b), off = b.shift === 'between' ? q / 2 : 0, base = b.el === 'shapes' && alt(b.shape2) && !alt(b.shape) ? 1 : 0;
    return tileGrid(a, z, mid, space * U / q, off).map(x => ({ s: x.s, L: x.L, i: (((x.k + base) % 4) + 4) % 4 }));
  }
  // Tiles along seg. Links (under) go down first in their own pass, so no shape is ever crossed by its neighbour's links.
  function drawTiles(seg, tiles, M, w, colors, Q) {
    const wk = walker(seg), each = fn => tiles.map(x => { const [px, py, a] = wk.at(x.s); return `<g transform="translate(${f(px)} ${f(py)}) rotate(${f(a)})">${fn(x, a)}</g>`; }).join('');
    return (M.under ? each(x => M.under(x.L, w, colors, x.i, Q)) : '') + each((x, a) => M.draw(x.L, w, colors, x.i, Q, a));
  }
  // The common unit for a border: per side at the border's midline (see sideUnits)
  function borderUnits(spec, shape, W, H, u, width = 1) {
    const m0 = SCALE.margin * u, B = m0 + spec.bands.reduce((a, b) => a + b.w * u * width, 0);
    return sideUnits(shape, W, H, (m0 + B) / 2, SCALE.unit * u * width);
  }
  // blocks: true for all four corners, or [bottom-left, top-left, top-right, bottom-right].
  // cuts: per side, [s0, s1] gaps round pieces; tiles they touch are left out and the rest stay on the grid.
  // units: from borderUnits. On an arched top every band holds the same number of units, so they line up by angle.
  function motifRing(shape, W, H, c, w, b, colors, blocks, Q, cuts = [[], [], [], []], units = sideUnits(shape, W, H, c, SCALE.unit * w / b.w)) {
    const segs = sides(shape, W, H, c), sy = segs[1][0][1], M = tileOf(b), space = drawnSpace(b, units[0].p, w);
    let o = PATH_ELEMENTS.includes(b.el) ? '' : segs.map((seg, k) => { // a path band draws its own pattern: corner blocks only
      const { len, U, mid } = sideGrid(seg, k, shape, units);
      const tiles = bandTiles(b, w, U, mid, w / 2, len - w / 2, space).filter(x => !cuts[k].some(([c0, c1]) => x.s + x.L / 2 > c0 && x.s - x.L / 2 < c1));
      return drawTiles(seg, tiles, M, w, colors, Q);
    }).join('');
    const which = Array.isArray(blocks) ? blocks : [blocks, blocks, blocks, blocks];
    for (const [k, [x, y]] of [[c, H - c], [c, sy], [W - c, sy], [W - c, H - c]].entries()) {
      if (!which[k]) continue;
      o += Q.paint(a => `<rect x="${f(x - w / 2)}" y="${f(y - w / 2)}" width="${f(w)}" height="${f(w)}" ${a}/>`, colors.fg) + Q.paint(a => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(w * 0.2)}" ${a}/>`, '#fff');
    }
    return o;
  }

  const colorsOf = (pal, b) => ({ bg: col(pal, b.bg), fg: col(pal, b.fg), fg2: col(pal, b.fg2), link: col(pal, b.link ?? 5), ink: pal.ink, gold: pal.gold, paper: '#ffffff' });
  // A band's ground: flat colour, a pattern over it, and gilt when the ground is gold (slot 5). top/bot: its edge lines.
  function groundSVG(b, pal, area, top, bot, idp, u, use) {
    if (b.bg < 0) return '';
    let s = `<path d="${area}" fill="${col(pal, b.bg)}" fill-rule="evenodd"/>`;
    if (b.ground && b.ground !== 'flat') { const k = b.ground === 'diamond' ? 'dia' : 'dot'; use[k] = true; s += `<path d="${area}" fill="url(#${idp}-${k})" fill-rule="evenodd"/>`; }
    if (b.bg === 5) {
      use.hat = true;
      s += `<path d="${area}" fill="url(#${idp}-hat)" fill-rule="evenodd"/><path d="${top}" fill="none" stroke="#f6e3a6" stroke-width="${f(0.0025 * u)}"/><path d="${bot}" fill="none" stroke="#6e4c12" stroke-width="${f(0.0025 * u)}"/>`;
    }
    return s;
  }

  // Returns { svg, inset (outer edge to inner rule), bottom (extra frieze height) } in px.
  // Ids carry a prefix hashed from every argument, so two different instances on one page never share one.
  function borderSVG(spec, pal, shape, W, H, u, width = 1) {
    const fx = spec.fx, idp = 'b' + Art.hash(JSON.stringify([spec, pal, shape, W, H, u, width])), Q = painter({ fx, u, ink: pal.ink, idp }), use = {};
    const m0 = SCALE.margin * u, k = fx.keyline, rw = Math.max(0.5, 0.0024 * u) * (1 + 0.6 * k), rc = k > 0 ? pal.ink : pal.rule, e = 0.0012 * u;
    const ring = d => pathD(outlinePts(shape, W, H, d)), S = fx.shadow > 0 ? ` filter="url(#${idp}-ds)"` : '';
    // a library shape on the top two corners leaves blocks on the bottom two
    const caps = spec.corner === 'capitals' && shape !== 'square', topOnly = SHAPES[spec.corner] && spec.cornerOn === 'top';
    const blocks = topOnly ? [true, false, false, true] : spec.corner === 'block' || (spec.corner === 'capitals' && !caps);
    let d = m0, s = '', late = '';
    const rules = [];
    // pieces set to "stop and curl" cut every band they cover, along each band's own centreline
    const units = borderUnits(spec, shape, W, H, u, width), places = piecePlaces(spec, shape, W, H, u, width), cutters = places.filter(p => p.piece.cut === 'stop'), g = SCALE.steps[1] * u;
    const cutsFor = (d, w, path) => {
      const out = [[], [], [], []];
      if (!cutters.length) return out;
      const sd = sides(shape, W, H, d + w / 2);
      for (const p of cutters) if (p.o - p.r < d + w && p.o + p.r > d) { const s = nearestS(sd[p.side], [p.x, p.y]), h = p.r + (path ? 0.6 * w : g); out[p.side].push([s - h, s + h]); }
      return out;
    };
    for (const b of spec.bands) {
      const w = b.w * u * width;
      s += groundSVG(b, pal, ring(d) + ring(d + w), ring(d + e), ring(d + w - e), idp, u, use);
      const c = colorsOf(pal, b);
      if (b.el === 'rope' || (b.el === 'strands' && (b.strand || STRAND).look === 'rope')) use.rope = true;
      const path = PATH_ELEMENTS.includes(b.el), cuts = cutsFor(d, w, path);
      // a looping band (and its corner blocks) goes above the rules, so its loops lie over the bands outside it
      if (path && b.loop > 0) late += `<g${S}>${ringBand(b, shape, W, H, d + w / 2, w, c, Q, cuts, units, spec.bands.indexOf(b))}${motifRing(shape, W, H, d + w / 2, w, b, c, blocks, Q, cuts, units)}</g>`;
      else s += `<g${S}>${path ? pathBand(b, shape, W, H, d + w / 2, w, c, Q, cuts, units) : ''}${motifRing(shape, W, H, d + w / 2, w, b, c, blocks, Q, cuts, units)}</g>`;
      rules.push(d);
      d += w;
    }
    rules.push(d);
    s += rules.map(r => `<path d="${ring(r)}" fill="none" stroke="${rc}" stroke-width="${f(rw)}"/>`).join('');
    s += late;
    const B = d, bw = B - m0, C = pal.colors;
    if (caps) {
      const sy = topY(shape, W, (m0 + B) / 2, (m0 + B) / 2), h = bw * 1.3, y0 = sy - h * 0.5;
      const rect = (x, y, w, h, fill) => Q.paint(a => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" ${a}/>`, fill);
      const dot = (x, y, rr, fill) => Q.paint(a => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" ${a}/>`, fill, shine);
      const cap = x => `<g transform="translate(${f(x)} ${f(y0)})">` + rect(0, 0, bw, h * .22, C[3]) + rect(bw * .08, h * .22, bw * .84, h * .58, C[0]) + dot(bw * .22, h * .38, bw * .12, C[2]) + dot(bw * .78, h * .38, bw * .12, C[2]) +
        Q.paint(a => `<ellipse cx="${f(bw / 2)}" cy="${f(h * .56)}" rx="${f(bw * .13)}" ry="${f(h * .2)}" ${a}/>`, C[1], shine) + rect(0, h * .8, bw, h * .2, C[3]) + '</g>';
      const base = x => `<g transform="translate(${f(x)} ${f(H - B)})">` + rect(0, 0, bw, bw, C[3]) + rect(bw * .14, bw * .14, bw * .72, bw * .72, C[0]) + dot(bw / 2, bw / 2, bw * .2, C[2]) + '</g>';
      s += `<g${S}>${cap(m0) + cap(W - B) + base(m0) + base(W - B)}</g>`;
    }
    let fb = 0, farea = '';
    if (spec.frieze) {
      const z = spec.frieze;
      fb = SCALE.frieze * u * width;
      const x0 = B, x1 = W - B, y0 = H - B - fb, M = MOTIFS[z.el] || MOTIFS.rosette, w = fb * 0.86, c = colorsOf(pal, z);
      farea = `M${f(x0)},${f(y0)}H${f(x1)}V${f(y0 + fb)}H${f(x0)}Z`;
      s += groundSVG(z, pal, farea, `M${f(x0)},${f(y0 + e)}H${f(x1)}`, `M${f(x0)},${f(y0 + fb - e)}H${f(x1)}`, idp, u, use);
      const line = [[x0, y0 + fb / 2], [x1, y0 + fb / 2]], fz = { el: z.el, w: SCALE.frieze * 0.86, density: 0.5, shift: 'on' }; // on the bottom side's unit
      const zp = { ...BAND, ...fz, size: 0.7 }, path = () => pathOne(zp, line, w, c, Q, [], { ...sideGrid(line, 3, shape, units), ...pathChoices(zp, units[3].p, w, u, fx) });
      s += `<g${S}>${PATH_ELEMENTS.includes(z.el) ? path() : drawTiles(line, bandTiles(fz, w, units[3].unit, nearestS(line, units[3].at), 0, x1 - x0, drawnSpace(fz, units[3].p, w)), M, w, c, Q)}</g>`;
      if (z.el === 'rope') use.rope = true;
      s += `<path d="M${f(x0)},${f(y0)}H${f(x1)}" stroke="${rc}" stroke-width="${f(rw)}"/>`;
    }
    const R0 = bw / 2, cc = (m0 + B) / 2, sy = sides(shape, W, H, cc)[1][0][1], ca = colorsOf(pal, spec.bands.reduce((a, x) => (x.w > a.w ? x : a)));
    // Corner and placed pieces go on their own layer, drawn above the text, so an overhanging piece covers it.
    let pcs = '';
    if (spec.corner === 'boss' || spec.corner === 'rosette') for (const [x, y] of [[cc, H - cc], [cc, sy], [W - cc, sy], [W - cc, H - cc]]) pcs += `<g data-pc="1" transform="translate(${f(x)} ${f(y)})">${pieceSVG(spec.corner, R0, ca, fx, idp, u)}</g>`;
    if (SHAPES[spec.corner]) { // grows like a placed piece: on the midline until it meets the face edge, then inward along the diagonal
      const r = pieceRadius(spec.cornerSize || 1, m0, B, u), o = Math.max(cc, r), so = sides(shape, W, H, o)[1][0][1], turns = SHAPES[spec.corner].turns;
      const at = [[o, H - o, -135], [o, so, -45], [W - o, so, 45], [W - o, H - o, 135]].filter((_, k) => !topOnly || k === 1 || k === 2);
      for (const [x, y, a] of at) pcs += `<g data-pc="1" transform="translate(${f(x)} ${f(y)})${turns ? ` rotate(${a})` : ''}">${pieceSVG(spec.corner, r, ca, fx, idp, u, { level: spec.cornerLevel || 2, aspect: 1 })}</g>`;
    }
    for (const p of places) {
      const own = { ...ca, ...(p.piece.fg !== undefined ? { fg: col(pal, p.piece.fg) } : {}), ...(p.piece.fg2 !== undefined ? { fg2: col(pal, p.piece.fg2) } : {}) };
      pcs += `<g data-pc="1" transform="translate(${f(p.x)} ${f(p.y)}) rotate(${f(p.rot)})">${pieceSVG(p.kind, p.r, own, fx, idp, u, { level: p.level, aspect: p.aspect })}</g>`;
    }
    let top = '';
    if (pcs) {
      top = `<g${S}>${pcs}</g>`;
      if (fx.wobble > 0) top = `<g filter="url(#${idp}-wb)">${top}</g>`;
      if (fx.shadow > 0) top = `<g filter="url(#${idp}-ds2)">${top}</g>`;
      const td = fxDefs(fx, u, idp, {});
      top = (td ? `<defs>${td}</defs>` : '') + top;
    }
    if (fx.grain > 0) { // uneven wash and fine grain over the bands only
      const area = ring(m0) + ring(B) + farea;
      s += `<path d="${area}" fill-rule="evenodd" filter="url(#${idp}-wash)" opacity="${f(0.5 * fx.grain)}"/><path d="${area}" fill-rule="evenodd" filter="url(#${idp}-gr)" opacity="${f(0.35 * fx.grain)}"/>`;
    }
    if (fx.wobble > 0) s = `<g filter="url(#${idp}-wb)">${s}</g>`;
    if (fx.shadow > 0) s = `<g filter="url(#${idp}-ds2)">${s}</g>`;
    const defs = fxDefs(fx, u, idp, use);
    return { svg: (defs ? `<defs>${defs}</defs>` : '') + s, top, inset: B, bottom: fb };
  }

  // What separates the columns of a single-frame center card: { w, draw(x, y, h) }.
  // 'band' reuses the border's innermost (narrowest) band, so it always matches the frame.
  function dividerSVG(spec, pal, kind, u, width = 1) {
    const k = spec.fx.keyline, rw = Math.max(0.5, 0.0024 * u) * (1 + 0.6 * k), rc = k > 0 ? pal.ink : pal.rule;
    const line = (x, y, h) => `<path d="M${f(x)},${f(y)}v${f(h)}" stroke="${rc}" stroke-width="${f(rw)}"/>`;
    if (kind === 'gap') return { w: SCALE.gap * u, draw: () => '' };
    if (kind === 'rule') { const w = SCALE.rule * u; return { w, draw: (x, y, h) => line(x + w * 0.35, y, h) + line(x + w * 0.65, y, h) }; }
    const b = spec.bands[spec.bands.length - 1], w = Math.min(Math.max(b.w, SCALE.divider[0]), SCALE.divider[1]) * u * width;
    const fx = { ...spec.fx, wobble: 0, grain: 0 }, idp = 'd' + Art.hash(JSON.stringify([spec, pal, u, width])), Q = painter({ fx, u, ink: pal.ink, idp });
    const c = colorsOf(pal, b), use = {};
    return {
      w, draw: (x, y, h) => {
        const area = `M${f(x)},${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`, e = 0.0012 * u;
        const g = groundSVG(b, pal, area, `M${f(x + e)},${f(y)}v${f(h)}`, `M${f(x + w - e)},${f(y)}v${f(h)}`, idp, u, use);
        const M = tileOf(b), seg = [[x + w / 2, y], [x + w / 2, y + h]]; // a fresh M per divider: each carries its own shape defs
        const p = SCALE.unit * u * width, o = drawTiles(seg, bandTiles(b, w, p, h / 2, w / 2, h - w / 2, drawnSpace(b, p, w)), M, w, c, Q);
        const defs = fxDefs(fx, u, idp, use);
        return (defs ? `<defs>${defs}</defs>` : '') + g + `<g${fx.shadow > 0 ? ` filter="url(#${idp}-ds)"` : ''}>${o}</g>` + line(x, y, h) + line(x + w, y, h);
      },
    };
  }

  const API = { LOOPS, cornerLoop, curveRadius, chainPhase, ringPath, ringSlice, riderReach, hasSpace, PATH_SPACES, snapPath, naturalPath, drawnPath, spaceForCross, onGrid, SHIFTS, SPACES, snapSpace, tilesPer, naturalTile, minTile, naturalSpace, drawnSpace, sideUnits, tileGrid, pathPhase, wholePhase, sideGrid, STRAND, STRAND_LOOKS, SHAPE_BANDS, STRAND_BANDS, linkPath, shapeTurn, shapeBand, motifRing, borderUnits, LINKS, BAND_TURNS, SHAPES, SHAPE_NAMES, PIECE_LABELS, shapeSVG, painter, pieceReach, reachNotes, subPath, voluteGeom, BUILTIN, busyness, complement, cleanLibrary, sides, pathAlong, pieceSVG, piecePlaces, ropePieces, ropeSVG, cusps, pathChoices, plaitCrossings, plaitSVG, strandWidth, strandCurves, strandCrossings, strandFault0, strandCheck, clampStrand, strandReach, strandLadder, strandFit, strandLayout, strandsSVG, scrollCurls, scrollSVG, MOTIFS, ELEMENTS, PATH_ELEMENTS, col, defaultSpec, cleanSpec, genBorder, borderSVG, dividerSVG, SCALE };
  if (typeof module === 'object' && module.exports) module.exports = API;
  else root.Border = API;
})(this);
