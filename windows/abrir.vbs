' Abre o Mega Hortifruti sem mostrar janela preta. Uso: abrir.vbs caixa | inicio | servidor
Dim a, p : a = "inicio" : If WScript.Arguments.Count > 0 Then a = WScript.Arguments(0)
p = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & p & "\abrir.ps1"" -Tela " & a, 0, False
