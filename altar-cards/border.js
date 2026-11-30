// Borders: band motifs, the generator, and drawing a border spec. All SVG strings.
(function (root) {
  'use strict';
  const Art = root.Art || require('./art.js');
  const { f, rng, topY, outlinePts, pathD, along, walker } = Art;
  // Colour slots: 0-4 palette colours, 5 gold, 9 paper, -1 none.
  const col = (pal, i) => (i < 0 ? 'none' : i === 9 ? '#fff' : i === 5 ? pal.gold : pal.colors[i]);

  // ---------- The spec: a border is plain JSON, and everything loaded passes through cleanSpec ----------
  const ELEMENTS = ['plain', 'dots', 'beads', 'florets', 'rosette', 'meander', 'chevron', 'twist', 'vine', 'laurel', 'checker', 'scallop', 'rope', 'plait', 'scroll'];
  const PATH_ELEMENTS = ['rope', 'plait', 'scroll'];
  const GROUNDS = ['flat', 'diamond', 'dots'], CURVES = ['straight', 'wave', 'swag'];
  const CORNERS = ['block', 'boss', 'rosette', 'capitals', 'none'], KINDS = ['boss', 'rosette', 'medallion', 'cartouche'], PLACES = ['sides', 'top', 'bottom'];
  const FX = ['keyline', 'shade', 'shadow', 'wobble', 'grain'];
  const BAND = { el: 'plain', w: 0.03, bg: 0, fg: 1, fg2: 2, ground: 'flat', curve: 'straight', period: 3, amp: 0, size: 0.6, density: 0.5, seed: 0 };
  const band = o => ({ ...BAND, ...o });
  const defaultSpec = () => ({
    v: 1, palette: 'chromolith',
    fx: { keyline: 1, shade: 0.8, shadow: 0.7, wobble: 0.35, grain: 0.35 },
    bands: [band({ el: 'dots', w: 0.022, bg: 3, fg: 4, fg2: 2, seed: 1 }), band({ el: 'meander', w: 0.05, bg: 0, fg: 4, fg2: 2, seed: 2 }), band({ el: 'beads', w: 0.022, bg: 2, fg: 4, fg2: 3, seed: 3 })],
    corner: 'block', pieces: [], frieze: null,
  });
  const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const one = (v, list, d) => (list.includes(v) ? v : d);
  const slot = (v, d, none) => (Number.isInteger(v) && ((v >= 0 && v <= 5) || v === 9 || (none && v === -1)) ? v : d);
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  function cleanBand(raw) {
    const b = obj(raw);
    if (!b || !ELEMENTS.includes(b.el)) return band();
    return {
      el: b.el, w: num(b.w, 0.012, 0.09, BAND.w), bg: slot(b.bg, BAND.bg, true), fg: slot(b.fg, BAND.fg), fg2: slot(b.fg2, BAND.fg2),
      ground: one(b.ground, GROUNDS, 'flat'), curve: one(b.curve, CURVES, 'straight'), period: num(b.period, 1.5, 8, BAND.period),
      amp: num(b.amp, 0, 0.35, BAND.amp), size: num(b.size, 0.3, 1, BAND.size), density: num(b.density, 0, 1, BAND.density),
      seed: Math.floor(num(b.seed, 0, 2 ** 31, 0)),
    };
  }
  function cleanSpec(raw) {
    const d = defaultSpec(), s = obj(raw);
    if (!s) return d;
    const fx = obj(s.fx) || {}, pieces = Array.isArray(s.pieces) ? s.pieces : [], z = obj(s.frieze);
    return {
      v: 1, palette: one(s.palette, Object.keys(Art.PALETTES), d.palette),
      fx: Object.fromEntries(FX.map(k => [k, num(fx[k], 0, 1, d.fx[k])])),
      bands: Array.isArray(s.bands) && s.bands.length ? s.bands.slice(0, 6).map(cleanBand) : d.bands,
      corner: one(s.corner, CORNERS, 'block'),
      pieces: pieces.slice(0, 6).filter(obj).map(p => ({ kind: one(p.kind, KINDS, 'boss'), at: one(p.at, PLACES, 'sides'), size: num(p.size, 0.3, 1, 0.6), rot: num(p.rot, -180, 180, 0) })),
      frieze: z ? { el: one(z.el, ELEMENTS, 'rosette'), bg: slot(z.bg, 3, true), fg: slot(z.fg, 1), fg2: slot(z.fg2, 2) } : null,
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
    if (use.hat) s += `<pattern id="${idp}-hat" width="${h}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0V${h}" stroke="#7a5717" stroke-opacity=".55" stroke-width="${n(0.0015)}"/></pattern>`;
    return s;
  }

  // ---------- Band motifs: draw(L along, w across, colors, index, P = { paint, strand }) centred at origin ----------
  const P = (L, w) => (u, v) => `${f(-L / 2 + u * L)},${f(-w / 2 + v * w)}`;
  const shine = { shine: true };
  const MOTIFS = {
    plain: { tile: 1, draw: () => '' },
    dots: { tile: 0.9, draw: (L, w, c, i, Q) => Q.paint(a => `<circle r="${f(w * 0.2)}" ${a}/>`, c.fg, shine) },
    beads: { tile: 1.3, draw: (L, w, c, i, Q) => Q.paint(a => `<ellipse rx="${f(L * 0.3)}" ry="${f(w * 0.26)}" ${a}/>`, c.fg, shine) + Q.paint(a => `<circle cx="${f(L / 2)}" r="${f(w * 0.09)}" ${a}/>`, c.fg2) },
    florets: { tile: 1.1, draw: (L, w, c, i, Q) => {
      const k = i % 2 ? c.fg2 : c.fg, d = w * 0.17;
      return [[d, 0], [-d, 0], [0, d], [0, -d]].map(([x, y]) => Q.paint(a => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(w * 0.14)}" ${a}/>`, k, shine)).join('') + Q.paint(a => `<circle r="${f(w * 0.07)}" ${a}/>`, '#fff');
    } },
    rosette: { tile: 1.05, draw: (L, w, c, i, Q) => {
      const R = w * 0.42;
      let s = Q.paint(a => `<circle r="${f(R)}" ${a}/>`, c.fg, shine) + Q.paint(a => `<circle r="${f(R * 0.8)}" ${a}/>`, '#fff');
      for (let k = 0; k < 8; k++) {
        const t = k * Math.PI / 4, x = f(Math.cos(t) * R * 0.45), y = f(Math.sin(t) * R * 0.45);
        s += Q.paint(a => `<ellipse cx="${x}" cy="${y}" rx="${f(R * 0.3)}" ry="${f(R * 0.13)}" transform="rotate(${k * 45} ${x} ${y})" ${a}/>`, c.fg2, shine);
      }
      return s + Q.paint(a => `<circle r="${f(R * 0.18)}" ${a}/>`, c.fg);
    } },
    meander: { tile: 1, draw: (L, w, c, i, Q) => { const p = P(L, w); return Q.strand(`M${p(0, .84)}L${p(1, .84)}M${p(.8, .84)}L${p(.8, .16)}L${p(.18, .16)}L${p(.18, .62)}L${p(.56, .62)}L${p(.56, .4)}`, c.fg, w * 0.11); } },
    chevron: { tile: 0.9, draw: (L, w, c, i, Q) => { const p = P(L, w); return Q.strand(`M${p(0, .78)}L${p(.5, .22)}L${p(1, .78)}`, c.fg, w * 0.14) + Q.paint(a => `<circle cy="${f(w * 0.18)}" r="${f(w * 0.08)}" ${a}/>`, c.fg2, shine); } },
    twist: { tile: 1.7, draw: (L, w, c, i, Q) => {
      const p = P(L, w), sw = w * 0.16;
      const a = `M${p(0, .5)}C${p(.2, 0)} ${p(.3, 0)} ${p(.5, .5)}S${p(.8, 1)} ${p(1, .5)}`;
      const b = `M${p(0, .5)}C${p(.2, 1)} ${p(.3, 1)} ${p(.5, .5)}S${p(.8, 0)} ${p(1, .5)}`;
      return Q.strand(b, c.fg2, sw) + Q.strand(a, c.fg, sw) + Q.paint(t => `<circle cx="${f(-L / 4)}" r="${f(w * 0.08)}" ${t}/>`, c.fg, shine) + Q.paint(t => `<circle cx="${f(L / 4)}" r="${f(w * 0.08)}" ${t}/>`, c.fg2, shine);
    } },
    vine: { tile: 1.8, draw: (L, w, c, i, Q) => {
      const p = P(L, w);
      const leaf = (u, v, rot, k) => { const [x, y] = p(u, v).split(','); return Q.paint(a => `<ellipse cx="${x}" cy="${y}" rx="${f(w * 0.19)}" ry="${f(w * 0.08)}" transform="rotate(${rot} ${x} ${y})" ${a}/>`, k, shine); };
      const berry = (u, v) => { const [x, y] = p(u, v).split(',').map(Number); return [[0, 0], [w * .1, w * .06], [-w * .02, w * .12]].map(([dx, dy]) => Q.paint(a => `<circle cx="${f(x + dx)}" cy="${f(y + dy)}" r="${f(w * 0.06)}" ${a}/>`, c.fg2, shine)).join(''); };
      return Q.strand(`M${p(0, .5)}C${p(.2, .15)} ${p(.3, .15)} ${p(.5, .5)}S${p(.8, .85)} ${p(1, .5)}`, c.fg, w * 0.08) +
        leaf(.2, .3, -35, c.fg) + leaf(.34, .24, 30, c.fg) + leaf(.7, .7, -35, c.fg) + leaf(.84, .76, 30, c.fg) + berry(.12, .62) + berry(.6, .3);
    } },
    laurel: { tile: 1, draw: (L, w, c, i, Q) => {
      const leaf = s => Q.paint(a => `<ellipse cx="${f(-L * .05)}" cy="${f(s * w * .17)}" rx="${f(L * .32)}" ry="${f(w * .13)}" transform="rotate(${s * 22} ${f(-L * .05)} ${f(s * w * .17)})" ${a}/>`, c.fg, shine);
      return Q.strand(`M${f(-L / 2)},0H${f(L / 2)}`, c.fg, w * 0.06) + leaf(-1) + leaf(1) + Q.paint(a => `<circle cx="${f(L * .38)}" r="${f(w * .07)}" ${a}/>`, c.fg2, shine);
    } },
    checker: { tile: 0.5, draw: (L, w, c, i, Q) => Q.paint(a => `<rect x="${f(-L / 2)}" y="${f(i % 2 ? 0 : -w / 2)}" width="${f(L + 0.4)}" height="${f(w / 2)}" ${a}/>`, c.fg) },
    scallop: { tile: 0.9, draw: (L, w, c, i, Q) => Q.paint(a => `<path d="M${f(-L / 2)},${f(w * .32)}A${f(L / 2)},${f(w * .62)} 0 0 1 ${f(L / 2)},${f(w * .32)}Z" ${a}/>`, c.fg) + Q.paint(a => `<circle cy="${f(w * .12)}" r="${f(w * .08)}" ${a}/>`, c.fg2 === c.fg ? '#fff' : c.fg2, shine) },
  };

  // ---------- Border generator ----------
  function genBorder(seed, richness) {
    const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
    const n = richness < 0.2 ? 1 : richness < 0.45 ? 2 : richness < 0.75 ? 3 : 4;
    const bands = [{ motif: pick(richness < 0.3 ? ['dots', 'laurel', 'beads', 'chevron'] : ['meander', 'meander', 'twist', 'vine', 'laurel', 'chevron']), w: 0.05 }];
    if (n >= 2) bands.unshift({ motif: pick(['florets', 'dots', 'beads', 'checker', 'scallop']), w: 0.032 });
    if (n >= 3) bands.push({ motif: pick(['dots', 'beads', 'scallop', 'checker']), w: 0.02 });
    if (n >= 4) bands.unshift({ motif: pick(['checker', 'dots', 'plain']), w: 0.016 });
    const roles = () => { const a = [0, 1, 2, 3, 4]; for (let i = 4; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    for (const b of bands) {
      const k = roles();
      b.bg = r() < 0.72 ? k[0] : -1;
      b.fg = k[1]; b.fg2 = k[2];
      if (b.bg < 0 && b.fg === 4) b.fg = 3;
      if (b.motif === 'plain' && b.bg < 0) b.bg = k[0];
    }
    const k = roles(), rs = rng(seed ^ 0x5eed);
    const capitals = richness > 0.35 && r() < 0.8;
    const frieze = richness > 0.5 && r() < 0.7 ? { el: pick(['rosette', 'rosette', 'florets']), bg: k[0] === 4 ? 3 : k[0], fg: k[1], fg2: k[2] } : null;
    return {
      v: 1, palette: 'chromolith', fx: { keyline: 0, shade: 0, shadow: 0, wobble: 0, grain: 0 },
      bands: bands.map(b => band({ el: b.motif, w: b.w, bg: b.bg, fg: b.fg, fg2: b.fg2, seed: Math.floor(rs() * 2 ** 31) })),
      corner: capitals ? 'capitals' : 'block', pieces: [], frieze,
    };
  }

  // The band centreline at inset c as four polylines: left (upward), top or arch, right (downward), bottom (leftward).
  function sides(shape, W, H, c) {
    const top = outlinePts(shape, W, H, c).slice(1, -1), sy = top[0][1];
    return [[[c, H - c], [c, sy]], top, [[W - c, sy], [W - c, H - c]], [[W - c, H - c], [c, H - c]]];
  }
  // A side displaced along its outward normal by a curve with a whole number of waves, sampled every <= 2 px.
  // Swag: cusps (studs) on the outer side, loops hanging in towards the text.
  function pathAlong(seg, curve, period, amp) {
    const wk = walker(seg), len = wk.len, n = Math.max(1, Math.round(len / period)), N = Math.max(2, Math.ceil(len / 2));
    const off = curve === 'wave' ? s => amp * Math.sin(2 * Math.PI * s * n / len)
      : curve === 'swag' ? s => amp - 2 * amp * Math.abs(Math.sin(Math.PI * s * n / len)) : () => 0;
    const out = [];
    for (let k = 0; k <= N; k++) {
      const s = len * k / N, [x, y, a] = wk.at(s), r = a * Math.PI / 180, o = off(s);
      out.push([x + Math.sin(r) * o, y - Math.cos(r) * o]); // normal = tangent rotated -90deg: points outward
    }
    return out;
  }

  function motifRing(shape, W, H, c, w, motif, colors, caps, Q) {
    const segs = sides(shape, W, H, c), sy = segs[1][0][1];
    const M = MOTIFS[motif] || MOTIFS.plain;
    let o = segs.map(seg => along(seg, M.tile * w, w / 2, (L, i) => M.draw(L, w, colors, i, Q))).join('');
    if (!caps) for (const [x, y] of [[c, H - c], [c, sy], [W - c, sy], [W - c, H - c]]) {
      o += Q.paint(a => `<rect x="${f(x - w / 2)}" y="${f(y - w / 2)}" width="${f(w)}" height="${f(w)}" ${a}/>`, colors.fg) + Q.paint(a => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(w * 0.2)}" ${a}/>`, '#fff');
    }
    return o;
  }

  const colorsOf = (pal, b) => ({ bg: col(pal, b.bg), fg: col(pal, b.fg), fg2: col(pal, b.fg2), ink: pal.ink });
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
    const m0 = 0.03 * u, k = fx.keyline, rw = Math.max(0.5, 0.0024 * u) * (1 + 0.6 * k), rc = k > 0 ? pal.ink : pal.rule, e = 0.0012 * u;
    const ring = d => pathD(outlinePts(shape, W, H, d)), S = fx.shadow > 0 ? ` filter="url(#${idp}-ds)"` : '';
    const caps = spec.corner === 'capitals' && shape !== 'square';
    let d = m0, s = '';
    const rules = [];
    for (const b of spec.bands) {
      const w = b.w * u * width;
      s += groundSVG(b, pal, ring(d) + ring(d + w), ring(d + e), ring(d + w - e), idp, u, use);
      s += `<g${S}>${motifRing(shape, W, H, d + w / 2, w, b.el, colorsOf(pal, b), caps, Q)}</g>`;
      rules.push(d);
      d += w;
    }
    rules.push(d);
    s += rules.map(r => `<path d="${ring(r)}" fill="none" stroke="${rc}" stroke-width="${f(rw)}"/>`).join('');
    const B = d, bw = B - m0, C = pal.colors;
    if (caps) {
      const sy = topY(shape, W, (m0 + B) / 2, (m0 + B) / 2), h = bw * 1.3, y0 = sy - h * 0.5;
      const cap = x => `<g transform="translate(${f(x)} ${f(y0)})"><rect width="${f(bw)}" height="${f(h * .22)}" fill="${C[3]}"/><rect x="${f(bw * .08)}" y="${f(h * .22)}" width="${f(bw * .84)}" height="${f(h * .58)}" fill="${C[0]}"/><circle cx="${f(bw * .22)}" cy="${f(h * .38)}" r="${f(bw * .12)}" fill="${C[2]}"/><circle cx="${f(bw * .78)}" cy="${f(h * .38)}" r="${f(bw * .12)}" fill="${C[2]}"/><ellipse cx="${f(bw / 2)}" cy="${f(h * .56)}" rx="${f(bw * .13)}" ry="${f(h * .2)}" fill="${C[1]}"/><rect y="${f(h * .8)}" width="${f(bw)}" height="${f(h * .2)}" fill="${C[3]}"/></g>`;
      const base = x => `<g transform="translate(${f(x)} ${f(H - B)})"><rect width="${f(bw)}" height="${f(bw)}" fill="${C[3]}"/><rect x="${f(bw * .14)}" y="${f(bw * .14)}" width="${f(bw * .72)}" height="${f(bw * .72)}" fill="${C[0]}"/><circle cx="${f(bw / 2)}" cy="${f(bw / 2)}" r="${f(bw * .2)}" fill="${C[2]}"/></g>`;
      s += cap(m0) + cap(W - B) + base(m0) + base(W - B);
    }
    let fb = 0, farea = '';
    if (spec.frieze) {
      const z = spec.frieze;
      fb = 0.075 * u * width;
      const x0 = B, x1 = W - B, y0 = H - B - fb, M = MOTIFS[z.el] || MOTIFS.rosette, w = fb * 0.86, c = colorsOf(pal, z);
      farea = `M${f(x0)},${f(y0)}H${f(x1)}V${f(y0 + fb)}H${f(x0)}Z`;
      s += groundSVG(z, pal, farea, `M${f(x0)},${f(y0 + e)}H${f(x1)}`, `M${f(x0)},${f(y0 + fb - e)}H${f(x1)}`, idp, u, use);
      s += `<g${S}>${along([[x0, y0 + fb / 2], [x1, y0 + fb / 2]], M.tile * w, 0, (L, i) => M.draw(L, w, c, i, Q))}</g>`;
      s += `<path d="M${f(x0)},${f(y0)}H${f(x1)}" stroke="${rc}" stroke-width="${f(rw)}"/>`;
    }
    if (fx.grain > 0) { // uneven wash and fine grain over the bands only
      const area = ring(m0) + ring(B) + farea;
      s += `<path d="${area}" fill-rule="evenodd" filter="url(#${idp}-wash)" opacity="${f(0.5 * fx.grain)}"/><path d="${area}" fill-rule="evenodd" filter="url(#${idp}-gr)" opacity="${f(0.35 * fx.grain)}"/>`;
    }
    if (fx.wobble > 0) s = `<g filter="url(#${idp}-wb)">${s}</g>`;
    if (fx.shadow > 0) s = `<g filter="url(#${idp}-ds2)">${s}</g>`;
    const defs = fxDefs(fx, u, idp, use);
    return { svg: (defs ? `<defs>${defs}</defs>` : '') + s, inset: B, bottom: fb };
  }

  // What separates the columns of a single-frame center card: { w, draw(x, y, h) }.
  // 'band' reuses the border's innermost (narrowest) band, so it always matches the frame.
  function dividerSVG(spec, pal, kind, u, width = 1) {
    const k = spec.fx.keyline, rw = Math.max(0.5, 0.0024 * u) * (1 + 0.6 * k), rc = k > 0 ? pal.ink : pal.rule;
    const line = (x, y, h) => `<path d="M${f(x)},${f(y)}v${f(h)}" stroke="${rc}" stroke-width="${f(rw)}"/>`;
    if (kind === 'gap') return { w: 0.03 * u, draw: () => '' };
    if (kind === 'rule') { const w = 0.02 * u; return { w, draw: (x, y, h) => line(x + w * 0.35, y, h) + line(x + w * 0.65, y, h) }; }
    const b = spec.bands[spec.bands.length - 1], w = Math.min(Math.max(b.w, 0.022), 0.032) * u * width;
    const fx = { ...spec.fx, wobble: 0, grain: 0 }, idp = 'd' + Art.hash(JSON.stringify([spec, pal, u, width])), Q = painter({ fx, u, ink: pal.ink, idp });
    const c = colorsOf(pal, b), M = MOTIFS[b.el] || MOTIFS.plain, use = {};
    return {
      w, draw: (x, y, h) => {
        const area = `M${f(x)},${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`, e = 0.0012 * u;
        const g = groundSVG(b, pal, area, `M${f(x + e)},${f(y)}v${f(h)}`, `M${f(x + w - e)},${f(y)}v${f(h)}`, idp, u, use);
        const o = along([[x + w / 2, y], [x + w / 2, y + h]], M.tile * w, w / 2, (L, i) => M.draw(L, w, c, i, Q));
        const defs = fxDefs(fx, u, idp, use);
        return (defs ? `<defs>${defs}</defs>` : '') + g + `<g${fx.shadow > 0 ? ` filter="url(#${idp}-ds)"` : ''}>${o}</g>` + line(x, y, h) + line(x + w, y, h);
      },
    };
  }

  const API = { sides, pathAlong, MOTIFS, ELEMENTS, PATH_ELEMENTS, col, defaultSpec, cleanSpec, genBorder, borderSVG, dividerSVG };
  if (typeof module === 'object' && module.exports) module.exports = API;
  else root.Border = API;
})(this);
