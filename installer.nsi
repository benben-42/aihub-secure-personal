Unicode True
!include "MUI2.nsh"
Name "AIHUB Secure"
OutFile "dist/AIHUB-Secure-Setup-0.1.0-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\AIHUB-Secure"
RequestExecutionLevel user
SetCompressor zlib
ShowInstDetails show
ShowUninstDetails show
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
Section "Install"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File /r "dist/win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateDirectory "$SMPROGRAMS\AIHUB Secure"
  CreateShortcut "$SMPROGRAMS\AIHUB Secure\AIHUB Secure.lnk" "$INSTDIR\AIHUB Secure.exe"
  CreateShortcut "$DESKTOP\AIHUB Secure.lnk" "$INSTDIR\AIHUB Secure.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AIHUBSecurePersonal" "DisplayName" "AIHUB Secure"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AIHUBSecurePersonal" "DisplayVersion" "0.1.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AIHUBSecurePersonal" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AIHUBSecurePersonal" "InstallLocation" "$INSTDIR"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AIHUBSecurePersonal" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AIHUBSecurePersonal" "NoRepair" 1
SectionEnd
Section "Uninstall"
  SetShellVarContext current
  StrCmp "$INSTDIR" "$LOCALAPPDATA\Programs\AIHUB-Secure" 0 safe_abort
  Delete "$DESKTOP\AIHUB Secure.lnk"
  Delete "$SMPROGRAMS\AIHUB Secure\AIHUB Secure.lnk"
  RMDir "$SMPROGRAMS\AIHUB Secure"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AIHUBSecurePersonal"
  RMDir /r "$INSTDIR"
  Goto done
safe_abort:
  MessageBox MB_ICONSTOP "Install folder does not match the expected location. Uninstall stopped."
done:
SectionEnd
