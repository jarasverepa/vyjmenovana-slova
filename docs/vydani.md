# Vydání nové verze

Jedna verze = stejné číslo pro Android i pro iPhone.

## 1. Číslo verze a přehled změn

- V `android/app/build.gradle` zvyšte `versionCode` o 1 a nastavte `versionName` (např. `"1.7"`).
  Odsud se verze dostane do hry, do záznamu chyb i do offline zásobníku webu.
- Do [`CHANGELOG.md`](../CHANGELOG.md) připište, co je nového.
- V `package.json` upravte `version` (např. `1.7.0`).

## 2. Android: sestavení APK (na počítači autora)

```
powershell -ExecutionPolicy Bypass -File nastroje\sestav-apk.ps1
```

Spustí všechny testy, test v simulátoru Androidu, sestaví podepsané APK a zkontroluje ho.
Výsledek: `vydani\ypsiland-<verze>.apk`. Potřebuje podpisový klíč ve složce `android-klic`
(není na GitHubu, viz [instalace-android.md](instalace-android.md)).

## 3. iPhone: nahrát změny na GitHub

```
git add -A
git commit -m "Verze 1.7: …"
git push
```

GitHub Actions spustí všechny testy (včetně enginu Safari a offline režimu) a jen když projdou,
zveřejní novou webovou verzi na https://jarasverepa.github.io/vyjmenovana-slova/.
Průběh je vidět na GitHubu v záložce **Actions**. iPhony si novou verzi stáhnou samy při příštím spuštění s internetem.

## 4. Vydání na GitHubu s APK

```
gh release create v1.7 vydani/ypsiland-1.7.apk --title "YPSILAND 1.7" --notes "…"
```

APK se objeví v sekci **Releases** a odkaz „latest“ v README a v návodu pro Android bude ukazovat na něj.
