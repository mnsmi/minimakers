# Minimakers dashboard — installatie

## Bestanden
- `dashboard.html`, `dashboard.js`, `admin.css`: adminpaneel.
- `reviews.html`: klantformulier; schrijft rechtstreeks naar Firestore.
- `firebase-config.js.example`: voorbeeld, niet uploaden met de placeholders.
- `firestore.rules`: beveiligingsregels voor de reviewcollectie.

## Firebase gratis instellen
1. Ga naar https://console.firebase.google.com/ en maak een project aan (Spark/free).
2. Voeg een Web-app toe en kopieer de config uit Project settings → General → Your apps.
3. Open `dashboard.html` → Firebase instellingen, vul de configvelden in en klik Download firebase-config.js. Zet dit bestand naast `dashboard.html` én `reviews.html` in je websiteproject. De dashboard login gebruikt het bestand bij het laden, dus herlaad de pagina na toevoegen.
4. Firebase Console → Authentication → Get started → Sign-in method → Email/Password inschakelen.
5. Authentication → Users → Add user: maak een admin-account met eigen e-mailadres/wachtwoord.
6. Firebase Console → Firestore Database → Create database (production mode).
7. Open Firestore → Rules, plak `firestore.rules`, vervang `ADMIN_EMAIL_HIER` door exact het admin-e-mailadres, klik Publish.
8. Commit/upload alle bestanden naar dezelfde websitehosting. Gebruik HTTPS (GitHub Pages is prima).
9. Zet in `dashboard.html` bij het FormSubmit-formulier `ICT_EMAIL_HIER` om naar het ICT-mailadres. FormSubmit stuurt bij eerste verzending een activatiemail naar dat adres; bevestig die.

## Belangrijke werking en beperkingen
- Firebase Authentication en Firestore hebben een gratis Spark-tier; binnen de gratis quota blijven. Er is geen betaalde server of Firebase Admin SDK nodig.
- Firebase `apiKey`/web-app config zijn geen geheimen. Beveiliging komt uit Authentication en Firestore Rules. Deel nooit een service-account private key in browsercode.
- Klanten kunnen alleen reviews toevoegen. Alleen de ingelogde admin met het opgegeven e-mailadres kan ze lezen/verwijderen. Er is geen publiceer- of goedkeurknop.
- Productbeheer werkt op een lokaal geüploade `index.html`. Na downloaden vervang je daarmee de bestaande `index.html` in de website. Nieuwe productfoto's moet je zelf uploaden naar de map `products/` met exact het opgegeven pad.
- CSV-analyse draait lokaal in de browser en bewaart de CSV in de lokale browseropslag.
- Het ICT-contactformulier gebruikt FormSubmit; het eerste gebruik vereist e-mailbevestiging. Gratis gebruik afhankelijk van FormSubmit-limieten/voorwaarden.
- Productbeheer gebruikt prompt-vensters voor bewerken/toevoegen om het bestaande HTML-bestand zo min mogelijk te wijzigen. Controleer na download de webshop op desktop en mobiel, vooral een nieuw product dat uit een bestaand productkaart-sjabloon is gekloond.
