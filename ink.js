/* ═══════════════════════════════════════════════════════════════
   MEDITONE — ink-wash rendering engine (window.Ink)
   Brush strokes, ink masses, mountains, pines, reeds, ink rings,
   a WebGL2 rice-paper compositor and a vermilion seal.

   Adapted from the "Chinese Ink Wash" style of Lemo-Opuscar
   (https://github.com/lemomo-ai/lemo-opuscar, styles/ink-wash/demo:
   ink.js, comp.js, land.js, seal.js). Changes for MediTone: classic
   script (works from file://), live ink layer, mist and ink-density
   uniforms, 2D fallback, play/pause/bowl seal glyphs.

   MIT License

   Copyright (c) 2026 Lemomo (LemoLab)

   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
   associated documentation files (the "Software"), to deal in the Software without restriction, including
   without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
   following conditions:

   The above copyright notice and this permission notice shall be included in all copies or substantial
   portions of the Software.

   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
   LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
   EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
   IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE
   USE OR OTHER DEALINGS IN THE SOFTWARE.
═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";

  /* ── Helpers ───────────────────────────────────── */
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const hash = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
  const vnoise = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u); };
  const fbm = x => vnoise(x) * .55 + vnoise(x * 2.1 + 17) * .28 + vnoise(x * 4.7 + 41) * .17;
  const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  function vn2(x, y) {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
    return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v);
  }
  const fbm2 = (x, y) => vn2(x, y) * .5 + vn2(x * 2.07 + 5.1, y * 2.07 + 1.3) * .3 + vn2(x * 4.3 + 9, y * 4.3 + 3) * .2;

  // The five ink tones 焦浓重淡清 (burnt, thick, heavy, light, clear) and the one vermilion
  const TONE = { jiao: .96, nong: .82, zhong: .6, dan: .34, qing: .16 };
  const VERM = [176, 46, 34];
  const INK_RGB = '27,23,19';

  /* ── Brush strokes ─────────────────────────────── */
  // Catmull-Rom densify → resample at equal arc length
  function densify(P, per = 8) {
    if (P.length < 3) {
      const out = [], a = P[0], b = P[P.length - 1];
      for (let i = 0; i <= per; i++) { const t = i / per; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2] ?? 1, b[2] ?? 1, t)]); }
      return out;
    }
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < per; k++) {
        const t = k / per, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), lerp(p1[2] ?? 1, p2[2] ?? 1, t)]);
      }
    }
    const l = P[P.length - 1]; out.push([l[0], l[1], l[2] ?? 1]);
    return out;
  }
  function resample(D, ds) {
    const acc = [0];
    for (let i = 1; i < D.length; i++) acc.push(acc[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1]));
    const L = acc[acc.length - 1] || 1e-6, n = Math.max(2, Math.min(600, Math.ceil(L / ds) + 1)), out = [];
    let j = 0;
    for (let i = 0; i < n; i++) {
      const s = L * i / (n - 1);
      while (j < D.length - 2 && acc[j + 1] < s) j++;
      const u = clamp((s - acc[j]) / ((acc[j + 1] - acc[j]) || 1e-6));
      out.push([lerp(D[j][0], D[j + 1][0], u), lerp(D[j][1], D[j + 1][1], u), lerp(D[j][2], D[j + 1][2], u)]);
    }
    return { pts: out, len: L };
  }

  // Pressure profiles along the stroke (s = 0..1)
  const PROF = {
    brush: s => Math.min(1, .45 + s / .1 * .55) * Math.pow(1 - s * .9, .45),
    even: s => Math.min(1, .55 + s / .05 * .45) * Math.min(1, .5 + (1 - s) / .06 * .5),
    tip: s => Math.pow(Math.sin(Math.PI * clamp(s * .96 + .02)), .6),
    lens: s => Math.pow(Math.sin(Math.PI * clamp(s)), .75),
    nail: s => Math.pow(1 - s, .7) * Math.min(1, .7 + s * 6),
    press: s => Math.min(1, .3 + s / .15 * .7) * Math.min(1, (1 - s) / .12 * .8 + .2),
    rise: s => Math.min(1, .12 + s / .14 * .88) * Math.min(1, (1 - s) / .08 * .7 + .3),
    cone: s => Math.pow(1 - s, .55) * Math.min(1, s / .04 * .6 + .4),
  };

  let SEED = 1;
  // One stroke: centreline × pressure × width noise, plus bristles whose ink load drops along the stroke.
  // pts: [[x,y,(pressure)]]; o: {w, tone, dry, wet, prof, rough, nb, seed, darkDir, side, brWet, body, bristle}
  function mk(pts, o = {}) {
    const w = o.w ?? 4, seed = o.seed ?? (SEED = (SEED * 16807) % 2147483647);
    const ds = o.ds ?? Math.max(.25, w * .18);
    const { pts: P, len } = resample(densify(pts, o.per ?? 10), ds);
    const n = P.length, prof = typeof o.prof === 'function' ? o.prof : PROF[o.prof || 'brush'];
    const rough = o.rough ?? .12, ws = [], nx = [], ny = [];
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      ws.push(Math.max(w * .04, w * prof(s) * P[i][2] * (1 + rough * (vnoise(seed * .013 + s * len / (w * 1.3 + 1)) * 2 - 1))));
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      nx.push(-dy / L); ny.push(dx / L);
    }
    const dry = o.dry ?? .25;
    let side = o.side || 0;
    if (o.darkDir) { // loaded stroke: the dark side faces darkDir
      let ax = 0, ay = 0; for (let i = 0; i < n; i++) { ax += nx[i]; ay += ny[i]; }
      side = Math.abs(o.side || 1) * Math.sign(ax * o.darkDir[0] + ay * o.darkDir[1] || 1);
    }
    const nb = o.nb ?? Math.round(clamp(w * 1.1, 4, 56));
    const R = mulberry(seed), br = [];
    for (let j = 0; j < nb; j++) {
      const off = (j + .5) / nb - .5 + (R() - .5) * .6 / nb, edge = Math.abs(off) * 2;
      br.push({
        off, bw: w / nb * (1.0 + R() * 1.1), a: .55 + R() * .45, ph: R() * 1000,
        load: 1 - dry * (.15 + .85 * edge) * (.5 + R() * .7),
        gs: .5 + R() * 1.6, end: 1 - R() * dry * .35,
      });
    }
    return { P, n, len, ws, nx, ny, w, tone: o.tone ?? TONE.nong, dry, wet: o.wet ?? 0, br, seed,
      fade: o.fade ?? dry * .55, bodyK: o.body ?? 1, brK: o.bristle ?? 1, side, brWet: !!o.brWet };
  }

  // Draw a stroke into L = {wet, dry} (2D contexts). p = how far (0..1), am = overall opacity
  function draw(L, s, p = 1, am = 1) {
    if (p <= 0 || am <= 0) return;
    p = clamp(p);
    const { P, n, ws, nx, ny } = s, m = (n - 1) * p, k = Math.floor(m), f = m - k;
    const cnt = f > .001 && k < n - 1 ? k + 2 : k + 1;
    const X = i => i <= k ? P[i][0] : lerp(P[k][0], P[k + 1][0], f), Y = i => i <= k ? P[i][1] : lerp(P[k][1], P[k + 1][1], f);
    const WW = i => ws[Math.min(i, n - 1)] * (p < 1 && i >= cnt - 2 ? .75 : 1);
    // Ink body
    const bodyA = s.tone * Math.pow(1 - s.dry, 1.6) * s.bodyK * am;
    if (bodyA > .004) {
      const path = new Path2D();
      for (let i = 0; i < cnt; i++) { const j = Math.min(i, n - 1), hw = WW(i) / 2; const x = X(i) + nx[j] * hw, y = Y(i) + ny[j] * hw; i ? path.lineTo(x, y) : path.moveTo(x, y); }
      for (let i = cnt - 1; i >= 0; i--) { const j = Math.min(i, n - 1), hw = WW(i) / 2; path.lineTo(X(i) - nx[j] * hw, Y(i) - ny[j] * hw); }
      path.closePath();
      const g = (c, a) => {
        if (!c || a <= .003) return;
        const gr = c.createLinearGradient(P[0][0], P[0][1], P[n - 1][0], P[n - 1][1]);
        gr.addColorStop(0, `rgba(0,0,0,${clamp(a)})`); gr.addColorStop(1, `rgba(0,0,0,${clamp(a * (1 - s.fade))})`);
        c.fillStyle = gr; c.fill(path);
      };
      if (s.wet > 0) g(L.wet, bodyA * s.wet);
      if (s.wet < 1) g(L.dry, bodyA * (1 - s.wet) * .8);
    }
    // Bristles: the ink load drops along the stroke and breaks on long-scale noise (flying white 飞白)
    const c = s.brWet ? L.wet : L.dry; if (!c || s.brK <= 0) return;
    const brA = s.tone * am * s.brK * (s.brWet ? 1 : (s.wet > .6 ? .12 : 1));
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#000';
    const dsl = s.len / (n - 1);
    for (const b of s.br) {
      const e = Math.min(m, (n - 1) * b.end), kk = Math.floor(e); if (kk < 1) continue;
      const lat = s.side ? lerp(1 - Math.abs(s.side), 1, clamp(b.off * Math.sign(s.side) * 1.6 + .5)) : 1;
      c.globalAlpha = clamp(brA * b.a * lat);
      c.lineWidth = b.bw;
      c.beginPath(); let on = false;
      const gsc = Math.max(6, s.w * 1.4) * b.gs;
      for (let i = 0; i <= kk; i++) {
        const u = i / (n - 1), sl = i * dsl;
        const ink = b.load - s.dry * (.08 + 1.15 * Math.pow(u, 1.25));
        const v = ink + (vnoise(b.ph + sl / gsc) - .5) * .9 * s.dry + (vnoise(b.ph * 1.7 + sl / (gsc * .18)) - .5) * .25 * s.dry;
        if (v > .42 * s.dry + .02) {
          const hw = ws[i] * (b.off + (vnoise(b.ph * 3 + sl / (gsc * 2)) - .5) * .07), x = P[i][0] + nx[i] * hw, y = P[i][1] + ny[i] * hw;
          on ? c.lineTo(x, y) : c.moveTo(x, y); on = true;
        } else on = false;
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  // Ink dot (moss dots 苔点, spatter): a small irregular blob
  function blot(c, x, y, r, a, rot = 0, sq = 1, seed = 0) {
    if (a <= .003 || r <= .05) return;
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, sq);
    c.globalAlpha = clamp(a); c.fillStyle = '#000';
    c.beginPath();
    const N = 18, ph = seed * 7.13 + x * .01;
    for (let i = 0; i <= N; i++) {
      const t = i / N * Math.PI * 2, rr = r * (.78 + .44 * vnoise(ph + i * .9) + .12 * Math.sin(t * 3 + ph));
      i ? c.lineTo(Math.cos(t) * rr, Math.sin(t) * rr) : c.moveTo(Math.cos(t) * rr, Math.sin(t) * rr);
    }
    c.fill();
    c.restore(); c.globalAlpha = 1;
  }

  // Ink mass: a soft polygon with jittered edges and an optional gradient g = [x0,y0,x1,y1,a0,a1]. Never a flat fill.
  function mass(c, poly, a, jit = 0, seed = 0, g = null) {
    if (a <= .003) return;
    const pts = [], N = poly.length;
    for (let i = 0; i < N; i++) {
      const p = poly[i], q = poly[(i + 1) % N], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const k = jit ? Math.max(1, Math.min(24, Math.round(L / Math.max(2, jit * 2.5)))) : 1;
      const nx = -(q[1] - p[1]) / (L || 1), ny = (q[0] - p[0]) / (L || 1);
      for (let j = 0; j < k; j++) {
        const u = j / k, d = jit ? (vnoise(seed * 3.1 + i * 5.3 + u * k * .8) - .5) * jit * 2 : 0;
        pts.push([lerp(p[0], q[0], u) + nx * d, lerp(p[1], q[1], u) + ny * d]);
      }
    }
    c.globalAlpha = 1;
    if (g) {
      const gr = c.createLinearGradient(g[0], g[1], g[2], g[3]);
      gr.addColorStop(0, `rgba(0,0,0,${clamp(a * g[4])})`); gr.addColorStop(1, `rgba(0,0,0,${clamp(a * g[5])})`);
      c.fillStyle = gr;
    } else c.fillStyle = `rgba(0,0,0,${clamp(a)})`;
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill();
  }

  /* ── Landscape (山水) ───────────────────────────── */
  // Ridge line: sharp peaks + fractal undulation. peaks: [[x, h, w]]
  function ridgeFn(peaks, base, seed = 1, rough = 18) {
    return x => {
      let y = 0;
      for (const [px, h, w] of peaks) { const d = Math.abs(x - px) / w; y = Math.max(y, h * Math.exp(-Math.pow(d, 1.7)) * (1 - .12 * Math.exp(-d * d * 30))); }
      const n = (fbm(x * .004 + seed) - .5) * rough + (vnoise(x * .018 + seed * 3) - .5) * rough * .45 + (vnoise(x * .07 + seed * 5) - .5) * rough * .12;
      return base - y * (1 + (vnoise(x * .01 + seed) - .5) * .25) - n;
    };
  }

  // Mountain mass, per pixel: a dark band under the ridge fading downward, its foot cut by mist bands. Returns a canvas.
  function mountainLayer(o) {
    const W = o.W, H = o.H, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), img = c.createImageData(W, H), D = img.data;
    const sd = o.seed || 1, depth = o.depth, rimW = o.rimW || 16, ts = o.texScale || 1;
    for (let x = 0; x < W; x++) {
      const r = o.ridge(x), y0 = Math.max(0, Math.floor(r));
      const colK = .8 + .4 * vn2(x * .012 / ts + sd, 3.3);
      const xm = o.xmask ? o.xmask(x) : 1; if (xm <= 0) continue;
      for (let y = y0; y < Math.min(H, r + depth); y++) {
        const d = y - r; if (d < -1) continue;
        const cover = d < 0 ? 1 + d : 1;
        const f = Math.pow(1 - d / depth, 1.6);
        const tex = .7 + .6 * fbm2(x * .018 / ts + sd, y * .03 / ts);
        const mist = o.mist ? clamp(1 - o.mist * Math.max(0, fbm2(x * .0025 / ts + sd * 2, y * .012 / ts) - .38) * 3.2) : 1;
        const a = o.tone * (f * .6 * tex + Math.exp(-d / rimW) * (o.rim ?? .7) * colK) * mist * cover * xm;
        D[(y * W + x) * 4 + 3] = Math.min(255, a * 255);
      }
    }
    c.putImageData(img, 0, 0);
    return cv;
  }

  // Hemp-fibre texture strokes (披麻皴) + moss dots (苔点) over a mountain mass
  function cun(L, o) {
    const R = mulberry(o.seed || 1), k = o.k || 1;
    const nC = Math.round((o.x1 - o.x0) / (100 * k) * (o.cun ?? 1.2));
    for (let i = 0; i < nC; i++) {
      const x = lerp(o.x0 + 20 * k, o.x1 - 20 * k, R()), y = o.ridge(x) + (4 + R() * 30) * k;
      const sl = (o.ridge(x + 8) - o.ridge(x - 8)) / 16;
      const len = (25 + R() * 60) * k, dx = clamp(sl * len * .8, -len * .7, len * .7);
      const pts = [[x, y], [x + dx * .45 + (R() - .5) * 6 * k, y + len * .5], [x + dx * .8, y + len]];
      draw(L, mk(pts, { w: (7 + R() * 9) * k, tone: o.tone * (1.3 + R() * .8), darkDir: [-1, 0], side: .7, brWet: true, body: .25, dry: .6 + R() * .2, wet: .8, prof: 'tip', seed: (o.seed || 1) * 1000 + i }), 1, .75);
    }
    const nM = Math.round((o.x1 - o.x0) / (100 * k) * (o.moss ?? 1.5));
    for (let i = 0; i < nM; i++) {
      const x = lerp(o.x0 + 10 * k, o.x1 - 10 * k, R()), y = o.ridge(x) + R() * 8 * k;
      for (let j = 0; j < 3; j++) blot(L.wet, x + (R() - .5) * 14 * k, y + R() * 5 * k, (1.2 + R() * 2.2) * k, clamp(o.tone * 3), R() * 3, .6 + R() * .3, (o.seed || 1) + i * 3 + j);
    }
  }

  // Cliff rock: outline (勾) → axe-cut texture (皴) → shadow wash (染) → moss dots (点). flip = -1 faces left
  function cliff(L, x, y, s, seed = 3, flip = 1) {
    const R = mulberry(seed);
    const T = p => [x + p[0] * s * flip, y + p[1] * s];
    const top = [[-40, 3], [0, -1], [45, 1], [90, -2], [128, 1], [152, 4]];
    const face = [[152, 4], [172, 22], [167, 62], [188, 98], [183, 142], [204, 192], [214, 262]];
    const facets = [[[112, 4], [132, 42], [127, 92], [148, 150], [152, 240]], [[62, 3], [80, 52], [74, 120], [94, 210]], [[18, 2], [30, 60], [26, 150]]];
    mass(L.wet, [...top, ...face.slice(1), [70, 262], [10, 150], [-25, 40]].map(T), .2, 2 * s, seed, [0, y, 0, y + 250 * s, 1.2, .05]);
    [face, ...facets].forEach((f, i) => draw(L, mk(f.map(p => [p[0] - 12, p[1] + 4]).map(T), { w: (i === 0 ? 34 : 22) * s, tone: i === 0 ? .55 : .35, darkDir: [flip, 0], side: .85, brWet: true, body: .3, dry: .55, wet: .9, prof: 'rise', seed: seed * 5 + i }), 1, .9));
    const outline = (pts, w, sd) => { for (let i = 0; i < pts.length - 1; i += 2) draw(L, mk(pts.slice(i, i + 3).map((p, j) => [...T(p), j === 1 ? 1.2 : .7]), { w: w * s, tone: .92, dry: .5, wet: .25, prof: 'brush', seed: sd + i })); };
    outline(top, 4.2, seed * 13); outline(face, 4.6, seed * 17);
    facets.forEach((f, i) => draw(L, mk(f.slice(0, 3 + (i === 0 ? 1 : 0)).map(T), { w: (3 - i * .6) * s, tone: .85, dry: .6, wet: .2, prof: 'tip', seed: seed * 23 + i })));
    for (const f of [face, ...facets]) {
      for (let i = 0; i < 6; i++) {
        const u = R() * .75, k = Math.floor(u * (f.length - 1)), fr = u * (f.length - 1) - k;
        const px = lerp(f[k][0], f[k + 1][0], fr) - 4 - R() * 10, py = lerp(f[k][1], f[k + 1][1], fr) + 4;
        const len = 16 + R() * 22;
        draw(L, mk([[px, py], [px - len * .35, py + len * .5], [px - len * .5, py + len]].map(T), { w: (7 + R() * 7) * s, tone: .75, dry: .6, wet: .4, prof: 'nail', seed: seed * 50 + i + f.length * 7 }), 1, clamp(1.3 - py / 200));
      }
    }
    for (let c = 0; c < 5; c++) {
      const cx = R() * 150;
      for (let i = 0; i < 4; i++) { const p = T([cx + (R() - .5) * 16, -1 + R() * 4]); blot(L.wet, p[0], p[1], (1.2 + R() * 2) * s, .85, R() * 3, .6, c * 10 + i + seed); }
    }
  }

  // Pine: a bent old trunk + fan-shaped needle clusters
  function pine(L, x, y, s, seed = 5, flip = 1) {
    const R = mulberry(seed);
    const trunk = [[0, 0], [-6, -40], [4, -90], [-10, -140], [10, -185], [40, -215], [80, -226]];
    const T = p => [x + p[0] * s * flip, y + p[1] * s];
    draw(L, mk(trunk.map(T), { w: 14 * s, tone: .75, darkDir: [flip, 0], side: .8, brWet: true, body: .3, dry: .6, wet: .8, prof: 'press', seed: seed * 11 }));
    for (let i = 0; i < 9; i++) {
      const u = .1 + R() * .8, k = Math.floor(u * (trunk.length - 1)), f = u * (trunk.length - 1) - k;
      const p = [lerp(trunk[k][0], trunk[k + 1][0], f), lerp(trunk[k][1], trunk[k + 1][1], f)];
      draw(L, mk([T([p[0] - 5, p[1]]), T([p[0] + 3, p[1] + 3])], { w: 2.2 * s, tone: .85, dry: .5, prof: 'lens', seed: seed * 90 + i }));
    }
    const branches = [[[4, -90], [-40, -110], [-80, -112]], [[-10, -140], [-50, -160], [-70, -175]], [[10, -185], [50, -190], [90, -186]], [[40, -215], [70, -240], [110, -245]], [[80, -226], [120, -220], [150, -228]]];
    branches.forEach((b, i) => draw(L, mk(b.map(T), { w: 5 * s, tone: .8, dry: .55, wet: .3, prof: 'tip', seed: seed * 20 + i })));
    const clusters = [[-80, -114, 1], [-70, -178, .9], [-35, -165, .8], [90, -190, 1], [55, -196, .8], [110, -248, 1.1], [150, -232, .9], [75, -244, .8], [120, -222, .7], [-45, -112, .7]];
    clusters.forEach(([cx, cy, k], i) => {
      for (let layer = 0; layer < 2; layer++) {
        const n = 11, spread = 1.35, rr = (layer ? 22 : 28) * k;
        for (let j = 0; j < n; j++) {
          const a = -Math.PI / 2 + (j / (n - 1) - .5) * spread * 2 + (layer ? .12 : 0);
          const c0 = T([cx, cy + (layer ? 4 : 0)]);
          const c1 = [c0[0] + Math.cos(a) * rr * s, c0[1] + Math.sin(a) * rr * s * .55 + rr * s * .18];
          draw(L, mk([c0, c1], { w: 2.1 * s, tone: layer ? .9 : .7, dry: .35, wet: .35, prof: 'tip', seed: seed * 1000 + i * 40 + layer * 20 + j }));
        }
        const c0 = T([cx, cy + 6]);
        blot(L.wet, c0[0], c0[1], 16 * k * s, .18, 0, .35, i);
      }
    });
  }

  // Reed: a long thin curved stem, a few leaves and a plume
  function reed(L, x, y, h, s, seed = 9, bend = 0, tone = .8) {
    const R = mulberry(seed);
    const top = [x + bend * h * .35, y - h];
    draw(L, mk([[x, y], [x + bend * h * .1, y - h * .5], top], { w: 2.4 * s, tone, dry: .35, wet: .3, prof: 'tip', seed: seed * 3 }));
    for (let i = 0; i < 3; i++) {
      const u = .25 + i * .2 + R() * .08, px = x + bend * h * .1 * u * 2, py = y - h * u;
      const dir = R() < .5 ? -1 : 1, L2 = h * (.3 + R() * .25);
      draw(L, mk([[px, py], [px + dir * L2 * .45, py - L2 * .35], [px + dir * L2 * .9 + bend * 10 * s, py - L2 * .1]], { w: 5 * s, tone: tone * .9, dry: .4, wet: .4, prof: 'lens', seed: seed * 10 + i }));
    }
    draw(L, mk([top, [top[0] + bend * 14 * s + 6 * s, top[1] - 4 * s], [top[0] + bend * 26 * s + 14 * s, top[1] + 8 * s]], { w: 6 * s, tone: tone * .7, dry: .7, wet: .3, prof: 'lens', seed: seed * 17 }));
  }

  // Ink ring on water: a perspective ellipse in one stroke, heavy at the start, with a small gap left open
  function ripple(L, x, y, r, a, seed = 1, sq = .2, w = 3) {
    if (a <= .01 || r < 1) return;
    const n = 28, ph = (seed * 1.7) % 6.28, pts = [];
    for (let i = 0; i <= n; i++) { const t = ph + i / n * Math.PI * 1.86; pts.push([x + Math.cos(t) * r, y + Math.sin(t) * r * sq]); }
    draw(L, mk(pts, { w, tone: .75, dry: .55, wet: .45, prof: 'brush', seed: seed * 7 }), 1, a);
  }

  /* ── Layers ────────────────────────────────────── */
  // A wet and a dry canvas (ink as black alpha). k = pixels per world unit.
  function layerSet(w, h, k = 1) {
    const mkc = () => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); return c; };
    const wetC = mkc(), dryC = mkc();
    const L = { wetC, dryC, wet: wetC.getContext('2d'), dry: dryC.getContext('2d'), w, h, k, cw: wetC.width, ch: wetC.height };
    L.clear = () => {
      for (const c of [L.wet, L.dry]) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, L.cw, L.ch); c.setTransform(k, 0, 0, k, 0, 0); }
    };
    L.clear();
    return L;
  }
  // Paint a mountain (ridge in world units) into the wet layer
  function mountain(L, ridge, o) {
    const k = L.k;
    const cv = mountainLayer({ W: L.cw, H: L.ch, ridge: x => ridge(x / k) * k, depth: o.depth * k, tone: o.tone, rim: o.rim,
      rimW: (o.rimW || 16) * k, mist: o.mist, seed: o.seed, texScale: k, xmask: o.xmask ? x => o.xmask(x / k) : null });
    L.wet.save(); L.wet.setTransform(1, 0, 0, 1, 0, 0); L.wet.drawImage(cv, 0, 0); L.wet.restore();
  }

  // 2D compositing for small canvases (bowl, breathing ring, thumbnails): the wet layer bleeds (blur), the dry one stays sharp.
  let tmpC = null;
  function compose2D(target, L, o = {}) {
    const W = L.cw, H = L.ch;
    if (!tmpC) tmpC = document.createElement('canvas');
    if (tmpC.width !== W || tmpC.height !== H) { tmpC.width = W; tmpC.height = H; }
    const t = tmpC.getContext('2d');
    t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.globalAlpha = 1; t.filter = 'none';
    t.clearRect(0, 0, W, H);
    const blur = o.blur ?? 1.2 * L.k;
    if (blur > 0) t.filter = `blur(${blur.toFixed(2)}px)`;
    t.drawImage(L.wetC, 0, 0);
    t.filter = 'none';
    t.drawImage(L.wetC, 0, 0);   // keep the core of wet strokes; the blur adds the halo
    t.drawImage(L.dryC, 0, 0);
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = `rgb(${o.color || INK_RGB})`; t.fillRect(0, 0, W, H);
    t.globalCompositeOperation = 'source-over';
    target.save(); target.setTransform(1, 0, 0, 1, 0, 0);
    target.globalAlpha = o.alpha ?? 1;
    target.drawImage(tmpC, 0, 0, target.canvas.width, target.canvas.height);
    target.restore();
  }

  /* ── Rice-paper compositor (WebGL2) ────────────── */
  const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0,1); }`;
  const FS = `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D wA, dA, wB, dB, fx;
