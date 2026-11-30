// Borders: band motifs, the generator, and drawing a border spec. All SVG strings.
(function (root) {
  'use strict';
  const Art = root.Art || require('./art.js');
  const { f, rng, topY, outlinePts, pathD, along } = Art;
  const col = (pal, i) => (i < 0 ? 'none' : i === 9 ? '#fff' : pal.colors[i]);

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

  const API = { MOTIFS, col, genBorder, borderSVG, dividerSVG };
  if (typeof module === 'object' && module.exports) module.exports = API;
  else root.Border = API;
})(this);
