/* Simulator de expunere — scenele adăugate (zăpadă, siluetă la apus, macro, sala de sport, serbare, cascadă, cerul înstelat).
   Aceleași reguli ca în js/scenes.js: straturi la distanțe reale (dist), viteze (vx orizontal, vy vertical, m/s),
   angVx = viteză unghiulară (rad/s, pentru stele: rotația Pământului), emit = ce luminează singur, lights = surse punctiforme. */
(function () {
  const LC = window.LC;
  const { DEG, rng, hash, rr, ell, fillRR, fillEll, line, poly, vgrad, hgrad, shade, mix, figure, bands, scatter, skyLayer, cloud } = LC.draw;
  void rr; void ell; void hash; void hgrad;

  function conifer(c, x, y, h, leaf, snowCol, trunk) {
    const w = h * 0.36;
    c.fillStyle = trunk || '#3a2a1c'; c.fillRect(x - h * 0.03, y, h * 0.06, h * 0.2);
    for (let i = 0; i < 4; i++) {
      const yb = y + h * 0.14 + i * h * 0.19, ww = w * (1 - i * 0.2);
      poly(c, [[x - ww, yb], [x + ww, yb], [x, yb + h * 0.36]], leaf);
      if (snowCol) poly(c, [[x - ww * 0.6, yb + h * 0.15], [x + ww * 0.45, yb + h * 0.17], [x, yb + h * 0.36]], snowCol);
    }
  }
  // un șir de munți (la distanța Z), cu vârfuri înzăpezite opțional
  function ridge(c, A, Z, seed, hmin, hmax, step, col, cap) {
    A.at(Z); const r = rng(seed); const hw = A.halfW(Z) + step * 2;
    const pts = []; for (let x = -hw; x <= hw; x += step * (0.6 + r() * 0.8)) pts.push([x, hmin + r() * (hmax - hmin)]);
    c.beginPath(); c.moveTo(-hw, -10); pts.forEach((p) => c.lineTo(p[0], p[1])); c.lineTo(hw, -10); c.closePath(); c.fillStyle = col; c.fill();
    if (cap) for (let i = 1; i < pts.length - 1; i++) { const p = pts[i]; if (p[1] < pts[i - 1][1] || p[1] < pts[i + 1][1]) continue; const d = (hmax - hmin) * 0.22; poly(c, [[p[0], p[1]], [p[0] - step * 0.28, p[1] - d], [p[0] - step * 0.1, p[1] - d * 0.75], [p[0] + step * 0.05, p[1] - d * 0.95], [p[0] + step * 0.26, p[1] - d]], cap); }
  }
  const sunLight = (az, el, st, col, ang) => ({ x: Math.tan(az * DEG) * 1e5, y: 1.5 + Math.tan(el * DEG) * 1e5, z: 1e5, r: Math.tan((ang || 0.27) * DEG) * 1e5, st, col });

  /* =============== 7. PÂRTIE CU ZĂPADĂ =============== */
  const snow = (() => {
    const zs = [1, 4, 9, 14, 20, 40, 400, 1200];
    const conds = [
      { id: 'soare', name: 'Soare pe zăpadă', ev: 15, tint: [0.98, 1, 1.03], sky: ['#1b58b8', '#8cbcee'], snow: ['#f6f8fc', '#dde8f5'], mark: 'rgba(120,150,200,.28)', mtn: '#7f9cc4', cap: '#ffffff', forest: '#1d3a2a', fsnow: '#eef3f8', shadow: 0.35 },
      { id: 'innorat', name: 'Zi înnorată, zăpadă', ev: 13, tint: [0.97, 0.99, 1.03], sky: ['#c3c8d0', '#e4e7eb'], snow: ['#eff1f4', '#dde1e7'], mark: 'rgba(140,150,170,.22)', mtn: '#aab3c0', cap: '#eceff3', forest: '#3a4a44', fsnow: '#dfe4ea', shadow: 0.08 },
    ];
    const L = [];
    L.push(skyLayer('cer', (c, A, cd) => { c.fillStyle = vgrad(c, 0, A.cy, [[0, cd.sky[0]], [1, cd.sky[1]]]); c.fillRect(0, 0, A.W, A.H); if (cd.id === 'innorat') { const r = rng(3); for (let i = 0; i < 12; i++) cloud(c, A, -80 + i * 14, 8 + r() * 25, 14, 'rgba(255,255,255,.35)', r); } }));
    L.push({ id: 'munti', dist: 3000, name: 'Munții', plan: false, draw(c, A, cd) { ridge(c, A, 3000, 41, 350, 900, 700, cd.mtn, cd.cap); ridge(c, A, 2000, 42, 150, 420, 500, mix(cd.mtn, cd.cap, 0.35), cd.cap); } });
    L.push({ id: 'padure', dist: 400, name: 'Pădurea de brazi', plan: true, span: [-300, 300],
      draw(c, A, cd) { A.at(400); const r = rng(44); const hw = A.halfW(400) + 10; for (let x = -hw; x < hw; x += 4 + r() * 9) conifer(c, x, 0, 10 + r() * 12, cd.forest, cd.fsnow); } });
    L.push({ id: 'porti', dist: 20, name: 'Porțile de slalom', plan: true, span: [-6, 6],
      draw(c, A) { A.at(20); [[-5, '#1f5fd1'], [-3.6, '#1f5fd1'], [3, '#d62828'], [4.4, '#d62828']].forEach(([x, col]) => { line(c, [[x, 0], [x, 1.8]], 0.05, col); }); [[-5, -3.6, '#1f5fd1'], [3, 4.4, '#d62828']].forEach(([a, b, col]) => { c.fillStyle = col; c.fillRect(a, 1.1, b - a, 0.6); c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(a + 0.35, 1.3, b - a - 0.7, 0.2); }); } });
    L.push({ id: 'subiect', dist: 14, vx: 12, name: 'Schiorul (43 km/h)', subject: true, plan: true, span: [-0.7, 0.7],
      draw(c, A, cd) { A.at(14);
        // zăpada aruncată în spate
        const r = rng(7); for (let i = 0; i < 70; i++) { const t = r(); fillEll(c, -0.8 - t * 1.1, 0.05 + r() * 0.5 * (1 - t), 0.02 + r() * 0.04, 0.015 + r() * 0.03, `rgba(255,255,255,${0.5 + r() * 0.4})`); }
        fillEll(c, 0.05, 0.01, 0.75, 0.04, `rgba(70,100,160,${cd.shadow})`);
        line(c, [[-0.75, 0.04], [0.85, 0.06], [0.95, 0.12]], 0.035, '#1b1b1b');
        line(c, [[-0.7, 0.07], [0.8, 0.09]], 0.03, '#d62828');
        figure(c, { x: -0.05, y: -0.27, h: 1.75, view: 'side', dir: 1, pose: { tl: 70, sl: -25, tr: 62, sr: -30, al: 25, fl: 60, ar: 35, fr: 70, lean: 30 }, col: { top: '#d62828', bottom: '#1b1b22', hair: '#f2f2f2', skin: '#e0b79a', shoes: '#222' } });
        line(c, [[0.42, 0.66], [-0.55, 0.1]], 0.02, '#888'); line(c, [[0.5, 0.7], [-0.3, 0.12]], 0.02, '#999'); } });
    L.push(...bands('zapada', zs, (c, A, cd, zn, zf, y0, y1) => {
      c.fillStyle = vgrad(c, y0, y1, [[0, cd.snow[1]], [1, cd.snow[0]]]); c.fillRect(0, y0, A.W, y1 - y0);
      scatter(c, A, 900 + zn, zn, zf, 700, (x, y, s, r) => fillEll(c, x, y, (0.05 + r() * 0.25) * s, 0.012 * s + 0.4, cd.mark));
      // urme de schiuri
      for (let k = -1; k <= 1; k += 2) { c.beginPath(); let first = true; for (let z = zn; z <= zf; z += (zf - zn) / 20) { const p = A.P(k * 1.2 + Math.sin(z * 0.6) * 1.5, 0, z); first ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]); first = false; } c.lineWidth = 1.2; c.strokeStyle = cd.mark; c.stroke(); }
    }));
    return { id: 'zapada', name: 'Pârtie cu zăpadă', camH: 1.5, conds, layers: L, subjectName: 'Schiorul',
      defaults: { focal: 100, focus: 14, ai: 9, ti: 48, ii: 0, sensor: 'ff', support: 'mana', is: false }, planMax: 30 };
  })();

  /* =============== 8. SILUETĂ LA APUS =============== */
  const sunset = (() => {
    const zs = [1.5, 4, 10, 14];
    const conds = [
      { id: 'apus', name: 'Apus de soare (soarele în cadru)', ev: 13, sky: ['#2c2f66', '#7a4a7a', '#ff9440', '#ffd27a'], sea: ['#3a3a66', '#c4683a'], sand: ['#3a2a28', '#7a5244'], sun: true, glow: 2.2 },
      { id: 'dupa', name: 'Imediat după apus', ev: 10, sky: ['#18204a', '#4a3a70', '#e0703c', '#f4a35a'], sea: ['#22284a', '#9a5236'], sand: ['#241a1c', '#553a36'], sun: false, glow: 1.2 },
    ];
    const L = [];
    L.push(skyLayer('cer', (c, A, cd) => {
      c.fillStyle = vgrad(c, A.cy - A.k * 0.6, A.cy, [[0, cd.sky[0]], [0.45, cd.sky[1]], [0.85, cd.sky[2]], [1, cd.sky[3]]]); c.fillRect(0, 0, A.W, A.H);
      const r = rng(17); for (let i = 0; i < 7; i++) { const p = A.ang(-40 + i * 13 + r() * 6, 6 + r() * 12); const w = Math.tan(8 * DEG) * A.k; fillEll(c, p[0], p[1], w, w * 0.08, 'rgba(90,40,70,.45)'); }
      // pescăruși
      for (let i = 0; i < 4; i++) { const p = A.ang(-14 + i * 7, 9 + (i % 2) * 3); const s = Math.tan(0.4 * DEG) * A.k; c.beginPath(); c.moveTo(p[0] - s, p[1]); c.quadraticCurveTo(p[0] - s / 2, p[1] - s * 0.6, p[0], p[1]); c.quadraticCurveTo(p[0] + s / 2, p[1] - s * 0.6, p[0] + s, p[1]); c.lineWidth = Math.max(1, s * 0.15); c.strokeStyle = '#1a1018'; c.stroke(); }
    }, (A, cd) => (cd.sun ? [sunLight(5, 1.8, 10, [1, 0.8, 0.5], 0.3)] : [])));
    L[0].emit = (c, A, cd) => { A.screen(); const p = A.ang(5, cd.sun ? 1.8 : -2); const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], Math.tan(9 * DEG) * A.k); g.addColorStop(0, 'rgba(255,210,140,.9)'); g.addColorStop(0.35, 'rgba(255,170,90,.35)'); g.addColorStop(1, 'rgba(255,140,60,0)'); c.fillStyle = g; c.fillRect(0, 0, A.W, A.cy + 2); };
    L[0].emitStops = (cd) => cd.glow - 2.2;
    L.push({ id: 'mare', dist: 400, name: 'Marea', plan: false,
      draw(c, A, cd) { A.screen(); const y0 = A.yAt(1e5), y1 = A.yAt(14); c.fillStyle = vgrad(c, y0, y1, [[0, cd.sea[1]], [1, cd.sea[0]]]); c.fillRect(0, y0, A.W, y1 - y0); const r = rng(5); for (let i = 0; i < 260; i++) { const y = y0 + Math.pow(r(), 2) * (y1 - y0); const w = (y - y0 + 2) * 0.25; fillEll(c, r() * A.W, y, w, 0.6 + w * 0.03, 'rgba(20,20,50,.35)'); } },
      emit(c, A) { A.screen(); const y0 = A.yAt(1e5), y1 = A.yAt(14); const sx = A.ang(5, 0)[0]; const r = rng(8); for (let i = 0; i < 200; i++) { const t = Math.pow(r(), 1.6), y = y0 + t * (y1 - y0), spread = (t * 0.25 + 0.02) * A.k * 0.4; fillEll(c, sx + (r() - 0.5) * spread, y, 1 + t * A.k * 0.01 * r(), 0.5 + t * 1.5, `rgba(255,200,120,${0.5 + r() * 0.5})`); } },
      emitStops: (cd) => cd.glow - 1.5 });
    L.push({ id: 'turn', dist: 30, name: 'Turnul salvamarilor', plan: true, span: [-9.5, -6.5],
      draw(c, A) { A.at(30); const col = '#120c12'; line(c, [[-9, 0], [-8.3, 3.2]], 0.15, col); line(c, [[-6.8, 0], [-7.5, 3.2]], 0.15, col); line(c, [[-8.8, 1.2], [-7, 1.2]], 0.1, col); c.fillStyle = col; c.fillRect(-8.6, 3.2, 1.4, 1.2); poly(c, [[-8.9, 4.4], [-6.9, 4.4], [-7.9, 5.0]], col); line(c, [[-7.9, 5.0], [-7.9, 6.0]], 0.05, col); poly(c, [[-7.9, 6.0], [-7.2, 5.8], [-7.9, 5.6]], '#401818'); } });
    L.push({ id: 'subiect', dist: 10, name: 'Persoana (în contre-jour)', subject: true, plan: true, span: [-0.3, 0.3],
      draw(c, A, cd) { A.at(10); const dark = '#1c1310';
        figure(c, { x: 0, y: 0, h: 1.72, view: 'side', dir: 1, pose: { tl: 8, sl: 2, tr: -6, sr: -2, al: -10, fl: -5, ar: 150, fr: 170 }, col: { top: '#21171a', bottom: '#191214', hair: '#120b08', skin: dark, shoes: '#0c0808' } });
        // contur luminos dinspre soare
        c.save(); c.globalAlpha = cd.sun ? 0.85 : 0.5; line(c, [[0.09, 1.0], [0.1, 1.36]], 0.012, '#ff9a4a'); line(c, [[0.1, 1.5], [0.13, 1.62]], 0.01, '#ffb066'); c.restore(); } });
    L.push(...bands('nisip', zs, (c, A, cd, zn, zf, y0, y1) => {
      c.fillStyle = vgrad(c, y0, y1, [[0, cd.sand[1]], [1, cd.sand[0]]]); c.fillRect(0, y0, A.W, y1 - y0);
      scatter(c, A, 70 + zn, zn, zf, 500, (x, y, s, r) => fillEll(c, x, y, 0.03 * s * r() + 0.4, 0.01 * s + 0.3, r() < 0.5 ? 'rgba(0,0,0,.25)' : 'rgba(255,170,110,.12)'));
      if (zf >= 13.5) { const y = A.yAt(13.6); c.fillStyle = 'rgba(255,190,140,.25)'; c.fillRect(0, y - 1, A.W, 2); }
    }));
    return { id: 'apus', name: 'Siluetă la apus', camH: 1.2, conds, layers: L, subjectName: 'Persoana',
      defaults: { focal: 85, focus: 10, ai: 15, ti: 36, ii: 0, sensor: 'ff', support: 'mana', is: false }, planMax: 35 };
  })();

  /* =============== 9. MACRO: ALBINA PE FLOARE =============== */
  const macro = (() => {
    const zs = [0.12, 1, 3, 20, 300];
    const conds = [
      { id: 'soare', name: 'Soare de dimineață', ev: 14, tint: [1.03, 1, 0.94], sky: ['#7fb2e8', '#cfe4f5'], grass: ['#4d8a2e', '#9cc84f'], hi: 0.25 },
      { id: 'umbra', name: 'La umbră', ev: 12, tint: [0.94, 0.99, 1.08], sky: ['#8fb2d8', '#d5e2ee'], grass: ['#3c6e2c', '#6f9a45'], hi: 0.08 },
    ];
    const L = [];
    L.push(skyLayer('cer', (c, A, cd) => { c.fillStyle = vgrad(c, 0, A.cy, [[0, cd.sky[0]], [1, cd.sky[1]]]); c.fillRect(0, 0, A.W, A.H); }));
    L.push({ id: 'copaci', dist: 40, name: 'Copacii din fund', plan: false,
      draw(c, A, cd) { A.at(40); const r = rng(81); const hw = A.halfW(40) + 6; for (let x = -hw; x < hw; x += 4 + r() * 3) LC.draw.tree(c, x, 0, 8 + r() * 4, r, { dark: '#2f5a25', light: cd.id === 'soare' ? '#8fbf4a' : '#5e8a3c' }); } });
    L.push({ id: 'pajiste', dist: 3, name: 'Pajiștea cu flori', plan: true, span: [-2, 2],
      draw(c, A, cd) { A.at(3); const hw = A.halfW(3) + 0.2; const r = rng(82); c.fillStyle = cd.grass[0]; c.fillRect(-hw, 0, hw * 2, 0.45);
        for (let i = 0; i < 900; i++) { const x = (r() * 2 - 1) * hw, y = r() * 0.7; line(c, [[x, 0], [x + (r() - 0.5) * 0.06, y]], 0.006, r() < 0.5 ? cd.grass[0] : cd.grass[1]); }
        const cols = ['#f4d03f', '#ffffff', '#b07cc6', '#e85d75', '#f39c12'];
        for (let i = 0; i < 160; i++) { const x = (r() * 2 - 1) * hw, y = 0.15 + r() * 0.5; fillEll(c, x, y, 0.018 + r() * 0.015, 0.014 + r() * 0.01, cols[(r() * cols.length) | 0]); } } });
    L.push({ id: 'flori', dist: 0.8, name: 'Alte flori (în spate)', plan: true, span: [-0.12, 0.12],
      draw(c, A) { A.at(0.8); [[-0.09, 0.33, '#e85d75'], [0.08, 0.3, '#f39c12'], [0.03, 0.38, '#b07cc6']].forEach(([x, y, col]) => { line(c, [[x, 0], [x + 0.005, y]], 0.003, '#3f7a2a'); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; fillEll(c, x + Math.cos(a) * 0.014, y + Math.sin(a) * 0.014, 0.012, 0.005, col, a); } fillEll(c, x, y, 0.007, 0.007, '#f4c430'); }); } });
    L.push({ id: 'floare', dist: 0.307, name: 'Floarea', plan: true, span: [-0.035, 0.035],
      draw(c, A, cd) { A.at(0.307); const cx = 0.004, cy = 0.338;
        line(c, [[cx + 0.004, 0], [cx + 0.002, cy - 0.01]], 0.0035, '#3f7a2a');
        poly(c, [[cx + 0.003, cy - 0.06], [cx + 0.03, cy - 0.05], [cx + 0.004, cy - 0.045]], '#4d8a2e');
        for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + 0.1; c.save(); c.translate(cx, cy); c.rotate(a); fillEll(c, 0.019, 0, 0.014, 0.0045, i % 2 ? '#f7f3fb' : '#efe6f4'); line(c, [[0.008, 0], [0.03, 0]], 0.0004, 'rgba(180,140,200,.6)'); c.restore(); }
        fillEll(c, cx, cy, 0.0085, 0.0085, '#e8a21c'); const r = rng(5);
        for (let i = 0; i < 120; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.0082; fillEll(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0.0005, 0.0005, r() < 0.5 ? '#b5651d' : '#ffd166'); }
        if (cd.hi) fillEll(c, cx - 0.01, cy + 0.012, 0.012, 0.004, `rgba(255,255,255,${cd.hi})`, -0.5); } });
    L.push({ id: 'subiect', dist: 0.3, vx: 0.02, name: 'Albina', subject: true, plan: true, span: [-0.008, 0.008],
      draw(c, A) { A.at(0.3); const x = 0.0005, y = 0.3415;
        for (let i = 0; i < 3; i++) { line(c, [[x - 0.002 + i * 0.002, y - 0.0015], [x - 0.004 + i * 0.003, y - 0.006]], 0.0004, '#1a1208'); }
        fillEll(c, x - 0.0055, y + 0.0005, 0.0062, 0.0042, '#e0a412', -0.15);
        for (let i = 0; i < 3; i++) { c.save(); ell(c, x - 0.0055, y + 0.0005, 0.0062, 0.0042, -0.15); c.clip(); c.fillStyle = '#1a1208'; c.fillRect(x - 0.0095 + i * 0.0032, y - 0.006, 0.0014, 0.013); c.restore(); }
        fillEll(c, x + 0.0015, y + 0.0012, 0.0033, 0.003, '#6b4a1f');
        const r = rng(9); for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2; line(c, [[x + 0.0015 + Math.cos(a) * 0.0025, y + 0.0012 + Math.sin(a) * 0.0025], [x + 0.0015 + Math.cos(a) * 0.0036, y + 0.0012 + Math.sin(a) * 0.0036]], 0.00025, '#c9a36a'); }
        fillEll(c, x + 0.0052, y + 0.0013, 0.0019, 0.0022, '#1a1208'); fillEll(c, x + 0.0058, y + 0.0019, 0.0007, 0.0011, '#3a2c20');
        line(c, [[x + 0.006, y + 0.003], [x + 0.008, y + 0.0055]], 0.0003, '#1a1208'); line(c, [[x + 0.0055, y + 0.003], [x + 0.0065, y + 0.006]], 0.0003, '#1a1208'); } });
    L.push({ id: 'aripi', dist: 0.2995, vx: 1.2, vy: 0.8, name: 'Aripile albinei', plan: false, noFocus: true,
      draw(c, A) { A.at(0.2995); const x = 0.0015, y = 0.3442; fillEll(c, x - 0.004, y + 0.004, 0.0065, 0.0027, 'rgba(230,240,255,.55)', 0.5); fillEll(c, x - 0.002, y + 0.0035, 0.0045, 0.002, 'rgba(230,240,255,.45)', 0.9); } });
    L.push({ id: 'fir', dist: 0.18, name: 'Fir de iarbă (prim-plan)', plan: true, span: [0.02, 0.05],
      draw(c, A, cd) { A.at(0.18); c.beginPath(); c.moveTo(0.05, 0.27); c.quadraticCurveTo(0.03, 0.33, 0.028, 0.37); c.lineTo(0.032, 0.37); c.quadraticCurveTo(0.036, 0.33, 0.056, 0.27); c.closePath(); c.fillStyle = cd.grass[1]; c.fill(); } });
    L.push(...bands('sol', zs, (c, A, cd, zn, zf, y0, y1) => { c.fillStyle = vgrad(c, y0, y1, [[0, cd.grass[1]], [1, cd.grass[0]]]); c.fillRect(0, y0, A.W, y1 - y0); }));
    return { id: 'macro', name: 'Macro: albina pe floare', camH: 0.34, macro: true, conds, layers: L, subjectName: 'Albina',
      defaults: { focal: 100, focus: 0.3, ai: 15, ti: 39, ii: 0, sensor: 'ff', support: 'mana', is: false }, planMax: 1 };
  })();

  /* =============== 10. SALA DE SPORT (BASCHET) =============== */
  const gym = (() => {
    const zs = [2, 6, 11.95, 12, 13, 14.5, 17, 22];
    const conds = [
      { id: 'neon', name: 'Lumini fluorescente', ev: 8, tint: [1.0, 1.04, 0.94], win: false, wall: '#d8d2c2' },
      { id: 'ferestre', name: 'Ziua: ferestre + neon', ev: 9.5, tint: [0.98, 1, 1.03], win: true, wall: '#e2ddd0' },
    ];
    const L = [];
    L.push({ id: 'perete', dist: 22, name: 'Peretele sălii', plan: true, span: [-14, 14],
      draw(c, A, cd) { A.at(22); const hw = A.halfW(22) + 2, hh = A.halfH(22) + 6;
        c.fillStyle = cd.wall; c.fillRect(-hw, 0, hw * 2, 9); c.fillStyle = '#2d5aa0'; c.fillRect(-hw, 0, hw * 2, 1.8); c.fillStyle = 'rgba(0,0,0,.18)'; for (let x = -hw; x < hw; x += 1.2) c.fillRect(x, 0, 0.03, 1.8);
        c.fillStyle = '#b9b2a0'; c.fillRect(-hw, 9, hw * 2, hh); for (let x = -40; x < 40; x += 3) line(c, [[x, 9], [x + 1.5, 10.5], [x + 3, 9]], 0.08, '#8a8478');
        for (let x = -18; x <= 18; x += 6) { c.fillStyle = cd.win ? '#cfe3f3' : '#5a6878'; c.fillRect(x - 1.8, 5.2, 3.6, 2.6); c.fillStyle = '#e8e4da'; c.fillRect(x - 0.05, 5.2, 0.1, 2.6); }
        [['#c0262d', -7], ['#1f6fb2', 7]].forEach(([col, x]) => { c.fillStyle = col; c.fillRect(x - 1.2, 2.6, 2.4, 1.8); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(x - 0.8, 3.3, 1.6, 0.3); });
        fillRR(c, -1.6, 3.6, 3.2, 1.4, 0.08, '#111'); },
      emit(c, A, cd) { A.at(22); fillRR(c, -1.4, 3.8, 1.2, 1.0, 0.05, '#ff3b30'); fillRR(c, 0.2, 3.8, 1.2, 1.0, 0.05, '#ff3b30'); for (let x = -40; x < 40; x += 4) { c.fillStyle = '#f2fff4'; c.fillRect(x, 8.6, 2.4, 0.18); } if (cd.win) for (let x = -18; x <= 18; x += 6) { c.fillStyle = '#e6f1fb'; c.fillRect(x - 1.75, 5.25, 1.65, 2.5); c.fillRect(x + 0.1, 5.25, 1.65, 2.5); } },
      emitStops: (cd) => (cd.win ? 1.6 : 2.2) });
    L.push({ id: 'jucatori', dist: 17, vx: -4, name: 'Jucătorii din spate (aleargă)', plan: true, span: [-6, -2],
      draw(c, A) { A.at(17); [[-5.5, '#1f4fa8'], [-3, '#e8e8e8']].forEach(([x, col], i) => figure(c, { x, h: 1.85, view: 'side', dir: -1, pose: i ? { tl: 40, sl: 0, tr: -25, sr: -55, al: -35, fl: -5, ar: 40, fr: 90, lean: 12 } : { tl: -20, sl: -45, tr: 35, sr: 5, al: 40, fl: 90, ar: -35, fr: -5, lean: 12 }, col: { top: col, bottom: col, hair: '#1a1208', skin: i ? '#c69c7d' : '#6b4a32', sock: '#fff', shoes: '#222' }, shorts: true })); } });
    L.push({ id: 'cos', dist: 14.5, name: 'Coșul de baschet', plan: true, span: [1.6, 3.6],
      draw(c, A) { A.at(14.5); line(c, [[4.2, 0], [4.2, 3.4], [3.6, 3.6]], 0.14, '#2a2e35'); c.fillStyle = 'rgba(255,255,255,.92)'; c.fillRect(1.8, 2.9, 1.8, 1.05); c.lineWidth = 0.05; c.strokeStyle = '#c0262d'; c.strokeRect(2.4, 3.05, 0.6, 0.45); c.strokeStyle = '#333'; c.strokeRect(1.8, 2.9, 1.8, 1.05);
        line(c, [[2.47, 3.05], [2.93, 3.05]], 0.03, '#ff6a00'); for (let i = 0; i < 6; i++) line(c, [[2.47 + i * 0.092, 3.05], [2.55 + i * 0.075, 2.65]], 0.008, 'rgba(255,255,255,.9)'); } });
    L.push({ id: 'aparator', dist: 13, vx: 0.5, vy: 2, name: 'Apărătorul (sare)', plan: true, span: [-1.5, -0.9],
      draw(c, A) { A.at(13); figure(c, { x: -1.2, y: 0.45, h: 1.9, pose: { tl: 8, sl: 25, tr: 8, sr: 25, al: 165, fl: 170, ar: 160, fr: 175 }, col: { top: '#1f4fa8', bottom: '#1f4fa8', hair: '#111', skin: '#7a5236', sock: '#fff', shoes: '#222' }, shorts: true, number: true }); } });
    L.push({ id: 'subiect', dist: 12, vx: 2, vy: 2.5, name: 'Jucătorul (aruncare din salt)', subject: true, plan: true, span: [0.1, 0.9],
      draw(c, A) { A.at(12); figure(c, { x: 0.45, y: 0.6, h: 1.88, view: 'side', dir: 1, number: true, pose: { tl: 60, sl: -10, tr: -5, sr: 15, al: -20, fl: 10, ar: 165, fr: 172, lean: -5 }, col: { top: '#f2f2f2', bottom: '#f2f2f2', hair: '#2a1a10', skin: '#d2a68a', sock: '#c0262d', shoes: '#c0262d' }, shorts: true }); } });
    L.push({ id: 'minge', dist: 11.95, vx: 3, vy: 3.5, name: 'Mingea', plan: true, span: [0.7, 0.95],
      draw(c, A) { A.at(11.95); const x = 0.82, y = 3.12, r = 0.12; fillEll(c, x, y, r, r, '#e06a1f'); line(c, [[x - r, y], [x + r, y]], 0.008, '#3a1a08'); line(c, [[x, y - r], [x, y + r]], 0.008, '#3a1a08'); c.beginPath(); c.arc(x - 0.16, y, 0.13, -0.8, 0.8); c.lineWidth = 0.008; c.strokeStyle = '#3a1a08'; c.stroke(); } });
    L.push(...bands('parchet', zs, (c, A, cd, zn, zf, y0, y1) => {
      c.fillStyle = vgrad(c, y0, y1, [[0, '#c99a62'], [1, '#b07a42']]); c.fillRect(0, y0, A.W, y1 - y0);
      for (let z = Math.ceil(zn * 4) / 4; z < zf; z += 0.25) { const y = A.yAt(z); line(c, [[0, y], [A.W, y]], 0.7, 'rgba(90,50,20,.25)'); }
      const quad = (x0, x1, za, zb, col) => { const a = Math.max(za, zn), b = Math.min(zb, zf); if (b <= a) return; const p = [A.P(x0, 0, a), A.P(x1, 0, a), A.P(x1, 0, b), A.P(x0, 0, b)]; poly(c, p, col); };
      quad(0.6, 4.6, 11, 14.6, 'rgba(31,79,168,.55)'); quad(-30, 30, 5.95, 6.05, '#f2f2f2'); quad(-30, 30, 14.5, 14.6, '#f2f2f2'); quad(0.55, 0.65, 11, 14.6, '#f2f2f2'); quad(4.55, 4.65, 11, 14.6, '#f2f2f2');
      // reflexia luminilor în parchet
      c.fillStyle = 'rgba(255,255,240,.10)'; for (let x = -40; x < 40; x += 4) { const p = A.P(x + 1.2, 0, Math.min(zf, 20)); fillEll(c, p[0], p[1], 14, 3, 'rgba(255,255,240,.12)'); }
    }));
    return { id: 'sala', name: 'Sala de sport (baschet)', camH: 1.5, conds, layers: L, subjectName: 'Jucătorul',
      defaults: { focal: 85, focus: 12, ai: 6, ti: 42, ii: 12, sensor: 'ff', support: 'mana', is: false }, planMax: 25 };
  })();

  /* =============== 11. SERBAREA ȘCOLII =============== */
  const show = (() => {
    const zs = [1.5, 3, 5.5, 7.5, 9.5];
    const stageZs = [9.5, 11.5, 12.8, 14];
    const conds = [
      { id: 'spot', name: 'Un singur reflector pe dansatoare', ev: 9, rest: 0.22, beam: 0.55 },
      { id: 'scena', name: 'Toată scena luminată', ev: 7.5, rest: 0.85, beam: 0.12 },
    ];
    const L = [];
    L.push({ id: 'decor', dist: 14, name: 'Cortina din fundal', plan: true, span: [-5, 5],
      draw(c, A, cd) { A.at(14); const hw = A.halfW(14) + 2, hh = A.halfH(14) + 4; c.fillStyle = '#050407'; c.fillRect(-hw, -1, hw * 2, hh + 8);
        for (let x = -6; x < 6; x += 0.5) { c.fillStyle = hgrad(c, x, x + 0.5, [[0, shade('#5a0f18', cd.rest * 0.6)], [0.5, shade('#9a1f2c', cd.rest)], [1, shade('#5a0f18', cd.rest * 0.6)]]); c.fillRect(x, 0.9, 0.5, 6.5); }
        const cols = ['#f4d03f', '#3aa0e0', '#e85d75', '#5cbf6a']; for (let i = 0; i < 18; i++) { const x = -5.4 + i * 0.6; poly(c, [[x, 6.6], [x + 0.5, 6.6], [x + 0.25, 6.15]], shade(cols[i % 4], cd.rest)); } line(c, [[-5.5, 6.6], [5.5, 6.6]], 0.02, '#222'); } });
    L.push({ id: 'colegi', dist: 12.8, name: 'Colegii de pe scenă', plan: true, span: [-2.6, 2.6],
      draw(c, A, cd) { A.at(12.8); [[-2.2, '#3a6ea5', '#f0c27a'], [2.3, '#5a9a4a', '#2a1a10']].forEach(([x, col, hair]) => figure(c, { x, y: 0.9, h: 1.45, pose: { al: 20, fl: 10, ar: 20, fr: 10, tl: 3, tr: 3 }, col: { top: shade(col, cd.rest), bottom: shade('#2b2d42', cd.rest), hair: shade(hair, cd.rest), skin: shade('#d8a888', cd.rest), shoes: '#111' } })); } });
    L.push({ id: 'lumina', dist: 11.6, name: 'Pata reflectorului', plan: false, noFocus: true,
      draw() {}, emit(c, A, cd) { A.at(11.6); fillEll(c, 0.1, 0.92, 0.9, 0.12, 'rgba(255,240,220,.7)'); c.globalAlpha = cd.beam * 0.35; poly(c, [[-0.2, 9], [0.4, 9], [1.0, 0.95], [-0.8, 0.95]], 'rgba(255,245,230,.5)'); c.globalAlpha = 1; }, emitStops: -0.6 });
    L.push({ id: 'subiect', dist: 11.5, vx: 0.8, name: 'Dansatoarea', subject: true, plan: true, span: [-0.4, 0.6],
      draw(c, A) { A.at(11.5); const y = 0.9;
        poly(c, [[-0.13, y + 0.8], [0.25, y + 0.8], [0.5, y + 0.3], [-0.38, y + 0.3]], '#f2eef6');
        figure(c, { x: 0.06, y, h: 1.55, pose: { tl: 4, sl: 2, tr: 20, sr: 30, al: 150, fl: 165, ar: 120, fr: 100 }, col: { top: '#f4f0f8', bottom: '#f0d9e4', hair: '#5a3a24', skin: '#eec0a4', shoes: '#f0d9e4' } });
        fillEll(c, 0.06, y + 1.53, 0.07, 0.03, '#f4d03f'); } });
    L.push(...bands('scena', stageZs, (c, A, cd, zn, zf, y0, y1) => { c.fillStyle = vgrad(c, y0, y1, [[0, shade('#3a2a20', cd.rest * 0.8)], [1, shade('#5a4030', cd.rest)]]); c.fillRect(0, y0, A.W, y1 - y0); }, 0.9));
    L.push({ id: 'scena-fata', dist: 9.5, name: 'Marginea scenei', plan: true, span: [-6, 6],
      draw(c, A) { A.at(9.5); const hw = A.halfW(9.5) + 1; c.fillStyle = '#0c0a0c'; c.fillRect(-hw, 0, hw * 2, 0.9);
        c.fillStyle = hgrad(c, -hw, -3.6, [[0, '#2a060a'], [1, '#6a1420']]); c.fillRect(-hw, 0.9, hw - 3.6, 8); c.fillStyle = hgrad(c, 3.6, hw, [[0, '#6a1420'], [1, '#2a060a']]); c.fillRect(3.6, 0.9, hw - 3.6, 8);
        c.fillStyle = '#4a0d16'; c.fillRect(-hw, 5.6, hw * 2, 1.2); } });
    L.push(...bands('sala', zs, (c, A, cd, zn, zf, y0, y1) => { c.fillStyle = '#09080b'; c.fillRect(0, y0, A.W, y1 - y0); }));
    const heads = (id, Z, edge, seed) => ({ id, dist: Z, name: 'Publicul', plan: true, span: [-5, 5],
      draw(c, A) { A.at(Z); const r = rng(seed); const hw = A.halfW(Z) + 0.6; for (let x = -hw; x < hw; x += 0.5 + r() * 0.15) { if (edge && Math.abs(x) < edge) continue; const kid = r() < 0.4; const hy = kid ? 1.05 + r() * 0.1 : 1.25 + r() * 0.15; const col = mix('#0a090c', '#2a2430', r() * 0.6); fillEll(c, x, hy - 0.3, 0.23, 0.2, col); c.fillRect(x - 0.23, -1, 0.46, hy - 0.3 + 1); fillEll(c, x, hy, 0.1, 0.12, col); } } });
    L.push(heads('public3', 7.5, 0, 61), heads('public2', 5.5, 0.4, 62), heads('public1', 3, 1.0, 63));
    return { id: 'serbare', name: 'Serbarea școlii', camH: 1.25, conds, layers: L, subjectName: 'Dansatoarea',
      defaults: { focal: 70, focus: 11.5, ai: 6, ti: 33, ii: 0, sensor: 'ff', support: 'mana', is: false }, planMax: 16 };
  })();

  /* =============== 12. CASCADĂ ÎN PĂDURE =============== */
  const waterfall = (() => {
    const zs = [1.5, 2.2, 5, 8, 12, 15.5];
    const conds = [
      { id: 'innorat', name: 'Zi înnorată', ev: 11, tint: [0.95, 1, 1.03], rays: 0, moss: ['#2f5a26', '#5f8a3a'], rock: ['#4a4a46', '#6e6a62'] },
      { id: 'soare', name: 'Soare printre copaci', ev: 13, tint: [1.04, 1, 0.94], rays: 1, moss: ['#3a6a26', '#8ab44a'], rock: ['#56524a', '#857e70'] },
    ];
    const L = [];
    L.push(skyLayer('cer', (c, A) => { c.fillStyle = vgrad(c, 0, A.cy, [[0, '#b8cbd8'], [1, '#dfe7ea']]); c.fillRect(0, 0, A.W, A.H); }));
    L.push({ id: 'padure', dist: 45, name: 'Pădurea', plan: true, span: [-40, 40],
      draw(c, A, cd) { A.at(45); const hw = A.halfW(45) + 6, r = rng(91); c.fillStyle = shade(cd.moss[0], 0.7); c.fillRect(-hw, 0, hw * 2, 8); for (let x = -hw; x < hw; x += 3 + r() * 3) { line(c, [[x, 0], [x, 26]], 0.5, '#2a2018'); LC.draw.tree(c, x, 8, 20 + r() * 8, r, { dark: '#17331a', light: cd.moss[1] }); } },
      emit(c, A, cd) { if (!cd.rays) return; A.at(45); c.globalAlpha = 0.12; for (let i = 0; i < 5; i++) { const x = -14 + i * 7; poly(c, [[x, 40], [x + 2, 40], [x - 6, 0], [x - 9, 0]], '#fff6d8'); } c.globalAlpha = 1; }, emitStops: -0.5 });
    L.push({ id: 'stanca', dist: 16, name: 'Stânca', plan: true, span: [-8, 8],
      draw(c, A, cd) { A.at(16); const r = rng(92); const hw = A.halfW(16) + 2;
        c.beginPath(); c.moveTo(-hw, 0); let x = -hw; while (x < -0.9) { c.lineTo(x, 7 + r() * 3); x += 1 + r(); } c.lineTo(-0.9, 7.6); c.lineTo(-0.9, 0.3); c.lineTo(0.9, 0.3); c.lineTo(0.9, 7.6); x = 0.9; while (x < hw) { c.lineTo(x, 7 + r() * 3); x += 1 + r(); } c.lineTo(hw, 0); c.closePath(); c.fillStyle = vgrad(c, 10, 0, [[0, cd.rock[1]], [1, cd.rock[0]]]); c.fill();
        for (let i = 0; i < 70; i++) { const px = (r() * 2 - 1) * hw; if (Math.abs(px) < 1) continue; const py = r() * 8; line(c, [[px, py], [px + (r() - 0.5) * 1.2, py + (r() - 0.5) * 1.5]], 0.05, 'rgba(30,26,22,.55)'); if (r() < 0.5) fillEll(c, px, py, 0.4 + r() * 0.6, 0.2 + r() * 0.3, cd.moss[r() < 0.5 ? 0 : 1]); } } });
    L.push({ id: 'cascada', dist: 15.8, vy: 4, name: 'Cascada (apa cade cu 4 m/s)', plan: true, span: [-0.8, 0.8],
      draw(c, A) { A.at(15.8); const r = rng(93); c.fillStyle = vgrad(c, 7.6, 0.3, [[0, '#cfe0ea'], [1, '#e8f1f6']]); c.fillRect(-0.85, 0.3, 1.7, 7.3);
        for (let i = 0; i < 420; i++) { const x = (r() * 2 - 1) * 0.82, y = 0.3 + r() * 7.3; line(c, [[x, y], [x + (r() - 0.5) * 0.02, y - 0.08 - r() * 0.25]], 0.02 + r() * 0.02, r() < 0.5 ? 'rgba(255,255,255,.95)' : 'rgba(110,140,160,.55)'); }
        for (let i = 0; i < 90; i++) fillEll(c, (r() * 2 - 1) * 1.4, 0.25 + r() * 0.6, 0.06 + r() * 0.12, 0.04 + r() * 0.08, 'rgba(255,255,255,.85)'); } });
    L.push({ id: 'pietre', dist: 5, name: 'Pietrele din pârâu', plan: true, span: [-2.2, 1.9],
      draw(c, A, cd) { A.at(5); [[-1.7, 0.55, 0.38], [1.45, 0.42, 0.3], [-0.4, 0.22, 0.16]].forEach(([x, w, h]) => { fillEll(c, x, h * 0.6, w, h, cd.rock[0]); fillEll(c, x - w * 0.15, h * 0.85, w * 0.7, h * 0.55, cd.rock[1]); fillEll(c, x + w * 0.1, h * 1.2, w * 0.55, h * 0.3, cd.moss[1]); const r = rng(x * 100 | 0); for (let i = 0; i < 25; i++) fillEll(c, x + (r() - 0.5) * w * 1.6, h * (0.2 + r() * 0.9), 0.008, 0.008, 'rgba(20,20,15,.5)'); }); } });
    L.push({ id: 'feriga', dist: 2.2, name: 'Feriga (prim-plan)', plan: true, span: [-1.9, -0.9],
      draw(c, A, cd) { A.at(2.2); for (let k = 0; k < 4; k++) { const a0 = 0.6 + k * 0.28; const bx = -1.4, by = 0; const pts = []; for (let t = 0; t <= 1; t += 0.05) pts.push([bx + Math.cos(a0) * t * 1.1 + t * t * 0.3, by + Math.sin(a0) * t * 1.1 - t * t * 0.3]); line(c, pts, 0.015, cd.moss[0]); pts.forEach((p, i) => { if (i % 2) return; const s = 0.12 * (1 - i / pts.length); line(c, [p, [p[0] - s * 0.6, p[1] + s]], 0.012, cd.moss[1]); line(c, [p, [p[0] + s, p[1] + s * 0.4]], 0.012, cd.moss[1]); }); } } });
    // malurile și pârâul care vine spre aparat (desenate pe sol, bandă cu bandă)
    L.push(...bands('mal', zs, (c, A, cd, zn, zf, y0, y1) => {
      c.fillStyle = vgrad(c, y0, y1, [[0, shade(cd.moss[0], 0.8)], [1, '#3a3020']]); c.fillRect(0, y0, A.W, y1 - y0);
      scatter(c, A, 95 + zn, zn, zf, 500, (x, y, s, r) => fillEll(c, x, y, 0.06 * s * r() + 0.5, 0.02 * s + 0.4, r() < 0.5 ? cd.moss[1] : 'rgba(30,25,15,.6)'));
      const wAt = (z) => 1.2 + (15.5 - z) / 14 * 0.5;
      poly(c, [A.P(-wAt(zf), 0, zf), A.P(wAt(zf), 0, zf), A.P(wAt(zn), 0, zn), A.P(-wAt(zn), 0, zn)], 'rgba(70,95,105,.97)');
      const r = rng(94 + zn * 10);
      for (let i = 0; i < 160; i++) { const t = r(); const z = 1 / (1 / zn - t * (1 / zn - 1 / zf)); const p = A.P((r() * 2 - 1) * wAt(z), 0, z); const s = A.k / z; line(c, [p, [p[0] + (r() - 0.5) * 0.15 * s, p[1] + 0.015 * s]], Math.max(0.7, 0.015 * s), r() < 0.6 ? 'rgba(230,240,245,.75)' : 'rgba(30,50,60,.6)'); }
    }));
    return { id: 'cascada', name: 'Cascadă în pădure', camH: 1.4, conds, layers: L, subjectName: 'Cascada',
      defaults: { focal: 35, focus: 8, ai: 15, ti: 30, ii: 0, sensor: 'ff', support: 'mana', is: false }, planMax: 22 };
  })();

  /* =============== 13. CERUL ÎNSTELAT =============== */
  const stars = (() => {
    const zs = [2, 6, 12, 25, 60, 400];
    const EARTH = 7.27e-5; // rad/s: rotația Pământului (15° pe oră)
    const conds = [
      { id: 'fara-luna', name: 'Cer fără lună', ev: -6.5, tint: [1, 1, 1.02], sky: ['#03050c', '#0c1424', '#1a2130'], land: '#06080d', star: 0, mw: 0.6 },
      { id: 'luna', name: 'Cu lună (peisaj luminat)', ev: -3.5, tint: [0.95, 0.99, 1.08], sky: ['#0d1a36', '#24406e', '#4a6890'], land: '#1d2a3a', star: -2.6, mw: -1.6 },
    ];
    const starList = (() => { const r = rng(2026); const out = []; for (let i = 0; i < 260; i++) { const m = Math.pow(r(), 3); out.push({ az: -75 + r() * 150, el: 1 + Math.pow(r(), 0.8) * 62, st: 2.2 + m * 5.2, col: r() < 0.2 ? [1, 0.82, 0.62] : r() < 0.3 ? [0.75, 0.85, 1] : [1, 1, 1] }); } return out; })();
    const L = [];
    const sky = skyLayer('cer', (c, A, cd) => { c.fillStyle = vgrad(c, A.cy - A.k * 0.8, A.cy, [[0, cd.sky[0]], [0.7, cd.sky[1]], [1, cd.sky[2]]]); c.fillRect(0, 0, A.W, A.H); },
      (A, cd) => starList.map((s) => ({ x: Math.tan(s.az * DEG) * 1e5, y: A.camH + Math.tan(s.el * DEG) * 1e5, z: 1e5, r: 1e5 * Math.tan(0.004 * DEG), st: s.st + cd.star, col: s.col })));
    sky.angVx = EARTH; sky.name = 'Stelele (la infinit)'; sky.plan = false;
    // Calea Lactee: o bandă de lumină difuză, cu nori întunecați de praf
    sky.emit = (c, A, cd) => { A.screen(); const r = rng(77); for (let i = 0; i < 220; i++) { const t = r(); const az = -50 + t * 100, el = 8 + t * 45 + (r() - 0.5) * 10; const p = A.ang(az, el); const rad = Math.tan((2 + r() * 4) * DEG) * A.k; const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad); g.addColorStop(0, r() < 0.15 ? 'rgba(255,220,190,.10)' : 'rgba(200,210,255,.08)'); g.addColorStop(1, 'rgba(200,210,255,0)'); c.fillStyle = g; c.fillRect(p[0] - rad, p[1] - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 50; i++) { const t = r(); const p = A.ang(-45 + t * 90, 10 + t * 42 + (r() - 0.5) * 3); const rad = Math.tan((1.5 + r() * 2.5) * DEG) * A.k; const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad); g.addColorStop(0, 'rgba(0,0,0,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(p[0] - rad, p[1] - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 900; i++) { const p = A.ang(-75 + r() * 150, 1 + r() * 62); fillEll(c, p[0], p[1], 0.5, 0.5, 'rgba(255,255,255,.35)'); } };
    sky.emitStops = (cd) => cd.mw;
    L.push(sky);
    L.push({ id: 'munti', dist: 4000, name: 'Munții', plan: false, draw(c, A, cd) { ridge(c, A, 4000, 51, 300, 650, 900, shade('#0e1424', cd.id === 'luna' ? 1.8 : 1), cd.id === 'luna' ? '#5a6f90' : '#141a26'); } });
    L.push({ id: 'padure', dist: 60, name: 'Brazii de la marginea pădurii', plan: true, span: [-50, 50],
      draw(c, A, cd) { A.at(60); const hw = A.halfW(60) + 6, r = rng(53); for (let x = -hw; x < hw; x += 2 + r() * 3) conifer(c, x, 0, 12 + r() * 10, shade(cd.land, 0.8), null, shade(cd.land, 0.8)); } });
    L.push({ id: 'cort', dist: 25, name: 'Cortul luminat', subject: true, plan: true, span: [-4.5, -0.8],
      draw(c, A, cd) { A.at(25); poly(c, [[-4.6, 0], [-1.8, 0], [-3.2, 1.6]], '#c86a2a'); line(c, [[-3.2, 1.6], [-3.2, 1.75]], 0.05, '#333'); figure(c, { x: -0.9, h: 1.0, pose: { tl: 80, sl: 0, tr: 80, sr: 0, al: 40, fl: 60, ar: 40, fr: 60 }, col: { top: shade(cd.land, 1.4), bottom: shade(cd.land, 1.2), skin: shade(cd.land, 1.6), hair: shade(cd.land, 1), shoes: '#000' } }); },
      emit(c, A) { A.at(25); poly(c, [[-4.5, 0.02], [-1.9, 0.02], [-3.2, 1.55]], '#ffb35a'); fillEll(c, -1.5, 0.12, 0.18, 0.12, '#ffcf7a'); },
      emitStops: (cd) => (cd.id === 'luna' ? 0.8 : 2.6),
      lights(A, cd) { return [{ x: -1.5, y: 0.15, r: 0.08, st: cd.id === 'luna' ? 5 : 8, col: [1, 0.65, 0.3] }]; } });
    L.push({ id: 'copac', dist: 6, name: 'Bradul din apropiere', plan: true, span: [3.2, 5.2],
      draw(c, A, cd) { A.at(6); conifer(c, 4.2, 0, 6.5, shade(cd.land, 0.7), null, shade(cd.land, 0.7)); } });
    L.push(...bands('pajiste', zs, (c, A, cd, zn, zf, y0, y1) => { c.fillStyle = vgrad(c, y0, y1, [[0, shade(cd.land, 1.3)], [1, cd.land]]); c.fillRect(0, y0, A.W, y1 - y0); scatter(c, A, 33 + zn, zn, zf, 400, (x, y, s, r) => line(c, [[x, y], [x, y - 0.05 * s]], Math.max(0.5, 0.01 * s), shade(cd.land, 1.6 * r() + 0.4))); }));
    return { id: 'stele', name: 'Cerul înstelat', camH: 1.6, conds, layers: L, subjectName: 'Cortul',
      defaults: { focal: 24, focus: 10000, ai: 3, ti: 3, ii: 12, sensor: 'ff', support: 'trepied', is: false }, planMax: 30 };
  })();

  Object.assign(LC.SCENES, { zapada: snow, apus: sunset, macro, sala: gym, serbare: show, cascada: waterfall, stele: stars });
  LC.SCENE_ORDER = LC.SCENE_ORDER.concat(['zapada', 'apus', 'macro', 'sala', 'serbare', 'cascada', 'stele']);
  void scatter; void line;
})();
