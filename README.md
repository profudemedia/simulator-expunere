# Simulator de expunere

Aparat foto virtual pentru învățarea expunerii: alegi o **scenă** și **lumina** ei, reglezi **distanța focală**, **senzorul**, **distanța de focalizare**, apoi **timpul de expunere**, **diafragma** și **sensibilitatea ISO**. Imaginea se schimbă în timp real (luminozitate, neclaritate de mișcare, tremurul aparatului, zgomot, profunzime de câmp, câmp de vizualizare), iar **imaginea de sus** arată câmpul de vizualizare, zona clară și planul de focalizare. Apeși **Trimite** și primești scorul (provocări) sau analiza tehnică (modul liber). Aplicație web statică, fără conturi. Merge pe tablete (Chrome), pe tabla interactivă și pe PC.

Al treilea simulator din serie, după simulatorul de mișcări de aparat și simulatorul de iluminare: același aspect, aceleași sesiuni cu cod, același mod Clasă, aceleași două limbi.

Concept și pedagogie: Andrei Apostol · Colaborator AI: River Spring (Claude, Anthropic) · Cod QR: qrcode-generator, Kazuhiko Arase (MIT)

## Cum funcționează simularea
Fiecare scenă e desenată pe **straturi aflate la distanțe reale** (cer, fundal, subiect, prim-plan, benzi de sol). Pentru fiecare strat, aplicația calculează:
- **mărimea** în cadru: focala ÷ lățimea senzorului ÷ distanța → câmpul de vizualizare;
- **neclaritatea**: cercul de confuzie, din focală, diafragmă, distanța de focalizare și distanța stratului;
- **neclaritatea de mișcare**: viteza obiectului × timpul de expunere, mărită de focală;
- **tremurul** (din mână): regula 1/focala echivalentă; stabilizarea câștigă 3 stopuri; trepiedul îl elimină;
- **expunerea**: EV-ul aparatului (diafragmă, timp, ISO) față de EV-ul scenei; ieșirea are un umăr scurt, apoi zonele se ard;
- **zgomotul**: crește cu ISO și scade cu suprafața senzorului (zgomot de foton + zgomot de citire).
Mișcarea poate fi orizontală (pietoni, mașini), verticală (cascada, jucătorul care sare) sau unghiulară (stelele, din cauza rotației Pământului). **Filtrul ND** (3, 6 sau 10 stopuri) taie lumina pentru timpi lungi ziua. Scena macro are un obiectiv care focalizează de la ~30 cm. Provocarea cu cascada verifică și **difracția** (peste f/16).

Scenele (13): portret în parc, stradă, interior, concert, noapte cu mașini, fotbalist, pârtie cu zăpadă, siluetă la apus, macro (albina), sala de sport, serbarea școlii, cascadă în pădure, cerul înstelat. Fiecare are o provocare (15 în total).

Sursele mici de lumină (becuri, faruri, proiectoare) devin **pete rotunde (bokeh)** când sunt neclare și **dâre** când se mișcă. Exponometrul măsoară imaginea (centru ponderat, gri mediu 18 %), deci se lasă păcălit noaptea și la concert, ca unul adevărat.

## Limba: Română / English
Ca la celelalte simulatoare: limba se alege pe ecranul de start sau din bara de sus; pagina se redeschide în limba aleasă, cu aceeași sesiune. Codul QR al clasei transmite limba profesorului (`?lang=en`).
- textele fixe: dicționarul din `js/lang.js`;
- textele cu numere sau nume: direct în cod, cu `L('română', 'English')` / `lg(…)`, în `js/challenges.js`, `js/app.js`, `js/web.js`.

## Două versiuni, din aceleași surse
| Versiune | Ce are | De unde |
|---|---|---|
| **Web** (acest depozit, GitHub Pages) | tot, plus sesiuni cu cod și modul Clasă | `index.html` + `css/` + `js/` + `icons/` |
| **Din Claude** (un singur fișier, câte unul pe limbă) | tot, fără sesiuni/Clasă | `python3 build.py` → `dist/simulator-expunere.html` și `dist/simulator-expunere-en.html` |

## Unde se schimbă ce
| Vrei să schimbi… | Fișier |
|---|---|
| scenele, situațiile de lumină (EV-ul fiecăreia), obiectele și distanțele lor | `js/scenes.js` (primele 6), `js/scenes-extra.js` (celelalte 7) |
| optica: senzorii, treptele, formulele, randarea | `js/engine.js` |
| provocările, pragurile de evaluare, textele corecturilor | `js/challenges.js` |
| interfața, imaginea de sus, glosarul | `js/app.js` |
| sesiunile și modul Clasă | `js/web.js` |
| traducerile în engleză (texte fixe) | `js/lang.js` |
| legătura cu baza de date | `js/config.js` |

## Baza de date (Firebase, proiect propriu)
Proiect separat de celelalte simulatoare. Firebase Realtime Database, aceeași structură ca la simulatorul de iluminare:
- `sesiuni/<amprentă>`: lucrul unei sesiuni (`meta`, `doc`, `setari`, `incercari`). Amprenta e SHA-256 din cod, deci codurile nu se pot lista.
- `sesiuni_acces/<amprentă>`: ultima folosire. Sesiunile nefolosite 15 zile sunt șterse de aplicație.
- `clase/<COD>/host`, `/all`, `/live`: mesajele clasei; tabla le șterge la închiderea clasei.

Pe același site (profudemedia.github.io), cheile din memoria browserului au prefixul `ex-`, ca să nu se amestece cu ale simulatorului de iluminare.

### Configurare (o singură dată)
1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project** (ex.: `simulator-expunere`).
2. **Build → Realtime Database → Create database**, locația **europe-west1**, „locked mode”. În tabul **Rules** se lipește conținutul din `database.rules.json` → **Publish**.
3. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable.**
4. **Project settings → Your apps → Web (</>)** → se înregistrează aplicația; se copiază obiectul `firebaseConfig` în `js/config.js` (în locul lui `null`).
5. **Authentication → Settings → Authorized domains**: se adaugă `profudemedia.github.io` (și `profude.media`, dacă o servești de acolo).

Fără configurare (sau cu `?local=1` în adresă), aplicația merge, dar sesiunile rămân pe dispozitiv și clasa funcționează doar între ferestre de pe același calculator, pentru test.

## Găzduire (GitHub Pages)
**Settings → Pages → Deploy from a branch → `main` / root.** Adresa: `https://profudemedia.github.io/simulator-expunere/`. Linkul din codul QR al clasei are forma `…/?clasa=COD`.

## Simplificări (de știut la oră)
- Fiecare strat are o singură distanță (solul e împărțit în benzi); neclaritatea e aproximată gaussian, cu pete rotunde doar pentru sursele mici de lumină.
- Mișcarea e orizontală sau verticală (pe diagonală se aproximează); dârele stelelor sunt drepte, nu arcuri; balansul de alb e fix pe fiecare situație de lumină.
- Obiectivele se deschid până la f/1,4 sub 135 mm, f/2,8 până la 400 mm, f/4 peste.
- Formatul imaginii urmează senzorul (3:2, 4:3 sau 16:9); câmpul de vizualizare se calculează pe lățimea senzorului.
