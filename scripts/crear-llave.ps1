# Crea la llave que firma la app. Se corre una sola vez.
param([string]$Destino = "$PSScriptRoot\..\firma")
$ErrorActionPreference = 'Stop'
$llave = Join-Path $Destino 'timekeeper.jks'
if (Test-Path $llave) { throw "Ya existe $llave. No la reemplaces: sin ella no podrias actualizar la app." }
$keytool = (Get-Command keytool -ErrorAction SilentlyContinue).Source
if (-not $keytool) { $keytool = (Get-ChildItem "$env:ProgramFiles\Java\*\bin\keytool.exe" -ErrorAction SilentlyContinue | Select-Object -Last 1).FullName }
if (-not $keytool) { throw 'No encontre keytool. Instala Java y vuelve a intentar.' }
New-Item -ItemType Directory -Force $Destino | Out-Null
$bytes = New-Object byte[] 24
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$env:TK_CLAVE = -join ($bytes | ForEach-Object { $_.ToString('x2') })
& $keytool -genkeypair -keystore $llave -storetype PKCS12 -alias timekeeper -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Time Keeper' -storepass:env TK_CLAVE
if ($LASTEXITCODE -ne 0) { throw 'keytool no pudo crear la llave.' }
[IO.File]::WriteAllText((Join-Path $Destino 'KEYSTORE_PASSWORD.txt'), $env:TK_CLAVE)
[IO.File]::WriteAllText((Join-Path $Destino 'KEYSTORE_BASE64.txt'), [Convert]::ToBase64String([IO.File]::ReadAllBytes($llave)))
Remove-Item Env:TK_CLAVE
Write-Output "Listo. Copia el contenido de los dos .txt de la carpeta firma a los secretos de GitHub y guarda una copia de la carpeta."
