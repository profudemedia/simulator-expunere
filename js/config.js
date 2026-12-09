/* Legătura cu baza de date (sesiuni cu cod și modul Clasă).
   Proiectul Firebase propriu al simulatorului de expunere, separat de celelalte simulatoare.
   Cât timp „firebase” e null, aplicația merge, dar sesiunile rămân pe dispozitiv și clasa
   funcționează doar între ferestre de pe același calculator (pentru test).
   După ce creezi proiectul (vezi README.md), înlocuiește null cu obiectul firebaseConfig.

   Cheia apiKey nu e secretă: accesul e controlat de regulile din database.rules.json. */
window.LC_WEB = true; // versiunea web: sesiuni și clasă (fișierul acesta nu intră în versiunea din Claude)
window.LC_CONFIG = {
  firebase: null,
};
