# Kylvakt — lokal IoT-simulering

En lokal undervisningssimulering av ett uppkopplat kylrum. 3D-modellen är den gemensamma arbetsytan: kylrummet, kontrollpanelen och de fyra lärstegen visas utan separata innehållssektioner nedanför. Modellen och nätverksnoderna är fiktiva; ingen riktig utrustning eller extern tjänst kontaktas.

## Starta

Öppna PowerShell i projektmappen och kör:

```powershell
python -m http.server 8000 --bind 127.0.0.1 --directory outputs/kylvakt
```

Öppna `http://127.0.0.1:8000` i webbläsaren. Stoppa servern med `Ctrl+C`.

## De fyra delarna

1. **Arkitektur:** klicka på sensorer, ställdon, regulator, nätverk, molntjänst och fjärråtkomst i 3D-scenen för att läsa om deras roller.
2. **Angrepp:** följ ett tydligt märkt, simulerat scenario där ett kommando ändrar börvärde, avfrostning och larm. Temperaturgrafen visar följden över tid.
3. **Förbättrad arkitektur:** se hur begränsad fjärråtkomst och nätverkssegmentering kan avgränsa vägen till kylutrustningen.
4. **Säkerhetsåtgärder:** slå på eller av autentisering, fjärråtkomstbegränsning, segmentering, uppdateringar och övervakning. Prova sedan samma simulerade åtkomstförsök.

Underlaget beskriver en möjlig händelsekedja och nämner förlängd avfrostning i franska butiker, men innehåller också en notering om osäkerhet kring det specifika fallet. Därför märks angreppsvägen i simuleringen som ett pedagogiskt scenario, inte som en bekräftad teknisk rekonstruktion.

## Teknik och filer

- `index.html`, `styles.css` — enskärmsgränssnitt och stegvisa paneler
- `src/scene3d.js` — Three.js-modell, klickbara komponenter, signalvägar och kamerakontroller
- `src/app.js`, `src/simulation.js` — lärsteg, temperaturmodell, graf, larm och interaktioner
- `vendor/three/` — lokal Three.js r187-distribution, `OrbitControls` och licens; sidan behöver inte CDN eller nätverksanslutning

Temperaturmodellen är förenklad för undervisning och ska inte användas för drift eller dimensionering av verklig utrustning.
