Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

appDir = fso.GetParentFolderName(WScript.ScriptFullName)
electronExe = fso.BuildPath(appDir, "node_modules\electron\dist\electron.exe")

If Not fso.FileExists(electronExe) Then
  appDir = "D:\Cozy Cat App"
  electronExe = fso.BuildPath(appDir, "node_modules\electron\dist\electron.exe")
End If

If Not fso.FileExists(electronExe) Then
  MsgBox "Electron binary not found. Run 'npm install' in " & appDir & " first.", vbExclamation, "Cozy Cat"
  WScript.Quit 1
End If

shell.CurrentDirectory = appDir
shell.Run """" & electronExe & """ .", 0, False
