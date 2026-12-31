# Mega Hortifruti: lista impressoras e envia bytes prontos (ESC/POS ou ZPL) pela fila do Windows, usando o driver ja instalado.
param([switch]$Listar, [string]$Impressora, [string]$Arquivo)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
if ($Listar) {
  $l = @(Get-CimInstance Win32_Printer | ForEach-Object { [pscustomobject]@{ Name = $_.Name; Situacao = $(if ($_.WorkOffline -or $_.PrinterStatus -eq 7) { 'desligada' } else { 'pronta' }) } })
  ConvertTo-Json -InputObject $l -Compress; exit 0
}
$p = Get-CimInstance Win32_Printer | Where-Object { $_.Name -eq $Impressora } | Select-Object -First 1
if (-not $p) { [Console]::Error.WriteLine('Impressora nao encontrada no Windows.'); exit 2 }
if ($p.WorkOffline -or $p.PrinterStatus -eq 7) { [Console]::Error.WriteLine('Impressora desligada ou sem conexao.'); exit 3 }
if ($p.DetectedErrorState -eq 4) { [Console]::Error.WriteLine('Impressora sem papel.'); exit 4 }
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class BomMixRaw {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public class DOC { public string Nome; public string Saida; public string Tipo; }
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool OpenPrinterW(string n, out IntPtr h, IntPtr d);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool ClosePrinter(IntPtr h);
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)] static extern int StartDocPrinterW(IntPtr h, int nivel, [In] DOC d);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool EndDocPrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool StartPagePrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool EndPagePrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool WritePrinter(IntPtr h, byte[] b, int n, out int escrito);
  static void Falha(string onde) { throw new Exception(onde + " (codigo " + Marshal.GetLastWin32Error() + ")"); }
  public static void Enviar(string nome, byte[] b) {
    IntPtr h; if (!OpenPrinterW(nome, out h, IntPtr.Zero)) Falha("Nao abriu a impressora");
    try { var d = new DOC { Nome = "Mega Hortifruti", Saida = null, Tipo = "RAW" }; if (StartDocPrinterW(h, 1, d) == 0) Falha("Nao iniciou a impressao");
      try { if (!StartPagePrinter(h)) Falha("Nao iniciou a pagina"); int n; if (!WritePrinter(h, b, b.Length, out n) || n != b.Length) Falha("Nao enviou tudo"); EndPagePrinter(h); } finally { EndDocPrinter(h); }
    } finally { ClosePrinter(h); }
  }
}
'@
try { [BomMixRaw]::Enviar($Impressora, [IO.File]::ReadAllBytes($Arquivo)) } catch { [Console]::Error.WriteLine($_.Exception.InnerException.Message); exit 5 }
