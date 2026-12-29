Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = dir
If shell.Run("cmd /d /c where node >nul 2>nul", 0, True) <> 0 Then
  MsgBox "The portable edition requires Node.js 22.18 or newer. Get the Windows setup.exe from octodesk.cn for the bundled version.", 48, "Octo"
  WScript.Quit 1
End If
rc = shell.Run("cmd /d /c Octo.cmd", 0, False)