uniform vec2 res;
uniform float grain;           // render pixels per CSS pixel (paper and noise stay anchored to the page)
uniform float bleed, rim;      // wet-ink bleed radius (render px) and edge pigment accumulation
uniform vec4 trans;            // ink-bloom transition to picture B: cx, cy, R (render px), on
uniform float inkK, mist, mistY, time;
// Palette of picture A [0] and picture B [1]. The defaults reproduce the plain ink-on-rice-paper look.
uniform vec3 skyT[2], skyM[2], skyB[2];   // paper colour: top, horizon, bottom (a coloured wash on the paper)
uniform float hz[2];                      // horizon height (0 = top, 1 = bottom)
uniform vec3 inkLo[2], inkHi[2];          // ink colour at low and at full density
uniform vec3 warmC[2], mistC[2];          // final tint; colour of the mist
uniform float warmK[2], vigK[2], mistT[2], raysK[2];
uniform vec4 spark[2];                    // stars / floating motes: strength, max height, drift (px/s), size (px)
uniform vec3 sparkC[2];
uniform vec4 gP[12];                      // 6 lights per palette: x, y, radius (render px), aspect (ry/rx)
uniform vec4 gC[12];                      // light colour, strength
uniform float gCore[12];                  // 0 = soft halo only … 1 = bright disc (moon, flame)
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0., w = .5; for(int i=0;i<5;i++){ a += w*vn(p); p = p*2.03 + 17.1; w *= .5; } return a; }
float fiber(vec2 p, float ang){ float c = cos(ang), s = sin(ang); vec2 q = vec2(c*p.x + s*p.y, -s*p.x + c*p.y);
  return smoothstep(.78, .95, vn(vec2(q.x*.018, q.y*.9))); }
