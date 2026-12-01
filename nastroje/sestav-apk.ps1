# Sestaví podepsanou instalační verzi pro Android (APK).
# Spuštění (PowerShell, ve složce projektu):  powershell -ExecutionPolicy Bypass -File nastroje\sestav-apk.ps1
# Výsledek: vydani\ypsiland-<verze>.apk
param([switch]$BezAndroidu)   # -BezAndroidu přeskočí test v simulátoru (není-li simulátor k dispozici)
$ErrorActionPreference = 'Stop'
$projekt = Split-Path -Parent $PSScriptRoot
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk'

# 1) data z vět + testy (bez úspěšných testů se nesestavuje)
Push-Location $projekt
try {
  npm test
  if ($LASTEXITCODE -ne 0) { throw 'Testy neprošly – APK se nesestaví.' }
  npx cap sync android
  if ($LASTEXITCODE -ne 0) { throw 'Synchronizace s Androidem selhala.' }
} finally { Pop-Location }

# 1b) test ve skutečném Androidu (simulátor)
if (-not $BezAndroidu) {
  & powershell -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'test-android.ps1')
  if ($LASTEXITCODE -ne 0) { throw 'Test v Androidu neprošel – APK se nesestaví.' }
}

# 2) Gradle neumí cestu s diakritikou -> dočasné VOLNÉ písmeno disku (existující disky se nemění)
$pouzite = (Get-PSDrive -PSProvider FileSystem).Name
$pismeno = [char[]]'QRSTUVWXPONMLKJ' | Where-Object { $pouzite -notcontains [string]$_ } | Select-Object -First 1
if (-not $pismeno) { throw 'Není volné písmeno disku.' }
$disk = "${pismeno}:"
subst $disk $projekt
if ($LASTEXITCODE -ne 0) { throw "Nepodařilo se připojit $disk." }
try {
  Push-Location "$disk\android"
  .\gradlew.bat assembleRelease --no-daemon -q
  if ($LASTEXITCODE -ne 0) { throw 'Sestavení APK selhalo.' }
  Pop-Location
} finally {
  if ((Get-Location).Path -like "$disk*") { Pop-Location }
  subst $disk /D | Out-Null
}

# 3) kopie do složky vydani s verzí v názvu
$gradle = Get-Content (Join-Path $projekt 'android\app\build.gradle') -Raw
$verze = ([regex]'versionName "([^"]+)"').Match($gradle).Groups[1].Value
$cil = Join-Path $projekt 'vydani'
New-Item -ItemType Directory -Force $cil | Out-Null
$apk = Join-Path $cil "ypsiland-$verze.apk"
Copy-Item (Join-Path $projekt 'android\app\build\outputs\apk\release\app-release.apk') $apk -Force

# 4) automatická kontrola hotového APK
& powershell -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'kontrola-apk.ps1') $apk
if ($LASTEXITCODE -ne 0) { Remove-Item $apk; throw 'Kontrola APK selhala – soubor byl smazán.' }
Write-Host "Hotovo: $apk"
