/* Simulator de expunere — scenele. Fiecare scenă e făcută din straturi aflate la distanțe reale (metri).
   Pentru fiecare strat: dist (distanța față de aparat), vx (viteza pe orizontală, m/s, pentru neclaritatea de mișcare),
   draw (desenul, în metri, cu A.at(Z)), emit (ce luminează singur: becuri, ferestre, ecrane), lights (surse punctiforme:
   devin pete rotunde de lumină – bokeh – când sunt neclare și dâre când se mișcă).
   Condițiile de lumină: ev = valoarea de expunere (EV la ISO 100) la care imaginea arată cum a fost gândită. */
(function () {
  const LC = (window.LC = window.LC || {});
  const DEG = Math.PI / 180;
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  /* ---------- unelte de desen (în metri, y în sus) ---------- */
  function rr(c, x, y, w, h, r) { r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }
  function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, Math.PI * 2); }
  function fillRR(c, x, y, w, h, r, col) { rr(c, x, y, w, h, r); c.fillStyle = col; c.fill(); }
  function fillEll(c, x, y, rx, ry, col, rot) { ell(c, x, y, rx, ry, rot); c.fillStyle = col; c.fill(); }
  function line(c, pts, w, col) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
  function poly(c, pts, col) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fillStyle = col; c.fill(); }
  function vgrad(c, y0, y1, stops) { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
  function hgrad(c, x0, x1, stops) { const g = c.createLinearGradient(x0, 0, x1, 0); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  const mix = (a, b, t) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); const m = (s) => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t); return `rgb(${m(16)},${m(8)},${m(0)})`; };

  // un personaj simplu (vedere din profil sau din față); unghiurile membrelor: grade față de verticala în jos, + = înainte / în afară
  function figure(c, o) {
    const h = o.h || 1.75, x = o.x || 0, y0 = o.y || 0, dir = o.dir || 1, side = o.view === 'side';
    const p = Object.assign({ tl: 0, sl: 0, tr: 0, sr: 0, al: 8, fl: 8, ar: 8, fr: 8, lean: 0 }, o.pose || {});
    const col = Object.assign({ skin: '#c99a7a', hair: '#2b1d14', top: '#3d5a80', bottom: '#2b2d42', shoes: '#1d1d1d', sock: null }, o.col || {});
    const hipY = y0 + 0.53 * h, shY = y0 + 0.80 * h, hr = 0.064 * h;
    const th = 0.25 * h, sh = 0.26 * h, ua = 0.175 * h, fa = 0.16 * h;
    const lx = Math.sin(p.lean * DEG) * (shY - hipY) * (side ? dir : 1);
    const hipX = x, shX = x + lx;
    function limb(x0, yy, a1, l1, a2, l2, w1, w2, c1, c2, sign) {
      const ax = side ? dir : sign;
      const x1 = x0 + Math.sin(a1 * DEG) * l1 * ax, y1 = yy - Math.cos(a1 * DEG) * l1;
      const x2 = x1 + Math.sin(a2 * DEG) * l2 * ax, y2 = y1 - Math.cos(a2 * DEG) * l2;
      line(c, [[x0, yy], [x1, y1]], w1, c1);
      line(c, [[x1, y1], [x2, y2]], w2, c2);
      return [x2, y2, Math.sin(a2 * DEG) * ax];
    }
    const legCol2 = (k) => (o.shorts ? (col.sock ? col.sock : shade(col.skin, k)) : shade(col.bottom, k));
    const foot = (f, k) => { fillEll(c, f[0] + (side ? dir * 0.05 * h : 0), f[1] + 0.012 * h, side ? 0.07 * h : 0.045 * h, 0.022 * h, shade(col.shoes, k)); };
    const back = 0.78;
    // membrele din spate
    if (side) {
      foot(limb(hipX, hipY, p.tl, th, p.sl, sh, 0.085 * h, 0.06 * h, shade(col.bottom, back), legCol2(back), 1), back);
      limb(shX, shY - 0.02 * h, p.al, ua, p.fl, fa, 0.055 * h, 0.045 * h, shade(col.top, back), shade(col.skin, back), 1);
    } else {
      foot(limb(hipX - 0.055 * h, hipY, p.tl, th, p.sl, sh, 0.085 * h, 0.065 * h, shade(col.bottom, 0.95), legCol2(0.95), -1), 0.95);
      foot(limb(hipX + 0.055 * h, hipY, p.tr, th, p.sr, sh, 0.085 * h, 0.065 * h, col.bottom, legCol2(1), 1), 1);
    }
    // trunchiul
    const tw = side ? 0.085 * h : 0.13 * h, sw = side ? 0.09 * h : 0.15 * h;
    if (o.shorts) poly(c, [[hipX - tw, hipY - 0.1 * h], [hipX + tw, hipY - 0.1 * h], [hipX + tw * 1.05, hipY + 0.02 * h], [hipX - tw * 1.05, hipY + 0.02 * h]], col.bottom);
    c.beginPath(); c.moveTo(hipX - tw, hipY); c.lineTo(hipX + tw, hipY); c.quadraticCurveTo(shX + sw * 1.05, (hipY + shY) / 2, shX + sw, shY); c.quadraticCurveTo(shX, shY + 0.03 * h, shX - sw, shY); c.quadraticCurveTo(shX - sw * 1.05, (hipY + shY) / 2, hipX - tw, hipY); c.closePath();
    c.fillStyle = hgrad(c, shX - sw, shX + sw, [[0, shade(col.top, 0.8)], [0.5, col.top], [1, shade(col.top, 0.9)]]); c.fill();
    if (o.number && !side) { c.fillStyle = 'rgba(255,255,255,.85)'; rr(c, shX - 0.03 * h, shY - 0.2 * h, 0.06 * h, 0.09 * h, 0.005 * h); c.fill(); }
    // gâtul și capul
    line(c, [[shX, shY], [shX + (side ? dir * 0.01 * h : 0), shY + 0.05 * h]], 0.05 * h, shade(col.skin, 0.9));
    const hx = shX + (side ? dir * 0.015 * h : 0), hy = shY + 0.05 * h + hr * 0.95;
    fillEll(c, hx, hy, hr * (side ? 0.95 : 0.85), hr, col.skin);
    if (side) { poly(c, [[hx + dir * hr * 0.85, hy + 0.1 * hr], [hx + dir * hr * 1.08, hy - 0.15 * hr], [hx + dir * hr * 0.8, hy - 0.25 * hr]], col.skin); }
    if (side) { c.beginPath(); c.ellipse(hx - dir * 0.1 * hr, hy + 0.28 * hr, hr * 0.92, hr * 0.78, 0, 0, Math.PI); c.fillStyle = col.hair; c.fill(); fillEll(c, hx - dir * 0.5 * hr, hy + 0.1 * hr, hr * 0.48, hr * 0.62, col.hair); }
    else { c.beginPath(); c.ellipse(hx, hy + 0.25 * hr, hr * 0.9, hr * 0.85, 0, 0, Math.PI); c.fillStyle = col.hair; c.fill(); }
    if (o.back) fillEll(c, hx, hy + 0.05 * hr, hr * 0.86, hr * 0.95, col.hair);
    // membrele din față
    if (side) {
      if (!o.hideFront) foot(limb(hipX, hipY, p.tr, th, p.sr, sh, 0.09 * h, 0.065 * h, col.bottom, legCol2(1), 1), 1);
      limb(shX, shY - 0.02 * h, p.ar, ua, p.fr, fa, 0.058 * h, 0.048 * h, col.top, col.skin, 1);
    } else {
      limb(shX - sw * 0.92, shY - 0.02 * h, p.al, ua, p.fl, fa, 0.055 * h, 0.045 * h, col.top, col.skin, -1);
      limb(shX + sw * 0.92, shY - 0.02 * h, p.ar, ua, p.fr, fa, 0.055 * h, 0.045 * h, col.top, col.skin, 1);
    }
    return { hx, hy, hr, shX, shY, hipY };
  }

  function tree(c, x, y, s, r, col) {
    const tr = col.trunk || '#4a3426';
    line(c, [[x, y], [x + 0.05 * s, y + 0.45 * s]], 0.07 * s, tr);
    line(c, [[x + 0.03 * s, y + 0.3 * s], [x - 0.12 * s, y + 0.55 * s]], 0.03 * s, tr);
    line(c, [[x + 0.03 * s, y + 0.35 * s], [x + 0.16 * s, y + 0.58 * s]], 0.03 * s, tr);
    const n = 46;
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.3 * s;
      const cx = x + Math.cos(a) * d * 1.1, cy = y + 0.68 * s + Math.sin(a) * d * 0.95;
      const t = (cy - y - 0.4 * s) / (0.6 * s);
      fillEll(c, cx, cy, 0.09 * s * (0.6 + r() * 0.6), 0.08 * s * (0.6 + r() * 0.6), mix(col.dark, col.light, Math.max(0, Math.min(1, t * 0.8 + r() * 0.35))));
    }
  }

  function car(c, x, y, len, dir, body, night) {
    const L = len, Hh = L * 0.31, w0 = x - L / 2;
    const P = (u, v) => [x + (u - 0.5) * L * dir, y + v * Hh];
    c.beginPath();
    [[0, 0.22], [0.02, 0.52], [0.2, 0.6], [0.32, 0.98], [0.68, 1.0], [0.82, 0.62], [0.98, 0.55], [1.0, 0.24], [0.97, 0.1], [0.03, 0.1]].forEach((q, i) => { const p = P(q[0], q[1]); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); });
    c.closePath(); c.fillStyle = vgrad(c, y + Hh, y, [[0, shade(body, 1.15)], [0.55, body], [1, shade(body, 0.6)]]); c.fill();
    // geamurile
    c.beginPath(); [[0.35, 0.62], [0.36, 0.92], [0.49, 0.93], [0.49, 0.62]].forEach((q, i) => { const p = P(q[0], q[1]); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); c.fillStyle = night ? '#0d1218' : '#2c3a48'; c.fill();
    c.beginPath(); [[0.52, 0.62], [0.52, 0.93], [0.66, 0.94], [0.79, 0.62]].forEach((q, i) => { const p = P(q[0], q[1]); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); c.fill();
    line(c, [P(0.04, 0.5), P(0.97, 0.5)], 0.012 * L, 'rgba(255,255,255,.18)');
    [0.2, 0.8].forEach((u) => { const p = P(u, 0.12); fillEll(c, p[0], p[1], 0.07 * L, 0.07 * L, '#121212'); fillEll(c, p[0], p[1], 0.04 * L, 0.04 * L, '#8a8f96'); fillEll(c, p[0], p[1], 0.012 * L, 0.012 * L, '#333'); });
    void w0;
    return { front: P(0.985, 0.42), back: P(0.015, 0.45) };
  }

  function building(c, x, w, h, o) {
    c.fillStyle = o.wall; c.fillRect(x, 0, w, h);
    c.fillStyle = shade(o.base || '#777777', 1); c.fillRect(x, h - 0.35, w, 0.35); // cornișa
    c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x + w - 0.25, 0, 0.25, h);
    const floors = Math.floor((h - 4) / 3.1), cols = Math.max(2, Math.floor(w / 2.4));
    const cw = w / cols;
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) {
      const wx = x + i * cw + cw * 0.28, wy = 4.2 + f * 3.1;
      c.fillStyle = o.frame || '#e8e2d6'; c.fillRect(wx - 0.08, wy - 0.08, cw * 0.44 + 0.16, 1.66);
      c.fillStyle = o.glass ? o.glass(f, i) : '#3b4a5a'; c.fillRect(wx, wy, cw * 0.44, 1.5);
      c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(wx, wy + 0.75, cw * 0.44, 0.04);
    }
    // parterul (magazine)
    c.fillStyle = o.shop || '#2d3640'; c.fillRect(x + 0.3, 0, w - 0.6, 3.1);
    c.fillStyle = o.shopGlass || '#55697a'; for (let i = 0; i < cols; i++) c.fillRect(x + i * cw + 0.45, 0.25, cw - 0.9, 2.4);
    if (o.awning) { c.fillStyle = o.awning; c.beginPath(); c.moveTo(x + 0.3, 3.3); c.lineTo(x + w - 0.3, 3.3); c.lineTo(x + w - 0.1, 2.75); c.lineTo(x + 0.1, 2.75); c.closePath(); c.fill(); }
  }

  /* ---------- benzile de sol (fiecare porțiune de sol are distanța ei) ---------- */
  function bands(prefix, zs, paint, Y) {
    const out = [];
    for (let i = 0; i < zs.length - 1; i++) {
      const zn = zs[i], zf = zs[i + 1];
      out.push({ id: prefix + i, dist: Math.sqrt(zn * zf), ground: true, name: 'Sol', zn, zf,
        draw(c, A, cond) { A.screen(); const y0 = A.yAt(zf, Y || 0), y1 = Math.min(A.H + 2, A.yAt(zn, Y || 0)); if (y1 <= y0) return; c.save(); c.beginPath(); c.rect(0, y0 - 0.5, A.W, y1 - y0 + 1); c.clip(); paint(c, A, cond, zn, zf, y0, y1); c.restore(); } });
    }
    return out;
  }
  // textură pe sol: semne mici împrăștiate pe suprafață (iarbă, pietriș)
  function scatter(c, A, seed, zn, zf, n, fn) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const u = r(); const Z = 1 / (1 / zn - u * (1 / zn - 1 / zf));
      const X = (r() * 2 - 1) * A.halfW(Z) * 1.05;
      const p = A.P(X, 0, Z); fn(p[0], p[1], A.k / Z, r);
    }
  }
  function skyLayer(id, paint, lights) { return { id, dist: Infinity, name: 'Cer', noFocus: true, sky: true, draw(c, A, cond) { A.screen(); paint(c, A, cond); }, lights }; }
  function cloud(c, A, az, el, size, col, r) {
    for (let i = 0; i < 9; i++) {
      const p = A.ang(az + (r() - 0.5) * size * 1.4, el + (r() - 0.3) * size * 0.35);
      const rad = Math.tan(size * (0.25 + r() * 0.25) * DEG) * A.k;
      fillEll(c, p[0], p[1], rad, rad * 0.55, col);
    }
  }

  /* =============== 1. PORTRET ÎN PARC =============== */
  const portrait = (() => {
    const zs = [0.8, 1.8, 3.0, 4.6, 7.0, 8.5, 14, 22, 50, 120, 700];
    const conds = [
      { id: 'amiaza', name: 'Soare la amiază', ev: 15, tint: [1, 1, 1], sky: ['#3f7fd0', '#9cc6ef'], face: 0.42, top: true, fairy: 0.5, grass: ['#3e7a2a', '#6fa83a'] },
      { id: 'aur', name: 'Ora de aur (soarele în spate)', ev: 12, tint: [1.12, 0.97, 0.8], sky: ['#6d86b8', '#f4b36c'], face: 0.2, rim: 1, sun: true, fairy: 3.5, grass: ['#4b6b25', '#9a9a3a'] },
      { id: 'umbra', name: 'Umbră deschisă', ev: 12, tint: [0.93, 0.98, 1.1], sky: ['#5b8fd0', '#b6d3ef'], face: 0.12, fairy: 1.8, grass: ['#2f5f28', '#4f8a35'] },
      { id: 'innorat', name: 'Cer înnorat', ev: 13, tint: [0.98, 0.99, 1.02], sky: ['#8f99a6', '#c9cfd6'], face: 0.06, clouds: true, fairy: 1.2, grass: ['#3b6630', '#5f8b45'] },
    ];
    const L = [];
    L.push(skyLayer('cer', (c, A, cd) => {
      c.fillStyle = vgrad(c, 0, A.cy, [[0, cd.sky[0]], [1, cd.sky[1]]]); c.fillRect(0, 0, A.W, A.H);
      const r = rng(11);
      if (cd.clouds) { c.fillStyle = vgrad(c, 0, A.cy, [[0, '#7f8994'], [1, '#c3c9d0']]); for (let i = 0; i < 14; i++) cloud(c, A, -80 + i * 12, 6 + r() * 25, 14, i % 2 ? 'rgba(170,178,188,.7)' : 'rgba(200,205,212,.7)', r); }
      else for (let i = 0; i < 6; i++) cloud(c, A, -70 + i * 26 + r() * 10, 12 + r() * 20, 6, 'rgba(255,255,255,.55)', r);
      if (cd.sun) { const p = A.ang(-28, 4); const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], A.k * 0.5); g.addColorStop(0, 'rgba(255,220,150,.9)'); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(0, 0, A.W, A.H); }
    }, (A, cd) => (cd.sun ? [{ x: Math.tan(-28 * DEG) * 1e5, y: A.camH + Math.tan(4 * DEG) * 1e5, z: 1e5, r: Math.tan(0.27 * DEG) * 1e5, st: 9, col: [1, 0.85, 0.6] }] : [])));
    L.push({ id: 'oras', dist: 120, name: 'Clădiri în depărtare', plan: true, span: [-60, 60],
      draw(c, A, cd) { A.at(120); const r = rng(5); const hw = A.halfW(120) + 20; for (let x = -hw; x < hw; x += 9 + r() * 10) { const h = 10 + r() * 26; c.fillStyle = cd.id === 'aur' ? mix('#8c7f9a', '#d9a77a', 0.35) : mix('#8fa3b8', '#b8c6d4', r()); c.fillRect(x, 0, 8 + r() * 6, h); } } });
    L.push({ id: 'copaci', dist: 22, name: 'Copacii din parc', plan: true, span: [-25, 25],
      draw(c, A, cd) { A.at(22); const r = rng(9); const hw = A.halfW(22) + 6; for (let x = -hw; x < hw; x += 5 + r() * 3) tree(c, x, 0, 9 + r() * 4, r, cd.id === 'aur' ? { dark: '#3a4a1c', light: '#b8a446' } : { dark: '#1f4a1f', light: '#5e9a3c' }); } });
    L.push({ id: 'ghirlanda', dist: 8.5, name: 'Ghirlanda de becuri', plan: true, span: [-6, 6],
      draw(c, A) { A.at(8.5); const hw = A.halfW(8.5) + 2; for (let x = -24; x <= 24; x += 6) if (Math.abs(x) < hw + 6) line(c, [[x, 0], [x, 2.7]], 0.06, '#3b3128'); for (let x = -24; x < 24; x += 6) { c.beginPath(); for (let u = 0; u <= 1.001; u += 0.05) { const X = x + u * 6, Y = 2.6 - Math.sin(u * Math.PI) * 0.45; u ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.lineWidth = 0.012; c.strokeStyle = '#2a2520'; c.stroke(); } },
      lights(A, cd) { const out = []; const hw = A.halfW(8.5) + 1; for (let x = -24; x < 24; x += 6) for (let u = 0.06; u < 1; u += 0.09) { const X = x + u * 6; if (Math.abs(X) > hw) continue; out.push({ x: X, y: 2.6 - Math.sin(u * Math.PI) * 0.45 - 0.04, r: 0.025, st: cd.fairy, col: [1, 0.78, 0.45] }); } return out; } });
    L.push({ id: 'gard', dist: 7, name: 'Gardul viu', plan: true, span: [-12, 12],
      draw(c, A, cd) { A.at(7); const hw = A.halfW(7) + 1; const r = rng(3); const base = cd.id === 'aur' ? '#3b4a1a' : '#1f4a20'; c.fillStyle = base; c.fillRect(-hw, 0, hw * 2, 1.25);
        for (let i = 0, n = Math.min(hw * 260, 2600); i < n; i++) { const x = (r() * 2 - 1) * hw, y = r() * 1.35; fillEll(c, x, y, 0.035 + r() * 0.03, 0.025 + r() * 0.02, mix(base, cd.id === 'aur' ? '#c9b25a' : '#7fb04a', r() * 0.9 * (0.4 + y / 1.35)), r() * 3); } } });
    // subiectul: portretul (desen detaliat)
    L.push({ id: 'subiect', dist: 3, name: 'Subiectul (portret)', subject: true, plan: true, span: [-0.3, 0.3],
      draw(c, A, cd) { A.at(3); drawPortrait(c, cd); } });
    L.push(...bands('iarba', zs, (c, A, cd, zn, zf, y0, y1) => {
      c.fillStyle = vgrad(c, y0, y1, [[0, mix(cd.grass[1], cd.sky[1], 0.25)], [1, cd.grass[0]]]); c.fillRect(0, y0, A.W, y1 - y0);
      scatter(c, A, hash('g' + zn), zn, zf, 1400, (x, y, s, r) => { line(c, [[x, y], [x + (r() - 0.5) * 0.03 * s, y - 0.07 * s]], Math.max(0.6, 0.01 * s), r() < 0.5 ? cd.grass[0] : mix(cd.grass[1], '#ffffff', 0.15)); });
      if (zn <= 3 && zf >= 3) { const p = A.P(0.05, 0, 3.02); fillEll(c, p[0], p[1], 0.32 * A.k / 3, 0.035 * A.k / 3, 'rgba(10,20,5,.45)'); }
    }));
    function drawPortrait(c, cd) {
      const skin = '#d7a587', skinD = '#b98468', hair = '#3a2416', coat = '#22525a', shirt = '#efe6d6';
      // picioarele și pantofii
      line(c, [[-0.09, 0.9], [-0.1, 0.05]], 0.15, '#2a3140'); line(c, [[0.09, 0.9], [0.11, 0.05]], 0.15, '#323a4c');
      fillEll(c, -0.11, 0.03, 0.1, 0.04, '#2a1c14'); fillEll(c, 0.12, 0.03, 0.1, 0.04, '#2a1c14');
      // părul din spate
      c.beginPath(); c.moveTo(-0.12, 1.36); c.quadraticCurveTo(-0.17, 1.62, -0.1, 1.77); c.quadraticCurveTo(0, 1.83, 0.1, 1.77); c.quadraticCurveTo(0.17, 1.62, 0.12, 1.36); c.closePath(); c.fillStyle = hair; c.fill();
      // haina
      c.beginPath(); c.moveTo(-0.22, 0.86); c.lineTo(-0.24, 1.3); c.quadraticCurveTo(-0.23, 1.44, -0.12, 1.47); c.lineTo(0.12, 1.47); c.quadraticCurveTo(0.23, 1.44, 0.24, 1.3); c.lineTo(0.22, 0.86); c.closePath();
      c.fillStyle = hgrad(c, -0.24, 0.24, [[0, shade('#22525a', 0.75)], [0.5, coat], [1, shade('#22525a', 0.9)]]); c.fill();
      poly(c, [[-0.06, 1.47], [0.06, 1.47], [0.0, 1.22]], shirt);
      poly(c, [[-0.06, 1.47], [-0.11, 1.46], [-0.02, 1.2]], shade('#22525a', 0.65)); poly(c, [[0.06, 1.47], [0.11, 1.46], [0.02, 1.2]], shade('#22525a', 0.65));
      for (let i = 0; i < 4; i++) fillEll(c, 0.025, 1.12 - i * 0.08, 0.008, 0.008, '#c9b28a');
      // brațele
      line(c, [[-0.22, 1.4], [-0.26, 1.1], [-0.24, 0.86]], 0.085, shade('#22525a', 0.8)); line(c, [[0.22, 1.4], [0.26, 1.1], [0.24, 0.86]], 0.085, shade('#22525a', 0.9));
      fillEll(c, -0.24, 0.82, 0.04, 0.05, skin); fillEll(c, 0.24, 0.82, 0.04, 0.05, skin);
      // gâtul
      c.fillStyle = skinD; c.fillRect(-0.035, 1.44, 0.07, 0.1);
      // capul
      ell(c, 0, 1.635, 0.083, 0.112); c.fillStyle = vgrad(c, 1.75, 1.52, [[0, '#e2b498'], [1, skin]]); c.fill();
      fillEll(c, -0.084, 1.63, 0.014, 0.024, skinD); fillEll(c, 0.084, 1.63, 0.014, 0.024, skinD);
      // umbrele pe față (după lumină)
      if (cd.face > 0) {
        c.save(); ell(c, 0, 1.635, 0.083, 0.112); c.clip();
        c.fillStyle = hgrad(c, -0.09, 0.09, [[0, `rgba(80,40,30,${cd.face * 0.2})`], [0.55, `rgba(80,40,30,${cd.face * 0.35})`], [1, `rgba(60,30,25,${cd.face * 0.95})`]]); c.fillRect(-0.1, 1.5, 0.2, 0.3);
        if (cd.top) { fillEll(c, -0.034, 1.655, 0.03, 0.012, `rgba(60,30,25,${cd.face * 0.7})`); fillEll(c, 0.034, 1.655, 0.03, 0.012, `rgba(60,30,25,${cd.face * 0.7})`); fillEll(c, 0.0, 1.56, 0.045, 0.012, `rgba(60,30,25,${cd.face * 0.5})`); }
        c.restore();
      }
      // ochii
      [-1, 1].forEach((s) => {
        const ex = s * 0.034, ey = 1.648;
        fillEll(c, ex, ey, 0.017, 0.0085, '#f4eee8');
        fillEll(c, ex + s * 0.001, ey, 0.0072, 0.0072, '#5a3b22'); fillEll(c, ex + s * 0.001, ey, 0.0034, 0.0034, '#120a06');
        fillEll(c, ex - 0.002, ey + 0.0025, 0.0016, 0.0016, '#ffffff');
        line(c, [[ex - 0.018, ey + 0.004], [ex, ey + 0.009], [ex + 0.018, ey + 0.004]], 0.0028, '#2a1810');
        line(c, [[ex - 0.02, ey + 0.023], [ex - 0.002, ey + 0.028], [ex + 0.018, ey + 0.024]], 0.006, '#3a2416');
      });
      // nasul și gura
      line(c, [[0.004, 1.64], [0.01, 1.6], [-0.002, 1.588]], 0.004, 'rgba(150,90,70,.7)');
      fillEll(c, -0.009, 1.59, 0.005, 0.003, 'rgba(110,60,45,.6)'); fillEll(c, 0.011, 1.59, 0.005, 0.003, 'rgba(110,60,45,.6)');
      c.beginPath(); c.moveTo(-0.026, 1.563); c.quadraticCurveTo(0, 1.572, 0.026, 1.563); c.quadraticCurveTo(0, 1.548, -0.026, 1.563); c.fillStyle = '#b4646a'; c.fill();
      line(c, [[-0.026, 1.563], [0, 1.566], [0.026, 1.563]], 0.0018, '#7a3a3e');
      fillEll(c, -0.05, 1.6, 0.016, 0.01, 'rgba(220,120,110,.1)'); fillEll(c, 0.05, 1.6, 0.016, 0.01, 'rgba(220,120,110,.1)');
      // părul din față, cu fire fine (se vede bine dacă e clar sau nu)
      c.beginPath(); c.moveTo(-0.092, 1.6); c.quadraticCurveTo(-0.1, 1.77, 0.0, 1.765); c.quadraticCurveTo(0.1, 1.77, 0.094, 1.6); c.quadraticCurveTo(0.08, 1.71, 0.02, 1.72); c.quadraticCurveTo(-0.04, 1.73, -0.07, 1.68); c.quadraticCurveTo(-0.085, 1.64, -0.092, 1.6); c.fillStyle = hair; c.fill();
      const r = rng(21);
      c.save(); c.beginPath(); c.rect(-0.3, 1.2, 0.6, 0.7); c.ellipse(0, 1.625, 0.082, 0.104, 0, 0, Math.PI * 2); c.clip('evenodd');
      for (let i = 0; i < 90; i++) { const a = -1.4 + r() * 2.8, x0 = Math.sin(a) * 0.08, y0 = 1.635 + Math.cos(a) * 0.11; line(c, [[x0, y0], [x0 * 1.3 + (r() - 0.5) * 0.03, y0 - 0.06 - r() * 0.15]], 0.0016, r() < 0.5 ? '#5a3a24' : '#24160e'); }
      c.restore();
      // lumina din spate (ora de aur): contur luminos pe partea dinspre soare
      if (cd.rim) {
        c.save(); c.beginPath(); c.rect(-0.4, 0.8, 0.36, 1.2); c.clip(); c.globalAlpha = 0.9; c.strokeStyle = '#ffd59a'; c.lineWidth = 0.01;
        c.beginPath(); c.moveTo(-0.12, 1.36); c.quadraticCurveTo(-0.17, 1.62, -0.1, 1.77); c.quadraticCurveTo(0, 1.83, 0.1, 1.77); c.stroke();
        c.beginPath(); c.moveTo(-0.22, 0.86); c.lineTo(-0.24, 1.3); c.quadraticCurveTo(-0.23, 1.44, -0.12, 1.47); c.stroke();
        c.restore();
      }
    }
    return { id: 'portret', name: 'Portret în parc', camH: 1.55, conds, layers: L, subjectName: 'Subiectul',
      defaults: { focal: 85, focus: 3, ai: 9, ti: 48, ii: 0, sensor: 'ff', support: 'mana', is: false },
      planMax: 40 };
  })();

  /* =============== 2. STRADĂ ÎN ZI ÎNNORATĂ =============== */
  const street = (() => {
    const zs = [1, 3, 6.5, 8.5, 10, 12, 14.5, 16.5, 19, 20, 24];
    const conds = [
      { id: 'innorat', name: 'Zi înnorată', ev: 13, tint: [0.98, 0.99, 1.02], sky: ['#9aa3ad', '#d2d6db'], lamps: 0, wet: false },
      { id: 'ploaie', name: 'Ploaie, cer greu', ev: 11, tint: [0.94, 0.98, 1.06], sky: ['#6c737c', '#9fa6ad'], lamps: 0, wet: true, carLights: 2 },
      { id: 'amurg', name: 'Amurg, felinarele aprinse', ev: 8, tint: [0.92, 0.96, 1.1], sky: ['#2b3a63', '#c98a6a'], lamps: 1, wet: false, carLights: 6, windows: true },
    ];
    const L = [];
    L.push(skyLayer('cer', (c, A, cd) => { c.fillStyle = vgrad(c, 0, A.cy, [[0, cd.sky[0]], [1, cd.sky[1]]]); c.fillRect(0, 0, A.W, A.H); const r = rng(4); for (let i = 0; i < 12; i++) cloud(c, A, -80 + i * 14, 10 + r() * 25, 12, cd.id === 'amurg' ? 'rgba(120,100,130,.35)' : 'rgba(255,255,255,.18)', r); }));
    L.push({ id: 'cladiri-departe', dist: 70, name: 'Clădiri în depărtare', plan: true, span: [-50, 50],
      draw(c, A, cd) { A.at(70); const r = rng(8); const hw = A.halfW(70) + 20; for (let x = -hw; x < hw; x += 12 + r() * 8) { c.fillStyle = mix(cd.sky[1], '#5b6470', 0.35 + r() * 0.2); c.fillRect(x, 0, 11, 25 + r() * 30); } } });
    const glass = (cd, seed) => { const r = rng(seed); return () => (cd.windows && r() < 0.55 ? (r() < 0.5 ? '#ffd28a' : '#f7c070') : (cd.wet ? '#4a5866' : '#55687a')); };
    L.push({ id: 'cladiri', dist: 24, name: 'Fațadele de vizavi', plan: true, span: [-30, 30],
      draw(c, A, cd) { A.at(24); const r = rng(12); const hw = A.halfW(24) + 10; const walls = ['#c9b79c', '#a7b3b8', '#d8c8a8', '#b7a08a', '#9fa9a0', '#cdbfb2']; let i = 0;
        for (let x = -hw; x < hw; i++) { const w = 9 + r() * 6, h = 14 + r() * 9; building(c, x, w, h, { wall: walls[i % walls.length], awning: i % 2 ? '#7a2e2e' : '#2e5a7a', glass: glass(cd, 100 + i), shopGlass: cd.windows ? '#e7b874' : '#5a6b78' }); x += w; } },
      emit(c, A, cd) { if (!cd.windows) return; A.at(24); const r = rng(12); const hw = A.halfW(24) + 10; let i = 0;
        for (let x = -hw; x < hw; i++) { const w = 9 + r() * 6, h = 14 + r() * 9; const cols = Math.max(2, Math.floor(w / 2.4)), cw = w / cols, floors = Math.floor((h - 4) / 3.1); const g = glass(cd, 100 + i);
          for (let f = 0; f < floors; f++) for (let j = 0; j < cols; j++) { const col = g(); if (col[1] === 'f') { c.fillStyle = 'rgba(255,200,130,.6)'; c.fillRect(x + j * cw + cw * 0.28, 4.2 + f * 3.1, cw * 0.44, 1.5); } }
          c.fillStyle = 'rgba(255,205,140,.7)'; for (let j = 0; j < cols; j++) c.fillRect(x + j * cw + 0.45, 0.25, cw - 0.9, 2.4); x += w; } },
      emitStops: 1.5 });
    L.push({ id: 'copaci', dist: 20, name: 'Copaci pe trotuarul de vizavi', plan: true, span: [-20, 20],
      draw(c, A, cd) { A.at(20); const r = rng(14); const hw = A.halfW(20) + 4; for (let x = -hw + r() * 6; x < hw; x += 11) tree(c, x, 0, 7.5, r, cd.id === 'amurg' ? { dark: '#1d2a22', light: '#4b5a45' } : { dark: '#2c4a2a', light: '#6f8f4a' }); } });
    const lampPost = (c, x, h) => { line(c, [[x, 0], [x, h]], 0.12, '#2a2f35'); line(c, [[x, h], [x + 0.6, h + 0.15]], 0.07, '#2a2f35'); fillRR(c, x + 0.4, h - 0.05, 0.45, 0.18, 0.05, '#20252b'); };
    L.push({ id: 'felinare', dist: 19, name: 'Felinarele de vizavi', plan: true, span: [-20, 20],
      draw(c, A) { A.at(19); const hw = A.halfW(19) + 2; for (let x = -40; x <= 40; x += 16) if (Math.abs(x) < hw + 2) lampPost(c, x, 5.2); },
      lights(A, cd) { if (!cd.lamps) return []; const hw = A.halfW(19) + 2; const out = []; for (let x = -40; x <= 40; x += 16) if (Math.abs(x) < hw + 2) out.push({ x: x + 0.62, y: 5.18, r: 0.16, st: 6.5, col: [1, 0.82, 0.55] }); return out; } });
    L.push({ id: 'masina', dist: 16.5, vx: -11, name: 'Mașina (40 km/h)', plan: true, span: [2, 6.4],
      draw(c, A, cd) { A.at(16.5); car(c, 4.2, 0, 4.4, -1, '#a32b2b', cd.id === 'amurg'); },
      lights(A, cd) { if (!cd.carLights) return []; return [{ x: 2.05, y: 0.58, r: 0.07, st: cd.carLights + 1, col: [1, 0.95, 0.85] }, { x: 6.35, y: 0.62, r: 0.06, st: cd.carLights - 1, col: [1, 0.12, 0.08] }]; } });
    L.push({ id: 'biciclist', dist: 12, vx: 5, name: 'Biciclistul (18 km/h)', plan: true, span: [-3.9, -2.1],
      draw(c, A, cd) { A.at(12); const x = -3; [[-3.5, 0.34], [-2.45, 0.34]].forEach(([wx, wy]) => { ell(c, wx, wy, 0.33, 0.33); c.lineWidth = 0.035; c.strokeStyle = '#151515'; c.stroke(); for (let i = 0; i < 8; i++) line(c, [[wx, wy], [wx + Math.cos(i * 0.785) * 0.32, wy + Math.sin(i * 0.785) * 0.32]], 0.006, '#777'); });
        line(c, [[-3.5, 0.34], [-3.0, 0.38], [-2.75, 0.9], [-3.15, 0.88], [-3.5, 0.34]], 0.035, '#2a6e9e'); line(c, [[-3.0, 0.38], [-3.15, 0.88]], 0.035, '#2a6e9e'); line(c, [[-2.75, 0.9], [-2.45, 0.34]], 0.035, '#2a6e9e'); line(c, [[-2.75, 0.9], [-2.7, 1.05]], 0.03, '#222');
        figure(c, { x: x - 0.15, y: 0.25, h: 1.72, view: 'side', dir: 1, pose: { tl: 70, sl: 10, tr: 35, sr: -20, al: 55, fl: 75, ar: 55, fr: 75, lean: 28 }, col: { top: cd.id === 'amurg' ? '#c9a227' : '#d9b52b', bottom: '#2b2d42', hair: '#3b2b20', skin: '#c99a7a' } }); } });
    L.push({ id: 'pieton2', dist: 8.5, vx: -1.3, name: 'Pieton (mers)', plan: true, span: [1.9, 2.5],
      draw(c, A) { A.at(8.5); figure(c, { x: 2.2, h: 1.68, view: 'side', dir: -1, pose: { tl: 22, sl: 10, tr: -18, sr: -30, al: -20, fl: -10, ar: 22, fr: 40 }, col: { top: '#6b3f6e', bottom: '#2a2a33', hair: '#1c1410', skin: '#b5835f' } }); fillRR(c, 2.05, 0.95, 0.25, 0.3, 0.04, '#3a2a1e'); } });
    L.push({ id: 'pieton1', dist: 6.5, vx: 1.4, name: 'Pieton cu umbrelă (mers)', plan: true, span: [-1.3, -0.7], subject: false,
      draw(c, A, cd) { A.at(6.5); figure(c, { x: -1.0, h: 1.8, view: 'side', dir: 1, pose: { tl: 24, sl: 12, tr: -20, sr: -32, al: -18, fl: -5, ar: 35, fr: 80 }, col: { top: '#2f4858', bottom: '#3c3c3c', hair: '#6b4a2b', skin: '#d0a383' } });
        if (cd.wet) { line(c, [[-0.82, 1.35], [-0.95, 2.05]], 0.02, '#222'); c.beginPath(); c.moveTo(-1.6, 1.95); c.quadraticCurveTo(-0.95, 2.45, -0.3, 1.95); c.closePath(); c.fillStyle = '#1f2f4a'; c.fill(); } } });
    L.push({ id: 'stalp', dist: 3, name: 'Stâlpul de iluminat (aproape)', plan: true, span: [-1.75, -1.45],
      draw(c, A) { A.at(3); lampPost(c, -1.6, 5.2); c.fillStyle = '#31363c'; c.fillRect(-1.72, 0, 0.24, 0.9); fillRR(c, -1.84, 1.35, 0.48, 0.66, 0.02, '#1f6f8b'); fillRR(c, -1.8, 1.39, 0.4, 0.4, 0.02, '#f2c14e'); c.fillStyle = '#ffffff'; c.fillRect(-1.8, 1.86, 0.3, 0.05); c.fillRect(-1.8, 1.94, 0.22, 0.04); },
      lights(A, cd) { return cd.lamps ? [{ x: -0.98, y: 5.18, r: 0.16, st: 6.5, col: [1, 0.82, 0.55] }] : []; } });
    const surf = (cd, Z) => (Z < 10 ? '#8d8a85' : Z < 10.25 ? '#b0aca4' : Z < 19 ? (cd.wet ? '#33373c' : '#4b4f55') : '#8f8b85');
    L.push(...bands('sol', zs, (c, A, cd, zn, zf, y0, y1) => {
      for (const [a, b] of [[zn, Math.min(zf, 10)], [Math.max(zn, 10), Math.min(zf, 10.25)], [Math.max(zn, 10.25), Math.min(zf, 19)], [Math.max(zn, 19), zf]]) {
        if (b <= a) continue; const ya = Math.min(A.H + 2, A.yAt(a)), yb = A.yAt(b); let col = surf(cd, (a + b) / 2); if (cd.id === 'amurg') col = shade(col, 0.85); c.fillStyle = col; c.fillRect(0, yb, A.W, ya - yb);
      }
      // dalele trotuarului și marcajul
      for (let z = Math.ceil(zn * 2) / 2; z < Math.min(zf, 10); z += 0.5) { const y = A.yAt(z); line(c, [[0, y], [A.W, y]], 0.8, 'rgba(0,0,0,.18)'); }
      for (let z = Math.ceil(zn * 2) / 2; z < zf; z += 0.5) if (z < 10) { const hw = A.halfW(z); for (let x = Math.floor(-hw); x < hw; x += 0.5) { const p = A.P(x, 0, z), q = A.P(x, 0, Math.min(z + 0.5, 10)); line(c, [p, q], 0.6, 'rgba(0,0,0,.14)'); } }
      if (zn <= 14.6 && zf >= 14.4) { const hw = A.halfW(14.5); for (let x = Math.floor(-hw / 6) * 6; x < hw; x += 6) { const p = A.P(x, 0, 14.4), q = A.P(x + 3, 0, 14.6); c.fillStyle = '#e8e6df'; c.fillRect(p[0], q[1], q[0] - p[0], Math.max(1, p[1] - q[1])); } }
      if (cd.wet) scatter(c, A, hash('w' + zn), zn, zf, 300, (x, y, s, r) => fillEll(c, x, y, 0.3 * s * r(), 0.02 * s, 'rgba(200,210,220,.12)'));
    }));
    return { id: 'strada', name: 'Stradă în oraș', camH: 1.6, conds, layers: L, subjectName: 'Pietonii',
      defaults: { focal: 35, focus: 6.5, ai: 15, ti: 36, ii: 0, sensor: 'ff', support: 'mana', is: false }, planMax: 30 };
  })();

  /* =============== 3. INTERIOR CU LUMINĂ CALDĂ =============== */
  const interior = (() => {
    const zs = [0.6, 1.9, 2.9, 3.1, 4.6];
    const conds = [
      { id: 'seara', name: 'Seara: veioză + plafonieră', ev: 7, tint: [1.12, 0.98, 0.78], wall: '#d9cbb3', window: 'night', ceiling: true, lamp: 6 },
      { id: 'veioza', name: 'Doar veioza', ev: 5, tint: [1.18, 0.95, 0.68], wall: '#b9a487', window: 'night', ceiling: false, lamp: 7.5, dark: true },
      { id: 'zi', name: 'Ziua, lumină de la fereastră', ev: 9, tint: [0.98, 1, 1.03], wall: '#e3dccf', window: 'day', ceiling: false, lamp: 2.5 },
    ];
    const L = [];
    L.push({ id: 'perete', dist: 4.6, name: 'Peretele cu biblioteca', plan: true, span: [-3.5, 3.5],
      draw(c, A, cd) { A.at(4.6); const hw = A.halfW(4.6) + 1, hh = A.halfH(4.6) + 3;
        c.fillStyle = vgrad(c, 2.7, 0, [[0, shade(cd.wall.replace('#', '#'), cd.dark ? 0.55 : 0.92)], [0.6, cd.wall], [1, shade(cd.wall, cd.dark ? 0.5 : 0.85)]]); c.fillRect(-hw, 0, hw * 2, 2.7);
        if (cd.dark) { const g = c.createRadialGradient(-0.85, 1.4, 0, -0.85, 1.4, 2.6); g.addColorStop(0, 'rgba(255,200,130,.35)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = g; c.fillRect(-hw, 0, hw * 2, 2.7); }
        c.fillStyle = shade('#efe9df', cd.dark ? 0.35 : 0.9); c.fillRect(-hw, 2.7, hw * 2, hh); // tavanul
        c.fillStyle = '#f2efe8'; c.fillRect(-hw, 0, hw * 2, 0.09);
        // biblioteca
        fillRR(c, -3.0, 0, 1.7, 2.2, 0.02, '#5b3c26'); const r = rng(31); const books = ['#7a2e2e', '#2e5a7a', '#c9a227', '#3c6e47', '#6b3f6e', '#d9d0c0', '#8a5a3a', '#244050'];
        for (let s = 0; s < 5; s++) { const y = 0.12 + s * 0.42; c.fillStyle = '#3b2616'; c.fillRect(-2.95, y - 0.03, 1.6, 0.03); for (let x = -2.93; x < -1.4;) { const w = 0.025 + r() * 0.035, h = 0.24 + r() * 0.12; c.fillStyle = books[(r() * books.length) | 0]; c.fillRect(x, y, w, h); x += w + 0.004; if (r() < 0.06) x += 0.08; } }
        // tabloul
        fillRR(c, -0.15, 1.35, 1.0, 0.7, 0.01, '#2a1d12'); c.fillStyle = vgrad(c, 2.0, 1.4, [[0, '#7fa3c0'], [0.5, '#e2c48a'], [1, '#4c6a3a']]); c.fillRect(-0.1, 1.4, 0.9, 0.6); fillEll(c, 0.55, 1.82, 0.06, 0.06, '#f7e6b0');
        // fereastra
        fillRR(c, 1.55, 0.85, 1.4, 1.55, 0.02, '#f1ede6'); c.fillStyle = cd.window === 'day' ? '#cfe2f2' : '#121a2a'; c.fillRect(1.62, 0.92, 1.26, 1.41); c.fillStyle = '#f1ede6'; c.fillRect(2.22, 0.92, 0.06, 1.41); c.fillRect(1.62, 1.6, 1.26, 0.05);
        if (cd.window !== 'day') { c.fillStyle = 'rgba(255,190,120,.12)'; c.fillRect(1.62, 0.92, 1.26, 1.41); }
        c.fillStyle = 'rgba(230,220,200,.85)'; c.fillRect(1.4, 0.8, 0.18, 1.75); c.fillRect(2.92, 0.8, 0.18, 1.75);
        // planta
        fillRR(c, 3.25, 0, 0.32, 0.36, 0.04, '#b5643c'); const rp = rng(4); for (let i = 0; i < 16; i++) { const a = -0.3 + rp() * 1.6 + Math.PI / 4; line(c, [[3.41, 0.34], [3.41 + Math.cos(a) * 0.55 * (rp() - 0.5) * 2, 0.34 + Math.sin(a) * 0.7]], 0.05, rp() < 0.5 ? '#2f6a2f' : '#4f8a3a'); }
        if (cd.ceiling) { fillEll(c, 0, 2.72, 0.35, 0.05, '#fff6e0'); } },
      emit(c, A, cd) { A.at(4.6); if (cd.window === 'day') { c.fillStyle = '#e8f2fc'; c.fillRect(1.62, 0.92, 0.6, 0.68); c.fillRect(2.28, 0.92, 0.6, 0.68); c.fillRect(1.62, 1.65, 0.6, 0.68); c.fillRect(2.28, 1.65, 0.6, 0.68); }
        if (cd.ceiling) fillEll(c, 0, 2.72, 0.33, 0.045, '#fff2d8'); },
      emitStops: (cd) => (cd.window === 'day' ? 3.2 : 4.5) });
    L.push(...bands('podea', zs, (c, A, cd, zn, zf, y0, y1) => {
      c.fillStyle = vgrad(c, y0, y1, [[0, cd.dark ? '#3a2616' : '#7a5232'], [1, cd.dark ? '#24170e' : '#5a3a22']]); c.fillRect(0, y0, A.W, y1 - y0);
      for (let x = -12; x <= 12; x += 0.18) { const p = A.P(x, 0, zn), q = A.P(x, 0, zf); line(c, [p, q], 0.8, 'rgba(30,15,5,.35)'); }
      const r = rng(hash('p' + zn)); for (let z = zn; z < zf; z += 0.6) { const y = A.yAt(z); for (let x = -8; x < 8; x += 1.2 + r()) { const p = A.P(x, 0, z), q = A.P(x + 0.18, 0, z); line(c, [p, q], 0.8, 'rgba(30,15,5,.4)'); } }
      // covorul
      const za = Math.max(zn, 1.9), zb = Math.min(zf, 3.6);
      if (zb > za) { const a = A.P(-1.3, 0, za), b = A.P(1.6, 0, za), cc = A.P(1.6, 0, zb), d = A.P(-1.3, 0, zb); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(cc[0], cc[1]); c.lineTo(d[0], d[1]); c.closePath(); c.fillStyle = cd.dark ? '#3a1e22' : '#7a3a40'; c.fill(); c.lineWidth = 3; c.strokeStyle = cd.dark ? '#5a4a30' : '#c9a86a'; c.stroke(); }
    }));
    L.push({ id: 'veioza', dist: 3.1, name: 'Lampa de podea', plan: true, span: [-1.05, -0.65],
      draw(c, A, cd) { A.at(3.1); fillEll(c, -0.85, 0.02, 0.18, 0.03, '#2a2622'); line(c, [[-0.85, 0], [-0.85, 1.35]], 0.025, '#3a332c'); poly(c, [[-1.06, 1.33], [-0.64, 1.33], [-0.72, 1.62], [-0.98, 1.62]], '#f2e2c0'); },
      emit(c, A) { A.at(3.1); poly(c, [[-1.06, 1.33], [-0.64, 1.33], [-0.72, 1.62], [-0.98, 1.62]], '#ffe6b8'); },
      emitStops: (cd) => cd.lamp - 2.5,
      lights(A, cd) { return [{ x: -0.85, y: 1.33, r: 0.05, st: cd.lamp + 1.5, col: [1, 0.8, 0.5] }]; } });
    L.push({ id: 'subiect', dist: 2.9, name: 'Cititorul din fotoliu', subject: true, plan: true, span: [-0.45, 0.75],
      draw(c, A, cd) { A.at(2.9); const k = cd.dark ? 0.7 : 1;
        fillRR(c, -0.45, 0.0, 1.2, 0.95, 0.12, shade('#6b2f2f', k)); fillRR(c, -0.38, 0.38, 1.06, 0.95, 0.15, shade('#7e3838', k));
        fillRR(c, -0.5, 0.35, 0.22, 0.6, 0.08, shade('#5e2828', k)); fillRR(c, 0.58, 0.35, 0.22, 0.6, 0.08, shade('#5e2828', k));
        // persoana așezată
        line(c, [[0.0, 0.58], [0.32, 0.6], [0.34, 0.12]], 0.13, shade('#3a4a5a', k)); line(c, [[0.18, 0.56], [0.5, 0.58], [0.52, 0.12]], 0.13, shade('#44566a', k));
        fillEll(c, 0.38, 0.06, 0.09, 0.04, '#2a2018'); fillEll(c, 0.56, 0.06, 0.09, 0.04, '#2a2018');
        c.beginPath(); c.moveTo(-0.05, 0.55); c.lineTo(0.33, 0.55); c.quadraticCurveTo(0.36, 0.9, 0.3, 1.05); c.lineTo(-0.02, 1.07); c.quadraticCurveTo(-0.09, 0.85, -0.05, 0.55); c.closePath(); c.fillStyle = shade('#c9a227', k * 0.9); c.fill();
        line(c, [[0.24, 1.02], [0.36, 0.8], [0.5, 0.88]], 0.07, shade('#c9a227', k * 0.85));
        fillEll(c, 0.14, 1.19, 0.075, 0.095, shade('#d4a07e', k)); c.beginPath(); c.ellipse(0.12, 1.23, 0.08, 0.08, 0, 0, Math.PI); c.fillStyle = '#2a1a10'; c.fill(); fillEll(c, 0.2, 1.17, 0.008, 0.004, '#2a1a10');
        // cartea
        poly(c, [[0.36, 0.86], [0.55, 0.95], [0.6, 0.86], [0.42, 0.76]], '#f4efe2'); line(c, [[0.42, 0.76], [0.6, 0.86]], 0.012, '#7a2e2e');
        // lumina caldă dinspre veioză
        c.save(); c.globalCompositeOperation = 'source-atop'; const g = c.createRadialGradient(-0.85, 1.4, 0, -0.85, 1.4, 1.6); g.addColorStop(0, 'rgba(255,190,110,.35)'); g.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = g; c.fillRect(-1, 0, 2, 1.6); c.restore(); } });
    L.push({ id: 'masa', dist: 1.9, name: 'Măsuța cu lumânarea', plan: true, span: [-0.2, 0.6],
      draw(c, A, cd) { A.at(1.9); const k = cd.dark ? 0.6 : 1; fillRR(c, -0.25, 0.5, 0.9, 0.05, 0.01, shade('#3b2616', k)); line(c, [[-0.18, 0.5], [-0.18, 0]], 0.04, shade('#2b1a0e', k)); line(c, [[0.58, 0.5], [0.58, 0]], 0.04, shade('#2b1a0e', k));
        fillRR(c, 0.28, 0.55, 0.08, 0.1, 0.01, '#f0ece2'); c.beginPath(); c.arc(0.37, 0.6, 0.025, -1.4, 1.4); c.lineWidth = 0.01; c.strokeStyle = '#f0ece2'; c.stroke();
        fillRR(c, 0.02, 0.55, 0.06, 0.13, 0.01, '#f5efdc'); fillEll(c, 0.05, 0.715, 0.008, 0.02, '#ffcf7a'); },
      emit(c, A) { A.at(1.9); fillEll(c, 0.05, 0.715, 0.008, 0.02, '#ffe0a0'); }, emitStops: (cd) => cd.lamp - 1,
      lights(A, cd) { return [{ x: 0.05, y: 0.72, r: 0.008, st: cd.lamp, col: [1, 0.75, 0.4] }]; } });
    return { id: 'interior', name: 'Interior, lumină caldă', camH: 1.05, conds, layers: L, subjectName: 'Cititorul',
      defaults: { focal: 35, focus: 2.9, ai: 6, ti: 30, ii: 3, sensor: 'ff', support: 'mana', is: false }, planMax: 5 };
  })();

  /* =============== 4. CONCERT =============== */
  const concert = (() => {
    const zs = [1, 2.2, 4, 7, 11];
    const stageZs = [11, 12.5, 13.5, 15.5, 18];
    const conds = [
      { id: 'puternic', name: 'Lumini de scenă puternice', ev: 9, wash: ['#ffb36b', '#ff5ea8'], beam: [1, 0.75, 0.45], lit: 1 },
      { id: 'atmosfera', name: 'Lumini de atmosferă (albastru, mov)', ev: 7, wash: ['#4b6bff', '#a64bff'], beam: [0.45, 0.4, 1], lit: 0.75 },
    ];
    const L = [];
    L.push({ id: 'ecran', dist: 18, name: 'Ecranul LED din fundal', noFocus: false, plan: true, span: [-8, 8],
      draw(c, A, cd) { A.at(18); const hw = A.halfW(18) + 2, hh = A.halfH(18) + 4; c.fillStyle = '#07070b'; c.fillRect(-hw, -1, hw * 2, hh + 12); c.fillStyle = '#111118'; c.fillRect(-7, 1.2, 14, 7.5); },
      emit(c, A, cd) { A.at(18); c.fillStyle = hgrad(c, -7, 7, [[0, cd.wash[0]], [0.5, cd.wash[1]], [1, cd.wash[0]]]); c.fillRect(-7, 1.4, 14, 7.1); c.fillStyle = 'rgba(0,0,0,.55)'; for (let x = -7; x < 7; x += 0.35) c.fillRect(x, 1.4, 0.05, 7.1); for (let y = 1.4; y < 8.5; y += 0.35) c.fillRect(-7, y, 14, 0.05); },
      emitStops: (cd) => cd.lit * 0.6 - 0.9 });
    L.push({ id: 'lumini', dist: 15, name: 'Proiectoarele de pe truss', plan: true, span: [-6, 6],
      draw(c, A) { A.at(15); line(c, [[-12, 7.6], [12, 7.6]], 0.25, '#2a2a30'); line(c, [[-12, 7.95], [12, 7.95]], 0.12, '#2a2a30'); for (let x = -12; x < 12; x += 0.5) line(c, [[x, 7.6], [x + 0.25, 7.95]], 0.04, '#2a2a30'); for (let x = -6; x <= 6; x += 2) fillRR(c, x - 0.22, 7.15, 0.44, 0.42, 0.06, '#18181c'); },
      emit(c, A, cd) { A.at(15); for (let x = -6; x <= 6; x += 2) { const tx = x * 0.45 + (x % 4 ? 0.8 : -0.8); const g = c.createLinearGradient(x, 7.2, tx, 1.2); const col = x % 4 ? cd.wash[1] : cd.wash[0]; g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.16; poly(c, [[x - 0.15, 7.2], [x + 0.15, 7.2], [tx + 1.3, 1.2], [tx - 1.3, 1.2]], g); } c.globalAlpha = 1; },
      emitStops: (cd) => 1 + cd.lit,
      lights(A, cd) { const out = []; for (let x = -6; x <= 6; x += 2) out.push({ x, y: 7.2, r: 0.12, st: 7 + cd.lit, col: x % 4 ? [1, 0.5, 0.85] : cd.beam }); return out; } });
    const stageLit = (c, cd, x0, y0, w, h) => { c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = hgrad(c, x0, x0 + w, [[0, `rgba(${cd.id === 'puternic' ? '255,120,180' : '120,90,255'},.35)`], [0.5, 'rgba(0,0,0,0)'], [1, `rgba(${cd.id === 'puternic' ? '255,170,90' : '90,120,255'},.35)`]]); c.fillRect(x0, y0, w, h); c.restore(); };
    L.push({ id: 'baterist', dist: 15.5, vx: 1.2, name: 'Bateristul', plan: true, span: [1.4, 3.2],
      draw(c, A, cd) { A.at(15.5); const y = 1.2; figure(c, { x: 2.3, y: y + 0.2, h: 1.6, pose: { al: 70, fl: 120, ar: 60, fr: 100, tl: 70, sl: 0, tr: 70, sr: 0 }, col: { top: '#222', bottom: '#151515', hair: '#111', skin: '#9a6e52' } });
        fillEll(c, 2.3, y + 0.42, 0.42, 0.42, '#1b1b22'); fillEll(c, 2.3, y + 0.42, 0.35, 0.35, '#d8d0c0'); fillEll(c, 1.75, y + 0.85, 0.22, 0.1, '#1b1b22'); fillEll(c, 2.85, y + 0.85, 0.22, 0.1, '#1b1b22'); fillEll(c, 1.55, y + 1.35, 0.3, 0.04, '#c9a227'); fillEll(c, 3.05, y + 1.45, 0.3, 0.04, '#c9a227');
        line(c, [[1.55, y + 1.35], [1.55, y]], 0.025, '#555'); line(c, [[3.05, y + 1.45], [3.05, y]], 0.025, '#555'); stageLit(c, cd, 1.2, y, 2.2, 2); } });
    L.push({ id: 'chitarist', dist: 13.5, vx: 0.9, name: 'Chitaristul', plan: true, span: [-3, -2.2],
      draw(c, A, cd) { A.at(13.5); const y = 1.2; figure(c, { x: -2.6, y, h: 1.8, pose: { tl: -12, sl: -5, tr: 16, sr: 8, al: 40, fl: 95, ar: 30, fr: 110 }, col: { top: '#5a1e1e', bottom: '#141414', hair: '#d9c08a', skin: '#d2a68a' } });
        c.save(); c.translate(-2.55, y + 1.12); c.rotate(-0.45); fillEll(c, 0, 0, 0.2, 0.15, '#c9a227'); fillEll(c, 0.03, 0.0, 0.05, 0.05, '#2a1a0a'); c.fillStyle = '#3b2616'; c.fillRect(0.12, -0.025, 0.55, 0.05); c.restore(); stageLit(c, cd, -3.1, y, 1.2, 2); } });
    L.push({ id: 'subiect', dist: 12.5, vx: 0.5, name: 'Solista', subject: true, plan: true, span: [-0.2, 0.6],
      draw(c, A, cd) { A.at(12.5); const y = 1.2; line(c, [[0.55, y], [0.55, y + 1.45], [0.35, y + 1.52]], 0.025, '#333');
        figure(c, { x: 0.2, y, h: 1.72, pose: { tl: -6, sl: -3, tr: 8, sr: 4, al: 25, fl: 15, ar: 70, fr: 150 }, col: { top: '#e9e4f0', bottom: '#1c1c24', hair: '#2a1208', skin: '#c99272' } });
        fillEll(c, 0.33, y + 1.52, 0.025, 0.04, '#222');
        c.save(); c.globalCompositeOperation = 'source-atop'; const g = c.createLinearGradient(-0.3, y + 2, 0.7, y); g.addColorStop(0, 'rgba(255,240,220,.4)'); g.addColorStop(1, 'rgba(255,120,180,.15)'); c.fillStyle = g; c.fillRect(-0.4, y, 1.2, 2); c.restore(); } });
    L.push(...bands('scena', stageZs, (c, A, cd, zn, zf, y0, y1) => { c.fillStyle = vgrad(c, y0, y1, [[0, '#120e18'], [1, '#1e1824']]); c.fillRect(0, y0, A.W, y1 - y0); }, 1.2));
    L.push({ id: 'scena-fata', dist: 11, name: 'Marginea scenei', plan: true, span: [-9, 9],
      draw(c, A, cd) { A.at(11); const hw = A.halfW(11) + 1; c.fillStyle = '#0c0a10'; c.fillRect(-hw, 0, hw * 2, 1.2); fillRR(c, -1.4, 1.2, 0.6, 0.3, 0.04, '#141418'); fillRR(c, 1.3, 1.2, 0.6, 0.3, 0.04, '#141418'); } });
    L.push(...bands('sala', zs, (c, A, cd, zn, zf, y0, y1) => { c.fillStyle = '#08070a'; c.fillRect(0, y0, A.W, y1 - y0); }));
    const crowd = (id, Z, edge, scale, seed, phones) => ({ id, dist: Z, name: 'Publicul', plan: true, span: [-6, 6], noFocus: false,
      draw(c, A, cd) { A.at(Z); const r = rng(seed); const hw = A.halfW(Z) + 0.6; for (let x = -hw; x < hw; x += (0.42 + r() * 0.2) * scale) { const hy = 1.5 + r() * 0.2, s = scale; if (edge && Math.abs(x) < edge) continue;
        const col = mix('#0b0a0e', cd.id === 'puternic' ? '#3a2430' : '#1e1e3a', r() * 0.6);
        fillEll(c, x, hy - 0.32 * s, 0.24 * s, 0.22 * s, col); c.fillRect(x - 0.24 * s, -1, 0.48 * s, hy - 0.32 * s + 1); fillEll(c, x, hy, 0.1 * s, 0.12 * s, col);
        c.save(); c.globalAlpha = 0.5; c.beginPath(); c.arc(x, hy, 0.1 * s, 0.3, 2.6); c.lineWidth = 0.02 * s; c.strokeStyle = cd.wash[(r() * 2) | 0]; c.stroke(); c.restore();
        if (r() < 0.12) { line(c, [[x + 0.15 * s, hy - 0.25 * s], [x + 0.3 * s, hy + 0.45 * s]], 0.08 * s, col); } } },
      emit: phones ? (c, A) => { A.at(Z); const r = rng(seed + 1); for (let i = 0; i < 3; i++) { const x = (r() - 0.5) * 3; fillRR(c, x, 1.95 + r() * 0.2, 0.07, 0.13, 0.01, '#cfe6ff'); } } : null, emitStops: 1 });
    L.push(crowd('public3', 7, 0, 1, 51, false), crowd('public2', 4, 0.5, 1.05, 52, false), crowd('public1', 2.2, 0.9, 1.1, 53, false));
    return { id: 'concert', name: 'Concert', camH: 1.85, conds, layers: L, subjectName: 'Solista',
      defaults: { focal: 85, focus: 12.5, ai: 6, ti: 33, ii: 0, sensor: 'ff', support: 'mana', is: false }, planMax: 20 };
  })();

  /* =============== 5. NOAPTE, MAȘINI ÎN MIȘCARE =============== */
  const night = (() => {
    const zs = [1.5, 8.5, 9, 11.5, 16, 18, 20, 26];
    const conds = [
      { id: 'noapte', name: 'Noapte', ev: 4, tint: [1.04, 0.98, 0.9], sky: ['#05070d', '#1a1d2a'], k: 0.75 },
      { id: 'albastra', name: 'Ora albastră', ev: 6.5, tint: [0.95, 0.98, 1.08], sky: ['#0f2350', '#4a6aa8'], k: 1 },
    ];
    const L = [];
    L.push(skyLayer('cer', (c, A, cd) => { c.fillStyle = vgrad(c, 0, A.cy, [[0, cd.sky[0]], [1, cd.sky[1]]]); c.fillRect(0, 0, A.W, A.H); }));
    L.push({ id: 'oras', dist: 150, name: 'Orașul în depărtare', plan: true, span: [-80, 80],
      draw(c, A, cd) { A.at(150); const r = rng(77); const hw = A.halfW(150) + 30; for (let x = -hw; x < hw; x += 10 + r() * 12) { c.fillStyle = cd.id === 'noapte' ? '#0b0d14' : '#1c2a48'; c.fillRect(x, 0, 9 + r() * 7, 18 + r() * 45); } },
      emit(c, A) { A.at(150); const r = rng(77); const hw = A.halfW(150) + 30; for (let x = -hw; x < hw; x += 10 + r() * 12) { const w = 9 + r() * 7, h = 18 + r() * 45; c.fillStyle = '#ffcf8a'; for (let i = 0; i < h * w / 30; i++) if (r() < 0.6) c.fillRect(x + r() * w, r() * h, 0.9, 0.7); } }, emitStops: 3 });
    L.push({ id: 'cladiri', dist: 26, name: 'Clădirile cu vitrine', plan: true, span: [-30, 30],
      draw(c, A, cd) { A.at(26); const r = rng(61); const hw = A.halfW(26) + 10; let i = 0; for (let x = -hw; x < hw; i++) { const w = 9 + r() * 7, h = 13 + r() * 10; building(c, x, w, h, { wall: shade(['#6a5f58', '#4f5862', '#6b6152', '#5a5048'][i % 4], cd.k), frame: shade('#8a8278', cd.k), base: '#3a3632', glass: () => '#151a22', shop: '#1a1a1e', shopGlass: '#2a2a30' }); x += w; } },
      emit(c, A, cd) { A.at(26); const r = rng(61); const hw = A.halfW(26) + 10; let i = 0; for (let x = -hw; x < hw; i++) { const w = 9 + r() * 7, h = 13 + r() * 10; const cols = Math.max(2, Math.floor(w / 2.4)), cw = w / cols, floors = Math.floor((h - 4) / 3.1); const rr2 = rng(900 + i);
        for (let f = 0; f < floors; f++) for (let j = 0; j < cols; j++) if (rr2() < 0.45) { c.fillStyle = rr2() < 0.7 ? '#ffc779' : '#cfe0ff'; c.fillRect(x + j * cw + cw * 0.28, 4.2 + f * 3.1, cw * 0.44, 1.5); }
        for (let j = 0; j < cols; j++) if (rr2() < 0.7) { c.fillStyle = rr2() < 0.5 ? '#b98a52' : '#8f6a48'; c.fillRect(x + j * cw + 0.45, 0.25, cw - 0.9, 2.4); }
        if (i % 3 === 1) { c.lineWidth = 0.12; c.strokeStyle = i % 2 ? '#ff4fa3' : '#4ff0ff'; c.strokeRect(x + 1, 3.4, Math.min(5, w - 2), 0.9); } x += w; } },
      emitStops: 0.9 });
    const lamp = (c, x, h) => { line(c, [[x, 0], [x, h]], 0.13, '#15171a'); line(c, [[x, h], [x - 0.7, h + 0.2]], 0.08, '#15171a'); fillRR(c, x - 1.0, h, 0.5, 0.16, 0.05, '#101215'); };
    L.push({ id: 'felinare', dist: 18, name: 'Felinarele de vizavi', plan: true, span: [-20, 20],
      draw(c, A) { A.at(18); const hw = A.halfW(18) + 2; for (let x = -45; x <= 45; x += 15) if (Math.abs(x) < hw + 2) lamp(c, x, 5.6); },
      lights(A) { const hw = A.halfW(18) + 2; const o = []; for (let x = -45; x <= 45; x += 15) if (Math.abs(x) < hw + 2) o.push({ x: x - 0.75, y: 5.58, r: 0.18, st: 9, col: [1, 0.72, 0.4] }); return o; } });
    L.push({ id: 'masina2', dist: 16, vx: -9, name: 'Mașina de pe banda opusă (32 km/h)', plan: true, span: [3, 7.2],
      draw(c, A, cd) { A.at(16); car(c, 5.1, 0, 4.3, -1, shade('#2f4f7a', cd.k), true); },
      lights() { return [{ x: 2.95, y: 0.6, r: 0.07, st: 10, col: [1, 0.95, 0.85] }, { x: 7.2, y: 0.64, r: 0.06, st: 7.5, col: [1, 0.1, 0.06] }]; } });
    L.push({ id: 'subiect', dist: 11.5, vx: 14, name: 'Mașina (50 km/h)', subject: true, plan: true, span: [-3.2, 1.3],
      draw(c, A, cd) { A.at(11.5); car(c, -1.0, 0, 4.5, 1, shade('#c9c4b8', cd.k), true); },
      lights() { return [{ x: 1.2, y: 0.58, r: 0.075, st: 10.5, col: [1, 0.96, 0.88] }, { x: -3.18, y: 0.62, r: 0.065, st: 8, col: [1, 0.08, 0.05] }]; } });
    L.push({ id: 'stalp', dist: 8.5, name: 'Felinarul de pe trotuar', plan: true, span: [-3.8, -3.2],
      draw(c, A) { A.at(8.5); lamp(c, -3.5, 5.6); c.fillStyle = '#121416'; c.fillRect(1.5, 0, 0.18, 0.9); c.fillRect(4.5, 0, 0.18, 0.9); },
      lights() { return [{ x: -4.25, y: 5.58, r: 0.18, st: 9, col: [1, 0.72, 0.4] }]; } });
    L.push(...bands('sol', zs, (c, A, cd, zn, zf) => {
      for (const [a, b, col] of [[zn, Math.min(zf, 9), '#2a2826'], [Math.max(zn, 9), Math.min(zf, 20), '#141518'], [Math.max(zn, 20), zf, '#2a2826']]) { if (b <= a) continue; const ya = Math.min(A.H + 2, A.yAt(a)), yb = A.yAt(b); c.fillStyle = shade(col, cd.k * 1.1); c.fillRect(0, yb, A.W, ya - yb); }
      if (zn <= 14.6 && zf >= 14.4) { const hw = A.halfW(14.5); for (let x = Math.floor(-hw / 6) * 6; x < hw; x += 6) { const p = A.P(x, 0, 14.4), q = A.P(x + 3, 0, 14.6); c.fillStyle = '#a9a69d'; c.fillRect(p[0], q[1], q[0] - p[0], Math.max(1, p[1] - q[1])); } }
      const g = A.P(-4.25, 0, 9.5); const rg = c.createRadialGradient(g[0], g[1], 0, g[0], g[1], A.k * 0.35); rg.addColorStop(0, 'rgba(255,190,110,.35)'); rg.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = rg; c.fillRect(0, 0, A.W, A.H);
    }));
    return { id: 'noapte', name: 'Noapte, mașini în mișcare', camH: 1.5, conds, layers: L, subjectName: 'Mașina',
      defaults: { focal: 35, focus: 11.5, ai: 6, ti: 33, ii: 15, sensor: 'ff', support: 'mana', is: false }, planMax: 30 };
  })();

  /* =============== 6. FOTBALISTUL CARE ȘUTEAZĂ =============== */
  const football = (() => {
    const zs = [2.5, 4, 10, 16, 22, 33.5, 45];
    const conds = [
      { id: 'soare', name: 'Zi însorită', ev: 15, tint: [1, 1, 0.98], sky: ['#2f6fc4', '#a6ccef'], grass: ['#2f7a2a', '#3f9a35'], shadow: 0.5, boards: 0.5, stands: 1 },
      { id: 'innorat', name: 'Înnorat', ev: 13, tint: [0.97, 0.99, 1.03], sky: ['#8c96a2', '#c7ccd3'], grass: ['#2c6a2c', '#377c35'], shadow: 0.15, boards: 1, stands: 0.85 },
      { id: 'nocturna', name: 'Meci în nocturnă', ev: 9.5, tint: [1, 1, 1.02], sky: ['#03050a', '#111726'], grass: ['#2a7432', '#349040'], shadow: 0.3, boards: 2.5, stands: 0.55, night: true },
    ];
    const L = [];
    L.push(skyLayer('cer', (c, A, cd) => { c.fillStyle = vgrad(c, 0, A.cy, [[0, cd.sky[0]], [1, cd.sky[1]]]); c.fillRect(0, 0, A.W, A.H); }));
    L.push({ id: 'tribuna', dist: 70, name: 'Tribuna cu spectatori', plan: true, span: [-70, 70],
      draw(c, A, cd) { A.at(70); const hw = A.halfW(70) + 10; const r = rng(91);
        c.fillStyle = shade('#3a3f48', cd.stands); c.fillRect(-hw, 0, hw * 2, 22); c.fillStyle = shade('#c9ccd2', cd.stands); c.fillRect(-hw, 22, hw * 2, 1.2); c.fillStyle = shade('#5a6068', cd.stands); c.fillRect(-hw, 23.2, hw * 2, 3);
        const cols = ['#c0392b', '#ecf0f1', '#2c3e50', '#f1c40f', '#7f8c8d', '#d35400', '#ffffff', '#16a085'];
        for (let row = 0; row < 26; row++) { const y = 1.2 + row * 0.78; c.fillStyle = shade('#2a2e35', cd.stands); c.fillRect(-hw, y - 0.1, hw * 2, 0.08); for (let x = -hw; x < hw; x += 0.52) { if (r() < 0.12) continue; c.fillStyle = shade(cols[(r() * cols.length) | 0], cd.stands * (0.7 + r() * 0.3)); c.fillRect(x + r() * 0.1, y, 0.34, 0.42); fillEll(c, x + 0.17, y + 0.55, 0.12, 0.13, shade('#c69c7d', cd.stands * (0.6 + r() * 0.4))); } }
        [-48, 48].forEach((x) => { line(c, [[x, 0], [x, 38]], 1.2, '#2a2e35'); fillRR(c, x - 4, 38, 8, 4.5, 0.2, '#23262c'); }); },
      emit(c, A, cd) { if (!cd.night) return; A.at(70); [-48, 48].forEach((x) => { c.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) fillRR(c, x - 3.5 + i * 1.8, 38.5 + j * 1.35, 1.4, 1.0, 0.2, '#f4f8ff'); }); },
      emitStops: 9,
      lights(A, cd) { if (!cd.night) return []; const o = []; [-48, 48].forEach((x) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) o.push({ x: x - 2.8 + i * 1.8, y: 39 + j * 1.35, r: 0.5, st: 11, col: [0.95, 0.97, 1] }); }); return o; } });
    L.push({ id: 'panouri', dist: 45, name: 'Panourile publicitare', plan: true, span: [-40, 40],
      draw(c, A) { A.at(45); const hw = A.halfW(45) + 4; c.fillStyle = '#111'; c.fillRect(-hw, 0, hw * 2, 1.0); },
      emit(c, A) { A.at(45); const hw = A.halfW(45) + 4; const cols = ['#1e88e5', '#e53935', '#fdd835', '#43a047', '#ffffff']; let i = 0; for (let x = -hw; x < hw; x += 8, i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(x, 0.1, 7.8, 0.8); c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x + 1.5, 0.35, 4.5, 0.3); } },
      emitStops: (cd) => cd.boards });
    L.push({ id: 'poarta', dist: 33.5, name: 'Poarta și portarul', plan: true, span: [9.5, 16.8],
      draw(c, A, cd) { A.at(33.5); c.save(); c.globalAlpha = 0.5; c.lineWidth = 0.02; c.strokeStyle = '#e8e8e8'; for (let x = 9.6; x <= 16.9; x += 0.25) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 2.44); c.stroke(); } for (let y = 0; y <= 2.44; y += 0.25) { c.beginPath(); c.moveTo(9.6, y); c.lineTo(16.9, y); c.stroke(); } c.restore();
        line(c, [[9.6, 0], [9.6, 2.44], [16.92, 2.44], [16.92, 0]], 0.12, '#f4f4f4');
        figure(c, { x: 12.8, h: 1.9, pose: { tl: 14, sl: 4, tr: 14, sr: 4, al: 55, fl: 60, ar: 55, fr: 60 }, col: { top: '#f1c40f', bottom: '#111', hair: '#2a1a10', skin: '#c08a68', sock: '#111' }, shorts: true }); } });
    L.push({ id: 'adversar', dist: 22, vx: -6, name: 'Fundașul (aleargă)', plan: true, span: [-5.4, -4.6],
      draw(c, A) { A.at(22); figure(c, { x: -5, h: 1.82, view: 'side', dir: -1, pose: { tl: 45, sl: 5, tr: -30, sr: -60, al: -40, fl: -10, ar: 45, fr: 90, lean: 15 }, col: { top: '#1f4fa8', bottom: '#f4f4f4', hair: '#111', skin: '#7a5236', sock: '#1f4fa8' }, shorts: true }); } });
    const kit = { top: '#c0262d', bottom: '#f4f4f4', hair: '#2a1a10', skin: '#c99a7a', sock: '#c0262d', shoes: '#f2f2f2' };
    L.push({ id: 'subiect', dist: 16, vx: 3, name: 'Fotbalistul', subject: true, plan: true, span: [-0.5, 0.4],
      draw(c, A, cd) { A.at(16); figure(c, { x: -0.15, h: 1.8, view: 'side', dir: 1, number: true, hideFront: true, pose: { tl: -6, sl: -2, al: -55, fl: -25, ar: 55, fr: 75, lean: -12 }, col: kit, shorts: true });
        // umbra pe gazon
        fillEll(c, -0.1, 0.01, 0.45, 0.03, `rgba(0,0,0,${cd.shadow})`); } });
    L.push({ id: 'picior', dist: 15.98, vx: 11, name: 'Piciorul care șutează', plan: false, span: [-0.1, 0.4],
      draw(c, A) { A.at(15.98); const hy = 0.53 * 1.8, x = -0.15 - 0.02; line(c, [[x, hy], [x + 0.28, hy - 0.3]], 0.16, kit.bottom); line(c, [[x + 0.28, hy - 0.3], [x + 0.5, hy - 0.7]], 0.115, kit.sock); fillEll(c, x + 0.56, hy - 0.73, 0.12, 0.045, kit.shoes, -0.6); } });
    L.push({ id: 'minge', dist: 15.9, vx: 26, name: 'Mingea (95 km/h)', plan: true, span: [0.5, 0.75],
      draw(c, A) { A.at(15.9); const x = 0.62, y = 0.32, r = 0.11; fillEll(c, x, y, r, r, '#f6f6f6'); c.save(); ell(c, x, y, r, r); c.clip(); [[0, 0], [0.08, 0.06], [-0.07, 0.07], [0.06, -0.08], [-0.08, -0.05]].forEach(([dx, dy]) => { c.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.3; const px = x + dx + Math.cos(a) * 0.035, py = y + dy + Math.sin(a) * 0.035; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); c.fillStyle = '#1b1b1b'; c.fill(); }); const g = c.createRadialGradient(x - 0.04, y + 0.05, 0.01, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); } });
    L.push(...bands('gazon', zs, (c, A, cd, zn, zf) => {
      for (let z = Math.floor(zn / 5) * 5; z < zf; z += 5) { const a = Math.max(z, zn), b = Math.min(z + 5, zf); if (b <= a) continue; const ya = Math.min(A.H + 2, A.yAt(a)), yb = A.yAt(b); c.fillStyle = (z / 5) % 2 ? cd.grass[0] : cd.grass[1]; c.fillRect(0, yb, A.W, ya - yb); }
      scatter(c, A, hash('f' + zn), zn, zf, 900, (x, y, s, r) => line(c, [[x, y], [x + (r() - 0.5) * 0.02 * s, y - 0.035 * s]], Math.max(0.5, 0.008 * s), r() < 0.5 ? 'rgba(0,40,0,.35)' : 'rgba(180,230,150,.25)'));
      if (zn <= 4 && zf >= 4) { const y = A.yAt(4); line(c, [[0, y], [A.W, y]], Math.max(1.5, 0.12 * A.k / 4), '#f2f2f2'); }
    }));
    return { id: 'fotbal', name: 'Fotbalistul care șutează', camH: 1.0, conds, layers: L, subjectName: 'Fotbalistul',
      defaults: { focal: 200, focus: 16, ai: 9, ti: 48, ii: 0, sensor: 'ff', support: 'mana', is: false }, planMax: 50 };
  })();

  LC.SCENES = { portret: portrait, strada: street, interior, concert, noapte: night, fotbal: football };
  // uneltele de desen, pentru scenele din js/scenes-extra.js
  LC.draw = { DEG, rng, hash, rr, ell, fillRR, fillEll, line, poly, vgrad, hgrad, shade, mix, figure, tree, car, building, bands, scatter, skyLayer, cloud };
  LC.SCENE_ORDER = ['portret', 'strada', 'interior', 'concert', 'noapte', 'fotbal'];
})();
