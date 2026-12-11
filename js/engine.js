/* Simulator de expunere — motorul: optica (expunerea, profunzimea de câmp, câmpul de vizualizare)
   și randarea imaginii pe straturi aflate la distanțe cunoscute.
   Fiecare scenă e desenată pe straturi (cer, fundal, subiect, prim-plan…). Fiecare strat are o distanță
   față de aparat, deci pentru fiecare se poate calcula: cât de mare apare (focala + senzorul),
   cât de neclar e (cercul de confuzie), cât se mișcă în timpul expunerii (viteza × timpul). */
(function () {
  const LC = (window.LC = window.LC || {});

  /* ---------- aparatul ---------- */
  // w, h: dimensiunile senzorului (mm); coc: cercul de confuzie admis (mm), folosit pentru profunzimea de câmp
  const SENSORS = {
    ff: { name: 'Full frame (35 mm)', short: 'Full frame', w: 36, h: 24, coc: 0.030 },
    apsc: { name: 'APS-C', short: 'APS-C', w: 23.5, h: 15.6, coc: 0.020 },
    s35: { name: 'Super 35 (cinema)', short: 'Super 35', w: 24.9, h: 14.0, coc: 0.025 },
    m43: { name: 'Micro 4/3', short: 'Micro 4/3', w: 17.3, h: 13.0, coc: 0.015 },
    one: { name: '1 inch', short: '1 inch', w: 13.2, h: 8.8, coc: 0.011 },
    tel: { name: 'Telefon (1/1,3")', short: 'Telefon', w: 9.8, h: 7.4, coc: 0.007 },
  };
  const SENSOR_ORDER = ['ff', 'apsc', 's35', 'm43', 'one', 'tel'];
  // treptele standard (o treime de stop). Valorile exacte se calculează din poziție, cele scrise sunt cele de pe aparat.
  const AP = [1.4, 1.6, 1.8, 2, 2.2, 2.5, 2.8, 3.2, 3.5, 4, 4.5, 5, 5.6, 6.3, 7.1, 8, 9, 10, 11, 13, 14, 16, 18, 20, 22, 25, 29, 32];
  const SH = ['30"', '25"', '20"', '15"', '13"', '10"', '8"', '6"', '5"', '4"', '3,2"', '2,5"', '2"', '1,6"', '1,3"', '1"', '0,8"', '0,6"', '0,5"', '0,4"', '0,3"',
    '1/4', '1/5', '1/6', '1/8', '1/10', '1/13', '1/15', '1/20', '1/25', '1/30', '1/40', '1/50', '1/60', '1/80', '1/100', '1/125', '1/160', '1/200', '1/250',
    '1/320', '1/400', '1/500', '1/640', '1/800', '1/1000', '1/1250', '1/1600', '1/2000', '1/2500', '1/3200', '1/4000', '1/5000', '1/6400', '1/8000'];
  const ISO = [100, 125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250, 1600, 2000, 2500, 3200, 4000, 5000, 6400, 8000, 10000, 12800, 16000, 20000, 25600, 32000, 40000, 51200];
  const apN = (i) => Math.pow(2, (i + 3) / 6);
  const shT = (j) => Math.pow(2, 5 - j / 3);
  const isoV = (k) => 100 * Math.pow(2, k / 3);
  // obiectivele reale nu se deschid oricât la focale mari
  const maxApIdx = (f) => (f <= 135 ? 0 : f <= 400 ? 6 : 9);
  // distanța minimă de focalizare; obiectivul macro focalizează mult mai aproape
  const minFocus = (f, macro) => (macro ? Math.max(0.1, f * 0.003) : Math.max(0.25, f * 0.0045));
  const ND = [0, 3, 6, 10]; // filtre de densitate neutră, în stopuri
  const FOCAL_MIN = 14, FOCAL_MAX = 600;

  function cam(d) {
    const S = SENSORS[d.sensor] || SENSORS.ff;
    const f = d.focal, N = apN(d.ai), t = shT(d.ti), iso = isoV(d.ii);
    const crop = Math.hypot(36, 24) / Math.hypot(S.w, S.h);
    const hfov = 2 * Math.atan(S.w / (2 * f)), vfov = 2 * Math.atan(S.h / (2 * f)), dfov = 2 * Math.atan(Math.hypot(S.w, S.h) / (2 * f));
    const macro = !!(LC.SCENES && LC.SCENES[d.scene] && LC.SCENES[d.scene].macro);
    const c = S.coc, fm = f / 1000, s = Math.max(d.focus, minFocus(f, macro));
    const hyper = (f * f / (N * c) + f) / 1000;
    const near = s * (hyper - fm) / (hyper + s - 2 * fm);
    const far = s < hyper ? s * (hyper - fm) / (hyper - s) : Infinity;
    const nd = ND.includes(d.nd) ? d.nd : 0;
    // filtrul ND taie lumină: aceeași imagine cere cu atâtea stopuri mai multă expunere
    const evCam = Math.log2(N * N / t) - Math.log2(iso / 100) + nd;
    // cercul de confuzie pe senzor (mm) pentru un obiect aflat la x metri
    const cocAt = (x) => {
      const Sf = s * 1000;
      if (!isFinite(x)) return (f / N) * f / (Sf - f);
      const X = x * 1000;
      return (f / N) * Math.abs(X - Sf) / X * f / (Sf - f);
    };
    const pxPerMm = (W) => W / S.w;
    const support = d.support || 'mana';
    // tremurul aparatului ținut în mână: la timpul 1/(focala echivalentă) dă ~1,5 px pe o imagine de 960 px
    const shake = support === 'trepied' ? 0 : 1.5 * t * f * crop * (d.is ? 1 / 8 : 1);
    // zgomotul la gri mediu (abaterea relativă), crește cu ISO și scade cu suprafața senzorului
    const noise = 0.00625 * Math.sqrt(iso / 100) * Math.sqrt(864 / (S.w * S.h));
    return {
      S, f, N, t, iso, nd, macro, crop, hfov, vfov, dfov, c, focus: s, hyper, near, far, evCam, cocAt, shake, noise, support,
      blurPx: (x, W) => cocAt(x) * pxPerMm(W),         // diametrul petei de neclaritate, în pixeli
      ppm: (x, W) => (f / S.w) * W / x,                // pixeli pe metru la distanța x
      shakePx: (W) => shake * W / 960,
      aspect: S.w / S.h,
    };
  }
  const sceneOf = (d) => LC.SCENES[d.scene] || LC.SCENES[LC.SCENE_ORDER[0]];
  const condOf = (d) => { const sc = sceneOf(d); return sc.conds.find((c) => c.id === d.cond) || sc.conds[0]; };
  const evScene = (d) => condOf(d).ev + (d.light || 0);

  /* ---------- randarea ---------- */
  const LUT = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; LUT[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  // curba de ieșire: liniar → sRGB, cu un umăr scurt; peste 1,3 informația se pierde (zone arse)
  const CLIP = 1.3;
  const OUT = new Uint8ClampedArray(4097);
  for (let i = 0; i <= 4096; i++) {
    let v = (i / 4096) * CLIP;
    if (v > 0.8) { const x = (v - 0.8) / (CLIP - 0.8); v = 0.8 + 0.2 * (1 - (1 - x) * (1 - x)); }
    OUT[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
  }
  const enc = (v) => (v <= 0 ? 0 : v >= CLIP ? 255 : OUT[(v * (4096 / CLIP)) | 0]);

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // o trecere de medie mobilă pe linii (horiz) sau coloane, fereastra [i-lo, i+hi], marginile se prelungesc
  function box(src, dst, w, h, lo, hi, horiz) {
    const n = lo + hi + 1, inv = 1 / n;
    const len = horiz ? w : h, lines = horiz ? h : w, step = horiz ? 4 : w * 4, lstep = horiz ? w * 4 : 4;
    for (let l = 0; l < lines; l++) {
      const b = l * lstep;
      let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
      for (let i = -lo; i <= hi; i++) { const p = b + (i < 0 ? 0 : i >= len ? len - 1 : i) * step; s0 += src[p]; s1 += src[p + 1]; s2 += src[p + 2]; s3 += src[p + 3]; }
      for (let i = 0; i < len; i++) {
        const o = b + i * step;
        dst[o] = s0 * inv; dst[o + 1] = s1 * inv; dst[o + 2] = s2 * inv; dst[o + 3] = s3 * inv;
        let ia = i + hi + 1; if (ia >= len) ia = len - 1;
        let ir = i - lo; if (ir < 0) ir = 0;
        const pa = b + ia * step, pr = b + ir * step;
        s0 += src[pa] - src[pr]; s1 += src[pa + 1] - src[pr + 1]; s2 += src[pa + 2] - src[pr + 2]; s3 += src[pa + 3] - src[pr + 3];
      }
    }
  }
  // trei treceri de medie mobilă ≈ estompare gaussiană cu abaterea sig (px)
  function radii(sig) {
    if (sig < 0.3) return [];
    const r = Math.max(0, Math.floor((Math.sqrt(1 + 4 * sig * sig) - 1) / 2));
    const a = r * (r + 1), b = (r + 1) * (r + 2), want = 3 * sig * sig;
    let best = [r, r, r], bd = Infinity;
    for (let m = 0; m <= 3; m++) { const dd = Math.abs((3 - m) * a + m * b - want); if (dd < bd) { bd = dd; best = [].concat(Array(3 - m).fill(r), Array(m).fill(r + 1)); } }
    return best.filter((x) => x > 0);
  }
  function blurInPlace(buf, tmp, w, h, sig, motion, shake, motionY) {
    let a = buf, b = tmp;
    const swap = () => { const t = a; a = b; b = t; };
    radii(sig).forEach((r) => { box(a, b, w, h, r, r, true); swap(); box(a, b, w, h, r, r, false); swap(); });
    if (motion >= 1.5) { const L = Math.min(Math.round(motion), 4 * w); const lo = (L - 1) >> 1; box(a, b, w, h, lo, L - 1 - lo, true); swap(); }
    if (motionY >= 1.5) { const L = Math.min(Math.round(motionY), 4 * h); const lo = (L - 1) >> 1; box(a, b, w, h, lo, L - 1 - lo, false); swap(); }
    if (shake >= 1.2) {
      const Lx = Math.round(shake * 0.8), Ly = Math.round(shake * 0.6);
      if (Lx >= 2) { const lo = (Lx - 1) >> 1; box(a, b, w, h, lo, Lx - 1 - lo, true); swap(); }
      if (Ly >= 2) { const lo = (Ly - 1) >> 1; box(a, b, w, h, lo, Ly - 1 - lo, false); swap(); }
    }
    if (a !== buf) buf.set(a);
  }

  function makeApi(ctx, W, H, k, camH) {
    const cy = H / 2;
    return {
      W, H, k, camH, cy,
      at(Z) { const s = k / Z; ctx.setTransform(s, 0, 0, -s, W / 2, cy + camH * s); return s; },   // desen în metri, la distanța Z
      screen() { ctx.setTransform(1, 0, 0, 1, 0, 0); },
      P(X, Y, Z) { const s = k / Z; return [W / 2 + X * s, cy - (Y - camH) * s]; },
      yAt(Z, Y) { return cy - ((Y || 0) - camH) * k / Z; },
      halfW(Z) { return Z * W / 2 / k; },
      halfH(Z) { return Z * H / 2 / k; },
      ang(az, el) { return [W / 2 + Math.tan(az * Math.PI / 180) * k, cy - Math.tan(el * Math.PI / 180) * k]; }, // cerul (la infinit)
      rng,
    };
  }

  function createRenderer() {
    const cv = document.createElement('canvas');
    const cx = cv.getContext('2d', { willReadFrequently: true });
    let baseKey = '', bases = new Map();   // straturile desenate, fără efecte (doar zona folosită)
    const blurred = new Map();             // ultimul rezultat estompat pentru fiecare strat
    let acc = null, accN = 0, noiseL = null, noiseC = null, noiseN = 0;
    const out = document.createElement('canvas');
    const octx = out.getContext('2d');
    let last = null;

    function paint(sc, cond, L, W, H, k) {
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } else cx.clearRect(0, 0, W, H);
      const A = makeApi(cx, W, H, k, sc.camH);
      cx.save(); L.draw(cx, A, cond); cx.restore();
      const im = cx.getImageData(0, 0, W, H).data;
      let em = null;
      if (L.emit) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, H); cx.save(); L.emit(cx, A, cond); cx.restore(); em = cx.getImageData(0, 0, W, H).data; }
      // zona ocupată (ca să nu prelucrăm pixeli goi)
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) {
        const row = y * W * 4;
        for (let x = 0; x < W; x++) { const p = row + x * 4 + 3; if (im[p] || (em && em[p])) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } }
      }
      const lights = (L.lights ? L.lights(A, cond) : []).map((q) => { const p = A.P(q.x, q.y, q.z || L.dist); return { px: p[0], py: p[1], r: Math.max(0.9, q.r * k / (q.z || L.dist)), v: 0.18 * Math.pow(2, q.st), col: q.col, z: q.z || L.dist }; });
      if (x1 < 0) return { L, x0: 0, y0: 0, w: 0, h: 0, buf: null, lights };
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      const buf = new Float32Array(w * h * 4);
      const tint = L.noTint ? [1, 1, 1] : (cond.tint || [1, 1, 1]);
      const g = em ? Math.pow(2, typeof L.emitStops === 'function' ? L.emitStops(cond) : (L.emitStops || 0)) : 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const p = ((y + y0) * W + x + x0) * 4, o = (y * w + x) * 4;
          const a = im[p + 3] / 255;
          if (a) { buf[o] = LUT[im[p]] * a * tint[0]; buf[o + 1] = LUT[im[p + 1]] * a * tint[1]; buf[o + 2] = LUT[im[p + 2]] * a * tint[2]; buf[o + 3] = a; }
          if (em) { const e = em[p + 3] / 255; if (e) { buf[o] += LUT[em[p]] * e * g; buf[o + 1] += LUT[em[p + 1]] * e * g; buf[o + 2] += LUT[em[p + 2]] * e * g; if (e > buf[o + 3]) buf[o + 3] = e; } }
        }
      }
      return { L, x0, y0, w, h, buf, lights };
    }

    // o sursă punctiformă: pata de lumină are diametrul cercului de confuzie; în mișcare devine o dâră
    function addLight(q, D, mot, W, H) {
      const R = Math.max(q.r, D / 2), Lm = mot;
      const energy = q.v * q.r * q.r * Math.PI;
      const per = energy / (Math.PI * R * R + 2 * R * Lm);
      const xa = q.px - Lm / 2, xb = q.px + Lm / 2;
      const X0 = Math.max(0, Math.floor(xa - R - 1)), X1 = Math.min(W - 1, Math.ceil(xb + R + 1));
      const Y0 = Math.max(0, Math.floor(q.py - R - 1)), Y1 = Math.min(H - 1, Math.ceil(q.py + R + 1));
      for (let y = Y0; y <= Y1; y++) {
        const dy = y + 0.5 - q.py;
        for (let x = X0; x <= X1; x++) {
          const fx = x + 0.5; const cxp = fx < xa ? xa : fx > xb ? xb : fx;
          const dist = Math.hypot(fx - cxp, dy);
          const cov = Math.max(0, Math.min(1, R + 0.5 - dist));
          if (!cov) continue;
          const o = (y * W + x) * 4, v = per * cov;
          acc[o] += v * q.col[0]; acc[o + 1] += v * q.col[1]; acc[o + 2] += v * q.col[2];
        }
      }
    }

    function render(d, opt) {
      opt = opt || {};
      const C = cam(d), sc = sceneOf(d), cond = condOf(d);
      const W = opt.W || 960, H = Math.round(W / C.aspect);
      const k = (C.f / C.S.w) * W;
      const key = [sc.id, cond.id, W, H, k.toFixed(3)].join('|');
      if (key !== baseKey) { baseKey = key; bases = new Map(); blurred.clear(); }
      const layers = sc.layers.slice().sort((a, b) => b.dist - a.dist);
      layers.forEach((L) => { if (!bases.has(L.id)) bases.set(L.id, paint(sc, cond, L, W, H, k)); });
      const N = W * H * 4;
      if (accN !== N) { acc = new Float32Array(N); accN = N; } else acc.fill(0);
      const ref = 1000 / W; // valorile raportate: pixeli pe o imagine de 1000 px lățime
      const per = {};
      for (const L of layers) {
        const B = bases.get(L.id);
        const D = C.blurPx(L.dist, W);
        // mișcarea în timpul expunerii: orizontală (vx), verticală (vy) sau unghiulară (angVx, rad/s: rotația Pământului pentru stele)
        const mot = L.angVx ? L.angVx * C.t * k : Math.abs(L.vx || 0) * C.t * C.ppm(L.dist, W);
        const motY = Math.abs(L.vy || 0) * C.t * C.ppm(L.dist, W);
        per[L.id] = { coc: D * ref, cocMm: C.cocAt(L.dist), inDof: C.cocAt(L.dist) <= C.c * 1.0001, motion: Math.hypot(mot, motY) * ref, dist: L.dist };
        if (B.buf) {
          const sig = D / 4;
          const bk = sig.toFixed(2) + '|' + Math.round(mot) + '|' + Math.round(motY);
          let E = blurred.get(L.id);
          if (!E || E.k !== bk) {
            const ex = Math.ceil(3 * (sig + 1) + mot / 2 + 2);
            const ey = Math.ceil(3 * (sig + 1) + motY / 2 + 2);
            const X0 = Math.max(0, B.x0 - ex), Y0 = Math.max(0, B.y0 - ey), X1 = Math.min(W - 1, B.x0 + B.w - 1 + ex), Y1 = Math.min(H - 1, B.y0 + B.h - 1 + ey);
            const w = X1 - X0 + 1, h = Y1 - Y0 + 1;
            const buf = new Float32Array(w * h * 4);
            for (let y = 0; y < B.h; y++) buf.set(B.buf.subarray(y * B.w * 4, (y + 1) * B.w * 4), ((y + B.y0 - Y0) * w + (B.x0 - X0)) * 4);
            if (sig >= 0.3 || mot >= 1.5 || motY >= 1.5) blurInPlace(buf, new Float32Array(w * h * 4), w, h, sig, mot, 0, motY);
            E = { k: bk, x0: X0, y0: Y0, w, h, buf };
            blurred.set(L.id, E);
          }
          // compunerea: stratul acesta peste tot ce e mai departe
          for (let y = 0; y < E.h; y++) {
            let o = ((y + E.y0) * W + E.x0) * 4, p = y * E.w * 4;
            for (let x = 0; x < E.w; x++, o += 4, p += 4) {
              const a = E.buf[p + 3];
              if (a <= 0.0005 && E.buf[p] <= 0 && E.buf[p + 1] <= 0 && E.buf[p + 2] <= 0) continue;
              const ia = 1 - (a > 1 ? 1 : a);
              acc[o] = E.buf[p] + acc[o] * ia; acc[o + 1] = E.buf[p + 1] + acc[o + 1] * ia; acc[o + 2] = E.buf[p + 2] + acc[o + 2] * ia; acc[o + 3] = a + acc[o + 3] * ia;
            }
          }
        }
        B.lights.forEach((q) => addLight(q, C.blurPx(q.z, W), L.angVx ? L.angVx * C.t * k : Math.abs(L.vx || 0) * C.t * C.ppm(q.z, W), W, H));
      }
      // tremurul aparatului (afectează toată imaginea)
      const sh = C.shakePx(W);
      if (sh >= 1.2) blurInPlace(acc, new Float32Array(N), W, H, 0, 0, sh);

      // exponometrul (măsurare cu centrul ponderat), în lumina scenei, înainte de expunere
      const kx = Math.pow(2, evScene(d) - C.evCam);
      let sw = 0, sl = 0;
      for (let y = 0; y < H; y += 2) {
        const ny = y / H - 0.5;
        for (let x = 0; x < W; x += 2) {
          const nx = x / W - 0.5, o = (y * W + x) * 4;
          const l = 0.2126 * acc[o] + 0.7152 * acc[o + 1] + 0.0722 * acc[o + 2];
          const wgt = 1 + 3 * Math.exp(-(nx * nx + ny * ny) / 0.06);
          sw += wgt; sl += wgt * Math.min(l, 4);
        }
      }
      const meterScene = Math.log2(Math.max(sl / sw, 1e-6) / 0.18);   // cât de „luminoasă” e scena față de gri mediu
      const meter = meterScene + Math.log2(kx);                         // ce arată exponometrul aparatului

      // expunerea, zgomotul, curba de ieșire
      if (noiseN !== W * H) {
        noiseN = W * H; const r = rng(7 + W); noiseL = new Float32Array(noiseN); noiseC = new Float32Array(noiseN * 2);
        const gauss = () => { const u = r() || 1e-9, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v); };
        for (let i = 0; i < noiseN; i++) { noiseL[i] = gauss(); noiseC[2 * i] = gauss(); noiseC[2 * i + 1] = gauss(); }
      }
      if (out.width !== W || out.height !== H) { out.width = W; out.height = H; }
      const img = octx.createImageData(W, H), px = img.data;
      const sig = C.noise, hist = new Uint32Array(64);
      let clip = 0, crush = 0;
      const subj = sc.layers.find((L) => L.subject), SB = subj && bases.get(subj.id);
      let sN = 0, sClip = 0, sLum = 0;
      for (let i = 0, o = 0; i < W * H; i++, o += 4) {
        let r = acc[o] * kx, g = acc[o + 1] * kx, b = acc[o + 2] * kx;
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const sd = sig * Math.sqrt(0.18 * (l > 0 ? l : 0) + 0.0004);
        const nl = noiseL[i] * sd, c1 = noiseC[2 * i] * sd * 0.45, c2 = noiseC[2 * i + 1] * sd * 0.45;
        r += nl + c1; g += nl - 0.5 * c1 + 0.5 * c2; b += nl - c2;
        const R = enc(r), G = enc(g), B = enc(b);
        px[o] = R; px[o + 1] = G; px[o + 2] = B; px[o + 3] = 255;
        const y8 = (0.2126 * R + 0.7152 * G + 0.0722 * B) | 0;
        hist[y8 >> 2]++;
        const isClip = R >= 254 || G >= 254 || B >= 254, isCrush = R <= 3 && G <= 3 && B <= 3;
        if (isClip) clip++; if (isCrush) crush++;
        if (opt.warn && (isClip || isCrush)) {
          const x = i % W, y = (i / W) | 0;
          if (((x + y) >> 3) & 1) { if (isClip) { px[o] = 255; px[o + 1] = 40; px[o + 2] = 60; } else { px[o] = 40; px[o + 1] = 110; px[o + 2] = 255; } }
        }
      }
      if (SB && SB.buf) {
        for (let y = 0; y < SB.h; y += 2) for (let x = 0; x < SB.w; x += 2) {
          if (SB.buf[(y * SB.w + x) * 4 + 3] < 0.6) continue;
          const o = ((y + SB.y0) * W + x + SB.x0) * 4;
          sN++; sLum += 0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2];
          if (px[o] >= 254 || px[o + 1] >= 254 || px[o + 2] >= 254) sClip++;
        }
      }
      octx.putImageData(img, 0, 0);
      last = { W, H, layers };
      return {
        canvas: out, W, H, cam: C, scene: sc, cond, per,
        stats: {
          hist, clip: clip / (W * H), crush: crush / (W * H), meter, meterScene,
          expErr: evScene(d) - C.evCam, // + = mai luminoasă decât aspectul dorit al scenei
          shake: sh * 1000 / W, noise: sig,
          subject: subj ? { id: subj.id, lum: sN ? sLum / sN : 0, clip: sN ? sClip / sN : 0 } : null,
        },
      };
    }
    // ce strat se vede în punctul (nx, ny) din cadru (0…1): pentru „atinge ca să focalizezi”
    function hit(nx, ny) {
      if (!last) return null;
      const x = Math.floor(nx * last.W), y = Math.floor(ny * last.H);
      for (let i = last.layers.length - 1; i >= 0; i--) {
        const L = last.layers[i]; const B = bases.get(L.id);
        if (!B || !B.buf || L.noFocus) continue;
        if (x < B.x0 || y < B.y0 || x >= B.x0 + B.w || y >= B.y0 + B.h) continue;
        if (B.buf[((y - B.y0) * B.w + x - B.x0) * 4 + 3] > 0.4) return L;
      }
      return null;
    }
    return { render, hit };
  }

  LC.engine = { SENSORS, SENSOR_ORDER, AP, SH, ISO, ND, apN, shT, isoV, maxApIdx, minFocus, FOCAL_MIN, FOCAL_MAX, cam, sceneOf, condOf, evScene, createRenderer };
})();
