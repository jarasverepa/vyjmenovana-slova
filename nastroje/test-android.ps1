# Test ve skutečném Androidu – POUZE na simulátoru (na telefonu by se smazala data dítěte).
#   powershell -ExecutionPolicy Bypass -File nastroje\test-android.ps1
# Sám spustí simulátor „ypsilympiada“, sestaví ladicí verzi, nainstaluje ji a projde aplikaci.
$ErrorActionPreference = 'Stop'
$projekt = Split-Path -Parent $PSScriptRoot
$sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME = $sdk
$env:PATH = "$sdk\platform-tools;$env:PATH"

# 1) simulátor (spustit, pokud neběží)
$emu = (adb devices) -match '^emulator-\d+\s+device'
if (-not $emu) {
  Write-Host 'Spouštím simulátor...'
  Start-Process -WindowStyle Hidden (Join-Path $sdk 'emulator\emulator.exe') -ArgumentList '-avd ypsilympiada -no-window -no-audio -no-boot-anim -no-snapshot-save -gpu swiftshader_indirect'
  adb wait-for-device
  do { Start-Sleep 3 } until ((adb shell getprop sys.boot_completed 2>$null) -match '1')
}
$serial = ((adb devices) -match '^emulator-\d+\s+device' | Select-Object -First 1) -replace '\s.*', ''
if (-not $serial) { throw 'Simulátor neběží.' }
$env:ANDROID_SERIAL = $serial   # adb i Playwright pracují JEN se simulátorem

# 2) ladicí verze (stejný obsah jako vydání, ale dá se do ní nahlédnout testem)
Push-Location $projekt
try { npx cap sync android; if ($LASTEXITCODE -ne 0) { throw 'cap sync selhal' } } finally { Pop-Location }
$pouzite = (Get-PSDrive -PSProvider FileSystem).Name
$pismeno = [char[]]'QRSTUVWXPONMLKJ' | Where-Object { $pouzite -notcontains [string]$_ } | Select-Object -First 1
$disk = "${pismeno}:"; subst $disk $projekt
try {
  Push-Location "$disk\android"; .\gradlew.bat assembleDebug --no-daemon -q; $kod = $LASTEXITCODE; Pop-Location
  if ($kod -ne 0) { throw 'Sestavení ladicí verze selhalo.' }
} finally { subst $disk /D | Out-Null }
$apk = Join-Path $env:TEMP 'ypsi-debug.apk'
Copy-Item (Join-Path $projekt 'android\app\build\outputs\apk\debug\app-debug.apk') $apk -Force
adb -s $serial uninstall cz.ypsilympiada.app 2>$null | Out-Null
adb -s $serial install $apk
if ($LASTEXITCODE -ne 0) { throw 'Instalace do simulátoru selhala.' }

# 3) průchod aplikací
Push-Location $projekt
try { node nastroje/test-android.mjs; $kod = $LASTEXITCODE } finally { Pop-Location }
if ($kod -ne 0) { throw 'Test v Androidu NEPROŠEL.' }
