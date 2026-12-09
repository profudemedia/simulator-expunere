/* Versiunea web: sesiuni cu cod (păstrate online) și modul Clasă (tablă + tablete),
   pe proiectul Firebase propriu al simulatorului de expunere (vezi js/config.js).
   Aceeași logică ca la simulatorul de iluminare; cheile de memorie au prefixul „ex-”.
   ?local=1 în adresă = test fără internet (sesiuni în acest browser, clasă între ferestre). */
(function () {
  const APP = window.LCAPP;
  if (!APP || !window.LC_WEB) return;
  const { H, esc, toast } = APP;
  const lg = window.LC.L || ((ro) => ro), T = window.LC.t || ((x) => x), LOC = window.LC.locale || 'ro-RO', EN = window.LC.lang === 'en';
  const $ = (s) => document.querySelector(s);
  // configurația proiectului Firebase vine din js/config.js; fără ea (sau cu ?local=1) totul rămâne pe dispozitiv
  const CFG = window.LC_CONFIG && window.LC_CONFIG.firebase && window.LC_CONFIG.firebase.apiKey ? window.LC_CONFIG.firebase : null;
  const LOCAL = !CFG || /[?&]local=1\b/.test(location.search);
  const ls = APP.localStore;
  const ss = {
    get(k) { try { return sessionStorage.getItem('ex:' + k); } catch (e) { return null; } },
    set(k, v) { try { v == null ? sessionStorage.removeItem('ex:' + k) : sessionStorage.setItem('ex:' + k, v); } catch (e) { /* */ } },
  };
  const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const rnd = (n) => Array.from({ length: n }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join('');
  const DAY = 24 * 3600 * 1000;

  /* ---------- Firebase ---------- */
  const FB_VER = '9.23.0';
  function loadScript(src) {
    return new Promise((res, rej) => {
      if (document.querySelector('script[src="' + src + '"]')) return res();
      const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Nu s-a putut încărca ' + src));
      document.head.appendChild(s);
    });
  }
  const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('Conexiunea durează prea mult.')), ms))]);
  let fbP = null;
  function firebaseApp() {
    if (LOCAL) return Promise.reject(new Error('Mod local'));
    if (!fbP) {
      fbP = withTimeout((async () => {
        await loadScript('https://www.gstatic.com/firebasejs/' + FB_VER + '/firebase-app-compat.js');
        await loadScript('https://www.gstatic.com/firebasejs/' + FB_VER + '/firebase-auth-compat.js');
        await loadScript('https://www.gstatic.com/firebasejs/' + FB_VER + '/firebase-database-compat.js');
        const app = window.firebase.apps.length ? window.firebase.app() : window.firebase.initializeApp(CFG);
        if (!app.auth().currentUser) await app.auth().signInAnonymously();
        return app;
      })(), 15000);
      fbP.catch(() => { fbP = null; });
    }
    return fbP;
  }

  /* ---------- sesiuni ---------- */
  const PATHS = { 'ex-doc': 'doc', 'ex-schemes': 'setari', 'ex-attempts': 'incercari' };
  const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const showCode = (c) => c.slice(0, 3) + '-' + c.slice(3);
  async function hashCode(code) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sim-expunere:' + code));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
  }
  // stocarea: Firebase sau (în mod local) localStorage
  const backend = {
    async read(hash) {
      if (LOCAL) return ls.get('ex-sesiune-test:' + hash, null);
      const db = (await firebaseApp()).database();
      const snap = await db.ref('sesiuni/' + hash).once('value');
      return snap.val();
    },
    async write(hash, rel, val) {
      if (LOCAL) { const all = ls.get('ex-sesiune-test:' + hash, {}) || {}; const parts = rel.split('/'); let o = all; parts.slice(0, -1).forEach((p) => { o = o[p] = o[p] || {}; }); o[parts[parts.length - 1]] = val; ls.set('ex-sesiune-test:' + hash, all); return; }
      const db = (await firebaseApp()).database();
      await db.ref('sesiuni/' + hash + '/' + rel).set(val == null ? null : JSON.parse(JSON.stringify(val)));
    },
    async touch(hash) {
      if (LOCAL) return;
      const db = (await firebaseApp()).database();
      const now = window.firebase.database.ServerValue.TIMESTAMP;
      const up = {}; up['sesiuni/' + hash + '/meta/acces'] = now; up['sesiuni_acces/' + hash] = now;
      await db.ref().update(up);
    },
    async cleanup() {
      if (LOCAL) return;
      if (Date.now() - (ls.get('ex-curatare', 0) || 0) < DAY) return;
      ls.set('ex-curatare', Date.now());
      try {
        const db = (await firebaseApp()).database();
        const snap = await db.ref('sesiuni_acces').orderByValue().endAt(Date.now() - 15 * DAY).limitToFirst(50).once('value');
        const up = {}; snap.forEach((c) => { up['sesiuni/' + c.key] = null; up['sesiuni_acces/' + c.key] = null; });
        if (Object.keys(up).length) await db.ref().update(up);
      } catch (e) { /* data viitoare */ }
    },
  };

  let cur = null; // {code, hash, name}
  let curPersist = null;
  let saveErr = false;
  function sessionPersist(hash, data) {
    const cache = { 'ex-doc': data.doc || null, 'ex-schemes': data.setari ? Object.values(data.setari).sort((a, b) => b.t - a.t) : [], 'ex-attempts': data.incercari || {} };
    // încercările vin ca obiecte (Firebase transformă listele): le refacem liste
    Object.keys(cache['ex-attempts']).forEach((k) => { const v = cache['ex-attempts'][k]; if (v && !Array.isArray(v)) cache['ex-attempts'][k] = Object.values(v); });
    const timers = {}; const pending = {}; let lastTouch = 0;
    return {
      // trimite imediat ce așteaptă (înainte de schimbarea limbii, care reîncarcă pagina)
      async flush() { const ks = Object.keys(pending); await Promise.all(ks.map((k) => { clearTimeout(timers[k]); return pending[k](); })); },
      get(k, d) { return k in cache ? (cache[k] == null ? d : JSON.parse(JSON.stringify(cache[k]))) : ls.get(k, d); },
      set(k, v) {
        if (!(k in PATHS)) return ls.set(k, v);
        cache[k] = v;
        clearTimeout(timers[k]);
        const run = pending[k] = async () => {
          delete pending[k];
          try {
            let val = v;
            if (k === 'ex-schemes') { val = {}; (v || []).forEach((x, i) => { val['s' + (x.t || i)] = x; }); }
            await backend.write(hash, PATHS[k], val);
            if (Date.now() - lastTouch > 60000) { lastTouch = Date.now(); backend.touch(hash).catch(() => {}); }
            if (saveErr) { saveErr = false; toast('Sesiunea se salvează din nou online'); }
          } catch (e) { if (!saveErr) { saveErr = true; toast('Nu s-a putut salva online. Verifică internetul.'); } }
        };
        timers[k] = setTimeout(run, k === 'ex-doc' ? 1500 : 300);
      },
    };
  }
  function rememberRecent(c) {
    const r = (ls.get('ex-sesiuni-recente', []) || []).filter((x) => x.code !== c.code);
    r.unshift({ code: c.code, name: c.name || '', t: Date.now() });
    ls.set('ex-sesiuni-recente', r.slice(0, 8));
  }
  async function openSession(code, name, isNew) {
    code = normCode(code);
    if (code.length !== 6) throw new Error('Codul are 6 caractere (ex.: K7M-P2Q).');
    const hash = await hashCode(code);
    let data = await backend.read(hash);
    if (isNew) {
      if (data) throw new Error('Codul există deja. Încearcă din nou.');
      data = { meta: { nume: name || '', app: 'expunere', creat: Date.now(), acces: Date.now() } };
      await backend.write(hash, 'meta', data.meta);
      await backend.touch(hash).catch(() => {});
      // sesiunea nouă pornește de la lucrul curent
      data.doc = APP.getDoc();
      await backend.write(hash, 'doc', data.doc);
    } else {
      if (!data) throw new Error('Nu există o sesiune cu acest cod (sau a fost ștearsă după 15 zile fără folosire).');
            backend.touch(hash).catch(() => {});
    }
    cur = { code, hash, name: (data.meta && data.meta.nume) || name || '' };
    ss.set('sesiune', code);
    rememberRecent(cur);
    curPersist = sessionPersist(hash, data);
    APP.setPersist(curPersist);
    backend.cleanup();
    refreshChrome();
  }
  function leaveSession() { cur = null; curPersist = null; ss.set('sesiune', null); APP.setPersist(null); refreshChrome(); }

  /* ---------- limba (Română / English): pagina se redeschide în limba aleasă, cu aceeași sesiune ---------- */
  function langSeg() {
    const seg = H('div', { class: 'seg start-lang', 'data-notr': true, role: 'group', 'aria-label': 'Limba / Language' });
    [['ro', 'Română'], ['en', 'English']].forEach(([l, n]) => seg.appendChild(H('button', { class: window.LC.lang === l ? 'on' : '', onclick: () => switchLang(l, true) }, n)));
    return seg;
  }
  async function switchLang(to, fromStart) {
    if (to === window.LC.lang) return;
    if (!fromStart) {
      const ok = await new Promise((res) => {
        APP.sheet(to === 'en' ? 'English' : 'Română', H('p', { 'data-notr': true }, to === 'en'
          ? (C.role ? 'The simulator reopens in English. Your work is kept; the class closes and has to be started again.' : 'The simulator reopens in English. Your work is kept.')
          : (C.role ? 'Simulatorul se redeschide în română. Lucrul tău se păstrează; clasa se închide și trebuie pornită din nou.' : 'Simulatorul se redeschide în română. Lucrul tău se păstrează.')),
        [H('button', { class: 'btn', 'data-notr': true, onclick: () => { APP.closeSheet(); res(false); } }, to === 'en' ? 'Cancel' : 'Renunță'),
          H('button', { class: 'btn primary', 'data-notr': true, onclick: () => { APP.closeSheet(); res(true); } }, to === 'en' ? 'Switch to English' : 'Treci la română')]);
      });
      if (!ok) return;
    }
    if (C.role) await leaveClass(true);
    if (curPersist) { try { await curPersist.flush(); } catch (e) { /* */ } }
    if (!cur && !fromStart) ss.set('faraStart', '1'); // lucru fără sesiune: nu mai arătăm ecranul de start
    window.LC.setLang(to);
  }

  /* ---------- ecranul de start ---------- */
  function startScreen() {
    const ov = H('div', { class: 'start' });
    const recent = ls.get('ex-sesiuni-recente', []) || [];
    const err = H('p', { class: 'start-err', role: 'alert' });
    const nameIn = H('input', { type: 'text', maxlength: 60, placeholder: 'ex.: XII D – Expunere' });
    const codeIn = H('input', { type: 'text', maxlength: 7, placeholder: 'K7M-P2Q', autocapitalize: 'characters', autocomplete: 'off' });
    const busy = (b) => ov.querySelectorAll('button').forEach((x) => { x.disabled = b; });
    const go = async (fn) => { err.textContent = ''; busy(true); try { await fn(); } catch (e) { err.textContent = e.message || String(e); busy(false); } };
    const card = H('div', { class: 'start-card' },
      H('div', { class: 'start-top' }, H('div', { class: 'start-brand' }, H('span', { class: 'logo' }), H('div', null, H('h1', null, 'Simulator de expunere'), H('p', null, 'Expunere, profunzime de câmp, câmp de vizualizare'))), langSeg()),
      H('div', { class: 'start-grid' },
        H('section', null, H('h2', null, 'Sesiune nouă'), H('label', { class: 'field' }, 'Numele sesiunii (opțional)', nameIn),
          H('button', { class: 'btn primary', onclick: () => go(async () => {
            let code; for (let i = 0; i < 4; i++) { code = rnd(6); try { await openSession(code, nameIn.value.trim(), true); break; } catch (e) { if (i === 3 || !/există/.test(e.message)) throw e; } }
            ov.remove(); doneScreen(cur.code);
          }) }, 'Începe o sesiune nouă')),
        H('section', null, H('h2', null, 'Continuă o sesiune'), H('label', { class: 'field' }, 'Codul sesiunii', codeIn),
          H('button', { class: 'btn', onclick: () => go(async () => { await openSession(codeIn.value, '', false); ov.remove(); toast(lg('Sesiunea ' + showCode(cur.code) + ' e deschisă', 'Session ' + showCode(cur.code) + ' is open')); }) }, 'Deschide'))),
      recent.length ? H('section', { class: 'start-recent' }, H('h2', null, 'Deschise pe acest dispozitiv'),
        H('ul', null, recent.map((r) => H('li', null, H('button', { class: 'chip', onclick: () => go(async () => { await openSession(r.code, '', false); ov.remove(); }) }, showCode(r.code)), H('span', { class: 'muted small' }, (r.name ? r.name + ' · ' : '') + new Date(r.t).toLocaleDateString(LOC)))))) : null,
      err,
      H('button', { class: 'start-local', onclick: () => { ov.remove(); leaveSession(); } }, 'Lucrează fără sesiune (doar pe acest dispozitiv)'),
      H('p', { class: 'hint', style: 'margin-top:6px' }, 'Elevii care intră în clasă scanează codul QR de pe tablă; nu au nevoie de sesiune.'));
    ov.appendChild(card);
    codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') card.querySelectorAll('.btn')[1].click(); });
    document.body.appendChild(ov);
  }
  function doneScreen(code) {
    const ov = H('div', { class: 'start' }, H('div', { class: 'start-card' },
      H('h2', null, 'Sesiunea ta'), H('div', { class: 'sess-code' }, showCode(code)),
      H('p', { class: 'hint' }, 'Notează codul: cu el redeschizi sesiunea de pe orice dispozitiv. Îl găsești oricând sus, sub titlu. O sesiune nefolosită 15 zile se șterge.'),
      H('div', { class: 'row', style: 'margin-top:12px' },
        H('button', { class: 'btn', onclick: () => { navigator.clipboard && navigator.clipboard.writeText(showCode(code)).then(() => toast('Cod copiat'), () => {}); } }, 'Copiază codul'),
        H('button', { class: 'btn primary', onclick: () => ov.remove() }, 'Intră în sesiune'))));
    document.body.appendChild(ov);
  }
  function sessionSheet() {
    if (!cur) { startScreen(); return; }
    APP.sheet('Sesiunea', H('div', null,
      H('div', { class: 'sess-code' }, showCode(cur.code)), cur.name ? H('p', { class: 'muted' }, cur.name) : null,
      H('p', { class: 'hint' }, 'Lucrul curent, setările salvate și istoricul încercărilor se salvează automat în sesiune. Cu codul o redeschizi de pe orice dispozitiv.'),
      H('div', { class: 'row', style: 'margin-top:12px' },
        H('button', { class: 'btn', onclick: () => { navigator.clipboard && navigator.clipboard.writeText(showCode(cur.code)).then(() => toast('Cod copiat'), () => {}); } }, 'Copiază codul'),
        H('button', { class: 'btn', onclick: () => { APP.closeSheet(); leaveSession(); startScreen(); } }, 'Schimbă sesiunea'))));
  }

  /* ---------- transportul clasei ---------- */
  function LocalTransport() {
    let bc = null;
    return {
      kind: 'local',
      async connect(room, role, onMsg) {
        bc = new BroadcastChannel('ex-clasa-' + room);
        bc.onmessage = (e) => { const { ch, msg } = e.data || {}; if (role === 'host' && (ch === 'host' || ch === 'live')) onMsg(ch, msg); if (role === 'student' && ch === 'all') onMsg(ch, msg); };
      },
      send(ch, msg) { if (bc) bc.postMessage({ ch, msg }); },
      close() { if (bc) bc.close(); bc = null; },
    };
  }
  function FirebaseTransport() {
    let refs = [], base = null, myRole = null;
    return {
      kind: 'firebase',
      async connect(room, role, onMsg) {
        myRole = role;
        const db = (await firebaseApp()).database();
        base = db.ref('clase/' + room);
        if (role === 'host') await base.remove();
        const listen = (ch) => { const r = base.child(ch); const q = r.orderByKey().startAt(r.push().key); q.on('child_added', (snap) => onMsg(ch, snap.val())); refs.push(q); };
        if (role === 'host') {
          listen('host');
          const live = base.child('live'); live.on('value', (snap) => { const v = snap.val(); if (v) onMsg('live', v); }); refs.push(live);
        } else listen('all');
      },
      send(ch, msg) { if (!base) return; const m = JSON.parse(JSON.stringify(msg)); if (ch === 'live') base.child('live').set(m); else base.child(ch).push(m); },
      close() { refs.forEach((r) => r.off()); refs = []; if (myRole === 'host' && base) { const b = base; setTimeout(() => b.remove().catch(() => {}), 2000); } base = null; },
    };
  }
  const makeTransport = () => (LOCAL ? LocalTransport() : FirebaseTransport());

  /* ---------- clasa ---------- */
  const C = {
    t: null, role: null, room: null, name: '', id: ss.get('id') || 'e' + Math.random().toString(36).slice(2, 9),
    roster: new Map(), inbox: [], controller: null, controlling: false, own: null, guest: null, lastPush: null, unread: 0,
  };
  ss.set('id', C.id);
  let pingT = 0, liveT = 0, livePending = false;
  const send = (ch, m) => { if (C.t) C.t.send(ch, m); };

  function onMsg(ch, m) {
    if (!m) return;
    if (C.role === 'host') {
      if (ch === 'live') { if (m.from === C.controller && m.doc) APP.loadDoc(m.doc, true); return; }
      const r = C.roster.get(m.from); if (r) r.last = Date.now();
      if (m.type === 'hello') { C.roster.set(m.from, { name: m.name, last: Date.now() }); send('all', { type: 'welcome', to: m.from, push: C.lastPush }); }
      else if (m.type === 'ping') { if (!C.roster.has(m.from)) C.roster.set(m.from, { name: m.name, last: Date.now() }); }
      else if (m.type === 'bye') { C.roster.delete(m.from); if (C.controller === m.from) revoke(); }
      else if (m.type === 'send') { C.inbox.unshift({ id: 'i' + Date.now() + Math.random().toString(36).slice(2, 5), from: m.from, name: m.name, at: Date.now(), doc: m.doc, thumb: m.thumb, ev: m.ev }); if (C.inbox.length > 40) C.inbox.pop(); C.unread++; toast(lg(`${m.name} a trimis o setare pe tablă`, `${m.name} sent a setting to the whiteboard`)); }
      else if (m.type === 'release') { if (m.from === C.controller) revoke(); }
      refreshChrome(); return;
    }
    if (m.to && m.to !== C.id) return;
    if (m.type === 'welcome') { toast('Ai intrat în clasă'); if (m.push) receivePush(m.push, true); }
    else if (m.type === 'push') receivePush(m.push, false);
    else if (m.type === 'grant') { if (!C.own) C.own = APP.getDoc(); APP.loadDoc(m.doc); C.controlling = true; clearInterval(liveT); liveT = setInterval(flushLive, 120); toast('Controlezi tabla: ce faci se vede pe ecranul mare'); }
    else if (m.type === 'revoke') { if (!C.controlling) return; C.controlling = false; clearInterval(liveT); if (C.own) { APP.loadDoc(C.own); C.own = null; } toast('Controlul tablei s-a încheiat'); }
    else if (m.type === 'closed') { leaveClass(true); toast('Profesorul a închis clasa'); }
    refreshChrome();
  }
  function receivePush(push, quiet) {
    if (C.controlling || !push || !push.doc) return;
    // lucrul elevului nu se pierde: îl păstrăm ca schemă salvată
    try {
      const list = ls.get('ex-schemes', []) || [];
      list.unshift({ name: lg('Lucrul meu (înainte de ', 'My work (before ') + new Date().toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }) + ')', t: Date.now(), doc: APP.getDoc() });
      ls.set('ex-schemes', list.slice(0, 40));
    } catch (e) { /* */ }
    APP.loadDoc(push.doc);
    if (!quiet) toast(lg('Profesorul a trimis o setare nouă', 'The teacher sent a new setting') + (push.title ? ': ' + push.title : ''));
  }
  function flushLive() { if (!C.controlling || !livePending) return; livePending = false; send('live', { from: C.id, doc: APP.getDoc(), n: Date.now() }); }
  APP.onChange((o) => { if (C.controlling && !(o && o.remote)) livePending = true; });

  async function hostClass() {
    await leaveClass(true);
    C.role = 'host'; C.room = rnd(4);
    C.t = makeTransport();
    await C.t.connect(C.room, 'host', onMsg);
    pingT = setInterval(() => {
      const now = Date.now(); let ch = false;
      C.roster.forEach((r, id) => { if (now - r.last > 30000) { C.roster.delete(id); ch = true; if (C.controller === id) revoke(); } });
      if (ch) refreshChrome();
    }, 5000);
    refreshChrome();
  }
  function pushToAll() {
    if (C.role !== 'host') return;
    const doc = C.guest && C.own ? C.own : APP.getDoc();
    const ev = APP.evaluate();
    C.lastPush = { doc, title: ev.title };
    send('all', { type: 'push', push: C.lastPush });
    toast('Setarea a fost trimisă pe toate tabletele');
  }
  function grant(id) {
    if (C.role !== 'host' || !C.roster.has(id)) return;
    if (C.controller) send('all', { type: 'revoke', to: C.controller });
    if (C.guest) backToOwn();
    C.controller = id;
    send('all', { type: 'grant', to: id, doc: APP.getDoc() });
    refreshChrome();
  }
  function revoke() { if (!C.controller) return; send('all', { type: 'revoke', to: C.controller }); C.controller = null; refreshChrome(); }
  function showInbox(itemId) {
    const it = C.inbox.find((x) => x.id === itemId); if (!it) return;
    if (C.controller) revoke();
    if (!C.own) C.own = APP.getDoc();
    APP.loadDoc(it.doc); C.guest = it.name; it.seen = true;
    refreshChrome();
  }
  function backToOwn() { if (C.own) { APP.loadDoc(C.own); C.own = null; } C.guest = null; refreshChrome(); }

  async function joinClass(code, name) {
    await leaveClass(true);
    C.role = 'student'; C.room = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); C.name = String(name || '').trim() || 'Elev';
    if (C.room.length !== 4) { C.role = null; throw new Error('Codul clasei are 4 caractere.'); }
    ss.set('clasa', C.room); ss.set('nume', C.name);
    C.t = makeTransport();
    await C.t.connect(C.room, 'student', onMsg);
    send('host', { type: 'hello', from: C.id, name: C.name });
    pingT = setInterval(() => send('host', { type: 'ping', from: C.id, name: C.name }), 8000);
    refreshChrome();
  }
  function sendToBoard() {
    if (C.role !== 'student') return;
    const ev = APP.evaluate();
    send('host', { type: 'send', from: C.id, name: C.name, doc: APP.getDoc(), thumb: APP.thumb(320, 180), ev });
    toast('Setarea ta a ajuns pe tablă');
  }
  async function leaveClass(quiet) {
    if (C.role === 'student') send('host', { type: 'bye', from: C.id });
    if (C.role === 'host') { if (C.controller) revoke(); send('all', { type: 'closed' }); }
    if (C.controlling) { C.controlling = false; if (C.own) APP.loadDoc(C.own); C.own = null; }
    if (C.guest) backToOwn();
    clearInterval(pingT); clearInterval(liveT);
    if (C.t) C.t.close();
    C.t = null; C.role = null; C.room = null; C.controller = null; C.roster.clear(); C.inbox.length = 0; C.unread = 0; C.lastPush = null;
    if (!quiet) ss.set('clasa', null);
    refreshChrome();
  }
  window.addEventListener('pagehide', () => { if (C.role === 'student') send('host', { type: 'bye', from: C.id }); });

  /* ---------- interfața clasei ---------- */
  const joinUrl = () => location.href.split(/[?#]/)[0] + '?clasa=' + C.room + (LOCAL ? '&local=1' : '') + (EN ? '&lang=en' : '');
  function qrImg(text) {
    try { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return H('img', { class: 'qr', src: q.createDataURL(7, 2), alt: 'Cod QR pentru intrarea în clasă' }); } catch (e) { return null; }
  }
  let sheetOpen = false;
  function classSheet() {
    sheetOpen = true; C.unread = 0;
    const body = H('div');
    if (!C.role) {
      const codeIn = H('input', { type: 'text', maxlength: 4, placeholder: 'K7MP', autocapitalize: 'characters' });
      const nameIn = H('input', { type: 'text', maxlength: 40, placeholder: 'Prenumele tău', value: ss.get('nume') || '' });
      const err = H('p', { class: 'start-err' });
      body.appendChild(H('div', { class: 'start-grid' },
        H('section', null, H('h3', { class: 'sec' }, 'Pe tablă'), H('p', { class: 'hint' }, 'Pornești clasa: pe ecran apar un cod și un cod QR. Elevii îl scanează cu tableta.'),
          H('button', { class: 'btn primary', onclick: async (e) => { e.target.disabled = true; try { await hostClass(); classSheet(); } catch (x) { err.textContent = lg('Clasa nu a putut porni: ', 'The class could not start: ') + T(x.message); e.target.disabled = false; } } }, 'Pornește clasa')),
        H('section', null, H('h3', { class: 'sec' }, 'Pe tabletă'), H('label', { class: 'field' }, 'Codul clasei', codeIn), H('label', { class: 'field' }, 'Numele tău', nameIn),
          H('button', { class: 'btn', onclick: async (e) => { e.target.disabled = true; try { await joinClass(codeIn.value, nameIn.value); APP.closeSheet(); } catch (x) { err.textContent = x.message; e.target.disabled = false; } } }, 'Intră în clasă'))), err);
    } else if (C.role === 'host') {
      body.appendChild(H('div', { class: 'class-host' },
        H('div', { class: 'class-code' }, H('div', null, H('div', { class: 'muted small' }, 'Codul clasei'), H('div', { class: 'big-code' }, C.room), H('div', { class: 'muted small', style: 'word-break:break-all' }, joinUrl())), qrImg(joinUrl())),
        H('div', null,
          H('h3', { class: 'sec' }, lg(`Elevi conectați (${C.roster.size})`, `Students connected (${C.roster.size})`)),
          C.roster.size ? H('ul', { class: 'roster' }, Array.from(C.roster, ([id, r]) => H('li', null, H('span', null, r.name),
            C.controller === id ? H('button', { class: 'btn', onclick: () => { revoke(); classSheet(); } }, 'Ia înapoi controlul') : H('button', { class: 'btn', onclick: () => { grant(id); classSheet(); } }, 'Dă controlul tablei')))) : H('p', { class: 'hint' }, 'Încă nu a intrat nimeni.'),
          H('div', { class: 'row', style: 'margin-top:10px' }, H('button', { class: 'btn primary', onclick: pushToAll }, 'Trimite setarea mea tuturor'), C.guest ? H('button', { class: 'btn', onclick: () => { backToOwn(); classSheet(); } }, 'Înapoi la setarea mea') : null))));
      body.appendChild(H('h3', { class: 'sec', style: 'margin-top:16px' }, lg(`Trimise pe tablă (${C.inbox.length})`, `Sent to the whiteboard (${C.inbox.length})`)));
      if (!C.inbox.length) body.appendChild(H('p', { class: 'hint' }, 'Elevii apasă „Trimite pe tablă” pe tabletă; setările lor apar aici, cu scorul.'));
      const grid = H('div', { class: 'inbox' });
      C.inbox.forEach((it) => grid.appendChild(H('button', { class: 'inbox-item' + (it.seen ? ' seen' : ''), onclick: () => { showInbox(it.id); APP.closeSheet(); sheetOpen = false; } },
        it.thumb ? H('img', { src: it.thumb, alt: '' }) : null,
        H('b', null, it.name), H('span', { class: 'small muted' }, `${it.ev ? it.ev.title : ''}${it.ev && it.ev.mode === 'challenge' ? ' · ' + it.ev.score + '/100' : ''} · ${new Date(it.at).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' })}`))));
      body.appendChild(grid);
      body.appendChild(H('div', { class: 'row', style: 'margin-top:14px' }, H('button', { class: 'btn danger', onclick: () => { leaveClass(); APP.closeSheet(); sheetOpen = false; } }, 'Închide clasa')));
    } else {
      body.appendChild(H('p', null, lg('Ești în clasa ', 'You are in class '), H('b', null, C.room), lg(' ca ', ' as '), H('b', { 'data-notr': true }, C.name), '.'));
      body.appendChild(H('p', { class: 'hint' }, 'Lucrează pe tabletă, apoi apasă „Trimite pe tablă”. Profesorul îți poate trimite o setare sau îți poate da controlul tablei.'));
      body.appendChild(H('div', { class: 'row', style: 'margin-top:12px' }, H('button', { class: 'btn primary', onclick: () => { sendToBoard(); APP.closeSheet(); } }, 'Trimite pe tablă'),
        C.controlling ? H('button', { class: 'btn', onclick: () => send('host', { type: 'release', from: C.id }) }, 'Eliberează tabla') : null,
        H('button', { class: 'btn danger', onclick: () => { leaveClass(); APP.closeSheet(); } }, 'Ieși din clasă')));
    }
    APP.sheet('Clasă', body);
    refreshChrome();
  }
  document.addEventListener('click', (e) => { if (e.target.id === 'sheetClose' || e.target.id === 'sheet') sheetOpen = false; });

  /* ---------- bara de sus și bannerul ---------- */
  const chip = H('button', { class: 'sess-chip', title: 'Sesiunea și codul ei', onclick: sessionSheet });
  const btnClass = H('button', { class: 'tbtn', onclick: classSheet }, 'Clasă');
  const btnBoard = H('button', { class: 'tbtn board-send', onclick: sendToBoard, hidden: true }, 'Trimite pe tablă');
  const btnLang = H('button', { class: 'tbtn hide-s', 'data-notr': true, title: 'Limba / Language', onclick: () => switchLang(window.LC.lang === 'en' ? 'ro' : 'en') }, window.LC.lang === 'en' ? 'Română' : 'English');
  const banner = H('div', { class: 'class-banner empty', 'data-notr': true });
  $('.brand > div').appendChild(chip);
  $('.top-actions').insertBefore(btnClass, $('#btnSend'));
  $('.top-actions').insertBefore(btnBoard, $('#btnSend'));
  $('.top-actions').insertBefore(btnLang, $('#btnAbout'));
  $('#topbar').after(banner);
  function refreshChrome() {
    chip.textContent = cur ? lg('Sesiune ', 'Session ') + showCode(cur.code) + (LOCAL ? lg(' · doar pe acest dispozitiv', ' · this device only') : '') : (LOCAL ? lg('Fără sesiune · fără conexiune online', 'No session · no online connection') : lg('Fără sesiune', 'No session'));
    chip.classList.toggle('off', !cur);
    btnBoard.hidden = C.role !== 'student';
    btnClass.classList.toggle('on', !!C.role);
    let html = '';
    if (C.role === 'host') {
      const ctl = C.controller ? (C.roster.get(C.controller) || {}).name : null;
      html = EN
        ? `<b>Class ${C.room}</b> · ${C.roster.size} ${C.roster.size === 1 ? 'student' : 'students'}${C.inbox.length ? ` · ${C.inbox.length} sent` : ''}${C.unread ? ` <span class="dot-new">${C.unread} new</span>` : ''}${ctl ? ` · <span class="ctl">${esc(ctl)} is controlling the whiteboard</span>` : ''}${C.guest ? ` · showing ${esc(C.guest)}’s setting` : ''}`
        : `<b>Clasa ${C.room}</b> · ${C.roster.size} ${C.roster.size === 1 ? 'elev' : 'elevi'}${C.inbox.length ? ` · ${C.inbox.length} trimise` : ''}${C.unread ? ` <span class="dot-new">${C.unread} noi</span>` : ''}${ctl ? ` · <span class="ctl">${esc(ctl)} controlează tabla</span>` : ''}${C.guest ? ` · afișezi setarea lui ${esc(C.guest)}` : ''}`;
    } else if (C.role === 'student') {
      html = `<b>${lg('Clasa', 'Class')} ${C.room}</b> · ${esc(C.name)}${C.controlling ? ` · <span class="ctl">${lg('controlezi tabla', 'you control the whiteboard')}</span>` : ''}`;
    }
    banner.innerHTML = html; banner.classList.toggle('empty', !html);
    if (html) banner.onclick = classSheet;
    if (sheetOpen && !$('#sheet').hidden && $('#sheetTitle').textContent === 'Clasă' && C.role === 'host') { /* lista se actualizează la redeschidere */ }
  }

  /* ---------- pornire ---------- */
  const qs = new URLSearchParams(location.search);
  const qrRoom = qs.get('clasa');
  refreshChrome();
  if (qrRoom) {
    // elev venit din codul QR: doar numele, apoi intră
    const nameIn = H('input', { type: 'text', maxlength: 40, placeholder: 'Prenumele tău', value: ss.get('nume') || '' });
    const err = H('p', { class: 'start-err' });
    const ov = H('div', { class: 'start' }, H('div', { class: 'start-card' },
      H('div', { class: 'start-brand' }, H('span', { class: 'logo' }), H('div', null, H('h1', null, 'Intră în clasă'), H('p', null, lg('Codul clasei: ', 'Class code: ') + qrRoom.toUpperCase()))),
      H('label', { class: 'field' }, 'Numele tău', nameIn), err,
      H('button', { class: 'btn primary', style: 'margin-top:10px', onclick: async (e) => { e.target.disabled = true; try { await joinClass(qrRoom, nameIn.value); ov.remove(); history.replaceState(null, '', location.pathname + (LOCAL ? '?local=1' : '') + (EN ? (LOCAL ? '&' : '?') + 'lang=en' : '')); } catch (x) { err.textContent = x.message; e.target.disabled = false; } } }, 'Intră')));
    document.body.appendChild(ov);
  } else if (ss.get('faraStart')) {
    ss.set('faraStart', null);
  } else if (ss.get('sesiune')) {
    openSession(ss.get('sesiune'), '', false).catch(() => startScreen());
  } else startScreen();
})();
