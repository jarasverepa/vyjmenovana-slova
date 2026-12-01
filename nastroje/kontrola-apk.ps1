# Automatická kontrola hotového APK. Při jakékoli chybě skončí s kódem 1.
#   powershell -ExecutionPolicy Bypass -File nastroje\kontrola-apk.ps1 [cesta k apk]
param([string]$Apk)
$ErrorActionPreference = 'Stop'
$projekt = Split-Path -Parent $PSScriptRoot
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$bt = Get-ChildItem (Join-Path $sdk 'build-tools') | Sort-Object { [version]$_.Name } | Select-Object -Last 1 -ExpandProperty FullName
if (-not $Apk) { $Apk = Get-ChildItem (Join-Path $projekt 'vydani') -Filter *.apk | Sort-Object LastWriteTime | Select-Object -Last 1 -ExpandProperty FullName }

$chyby = @(); $ok = @()
# nástroje Androidu neumí diakritiku v cestě -> pracovní kopie
$tmp = Join-Path $env:TEMP 'ypsi-kontrola.apk'
Copy-Item $Apk $tmp -Force

# 1) oprávnění: žádná systémová oprávnění Androidu (hlavně ne internet)
$perm = & "$bt\aapt2.exe" dump permissions $tmp
$sys = $perm | Select-String "uses-permission: name='android\.permission\."
if ($sys) { $chyby += "Aplikace žádá oprávnění: " + (($sys | ForEach-Object { $_.Line }) -join ', ') }
else { $ok += 'Žádná oprávnění Androidu (ani internet)' }

# 2) podpis: musí odpovídat vlastnímu klíči v android-klic
$props = @{}; Get-Content (Join-Path $projekt 'android-klic\keystore.properties') | ForEach-Object { $k, $v = $_ -split '=', 2; $props[$k] = $v }
$ks = Join-Path $projekt 'android-klic\ypsilympiada.keystore'
Copy-Item $ks (Join-Path $env:TEMP 'ypsi.keystore') -Force
$klic = (& "$env:JAVA_HOME\bin\keytool.exe" -list -v -keystore (Join-Path $env:TEMP 'ypsi.keystore') -storepass $props['storePassword'] -alias $props['keyAlias'] 2>$null |
  Select-String 'SHA256:').Line -replace '.*SHA256:\s*', '' -replace ':', ''
$podpis = (& "$bt\apksigner.bat" verify --print-certs $tmp 2>$null | Select-String 'SHA-256 digest:').Line -replace '.*digest:\s*', ''
if (-not $podpis) { $chyby += 'APK není platně podepsané.' }
elseif ($podpis.ToLower() -ne $klic.ToLower()) { $chyby += 'APK je podepsané JINÝM klíčem než android-klic (aktualizace by nešla nainstalovat).' }
else { $ok += 'Podpis odpovídá vlastnímu klíči' }

# 3) verze: nesmí být nižší než minule sestavená
$badging = & "$bt\aapt2.exe" dump badging $tmp
$vc = [int]([regex]"versionCode='(\d+)'").Match(($badging -join "`n")).Groups[1].Value
$vn = ([regex]"versionName='([^']+)'").Match(($badging -join "`n")).Groups[1].Value
$posledni = Join-Path $projekt 'vydani\posledni-versionCode.txt'
$minule = if (Test-Path $posledni) { [int](Get-Content $posledni) } else { 0 }
if ($vc -lt $minule) { $chyby += "versionCode $vc je nižší než minule ($minule) – telefon by aktualizaci odmítl." }
elseif ($vc -eq $minule) { $ok += "Verze $vn (versionCode $vc) – STEJNÁ jako minule; před předáním nové verze do telefonu zvyš versionCode." }
else { $ok += "Verze $vn (versionCode $vc)" }

# 4) obsah: soubory aplikace v APK jsou přesně ty otestované ze složky app
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($tmp)
try {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $vApk = @{}
  foreach ($e in $zip.Entries) {
    if ($e.FullName -like 'assets/public/*' -and $e.Name) {
      $s = $e.Open(); $vApk[$e.FullName.Substring(14)] = [BitConverter]::ToString($sha.ComputeHash($s)); $s.Close()
    }
  }
  $app = Join-Path $projekt 'app'
  $rozdil = @()
  foreach ($f in Get-ChildItem $app -Recurse -File) {
    $rel = $f.FullName.Substring($app.Length + 1) -replace '\\', '/'
    $h = [BitConverter]::ToString($sha.ComputeHash([IO.File]::ReadAllBytes($f.FullName)))
    if (-not $vApk.ContainsKey($rel)) { $rozdil += "chybí $rel" }
    elseif ($vApk[$rel] -ne $h) { $rozdil += "jiný obsah $rel" }
  }
  $navic = $vApk.Keys | Where-Object { -not (Test-Path (Join-Path $app $_)) -and $_ -notin @('cordova.js', 'cordova_plugins.js') }
  if ($rozdil) { $chyby += 'Soubory v APK neodpovídají složce app: ' + ($rozdil -join ', ') + ' (spusť znovu sestav-apk.ps1)' }
  else { $ok += "Všech $((Get-ChildItem $app -Recurse -File).Count) souborů aplikace je v APK beze změny" }
  if ($navic) { $chyby += 'V APK jsou nečekané soubory: ' + ($navic -join ', ') }
} finally { $zip.Dispose() }

# 5) cílová verze Androidu
$min = ([regex]"minSdkVersion:'(\d+)'").Match(($badging -join "`n")).Groups[1].Value
$ok += "Funguje od Androidu API $min, velikost $([math]::Round((Get-Item $Apk).Length / 1MB, 1)) MB"

Write-Host "`nKontrola APK: $(Split-Path -Leaf $Apk)"
$ok | ForEach-Object { Write-Host "  OK  $_" }
$chyby | ForEach-Object { Write-Host "  CHYBA  $_" -ForegroundColor Red }
if ($chyby) { exit 1 }
Set-Content $posledni $vc
Write-Host '  Všechny kontroly prošly.'
