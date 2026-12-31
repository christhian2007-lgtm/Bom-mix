# Remove o programa e os icones. Os dados da loja ficam guardados.
$base = Join-Path $env:LOCALAPPDATA 'BomMix'; $app = Join-Path $base 'app'
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like "*$app*servidor.js*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Start-Sleep 1
foreach ($p in [Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Startup')) { Get-ChildItem -Include 'Mega - *.lnk', 'Bom Mix - *.lnk' -Path (Join-Path $p '*') -ErrorAction SilentlyContinue | Remove-Item }
foreach ($m in 'Mega Hortifruti', 'Bom Mix') { Remove-Item (Join-Path ([Environment]::GetFolderPath('Programs')) $m) -Recurse -Force -ErrorAction SilentlyContinue }
foreach ($i in 'app', 'node', 'janela') { Remove-Item (Join-Path $base $i) -Recurse -Force -ErrorAction SilentlyContinue }
Write-Host "Programa removido. Os dados da loja continuam em $(Join-Path $base 'dados')"; Read-Host 'Aperte Enter para fechar'
