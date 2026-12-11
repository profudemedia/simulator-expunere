/* Simulator de expunere — aplicația: starea, imaginea camerei, imaginea de sus, panourile, evaluarea. */
(function () {
  const LC = window.LC;
  const E = LC.engine, CH = LC.challenges;
  const $ = (s) => document.querySelector(s);
  // limba (js/lang.js): T = text fix din dicționar, lg('română', 'English') = text cu numere sau nume
  const lg = LC.L || ((ro) => ro), T = LC.t || ((x) => x), EN = LC.lang === 'en', LOC = LC.locale || 'ro-RO';
  const dec = (x) => (EN ? x : String(x).replace('.', ','));
  const f0 = (v) => String(Math.round(v));
  const f1 = (v) => dec((Math.round(v * 10) / 10).toFixed(1));
  const f2 = (v) => dec((Math.round(v * 100) / 100).toFixed(2));
  const evs = (v) => (v >= 0 ? '+' : '−') + f1(Math.abs(v));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const INF = 10000;
  const dist = (m) => (m >= INF * 0.99 ? '∞' : m >= 100 ? f0(m) + ' m' : m >= 10 ? f1(m) + ' m' : f2(m) + ' m');
  const apName = (i) => 'f/' + dec(String(E.AP[i]));
  const shName = (j) => (EN ? E.SH[j].replace(',', '.') : E.SH[j]) + (E.SH[j].includes('"') ? '' : ' s');
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* fără memorie locală */ } },
  };
  // lucrul (setarea curentă, setările salvate, încercările): local, sau într-o sesiune online (versiunea web)
  let persist = store;

  /* ---------- documentul (setarea aparatului) ---------- */
  function sceneDefaults(id) { return clone(LC.SCENES[id].defaults); }
  function challengeDoc(ch) { return Object.assign({ scene: ch.scene, cond: ch.cond, light: 0, mode: 'challenge', challenge: ch.id }, sceneDefaults(ch.scene), ch.start || {}); }
  function defaultDoc() { return normalize(challengeDoc(CH.LIST[0])); }
  function normalize(d) {
    d = d || {};
    const scene = LC.SCENES[d.scene] ? d.scene : LC.SCENE_ORDER[0];
    const o = Object.assign({ v: 1, scene, light: 0, nd: 0, mode: 'challenge', challenge: CH.LIST[0].id }, sceneDefaults(scene), d);
    o.scene = scene;
    if (!LC.SCENES[scene].conds.some((c) => c.id === o.cond)) o.cond = LC.SCENES[scene].conds[0].id;
    if (!E.SENSORS[o.sensor]) o.sensor = 'ff';
    o.focal = clamp(+o.focal || 50, E.FOCAL_MIN, E.FOCAL_MAX);
    o.ai = clamp(Math.round(o.ai), E.maxApIdx(o.focal), E.AP.length - 1);
    o.ti = clamp(Math.round(o.ti), 0, E.SH.length - 1);
    o.ii = clamp(Math.round(o.ii), 0, E.ISO.length - 1);
    o.focus = clamp(+o.focus || 3, E.minFocus(o.focal, LC.SCENES[o.scene].macro), INF);
    o.light = clamp(+o.light || 0, -2, 2);
    o.nd = E.ND.includes(+o.nd) ? +o.nd : 0;
    if (o.mode !== 'free') o.mode = 'challenge';
    if (!CH.LIST.some((c) => c.id === o.challenge)) o.challenge = CH.LIST[0].id;
    if (o.mode === 'challenge') { const ch = CH.LIST.find((c) => c.id === o.challenge); o.scene = ch.scene; o.cond = ch.cond; o.light = 0; }
    return o;
  }

  const state = {
    doc: normalize(persist.get('ex-doc', null) || defaultDoc()),
    attempts: persist.get('ex-attempts', {}),
    tab: 'prov', measure: store.get('ex-measure', true), warn: false, grid: false,
    res: null, interact: false, frame: null,
  };
  const sc = () => LC.SCENES[state.doc.scene];
  const chal = () => CH.LIST.find((c) => c.id === state.doc.challenge);
  function save() { persist.set('ex-doc', state.doc); }

  /* ---------- randarea ---------- */
  const R = E.createRenderer();
  let rq = 0, fullT = 0;
  // pe telefon, imaginea e mică: o randăm la 720 px (mai repede), iar cât tragi de un cursor, la jumătate
  const fullW = () => (state.compact ? 720 : 960);
  function requestRender() {
    if (rq) return;
    rq = requestAnimationFrame(() => {
      rq = 0;
      renderNow(state.interact ? fullW() / 2 : fullW());
      if (state.interact) { clearTimeout(fullT); fullT = setTimeout(() => { state.interact = false; renderNow(fullW()); }, 260); }
    });
  }
  function renderNow(W) {
    state.res = R.render(state.doc, { W, warn: state.warn });
    drawCam(); drawHud(); plan.draw(); refreshLive();
  }
  const changeHooks = [];
  function changed(o) {
    o = o || {};
    if (o.live) state.interact = true;
    save(); requestRender();
    changeHooks.forEach((fn) => { try { fn(o); } catch (e) { /* */ } });
    if (o.ui === 'full') renderTab(); else refreshLive();
    $('#btnSend').classList.remove('pulse');
  }

  /* ---------- imaginea camerei ---------- */
  const camCv = H('canvas', { id: 'cam' });
  $('#camStage').insertBefore(camCv, $('#hud'));
  function drawCam() {
    const r = state.res; if (!r) return;
    const st = $('#camStage'), w = st.clientWidth, h = st.clientHeight, dpr = window.devicePixelRatio || 1;
    if (camCv.width !== Math.round(w * dpr) || camCv.height !== Math.round(h * dpr)) { camCv.width = Math.round(w * dpr); camCv.height = Math.round(h * dpr); }
    const g = camCv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const m = state.compact ? 0 : 16;
    const ar = r.W / r.H; let fw = w - m, fh = fw / ar; if (fh > h - m) { fh = h - m; fw = fh * ar; }
    const fx = (w - fw) / 2, fy = (h - fh) / 2;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(r.canvas, fx, fy, fw, fh);
    state.frame = { x: fx, y: fy, w: fw, h: fh };
  }
  function drawHud() {
    const r = state.res, f = state.frame, hud = $('#hud'); if (!r || !f) return;
    const d = state.doc, C = r.cam, s = r.stats;
    const meter = clamp(s.meter, -3.3, 3.3);
    const ticks = [-3, -2, -1, 0, 1, 2, 3].map((v) => `<span style="left:${((v + 3) / 6) * 100}%">${v > 0 ? '+' + v : v < 0 ? '−' + -v : '0'}</span>`).join('');
    const minor = Array.from({ length: 19 }, (_, i) => `<b style="left:${(i / 18) * 100}%" class="${i % 3 ? '' : 'maj'}"></b>`).join('');
    const over = Math.abs(s.meter) > 3 ? (s.meter > 0 ? ' ▶' : '◀ ') : '';
    const moving = sc().layers.filter((L) => (L.vx || L.vy || L.angVx) && L.plan !== false);
    const fastest = moving.reduce((a, L) => (!a || r.per[L.id].motion > r.per[a.id].motion ? L : a), null);
    const subj = sc().layers.find((L) => L.subject);
    const sp = subj && r.per[subj.id];
    const crop = Math.abs(C.crop - 1) > 0.02 ? lg(` · echiv. ${f0(C.f * C.crop)} mm`, ` · equiv. ${f0(C.f * C.crop)} mm`) : '';
    hud.innerHTML = `<div class="frame" style="left:${f.x}px;top:${f.y}px;width:${f.w}px;height:${f.h}px">${state.grid ? '<div class="grid3"></div>' : ''}
      ${state.measure ? `
      <div class="tag tl" data-notr><span class="expo">${shName(d.ti)} · ${apName(d.ai)} · ISO ${E.ISO[d.ii]}${d.nd ? ' · ND' + d.nd : ''}</span><small>EV ${f1(C.evCam)} · ${lg('scena', 'scene')} EV ${f1(E.evScene(d))}${d.support === 'trepied' ? lg(' · trepied', ' · tripod') : ''}${d.is ? lg(' · stabilizare', ' · stabilised') : ''}</small></div>
      <div class="tag tr" data-notr><small>${lg('Exponometru', 'Light meter')}</small><div class="evbar">${minor}${ticks}<i class="${Math.abs(s.meter) <= 0.17 ? 'ok' : ''}" style="left:${((meter + 3) / 6) * 100}%"></i></div><small class="evtxt">${over}${evs(s.meter)} EV${over}</small></div>
      <div class="tag bl" data-notr>${f0(C.f)} mm · ${T(C.S.short)}${crop}<small>${lg('Câmp de vizualizare', 'Field of view')} ${f1(C.hfov / Math.PI * 180)}° × ${f1(C.vfov / Math.PI * 180)}°</small><small>${lg('Focalizare', 'Focus')} ${dist(C.focus)} · ${lg('clar', 'sharp')} ${dist(C.near)} – ${dist(C.far === Infinity ? INF : C.far)}</small>${sp ? `<small>${esc(T(subj.name))}: ${sp.inDof ? lg('clar', 'sharp') : lg('neclar', 'out of focus')}${subj.vx || subj.vy ? lg(', mișcare ', ', motion ') + f1(sp.motion) + ' px' : ''}</small>` : ''}${fastest && fastest !== subj ? `<small>${esc(T(fastest.name))}: ${lg('mișcare', 'motion')} ${f1(r.per[fastest.id].motion)} px</small>` : ''}${s.shake > 0.05 ? `<small class="${s.shake > 1.5 ? 'warn' : ''}">${lg('Tremur', 'Shake')} ${f1(s.shake)} px</small>` : ''}</div>
      <div class="tag br" data-notr><canvas class="histo" width="128" height="44"></canvas><small>${lg('Zone arse', 'Clipped')} ${f1(s.clip * 100)} % · ${lg('înecate', 'crushed')} ${f1(s.crush * 100)} %</small></div>` : ''}</div>`;
    const hc = hud.querySelector('.histo');
    if (hc) {
      const g = hc.getContext('2d'), hist = s.hist, mx = Math.max(...Array.from(hist).slice(1, 63), 1);
      g.clearRect(0, 0, 128, 44); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, 128, 44);
      g.fillStyle = '#e8ecf3';
      for (let i = 0; i < 64; i++) { const v = Math.min(1, hist[i] / mx); g.fillRect(i * 2, 44 - v * 42, 2, v * 42); }
      if (hist[63] > mx * 0.05) { g.fillStyle = '#ff5a6e'; g.fillRect(124, 0, 4, 44); }
      if (hist[0] > mx * 0.05) { g.fillStyle = '#4c8dff'; g.fillRect(0, 0, 4, 44); }
    }
  }
  // atinge imaginea ca să focalizezi pe ce e acolo
  camCv.addEventListener('pointerdown', (e) => {
    const f = state.frame; if (!f) return;
    const b = camCv.getBoundingClientRect(); const x = e.clientX - b.left, y = e.clientY - b.top;
    if (x < f.x || y < f.y || x > f.x + f.w || y > f.y + f.h) return;
    const L = R.hit((x - f.x) / f.w, (y - f.y) / f.h);
    if (!L) return;
    if (L.sky) { state.doc.focus = INF; toast(lg('Focalizare la infinit', 'Focus at infinity')); }
    else { state.doc.focus = clamp(L.dist, E.minFocus(state.doc.focal, sc().macro), INF); toast(lg(`Focalizare pe: ${T(L.name)} (${dist(state.doc.focus)})`, `Focus on: ${T(L.name)} (${dist(state.doc.focus)})`)); }
    changed({});
  });

  /* ---------- imaginea de sus: câmpul de vizualizare și profunzimea de câmp ---------- */
  function createPlan(cv) {
    const ctx = cv.getContext('2d');
    let W = 0, Hh = 0, geo = null;
    function resize() { const dpr = window.devicePixelRatio || 1; W = cv.clientWidth; Hh = cv.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function mapping() {
      const sMax = sc().planMax * 1.25;
      const info = $('#planInfo'); const top = (info ? info.offsetHeight + 8 : 0) + 26;
      const ox = W / 2, oy = Hh - 30, Hp = Math.max(60, oy - top - 22);
      const lg1 = Math.log(1 + sMax);
      const g = (S) => (S >= sMax ? Hp + 12 : (Math.log(1 + S) / lg1) * Hp);
      const y = (S) => (S >= INF * 0.99 || S === Infinity ? top - 6 : oy - g(S));
      const x = (X, S) => ox + (X / S) * Math.min(g(S), Hp);
      const inv = (py) => { const gp = oy - py; if (gp > Hp + 6) return INF; return Math.max(0.01, Math.exp((gp / Hp) * lg1) - 1); };
      return { sMax, ox, oy, top, Hp, g, y, x, inv };
    }
    function draw() {
      if (!W) resize();
      const r = state.res; if (!r) return;
      const C = r.cam, M = (geo = mapping());
      ctx.clearRect(0, 0, W, Hh);
      ctx.fillStyle = '#15181e'; ctx.fillRect(0, 0, W, Hh);
      // reperele de distanță
      ctx.font = '11px system-ui, sans-serif'; ctx.textBaseline = 'middle';
      let lastY = Infinity;
      (sc().macro ? [0.1, 0.2, 0.3, 0.5, 1, 2] : [0.5, 1, 2, 3, 5, 10, 20, 30, 50, 100, 200]).forEach((S) => {
        if (S > M.sMax || M.y(S) < M.top + 4) return; const yy = M.y(S);
        if (lastY - yy < 13) return; lastY = yy;
        ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
        ctx.fillStyle = '#6f788b'; ctx.fillText(dec(String(S)) + ' m', 6, yy - 7);
      });
      ctx.fillStyle = '#6f788b'; ctx.fillText('∞', 8, M.y(INF));
      // câmpul de vizualizare
      const a = C.hfov / 2, reach = M.Hp + 40;
      const wedge = () => { ctx.beginPath(); ctx.moveTo(M.ox, M.oy); ctx.lineTo(M.ox - Math.tan(a) * reach, M.oy - reach); ctx.lineTo(M.ox + Math.tan(a) * reach, M.oy - reach); ctx.closePath(); };
      ctx.save(); wedge(); ctx.fillStyle = 'rgba(76,201,240,.07)'; ctx.fill(); ctx.clip();
      // profunzimea de câmp (zona clară) și planul de focalizare
      const yn = M.y(C.near), yf = M.y(C.far === Infinity ? INF : C.far);
      ctx.fillStyle = 'rgba(128,237,153,.16)'; ctx.fillRect(0, Math.min(yf, yn) - (C.far === Infinity ? 30 : 0), W, Math.abs(yn - yf) + (C.far === Infinity ? 30 : 0));
      ctx.strokeStyle = 'rgba(128,237,153,.55)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(0, yn); ctx.lineTo(W, yn); if (C.far !== Infinity) { ctx.moveTo(0, yf); ctx.lineTo(W, yf); } ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      ctx.strokeStyle = 'rgba(76,201,240,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(M.ox - Math.tan(a) * reach, M.oy - reach); ctx.lineTo(M.ox, M.oy); ctx.lineTo(M.ox + Math.tan(a) * reach, M.oy - reach); ctx.stroke();
      // hiperfocala
      if (C.hyper < M.sMax) { const yh = M.y(C.hyper); ctx.strokeStyle = 'rgba(255,209,102,.7)'; ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(W * 0.62, yh); ctx.lineTo(W - 4, yh); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#ffd166'; ctx.textAlign = 'right'; ctx.fillText(lg('hiperfocală ', 'hyperfocal ') + dist(C.hyper), W - 6, yh - 8); ctx.textAlign = 'left'; }
      // obiectele scenei
      const used = [];
      sc().layers.filter((L) => L.plan).sort((p, q) => p.dist - q.dist).forEach((L) => {
        const p = r.per[L.id]; const far = L.dist > M.sMax;
        const yy = far ? M.top - 6 : M.y(L.dist);
        const span = L.span || [-0.5, 0.5];
        let x0 = far ? M.ox - 60 : M.x(span[0], L.dist), x1 = far ? M.ox + 60 : M.x(span[1], L.dist);
        if (x1 - x0 < 4) { const m = (x0 + x1) / 2; x0 = m - 2; x1 = m + 2; }
        x0 = clamp(x0, 2, W - 2); x1 = clamp(x1, 2, W - 2);
        const col = L.subject ? '#ffb020' : L.vx ? '#4cc9f0' : '#c7cdd9';
        const half = far ? Infinity : Math.tan(a) * (M.oy - yy);
        const wl = M.ox - half, wr = M.ox + half;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.28; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke(); ctx.globalAlpha = 1;
        const v0 = Math.max(x0, wl), v1 = Math.min(x1, wr);
        if (v1 > v0) { ctx.lineWidth = L.subject ? 4 : 3; ctx.beginPath(); ctx.moveTo(v0, yy); ctx.lineTo(v1, yy); ctx.stroke(); }
        ctx.lineCap = 'butt';
        if (L.vx) { const dx = Math.sign(L.vx), ax = dx > 0 ? x1 + 4 : x0 - 4; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ax + dx * 8, yy); ctx.lineTo(ax, yy - 5); ctx.lineTo(ax, yy + 5); ctx.closePath(); ctx.fill(); }
        const label = T(L.name) + (far ? ' · ' + dist(L.dist) : '');
        ctx.font = (L.subject ? '600 ' : '') + '11.5px system-ui, sans-serif';
        const tw = ctx.measureText(label).width;
        let tx = Math.max(Math.min(x1, far ? W : wr), Math.min(wr, W)) + (L.vx > 0 ? 16 : 8);
        if (!isFinite(tx) || tx + tw > W - 4) tx = Math.max(4, Math.min(x0 < wl ? wl : x0, W) - tw - (L.vx < 0 ? 16 : 8));
        if (far) tx = Math.max(4, Math.min(W - tw - 4, M.ox - tw / 2));
        let ly = yy - 1; while (used.some((u) => Math.abs(u.y - ly) < 13 && tx < u.x1 && tx + tw > u.x0)) ly -= 13;
        used.push({ x0: tx, x1: tx + tw, y: ly });
        ctx.fillStyle = p && p.inDof && !L.sky ? '#80ed99' : '#9aa3b5';
        ctx.fillText(label, tx, ly);
      });
      // planul de focalizare (se trage cu degetul)
      const yfoc = M.y(C.focus);
      ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(M.ox - Math.tan(a) * (M.oy - yfoc) - 30, yfoc); ctx.lineTo(M.ox + Math.tan(a) * (M.oy - yfoc) + 30, yfoc); ctx.stroke();
      ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.arc(Math.max(12, M.ox - Math.tan(a) * (M.oy - yfoc) - 30), yfoc, 6, 0, Math.PI * 2); ctx.fill();
      // aparatul
      ctx.fillStyle = '#eef0f4'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(M.ox - 14, M.oy, 28, 18, 4) : ctx.rect(M.ox - 14, M.oy, 28, 18); ctx.fill();
      ctx.fillStyle = '#14161b'; ctx.fillRect(M.ox - 7, M.oy - 6, 14, 7);
      // valorile
      const info = $('#planInfo');
      const dofLen = C.far === Infinity ? '∞' : dist(C.far - C.near);
      info.innerHTML = `<b>${lg('Câmp de vizualizare', 'Field of view')}</b> ${f1(C.hfov / Math.PI * 180)}° × ${f1(C.vfov / Math.PI * 180)}° <span class="muted">(${lg('diagonal', 'diagonal')} ${f1(C.dfov / Math.PI * 180)}°)</span><br>`
        + (Math.abs(C.crop - 1) > 0.02 ? `<b>${lg('Factor de crop', 'Crop factor')}</b> ${f1(C.crop)}× · ${lg('echivalent', 'equivalent')} ${f0(C.f * C.crop)} mm<br>` : '')
        + `<b>${lg('Profunzimea de câmp', 'Depth of field')}</b> ${dist(C.near)} – ${dist(C.far === Infinity ? INF : C.far)} <span class="muted">(${dofLen})</span><br>`
        + `<b>${lg('Hiperfocala', 'Hyperfocal')}</b> ${dist(C.hyper)} <span class="muted">· ${lg('cerc de confuzie', 'circle of confusion')} ${dec(String(C.c))} mm</span>`;
    }
    let drag = false;
    function setFrom(e) { if (!geo) return; const b = cv.getBoundingClientRect(); const S = geo.inv(e.clientY - b.top); state.doc.focus = clamp(S >= INF ? INF : S, E.minFocus(state.doc.focal, sc().macro), INF); changed({ live: true }); }
    cv.addEventListener('pointerdown', (e) => { drag = true; cv.setPointerCapture(e.pointerId); setFrom(e); });
    cv.addEventListener('pointermove', (e) => { if (drag) setFrom(e); });
    cv.addEventListener('pointerup', () => { drag = false; });
    cv.addEventListener('pointercancel', () => { drag = false; });
    return { draw, resize };
  }

  /* ---------- panourile ---------- */
  function setTab(t) {
    state.tab = t;
    document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    $('#app').classList.remove('dock-min');
    renderTab();
  }
  function H(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) Object.entries(attrs).forEach(([k, v]) => { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); });
    kids.flat().forEach((c) => { if (c == null || c === false) return; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  const live = [];
  function slider(label, get, set, min, max, step, fmt, hint, attrs) {
    const val = H('span', { class: 'val', 'data-notr': true }, fmt(get()));
    const inp = H('input', Object.assign({ type: 'range', min, max, step, value: get() }, attrs || {}));
    inp.addEventListener('input', () => { set(parseFloat(inp.value)); val.textContent = fmt(get()); changed({ live: true }); });
    inp.addEventListener('change', () => { state.interact = false; requestRender(); });
    live.push(() => { if (document.activeElement !== inp) inp.value = get(); val.textContent = fmt(get()); });
    return H('label', { class: 'field' }, H('span', { class: 'field-head' }, H('span', null, label), val), inp, hint ? H('span', { class: 'hint' }, hint) : null);
  }
  function seg(options, get, set, full) {
    const s = H('div', { class: 'seg' });
    const draw = () => s.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === String(get())));
    options.forEach(([v, l]) => s.appendChild(H('button', { 'data-v': v, onclick: () => { set(v); draw(); changed({ ui: full ? 'full' : 'live' }); } }, l)));
    draw(); live.push(draw);
    return s;
  }
  // rotița (ca pe aparat): o riglă de valori care alunecă sub un reper fix; fiecare treaptă are lățime fixă,
  // deci pe telefon nu sare mai multe trepte deodată. Se trage, se atinge o valoare sau se folosește − / +.
  function dial(label, labels, get, set, hint, opts) {
    opts = opts || {};
    const STEP = 46, last = labels.length - 1;
    const min = () => (opts.min ? opts.min() : 0);
    const val = H('span', { class: 'val', 'data-notr': true });
    const track = H('div', { class: 'dial-track' });
    labels.forEach((t, i) => track.appendChild(H('span', { class: 'dial-v' + (i % 3 === 0 ? ' maj' : ''), 'data-i': i, 'data-notr': true }, t)));
    const strip = H('div', { class: 'dial', tabindex: 0, role: 'slider', 'aria-label': label }, track, H('i', { class: 'dial-mark' }));
    const place = (frac) => {
      const i = get(), w = strip.clientWidth || 260;
      track.style.transform = `translateX(${w / 2 - STEP / 2 - (i + (frac || 0)) * STEP}px)`;
      Array.from(track.children).forEach((s, j) => { s.classList.toggle('on', j === i); s.classList.toggle('off', j < min()); });
      val.textContent = labels[i];
      strip.setAttribute('aria-valuetext', labels[i]);
    };
    const setI = (i) => { i = clamp(Math.round(i), min(), last); if (i !== get()) { set(i); changed({ live: true }); } };
    let drag = null;
    strip.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, i: get(), moved: false }; strip.classList.add('drag'); strip.setPointerCapture(e.pointerId); });
    strip.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) drag.moved = true;
      if (!drag.moved) return;
      const target = clamp(drag.i - dx / STEP, min(), last);
      setI(target); place(target - get());
    });
    const end = (e) => {
      if (!drag) return;
      if (!drag.moved && e && e.type === 'pointerup') {   // atingere: alege valoarea de sub deget
        const b = strip.getBoundingClientRect(); setI(get() + (e.clientX - (b.left + b.width / 2)) / STEP);
      }
      drag = null; strip.classList.remove('drag'); place(0); state.interact = false; requestRender();
    };
    strip.addEventListener('pointerup', end); strip.addEventListener('pointercancel', end);
    strip.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { setI(get() + 1); e.preventDefault(); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { setI(get() - 1); e.preventDefault(); } });
    // − / +: o atingere = o treaptă; ținut apăsat, se repetă
    const stepBtn = (d, txt, aria) => {
      let t1 = 0, t2 = 0;
      const stop = () => { clearTimeout(t1); clearInterval(t2); if (t1 || t2) { t1 = t2 = 0; state.interact = false; requestRender(); } };
      const b = H('button', { class: 'dial-step', 'aria-label': aria, 'data-notr': true }, txt);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); setI(get() + d); place(0); t1 = setTimeout(() => { t2 = setInterval(() => { setI(get() + d); place(0); }, 110); }, 420); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, stop));
      b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { setI(get() + d); place(0); e.preventDefault(); } });
      return b;
    };
    live.push(() => { if (!drag) place(0); });
    requestAnimationFrame(() => place(0));
    return H('div', { class: 'field dial-field' }, H('span', { class: 'field-head' }, H('span', null, label), val),
      H('div', { class: 'dial-row' }, stepBtn(-1, '−', T('Mai puțin')), strip, stepBtn(1, '+', T('Mai mult'))),
      hint ? H('span', { class: 'hint' }, hint) : null);
  }
  window.addEventListener('resize', () => refreshLive());
  function readout(fn) { const e = H('div', { class: 'readout', 'data-notr': true }); const up = () => { e.innerHTML = fn(); }; up(); live.push(up); return e; }
  function refreshLive() { live.forEach((f) => f()); }
  function setSub() {
    const d = state.doc;
    $('#sub').textContent = d.mode === 'challenge' ? (chal() || {}).title || '' : lg('Liber · ', 'Free · ') + T(sc().name) + ' · ' + T(LC.engine.condOf(d).name);
  }
  function renderTab() {
    const body = $('#tabBody'); body.innerHTML = ''; live.length = 0;
    ({ prov: tabProv, scena: tabScene, obiectiv: tabLens, expunere: tabExpo })[state.tab](body, state.doc);
    setSub();
  }

  function bestOf(id) { const h = state.attempts[id] || []; return h.length ? Math.max(...h.map((x) => x.score)) : null; }
  function loadChallenge(ch) {
    const keep = { sensor: state.doc.sensor };
    state.doc = normalize(Object.assign(challengeDoc(ch), ch.start && ch.start.sensor ? {} : keep));
    changed({ ui: 'full' });
    toast(lg('Provocarea e pregătită: ', 'Challenge ready: ') + ch.title);
  }
  function tabProv(body, d) {
    body.appendChild(H('div', { class: 'row' }, seg([['challenge', 'Provocări'], ['free', 'Liber']], () => d.mode, (v) => { d.mode = v; if (v === 'challenge') { const ch = chal(); state.doc = normalize(Object.assign({}, d, { scene: ch.scene, cond: ch.cond })); } }, true),
      H('span', { class: 'hint' }, d.mode === 'free' ? 'Alege scena și lumina, reglează aparatul, apoi apasă Trimite pentru analiza tehnică.' : 'Alege o provocare, reglează aparatul, apoi apasă Trimite.')));
    if (d.mode === 'free') {
      body.appendChild(H('p', { class: 'hint', style: 'margin-top:10px' }, 'În modul liber, scena, lumina și aparatul sunt ale tale. Evaluarea arată expunerea, mișcarea, tremurul, profunzimea de câmp și zgomotul, fără scor.'));
      body.appendChild(H('div', { class: 'row', style: 'margin-top:10px' }, H('button', { class: 'chip', onclick: () => setTab('scena') }, 'Alege scena →'), H('button', { class: 'chip', onclick: setups }, 'Setări salvate'), H('button', { class: 'chip', onclick: glossary }, 'Glosar'), H('button', { class: 'chip', onclick: about }, 'Despre')));
      return;
    }
    const cards = H('div', { class: 'cards', style: 'margin-top:10px' });
    CH.LIST.forEach((c) => {
      const b = bestOf(c.id);
      cards.appendChild(H('button', { class: 'card' + (c.id === d.challenge ? ' on' : ''), onclick: () => { if (c.id !== d.challenge) loadChallenge(c); } },
        H('span', { class: 'lvl' }, '●'.repeat(c.level) + '○'.repeat(3 - c.level)), H('b', { 'data-notr': true }, c.title),
        H('span', { class: 'small muted' }, T(LC.SCENES[c.scene].name)),
        H('span', { class: 'best' + (b >= 85 ? ' done' : '') }, b == null ? 'neîncercată' : lg(`cel mai bun: ${b}/100`, `best: ${b}/100`))));
    });
    body.appendChild(cards);
    const ch = chal();
    if (ch) {
      const h = state.attempts[ch.id] || [];
      body.appendChild(H('div', { class: 'chal-detail' }, H('b', { 'data-notr': true }, ch.title), H('p', { 'data-notr': true }, ch.brief), H('p', { class: 'muted', 'data-notr': true }, ch.look),
        h.length ? H('div', { class: 'hist' }, h.slice(-10).map((x, i, arr) => H('span', { class: i === arr.length - 1 ? 'last' : '' }, `#${h.length - arr.length + i + 1}: ${x.score}`))) : null,
        H('div', { class: 'row', style: 'margin-top:8px' }, H('button', { class: 'chip', onclick: () => loadChallenge(ch) }, '↺ Reia de la început'), H('button', { class: 'chip', onclick: setups }, 'Setări salvate'), H('button', { class: 'chip', onclick: glossary }, 'Glosar'), H('button', { class: 'chip', onclick: about }, 'Despre'))));
    }
  }

  function tabScene(body, d) {
    const locked = d.mode === 'challenge';
    if (locked) body.appendChild(H('p', { class: 'hint', style: 'margin-bottom:8px' }, 'În provocare, scena și lumina sunt fixe. Dacă alegi altă scenă, treci în modul liber.'));
    const cards = H('div', { class: 'cards' });
    LC.SCENE_ORDER.forEach((id) => {
      const s = LC.SCENES[id];
      cards.appendChild(H('button', { class: 'card' + (id === d.scene ? ' on' : ''), onclick: () => {
        if (id === d.scene) return;
        const keep = { sensor: d.sensor, is: d.is }; // trepiedul/mâna vin din scenă (cerul înstelat pornește pe trepied)
        state.doc = normalize(Object.assign({ scene: id, cond: s.conds[0].id, mode: 'free', challenge: d.challenge }, sceneDefaults(id), keep));
        if (locked) toast(lg('Ai trecut în modul liber', 'Switched to free mode'));
        changed({ ui: 'full' });
      } }, H('b', null, s.name), H('span', { class: 'small muted' }, lg(`${s.conds.length} situații de lumină`, `${s.conds.length} lighting situations`))));
    });
    body.appendChild(cards);
    body.appendChild(H('div', { class: 'row', style: 'margin-top:12px' },
      H('label', { class: 'field' }, 'Lumina', seg(sc().conds.map((c) => [c.id, c.name]), () => d.cond, (v) => { if (d.mode === 'challenge') { d.mode = 'free'; toast(lg('Ai trecut în modul liber', 'Switched to free mode')); } d.cond = v; }, true)),
      H('label', { class: 'field' }, 'Aparatul', seg([['mana', 'Din mână'], ['trepied', 'Pe trepied']], () => d.support, (v) => { d.support = v; })),
      H('label', { class: 'field' }, 'Stabilizare', seg([['0', 'Fără'], ['1', 'Cu stabilizare']], () => (d.is ? '1' : '0'), (v) => { d.is = v === '1'; }))));
    const g = H('div', { class: 'grid2', style: 'margin-top:10px' });
    if (!locked) g.appendChild(slider('Mai multă / mai puțină lumină în scenă', () => d.light, (v) => { d.light = v; }, -2, 2, 1 / 3, (v) => `${evs(v)} EV`, 'Schimbă lumina scenei (de ex. un nor, un bec în plus). Exponometrul se schimbă, setările tale nu.'));
    body.appendChild(g);
    body.appendChild(readout(() => { const C = E.cam(d); const st = d.support === 'trepied' ? lg('pe trepied, tremurul nu contează', 'on a tripod, shake doesn’t matter') : lg(`din mână: timpul sigur e cel mult 1/${Math.round(C.f * C.crop / (d.is ? 8 : 1))} s`, `handheld: the safe shutter is 1/${Math.round(C.f * C.crop / (d.is ? 8 : 1))} s or shorter`); return `<b>${lg('Valoarea de expunere a scenei', 'Scene exposure value')}</b>: EV ${f1(E.evScene(d))} ${lg('(la ISO 100)', '(at ISO 100)')}<br>${st}`; }));
  }

  const FOCALS = [14, 24, 35, 50, 85, 135, 200, 400, 600];
  const fToV = (f) => Math.log(f / E.FOCAL_MIN) / Math.log(E.FOCAL_MAX / E.FOCAL_MIN);
  const vToF = (v) => E.FOCAL_MIN * Math.pow(E.FOCAL_MAX / E.FOCAL_MIN, v);
  function setFocal(d, f) {
    d.focal = clamp(Math.round(f), E.FOCAL_MIN, E.FOCAL_MAX);
    const mi = E.maxApIdx(d.focal);
    if (d.ai < mi) { d.ai = mi; toast(lg(`La ${d.focal} mm, obiectivul se deschide cel mult la ${apName(mi)}`, `At ${d.focal} mm, the lens opens to ${apName(mi)} at most`)); }
    if (d.focus < E.minFocus(d.focal, sc().macro)) d.focus = E.minFocus(d.focal, sc().macro);
  }
  function tabLens(body, d) {
    body.appendChild(H('div', { class: 'row' },
      H('label', { class: 'field' }, 'Senzorul', seg(E.SENSOR_ORDER.map((k) => [k, E.SENSORS[k].short]), () => d.sensor, (v) => { d.sensor = v; }))));
    body.appendChild(H('div', { class: 'row', style: 'margin-top:8px' }, H('span', { class: 'cat small muted' }, 'Focale uzuale'), FOCALS.map((f) => H('button', { class: 'chip', 'data-notr': true, onclick: () => { setFocal(d, f); changed({ ui: 'full' }); } }, f + ' mm'))));
    const g = H('div', { class: 'grid2', style: 'margin-top:10px' });
    g.appendChild(slider('Distanța focală', () => fToV(d.focal), (v) => setFocal(d, vToF(v)), 0, 1, 0.001, () => { const C = E.cam(d); return `${d.focal} mm` + (Math.abs(C.crop - 1) > 0.02 ? lg(` (echiv. ${f0(d.focal * C.crop)} mm)`, ` (equiv. ${f0(d.focal * C.crop)} mm)`) : ''); }, 'Focala mică = unghi larg; focala mare = unghi îngust (teleobiectiv). Schimbă câmpul de vizualizare.'));
    const fmin = () => E.minFocus(d.focal, sc().macro), FMAX = 200;
    const focToV = (s) => (s >= INF * 0.99 ? 1 : Math.min(0.95, (Math.log(s / fmin()) / Math.log(FMAX / fmin())) * 0.95));
    const vToFoc = (v) => (v > 0.975 ? INF : fmin() * Math.pow(FMAX / fmin(), Math.min(v, 0.95) / 0.95));
    g.appendChild(slider('Distanța de focalizare', () => focToV(d.focus), (v) => { d.focus = vToFoc(v); }, 0, 1, 0.001, () => dist(d.focus), 'Sau atinge un obiect în imaginea camerei, sau trage linia portocalie în imaginea de sus.'));
    body.appendChild(g);
    const subj = sc().layers.find((L) => L.subject);
    body.appendChild(H('div', { class: 'row', style: 'margin-top:8px' },
      subj ? H('button', { class: 'chip', onclick: () => { d.focus = clamp(subj.dist, fmin(), INF); changed({}); } }, lg('Focalizează pe ', 'Focus on ') + T(subj.name)) : null,
      H('button', { class: 'chip', onclick: () => { const C = E.cam(d); d.focus = clamp(C.hyper, fmin(), INF); changed({}); toast(lg(`Focalizare la hiperfocală: ${dist(d.focus)}`, `Focus at the hyperfocal distance: ${dist(d.focus)}`)); } }, 'La hiperfocală'),
      H('button', { class: 'chip', onclick: () => { d.focus = INF; changed({}); } }, 'La infinit')));
    body.appendChild(readout(() => { const C = E.cam(d); return `${lg('Câmp de vizualizare', 'Field of view')}: <b>${f1(C.hfov / Math.PI * 180)}°</b> ${lg('orizontal', 'horizontal')} · ${f1(C.vfov / Math.PI * 180)}° ${lg('vertical', 'vertical')} · ${lg('senzor', 'sensor')} ${dec(String(C.S.w))} × ${dec(String(C.S.h))} mm<br>${lg('Profunzimea de câmp', 'Depth of field')}: <b>${dist(C.near)} – ${dist(C.far === Infinity ? INF : C.far)}</b> · ${lg('hiperfocală', 'hyperfocal')} ${dist(C.hyper)}`; }));
  }

  function tabExpo(body, d) {
    const g = H('div', { class: 'grid3x' });
    g.appendChild(dial('Timp de expunere', E.SH.map((_, j) => shName(j).replace(' s', '')), () => d.ti, (v) => { d.ti = v; }, 'Mai scurt = îngheață mișcarea, imagine mai întunecată. Mai lung = mișcarea lasă dâre.'));
    g.appendChild(dial('Diafragma', E.AP.map((_, i) => apName(i)), () => d.ai, (v) => { d.ai = Math.max(v, E.maxApIdx(d.focal)); }, 'f mic = deschisă: mai multă lumină, profunzime de câmp mică. f mare = închisă: totul clar, mai puțină lumină.', { min: () => E.maxApIdx(d.focal) }));
    g.appendChild(dial('Sensibilitatea ISO', E.ISO.map(String), () => d.ii, (v) => { d.ii = v; }, 'ISO mare = imagine mai luminoasă, dar cu mai mult zgomot (mai ales pe senzorii mici).'));
    body.appendChild(g);
    body.appendChild(H('div', { class: 'row', style: 'margin-top:10px' }, H('label', { class: 'field' }, 'Filtru ND (densitate neutră)',
      seg([['0', 'Fără'], ['3', 'ND 3 stopuri (8×)'], ['6', 'ND 6 stopuri (64×)'], ['10', 'ND 10 stopuri (1000×)']], () => String(d.nd || 0), (v) => { d.nd = +v; })),
      H('span', { class: 'hint' }, 'Un „ochelar de soare” pentru obiectiv: taie lumina, ca să poți folosi timpi lungi sau diafragme mari în lumină puternică.')));
    body.appendChild(readout(() => {
      const r = state.res; const C = E.cam(d); const meter = r ? r.stats.meter : 0;
      const nz = C.noise * 100;
      const nl = nz < 1.5 ? lg('invizibil', 'invisible') : nz < 4 ? lg('fin', 'fine') : nz < 8 ? lg('vizibil', 'visible') : lg('puternic', 'strong');
      return `<b>EV ${f1(C.evCam)}</b> ${lg('(combinația ta)', '(your settings)')} · ${lg('exponometrul', 'the light meter')}: <b>${evs(meter)} EV</b> · ${lg('zgomot', 'noise')}: ${nl}<br><span class="muted">${lg('Trage de riglă, atinge o valoare sau folosește − / + (ține apăsat ca să meargă repede). O treaptă = 1/3 de stop; valorile îngroșate sunt stopuri întregi.', 'Drag the ruler, tap a value or use − / + (hold to go faster). One step = 1/3 of a stop; the bold values are full stops.')}</span>`;
    }));
    body.appendChild(H('div', { class: 'row', style: 'margin-top:8px' },
      H('button', { class: 'chip', onclick: () => { d.ti = clamp(d.ti - 3, 0, E.SH.length - 1); changed({}); } }, '+1 stop (timp)'),
      H('button', { class: 'chip', onclick: () => { d.ti = clamp(d.ti + 3, 0, E.SH.length - 1); changed({}); } }, '−1 stop (timp)'),
      H('button', { class: 'chip', onclick: reciprocity }, 'Echivalențe (aceeași lumină)')));
  }
  // aceeași expunere, alte combinații: învață reciprocitatea
  function reciprocity() {
    const d = state.doc; const C = E.cam(d);
    const rows = [];
    for (let k = -6; k <= 6; k += 3) {
      const ai = d.ai + k, ti = d.ti + k;
      if (ai < E.maxApIdx(d.focal) || ai >= E.AP.length || ti < 0 || ti >= E.SH.length) continue;
      rows.push(H('button', { class: 'chip' + (k === 0 ? ' on' : ''), 'data-notr': true, onclick: () => { d.ai = ai; d.ti = ti; closeSheet(); changed({ ui: 'full' }); } }, `${apName(ai)} · ${shName(ti)} · ISO ${E.ISO[d.ii]}`));
    }
    sheet(T('Echivalențe (aceeași lumină)'), H('div', null,
      H('p', { class: 'hint' }, lg(`Toate combinațiile de mai jos dau aceeași expunere (EV ${f1(C.evCam)}): o diafragmă mai deschisă cu un stop cere un timp de două ori mai scurt. Diferă doar profunzimea de câmp și mișcarea.`, `All the combinations below give the same exposure (EV ${f1(C.evCam)}): an aperture one stop wider needs a shutter twice as short. Only the depth of field and the motion change.`)),
      H('div', { class: 'row', style: 'margin-top:10px' }, rows)));
  }

  /* ---------- evaluarea ---------- */
  function metrics() {
    if (!state.res || state.interact) { state.interact = false; renderNow(fullW()); }
    const r = state.res, C = r.cam, d = state.doc;
    return { apName: E.AP[d.ai], expErr: r.stats.expErr, meter: r.stats.meter, iso: C.iso, isoName: E.ISO[d.ii], per: r.per, shake: r.stats.shake, support: d.support, feq: C.f * C.crop / (d.is ? 8 : 1), cocLimit: (C.c / C.S.w) * 1000, clip: r.stats.clip, subject: r.stats.subject, cam: C };
  }
  function settingsLine(d) { const C = E.cam(d); return `${shName(d.ti)} · ${apName(d.ai)} · ISO ${E.ISO[d.ii]}${d.nd ? lg(` · filtru ND ${d.nd} stopuri`, ` · ND filter ${d.nd} stops`) : ''} · ${d.focal} mm · ${T(C.S.short)} · ${lg('focalizare', 'focus')} ${dist(C.focus)}${d.support === 'trepied' ? lg(' · trepied', ' · tripod') : ''}${d.is ? lg(' · stabilizare', ' · stabilisation') : ''}`; }
  function analysis(m) {
    const d = state.doc, C = m.cam, out = [];
    const a = Math.abs(m.expErr);
    out.push({ s: a <= 0.34 ? 'ok' : a <= 0.7 ? 'part' : 'bad', label: lg('Expunerea', 'Exposure'), msg: lg(`${evs(m.expErr)} EV față de aspectul dorit al scenei; exponometrul arată ${evs(m.meter)} EV. Zone arse: ${f1(m.clip * 100)} %.`, `${evs(m.expErr)} EV from the scene’s intended look; the light meter shows ${evs(m.meter)} EV. Clipped areas: ${f1(m.clip * 100)} %.`) });
    sc().layers.filter((L) => (L.vx || L.vy || L.angVx) && L.plan !== false).forEach((L) => { const v = m.per[L.id].motion; out.push({ s: v <= 1.5 ? 'ok' : v <= 6 ? 'part' : 'bad', label: T(L.name), msg: lg(`Se mișcă ${f1(v)} px în timpul expunerii (${shName(d.ti)}).`, `Moves ${f1(v)} px during the exposure (${shName(d.ti)}).`) }); });
    out.push({ s: m.shake <= 1 ? 'ok' : m.shake <= 2 ? 'part' : 'bad', label: lg('Tremurul aparatului', 'Camera shake'), msg: d.support === 'trepied' ? lg('Pe trepied: fără tremur.', 'On a tripod: no shake.') : lg(`${f1(m.shake)} px. Timpul sigur din mână: 1/${Math.round(m.feq)} s.`, `${f1(m.shake)} px. Safe handheld shutter: 1/${Math.round(m.feq)} s.`) });
    const subj = sc().layers.find((L) => L.subject);
    if (subj) { const p = m.per[subj.id]; out.push({ s: p.inDof ? 'ok' : 'bad', label: lg('Profunzimea de câmp', 'Depth of field'), msg: lg(`Zona clară: ${dist(C.near)} – ${dist(C.far === Infinity ? INF : C.far)}. ${T(subj.name)} (${dist(subj.dist)}) e ${p.inDof ? 'clar' : 'neclar'}.`, `Sharp zone: ${dist(C.near)} – ${dist(C.far === Infinity ? INF : C.far)}. ${T(subj.name)} (${dist(subj.dist)}) is ${p.inDof ? 'sharp' : 'out of focus'}.`) }); }
    const nz = C.noise * 100;
    out.push({ s: nz < 4 ? 'ok' : nz < 8 ? 'part' : 'bad', label: lg('Zgomotul', 'Noise'), msg: lg(`ISO ${E.ISO[d.ii]} pe senzor ${T(C.S.short)}: zgomot ${nz < 1.5 ? 'invizibil' : nz < 4 ? 'fin' : nz < 8 ? 'vizibil' : 'puternic'}.`, `ISO ${E.ISO[d.ii]} on a ${T(C.S.short)} sensor: ${nz < 1.5 ? 'invisible' : nz < 4 ? 'fine' : nz < 8 ? 'visible' : 'strong'} noise.`) });
    out.push({ s: 'ok', label: lg('Câmpul de vizualizare', 'Field of view'), msg: `${f1(C.hfov / Math.PI * 180)}° × ${f1(C.vfov / Math.PI * 180)}° · ${d.focal} mm${Math.abs(C.crop - 1) > 0.02 ? lg(` (echiv. ${f0(d.focal * C.crop)} mm)`, ` (equiv. ${f0(d.focal * C.crop)} mm)`) : ''}` });
    return out;
  }
  function evaluate() {
    const d = state.doc, m = metrics();
    if (d.mode === 'challenge') { const ch = chal(); const g = CH.grade(ch, m); return { mode: 'challenge', title: ch.title, score: g.score, verdict: g.verdict, items: g.items, settings: settingsLine(d) }; }
    return { mode: 'free', title: lg('Liber · ', 'Free · ') + T(sc().name), items: analysis(m), settings: settingsLine(d) };
  }
  function checksList(items) {
    return H('ul', { class: 'checks', 'data-notr': true }, items.map((x) => H('li', { class: x.s }, H('span', { class: 'ic' }, x.s === 'ok' ? '✓' : x.s === 'part' ? '~' : '✕'), H('div', null, H('b', null, x.label), H('div', { class: 'm' }, x.msg)))));
  }
  function send() {
    const ev = evaluate(); const d = state.doc;
    const img = H('img', { class: 'thumb', src: thumb(960), alt: '' });
    if (ev.mode === 'challenge') {
      const list = state.attempts[d.challenge] = state.attempts[d.challenge] || [];
      list.push({ score: ev.score, t: Date.now() }); if (list.length > 30) list.shift();
      persist.set('ex-attempts', state.attempts);
      const vt = { corect: lg('Reușit!', 'Nailed it!'), aproape: lg('Aproape', 'Almost'), gresit: lg('Mai încearcă', 'Try again') }[ev.verdict];
      sheet(ev.title, H('div', { 'data-notr': true },
        H('div', { class: 'verdict' }, H('div', { class: 'ring v-' + ev.verdict, style: `--p:${ev.score}` }, H('span', null, String(ev.score))), H('div', null, H('h3', null, vt), H('p', null, ev.settings))),
        img, checksList(ev.items)),
        [H('button', { class: 'btn', onclick: closeSheet }, T('Continuă'))]);
      renderTab();
    } else {
      sheet(lg('Analiza tehnică', 'Technical analysis'), H('div', { 'data-notr': true }, H('p', { class: 'muted' }, ev.settings), img, checksList(ev.items)), [H('button', { class: 'btn', onclick: closeSheet }, T('Continuă'))]);
    }
  }
  function thumb(w) { const tmp = E.createRenderer(); const r = tmp.render(state.doc, { W: w || 480 }); return r.canvas.toDataURL('image/jpeg', 0.8); }

  /* ---------- setări salvate, glosar, despre ---------- */
  function setups() {
    const list = persist.get('ex-schemes', []) || [];
    const name = H('input', { type: 'text', placeholder: lg('Numele setării', 'Setting name'), value: '' });
    const body = H('div', null,
      H('div', { class: 'row' }, name, H('button', { class: 'btn primary', onclick: () => { const l = persist.get('ex-schemes', []) || []; l.unshift({ name: name.value.trim() || `${T(sc().name)} · ${new Date().toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' })}`, t: Date.now(), doc: clone(state.doc) }); persist.set('ex-schemes', l.slice(0, 40)); toast(T('Setare salvată')); setups(); } }, 'Salvează setarea curentă')),
      list.length ? H('ul', { class: 'roster', style: 'margin-top:12px' }, list.map((s, i) => H('li', null, H('span', { 'data-notr': true }, s.name, H('span', { class: 'muted small' }, ' · ' + T(LC.SCENES[s.doc.scene] ? LC.SCENES[s.doc.scene].name : '') + ' · ' + new Date(s.t).toLocaleDateString(LOC))),
        H('span', { class: 'row' }, H('button', { class: 'btn', onclick: () => { state.doc = normalize(clone(s.doc)); closeSheet(); changed({ ui: 'full' }); } }, 'Deschide'),
          H('button', { class: 'btn danger', onclick: () => { const l = persist.get('ex-schemes', []) || []; l.splice(i, 1); persist.set('ex-schemes', l); setups(); } }, 'Șterge'))))) : H('p', { class: 'hint', style: 'margin-top:12px' }, 'Nicio setare salvată încă.'));
    sheet(T('Setări salvate'), body);
  }
  const GLOSS = [
    ['Triunghiul expunerii', 'Timpul de expunere, diafragma și sensibilitatea ISO decid împreună cât de luminoasă e imaginea. Fiecare are și un „efect secundar”: timpul – mișcarea, diafragma – profunzimea de câmp, ISO – zgomotul.'],
    ['Stop (treaptă)', 'O dublare sau o înjumătățire a luminii. Aparatele reglează în treimi de stop: 1/125 → 1/160 → 1/200 → 1/250 (un stop).'],
    ['Valoarea de expunere (EV)', 'Un număr pentru o combinație timp + diafragmă (la ISO 100). Aceeași EV = aceeași lumină: f/4 la 1/250 s e la fel cu f/5,6 la 1/125 s. Soare puternic ≈ EV 15, interior seara ≈ EV 6–7, stradă noaptea ≈ EV 4.'],
    ['Timp de expunere (viteza obturatorului)', 'Cât timp stă deschis obturatorul. 1/1000 s îngheață aproape orice mișcare; 1/30 s face mersul neclar; câteva secunde transformă farurile în dâre.'],
    ['Diafragma (f/)', 'Deschiderea obiectivului. Numărul f e un raport: f/2 e deschisă (multă lumină, puțină profunzime), f/16 e închisă (puțină lumină, totul clar). Între f/2,8 și f/4 e un stop.'],
    ['Sensibilitatea ISO', 'Amplificarea semnalului senzorului. Dublul ISO = un stop în plus, dar și mai mult zgomot. Pe senzorii mari zgomotul e mai mic.'],
    ['Exponometrul', 'Aparatul măsoară lumina și presupune că scena e „gri mediu” (18 %). În scene foarte întunecate (concert, noapte) sau foarte luminoase (zăpadă) te păcălește: noaptea, „0” pe exponometru dă o imagine prea luminoasă.'],
    ['Histograma', 'Câți pixeli au fiecare luminozitate, de la negru (stânga) la alb (dreapta). Lipită de dreapta = zone arse; lipită de stânga = umbre înecate.'],
    ['Zone arse / înecate', 'Arse: zone albe fără detalii (supraexpunere). Înecate: zone negre fără detalii (subexpunere). Butonul „Zone arse” le marchează cu dungi roșii și albastre.'],
    ['Distanța focală', 'Distanța (în mm) dintre centrul optic al obiectivului și senzor, la focalizare la infinit. Focala mică (14–24 mm) = unghi larg; focala mare (200–600 mm) = teleobiectiv, unghi îngust.'],
    ['Câmpul de vizualizare', 'Unghiul pe care îl vede aparatul. Depinde de focală ȘI de mărimea senzorului: același obiectiv de 50 mm vede mai îngust pe un senzor mic.'],
    ['Factorul de crop', 'De câte ori e mai mică diagonala senzorului decât a unui senzor full frame (36 × 24 mm). APS-C ≈ 1,5×, Micro 4/3 = 2×. Un 50 mm pe APS-C încadrează ca un 75 mm pe full frame.'],
    ['Distanța de focalizare', 'Distanța la care aparatul pune claritatea maximă (planul de focalizare). În imagine: atinge obiectul; în imaginea de sus: linia portocalie.'],
    ['Profunzimea de câmp', 'Zona dinaintea și din spatele planului de focalizare care pare clară. E mică la diafragmă deschisă, focală lungă și subiect apropiat; mare la diafragmă închisă, focală scurtă și subiect departe.'],
    ['Cercul de confuzie', 'Pata în care devine un punct neclar. Dacă e mai mică decât o limită (0,03 mm pe full frame), ochiul o vede ca punct: obiectul pare clar.'],
    ['Distanța hiperfocală', 'Dacă focalizezi la ea, totul e clar de la jumătatea ei până la infinit. Utilă la peisaje și fotografie de stradă.'],
    ['Bokeh', 'Aspectul zonelor neclare. Sursele mici de lumină din fundal devin pete rotunde cu atât mai mari cu cât diafragma e mai deschisă.'],
    ['Neclaritatea de mișcare', 'Un obiect care se mișcă în timpul expunerii lasă o dâră. Lungimea ei = viteza × timpul de expunere, mărită de focală.'],
    ['Tremurul aparatului', 'Mâinile mișcă puțin aparatul. Regula: din mână, timpul să fie cel mult 1/(focala echivalentă) – la 200 mm, cel puțin 1/200 s. Stabilizarea câștigă ~3 stopuri; trepiedul îl elimină.'],
    ['Zgomotul', 'Granulație și pete colorate, mai ales în umbre. Crește cu ISO și e mai puternic pe senzorii mici (telefon).'],
    ['Filtrul ND (densitate neutră)', 'Un filtru gri pus în fața obiectivului: taie lumina fără să schimbe culorile. ND 3 = 3 stopuri (8× mai puțină lumină), ND 10 = 10 stopuri (~1000×). Permite apă mătăsoasă ziua sau diafragmă mare în soare.'],
    ['Gama dinamică', 'Diferența dintre cea mai luminoasă și cea mai întunecată zonă pe care senzorul le poate păstra cu detalii (~12–14 stopuri). La apus, cerul și fața persoanei din contre-jour nu încap amândouă: alegi una. Dacă expui pentru cer, persoana devine siluetă.'],
    ['Compensarea expunerii', 'Corectarea a ceea ce spune exponometrul. Zăpada sau plaja: expui cu +1…+2 EV peste exponometru, altfel albul iese gri. Noaptea sau la concert: expui sub exponometru.'],
    ['Macro', 'Fotografie de foarte aproape, cu un obiectiv care focalizează la câțiva centimetri. Profunzimea de câmp scade la milimetri, chiar la f/8–f/16, iar orice tremur se vede mult mai tare.'],
    ['Difracția', 'La diafragme foarte închise (peste f/16 pe full frame, mai devreme pe senzori mici), lumina se „împrăștie” pe marginea lamelelor și toată imaginea se înmoaie. f/32 dă profunzime mare, dar nu și claritate mare.'],
    ['Regula 500', 'Pentru stele fără dâre: timpul maxim în secunde ≈ 500 ÷ focala echivalentă. La 24 mm pe full frame: ~20 s. Peste el, rotația Pământului transformă stelele în linii.'],
  ];
  const GLOSS_EN = [
    ['Exposure triangle', 'Shutter speed, aperture and ISO together decide how bright the image is. Each has a “side effect”: the shutter – motion, the aperture – depth of field, ISO – noise.'],
    ['Stop', 'Doubling or halving the light. Cameras adjust in thirds of a stop: 1/125 → 1/160 → 1/200 → 1/250 (one stop).'],
    ['Exposure value (EV)', 'A number for a shutter + aperture combination (at ISO 100). Same EV = same light: f/4 at 1/250 s equals f/5.6 at 1/125 s. Bright sun ≈ EV 15, indoors in the evening ≈ EV 6–7, a street at night ≈ EV 4.'],
    ['Shutter speed (exposure time)', 'How long the shutter stays open. 1/1000 s freezes almost any motion; 1/30 s blurs a walking person; a few seconds turn headlights into trails.'],
    ['Aperture (f/)', 'The lens opening. The f-number is a ratio: f/2 is wide open (lots of light, little depth), f/16 is closed down (little light, everything sharp). f/2.8 to f/4 is one stop.'],
    ['ISO', 'Amplification of the sensor’s signal. Double the ISO = one more stop, but also more noise. Larger sensors are less noisy.'],
    ['Light meter', 'The camera measures the light and assumes the scene is “middle grey” (18 %). Very dark scenes (concerts, night) or very bright ones (snow) fool it: at night, “0” on the meter gives an image that is too bright.'],
    ['Histogram', 'How many pixels have each brightness, from black (left) to white (right). Pressed against the right = clipped highlights; against the left = crushed shadows.'],
    ['Clipped / crushed', 'Clipped: white areas without detail (overexposure). Crushed: black areas without detail (underexposure). The “Clipping” button marks them with red and blue stripes.'],
    ['Focal length', 'The distance (in mm) between the lens’s optical centre and the sensor, focused at infinity. Short (14–24 mm) = wide angle; long (200–600 mm) = telephoto, narrow angle.'],
    ['Field of view', 'The angle the camera sees. It depends on the focal length AND the sensor size: the same 50 mm lens sees a narrower angle on a small sensor.'],
    ['Crop factor', 'How many times smaller the sensor’s diagonal is than full frame (36 × 24 mm). APS-C ≈ 1.5×, Micro Four Thirds = 2×. A 50 mm on APS-C frames like a 75 mm on full frame.'],
    ['Focus distance', 'The distance where the camera puts maximum sharpness (the plane of focus). In the image: tap the object; in the top-down view: the orange line.'],
    ['Depth of field', 'The zone in front of and behind the plane of focus that looks sharp. Small with a wide aperture, a long lens and a close subject; large with a closed aperture, a short lens and a distant subject.'],
    ['Circle of confusion', 'The spot an out-of-focus point becomes. If it is smaller than a limit (0.03 mm on full frame), the eye sees it as a point: the object looks sharp.'],
    ['Hyperfocal distance', 'Focus there and everything is sharp from half that distance to infinity. Useful for landscapes and street photography.'],
    ['Bokeh', 'The look of the out-of-focus areas. Small light sources in the background become round spots, larger the wider the aperture.'],
    ['Motion blur', 'An object moving during the exposure leaves a streak. Its length = speed × shutter time, magnified by the focal length.'],
    ['Camera shake', 'Your hands move the camera slightly. Rule: handheld, the shutter should be 1/(equivalent focal length) or shorter – at 200 mm, at least 1/200 s. Stabilisation gains ~3 stops; a tripod removes shake.'],
    ['Noise', 'Grain and coloured specks, mostly in the shadows. It grows with ISO and is stronger on small sensors (phones).'],
    ['ND filter (neutral density)', 'A grey filter in front of the lens: it cuts light without changing colours. ND 3 = 3 stops (8× less light), ND 10 = 10 stops (~1000×). It allows silky water in daylight or a wide aperture in the sun.'],
    ['Dynamic range', 'The difference between the brightest and darkest areas the sensor can keep with detail (~12–14 stops). At sunset, the sky and a backlit face don’t both fit: you choose one. Expose for the sky and the person becomes a silhouette.'],
    ['Exposure compensation', 'Correcting what the light meter says. Snow or a beach: expose +1…+2 EV above the meter, or the white turns grey. At night or at a concert: expose below the meter.'],
    ['Macro', 'Photography from very close up, with a lens that focuses at a few centimetres. Depth of field shrinks to millimetres, even at f/8–f/16, and any shake shows much more.'],
    ['Diffraction', 'At very small apertures (beyond f/16 on full frame, earlier on small sensors), light spreads at the edges of the blades and the whole image softens. f/32 gives a lot of depth, but not a lot of sharpness.'],
    ['The 500 rule', 'For stars without trails: the longest shutter in seconds ≈ 500 ÷ the equivalent focal length. At 24 mm on full frame: ~20 s. Beyond that, the Earth’s rotation turns stars into lines.'],
  ];
  function glossary() { sheet(lg('Glosar', 'Glossary'), `<dl class="gloss" data-notr>${(EN ? GLOSS_EN : GLOSS).map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>`); }
  function about() {
    sheet(lg('Despre', 'About'), EN ? `<div data-notr><p><b>Exposure simulator</b> — a virtual camera for learning exposure.</p>
      <p>Pick a <b>scene</b> and its <b>light</b>, set the <b>focal length</b>, the <b>sensor</b>, the <b>focus distance</b>, then the three exposure settings: <b>shutter speed</b>, <b>aperture</b> and <b>ISO</b>. The image changes in real time: brightness, motion blur, camera shake, noise, depth of field and field of view. The <b>top-down view</b> shows the field of view (blue), the sharp zone (green) and the plane of focus (orange).</p>
      <p>The scenes are drawn in layers placed at real distances, so the blur, the size and the motion of each layer are calculated with the formulas used in optics. It is a simulation for learning: the drawings are simplified, but the numbers are real.</p>
      <p class="muted">Tap an object in the camera view to focus on it. Drag the orange line in the top-down view to change the focus.</p>
      <hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
      <p class="small">Concept and teaching design: Andrei Apostol · AI collaborator: River Spring (Claude, Anthropic)<br>QR code: qrcode-generator, Kazuhiko Arase (MIT)</p></div>`
      : `<p><b>Simulator de expunere</b> — un aparat foto virtual pentru învățarea expunerii.</p>
      <p>Alegi o <b>scenă</b> și <b>lumina</b> ei, reglezi <b>distanța focală</b>, <b>senzorul</b>, <b>distanța de focalizare</b>, apoi cele trei setări de expunere: <b>timpul de expunere</b>, <b>diafragma</b> și <b>sensibilitatea ISO</b>. Imaginea se schimbă în timp real: luminozitatea, neclaritatea de mișcare, tremurul, zgomotul, profunzimea de câmp și câmpul de vizualizare. <b>Imaginea de sus</b> arată câmpul de vizualizare (albastru), zona clară (verde) și planul de focalizare (portocaliu).</p>
      <p>Scenele sunt desenate pe straturi aflate la distanțe reale, așa că neclaritatea, mărimea și mișcarea fiecărui strat se calculează cu formulele din optică. E o simulare pentru învățare: desenele sunt simplificate, dar cifrele sunt reale.</p>
      <p class="muted">Atinge un obiect în imaginea camerei ca să focalizezi pe el. Trage linia portocalie în imaginea de sus ca să schimbi focalizarea.</p>
      <hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
      <p class="small">Concept și pedagogie: Andrei Apostol · Colaborator AI: River Spring (Claude, Anthropic)<br>Cod QR: qrcode-generator, Kazuhiko Arase (MIT)</p>`);
  }

  /* ---------- foile, mesajele ---------- */
  function sheet(title, content, foot) {
    $('#sheetTitle').textContent = title;
    const b = $('#sheetBody'); b.innerHTML = ''; if (typeof content === 'string') b.innerHTML = content; else b.appendChild(content);
    const ft = $('#sheetFoot'); ft.innerHTML = ''; ft.hidden = !foot; if (foot) foot.forEach((x) => ft.appendChild(x));
    $('#sheet').hidden = false;
  }
  function closeSheet() { $('#sheet').hidden = true; }
  $('#sheetClose').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400); }

  /* ---------- pornirea ---------- */
  const plan = createPlan($('#plan'));
  function resizeAll() { plan.resize(); drawCam(); drawHud(); plan.draw(); }
  new ResizeObserver(resizeAll).observe($('#camStage'));
  new ResizeObserver(() => { plan.resize(); plan.draw(); }).observe($('#plan'));
  document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#btnDock').addEventListener('click', () => { $('#app').classList.toggle('dock-min'); $('#btnDock').textContent = $('#app').classList.contains('dock-min') ? '▴' : '▾'; setTimeout(resizeAll, 30); });
  $('#btnSend').addEventListener('click', send);
  $('#btnMeasure').classList.toggle('on', state.measure);
  $('#btnMeasure').addEventListener('click', () => { state.measure = !state.measure; store.set('ex-measure', state.measure); $('#btnMeasure').classList.toggle('on', state.measure); drawHud(); });
  $('#btnWarn').addEventListener('click', () => { state.warn = !state.warn; $('#btnWarn').classList.toggle('on', state.warn); renderNow(fullW()); });
  $('#btnGrid').addEventListener('click', () => { state.grid = !state.grid; $('#btnGrid').classList.toggle('on', state.grid); drawHud(); });
  $('#btnMaxCam').addEventListener('click', () => { $('#app').classList.toggle('max-cam'); $('#app').classList.remove('max-plan'); setTimeout(resizeAll, 30); });
  $('#btnMaxPlan').addEventListener('click', () => { $('#app').classList.toggle('max-plan'); $('#app').classList.remove('max-cam'); setTimeout(resizeAll, 30); });
  $('#btnShot').addEventListener('click', () => { sheet(T('Captură'), `<img class="thumb" src="${thumb(1600)}" alt="${T('Captură')}"><p class="hint">${T('Apasă lung (sau clic dreapta) pe imagine ca s-o salvezi.')}</p>`); });
  $('#btnSetups').addEventListener('click', setups);
  $('#btnGloss').addEventListener('click', glossary);
  $('#btnAbout').addEventListener('click', about);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

  // telefon: aspect compact (vertical: imaginea sus, panourile jos; orizontal: imaginea stânga, panourile dreapta)
  function layout() {
    const w = window.innerWidth, h = window.innerHeight;
    const land = h < 540 && w > h && w < 1100;
    const compact = w < 720 || land;
    const was = state.compact;
    state.compact = compact;
    const app = $('#app');
    app.classList.toggle('compact', compact); app.classList.toggle('land', compact && land);
    if (!compact) app.classList.remove('show-plan');
    // înălțimea imaginii pe verticală: după formatul senzorului, dar lăsând loc panourilor
    const C = E.cam(state.doc);
    app.style.setProperty('--view-h', Math.round(Math.min((w - 14) / C.aspect, h * 0.42)) + 'px');
    if (was !== undefined && was !== compact) requestRender();
  }
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 200));
  changeHooks.push(() => { if (state.compact) layout(); });
  $('#btnFlipPlan').addEventListener('click', () => { $('#app').classList.add('show-plan'); setTimeout(resizeAll, 30); });
  $('#btnFlipCam').addEventListener('click', () => { $('#app').classList.remove('show-plan'); setTimeout(resizeAll, 30); });
  $('#btnMore').addEventListener('click', () => {
    const langBtn = document.querySelector('#topbar [title="Limba / Language"]');
    const classBtn = null;
    void classBtn;
    sheet(T('Meniu'), H('div', { class: 'menu-list' },
      H('button', { class: 'btn' + (state.measure ? ' primary' : ''), onclick: () => { $('#btnMeasure').click(); closeSheet(); } }, state.measure ? T('Ascunde măsurătorile din imagine') : T('Arată măsurătorile în imagine')),
      H('button', { class: 'btn', onclick: () => { closeSheet(); setups(); } }, T('Setări salvate')),
      H('button', { class: 'btn', onclick: () => { closeSheet(); glossary(); } }, T('Glosar')),
      H('button', { class: 'btn', onclick: () => { closeSheet(); about(); } }, T('Despre')),
      langBtn ? H('button', { class: 'btn', 'data-notr': true, onclick: () => { closeSheet(); langBtn.click(); } }, EN ? 'Română' : 'English') : null));
  });
  layout();
  renderTab();
  renderNow(fullW());
  window.LCAPP = {
    getDoc: () => clone(state.doc),
    loadDoc(d) { state.doc = normalize(clone(d)); changed({ ui: 'full', remote: true }); },
    onChange(fn) { changeHooks.push(fn); },
    thumb(w) { return thumb(w || 320); },
    evaluate() { const ev = evaluate(); return { mode: ev.mode === 'challenge' ? 'challenge' : 'brief', title: ev.title, score: ev.score, verdict: ev.verdict }; },
    setPersist(p) { persist = p || store; state.doc = normalize(persist.get('ex-doc', null) || defaultDoc()); state.attempts = persist.get('ex-attempts', {}) || {}; changed({ ui: 'full' }); },
    localStore: store, sheet, closeSheet, toast, H, esc, renderTab,
  };
  window.__ex = { state, R, metrics, evaluate, renderNow, changed };
})();
