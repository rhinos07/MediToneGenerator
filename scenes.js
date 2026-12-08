/* ═══════════════════════════════════════════════════════════════
   MEDITONE — ink-wash scenes and painted UI (window.InkScenes)
   Uses the brush engine in ink.js. Every mark on the page is a brush
   stroke on rice paper: three landscapes, the singing bowl, the
   breathing ring (ensō), the UI underlines and the play seal.
═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";
  const I = global.Ink;
  const { clamp, lerp, mulberry, mk, draw, blot, mass, ridgeFn, mountain, cun, cliff, pine, reed, ripple } = I;

  /* Water: everything below the shore is cleared, the ink above is mirrored into it
     (foreshortened, pale, broken by thin horizontal gaps) and the shore gets one dry line. */
  function reflect(L, W, H, shoreY, seed) {
    const k = L.k, cw = L.cw, ch = L.ch, ys = Math.round(shoreY * k), s = .78, R = mulberry(seed);
    const src = document.createElement('canvas'); src.width = cw; src.height = ys;
    const sg = src.getContext('2d'); sg.drawImage(L.wetC, 0, 0); sg.drawImage(L.dryC, 0, 0);
    for (const c of [L.wet, L.dry]) {
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-out';
      const g = c.createLinearGradient(0, ys - 3 * k, 0, ys + 6 * k);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
      c.fillStyle = g; c.fillRect(0, ys - 3 * k, cw, ch); c.restore();
    }
    const c = L.wet;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = .46; c.translate(0, ys + s * ys); c.scale(1, -s); c.drawImage(src, 0, 0);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out';
    // the reflection fades with depth and is broken by the movement of the water
    const f = c.createLinearGradient(0, ys, 0, ys + s * ys * .8);
    f.addColorStop(0, 'rgba(0,0,0,.05)'); f.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = f; c.fillRect(0, ys, cw, ch);
    for (let i = 0; i < 70; i++) {
      const y = ys + Math.pow(R(), 1.3) * (ch - ys), x = R() * cw, len = (40 + R() * 260) * k, th = (.6 + R() * 1.6) * k * (1 + (y - ys) / (ch - ys));
      c.globalAlpha = .45 + R() * .5; c.fillRect(x - len / 2, y, len, th);
    }
    c.restore();
    // shore: one dry, broken line
    draw(L, mk([[-10, shoreY + 1], [W * .3, shoreY - 1], [W * .62, shoreY + 1.5], [W * 1.01, shoreY]], { w: 2.4 * Math.max(.5, Math.min(W, H) / 900), tone: .5, dry: .8, wet: .15, prof: 'even', seed: seed + 1 }));
  }

  /* ── The three paintings ───────────────────────────
     Each paints into L (wet + dry layers, world units = CSS px) and returns
     where its water is (for ink rings) and where its mist lies.
     The centre column stays empty paper (留白): that is where the UI lives. */
  const PAINT = {
    // Mountain lake: far range in mist, a near range with hemp-fibre texture, a cliff with a pine leaning over blank water
    lake(L, W, H) {
      const u = Math.max(.5, Math.min(W, H) / 900), R = mulberry(11);
      const far = ridgeFn([[W * .07, H * .16, W * .09], [W * .23, H * .1, W * .08], [W * .5, H * .035, W * .12], [W * .72, H * .12, W * .09], [W * .92, H * .19, W * .1]], H * .47, 3, 14 * u);
      mountain(L, far, { depth: H * .2, tone: .3, rim: .5, rimW: 14 * u, mist: 1.1, seed: 3 });
      const near = ridgeFn([[W * .02, H * .28, W * .07], [W * .14, H * .21, W * .08], [W * .29, H * .07, W * .07]], H * .6, 7, 18 * u);
      const xm = x => clamp((W * .42 - x) / (W * .12));
      mountain(L, near, { depth: H * .24, tone: .6, rim: .8, rimW: 16 * u, mist: .7, seed: 7, xmask: xm });
      cun(L, { ridge: near, x0: 0, x1: W * .17, tone: .22, seed: 7, k: u, cun: 1.4, moss: .7 });
      // cliff and pine on the right, leaning over the water
      const s = Math.min(u * 1.05, W / 1000);
      cliff(L, W * 1.03, H * .6, s, 5, -1);
      pine(L, W * 1.03 - 70 * s, H * .6 + 2 * s, s * .85, 6, -1);
      // the lake: shore line, the mountains mirrored in the water
      reflect(L, W, H, H * .615, 17);
      // a few faint dry streaks move the water
      for (let i = 0; i < 5; i++) {
        const y = H * (.68 + i * .055), x0 = W * (.04 + R() * .08), len = W * (.12 + R() * .12);
        draw(L, mk([[x0, y], [x0 + len * .5, y + (R() - .5) * 3], [x0 + len, y]], { w: 3 * u, tone: .3, dry: .85, wet: .1, prof: 'even', seed: 300 + i }));
      }
      // reeds in the lower left corner
      for (let i = 0; i < 7; i++) reed(L, W * .03 + i * W * .016 + R() * 10, H * 1.01, H * (.15 + R() * .14), u, 40 + i, -.1 + R() * .35, .75 + R() * .15);
      return { water: { x0: .18, x1: .82, y0: .64, y1: .95 }, mistY: .58, lights: [] };
    },

    // Pine grove: two old pines frame the page, far hills dissolve into a wide mist
    grove(L, W, H) {
      const u = Math.max(.5, Math.min(W, H) / 900), R = mulberry(21);
      const far = ridgeFn([[W * .12, H * .1, W * .12], [W * .4, H * .06, W * .1], [W * .62, H * .09, W * .1], [W * .88, H * .13, W * .12]], H * .55, 9, 12 * u);
      mountain(L, far, { depth: H * .16, tone: .22, rim: .4, rimW: 12 * u, mist: 1.3, seed: 9 });
      const s = Math.min(H * .78 / 250, W * .42 / 230);
      pine(L, W * .06, H * 1.0, s, 12, 1);
      pine(L, W * .96, H * .98, s * .72, 13, -1);
      // a low bank with moss dots and grass
      const bank = ridgeFn([[W * .1, H * .05, W * .18], [W * .9, H * .04, W * .15]], H * .97, 4, 6 * u);
      mountain(L, bank, { depth: H * .1, tone: .5, rim: .8, rimW: 10 * u, mist: .4, seed: 4 });
      cun(L, { ridge: bank, x0: 0, x1: W * .3, tone: .2, seed: 4, k: u, cun: .6, moss: 2.2 });
      cun(L, { ridge: bank, x0: W * .7, x1: W, tone: .2, seed: 8, k: u, cun: .6, moss: 2.2 });
      for (let i = 0; i < 5; i++) reed(L, W * .84 + i * W * .02 + R() * 8, H * 1.01, H * (.1 + R() * .1), u, 60 + i, -.25 + R() * .3, .7);
      // the sun stands low in the gap between the pines
      return { water: null, mistY: .66, lights: [{ kind: 'sun', x: W * .7, y: H * .3, r: 60 * u, core: .25, col: [1, .84, .52], str: .42 }] };
    },

    // Moon night: the moon is the paper left blank inside a wash (烘云托月), its road on the water is blank between dry streaks
    night(L, W, H) {
      const u = Math.max(.5, Math.min(W, H) / 900), R = mulberry(31);
      // the moon stands upper right; on a narrow portrait screen upper left, clear of the bowl and its mallet
      const port = W < H * .8, mx = W * (port ? .14 : .78), my = H * (port ? .175 : .2), mr = 46 * u;
      mass(L.wet, [[-30, -30], [W + 30, -30], [W + 30, H * .6], [W * .5, H * .56], [-30, H * .62]], 1, 30 * u, 11, [0, 0, 0, H * .62, .34, 0]);
      const c = L.wet;
      c.save();
      c.globalCompositeOperation = 'destination-out';
      let g = c.createRadialGradient(mx, my, mr * .9, mx, my, mr * 1.04);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(mx, my, mr * 1.1, 0, 7); c.fill();
      c.globalCompositeOperation = 'source-over';
      g = c.createRadialGradient(mx, my, mr * 1.02, mx, my, mr * 2.6);
      g.addColorStop(0, 'rgba(0,0,0,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(mx, my, mr * 2.7, 0, 7); c.fill();
      c.restore();
      const hills = ridgeFn([[W * .1, H * .1, W * .1], [W * .3, H * .06, W * .09], [W * .66, H * .05, W * .1], [W * .9, H * .11, W * .1]], H * .62, 13, 12 * u);
      mountain(L, hills, { depth: H * .12, tone: .5, rim: .7, rimW: 12 * u, mist: 1, seed: 13 });
      // the moon's road: dry streaks on both sides of a blank path
      for (let i = 0; i < 9; i++) {
        const y = H * (.67 + i * .028), gap = mr * (1.1 - i * .05) * (.8 + R() * .4);
        const lenL = W * (.06 + R() * .1), lenR = W * (.04 + R() * .08);
        draw(L, mk([[mx - gap - lenL, y], [mx - gap, y + (R() - .5) * 2]], { w: 2.6 * u, tone: .35, dry: .85, wet: .1, prof: 'even', seed: 500 + i }));
        draw(L, mk([[mx + gap, y], [mx + gap + lenR, y + (R() - .5) * 2]], { w: 2.6 * u, tone: .35, dry: .85, wet: .1, prof: 'even', seed: 600 + i }));
      }
      for (let i = 0; i < 6; i++) reed(L, W * .02 + i * W * .017 + R() * 8, H * 1.01, H * (.12 + R() * .12), u, 80 + i, -.05 + R() * .3, .8);
      for (let i = 0; i < 4; i++) reed(L, W * .9 + i * W * .02 + R() * 8, H * 1.01, H * (.1 + R() * .08), u, 90 + i, -.3 + R() * .2, .7);
      // three small lanterns float on the water: a loaded stroke as the boat, the flame is a light
      const lanterns = [[W * .17, H * .86, 1], [W * .23, H * .905, .8], [W * .855, H * .885, .9]];
      const lights = [
        { kind: 'moon', x: mx, y: my, r: mr, core: 1, col: [1, .94, .8], str: .9 },
        { kind: 'road', x: mx, y: H * .79, r: W * .035, asp: 3.2, core: 0, col: [.95, .84, .6], str: .3 },
      ];
      lanterns.forEach(([x, y, z], i) => {
        draw(L, mk([[x - 11 * u * z, y], [x, y + 3 * u * z], [x + 11 * u * z, y]], { w: 5 * u * z, tone: .85, dry: .3, wet: .5, prof: 'even', seed: 700 + i }));
        lights.push({ kind: 'candle', x, y: y - 6 * u * z, r: 4.5 * u * z, core: .8, col: [1, .7, .36], str: .95 * z, ph: i * 2.1 });
      });
      return { water: { x0: .1, x1: .9, y0: .66, y1: .94 }, mistY: .64, lights };
    },
  };

  /* ── Colour of each painting. The lake keeps the defaults: ink on rice paper.
     The grove is painted in green ink on a golden wash with a low sun; the night in
     indigo ink on violet with the moon and lanterns. Colours are linear 0..1 RGB. ── */
  const PAL = {
    lake: {},
    grove: {
      skyT: [.84, .84, .68], skyM: [.97, .85, .6], skyB: [.82, .8, .6], hz: .6,
      inkLo: [.36, .48, .4], inkHi: [.06, .11, .07], warm: .5, warmC: [1.03, .99, .9], vig: .22,
      mistC: [.99, .92, .74], mistTint: .55, rays: .13, spark: [.55, .95, 9, 2.2], sparkC: [1, .88, .6],
    },
    night: {
      skyT: [.08, .08, .19], skyM: [.27, .21, .4], skyB: [.07, .06, .13], hz: .62,
      inkLo: [.32, .3, .52], inkHi: [.02, .02, .05], warm: .2, warmC: [1.02, 1, .97], vig: .3,
      mistC: [.5, .47, .68], mistTint: .35, spark: [.9, .5, 0, 1.3], sparkC: [.95, .93, 1],
    },
  };
  // Lights follow the session: the sun with the light; candles burn brighter when it is darker, and flicker
  function liveLights(list, light, t, k) {
    return (list || []).map(l => {
      let str = l.str;
      if (l.kind === 'sun') str *= .45 + .55 * light;
      if (l.kind === 'candle') str *= (.75 + .4 * (1 - light)) * (.88 + .12 * Math.sin(t * 7.3 + l.ph) * Math.sin(t * 3.1 + l.ph * 2));
      return { x: l.x * k, y: l.y * k, r: l.r * k, asp: l.asp, core: l.core, col: l.col, str };
    });
  }
  function livePal(n, info, light, t, k) {
    const P = Object.assign({}, PAL[n] || {});
    P.lights = liveLights(info && info.lights, light, t, k);
    if (P.rays) P.rays *= .3 + .7 * light;
    return P;
  }
  const rgb = c => `rgb(${c.map(v => Math.round(clamp(v) * 255)).join(',')})`;
  // 2D painting of a scene: colour wash, ink in one colour, lights as soft glows (fallback and thumbnails)
  function paint2D(g, L, n, info, light, t, alpha, blur, k) {
    const P = I.palette(PAL[n] || {}), cw = g.canvas.width, ch = g.canvas.height;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, ch);
    sky.addColorStop(0, rgb(P.skyT)); sky.addColorStop(P.hz, rgb(P.skyM)); sky.addColorStop(1, rgb(P.skyB));
    g.fillStyle = sky; g.fillRect(0, 0, cw, ch);
    const ink = P.inkHi.map((v, i) => lerp(P.inkLo[i], v, .75));
    I.compose2D(g, L, { blur, alpha, color: ink.map(v => Math.round(v * 255)).join(',') });
    g.globalCompositeOperation = 'lighter';
    for (const l of liveLights(info && info.lights, light, t, k)) {
      const c = l.col.map(v => Math.round(v * 255)).join(','), a = Math.min(1, l.str), asp = l.asp || 1;
      g.save();
      if (asp > 1.5) {   // a reflection on water: a soft vertical streak below the light's top end
        const top = l.y - l.r * asp * .9, gr = g.createLinearGradient(l.x - l.r * 1.6, 0, l.x + l.r * 1.6, 0);
        gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(.5, `rgba(${c},${a * .5})`); gr.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = gr; g.globalAlpha = .8; g.fillRect(l.x - l.r * 1.6, top, l.r * 3.2, ch - top);
      } else {
        const R = l.r * (l.core ? 3 : 2.5), gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, R), e = l.r / R;
        gr.addColorStop(0, `rgba(${c},${a})`);
        if (l.core) { gr.addColorStop(e * .85, `rgba(${c},${a})`); gr.addColorStop(e * 1.05, `rgba(${c},${a * .25})`); }
        else gr.addColorStop(.25, `rgba(${c},${a * .5})`);
        gr.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = gr; g.fillRect(l.x - R, l.y - R, R * 2, R * 2);
      }
      g.restore();
    }
    g.restore();
  }

  /* ── Scene renderer: paints, composites, blooms one painting into the next ── */
  function createSceneRenderer(canvas, opts) {
    const scale = opts.scale, reduced = !!opts.reduced;
    let comp = I.makeComp(canvas), ctx2d = comp ? null : canvas.getContext('2d');
    let W = 0, H = 0, cur = null, nxt = null, name = null, curName = null, info = null, nextInfo = null, trans = null, fx = null;
    const rings = [];
    let cooldown = 0, nextIdle = 0, fxDirty = false, fxEmpty = true, dirtyA = true;

    function paint(n) {
      const L = I.layerSet(W, H, scale);
      const res = PAINT[n](L, W, H);
      return { L, res };
    }
    function size() {
      W = innerWidth; H = innerHeight;
      canvas.width = Math.ceil(W * scale); canvas.height = Math.ceil(H * scale);
      fx = I.layerSet(W, H, scale);
    }
    function set(n, animate) {
      if (!PAINT[n]) n = 'lake';
      if (n === name && !trans) return;
      if (!cur || !animate || reduced) {
        const p = paint(n); cur = p.L; info = p.res; name = curName = n; trans = null; nxt = null; dirtyA = true;
        return;
      }
      const p = paint(n); nxt = p.L; nextInfo = p.res; name = n;
      // the new painting grows inside a spreading drop of ink, from a point in the empty upper paper
      trans = { t0: performance.now(), dur: 3200, x: W * (.35 + Math.random() * .3), y: H * (.3 + Math.random() * .15) };
      if (comp) { comp.upload(2, nxt.wetC); comp.upload(3, nxt.dryC); }
    }
    let resizeT = null;
    addEventListener('resize', () => {
      clearTimeout(resizeT);
      resizeT = setTimeout(() => { const n = name; name = null; cur = null; size(); set(n, false); }, 150);
    });

    function rings2(level, playing, now) {
      const w = info && info.water;
      if (!w || reduced) {
        if (!fxEmpty) { rings.length = 0; fx.clear(); fxDirty = true; fxEmpty = true; }
        return;
      }
      const u = Math.max(.5, Math.min(W, H) / 900);
      const spawn = s => {
        const x = W * lerp(w.x0, w.x1, Math.random()), y = H * lerp(w.y0, w.y1, Math.random());
        const persp = .6 + .8 * (y / H - w.y0) / (w.y1 - w.y0);            // nearer rings are larger
        rings.push({ x, y, r: 2, max: (40 + 90 * s) * u * persp, s, seed: Math.floor(Math.random() * 1e6), w: (2 + 2 * s) * u * persp });
      };
      if (playing) {
        cooldown -= 1;
        if (level.amp > level.slow * 1.5 + .06 && cooldown <= 0) { spawn(Math.min(1, .4 + level.amp)); cooldown = 45; }
        else if (Math.random() < .002 + level.slow * .012) spawn(.25 + level.slow * .5);
      } else if (now > nextIdle) { spawn(.3); nextIdle = now + 6000; }
      for (let i = rings.length - 1; i >= 0; i--) {
        const k = rings[i];
        k.r += (.25 + k.s * .35) * u;
        if (k.r > k.max) rings.splice(i, 1);
      }
      if (!rings.length && fxEmpty) return;     // nothing to draw or upload
      fxEmpty = !rings.length;
      fx.clear();
      const one = { wet: fx.wet, dry: fx.wet };  // body and bristles go into the one live layer
      for (const k of rings) {
        const life = k.r / k.max, a = k.s * Math.pow(1 - life, 1.2) * Math.min(1, life * 8);
        ripple(one, k.x, k.y, k.r, a * .9, k.seed, .22, k.w);
        if (life < .55) ripple(one, k.x, k.y, k.r * .55, a * .6, k.seed + 1, .22, k.w * .7);
      }
      fxDirty = true;
    }

    // Ink density and mist follow the session light: pale and misty at dawn and dusk, clearest in stillness
    function frame(t, light, level, playing, now) {
      if (!cur) return;
      rings2(level, playing, now);
      let tr = [0, 0, 0, 0];
      if (trans) {
        const x = clamp((now - trans.t0) / trans.dur), e = 1 - Math.pow(1 - x, 2.2);
        const Rmax = Math.hypot(W, H) * 1.25;
        tr = [trans.x * scale, trans.y * scale, e * Rmax * scale, 1];
        if (x >= 1) { cur = nxt; info = nextInfo; curName = name; nxt = null; trans = null; dirtyA = true; tr = [0, 0, 0, 0]; }
      }
      const inkK = .66 + .34 * light, mist = (1 - light) * .9 + .15;
      const mistY = info ? info.mistY : .6;
      if (comp) {
        if (dirtyA) { comp.upload(0, cur.wetC); comp.upload(1, cur.dryC); dirtyA = false; }
        if (fxDirty) { comp.upload(4, fx.wetC); fxDirty = false; }
        const tt = reduced ? 0 : t;
        const pal = livePal(curName, info, light, tt, scale);
        if (curName === 'lake') { pal.vig = .16; pal.warm = .45; }
        comp.draw({ grain: scale, bleed: 6 * scale, rim: .8, trans: tr, inkK, mist, mistY, time: tt,
          pal, palB: trans ? livePal(name, nextInfo, light, tt, scale) : pal });
      } else {
        // 2D fallback without WebGL2: paper colour + blurred wet ink + dry ink
        const g = ctx2d;
        const late = trans && tr[2] > Math.hypot(W, H) * scale * .6;
        paint2D(g, late ? nxt : cur, late ? name : curName, late ? nextInfo : info, light, reduced ? 0 : t, inkK, 2.5 * scale, scale);
        if (rings.length) I.compose2D(g, fx, { blur: scale, alpha: inkK });
      }
    }

    // Small painting for the scene picker
    function thumb(n, w, h) {
      const k = 2, L = I.layerSet(w * 4, h * 4, k / 4);
      const res = PAINT[n](L, w * 4, h * 4);
      const cv = document.createElement('canvas'); cv.width = w * k; cv.height = h * k;
      paint2D(cv.getContext('2d'), L, n, res, .8, 0, 1, .8, k / 4);
      return cv.toDataURL('image/png');
    }

    size();
    return { set, frame, thumb, webgl: !!comp };
  }

  /* ── The singing bowl, painted xieyi: one pale body mass, two loaded strokes, burnt-ink rim ── */
  function paintBowl(canvas, color) {
    const dpr = Math.min(2, devicePixelRatio || 1), W = 300, H = 230;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const L = I.layerSet(W, H, dpr);
    // cushion: a pale wash and one loaded stroke along its foot
    const cush = [];
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; cush.push([150 + Math.cos(a) * 100, 192 + Math.sin(a) * 17]); }
    mass(L.wet, cush, .2, 3, 4, [0, 175, 0, 210, .6, 1]);
    draw(L, mk([[58, 196], [150, 210], [244, 195]], { w: 9, tone: .55, darkDir: [0, 1], side: .8, brWet: true, body: .3, dry: .55, wet: .8, prof: 'rise', seed: 21 }));
    // body: pale mass from the rim down to the foot
    const body = [];
    const bz = (p0, p1, p2, p3, t) => { const u = 1 - t; return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3; };
    for (let i = 0; i <= 16; i++) { const t = i / 16; body.push([bz(46, 50, 95, 150, t), bz(92, 160, 192, 192, t)]); }
    for (let i = 1; i <= 16; i++) { const t = i / 16; body.push([bz(150, 205, 250, 254, t), bz(192, 192, 160, 92, t)]); }
    for (let i = 1; i < 16; i++) { const a = i / 16 * Math.PI; body.push([150 + Math.cos(a) * 104, 92 + Math.sin(a) * 28]); }
    mass(L.wet, body, .28, 1.5, 7, [46, 0, 254, 0, .55, 1]);
    // two loaded strokes: the dark edge is the contour
    draw(L, mk([[252, 100], [240, 146], [200, 182], [160, 191]], { w: 24, tone: .62, darkDir: [1, .5], side: .85, brWet: true, body: .3, dry: .5, wet: .9, prof: 'rise', seed: 31 }));
    draw(L, mk([[50, 104], [62, 146], [96, 176]], { w: 14, tone: .45, darkDir: [-1, .3], side: .8, brWet: true, body: .3, dry: .55, wet: .9, prof: 'rise', seed: 33 }));
    draw(L, mk([[86, 178], [150, 194], [214, 178]], { w: 3, tone: .8, dry: .6, wet: .2, prof: 'tip', seed: 35 }));
    // engraved band: one light dry line
    draw(L, mk([[64, 128], [150, 147], [236, 128]], { w: 2.2, tone: .45, dry: .7, wet: .1, prof: 'tip', seed: 37 }));
    // rim: burnt-ink front lip in one stroke, a broken pale back lip
    const front = [], back = [];
    for (let i = 0; i <= 12; i++) { const a = Math.PI - i / 12 * Math.PI; front.push([150 + Math.cos(a) * 106, 92 + Math.sin(a) * 30, i === 6 ? 1.15 : 1]); }
    for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; back.push([150 + Math.cos(a) * 104, 92 + Math.sin(a) * 28]); }
    draw(L, mk(front, { w: 4.6, tone: .94, dry: .35, wet: .2, prof: 'brush', seed: 41 }));
    draw(L, mk(back, { w: 2.4, tone: .62, dry: .55, wet: .15, prof: 'tip', seed: 43 }));
    // mallet: one even stroke, a burnt grip
    draw(L, mk([[206, 74], [246, 53], [286, 32]], { w: 9, tone: .78, dry: .45, wet: .4, prof: 'even', seed: 51 }));
    draw(L, mk([[204, 75], [224, 65]], { w: 11, tone: .95, dry: .25, wet: .5, prof: 'even', seed: 53 }));
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    I.compose2D(g, L, { blur: 1.4 * dpr, color });
  }

  /* ── Ink rings on the water inside the bowl (follow the audio) ── */
  function createBowlRipples(canvas, reduced) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = 300 * dpr; canvas.height = 230 * dpr;
    const g = canvas.getContext('2d'), L = I.layerSet(300, 230, dpr);
    const CX = 150, CY = 92, RX = 104, RY = 28, rings = [];
    let nextIdle = 0, cooldown = 0, empty = true, color;
    const spawn = s => rings.push({ r: .08, s, seed: Math.floor(Math.random() * 1e6) });
    function draw2(now, level, playing) {
      if (reduced) { if (!empty) { g.clearRect(0, 0, canvas.width, canvas.height); empty = true; } return; }
      if (playing) {
        cooldown -= 1;
        if (level.amp > level.slow * 1.5 + .06 && cooldown <= 0) { spawn(Math.min(1, .4 + level.amp)); cooldown = 40; }
        else if (Math.random() < .004 + level.slow * .03) spawn(.25 + level.slow * .6);
      } else if (now > nextIdle) { spawn(.3); nextIdle = now + 5000; }
      for (let i = rings.length - 1; i >= 0; i--) {
        const k = rings[i];
        k.r += .0035 + k.s * .003;
        if (k.s * (1 - k.r / 1.3) <= 0) rings.splice(i, 1);
      }
      if (!rings.length && empty) return;
      L.clear();
      for (const k of rings) {
        const a = k.s * (1 - k.r / 1.3) * Math.min(1, k.r * 10);
        ripple({ wet: L.wet, dry: L.dry }, CX, CY, RX * k.r * .96, a, k.seed, RY / RX, 1.2 + k.s * 1.6);
      }
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.save(); g.beginPath(); g.ellipse(CX * dpr, CY * dpr, RX * dpr, RY * dpr, 0, 0, Math.PI * 2); g.clip();
      I.compose2D(g, L, { blur: .8 * dpr, color });
      g.restore();
      empty = !rings.length;
    }
    draw2.setColor = c => { color = c; };
    return draw2;
  }

  /* ── Breathing ring as an ensō: each step paints the circle once more.
     in = a wet loaded stroke, hold = a pale thin line, out = a dry stroke that breaks into flying white ── */
  function createEnso(canvas) {
    const dpr = Math.min(2, devicePixelRatio || 1), W = 300, H = 262, CX = 150, CY = 126, R = 124;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const g = canvas.getContext('2d'), L = I.layerSet(W, H, dpr), T = I.layerSet(W, H, dpr);
    const circle = (r, a0, span, n, jitter, seed) => {
      const R2 = mulberry(seed), pts = [];
      for (let i = 0; i <= n; i++) { const a = a0 + i / n * span, rr = r * (1 + (R2() - .5) * jitter); pts.push([CX + Math.cos(a) * rr, CY + Math.sin(a) * rr]); }
      return pts;
    };
    // a faint track, painted once
    draw(T, mk(circle(R, -Math.PI / 2, Math.PI * 2, 40, .004, 3), { w: 1.6, tone: .3, dry: .75, wet: .1, prof: 'even', seed: 5 }));
    const STYLE = {
      in:   { w: 5.5, tone: .85, dry: .28, wet: .5, prof: 'brush' },
      hold: { w: 2.2, tone: .5, dry: .5, wet: .2, prof: 'even' },
      out:  { w: 5, tone: .8, dry: .82, wet: .1, prof: 'brush' },
    };
    let stroke = null, key = null, color, track = null;
    const paintTrack = () => {
      track = document.createElement('canvas'); track.width = canvas.width; track.height = canvas.height;
      I.compose2D(track.getContext('2d'), T, { blur: 0, color });
    };
    paintTrack();
    return {
      setColor(c) { color = c; paintTrack(); key = null; },
      frame(step, kind, x) {
        if (key !== step) {
          key = step;
          const st = STYLE[kind] || STYLE.in;
          stroke = mk(circle(R, -Math.PI / 2 + .04, Math.PI * 1.94, 48, .006, step + 7), Object.assign({ seed: 1000 + step }, st));
        }
        L.clear();
        draw(L, stroke, x);
        g.clearRect(0, 0, canvas.width, canvas.height);
        g.drawImage(track, 0, 0);
        I.compose2D(g, L, { blur: 1 * dpr, color });
      },
      clear() { key = null; g.clearRect(0, 0, canvas.width, canvas.height); },
    };
  }

  /* ── Painted UI marks: brush underlines, the drawer's edge, a wash for the breath halo ── */
  // color: ink colour as 'r,g,b' (default: black ink); only = 'strokes' skips seals and paper
  function uiMarks(color, only) {
    const out = {};
    const paintTo = (w, h, k, fn, blur) => {
      const L = I.layerSet(w, h, k); fn(L);
      const cv = document.createElement('canvas'); cv.width = L.cw; cv.height = L.ch;
      I.compose2D(cv.getContext('2d'), L, { blur: blur ?? .8 * k, color });
      return cv.toDataURL('image/png');
    };
    out.under = paintTo(300, 22, 2, L => draw(L, mk([[6, 13, .8], [150, 10, 1], [294, 12, .7]], { w: 6, tone: .88, dry: .55, wet: .2, prof: 'brush', seed: 71 })));
    out.thin = paintTo(600, 14, 2, L => draw(L, mk([[4, 7, .9], [300, 6, 1], [596, 8, .8]], { w: 2.6, tone: .8, dry: .45, wet: .2, prof: 'even', seed: 73 })));
    out.edge = paintTo(24, 1200, 1, L => draw(L, mk([[12, 0], [9, 600], [13, 1200]], { w: 7, tone: .7, dry: .78, wet: .1, prof: 'even', seed: 75 })));
    out.wash = paintTo(260, 260, 1, L => {
      const R = mulberry(9);
      for (let k = 0; k < 3; k++) {
        const poly = [];
        for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, r = (92 - k * 22) * (.94 + R() * .1); poly.push([130 + Math.cos(a) * r, 130 + Math.sin(a) * r]); }
        mass(L.wet, poly, .18, 4, 3 + k);
      }
    }, 26);
    if (only === 'strokes') return out;
    out.sealPlay = I.seal(144, 'play', 3).toDataURL('image/png');
    out.sealPause = I.seal(144, 'pause', 3).toDataURL('image/png');
    // paper grain tile for the drawer (fine grain and fibres; tiles without seams)
    const P = document.createElement('canvas'); P.width = P.height = 256;
    const pg = P.getContext('2d'), img = pg.createImageData(256, 256), d = img.data;
    for (let i = 0; i < 256 * 256; i++) { const v = Math.random(); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v < .5 ? 0 : 255; d[i * 4 + 3] = Math.abs(v - .5) * 18; }
    pg.putImageData(img, 0, 0);
    pg.strokeStyle = 'rgba(255,255,250,.35)'; pg.lineWidth = .7;
    const R = mulberry(5);
    for (let i = 0; i < 26; i++) {
      const x = R() * 256, y = R() * 256, a = R() * Math.PI, l = 14 + R() * 30;
      for (const [ox, oy] of [[0, 0], [-256, 0], [256, 0], [0, -256], [0, 256]]) {
        pg.beginPath(); pg.moveTo(x + ox, y + oy); pg.quadraticCurveTo(x + ox + Math.cos(a) * l * .5 + 3, y + oy + Math.sin(a) * l * .5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); pg.stroke();
      }
    }
    out.paper = P.toDataURL('image/png');
    return out;
  }

  global.InkScenes = { createSceneRenderer, paintBowl, createBowlRipples, createEnso, uiMarks, PAL };
})(window);
