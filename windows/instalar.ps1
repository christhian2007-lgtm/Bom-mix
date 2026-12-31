# Instala o Mega Hortifruti para o usuario atual do Windows. Nao precisa de senha de administrador.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$origem = Split-Path -Parent $PSScriptRoot
$base = Join-Path $env:LOCALAPPDATA 'BomMix'; $app = Join-Path $base 'app'; $dados = Join-Path $base 'dados'
function Passo($n, $t) { Write-Host ("[{0}/5] {1}" -f $n, $t) -ForegroundColor Green }
function Serve($exe) { try { $v = & $exe -p 'process.versions.node' 2>$null; if ($v) { return ([version]$v -ge [version]'22.13.0') } } catch { }; return $false }
try {
  Write-Host ''; Write-Host '  Mega Hortifruti - instalacao' -ForegroundColor Green; Write-Host ''
  Passo 1 'Parando a versao anterior, se estiver aberta'
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like "*$app*servidor.js*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  Start-Sleep -Milliseconds 800

  Passo 2 'Copiando os arquivos (os dados da loja sao mantidos)'
  New-Item -ItemType Directory -Force $app, $dados | Out-Null
  foreach ($i in 'public', 'windows', 'ferramentas', 'testes') { $d = Join-Path $app $i; if (Test-Path $d) { Remove-Item $d -Recurse -Force }; Copy-Item (Join-Path $origem $i) $d -Recurse }
  foreach ($i in 'servidor.js', 'sincronia.js', 'seguranca.js', 'impressao.js', 'package.json', 'LEIA-ME.md') { Copy-Item (Join-Path $origem $i) $app -Force }
  $velho = Join-Path $origem 'dados'
  if ((Test-Path (Join-Path $velho 'bommix.db')) -and -not (Test-Path (Join-Path $dados 'bommix.db'))) { Copy-Item (Join-Path $velho '*') $dados -Recurse; Write-Host '      Dados da pasta antiga trazidos.' }

  Passo 3 'Preparando o motor do sistema (Node.js)'
  $node = Join-Path $base 'node\node.exe'
  if (-not (Serve $node)) {
    $c = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($c -and (Serve $c.Source)) { $node = $c.Source }
    else {
      $arq = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'win-arm64' } else { 'win-x64' }
      $v = (Invoke-RestMethod 'https://nodejs.org/dist/index.json' | Where-Object { $_.lts -and ([version]$_.version.TrimStart('v') -ge [version]'22.13.0') } | Select-Object -First 1).version
      if (-not $v) { throw 'Nao encontrei a versao do Node.js.' }
      $nome = "node-$v-$arq"; $zip = Join-Path $env:TEMP "$nome.zip"
      Write-Host "      Baixando $nome de nodejs.org ..."
      $ProgressPreference = 'SilentlyContinue'
      Invoke-WebRequest "https://nodejs.org/dist/$v/$nome.zip" -OutFile $zip -UseBasicParsing
      $soma = ((Invoke-WebRequest "https://nodejs.org/dist/$v/SHASUMS256.txt" -UseBasicParsing).Content -split "`n" | Where-Object { $_ -match [regex]::Escape("$nome.zip") }) -split '\s+' | Select-Object -First 1
      if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $soma) { throw 'O arquivo baixado veio corrompido. Rode de novo.' }
      $tmp = Join-Path $env:TEMP 'bommix-node'; if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
      Expand-Archive $zip $tmp; $dn = Join-Path $base 'node'; if (Test-Path $dn) { Remove-Item $dn -Recurse -Force }
      Move-Item (Join-Path $tmp $nome) $dn; Remove-Item $zip, $tmp -Recurse -Force
      $node = Join-Path $base 'node\node.exe'
    }
  }

  Passo 4 'Procurando o navegador do caixa'
  $nav = $null
  foreach ($e in 'msedge.exe', 'chrome.exe') { foreach ($r in 'HKLM:', 'HKCU:') { if (-not $nav) { $k = Get-ItemProperty "$r\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\$e" -ErrorAction SilentlyContinue; if ($k -and (Test-Path $k.'(default)')) { $nav = $k.'(default)' } } } }
  if (-not $nav) { throw 'Instale o Microsoft Edge ou o Google Chrome e rode de novo.' }
  $rede = (Read-Host '      Quer abrir a gestao tambem no celular, pelo Wi-Fi da loja? (S/N)') -match '^[sS]'
  @{ node = $node; navegador = $nav; rede = $rede } | ConvertTo-Json | Set-Content (Join-Path $base 'instalacao.json') -Encoding UTF8

  Passo 5 'Criando os icones'
  $sh = New-Object -ComObject WScript.Shell; $ws = Join-Path $env:WINDIR 'System32\wscript.exe'; $vbs = Join-Path $app 'windows\abrir.vbs'; $ico = Join-Path $app 'windows\bommix.ico'
  $area = [Environment]::GetFolderPath('Desktop'); $menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Mega Hortifruti'; New-Item -ItemType Directory -Force $menu | Out-Null
  foreach ($p in @(@($area, 'Mega - Caixa', 'caixa'), @($area, 'Mega - Gestão', 'inicio'), @($menu, 'Mega - Caixa', 'caixa'), @($menu, 'Mega - Gestão', 'inicio'), @([Environment]::GetFolderPath('Startup'), 'Mega - Servidor', 'servidor'))) {
    $l = $sh.CreateShortcut((Join-Path $p[0] ($p[1] + '.lnk'))); $l.TargetPath = $ws; $l.Arguments = "`"$vbs`" $($p[2])"; $l.IconLocation = $ico; $l.WorkingDirectory = $app; $l.Save()
  }
  # nome antigo do sistema: tira os atalhos para nao ficarem dois
  foreach ($x in $area, [Environment]::GetFolderPath('Startup')) { Get-ChildItem $x -Filter 'Bom Mix - *.lnk' -ErrorAction SilentlyContinue | Remove-Item }
  Remove-Item (Join-Path ([Environment]::GetFolderPath('Programs')) 'Bom Mix') -Recurse -Force -ErrorAction SilentlyContinue
  $l = $sh.CreateShortcut((Join-Path $area 'Mega - Ligar no celular.lnk')); $l.TargetPath = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'; $l.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $app 'windows\celular.ps1')`""; $l.IconLocation = $ico; $l.Save()
  Write-Host ''; Write-Host '  Pronto! Abrindo o Mega Hortifruti...' -ForegroundColor Green
  Write-Host "  Os dados ficam em $dados"
  Start-Process $ws "`"$vbs`" inicio"
} catch { Write-Host ''; Write-Host ('  Nao deu certo: ' + $_.Exception.Message) -ForegroundColor Red; Write-Host '  Tire uma foto desta tela.' }
Write-Host ''; Read-Host '  Aperte Enter para fechar'
