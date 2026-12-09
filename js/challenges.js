/* Simulator de expunere — provocările și evaluarea lor.
   Fiecare provocare: scena și lumina ei, setările de pornire (start), verificările (checks).
   O verificare primește măsurătorile (m) și întoarce { s: 'ok' | 'part' | 'bad', label, msg }.
   Pragurile de neclaritate sunt în pixeli pe o imagine de 1000 px lățime. */
(function () {
  const LC = (window.LC = window.LC || {});
  const L = LC.L || ((ro) => ro);
  const EN = LC.lang === 'en';
  const dec = (x) => (EN ? x : String(x).replace('.', ','));
  const f1 = (v) => dec((Math.round(v * 10) / 10).toFixed(1));
  const ev = (v) => (v >= 0 ? '+' : '−') + f1(Math.abs(v)) + ' EV';
  const px = (v) => (v < 10 ? f1(v) : String(Math.round(v))) + ' px';

  /* ---------- verificări ---------- */
  const exposure = (tol) => (m) => {
    const e = m.expErr, a = Math.abs(e);
    const label = L('Expunerea', 'Exposure');
    if (a <= tol + 0.01) return { s: 'ok', w: 2, label, msg: L(`Corectă (${ev(e)} față de aspectul dorit).`, `Correct (${ev(e)} from the intended look).`) };
    const dir = e > 0 ? L('prea luminoasă', 'too bright') : L('prea întunecată', 'too dark');
    const fix = e > 0 ? L('Scurtează timpul, închide diafragma sau coboară ISO.', 'Use a shorter shutter, close the aperture or lower the ISO.') : L('Lungește timpul, deschide diafragma sau urcă ISO.', 'Use a longer shutter, open the aperture or raise the ISO.');
    return { s: a <= tol + 0.35 ? 'part' : 'bad', w: 2, label, msg: L(`Imaginea e ${dir} cu ${f1(a)} EV. `, `The image is ${dir} by ${f1(a)} EV. `) + fix };
  };
  const isoMax = (ok, part) => (m) => {
    const label = L('Zgomotul (ISO)', 'Noise (ISO)');
    if (m.iso <= ok * 1.01) return { s: 'ok', label, msg: L(`ISO ${m.isoName}: zgomot sub control.`, `ISO ${m.isoName}: noise under control.`) };
    return { s: m.iso <= part * 1.01 ? 'part' : 'bad', label, msg: L(`ISO ${m.isoName} e prea mare pentru ce cere provocarea (până la ${ok}). Câștigă lumină din timp sau din diafragmă.`, `ISO ${m.isoName} is too high for this challenge (up to ${ok}). Get the light from the shutter or the aperture instead.`) };
  };
  const sharp = (id, name) => (m) => {
    const p = m.per[id]; const label = L(`${name.ro} în zona de claritate`, `${name.en} in the sharp zone`);
    if (p.inDof) return { s: 'ok', label, msg: L(`Clar (pata de neclaritate ${px(p.coc)}).`, `Sharp (blur spot ${px(p.coc)}).`) };
    return { s: p.coc < m.cocLimit * 2.2 ? 'part' : 'bad', label, msg: L(`Neclar: pata are ${px(p.coc)}. Focalizează la ${f1(p.dist)} m sau închide diafragma.`, `Out of focus: the blur spot is ${px(p.coc)}. Focus at ${f1(p.dist)} m or close the aperture.`) };
  };
  const motionMax = (ids, ok, part, name) => (m) => {
    const v = Math.max(...ids.map((i) => m.per[i].motion)); const label = L(`${name.ro}: mișcarea înghețată`, `${name.en}: motion frozen`);
    if (v <= ok) return { s: 'ok', label, msg: L(`Mișcare în timpul expunerii: ${px(v)}.`, `Movement during the exposure: ${px(v)}.`) };
    return { s: v <= part ? 'part' : 'bad', label, msg: L(`Se mișcă ${px(v)} cât e deschis obturatorul. Scurtează timpul de expunere.`, `It moves ${px(v)} while the shutter is open. Use a shorter shutter speed.`) };
  };
  const motionMin = (ids, ok, part, name) => (m) => {
    const v = Math.min(...ids.map((i) => m.per[i].motion)); const label = L(`${name.ro}: mișcare vizibilă`, `${name.en}: visible motion`);
    if (v >= ok) return { s: 'ok', label, msg: L(`Dâra are ${px(v)}.`, `The streak is ${px(v)} long.`) };
    return { s: v >= part ? 'part' : 'bad', label, msg: L(`Dâra are doar ${px(v)} (trebuie cel puțin ${px(ok)}). Lungește timpul de expunere.`, `The streak is only ${px(v)} (it needs at least ${px(ok)}). Use a longer shutter speed.`) };
  };
  const noShake = (ok) => (m) => {
    const label = L('Fără tremurul aparatului', 'No camera shake');
    if (m.shake <= ok) return { s: 'ok', label, msg: m.support === 'trepied' ? L('Aparatul e pe trepied.', 'The camera is on a tripod.') : L(`Tremur ${px(m.shake)}: imaginea rămâne clară.`, `Shake ${px(m.shake)}: the image stays sharp.`) };
    return { s: m.shake <= ok * 2 ? 'part' : 'bad', label, msg: L(`Tremur de ${px(m.shake)}. Din mână, timpul trebuie să fie cel mult 1/${Math.round(m.feq)} s (regula 1/focală) – sau folosește trepiedul sau stabilizarea.`, `${px(m.shake)} of shake. Handheld, the shutter must be 1/${Math.round(m.feq)} s or shorter (the 1/focal-length rule) – or use a tripod or stabilisation.`) };
  };
  const handheld = () => (m) => {
    const label = L('Din mână', 'Handheld');
    return m.support === 'mana' ? { s: 'ok', label, msg: L('Ai lucrat din mână, cum cere provocarea.', 'You shot handheld, as the challenge asks.') } : { s: 'bad', label, msg: L('Provocarea cere fotografie din mână, fără trepied.', 'The challenge asks for a handheld shot, without a tripod.') };
  };
  const bgBlur = (id, ok, part, name) => (m) => {
    const v = m.per[id].coc; const label = L(`${name.ro} neclar(ă)`, `${name.en} blurred`);
    if (v >= ok) return { s: 'ok', label, msg: L(`Pata de neclaritate: ${px(v)}.`, `Blur spot: ${px(v)}.`) };
    return { s: v >= part ? 'part' : 'bad', label, msg: L(`Doar ${px(v)} (trebuie ${px(ok)}). Deschide diafragma, folosește o focală mai lungă sau apropie-te de subiect.`, `Only ${px(v)} (it needs ${px(ok)}). Open the aperture, use a longer focal length or get closer to the subject.`) };
  };
  const N = (ro, en) => ({ ro, en });

  const LIST = [
    { id: 'corect', scene: 'portret', cond: 'amiaza', level: 1,
      title: L('Expunerea corectă', 'The correct exposure'),
      brief: L('Portret în soare puternic, la amiază. Imaginea pornește mult prea luminoasă. Fă o expunere corectă, cu ISO cât mai mic, iar subiectul să rămână clar.', 'A portrait in strong midday sun. The image starts far too bright. Make a correct exposure with the lowest ISO you can, and keep the subject sharp.'),
      look: L('Ajutor: urmărește exponometrul din dreapta sus. Fiecare treaptă (o treime de stop) schimbă lumina.', 'Help: watch the light meter at the top right. Each click (a third of a stop) changes the light.'),
      start: { ti: 39, ai: 9, ii: 3 },
      checks: [exposure(1 / 3), isoMax(200, 400), sharp('subiect', N('Fața', 'The face')), noShake(1.5)] },
    { id: 'fundal', scene: 'portret', cond: 'aur', level: 2,
      title: L('Fundalul topit (bokeh)', 'The melted background (bokeh)'),
      brief: L('Ora de aur. Separă subiectul de fundal: fața clară, gardul viu și ghirlanda de becuri din spate cât mai neclare, cu becurile transformate în pete rotunde.', 'Golden hour. Separate the subject from the background: a sharp face, with the hedge and the string lights behind as blurred as possible, the bulbs turned into round spots.'),
      look: L('Diafragmă mare (f mic), focală lungă, focalizare pe ochi.', 'A wide aperture (small f-number), a long focal length, focus on the eyes.'),
      start: { ai: 15, ti: 42, ii: 0 },
      checks: [sharp('subiect', N('Fața', 'The face')), bgBlur('gard', 20, 10, N('Gardul viu', 'The hedge')), exposure(1 / 3), noShake(1.5)] },
    { id: 'tot-clar', scene: 'strada', cond: 'innorat', level: 2,
      title: L('Totul clar, de aproape până departe', 'Everything sharp, near to far'),
      brief: L('Stâlpul de lângă tine (3 m) și fațadele de vizavi (24 m) trebuie să fie amândouă clare. Pietonii nu au voie să apară mișcați.', 'The lamp post next to you (3 m) and the buildings across the street (24 m) must both be sharp. The pedestrians must not look blurred by motion.'),
      look: L('Diafragmă închisă, focalizare la distanța hiperfocală (o vezi în imaginea de sus), timp destul de scurt.', 'A closed aperture, focus at the hyperfocal distance (shown in the top-down view), a short enough shutter speed.'),
      start: { ai: 3, focus: 6.5 },
      checks: [sharp('stalp', N('Stâlpul (3 m)', 'The lamp post (3 m)')), sharp('cladiri', N('Fațadele (24 m)', 'The buildings (24 m)')), motionMax(['pieton1', 'pieton2'], 1.5, 3, N('Pietonii', 'The pedestrians')), exposure(1 / 3), noShake(1.5)] },
    { id: 'fantome', scene: 'strada', cond: 'ploaie', level: 2,
      title: L('Fantome pe stradă', 'Ghosts in the street'),
      brief: L('Pe ploaie, pietonii trebuie să devină dâre (mișcare vizibilă), dar clădirile să rămână perfect clare.', 'In the rain, the pedestrians should turn into streaks (visible motion), while the buildings stay perfectly sharp.'),
      look: L('Timp lung, aparatul pe trepied, diafragmă închisă, ISO mic.', 'A long shutter speed, the camera on a tripod, a closed aperture, low ISO.'),
      checks: [motionMin(['pieton1', 'pieton2'], 12, 6, N('Pietonii', 'The pedestrians')), noShake(1), sharp('cladiri', N('Fațadele', 'The buildings')), exposure(1 / 3), isoMax(400, 800)] },
    { id: 'interior', scene: 'interior', cond: 'seara', level: 2,
      title: L('Din mână, în casă', 'Handheld, indoors'),
      brief: L('Seara, în sufragerie. Fotografiezi cititorul din mână, fără trepied: fără tremur, fața clară, expunere corectă, zgomot cât mai puțin.', 'Evening, in the living room. You photograph the reader handheld, without a tripod: no shake, a sharp face, a correct exposure, as little noise as possible.'),
      look: L('Regula 1/focală pentru timp, diafragmă deschisă, ISO doar cât e nevoie.', 'The 1/focal-length rule for the shutter, an open aperture, only as much ISO as needed.'),
      start: { ti: 27, ai: 12, ii: 0 },
      checks: [handheld(), noShake(1), sharp('subiect', N('Cititorul', 'The reader')), exposure(1 / 3), isoMax(1600, 6400)] },
    { id: 'dare', scene: 'noapte', cond: 'noapte', level: 2,
      title: L('Dâre de lumină', 'Light trails'),
      brief: L('Noaptea, farurile mașinii trebuie să lase dâre lungi, de cel puțin o treime din lățimea cadrului. Clădirile clare, zgomot cât mai puțin.', 'At night, the car’s lights should leave long trails, at least a third of the frame wide. Sharp buildings, as little noise as possible.'),
      look: L('Trepied, timp de câteva secunde, diafragmă închisă, ISO mic.', 'A tripod, a shutter of a few seconds, a closed aperture, low ISO.'),
      checks: [motionMin(['subiect'], 333, 150, N('Mașina', 'The car')), noShake(1), sharp('cladiri', N('Clădirile', 'The buildings')), exposure(2 / 3), isoMax(400, 800)] },
    { id: 'concert', scene: 'concert', cond: 'atmosfera', level: 3,
      title: L('Solista, fără mișcare', 'The singer, frozen'),
      brief: L('Lumini slabe, colorate. Solista trebuie să fie clară: fără mișcare, fără tremur, în zona de claritate. Expunerea ca în sală – atenție, exponometrul te poate păcăli în scenele întunecate!', 'Dim, coloured light. The singer must be sharp: no motion, no shake, in the sharp zone. Expose for how the venue looks – careful, the light meter can fool you in dark scenes!'),
      look: L('Timp scurt, diafragmă mare, ISO mare; nu te lua orbește după exponometru.', 'A short shutter, a wide aperture, high ISO; don’t follow the meter blindly.'),
      checks: [motionMax(['subiect'], 1.5, 3, N('Solista', 'The singer')), noShake(1.2), sharp('subiect', N('Solista', 'The singer')), exposure(1 / 3), isoMax(12800, 25600)] },
    { id: 'gol', scene: 'fotbal', cond: 'nocturna', level: 3,
      title: L('Îngheață mingea', 'Freeze the ball'),
      brief: L('Meci în nocturnă. Mingea zboară cu 95 km/h. Trebuie înghețată, fotbalistul clar, expunerea corectă.', 'A night match. The ball flies at 95 km/h. Freeze it, keep the player sharp and get the exposure right.'),
      look: L('Timp foarte scurt, diafragmă deschisă, ISO mare; focalizare pe jucător.', 'A very short shutter, a wide-open aperture, high ISO; focus on the player.'),
      checks: [motionMax(['minge'], 2, 4, N('Mingea', 'The ball')), motionMax(['picior', 'subiect'], 1.2, 2.5, N('Piciorul și corpul', 'The leg and body')), sharp('subiect', N('Fotbalistul', 'The player')), exposure(1 / 3), isoMax(12800, 25600)] },
  ];

  // expunerea contează dublu; cu o verificare ratată complet, verdictul nu poate fi „Reușit”
  function grade(ch, m) {
    const items = ch.checks.map((fn) => fn(m));
    const wt = (x) => (x.w || 1);
    const pts = items.reduce((s, x) => s + wt(x) * (x.s === 'ok' ? 1 : x.s === 'part' ? 0.5 : 0), 0);
    let score = Math.round((100 * pts) / items.reduce((s, x) => s + wt(x), 0));
    if (items.some((x) => x.s === 'bad')) score = Math.min(score, 79);
    const verdict = score >= 85 ? 'corect' : score >= 55 ? 'aproape' : 'gresit';
    return { score, verdict, items };
  }
  LC.challenges = { LIST, grade };
})();
