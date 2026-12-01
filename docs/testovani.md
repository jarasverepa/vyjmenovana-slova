# Testování hry YPSILAND

## Automatické testy (na počítači)

```
npm test               # obsah, pravidla, celá hra v Chromiu, webová verze a offline režim (asi 1 minuta)
npm run test:iphone    # celá hra v enginu Safari jako na iPhonu (ve Windows asi 10 minut)
```

Znovu sestaví data z `obsah/vety.md` a `obsah/vyjmenovana-slova.md` (a offline zásobník `app/sw.js`)
a spustí všechny testy. Na konci musí být `fail 0`. `skipped` jsou testy trvale vypnutých částí (nálepky, záloha).

| Soubor | Co hlídá |
|---|---|
| `tests/data.test.mjs` | Obsah: 1200 vět, mezery podle obtížnosti, povolená písmena, vysvětlení, schválený seznam slov. |
| `tests/logic.test.mjs` | Pravidla: body, medaile, odemykání sportů (pořadí a body), rekordy (i s prodloužením), chytrý výběr vět. |
| `tests/e2e.test.mjs` | Celá hra v **Chromiu** ve velikosti telefonu: lekce, chyby, medaile, rekordy, napodobené prostředí Androidu, tlačítko Zpět, **data z verze 1.1** (`tests/fixtures/data-v1.1.json`, neměnit), poškozená data, záznam chyb, všechny animace. |
| `tests/e2e-iphone.mjs` | Stejné průchody v **enginu Safari (WebKit)** s označením a velikostí iPhonu (`npm run test:iphone`). |
| `tests/web.test.mjs` | Webová verze: manifest a ikony pro plochu iPhonu, úplnost offline zásobníku, **spuštění bez internetu** se zachováním dat. |

Testy v prohlížeči otevírají hru přes malý místní webový server (`tests/pomocnik.mjs`), stejně jako ji servíruje GitHub Pages.
Na počítači používají Microsoft Edge a WebKit od Playwrightu, na GitHubu stažené Chromium a WebKit.
WebKit je potřeba jednou stáhnout: `npx playwright-core install webkit`.

## Automaticky na GitHubu

Po každém nahrání změn do větve `main` spustí GitHub Actions (`.github/workflows/web.yml`) `npm test` i `npm run test:iphone`.
**Jen když všechno projde**, zveřejní obsah složky `app/` jako webovou verzi pro iPhone.

## Test ve skutečném Androidu (simulátor)

```
powershell -ExecutionPolicy Bypass -File nastroje\test-android.ps1
```

Sám spustí simulátor „ypsilympiada“ (Pixel 6, Android 15), sestaví ladicí verzi, nainstaluje ji a projde
první spuštění, lekci, vyhodnocení, **skutečné tlačítko Zpět**, skryté části, chyby v aplikaci,
zápis záznamu chyb do Dokumentů a zapamatování po zavření. Snímky ukládá do `test-results\android`.
**Běží jen na simulátoru.** Na připojeném telefonu by smazal data dítěte.

## Sestavení vydání pro Android (vše dohromady)

```
powershell -ExecutionPolicy Bypass -File nastroje\sestav-apk.ps1
```

Pořadí: testy na počítači → test v Androidu → sestavení → **automatická kontrola APK**
(žádná oprávnění, správný podpis, verze nesnížená, soubory v APK odpovídají otestovaným souborům).
Když cokoli selže, APK nevznikne. Bez simulátoru: přidejte `-BezAndroidu`.

## Ostatní nástroje

- `npm run nahled`: hra a náhled sportů na místní adrese v prohlížeči.
- `nahledy/sporty.html`: vyzkoušení všech animací a zvuků (přes `npm run nahled`).
- `node nastroje/snimky.mjs`: snímky obrazovek v obou vzhledech (do `test-results/snimky`).
- `node nastroje/snimky-readme.mjs`: snímky pro README (`docs/obrazky`).
- `node nastroje/snimky-sportu.mjs [soubor.png] [sporty]`: přehled snímků animací (každý sport × výsledek × okamžik).
- `node nastroje/ikony.mjs`: vykreslí ikony a úvodní obrazovku pro Android i web.

## Co se zkouší ručně

- **Android:** zvuky (hlasitost), plynulost animací, instalace přes starou verzi, režim Letadlo.
- **iPhone:** kontrolní seznam v [instalace-iphone.md](instalace-iphone.md).
