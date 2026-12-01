# YPSILAND – instalace do telefonu s Androidem

Instalační soubor `ypsiland-<verze>.apk` (asi 5 MB) najdete na GitHubu v sekci
[**Vydání (Releases)**](https://github.com/jarasverepa/vyjmenovana-slova/releases/latest).
Kdo hru sestavuje sám, najde ho ve složce `vydani\`.

Hra potřebuje Android 6 nebo novější a **nemá žádná oprávnění**, ani k internetu.

## 1. Dostat soubor do telefonu (vyberte jednu možnost)

- **Přímo v telefonu:** otevřete stránku Vydání v telefonu a klepněte na soubor `.apk`.
- **Kabelem:** připojte telefon k počítači, v telefonu zvolte „Přenos souborů“ a zkopírujte soubor
  do složky **Download** (Stažené).
- **E-mailem nebo přes Disk Google:** pošlete si soubor sami sobě a v telefonu ho stáhněte.

## 2. Nainstalovat

1. V telefonu otevřete aplikaci **Soubory** (nebo Stažené) a klepněte na `ypsiland-<verze>.apk`.
2. Telefon napíše, že instalace z tohoto zdroje není povolená. Zvolte **Nastavení**, zapněte
   **„Povolit z tohoto zdroje“** a vraťte se zpět.
3. Klepněte na **Instalovat**.
4. Může se ozvat **Play Protect** („Neznámá aplikace“), protože aplikace není z Obchodu Play.
   Zvolte **Další podrobnosti → Přesto nainstalovat**. Nabídku „odeslat aplikaci ke kontrole“ můžete odmítnout.
5. Hotovo, na ploše je ikona **YPSILAND**.

## 3. Aktualizace

Novou verzi nainstalujte stejně jako první, **přes tu starou, bez odinstalování**.
Body, medaile a rekordy zůstanou. (Platí i pro přechod ze starší verze s názvem Ypsilympiáda.)

## Když se v aplikaci něco pokazí

Aplikace si chyby tiše zapisuje do souboru **Ypsiland-chyby.txt** ve složce **Dokumenty**
(Documents) v telefonu. Najdete ho v aplikaci Soubory nebo po připojení telefonu kabelem k počítači.
Soubor pošlete autorovi, podle něj chybu najde. (Na Androidu 10 a starším je soubor ve složce
Android/data/cz.ypsilympiada.app/files.)

## ⚠️ Pro toho, kdo hru sestavuje: zálohujte složku `android-klic`

Složka `android-klic` obsahuje podpisový klíč aplikace a **na GitHubu není** (nesmí být).
Bez ní nepůjde nainstalovat aktualizaci přes starou verzi: telefon by vyžadoval odinstalování
a s ním by zmizel postup dítěte. Mějte ji zálohovanou mimo počítač (flash disk, cloud).

Sestavení nové verze popisuje [vydani.md](vydani.md).
