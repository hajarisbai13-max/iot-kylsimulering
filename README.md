# Kylvakt — lokal IoT-simulering

En lokal undervisningssimulering av ett uppkopplat kylrum. Den befintliga 3D-modellen är den gemensamma arbetsytan i alla tre moment. Kylrummet, arkitekturens noder och kontrollpanelen visas i samma vy. Inga verkliga enheter eller externa tjänster kontaktas.

## Starta

Öppna PowerShell i projektmappen och kör:

```powershell
python -m http.server 8000 --bind 127.0.0.1 --directory outputs/kylvakt
```

Öppna `http://127.0.0.1:8000` i webbläsaren. Stoppa servern med `Ctrl+C`.

## Simuleringens tre moment

1. **Arkitektur:** utforska sensorer, regulator, ställdon, nätverk, molntjänst och fjärråtkomst i 3D-modellen. Komponentförklaringen visas direkt ovanför modellen.
2. **Angrepp:** studenten väljer mellan manipulering av sensoråterkoppling, manipulering av ställdon/styrlogik eller kapning av överordnade styrkommandon. Studenten ändrar själv ett simulerat mätvärde, en VFD/PLC-styrning eller ett kommando på en kommunikationslänk. En stegvis händelsekedja visar den digitala påverkan, systemets reaktion och den fysiska följden. Verklig rumstemperatur visas separat från det falska sensormätvärdet, kompressorns hastighet eller stopp syns i 3D och kommandoangreppet aktiverar den pedagogiska avfrostningseffekten. Rött markerar målet och den pulserande linjen visar den simulerade angreppsvägen. Varje scenario kan återställas och provas igen.
3. **Förbättra säkerheten:** slå på och av autentisering, fjärråtkomstbegränsning, segmentering, uppdateringar och övervakning. Kör sedan samma valda angrepp igen. Skyddspunkten markeras grönt när ett skydd stoppar försöket. Övervakning upptäcker och loggar, men blockerar inte ensam.

Angreppsvägarna och följderna är pedagogiska exempel baserade på underlaget. De är inte en bekräftad rekonstruktion av en specifik incident. Sensorfallets temperaturvariation är en förenklad modell; underlaget anger inte en bestämd temperaturutveckling för det scenariot. Exemplet med förlängd avfrostning är märkt som illustrativt eftersom källtexten själv noterar osäkerhet kring det specifika fallet.

## Teknik och filer

- `index.html`, `styles.css` — enskärmsgränssnitt, tydliga lärandemål och responsiv layout
- `src/scene3d.js` — Three.js-modell, klickbara komponenter, pulserande angreppsvägar och skyddsmarkeringar
- `src/app.js`, `src/simulation.js` — scenarioval, temperaturmodell, larm, skydd och simulering
- `vendor/three/` — lokal Three.js r187-distribution, `OrbitControls` och licens; inget CDN behövs

Temperaturmodellen är förenklad för undervisning och ska inte användas för drift eller dimensionering av verklig utrustning.
