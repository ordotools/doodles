// Generated ornament: arch geometry, illuminated initials, gilt frames (borders live in border.js). All SVG strings.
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

  // ---------- Colour maths: OKLCH (perceptual lightness, chroma, hue) and WCAG contrast ----------
  const HEX = /^#[0-9a-f]{6}$/i;
  const toLin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const toSrgb = v => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  const linOf = hex => [1, 3, 5].map(i => toLin(parseInt(hex.slice(i, i + 2), 16) / 255));
  function oklch(hex) {
    const [r, g, b] = linOf(hex);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const C = Math.hypot(A, B);
    return [L, C, C < 1e-4 ? 0 : (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
  }
  // linear sRGB for an OKLCH colour (may fall outside 0..1)
  function linFromLch([L, C, h]) {
    const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  }
  // Out-of-gamut colours keep their lightness and hue and lose chroma until they fit.
  function hexOf([L, C, h]) {
    L = Math.min(1, Math.max(0, L));
    const fits = c => linFromLch([L, c, h]).every(v => v >= -1e-6 && v <= 1 + 1e-6);
    if (!fits(C)) { let lo = 0, hi = C; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; } C = lo; }
    return '#' + linFromLch([L, C, h]).map(v => Math.round(Math.min(1, Math.max(0, toSrgb(Math.min(1, Math.max(0, v))))) * 255).toString(16).padStart(2, '0')).join('');
  }
  const lum = hex => { const [r, g, b] = linOf(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (x, y) => { const a = lum(x), b = lum(y); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
  // A palette from storage, a file or a saved border: all eight colours valid, or nothing.
  function cleanPalette(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.colors) || raw.colors.length !== 5) return null;
    const all = [...raw.colors, raw.gold, raw.rule, raw.ink];
    if (!all.every(c => typeof c === 'string' && HEX.test(c))) return null;
    const lc = c => c.toLowerCase();
    return { name: 'Custom', colors: raw.colors.map(lc), gold: lc(raw.gold), rule: lc(raw.rule), ink: lc(raw.ink) };
  }

  // ---------- Generated palettes ----------
  // Fixed lightness steps make every palette usable: a clear dark and light, and three middles far enough apart
  // in lightness to sit side by side. Slots: 0-2 middles, 3 dark, 4 light, 5 gold (as Border.col).
  const MIDS = [0.5, 0.62, 0.72], MID_GRID = [0.46, 0.54, 0.62, 0.7, 0.76], CMAX = 0.14;
  const LAYOUTS = [[0, 30, -30], [0, 180, 25], [0, 150, 210], [0, 120, 240]];
  const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
  // locks: { slot: hex }; source: hex candidates from a picture, or null.
  function genPalette(seed, { locks = {}, source = null } = {}) {
    const r = rng(seed), clampC = c => Math.min(CMAX, Math.max(0.04, c));
    const cands = (source || []).map(oklch).filter(c => c[1] >= 0.02).sort((a, b) => b[1] - a[1]);
    const locked = [0, 1, 2].filter(i => locks[i]), lockLch = i => oklch(locks[i]);
    const lockHue = locked.map(lockLch).find(c => c[1] >= 0.02);
    const weighted = () => { let t = r() * cands.reduce((a, c) => a + c[1], 0); return cands.find(c => (t -= c[1]) <= 0) || cands[0]; };
    const base = lockHue ? lockHue[2] : cands.length ? weighted()[2] : r() * 360;
    const layout = LAYOUTS[Math.floor(r() * LAYOUTS.length)];
    // hue and chroma of each middle: the picture's colours first, then the layout round the base hue
    const pool = cands.slice(), hc = [0, 1, 2].map(i => {
      if (pool.length) { const [, c, h] = pool.splice(Math.floor(r() * pool.length), 1)[0]; return [clampC(c), h]; }
      return [0.07 + r() * 0.06, (base + layout[i] + 360) % 360];
    });
    // lightness: the three steps shuffled, or, round locked middles, the grid steps that stay furthest from them
    const order = [0, 1, 2];
    for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    let Ls = order.map(k => MIDS[k]);
    const free = [0, 1, 2].filter(i => !locks[i]);
    if (locked.length && free.length) {
      let best = -1;
      const tryL = (k, chosen) => {
        if (k === free.length) {
          const hexes = [...locked.map(i => locks[i]), ...free.map((i, n) => hexOf([chosen[n], hc[i][0], hc[i][1]]))];
          let worst = Infinity;
          for (let a = 0; a < hexes.length; a++) for (let b = a + 1; b < hexes.length; b++) if (a >= locked.length || b >= locked.length) worst = Math.min(worst, contrast(hexes[a], hexes[b]));
          if (worst > best + 1e-9) { best = worst; free.forEach((i, n) => { Ls[i] = chosen[n]; }); }
          return;
        }
        for (const v of MID_GRID) if (!chosen.includes(v)) tryL(k + 1, [...chosen, v]);
      };
      tryL(0, []);
    }
    const colors = [0, 1, 2].map(i => hexOf([Ls[i], hc[i][0], hc[i][1]]));
    colors[3] = hexOf([0.32, 0.04 + r() * 0.03, base]);
    colors[4] = hexOf([0.9, 0.02 + r() * 0.02, hc[Math.floor(r() * 3)][1]]);
    let gh = 80 + (r() * 16 - 8);
    if (cands.length) {
      const warm = cands.reduce((a, c) => (hueDist(c[2], 70) < hueDist(a[2], 70) ? c : a));
      const d = ((warm[2] - gh + 540) % 360) - 180;
      gh = Math.min(95, Math.max(65, gh + d / 2));
    }
    let gold = hexOf([0.72, 0.11 + r() * 0.02, gh]);
    for (const i of [0, 1, 2, 3, 4]) if (locks[i]) colors[i] = locks[i].toLowerCase();
    if (locks[5]) gold = locks[5].toLowerCase();
    const dk = oklch(colors[3]);
    return { name: 'Custom', colors, gold, rule: hexOf([Math.max(0, dk[0] - 0.08), dk[1], dk[2]]), ink: hexOf([0.23, 0.012, base]) };
  }
  // A picture's main colours: k-means in OKLab over RGBA bytes (alpha < 128 skipped), most common first.
  function clusterColours(data, k = 8) {
    const pts = [];
    for (let i = 0; i + 3 < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const [L, C, h] = oklch('#' + [data[i], data[i + 1], data[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''));
      pts.push([L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)]);
    }
    if (!pts.length) return [];
    const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2, NEAR = 0.03 ** 2;
    const mean = [0, 1, 2].map(j => pts.reduce((a, p) => a + p[j], 0) / pts.length);
    const far = from => pts.reduce((best, p) => { const d = Math.min(...from.map(c => d2(p, c))); return d > best.d ? { p, d } : best; }, { p: null, d: -1 });
    let cs = [far([mean]).p];
    while (cs.length < k) { const f = far(cs); if (f.d < NEAR) break; cs.push(f.p); }
    let counts = [];
    for (let it = 0; it < 10; it++) {
      const sums = cs.map(() => [0, 0, 0]);
      counts = cs.map(() => 0);
      for (const p of pts) {
        let bi = 0, bd = Infinity;
        cs.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; bi = i; } });
        counts[bi]++; for (let j = 0; j < 3; j++) sums[bi][j] += p[j];
      }
      cs = cs.map((c, i) => (counts[i] ? sums[i].map(v => v / counts[i]) : c));
    }
    // merge near neighbours, drop empty clusters, commonest first
    const out = [];
    cs.forEach((c, i) => {
      if (!counts[i]) return;
      const m = out.find(o => d2(o.c, c) < NEAR);
      if (m) { const n = m.n + counts[i]; m.c = m.c.map((v, j) => (v * m.n + c[j] * counts[i]) / n); m.n = n; }
      else out.push({ c, n: counts[i] });
    });
    return out.sort((a, b) => b.n - a.n).map(({ c: [L, a, b] }) => hexOf([L, Math.hypot(a, b), (Math.atan2(b, a) * 180 / Math.PI + 360) % 360]))
      .filter((h, i, all) => all.indexOf(h) === i);
  }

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
        let i = 1, hi = cum.length - 1; // the first segment ending at or past s (binary search)
        while (i < hi) { const m = (i + hi) >> 1; if (cum[m] < s) i = m + 1; else hi = m; }
        const t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI];
      },
    };
  }
  // Repeat a tile along a polyline, stretched so a whole number fits. Local -y points outward. pad2: padding at the end.
  // draw(length, index, tangent angle in degrees)
  function along(pts, tile, pad, draw, pad2 = pad) {
    const wk = walker(pts), s0 = pad, s1 = wk.len - pad2;
    if (s1 - s0 < tile * 0.5) return '';
    const n = Math.max(1, Math.round((s1 - s0) / tile)), step = (s1 - s0) / n;
    let o = '';
    for (let i = 0; i < n; i++) {
      const [x, y, a] = wk.at(s0 + step * (i + 0.5));
      o += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})">${draw(step, i, a)}</g>`;
    }
    return o;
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
  const EDGE = 0.25; // blank paper inside the cut, hidden under the frame's lip or the mat
  const within = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // A √2 set: each side frame is √2 tall to 1 wide, and two side frames exactly cover the center frame (√2 wide to 1 tall).
  // border = mat + moulding, the same all round; the mat covers the card's EDGE. The center width comes from the snapped
  // side width, so the cover is exact and only the √2 is off by rounding. When the set won't print, the height gives way,
  // and if no height works the mat does. why: null, 'lowered', 'raised' or 'mat'.
  function root2Set(height, mat, moulding) {
    mat = eighth(within(mat, 0, 4)); moulding = eighth(within(moulding, 0.25, 3));
    const want = eighth(Math.max(3, height));
    let why = want > MAX_SHORT ? 'lowered' : null, matCut = false;
    for (;;) {
      const b = mat + moulding;
      const size = H => { const ws = eighth((H - 2 * EDGE + 2 * b) / Math.SQRT2 - 2 * b + 2 * EDGE); return [ws, 2 * ws + 2 * b - 2 * EDGE]; };
      let H = Math.min(want, MAX_SHORT), [ws, wc] = size(H);
      while (wc > MAX_LONG && H > 3) { H -= 0.125; [ws, wc] = size(H); why = 'lowered'; }
      while (ws < 3 && H < MAX_SHORT) { H += 0.125; [ws, wc] = size(H); why = 'raised'; }
      if ((ws >= 3 && wc <= MAX_LONG) || mat === 0) return { height: H, sideW: ws, centerW: wc, mat, moulding, why: matCut ? 'mat' : why };
      mat -= 0.125; matCut = true;
    }
  }
  // What the framer needs for a card w × h: the mat opening and the frame's outside size.
  const framed = (w, h, border) => ({ opening: [w - 2 * EDGE, h - 2 * EDGE], outside: [w - 2 * EDGE + 2 * border, h - 2 * EDGE + 2 * border] });
  // The unit ornament and spacing scale with, shared by all three cards. Narrow side cards bring it down so their
  // border doesn't eat the text column; U_SIDE is the knob for how far.
  const U_SIDE = 1.25;
  const unit = (height, sideW) => 0.5 * Math.min(height, U_SIDE * sideW);
  // Center card columns, 1 : MID_COL : 1 across width W with two gutters: [{ x, w }]
  const MID_COL = 1.15; // middle column's width over a side column's, ≈ 2/√3
  function columns(W, gut) {
    const c = (W - 2 * gut) / (2 + MID_COL);
    let x = 0;
    return [1, MID_COL, 1].map(k => { const p = { x, w: c * k }; x += p.w + gut; return p; });
  }

  const API = { PALETTES, PAPERS, oklch, hexOf, contrast, cleanPalette, genPalette, clusterColours, MAX_LONG, MAX_SHORT, f, rng, hash, topY, outlinePts, pathD, lineD, walker, along, columnArch, archCarve, dropCap, frameSVG, paperFor, eighth, columns, EDGE, root2Set, framed, unit };
  if (typeof module === 'object' && module.exports) module.exports = API;
  else root.Art = API;
})(this);
