/* Limba interfeței: Română (implicit) sau English. La fel ca la celelalte simulatoare:
   codul și datele rămân în română; în modul English, textele fixe se traduc la afișare (dicționarul EN),
   iar textele cu numere sau nume sunt scrise direct în ambele limbi în cod, cu LC.L('română', 'English').
   Pentru a corecta o traducere în engleză: textele fixe sunt aici, cele cu numere în fișierul care le afișează. */
(function () {
  const LC = (window.LC = window.LC || {});
  const KEY = 'sim-expunere:limba';

  // ?lang=en / ?lang=ro în adresă (de ex. din codul QR al clasei) > alegerea salvată pe dispozitiv > română
  let lang = 'ro';
  try { lang = localStorage.getItem(KEY) || 'ro'; } catch (e) { /* */ }
  const q = location.search.match(/[?&]lang=(ro|en)\b/);
  if (q) { lang = q[1]; try { localStorage.setItem(KEY, lang); } catch (e) { /* */ } }
  if (window.LC_FORCE_LANG) lang = window.LC_FORCE_LANG; // versiunea din Claude: limba e fixă
  if (lang !== 'en') lang = 'ro';
  LC.lang = lang;
  LC.L = (ro, en) => (lang === 'en' ? en : ro);
  LC.locale = lang === 'en' ? 'en-GB' : 'ro-RO';
  document.documentElement.lang = lang;
  if (window.LC_FORCE_LANG) document.documentElement.classList.add('lang-fixed');

  LC.setLang = function (l) {
    if (l === LC.lang) return;
    try { localStorage.setItem(KEY, l); } catch (e) { /* */ }
    const url = location.href.split('#')[0].replace(/([?&])lang=(ro|en)&?/, '$1').replace(/[?&]$/, '');
    location.href = url + (url.includes('?') ? '&' : '?') + 'lang=' + l;
  };

  /* ---------- dicționarul RO → EN (texte fixe) ---------- */
  const EN = {
    // titlu, bara de sus, panouri
    'Simulator de expunere': 'Exposure simulator',
    'Expunere, profunzime de câmp, câmp de vizualizare': 'Exposure, depth of field, field of view',
    'Măsurători': 'Measurements',
    'Arată măsurătorile în imagine': 'Show the measurements on the image',
    'Setări': 'Settings',
    'Glosar': 'Glossary',
    'Despre': 'About',
    'Trimite': 'Send',
    'Imaginea camerei': 'Camera view',
    'Imagine de sus': 'Top-down view',
    'Zone arse': 'Clipping',
    'Marchează zonele arse (roșu) și înecate (albastru)': 'Mark clipped highlights (red) and crushed shadows (blue)',
    'Grilă': 'Grid',
    'Captură': 'Capture',
    'Mărește': 'Enlarge',
    'Ascunde panoul': 'Hide panel',
    'Închide': 'Close',
    'Continuă': 'Continue',
    'De sus ↗': 'Top-down ↗',
    'Cameră ↗': 'Camera ↗',
    'Mai mult': 'More',
    'Mai puțin': 'Less',
    'Meniu': 'Menu',
    'Ascunde măsurătorile din imagine': 'Hide the measurements on the image',
    // tab-uri
    'Provocare': 'Challenge',
    'Scenă': 'Scene',
    'Obiectiv': 'Lens',
    'Expunere': 'Exposure',

    // provocare
    'Provocări': 'Challenges',
    'Liber': 'Free',
    'Alege scena și lumina, reglează aparatul, apoi apasă Trimite pentru analiza tehnică.': 'Pick the scene and the light, set the camera, then press Send for the technical analysis.',
    'Alege o provocare, reglează aparatul, apoi apasă Trimite.': 'Pick a challenge, set the camera, then press Send.',
    'În modul liber, scena, lumina și aparatul sunt ale tale. Evaluarea arată expunerea, mișcarea, tremurul, profunzimea de câmp și zgomotul, fără scor.': 'In free mode, the scene, the light and the camera are up to you. The analysis shows exposure, motion, shake, depth of field and noise, without a score.',
    'Alege scena →': 'Pick the scene →',
    'Setări salvate': 'Saved settings',
    'neîncercată': 'not tried yet',
    '↺ Reia de la început': '↺ Start over',

    // scenă
    'În provocare, scena și lumina sunt fixe. Dacă alegi altă scenă, treci în modul liber.': 'In a challenge, the scene and the light are fixed. Picking another scene switches to free mode.',
    'Lumina': 'Light',
    'Aparatul': 'Camera',
    'Din mână': 'Handheld',
    'Pe trepied': 'On a tripod',
    'Stabilizare': 'Stabilisation',
    'Fără': 'None',
    'Cu stabilizare': 'Stabilised',
    'Mai multă / mai puțină lumină în scenă': 'More / less light in the scene',
    'Schimbă lumina scenei (de ex. un nor, un bec în plus). Exponometrul se schimbă, setările tale nu.': 'Changes the scene’s light (e.g. a cloud, one more lamp). The light meter changes, your settings don’t.',

    // obiectiv
    'Senzorul': 'Sensor',
    'Focale uzuale': 'Common focal lengths',
    'Distanța focală': 'Focal length',
    'Focala mică = unghi larg; focala mare = unghi îngust (teleobiectiv). Schimbă câmpul de vizualizare.': 'Short focal length = wide angle; long focal length = narrow angle (telephoto). It changes the field of view.',
    'Distanța de focalizare': 'Focus distance',
    'Sau atinge un obiect în imaginea camerei, sau trage linia portocalie în imaginea de sus.': 'Or tap an object in the camera view, or drag the orange line in the top-down view.',
    'La hiperfocală': 'At hyperfocal',
    'La infinit': 'At infinity',

    // expunere
    'Timp de expunere': 'Shutter speed',
    'Mai scurt = îngheață mișcarea, imagine mai întunecată. Mai lung = mișcarea lasă dâre.': 'Shorter = freezes motion, darker image. Longer = motion leaves streaks.',
    'Diafragma': 'Aperture',
    'f mic = deschisă: mai multă lumină, profunzime de câmp mică. f mare = închisă: totul clar, mai puțină lumină.': 'Small f-number = wide open: more light, shallow depth of field. Large f-number = closed down: everything sharp, less light.',
    'Sensibilitatea ISO': 'ISO sensitivity',
    'ISO mare = imagine mai luminoasă, dar cu mai mult zgomot (mai ales pe senzorii mici).': 'High ISO = a brighter image, but more noise (especially on small sensors).',
    '+1 stop (timp)': '+1 stop (shutter)',
    '−1 stop (timp)': '−1 stop (shutter)',
    'Echivalențe (aceeași lumină)': 'Equivalents (same light)',

    // setări salvate, captură
    'Salvează setarea curentă': 'Save the current setting',
    'Setare salvată': 'Setting saved',
    'Nicio setare salvată încă.': 'No saved settings yet.',
    'Deschide': 'Open',
    'Șterge': 'Delete',
    'Apasă lung (sau clic dreapta) pe imagine ca s-o salvezi.': 'Long-press (or right-click) the image to save it.',

    // scenele, luminile, straturile
    'Portret în parc': 'Portrait in the park',
    'Stradă în oraș': 'City street',
    'Interior, lumină caldă': 'Interior, warm light',
    'Concert': 'Concert',
    'Noapte, mașini în mișcare': 'Night, moving cars',
    'Fotbalistul care șutează': 'Footballer taking a shot',
    'Soare la amiază': 'Midday sun',
    'Ora de aur (soarele în spate)': 'Golden hour (sun behind)',
    'Umbră deschisă': 'Open shade',
    'Cer înnorat': 'Overcast sky',
    'Zi înnorată': 'Overcast day',
    'Ploaie, cer greu': 'Rain, heavy sky',
    'Amurg, felinarele aprinse': 'Dusk, street lamps on',
    'Seara: veioză + plafonieră': 'Evening: floor lamp + ceiling light',
    'Doar veioza': 'Floor lamp only',
    'Ziua, lumină de la fereastră': 'Daytime, window light',
    'Lumini de scenă puternice': 'Strong stage lights',
    'Lumini de atmosferă (albastru, mov)': 'Mood lighting (blue, purple)',
    'Noapte': 'Night',
    'Ora albastră': 'Blue hour',
    'Zi însorită': 'Sunny day',
    'Înnorat': 'Overcast',
    'Meci în nocturnă': 'Night match under floodlights',
    'Cer': 'Sky',
    'Sol': 'Ground',
    'Clădiri în depărtare': 'Distant buildings',
    'Copacii din parc': 'Park trees',
    'Ghirlanda de becuri': 'String lights',
    'Gardul viu': 'Hedge',
    'Subiectul (portret)': 'Subject (portrait)',
    'Fațadele de vizavi': 'Buildings across the street',
    'Copaci pe trotuarul de vizavi': 'Trees across the street',
    'Felinarele de vizavi': 'Street lamps across the street',
    'Mașina (40 km/h)': 'Car (40 km/h)',
    'Biciclistul (18 km/h)': 'Cyclist (18 km/h)',
    'Pieton (mers)': 'Pedestrian (walking)',
    'Pieton cu umbrelă (mers)': 'Pedestrian with umbrella (walking)',
    'Stâlpul de iluminat (aproape)': 'Lamp post (close)',
    'Peretele cu biblioteca': 'Wall with bookcase',
    'Lampa de podea': 'Floor lamp',
    'Cititorul din fotoliu': 'Reader in the armchair',
    'Măsuța cu lumânarea': 'Coffee table with candle',
    'Ecranul LED din fundal': 'LED screen at the back',
    'Proiectoarele de pe truss': 'Lights on the truss',
    'Bateristul': 'Drummer',
    'Chitaristul': 'Guitarist',
    'Solista': 'Singer',
    'Marginea scenei': 'Stage edge',
    'Publicul': 'Audience',
    'Orașul în depărtare': 'Distant city',
    'Clădirile cu vitrine': 'Buildings with shop windows',
    'Mașina de pe banda opusă (32 km/h)': 'Car in the opposite lane (32 km/h)',
    'Mașina (50 km/h)': 'Car (50 km/h)',
    'Felinarul de pe trotuar': 'Street lamp on the pavement',
    'Tribuna cu spectatori': 'Stand with spectators',
    'Panourile publicitare': 'Advertising boards',
    'Poarta și portarul': 'Goal and goalkeeper',
    'Fundașul (aleargă)': 'Defender (running)',
    'Fotbalistul': 'Player',
    'Piciorul care șutează': 'Kicking leg',
    'Mingea (95 km/h)': 'Ball (95 km/h)',
    'Subiectul': 'Subject',
    'Pietonii': 'Pedestrians',
    'Cititorul': 'Reader',
    'Mașina': 'Car',
    'Telefon': 'Phone',
    "Filtru ND (densitate neutră)": "ND filter (neutral density)",
    "ND 3 stopuri (8×)": "ND 3 stops (8×)",
    "ND 6 stopuri (64×)": "ND 6 stops (64×)",
    "ND 10 stopuri (1000×)": "ND 10 stops (1000×)",
    "Un „ochelar de soare” pentru obiectiv: taie lumina, ca să poți folosi timpi lungi sau diafragme mari în lumină puternică.": "“Sunglasses” for the lens: it cuts the light, so you can use long shutter speeds or wide apertures in bright light.",
    "Pârtie cu zăpadă": "Ski slope in the snow",
    "Siluetă la apus": "Sunset silhouette",
    "Macro: albina pe floare": "Macro: a bee on a flower",
    "Sala de sport (baschet)": "School gym (basketball)",
    "Serbarea școlii": "The school show",
    "Cascadă în pădure": "Forest waterfall",
    "Cerul înstelat": "Starry sky",
    "Soare pe zăpadă": "Sun on snow",
    "Zi înnorată, zăpadă": "Overcast day, snow",
    "Apus de soare (soarele în cadru)": "Sunset (sun in the frame)",
    "Imediat după apus": "Just after sunset",
    "Soare de dimineață": "Morning sun",
    "La umbră": "In the shade",
    "Lumini fluorescente": "Fluorescent lights",
    "Ziua: ferestre + neon": "Daytime: windows + fluorescents",
    "Un singur reflector pe dansatoare": "A single spotlight on the dancer",
    "Toată scena luminată": "The whole stage lit",
    "Soare printre copaci": "Sun through the trees",
    "Cer fără lună": "Moonless sky",
    "Cu lună (peisaj luminat)": "With the moon (landscape lit)",
    "Munții": "Mountains",
    "Pădurea de brazi": "Fir forest",
    "Porțile de slalom": "Slalom gates",
    "Schiorul (43 km/h)": "Skier (43 km/h)",
    "Schiorul": "Skier",
    "Marea": "Sea",
    "Turnul salvamarilor": "Lifeguard tower",
    "Persoana (în contre-jour)": "Person (backlit)",
    "Persoana": "Person",
    "Copacii din fund": "Trees at the back",
    "Pajiștea cu flori": "Flower meadow",
    "Alte flori (în spate)": "Other flowers (behind)",
    "Floarea": "Flower",
    "Albina": "Bee",
    "Aripile albinei": "Bee’s wings",
    "Fir de iarbă (prim-plan)": "Blade of grass (foreground)",
    "Peretele sălii": "Gym wall",
    "Jucătorii din spate (aleargă)": "Players at the back (running)",
    "Coșul de baschet": "Basketball hoop",
    "Apărătorul (sare)": "Defender (jumping)",
    "Jucătorul (aruncare din salt)": "Player (jump shot)",
    "Jucătorul": "Player",
    "Mingea": "Ball",
    "Cortina din fundal": "Back curtain",
    "Colegii de pe scenă": "Classmates on stage",
    "Pata reflectorului": "Spotlight pool",
    "Dansatoarea": "Dancer",
    "Pădurea": "Forest",
    "Stânca": "Cliff",
    "Cascada (apa cade cu 4 m/s)": "Waterfall (water falls at 4 m/s)",
    "Cascada": "Waterfall",
    "Pietrele din pârâu": "Stones in the stream",
    "Feriga (prim-plan)": "Fern (foreground)",
    "Stelele (la infinit)": "Stars (at infinity)",
    "Brazii de la marginea pădurii": "Firs at the forest edge",
    "Cortul luminat": "Lit tent",
    "Cortul": "Tent",
    "Bradul din apropiere": "Nearby fir tree",
    'Telefon (1/1,3")': 'Phone (1/1.3")',

    // web: start, sesiuni
    'Sesiune nouă': 'New session',
    'Numele sesiunii (opțional)': 'Session name (optional)',
    'ex.: XII D – Expunere': 'e.g. 12D – Exposure',
    'Începe o sesiune nouă': 'Start a new session',
    'Continuă o sesiune': 'Continue a session',
    'Codul sesiunii': 'Session code',
    'Deschise pe acest dispozitiv': 'Opened on this device',
    'Lucrează fără sesiune (doar pe acest dispozitiv)': 'Work without a session (this device only)',
    'Elevii care intră în clasă scanează codul QR de pe tablă; nu au nevoie de sesiune.': 'Students joining a class scan the QR code on the whiteboard; they don’t need a session.',
    'Sesiunea ta': 'Your session',
    'Notează codul: cu el redeschizi sesiunea de pe orice dispozitiv. Îl găsești oricând sus, sub titlu. O sesiune nefolosită 15 zile se șterge.': 'Write the code down: it reopens the session from any device. You can always find it at the top, under the title. A session unused for 15 days is deleted.',
    'Copiază codul': 'Copy the code',
    'Cod copiat': 'Code copied',
    'Intră în sesiune': 'Enter the session',
    'Sesiunea': 'Session',
    'Sesiunea și codul ei': 'The session and its code',
    'Lucrul curent, setările salvate și istoricul încercărilor se salvează automat în sesiune. Cu codul o redeschizi de pe orice dispozitiv.': 'Your current work, saved settings and attempt history save automatically in the session. The code reopens it from any device.',
    'Schimbă sesiunea': 'Change session',
    'Fără sesiune': 'No session',
    'Nu s-a putut salva online. Verifică internetul.': 'Could not save online. Check the internet connection.',
    'Sesiunea se salvează din nou online': 'The session is saving online again',
    'Conexiunea durează prea mult.': 'The connection is taking too long.',
    'Mod local': 'Local mode',
    'Codul există deja. Încearcă din nou.': 'That code already exists. Try again.',
    'Codul are 6 caractere (ex.: K7M-P2Q).': 'The code has 6 characters (e.g. K7M-P2Q).',
    'Nu există o sesiune cu acest cod (sau a fost ștearsă după 15 zile fără folosire).': 'There is no session with this code (or it was deleted after 15 days unused).',
    'Limba': 'Language',

    // web: clasă
    'Clasă': 'Class',
    'Trimite pe tablă': 'Send to whiteboard',
    'Pe tablă': 'On the whiteboard',
    'Pe tabletă': 'On a tablet',
    'Pornești clasa: pe ecran apar un cod și un cod QR. Elevii îl scanează cu tableta.': 'Start the class: a code and a QR code appear on screen. Students scan it with their tablets.',
    'Pornește clasa': 'Start the class',
    'Codul clasei': 'Class code',
    'Numele tău': 'Your name',
    'Prenumele tău': 'Your first name',
    'Intră în clasă': 'Join the class',
    'Intră': 'Join',
    'Cod QR pentru intrarea în clasă': 'QR code for joining the class',
    'Încă nu a intrat nimeni.': 'Nobody has joined yet.',
    'Ia înapoi controlul': 'Take back control',
    'Dă controlul tablei': 'Give whiteboard control',
    'Trimite setarea mea tuturor': 'Send my setting to everyone',
    'Înapoi la setarea mea': 'Back to my setting',
    'Elevii apasă „Trimite pe tablă” pe tabletă; setările lor apar aici, cu scorul.': 'Students press “Send to whiteboard” on their tablets; their settings appear here, with the score.',
    'Închide clasa': 'Close the class',
    'Lucrează pe tabletă, apoi apasă „Trimite pe tablă”. Profesorul îți poate trimite o setare sau îți poate da controlul tablei.': 'Work on the tablet, then press “Send to whiteboard”. The teacher can send you a setting or give you control of the whiteboard.',
    'Eliberează tabla': 'Release the whiteboard',
    'Ieși din clasă': 'Leave the class',
    'Ai intrat în clasă': 'You joined the class',
    'Controlezi tabla: ce faci se vede pe ecranul mare': 'You control the whiteboard: what you do shows on the big screen',
    'Controlul tablei s-a încheiat': 'Your control of the whiteboard has ended',
    'Profesorul a închis clasa': 'The teacher closed the class',
    'Setarea a fost trimisă pe toate tabletele': 'The setting was sent to every tablet',
    'Setarea ta a ajuns pe tablă': 'Your setting reached the whiteboard',
    'Codul clasei are 4 caractere.': 'The class code has 4 characters.',
    'Elev': 'Student',
  };

  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const hasKey = (s) => Object.prototype.hasOwnProperty.call(EN, s);
  // texte cu un nume sau un număr pe care le produce codul direct în română (de ex. „+ Softbox”)
  const PATTERNS = [
    [/^\+ (.+)$/, (m, a) => (hasKey(a) ? '+ ' + EN[a] : m)],
    [/^(.+) · (.+)$/, (m, a, b) => (hasKey(a) || hasKey(b) ? tr(a) + ' · ' + tr(b) : m)],
    [/^(.+) \+ (.+)$/, (m, a, b) => (hasKey(a) && hasKey(b) ? EN[a] + ' + ' + EN[b] : m)],
    [/^(.+) (\d+)$/, (m, a, b) => (hasKey(a) ? EN[a] + ' ' + b : m)], // „Umplere 2”
  ];
  function tr(s) {
    if (hasKey(s)) return EN[s];
    for (const [re, fn] of PATTERNS) { const m = s.match(re); if (m) { const o = fn(...m); if (o !== s) return o; } }
    return s;
  }
  const cache = new Map();
  LC.t = function (s) {
    if (lang !== 'en' || typeof s !== 'string') return s;
    const core = norm(s);
    if (!core) return s;
    let out = cache.get(core);
    if (out === undefined) { out = tr(core); if (cache.size > 3000) cache.clear(); cache.set(core, out); }
    if (out === core) return s;
    return s.match(/^\s*/)[0] + out + s.match(/\s*$/)[0];
  };
  LC.t.dictionary = EN;

  /* ---------- traducerea interfeței la afișare (doar în modul English) ---------- */
  if (lang !== 'en') return;
  const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
  const SKIP = 'textarea, script, style, [data-notr]';
  const done = new WeakMap();
  function doText(n) {
    const p = n.parentElement;
    if (!p || p.closest(SKIP)) return;
    const v = n.nodeValue;
    if (done.get(n) === v) return;
    const t = LC.t(v);
    if (t !== v) n.nodeValue = t;
    done.set(n, n.nodeValue);
  }
  function doAttrs(e) {
    if (e.closest('[data-notr]')) return;
    for (const a of ATTRS) { const v = e.getAttribute(a); if (v) { const t = LC.t(v); if (t !== v) e.setAttribute(a, t); } }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1) return;
    doAttrs(root);
    const it = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n;
    while ((n = it.nextNode())) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }
  function start() {
    document.title = LC.t(document.title);
    walk(document.body);
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doAttrs(m.target);
        else m.addedNodes.forEach(walk);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
