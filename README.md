# YPSILAND

**Procvičování vyjmenovaných slov pro děti (od 9 let) jako sportovní hra.**
Funguje na telefonech s Androidem i na iPhonech, bez internetu, bez reklam a bez sbírání dat.

<p>
  <img src="docs/obrazky/domu.png" width="200" alt="Hlavní obrazovka">
  <img src="docs/obrazky/hra.png" width="200" alt="Hra – bowling">
  <img src="docs/obrazky/trenink.png" width="200" alt="Výběr tréninku a sportu">
  <img src="docs/obrazky/domu-jednorozec.png" width="200" alt="Vzhled Třpytivý jednorožec">
</p>

## Co hra umí

- **Všechna vyjmenovaná slova** po B, L, M, P, S, V, Z a **1200 vět** ve třech obtížnostech.
  - **Lehká:** 5 vět, jedna mezera, tlačítka i / y.
  - **Střední:** 8 vět, dvě mezery, i / í / y / ý.
  - **Těžká:** 10 vět, 3–4 mezery, zrádná slova.
- **Vysvětlení každé chyby** (proč se píše y, ke kterému vyjmenovanému slovu slovo patří).
- **10 sportů s animacemi a zvuky.** Za body se postupně odemykají:
  fotbal, hokej (100 bodů), basketbal (250), bowling (400), lukostřelba (550), volejbal (700),
  golf (850), šipky (1000), tenis (1150) a kulečník (1300).
- **Medaile** (bronz, stříbro, zlato) pro každý sport a obtížnost a **tabulka rekordů**.
- **Chytrý výběr vět:** nejdřív věty, které dítě ještě nevidělo. Věta s chybou se vrátí po 2 dnech.
- **Dva vzhledy:** Noční výr a Třpytivý jednorožec.
- Postup dítěte se ukládá jen v jeho zařízení. Hra nic neposílá na internet.

## Instalace

| Zařízení | Jak | Návod |
|---|---|---|
| **Android** | Stáhněte instalační soubor `ypsiland-<verze>.apk` z [Vydání (Releases)](../../releases/latest) a otevřete ho v telefonu. | [docs/instalace-android.md](docs/instalace-android.md) |
| **iPhone / iPad** | V Safari otevřete **https://jarasverepa.github.io/vyjmenovana-slova/** a dejte *Sdílet → Přidat na plochu*. | [docs/instalace-iphone.md](docs/instalace-iphone.md) |

Hra potřebuje Android 6 a novější nebo iOS 16 a novější (iPhone 8 a novější).

## Pro vývojáře

Hra je obyčejná webová aplikace (HTML, CSS, JavaScript bez knihoven) ve složce [`app/`](app).
- Pro Android ji obaluje [Capacitor](https://capacitorjs.com/).
- Pro iPhone běží jako webová aplikace na ploše s offline režimem.

```
npm install          # nástroje pro testy a sestavení
npm test             # testy: obsah, pravidla, celá hra v Chromiu, offline režim
npm run test:iphone  # celá hra v enginu Safari (jako na iPhonu)
npm run nahled       # spustí hru v počítači na místní adrese
```

| Dokument | Obsah |
|---|---|
| [docs/jak-to-funguje.md](docs/jak-to-funguje.md) | Struktura projektu, jak se skládají data, jak přidat sport, technické podrobnosti. |
| [docs/testovani.md](docs/testovani.md) | Všechny testy a co hlídají. |
| [docs/vydani.md](docs/vydani.md) | Postup vydání nové verze (Android APK + web pro iPhone). |
| [CHANGELOG.md](CHANGELOG.md) | Přehled verzí. |

Obsah (seznam slov a věty) je ve složce [`obsah/`](obsah) v čitelné podobě. Nástroj `nastroje/sestav-data.mjs` z něj vyrábí data pro hru.

## Licence

- **Kód:** [MIT](LICENSE). Můžete ho volně používat, upravovat i šířit.
- **Obsah:** věty, seznam slov, vysvětlivky a texty ve hře ([`obsah/`](obsah)) jsou pod licencí
  [CC BY-NC 4.0](LICENSE-OBSAH.md). Můžete je volně používat a upravovat pro nekomerční účely, s uvedením zdroje.

Úpravy tohoto úložiště provádí jen jeho autor. Kdo chce hru upravit po svém, může si udělat vlastní kopii (fork).
