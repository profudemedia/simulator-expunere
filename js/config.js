/* Legătura cu baza de date (sesiuni cu cod și modul Clasă).
   Proiectul Firebase propriu al simulatorului de expunere, separat de celelalte simulatoare.
   Dacă „firebase” devine null, aplicația merge, dar sesiunile rămân pe dispozitiv și clasa
   funcționează doar între ferestre de pe același calculator (pentru test).

   Cheia apiKey nu e secretă: accesul e controlat de regulile din database.rules.json. */
window.LC_WEB = true; // versiunea web: sesiuni și clasă (fișierul acesta nu intră în versiunea din Claude)
window.LC_CONFIG = {
  firebase: {
    apiKey: 'AIzaSyCRzARbbD5cwt1WcD5lZ7y5E_Yi3tGh0Jo',
    authDomain: 'simulator-expunere.firebaseapp.com',
    databaseURL: 'https://simulator-expunere-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'simulator-expunere',
    storageBucket: 'simulator-expunere.firebasestorage.app',
    messagingSenderId: '130133211017',
    appId: '1:130133211017:web:81299311bc36418d489358',
  },
};
