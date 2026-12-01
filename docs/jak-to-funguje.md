# Jak YPSILAND funguje

## Struktura projektu

```
app/                  samotná hra (to, co běží v telefonu i na webu)
  index.html          všechny obrazovky a dialogy
  style.css           vzhled (dva motivy: Noční výr, Třpytivý jednorožec)
  platforma.js        rozdíly Android / iPhone / prohlížeč (načítá se první)
  errorlog.js         tichý záznam chyb (v Androidu i do souboru v Dokumentech)
  data.js             VYGENEROVANÁ data: slova, věty, vysvětlivky, verze
  logic.js            herní pravidla bez obrazovky (body, medaile, sporty, výběr vět, uložená data)
  sound.js            zvuky vyrobené v kódu (Web Audio), bez zvukových souborů
  anim.js             animace fotbal / hokej / basketbal (canvas) + rozhraní pro další sporty
  sporty/*.js         animace a zvuky dalších sportů (každý sport jeden soubor)
  app.js              obrazovky a průběh hry
  manifest.webmanifest, ikony/, sw.js   webová aplikace na ploše a offline režim (iPhone)
obsah/                schválený obsah v čitelné podobě (vety.md, vyjmenovana-slova.md)
android/              projekt pro Android (Capacitor 7)
nastroje/             sestavení dat, APK, ikon, snímků a testy v Androidu
tests/                automatické testy (viz testovani.md)
nahledy/              stránky pro odsouhlasení vzhledu (animace sportů, návrhy hlavní stránky)
docs/                 dokumentace
```

Hra nepoužívá žádné knihovny ani sestavovací nástroje: soubory v `app/` se načítají tak, jak jsou.

## Data

`node nastroje/sestav-data.mjs` (spouští se i v rámci `npm test`):
- přečte `obsah/vety.md` a `obsah/vyjmenovana-slova.md`,
- ke každé mezeře najde vyjmenované slovo a sestaví vysvětlení,
- zapíše `app/data.js` a kontrolní výpis `nastroje/vysvetleni-kontrola.txt`,
- verzi aplikace vezme z jediného místa: `android/app/build.gradle` (`versionName`, `versionCode`),
- vygeneruje offline zásobník `app/sw.js` se seznamem všech souborů hry a otiskem jejich obsahu.

**Věty se upravují jen v `obsah/vety.md`**, nikdy přímo v `app/data.js`.

## Uložená data hráče

Vše je v `localStorage` zařízení pod klíči `vs.*` (hráč, vzhled, body, medaile, rekordy, historie vět…).
- `Logic.DATA_VERSION` a `migrateData` převádějí data starších verzí.
- Při každé změně formátu: zvýšit verzi a doplnit převod.
- Test s daty z verze 1.1 (`tests/fixtures/data-v1.1.json`) se nesmí měnit.
- Poškozené položky se při spuštění nahradí výchozími a zapíší do záznamu chyb.

## Sporty

Pořadí a body pro odemčení jsou v `Logic.SPORTS` (`app/logic.js`). Nový sport přidáte takto:
1. Soubor `app/sporty/<sport>.js` s objektem `{ flight, draw(e, výsledek, R, kit), sound(výsledek, Sound) }`
   a voláním `Anim.register('<id>', objekt)`.
   - `e` je čas v sekundách (−1 = klidový snímek).
   - Výsledek je `goal` (vše správně), `near` (aspoň polovina) nebo `miss`.
   - `kit` nabízí kreslicí plátno a pomůcky (diváci, nápis, konfety, postavička).
2. `<script src="sporty/<sport>.js">` do `app/index.html`.
3. Záznam do `Logic.SPORTS` a do testu pořadí v `tests/logic.test.mjs`.
4. Odsouhlasení na stránce `nahledy/sporty.html` a kontrola snímků `node nastroje/snimky-sportu.mjs`.

Test animací (`e2e`) automaticky ověří, že každý sport kreslí všechny tři výsledky bez chyby a že se liší.

## Platformy

| | Android | iPhone / iPad | Prohlížeč |
|---|---|---|---|
| Jak běží | Aplikace (APK) přes Capacitor | Webová aplikace na ploše (GitHub Pages) | Webová stránka |
| Offline | Soubory jsou v aplikaci | Offline zásobník `sw.js` | Offline zásobník `sw.js` |
| Tlačítko Zpět | Systémové tlačítko je napojené | Není (stačí tlačítka ← ve hře) | Není |
| Záznam chyb | Uvnitř hry + soubor `Dokumenty/Ypsiland-chyby.txt` | Jen uvnitř hry | Jen uvnitř hry |

Vše, co se liší, je v `app/platforma.js` (`Platforma.native()`, `.plugin(název)`, `.ios`, `.standalone`).

**Aktualizace webové verze:** po nahrání na GitHub se změní otisk v `sw.js`. iPhone si při příštím spuštění
s internetem stáhne novou verzi na pozadí a použije ji od dalšího spuštění. `localStorage` se nemaže.

## Název a technické identifikátory

Hra se od verze 1.6 jmenuje **YPSILAND** (dříve Ypsilympiáda). Tyto vnitřní identifikátory zůstávají
**záměrně beze změny**:

| Identifikátor | Kde | Proč se nemění |
|---|---|---|
| `cz.ypsilympiada.app` | `capacitor.config.json`, `android/app/build.gradle`, balíček Java | Android podle něj pozná aplikaci. Změna = jiná aplikace, nešlo by aktualizovat a postup dětí by se ztratil. |
| `ypsilympiada` (BACKUP_APP) | `app/logic.js` | Označení souborů zálohy (funkce je skrytá). |
| `vs.*` | klíče v `localStorage` | Uložená data hráčů. |
| `ypsilympiada.keystore`, simulátor „ypsilympiada“ | jen v počítači autora | Podpisový klíč a testovací simulátor. |

## Trvale vypnuté části

`Logic.FEATURES = { stickers: false, backup: false }`: album nálepek a záloha do souboru jsou v kódu,
ale ve hře se nezobrazují. Testy těchto částí se přeskakují (`skipped`).
