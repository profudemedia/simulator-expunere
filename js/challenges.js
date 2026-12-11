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
  // siluetă: subiectul trebuie să rămână întunecat (media sub ~40 din 255)
  const silhouette = (ok, part) => (m) => {
    const v = m.subject ? m.subject.lum : 0; const label = L('Persoana e siluetă', 'The person is a silhouette');
    if (v <= ok) return { s: 'ok', label, msg: L(`Persoana e aproape neagră (luminozitate ${Math.round(v)} din 255).`, `The person is nearly black (brightness ${Math.round(v)} of 255).`) };
    return { s: v <= part ? 'part' : 'bad', label, msg: L(`Persoana se vede prea mult (luminozitate ${Math.round(v)} din 255). Expune pentru cer, nu pentru om.`, `The person shows too much (brightness ${Math.round(v)} of 255). Expose for the sky, not the person.`) };
  };
  // zone arse: în tot cadrul sau doar pe subiect
  const clipMax = (ok, part, onSubject, name) => (m) => {
    const v = 100 * (onSubject ? (m.subject ? m.subject.clip : 0) : m.clip); const label = L(`${name.ro} fără zone arse`, `${name.en} not clipped`);
    if (v <= ok) return { s: 'ok', label, msg: L(`Zone arse: ${f1(v)} %.`, `Clipped: ${f1(v)} %.`) };
    return { s: v <= part ? 'part' : 'bad', label, msg: L(`${f1(v)} % din ${onSubject ? 'subiect' : 'imagine'} e ars (alb fără detalii). Expune mai puțin.`, `${f1(v)} % of the ${onSubject ? 'subject' : 'image'} is clipped (white without detail). Expose less.`) };
  };
  // difracția: peste f/16 (pe full frame) imaginea se înmoaie, oricât de bine e focalizată
  const diffraction = (maxN) => (m) => {
    const N = m.cam.N, label = L('Fără difracție', 'No diffraction');
    if (N <= maxN * 1.03) return { s: 'ok', label, msg: L(`f/${dec(String(m.apName))}: imaginea rămâne fină.`, `f/${m.apName}: the image stays crisp.`) };
    return { s: N <= maxN * 1.45 ? 'part' : 'bad', label, msg: L(`La f/${dec(String(m.apName))}, difracția înmoaie toată imaginea. Nu închide mai mult de f/${maxN}: ia lumina din timp, din ISO sau dintr-un filtru ND.`, `At f/${m.apName}, diffraction softens the whole image. Don’t close down beyond f/${maxN}: take the light from the shutter, the ISO or an ND filter.`) };
  };
  const tripod = () => (m) => {
    const label = L('Pe trepied', 'On a tripod');
    return m.support === 'trepied' ? { s: 'ok', label, msg: L('Aparatul e pe trepied.', 'The camera is on a tripod.') } : { s: 'bad', label, msg: L('Pentru timpi de secunde, aparatul trebuie pus pe trepied.', 'For exposures of seconds, the camera must go on a tripod.') };
  };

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
    { id: 'zapada-alba', scene: 'zapada', cond: 'soare', level: 2,
      title: L('Zăpada albă, nu gri', 'White snow, not grey'),
      brief: L('Pârtie în soare. Imaginea pornește cum ar expune-o exponometrul: zăpada iese gri. Fă zăpada albă (dar nu arsă), iar schiorul să fie clar și înghețat.', 'A ski slope in the sun. The image starts the way the light meter would expose it: the snow comes out grey. Make the snow white (but not clipped), with the skier sharp and frozen.'),
      look: L('Exponometrul crede că totul e gri mediu. Pe zăpadă, expui cu aproximativ +1½ EV peste ce îți arată.', 'The light meter thinks everything is middle grey. On snow, expose about +1½ EV above what it shows.'),
      start: { ti: 51, ai: 12, ii: 0 },
      checks: [exposure(1 / 3), clipMax(1, 4, false, N('Zăpada', 'The snow')), motionMax(['subiect'], 2, 4, N('Schiorul', 'The skier')), sharp('subiect', N('Schiorul', 'The skier')), isoMax(400, 800)] },
    { id: 'silueta', scene: 'apus', cond: 'apus', level: 2,
      title: L('Silueta la apus', 'Sunset silhouette'),
      brief: L('Persoana stă cu spatele la soare. Nu poți păstra și cerul, și fața: alege cerul. Persoana trebuie să devină o siluetă neagră, iar cerul să-și păstreze culorile.', 'The person stands with the sun behind them. You can’t keep both the sky and the face: choose the sky. The person must become a black silhouette, while the sky keeps its colours.'),
      look: L('Expune pentru cer (exponometrul pe cer, nu pe om). Gama dinamică nu ajunge pentru amândouă.', 'Expose for the sky (the meter on the sky, not the person). The dynamic range isn’t enough for both.'),
      start: { ti: 30 },
      checks: [exposure(1 / 3), silhouette(40, 70), clipMax(3, 8, false, N('Cerul', 'The sky')), sharp('subiect', N('Persoana', 'The person')), noShake(1.5)] },
    { id: 'albina', scene: 'macro', cond: 'soare', level: 3,
      title: L('Albina, clară la milimetru', 'The bee, sharp to the millimetre'),
      brief: L('Macro de la 30 cm. Albina și centrul florii (cu câțiva milimetri în spatele ei) trebuie să fie amândouă în zona de claritate, iar pajiștea din spate complet topită. La distanța asta, profunzimea de câmp are câțiva milimetri.', 'Macro from 30 cm. The bee and the flower’s centre (a few millimetres behind it) must both be in the sharp zone, with the meadow behind completely melted. At this distance, the depth of field is a few millimetres.'),
      look: L('Focalizează între albină și floare, închide diafragma cât să le cuprinzi pe amândouă, apoi recuperează lumina din ISO ca să rămână timpul scurt.', 'Focus between the bee and the flower, close the aperture enough to cover both, then win back the light with ISO so the shutter stays short.'),
      start: { focus: 0.36, ai: 3 },
      checks: [sharp('subiect', N('Albina', 'The bee')), sharp('floare', N('Centrul florii', 'The flower’s centre')), bgBlur('pajiste', 40, 20, N('Pajiștea din spate', 'The meadow behind')), motionMax(['subiect'], 1.5, 3, N('Albina', 'The bee')), noShake(1.5), exposure(1 / 3)] },
    { id: 'salt', scene: 'sala', cond: 'neon', level: 2,
      title: L('Aruncarea din salt', 'The jump shot'),
      brief: L('Meci de baschet în sala școlii, la lumina neoanelor. Îngheață jucătorul în aer, cu mingea, fără zgomot de nefolosit.', 'A basketball game in the school gym, under fluorescent lights. Freeze the player in the air, with the ball, without unusable noise.'),
      look: L('Timp de cel mult 1/500 s, diafragmă deschisă, ISO cât trebuie.', 'A shutter of 1/500 s or shorter, a wide aperture, as much ISO as needed.'),
      start: { ti: 33, ii: 6 },
      checks: [motionMax(['subiect'], 1.5, 3, N('Jucătorul', 'The player')), motionMax(['minge'], 3, 6, N('Mingea', 'The ball')), sharp('subiect', N('Jucătorul', 'The player')), noShake(1.5), exposure(1 / 3), isoMax(6400, 12800)] },
    { id: 'reflector', scene: 'serbare', cond: 'spot', level: 2,
      title: L('Sub reflector', 'Under the spotlight'),
      brief: L('Serbarea școlii: un singur reflector pe dansatoare, restul sălii e întuneric. Exponometrul vede mult negru și vrea să lumineze: rochia albă se arde. Păstrează detaliile rochiei și ale feței.', 'The school show: a single spotlight on the dancer, the rest of the hall is dark. The light meter sees lots of black and wants to brighten: the white dress clips. Keep the detail in the dress and the face.'),
      look: L('Expune sub exponometru; urmărește zonele arse pe rochie.', 'Expose below the meter; watch for clipping on the dress.'),
      start: { ti: 30, ii: 3 },
      checks: [exposure(1 / 3), clipMax(2, 6, true, N('Dansatoarea', 'The dancer')), motionMax(['subiect'], 2, 4, N('Dansatoarea', 'The dancer')), sharp('subiect', N('Dansatoarea', 'The dancer')), noShake(1.5), isoMax(6400, 12800)] },
    { id: 'matase', scene: 'cascada', cond: 'soare', level: 3,
      title: L('Apă mătăsoasă', 'Silky water'),
      brief: L('Ziua, cu soare printre copaci. Cascada trebuie să devină mătase (mișcare lungă), iar stâncile și pietrele să rămână perfect clare. Ai nevoie de mai puțină lumină decât îți dă ziua.', 'Daytime, with sun through the trees. The waterfall must turn to silk (a long movement), while the cliff and the stones stay perfectly sharp. You need less light than the day gives you.'),
      look: L('Trepied, diafragmă închisă (dar nu peste f/16, altfel apare difracția), ISO mic – și un filtru ND, ca să poți ține obturatorul deschis o fracțiune de secundă sau mai mult.', 'A tripod, a closed aperture (but not beyond f/16, or diffraction appears), low ISO – and an ND filter, so you can keep the shutter open for a fraction of a second or more.'),
      checks: [motionMin(['cascada'], 60, 30, N('Cascada', 'The waterfall')), tripod(), sharp('pietre', N('Pietrele (5 m)', 'The stones (5 m)')), sharp('stanca', N('Stânca (16 m)', 'The cliff (16 m)')), diffraction(16), exposure(1 / 3), isoMax(200, 400)] },
    { id: 'calea-lactee', scene: 'stele', cond: 'fara-luna', level: 3,
      title: L('Calea Lactee', 'The Milky Way'),
      brief: L('Noapte fără lună, departe de oraș. Stelele trebuie să fie puncte (nu dâre), clare la infinit, iar bradul din apropiere tot clar. Expunere corectă, zgomot acceptabil.', 'A moonless night, far from the city. The stars must be points (not trails), sharp at infinity, and the nearby fir tree sharp too. A correct exposure, acceptable noise.'),
      look: L('Trepied, focală scurtă, diafragmă deschisă, ISO mare. Regula 500: timpul maxim ≈ 500 ÷ focala. Focalizează la hiperfocală.', 'A tripod, a short focal length, a wide aperture, high ISO. The 500 rule: longest shutter ≈ 500 ÷ focal length. Focus at the hyperfocal distance.'),
      start: { ti: 0, focus: 3, ii: 9, focal: 35 },
      checks: [motionMax(['cer'], 1.0, 2, N('Stelele', 'The stars')), tripod(), sharp('cer', N('Stelele (infinit)', 'The stars (infinity)')), sharp('copac', N('Bradul (6 m)', 'The fir tree (6 m)')), exposure(1 / 3), isoMax(6400, 12800)] },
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
