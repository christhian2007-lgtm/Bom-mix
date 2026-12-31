# Liga o servidor da loja, se estiver parado, e abre a janela do programa.
param([ValidateSet('caixa', 'inicio', 'servidor')][string]$Tela = 'inicio')
$base = Join-Path $env:LOCALAPPDATA 'BomMix'; $app = Join-Path $base 'app'; $url = 'http://localhost:3737'
$c = Get-Content (Join-Path $base 'instalacao.json') -Raw -Encoding UTF8 | ConvertFrom-Json
function Ligado { try { (Invoke-RestMethod "$url/api/situacao" -TimeoutSec 2).ok -eq $true } catch { $false } }
if (-not (Ligado)) {
  $env:BOMMIX_DADOS = Join-Path $base 'dados'
  $arg = @("`"$(Join-Path $app 'servidor.js')`""); if ($c.rede) { $arg += '--rede' }
  Start-Process $c.node $arg -WorkingDirectory $app -WindowStyle Hidden -RedirectStandardOutput (Join-Path $base 'servidor.log') -RedirectStandardError (Join-Path $base 'erros.log')
  for ($i = 0; $i -lt 40 -and -not (Ligado); $i++) { Start-Sleep -Milliseconds 500 }
}
if ($Tela -eq 'servidor') { exit }
if (-not (Ligado)) { Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.MessageBox]::Show("O Mega Hortifruti nao ligou. Veja o arquivo $(Join-Path $base 'erros.log')", 'Mega Hortifruti'); exit 1 }
Start-Process $c.navegador @("--app=$url/#$Tela", "--user-data-dir=`"$(Join-Path $base 'janela')`"", '--kiosk-printing', '--no-first-run', '--no-default-browser-check', '--start-maximized')
