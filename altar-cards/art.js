// Generated ornament: arch geometry, border bands, illuminated initials, gilt frames. All SVG strings.
(function (root) {
  'use strict';
  const f = n => +n.toFixed(2);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  // colors: [0 primary, 1 secondary, 2 accent, 3 dark, 4 light]. Index 9 = paper (white ink-free).
  const PALETTES = {
    chromolith: { name: 'Chromolith', ink: '#2a2521', rubric: '#cf5f36', rule: '#26332f', gold: '#c4963e', colors: ['#4c8aa3', '#3d7a56', '#dc7444', '#5b3b29', '#a8cdd9'] },
    gothic: { name: 'Gothic', ink: '#1e1916', rubric: '#b1261c', rule: '#3a1c12', gold: '#c39a3c', colors: ['#8c1f19', '#2f5c3a', '#c69a3a', '#2b211b', '#e2c88c'] },
    marian: { name: 'Marian', ink: '#21242b', rubric: '#b63f2d', rule: '#1e2e4a', gold: '#c49a45', colors: ['#2d5b99', '#c49a45', '#8a2f3a', '#1e2e4a', '#a3c0e1'] },
    letterpress: { name: 'Red and black', ink: '#1b1b1b', rubric: '#bd2e23', rule: '#1b1b1b', gold: '#bd2e23', colors: ['#1b1b1b', '#bd2e23', '#bd2e23', '#1b1b1b', '#e9c2b4'] },
    requiem: { name: 'Requiem', ink: '#1c1c1c', rubric: '#6e5836', rule: '#1c1c1c', gold: '#9c8656', colors: ['#3b3b3b', '#7c7365', '#a08956', '#161616', '#d2ccc0'] },
  };
  const col = (pal, i) => (i < 0 ? 'none' : i === 9 ? '#fff' : pal.colors[i]);

  // ---------- Shapes ----------
  // y of the top edge at x, for a panel W wide whose outline is inset by d (d < 0 grows outward).
  // Insets share the outer curve's centres, so every band is truly concentric.
  function topY(shape, W, d, x) {
    const sq = v => Math.sqrt(Math.max(0, v));
    if (shape === 'round') { const r = W / 2 - d; return W / 2 - sq(r * r - (x - W / 2) ** 2); }
    if (shape === 'pointed') {
      const R = 0.8 * W, s = sq(R * R - (R - W / 2) ** 2), r = R - d, cx = x <= W / 2 ? R : W - R;
      return s - sq(r * r - (x - cx) ** 2);
    }
    if (shape === 'segmental') { const h = 0.2 * W, R = (W * W / 4 + h * h) / (2 * h), r = R - d; return R - sq(r * r - (x - W / 2) ** 2); }
    return d;
  }
  // Closed outline: bottom-left, up over the top (dense near the springs), bottom-right.
  function outlinePts(shape, W, H, d, n = 72) {
    const pts = [[d, H - d]];
    for (let i = 0; i <= n; i++) { const x = d + (W - 2 * d) * (1 - Math.cos(Math.PI * i / n)) / 2; pts.push([x, topY(shape, W, d, x)]); }
    pts.push([W - d, H - d]);
    return pts;
  }
  const pathD = pts => 'M' + pts.map(([x, y]) => f(x) + ',' + f(y)).join('L') + 'Z';
  const lineD = pts => 'M' + pts.map(([x, y]) => f(x) + ',' + f(y)).join('L');

  function walker(pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return {
      len: cum[cum.length - 1],
      at(s) {
        let i = 1;
        while (i < cum.length - 1 && cum[i] < s) i++;
        const t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI];
      },
    };
  }
  // Repeat a tile along a polyline, stretched so a whole number fits. Local -y points outward.
  function along(pts, tile, pad, draw) {
    const wk = walker(pts), s0 = pad, s1 = wk.len - pad;
    if (s1 - s0 < tile * 0.5) return '';
    const n = Math.max(1, Math.round((s1 - s0) / tile)), step = (s1 - s0) / n;
    let o = '';
    for (let i = 0; i < n; i++) {
      const [x, y, a] = wk.at(s0 + step * (i + 0.5));
      o += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})">${draw(step, i)}</g>`;
    }
    return o;
  }

  // ---------- Band motifs: draw(L along, w across, colors, index) centred at origin ----------
  const P = (L, w) => (u, v) => `${f(-L / 2 + u * L)},${f(-w / 2 + v * w)}`;
  const MOTIFS = {
    plain: { tile: 1, draw: () => '' },
    dots: { tile: 0.9, draw: (L, w, c) => `<circle r="${f(w * 0.2)}" fill="${c.fg}"/>` },
    beads: { tile: 1.3, draw: (L, w, c) => `<ellipse rx="${f(L * 0.3)}" ry="${f(w * 0.26)}" fill="${c.fg}"/><circle cx="${f(L / 2)}" r="${f(w * 0.09)}" fill="${c.fg2}"/>` },
    florets: { tile: 1.1, draw: (L, w, c, i) => {
      const k = i % 2 ? c.fg2 : c.fg, d = w * 0.17;
      return [[d, 0], [-d, 0], [0, d], [0, -d]].map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(w * 0.14)}" fill="${k}"/>`).join('') + `<circle r="${f(w * 0.07)}" fill="#fff"/>`;
    } },
    rosette: { tile: 1.05, draw: (L, w, c) => {
      const R = w * 0.42;
      let s = `<circle r="${f(R)}" fill="${c.fg}"/><circle r="${f(R * 0.8)}" fill="#fff"/>`;
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, x = f(Math.cos(a) * R * 0.45), y = f(Math.sin(a) * R * 0.45);
        s += `<ellipse cx="${x}" cy="${y}" rx="${f(R * 0.3)}" ry="${f(R * 0.13)}" transform="rotate(${k * 45} ${x} ${y})" fill="${c.fg2}"/>`;
      }
      return s + `<circle r="${f(R * 0.18)}" fill="${c.fg}"/>`;
    } },
    meander: { tile: 1, draw: (L, w, c) => { const p = P(L, w); return `<path d="M${p(0, .84)}L${p(1, .84)}M${p(.8, .84)}L${p(.8, .16)}L${p(.18, .16)}L${p(.18, .62)}L${p(.56, .62)}L${p(.56, .4)}" fill="none" stroke="${c.fg}" stroke-width="${f(w * 0.11)}"/>`; } },
    chevron: { tile: 0.9, draw: (L, w, c) => { const p = P(L, w); return `<path d="M${p(0, .78)}L${p(.5, .22)}L${p(1, .78)}" fill="none" stroke="${c.fg}" stroke-width="${f(w * 0.14)}"/><circle cy="${f(w * 0.18)}" r="${f(w * 0.08)}" fill="${c.fg2}"/>`; } },
    twist: { tile: 1.7, draw: (L, w, c) => {
      const p = P(L, w), sw = f(w * 0.16);
      const a = `M${p(0, .5)}C${p(.2, 0)} ${p(.3, 0)} ${p(.5, .5)}S${p(.8, 1)} ${p(1, .5)}`;
      const b = `M${p(0, .5)}C${p(.2, 1)} ${p(.3, 1)} ${p(.5, .5)}S${p(.8, 0)} ${p(1, .5)}`;
      return `<path d="${b}" fill="none" stroke="${c.fg2}" stroke-width="${sw}"/><path d="${a}" fill="none" stroke="${c.fg}" stroke-width="${sw}"/><circle cx="${f(-L / 4)}" r="${f(w * 0.08)}" fill="${c.fg}"/><circle cx="${f(L / 4)}" r="${f(w * 0.08)}" fill="${c.fg2}"/>`;
    } },
    vine: { tile: 1.8, draw: (L, w, c) => {
      const p = P(L, w);
      const leaf = (u, v, rot, k) => { const [x, y] = p(u, v).split(','); return `<ellipse cx="${x}" cy="${y}" rx="${f(w * 0.19)}" ry="${f(w * 0.08)}" transform="rotate(${rot} ${x} ${y})" fill="${k}"/>`; };
      const berry = (u, v) => { const [x, y] = p(u, v).split(',').map(Number); return [[0, 0], [w * .1, w * .06], [-w * .02, w * .12]].map(([dx, dy]) => `<circle cx="${f(x + dx)}" cy="${f(y + dy)}" r="${f(w * 0.06)}" fill="${c.fg2}"/>`).join(''); };
      return `<path d="M${p(0, .5)}C${p(.2, .15)} ${p(.3, .15)} ${p(.5, .5)}S${p(.8, .85)} ${p(1, .5)}" fill="none" stroke="${c.fg}" stroke-width="${f(w * 0.08)}"/>` +
        leaf(.2, .3, -35, c.fg) + leaf(.34, .24, 30, c.fg) + leaf(.7, .7, -35, c.fg) + leaf(.84, .76, 30, c.fg) + berry(.12, .62) + berry(.6, .3);
    } },
    laurel: { tile: 1, draw: (L, w, c) => `<path d="M${f(-L / 2)},0H${f(L / 2)}" stroke="${c.fg}" stroke-width="${f(w * 0.06)}"/><ellipse cx="${f(-L * .05)}" cy="${f(-w * .17)}" rx="${f(L * .32)}" ry="${f(w * .13)}" transform="rotate(-22 ${f(-L * .05)} ${f(-w * .17)})" fill="${c.fg}"/><ellipse cx="${f(-L * .05)}" cy="${f(w * .17)}" rx="${f(L * .32)}" ry="${f(w * .13)}" transform="rotate(22 ${f(-L * .05)} ${f(w * .17)})" fill="${c.fg}"/><circle cx="${f(L * .38)}" r="${f(w * .07)}" fill="${c.fg2}"/>` },
    checker: { tile: 0.5, draw: (L, w, c, i) => `<rect x="${f(-L / 2)}" y="${f(i % 2 ? 0 : -w / 2)}" width="${f(L + 0.4)}" height="${f(w / 2)}" fill="${c.fg}"/>` },
    scallop: { tile: 0.9, draw: (L, w, c) => `<path d="M${f(-L / 2)},${f(w * .32)}A${f(L / 2)},${f(w * .62)} 0 0 1 ${f(L / 2)},${f(w * .32)}Z" fill="${c.fg}"/><circle cy="${f(w * .12)}" r="${f(w * .08)}" fill="${c.fg2 === c.fg ? '#fff' : c.fg2}"/>` },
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
    const k = roles();
    return {
      bands,
      capitals: richness > 0.35 && r() < 0.8,
      frieze: richness > 0.5 && r() < 0.7 ? { motif: pick(['rosette', 'rosette', 'florets']), bg: k[0] === 4 ? 3 : k[0], fg: k[1], fg2: k[2] } : null,
    };
  }

  function motifRing(shape, W, H, c, w, motif, colors, caps) {
    const top = outlinePts(shape, W, H, c).slice(1, -1), sy = top[0][1];
    const segs = [[[c, H - c], [c, sy]], top, [[W - c, sy], [W - c, H - c]], [[W - c, H - c], [c, H - c]]];
    const M = MOTIFS[motif] || MOTIFS.plain;
    let o = segs.map(seg => along(seg, M.tile * w, w / 2, (L, i) => M.draw(L, w, colors, i))).join('');
    if (!caps) for (const [x, y] of [[c, H - c], [c, sy], [W - c, sy], [W - c, H - c]]) {
      o += `<rect x="${f(x - w / 2)}" y="${f(y - w / 2)}" width="${f(w)}" height="${f(w)}" fill="${colors.fg}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(w * 0.2)}" fill="#fff"/>`;
    }
    return o;
  }

  // Returns { svg, inset (outer edge to inner rule), bottom (extra frieze height) } in px.
  function borderSVG(spec, pal, shape, W, H, u) {
    const m0 = 0.03 * u, rw = Math.max(0.5, 0.0024 * u), ring = d => pathD(outlinePts(shape, W, H, d));
    const caps = spec.capitals && shape !== 'square';
    let d = m0, s = '';
    const rules = [];
    for (const b of spec.bands) {
      const w = b.w * u * spec.width, c = { bg: col(pal, b.bg), fg: col(pal, b.fg), fg2: col(pal, b.fg2) };
      if (c.bg !== 'none') s += `<path d="${ring(d)}${ring(d + w)}" fill="${c.bg}" fill-rule="evenodd"/>`;
      s += motifRing(shape, W, H, d + w / 2, w, b.motif, c, caps);
      rules.push(d);
      d += w;
    }
    rules.push(d);
    s += rules.map(r => `<path d="${ring(r)}" fill="none" stroke="${pal.rule}" stroke-width="${f(rw)}"/>`).join('');
    const B = d, bw = B - m0, C = pal.colors;
    if (caps) {
      const sy = topY(shape, W, (m0 + B) / 2, (m0 + B) / 2), h = bw * 1.3, y0 = sy - h * 0.5;
      const cap = x => `<g transform="translate(${f(x)} ${f(y0)})"><rect width="${f(bw)}" height="${f(h * .22)}" fill="${C[3]}"/><rect x="${f(bw * .08)}" y="${f(h * .22)}" width="${f(bw * .84)}" height="${f(h * .58)}" fill="${C[0]}"/><circle cx="${f(bw * .22)}" cy="${f(h * .38)}" r="${f(bw * .12)}" fill="${C[2]}"/><circle cx="${f(bw * .78)}" cy="${f(h * .38)}" r="${f(bw * .12)}" fill="${C[2]}"/><ellipse cx="${f(bw / 2)}" cy="${f(h * .56)}" rx="${f(bw * .13)}" ry="${f(h * .2)}" fill="${C[1]}"/><rect y="${f(h * .8)}" width="${f(bw)}" height="${f(h * .2)}" fill="${C[3]}"/></g>`;
      const base = x => `<g transform="translate(${f(x)} ${f(H - B)})"><rect width="${f(bw)}" height="${f(bw)}" fill="${C[3]}"/><rect x="${f(bw * .14)}" y="${f(bw * .14)}" width="${f(bw * .72)}" height="${f(bw * .72)}" fill="${C[0]}"/><circle cx="${f(bw / 2)}" cy="${f(bw / 2)}" r="${f(bw * .2)}" fill="${C[2]}"/></g>`;
      s += cap(m0) + cap(W - B) + base(m0) + base(W - B);
    }
    let fb = 0;
    if (spec.frieze) {
      const z = spec.frieze;
      fb = 0.075 * u * spec.width;
      const x0 = B, x1 = W - B, y0 = H - B - fb, M = MOTIFS[z.motif] || MOTIFS.rosette, w = fb * 0.86;
      const c = { bg: col(pal, z.bg), fg: col(pal, z.fg), fg2: col(pal, z.fg2) };
      s += `<rect x="${f(x0)}" y="${f(y0)}" width="${f(x1 - x0)}" height="${f(fb)}" fill="${c.bg}"/>`;
      s += along([[x0, y0 + fb / 2], [x1, y0 + fb / 2]], M.tile * w, 0, (L, i) => M.draw(L, w, c, i));
      s += `<path d="M${f(x0)},${f(y0)}H${f(x1)}" stroke="${pal.rule}" stroke-width="${f(rw)}"/>`;
    }
    return { svg: s, inset: B, bottom: fb };
  }

  // What separates the columns of a single-frame center card: { w, draw(x, y, h) }.
  // 'band' reuses the border's innermost (narrowest) band, so it always matches the frame.
  function dividerSVG(spec, pal, kind, u) {
    const rw = Math.max(0.5, 0.0024 * u), line = (x, y, h) => `<path d="M${f(x)},${f(y)}v${f(h)}" stroke="${pal.rule}" stroke-width="${f(rw)}"/>`;
    if (kind === 'gap') return { w: 0.03 * u, draw: () => '' };
    if (kind === 'rule') { const w = 0.02 * u; return { w, draw: (x, y, h) => line(x + w * 0.35, y, h) + line(x + w * 0.65, y, h) }; }
    const b = spec.bands[spec.bands.length - 1], w = Math.min(Math.max(b.w, 0.022), 0.032) * u * spec.width;
    const c = { bg: col(pal, b.bg), fg: col(pal, b.fg), fg2: col(pal, b.fg2) }, M = MOTIFS[b.motif] || MOTIFS.plain;
    return {
      w, draw: (x, y, h) => (c.bg !== 'none' ? `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${c.bg}"/>` : '') +
        along([[x + w / 2, y], [x + w / 2, y + h]], M.tile * w, w / 2, (L, i) => M.draw(L, w, c, i)) + line(x, y, h) + line(x + w, y, h),
    };
  }

  // Arched top of one column inside a single frame: tinted spandrels under a double rule.
  function columnArch(shape, W, H, u, pal) {
    if (shape === 'square') return '';
    const d = 0.018 * u, rw = Math.max(0.5, 0.0024 * u), top = outlinePts(shape, W, H, d).slice(1, -1), sy = top[0][1];
    const arc = dd => lineD(outlinePts(shape, W, H, dd).slice(1, -1));
    return `<path d="${pathD([[0, 0], [0, sy], ...top, [W, sy], [W, 0]])}" fill="${pal.colors[4]}" fill-opacity=".45"/>` +
      `<path d="${arc(d)}" fill="none" stroke="${pal.rule}" stroke-width="${f(rw * 1.6)}"/><path d="${arc(d + 0.012 * u)}" fill="none" stroke="${pal.rule}" stroke-width="${f(rw)}"/>`;
  }

  // Carve the arch out of a text column with stacked thin floats: [{h, w}] from the top, mirrored left/right.
  // (Thin rectangles rather than shape-outside, because other floats such as initials only see float boxes.)
  // Content box starts at inset `ins` and is `cw` wide. Text starts where the arch is ~56% of the column, or below minTop.
  function archCarve(shape, W, ins, cw, minTop, step = 4) {
    const yc = x => topY(shape, W, ins, x + ins) - ins, spring = yc(0);
    const t = Math.max(spring > 0.5 ? yc(cw * 0.22) : 0, minTop);
    if (t < 0.5 && spring < 0.5) return null;
    const xAt = y => { // distance the arch reaches in from the side at height y
      if (y >= spring) return 0;
      let lo = 0, hi = cw / 2;
      for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (yc(m) > y) lo = m; else hi = m; }
      return hi;
    };
    const out = [{ h: t, w: cw / 2 }];
    for (let y = t; y < spring; y += step) out.push({ h: Math.min(step, spring - y), w: xAt(y) });
    return out.filter(s => s.h > 0.01);
  }

  // ---------- Initials ----------
  function dropCap(letter, style, pal, font, seed) {
    const r = rng(seed), C = pal.colors, L = esc(letter), F = esc(font);
    const T = (fs, y, attrs) => `<text x="50" y="${y}" text-anchor="middle" font-size="${fs}" style="font-family:'${F}'" ${attrs}>${L}</text>`;
    let s = '';
    if (style === 'plain') s = T(104, 88, `fill="${pal.rubric}"`);
    else if (style === 'framed') {
      s = `<rect x="3" y="3" width="94" height="94" fill="none" stroke="${C[0]}" stroke-width="3"/><rect x="9" y="9" width="82" height="82" fill="${C[4]}" fill-opacity=".4" stroke="${C[0]}"/>` + T(76, 77, `fill="${pal.rubric}"`);
    } else if (style === 'illuminated') {
      s = `<rect x="2" y="2" width="96" height="96" fill="#fff" stroke="${pal.ink}" stroke-width="2.5"/>`;
      for (let i = 0; i < 240; i++) s += `<circle cx="${f(6 + r() * 88)}" cy="${f(6 + r() * 88)}" r=".85" fill="${pal.ink}" opacity=".6"/>`;
      for (let i = 0; i < 5; i++) {
        const side = Math.floor(r() * 4), e = 10 + r() * 80, sx = [e, 96, e, 4][side], sy = [4, e, 96, e][side];
        const ex = 18 + r() * 64, ey = 18 + r() * 64, cx = (sx + ex) / 2 + (r() - .5) * 40, cy = (sy + ey) / 2 + (r() - .5) * 40;
        s += `<path d="M${f(sx)},${f(sy)}Q${f(cx)},${f(cy)} ${f(ex)},${f(ey)}" fill="none" stroke="${C[1]}" stroke-width="2"/>`;
        for (let k = 0; k < 3; k++) { const a = k * 2.1 + r(); s += `<circle cx="${f(ex + Math.cos(a) * 4.2)}" cy="${f(ey + Math.sin(a) * 4.2)}" r="4.2" fill="${C[1]}"/>`; }
      }
      for (let i = 0; i < 4; i++) { const x = 12 + r() * 76, y = 12 + r() * 76; s += [[2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]].map(([dx, dy]) => `<circle cx="${f(x + dx)}" cy="${f(y + dy)}" r="2.2" fill="${C[2]}"/>`).join(''); }
      s += T(84, 80, `fill="${C[2]}" stroke="${pal.ink}" stroke-width="6" paint-order="stroke" stroke-linejoin="round"`);
    } else if (style === 'filigree') {
      for (let i = 0; i < 8; i++) {
        const cx = 8 + r() * 84, cy = 8 + r() * 84, R = 4 + r() * 8, dir = r() < .5 ? 1 : -1;
        let d = '';
        for (let k = 0; k <= 30; k++) { const t = k / 30 * Math.PI * 3.2, rr = R * (1 - k / 34); d += (k ? 'L' : 'M') + f(cx + Math.cos(t * dir) * rr) + ',' + f(cy + Math.sin(t * dir) * rr); }
        s += `<path d="${d}" fill="none" stroke="${pal.rubric}" stroke-width=".9"/>`;
      }
      for (let i = 0; i < 14; i++) s += `<circle cx="${f(5 + r() * 90)}" cy="${f(5 + r() * 90)}" r="1.3" fill="${pal.rubric}"/>`;
      s += T(96, 86, `fill="${C[0]}" stroke="${pal.ink}" stroke-width="2.5" paint-order="stroke"`);
    } else { // gilded
      s = `<rect x="2" y="2" width="96" height="96" fill="${C[0]}"/><rect x="7" y="7" width="86" height="86" fill="none" stroke="${pal.gold}" stroke-width="2.5"/>` +
        [[7, 7], [93, 7], [7, 93], [93, 93]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${pal.gold}"/>`).join('') + T(78, 78, `fill="#fff"`);
    }
    return `<svg class="dc" viewBox="0 0 100 100" aria-hidden="true">${s}</svg>`;
  }

  // ---------- Frames (preview only) ----------
  const FRAMES = {
    cresting: { stops: ['#6b4c15', '#e8c564', '#a5782a', '#f6dd8c', '#87621f'], line: '#5a3f0f', hi: '#fbe9a8', crest: true },
    gilt: { stops: ['#6b4c15', '#e8c564', '#a5782a', '#f6dd8c', '#87621f'], line: '#5a3f0f', hi: '#fbe9a8' },
    walnut: { stops: ['#2a180d', '#6d4529', '#3c2414', '#7b5232', '#2c1a0e'], line: '#1a0e06', hi: '#9a7350' },
  };
  const LEAF = `M0,0C-.22,-.18 -.3,-.42 -.14,-.66C-.07,-.78 0,-.84 0,-1C0,-.84 .07,-.78 .14,-.66C.3,-.42 .22,-.18 0,0Z`;
  const CURL = s => `M${f(-.05 * s)},${f(-.12)}C${f(-.4 * s)},-.14 ${f(-.62 * s)},-.4 ${f(-.5 * s)},-.6C${f(-.42 * s)},-.72 ${f(-.24 * s)},-.7 ${f(-.27 * s)},-.56C${f(-.36 * s)},-.6 ${f(-.42 * s)},-.46 ${f(-.3 * s)},-.4C${f(-.2 * s)},-.32 ${f(-.1 * s)},-.3 ${f(-.04 * s)},-.3Z`;

  // panels: [{x, y?, w, h}] in card px. Returns { svg, pad, clip } where clip is the union of openings.
  function frameSVG(style, cardW, cardH, panels, shape, u) {
    const F = FRAMES[style];
    if (!F) return { svg: '', pad: 0, clip: '' };
    const o = 0.022 * u, m = 0.085 * u, pad = m + (F.crest ? 0.24 * u : 0.12 * u);
    const id = 'fr-' + style;
    const stops = F.stops.map((c, i) => `<stop offset="${i / (F.stops.length - 1)}" stop-color="${c}"/>`).join('');
    let defs = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient>` +
      `<linearGradient id="${id}-v" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>` +
      `<radialGradient id="${id}-b" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="${F.hi}"/><stop offset=".45" stop-color="${F.stops[2]}"/><stop offset="1" stop-color="${F.stops[0]}"/></radialGradient>` +
      `<linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".42" stop-color="#fff" stop-opacity=".14"/><stop offset=".5" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
    let feet = '', body = '', crest = '', clip = '';
    const fr = 0.06 * u, fy = cardH - o + m + fr * 0.55;
    for (const t of [0.14, 0.86]) feet += `<circle cx="${f(cardW * t)}" cy="${f(fy)}" r="${f(fr)}" fill="url(#${id}-b)"/>`;
    const T = (p, pts) => pts.map(([x, y]) => [x + p.x, y + (p.y || 0)]);
    // spandrels between neighbouring arches
    for (let i = 0; i < panels.length - 1; i++) {
      const a = panels[i], b = panels[i + 1];
      const ra = T(a, outlinePts(shape, a.w, a.h, o - m).slice(1, -1)).filter(([x]) => x >= a.x + a.w / 2);
      const lb = T(b, outlinePts(shape, b.w, b.h, o - m).slice(1, -1)).filter(([x]) => x <= b.x + b.w / 2);
      const top = Math.min(ra[0][1], lb[lb.length - 1][1]);
      body += `<path d="${pathD([[ra[0][0], top], ...ra, ...lb, [lb[lb.length - 1][0], top]])}" fill="url(#${id})"/>`;
      if (F.crest) crest += `<path d="${LEAF}" transform="translate(${f((a.x + a.w + b.x) / 2)} ${f(top + 0.02 * u)}) scale(${f(0.2 * u)})" fill="url(#${id}-v)" stroke="${F.line}" stroke-width="${f(0.6 / (0.2 * u))}"/>`;
    }
    for (const p of panels) {
      const open = T(p, outlinePts(shape, p.w, p.h, o)), outer = T(p, outlinePts(shape, p.w, p.h, o - m));
      clip += pathD(open);
      body += `<path d="${pathD(outer)}${pathD(open)}" fill-rule="evenodd" fill="url(#${id})"/>`;
      for (const [d, c, sw] of [[o, F.line, 1.4], [o - m * 0.28, F.hi, m * 0.12], [o - m * 0.6, F.line, m * 0.06], [o - m * 0.8, F.hi, m * 0.05], [o - m, F.line, 1.2]]) {
        body += `<path d="${pathD(T(p, outlinePts(shape, p.w, p.h, d)))}" fill="none" stroke="${c}" stroke-width="${f(sw)}" opacity=".75"/>`;
      }
      body += `<path d="${pathD(open)}" fill="url(#${id}-g)"/>`;
      if (F.crest) {
        const top = T(p, outlinePts(shape, p.w, p.h, o - m * 0.92).slice(1, -1)), wk = walker(top);
        const n = Math.max(6, Math.round(wk.len / (0.11 * u)));
        for (let i = 0; i <= n; i++) {
          const [x, y, a] = wk.at(wk.len * i / n), sc = (i % 2 ? 0.1 : 0.17) * u, sw = f(0.6 / sc);
          crest += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)}) scale(${f(sc)})" fill="url(#${id}-v)" stroke="${F.line}" stroke-width="${sw}"><path d="${CURL(1)}"/><path d="${CURL(-1)}"/><path d="${LEAF}"/></g>`;
        }
      }
    }
    const W = cardW + 2 * pad, H = cardH + 2 * pad;
    return {
      svg: `<svg class="frame" width="${f(W)}" height="${f(H)}" viewBox="${f(-pad)} ${f(-pad)} ${f(W)} ${f(H)}" style="left:${f(-pad)}px;top:${f(-pad)}px" aria-hidden="true">${defs}${feet}${crest}${body}</svg>`,
      pad, clip,
    };
  }

  // ---------- paper and card sizes (inches) ----------
  // [name, short side, long side]. Every card keeps MARGIN of paper round it.
  const PAPERS = {
    letter: ['Letter', 8.5, 11], legal: ['Legal', 8.5, 14], tabloid: ['Tabloid', 11, 17], superb: ['Super B', 13, 19],
    a4: ['A4', 8.27, 11.69], a3: ['A3', 11.69, 16.54],
  };
  const MARGIN = 0.25;
  const fits = (k, w, h) => Math.max(w, h) <= PAPERS[k][2] - 2 * MARGIN && Math.min(w, h) <= PAPERS[k][1] - 2 * MARGIN;
  // The chosen paper if the card fits on it, else the smallest that fits, from the same family (US or A) when one does.
  function paperFor(cur, w, h) {
    if (fits(cur, w, h)) return cur;
    const area = k => PAPERS[k][1] * PAPERS[k][2], iso = k => k[0] === 'a';
    const ok = Object.keys(PAPERS).filter(k => fits(k, w, h)).sort((a, b) => area(a) - area(b));
    return ok.find(k => iso(k) === iso(cur)) || ok[0] || cur;
  }
  // Largest card any paper takes; sizes snap to 1/8 in.
  const MAX_LONG = PAPERS.superb[2] - 2 * MARGIN, MAX_SHORT = PAPERS.superb[1] - 2 * MARGIN;
  const eighth = v => Math.round(v * 8) / 8;
  // Center card columns, 1 : 1.15 : 1 across width W with two gutters: [{ x, w }]
  function columns(W, gut) {
    const c = (W - 2 * gut) / 3.15;
    let x = 0;
    return [1, 1.15, 1].map(k => { const p = { x, w: c * k }; x += p.w + gut; return p; });
  }

  const API = { PALETTES, MOTIFS, PAPERS, MAX_LONG, MAX_SHORT, rng, hash, topY, outlinePts, pathD, lineD, genBorder, borderSVG, dividerSVG, columnArch, archCarve, dropCap, frameSVG, paperFor, eighth, columns };
  if (typeof module === 'object' && module.exports) module.exports = API;
  else root.Art = API;
})(this);
