# Cria um endereco HTTPS temporario e gratuito para abrir o Mega Hortifruti no celular (tunel rapido da Cloudflare, sem conta).
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$base = Join-Path $env:LOCALAPPDATA 'BomMix'; $app = Join-Path $base 'app'; $dados = Join-Path $base 'dados'
$exe = Join-Path $base 'cloudflared.exe'; $log = Join-Path $base 'tunel.log'; $ficha = Join-Path $dados 'endereco.txt'; $t = $null
try {
  Write-Host ''; Write-Host '  Mega Hortifruti no celular - endereco temporario' -ForegroundColor Green; Write-Host ''
  if (-not (Test-Path (Join-Path $base 'instalacao.json'))) { throw 'Instale primeiro com o arquivo Instalar Mega.bat.' }
  Write-Host '  Ligando o servidor da loja...'
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $app 'windows\abrir.ps1') -Tela servidor
  $s = Invoke-RestMethod 'http://localhost:3737/api/situacao' -TimeoutSec 5
  if (-not $s.ok) { throw 'O servidor nao respondeu.' }

  if (-not (Test-Path $exe)) {
    Write-Host '  Baixando o conector oficial da Cloudflare (so na primeira vez)...'
    $r = Invoke-RestMethod 'https://api.github.com/repos/cloudflare/cloudflared/releases/latest' -Headers @{ 'User-Agent' = 'BomMix' }
    $a = $r.assets | Where-Object { $_.name -eq 'cloudflared-windows-amd64.exe' } | Select-Object -First 1
    if (-not $a -or $a.digest -notlike 'sha256:*') { throw 'Nao consegui conferir o arquivo da Cloudflare.' }
    $ProgressPreference = 'SilentlyContinue'; $novo = "$exe.novo"
    Invoke-WebRequest $a.browser_download_url -OutFile $novo -UseBasicParsing
    if ((Get-FileHash $novo -Algorithm SHA256).Hash -ne $a.digest.Substring(7)) { Remove-Item $novo -Force; throw 'O arquivo veio corrompido. Rode de novo.' }
    Move-Item $novo $exe -Force
  }

  Write-Host '  Pedindo o endereco...'
  Remove-Item $ficha, $log -Force -ErrorAction SilentlyContinue
  $t = Start-Process $exe @('tunnel', '--no-autoupdate', '--url', 'http://localhost:3737') -NoNewWindow -PassThru -RedirectStandardError $log -RedirectStandardOutput "$log.saida"
  $nome = $null
  for ($i = 0; $i -lt 60 -and -not $nome -and -not $t.HasExited; $i++) {
    Start-Sleep -Seconds 1
    $m = [regex]::Matches([string](Get-Content $log -Raw -ErrorAction SilentlyContinue), 'https://([a-z0-9-]+\.trycloudflare\.com)') | Where-Object { $_.Groups[1].Value -ne 'api.trycloudflare.com' } | Select-Object -First 1
    if ($m) { $nome = $m.Groups[1].Value }
  }
  if (-not $nome) { throw "A Cloudflare nao deu o endereco. Veja $log" }
  [IO.File]::WriteAllText($ficha, $nome)
  $url = "https://$nome"; Set-Clipboard $url
  Write-Host ''; Write-Host "  $url" -ForegroundColor Yellow; Write-Host ''
  Write-Host '  O endereco ja foi copiado. Cole no WhatsApp Web e mande so para voce.'
  Write-Host '  Pode levar um minuto para abrir no celular.'
  Write-Host '  Deixe esta janela aberta. Para desligar, aperte Ctrl+C ou feche a janela.'
  Write-Host '  Na proxima vez o endereco sera outro.'
  while (-not $t.HasExited) { Start-Sleep -Seconds 2 }
  throw 'A ligacao caiu. Abra este arquivo de novo.'
} catch { Write-Host ''; Write-Host ('  ' + $_.Exception.Message) -ForegroundColor Red }
finally {
  if ($t -and -not $t.HasExited) { Stop-Process -Id $t.Id -Force }
  Remove-Item $ficha -Force -ErrorAction SilentlyContinue
}
Write-Host ''; Read-Host '  Aperte Enter para fechar'