// Paper: cloud mottling, long fibres, pulp flecks, grain that fades when the page is rendered small
vec3 paper(vec2 fc, vec3 paperCol){
  vec2 p = fc / grain;
  float fine = clamp(grain*1.2, 0., 1.);
  float cloud = fbm(p*.0028) - .5, cloud2 = fbm(p*.011 + 3.) - .5;
  float fb = fiber(p, .35) + fiber(p + 91., 2.1) * .8 + fiber(p*1.7 + 13., 1.2) * .6;
  float gr = vn(p*.9) - .5;
  vec3 c = paperCol * (1. + cloud*.07 + cloud2*.03*fine + gr*.035*fine);
  c += vec3(.018,.016,.012) * fb * fine;
  c -= vec3(.012,.014,.018) * smoothstep(.65,.9, vn(p*.05 + 7.)) * fine;
  return c;
}
const vec2 PD[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));
// Ink density of one picture: noisy bleed + edge pigment + granulation (wet), fibre jitter + paper tooth (dry)
float inkD(sampler2D W, sampler2D D, vec2 fc){
  vec2 p = fc / grain;
  float R = bleed;
  vec2 disp = vec2(fbm(p*.012), fbm(p*.012 + 31.)) - .5;
  vec2 feather = vec2(vn(p*.21), vn(p*.21 + 7.)) - .5;
  vec2 q = fc + disp * R * 1.1 + feather * R * .35;
  float a = 0., b = 0.;
  for (int i = 0; i < 12; i++) { a += texture(W, (q + PD[i]*R*.5) / res).a; b += texture(W, (q + PD[i]*R*1.35) / res).a; }
  a /= 12.; b /= 12.;
  float s0 = texture(W, q / res).a;
  float edge = max(0., a - b);
  float g1 = vn(p*.35), g2 = fbm(p*.06);
  float wet = mix(s0, a, .72) * (.86 + .22*g2) + edge * rim * (.8 + .5*g1) + b * .10;
  vec2 j = vec2(vn(p*.7), vn(p*.7 + 5.)) - .5;
  float dry = texture(D, (fc + j * 1.6 * grain) / res).a;
  float tooth = smoothstep(.62, .9, vn(p*.55 + 3.)) * .45;
  dry *= 1. - tooth * (1. - dry*.5);
  return clamp(1. - (1. - clamp(wet,0.,1.)) * (1. - clamp(dry,0.,1.)), 0., 1.);
}
// Colour one picture with its palette: paper wash, ink ramp (default: cool grey → warm black),
// coloured mist, lights (sun, moon, candles) with rays, stars or motes, vignette, warm tint
vec3 shade(int k, float D, float mistF, vec2 fc, vec2 p){
  float y = fc.y / res.y;
  vec3 sky = y < hz[k] ? mix(skyT[k], skyM[k], smoothstep(0., hz[k], y)) : mix(skyM[k], skyB[k], smoothstep(hz[k], 1., y));
  vec3 pc = paper(fc, sky);
  vec3 ic = mix(inkLo[k], inkHi[k], smoothstep(.0, .85, D));
  vec3 c = pc * mix(vec3(1.), ic, clamp(D*1.05, 0., 1.));
  if (mistT[k] > 0.) c = mix(c, mistC[k], clamp(mistF * mistT[k], 0., 1.));
  vec3 lit = vec3(0.);
  for (int i = 0; i < 6; i++) {
    vec4 P = gP[k*6 + i], C = gC[k*6 + i];
    if (C.a <= 0.) continue;
    vec2 d = fc - P.xy; d.y /= P.w;
    float r = length(d), R = P.z;
    float disc = smoothstep(R, R*.86, r);
    float halo = exp(-r / (R*1.6)) * .55 + exp(-r / (R*6.)) * .25;
    float g = mix(halo, disc + halo*.35, gCore[k*6 + i]);
    if (P.w > 1.5) {   // a reflection on water: only below the light's top end, broken into shimmering streaks
      g *= (.35 + 1.1 * vn(vec2(fc.x/grain*.05, fc.y/grain*.6 - time*.4))) * smoothstep(P.y - R*P.w*1.2, P.y - R*P.w*.5, fc.y);
    }
    lit += C.rgb * C.a * g;
  }
  if (raysK[k] > 0.) {   // slow rays of light from the first light (the sun)
    vec2 d = fc - gP[k*6].xy;
    float a = atan(d.y, d.x), r = length(d) / res.y;
    vec2 dir = vec2(cos(a + time*.004), sin(a + time*.004));   // periodic in the angle: no seam
    float ray = smoothstep(.5, .85, vn(dir * 4.5 + 3.)) * smoothstep(.02, .15, r) * exp(-r*1.6);
    lit += gC[k*6].rgb * ray * raysK[k];
  }
  if (spark[k].x > 0.) {   // stars (drift 0) or motes of light floating up
    vec2 q = p + vec2(0., time * spark[k].z);
    float S = 46.;
    vec2 cell = floor(q / S), f = fract(q / S);
    float h = h21(cell);
    vec2 pos = vec2(h21(cell + 3.1), h21(cell + 7.7)) * .8 + .1;
    float dd = length((f - pos) * S) / spark[k].w;
    float tw = .55 + .45 * sin(time * (.6 + h*1.5) + h*40.);
    float on = step(.8, h) * smoothstep(spark[k].y, spark[k].y - .12, y);
    lit += sparkC[k] * spark[k].x * on * tw * exp(-dd*dd) * (1. - clamp(D*1.4, 0., 1.));
  }
  c += lit * (1. - D*.65);
  vec2 uv = gl_FragCoord.xy / res - .5;
  c *= 1. - vigK[k] * dot(uv*vec2(1.,.9), uv*vec2(1.,.9)) * 1.2;
  c = mix(c, c * warmC[k], warmK[k]);
  return c;
}
void main(){
  vec2 fc = gl_FragCoord.xy; fc.y = res.y - fc.y;
  vec2 p = fc / grain;
  // Mist drifts slowly across the feet of the mountains
  float y = fc.y / res.y;
  float mb = smoothstep(mistY - .16, mistY, y) * (1. - smoothstep(mistY + .03, mistY + .22, y));
  float mn = smoothstep(.32, .72, fbm(vec2(p.x*.0022 + time*.006, p.y*.007)));
  float mistF = clamp(mist * mb * mn, 0., .92);
  // Live ink (rings on the water): a light bleed only
  float F = 0.;
  for (int i = 0; i < 4; i++) F += texture(fx, (fc + PD[i] * grain * 1.2) / res).a;
  F = mix(texture(fx, fc / res).a, F * .25, .5) * inkK;
  float D = inkD(wA, dA, fc) * inkK * (1. - mistF);
  D = 1. - (1. - D) * (1. - F);
  vec3 c = shade(0, D, mistF, fc, p);
  if (trans.w > .5) {
    // the new picture grows inside a spreading drop of ink, with its own palette
    float DB = inkD(wB, dB, fc) * inkK * (1. - mistF);
    DB = 1. - (1. - DB) * (1. - F);
    float d = length(fc - trans.xy) / grain, Rr = trans.z / grain;
    float n = fbm(p*.0028 + 2.)*.7 + fbm(p*.009 + 9.)*.2;
    float dn = d * (.72 + n);
    float m = 1. - smoothstep(Rr*.9, Rr, dn);
    float band = exp(-pow((dn - Rr*.95)/(Rr*.05 + 14.), 2.)) * .6 * smoothstep(0., 40., Rr) * (1. - smoothstep(res.x/grain*1.1, res.x/grain*1.5, Rr));
    c = mix(c, shade(1, DB, mistF, fc, p), m);
    c *= 1. - band * .38;
  }
  o = vec4(clamp(c, 0., 1.), 1.);
}`;

  function makeComp(canvas) {
    let gl = null;
    try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false }); } catch (_) { gl = null; }
    if (!gl) return null;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    let pr;
    try {
      pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    } catch (err) { console.warn('Ink compositor unavailable:', err); return null; }
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; const u = n => U[n] || (U[n] = gl.getUniformLocation(pr, n));
    const names = ['wA', 'dA', 'wB', 'dB', 'fx'];
    const tex = names.map((n, i) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.uniform1i(u(n), i); return t;
    });
    return {
      // slot: 0 wetA, 1 dryA, 2 wetB, 3 dryB, 4 fx
      upload(slot, cv) { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, tex[slot]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); },
      draw(o) {
        const W = canvas.width, H = canvas.height;
        gl.viewport(0, 0, W, H);
        gl.uniform2f(u('res'), W, H);
        gl.uniform1f(u('grain'), o.grain ?? 1);
        gl.uniform1f(u('bleed'), o.bleed ?? 3); gl.uniform1f(u('rim'), o.rim ?? .8);
        const tr = o.trans || [0, 0, 0, 0]; gl.uniform4f(u('trans'), tr[0], tr[1], tr[2], tr[3]);
        gl.uniform1f(u('inkK'), o.inkK ?? 1); gl.uniform1f(u('mist'), o.mist ?? 0); gl.uniform1f(u('mistY'), o.mistY ?? .6);
        gl.uniform1f(u('time'), o.time ?? 0);
        // palettes of picture A and B; lights in render px
        const A = palette(o.pal || o), B = palette(o.palB || o.pal || o);
        const v3 = k => [...A[k], ...B[k]], v1 = k => [A[k], B[k]];
        for (const k of ['skyT', 'skyM', 'skyB', 'inkLo', 'inkHi', 'warmC', 'mistC', 'sparkC']) gl.uniform3fv(u(k + '[0]'), v3(k));
        for (const [k, n] of [['hz', 'hz'], ['warm', 'warmK'], ['vig', 'vigK'], ['mistTint', 'mistT'], ['rays', 'raysK']]) gl.uniform1fv(u(n + '[0]'), [A[k], B[k]]);
        gl.uniform4fv(u('spark[0]'), v3('spark'));
        const gp = [], gc = [], gk = [];
        for (const P of [A, B]) for (let i = 0; i < 6; i++) {
          const l = P.lights[i];
          if (l) { gp.push(l.x, l.y, l.r, l.asp || 1); gc.push(l.col[0], l.col[1], l.col[2], l.str); gk.push(l.core || 0); }
          else { gp.push(0, 0, 1, 1); gc.push(0, 0, 0, 0); gk.push(0); }
        }
        gl.uniform4fv(u('gP[0]'), gp); gl.uniform4fv(u('gC[0]'), gc); gl.uniform1fv(u('gCore[0]'), gk);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }
  const PAPER = [242 / 255, 236 / 255, 222 / 255];   // #F2ECDE
  // Full palette with defaults: plain ink on rice paper (the mountain lake look)
  function palette(o) {
    const pc = o.paperCol || PAPER;
    return {
      skyT: o.skyT || pc, skyM: o.skyM || pc, skyB: o.skyB || pc, hz: o.hz ?? .6,
      inkLo: o.inkLo || [.52, .55, .58], inkHi: o.inkHi || [.075, .068, .062],
      warm: o.warm ?? .45, warmC: o.warmC || [1.02, .99, .94], vig: o.vig ?? .18,
      mistC: o.mistC || pc, mistTint: o.mistTint || 0, rays: o.rays || 0,
      spark: o.spark || [0, 0, 0, 1], sparkC: o.sparkC || [1, 1, 1], lights: o.lights || [],
    };
  }

  /* ── Vermilion seal (白文: the lines are carved out and print paper-white) ── */
  // glyph: 'play' | 'pause' | 'bowl'. Returns a canvas of size px.
  function seal(px, glyph, seed = 3) {
    const cv = document.createElement('canvas'); cv.width = cv.height = px;
    const c = cv.getContext('2d'), m = px * .04, S = px - 2 * m, jit = S * .02;
    c.translate(m, m);
    c.beginPath();
    for (let i = 0; i < 28; i++) {
      const t = i / 28 * 4, side = Math.floor(t), u = t - side;
      let x, y;
      if (side === 0) { x = u * S; y = 0; } else if (side === 1) { x = S; y = u * S; } else if (side === 2) { x = S - u * S; y = S; } else { x = 0; y = S - u * S; }
      x += (vnoise(seed + i * 1.3) - .5) * jit * 2; y += (vnoise(seed + 40 + i * 1.3) - .5) * jit * 2;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.closePath(); c.fillStyle = `rgb(${VERM.join(',')})`; c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.strokeStyle = '#000'; c.fillStyle = '#000'; c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = S * .085;
    const P = (pts, close) => {
      c.beginPath();
      pts.forEach(([a, b], i) => { const X = a * S + (vnoise(seed + i * 2.1 + a * 9) - .5) * jit, Y = b * S + (vnoise(seed + 7 + i * 2.1 + b * 9) - .5) * jit; i ? c.lineTo(X, Y) : c.moveTo(X, Y); });
      if (close) c.closePath(); c.stroke();
    };
    if (glyph === 'play') P([[.36, .25], [.36, .75], [.76, .5]], true);
    else if (glyph === 'pause') { P([[.37, .26], [.37, .74]]); P([[.63, .26], [.63, .74]]); }
    else if (glyph === 'bowl') {
      c.lineWidth = S * .075;
      P([[.14, .44], [.32, .4], [.5, .39], [.68, .4], [.86, .44]]);          // rim
      P([[0.83,0.45],[0.814,0.552],[0.767,0.644],[0.694,0.717],[0.602,0.764],[0.5,0.78],[0.398,0.764],[0.306,0.717],[0.233,0.644],[0.186,0.552],[0.17,0.45]]); // body
      P([[.6, .27], [.84, .14]]);                                              // mallet
    }
    // Uneven seal paste: small white specks
    for (let i = 0; i < 60; i++) {
      const a = vnoise(seed + i * 3.7), b = vnoise(seed + 91 + i * 2.9);
      c.globalAlpha = .5 + .5 * vnoise(i * 1.1);
      c.beginPath(); c.arc(a * S, b * S, S * (.004 + .012 * vnoise(i * 5.3)), 0, 7); c.fill();
    }
    return cv;
  }

  global.Ink = {
    clamp, lerp, mulberry, vnoise, TONE, VERM, INK_RGB, PAPER, palette,
    mk, draw, blot, mass, ridgeFn, mountain, cun, cliff, pine, reed, ripple,
    layerSet, compose2D, makeComp, seal,
  };
})(window);
