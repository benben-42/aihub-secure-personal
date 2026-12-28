Unicode True
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!include "installer-path.nsh"
!include "installer-filesystem.nsh"

!define REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\AIHUBSecurePersonal"
Name "AIHUB Secure"
OutFile "dist\AIHUB-Secure-Setup-0.1.5-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\AIHUB-Secure"
; NSIS honors a final /D=... override before this fallback.
InstallDirRegKey HKCU "${REGKEY}" "InstallLocation"
RequestExecutionLevel user
SetCompressor zlib
SetOverwrite on
ShowInstDetails show
ShowUninstDetails show
VIProductVersion "0.1.5.0"
VIAddVersionKey /LANG=2052 "ProductName" "AIHUB Secure"
VIAddVersionKey /LANG=2052 "CompanyName" "AIHUB Secure"
VIAddVersionKey /LANG=2052 "FileDescription" "AIHUB Secure Installer"
VIAddVersionKey /LANG=2052 "FileVersion" "0.1.5"
VIAddVersionKey /LANG=2052 "ProductVersion" "0.1.5"
VIAddVersionKey /LANG=2052 "LegalCopyright" "MIT"

Var CheckPath
Var CheckError
Var PreviousDir
Var PreviousVersion
Var CandidatePath
Var CanonicalPath
Var DiagEnabled
Var DiagHandle
Var InstallStage

; Diagnostic output is local and opt-in only. In production it is off.
!macro LogDiagnostic message
  ReadEnvStr $DiagEnabled "AIHUB_INSTALL_DIAGNOSTICS"
  ${If} $DiagEnabled == "1"
    ClearErrors
    FileOpen $DiagHandle "$TEMP\AIHUB-Secure-0.1.5-diagnostic.log" a
    ${IfNot} ${Errors}
      FileSeek $DiagHandle 0 END
      FileWrite $DiagHandle "${message}$\r$\n"
      FileClose $DiagHandle
    ${EndIf}
  ${EndIf}
!macroend
!macro AbortIfCheckError
  ${If} $CheckError != ""
    !insertmacro LogDiagnostic "Validation refused: $CheckError | selected=$INSTDIR"
    SetErrorLevel 41
    MessageBox MB_OK|MB_ICONSTOP "$CheckError" /SD IDOK
    Abort
  ${EndIf}
!macroend
!macro AbortDeleteFailed
  ${If} ${Errors}
    !insertmacro LogDiagnostic "Uninstall failed while removing a bundled file. path=$INSTDIR"
    SetErrorLevel 42
    MessageBox MB_OK|MB_ICONSTOP "Could not remove all application files. Close AIHUB Secure and retry uninstall." /SD IDOK
    Abort
  ${EndIf}
!macroend
!include "install-manifest.generated.nsh"

!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE ValidateTarget
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"

!macro CommonFunctions prefix
; Do not write through symlinks/junctions/reparse points or file/directory collisions.
; An absent path is allowed; other filesystem errors are not.
Function ${prefix}ValidateRoot
  ; Resolve a potentially not-yet-created folder without doing filesystem lookup.
  StrCpy $CandidatePath "$INSTDIR"
  Call ${prefix}CanonicalizeInstallPath
  !insertmacro AbortIfCheckError
  StrCpy $INSTDIR "$CanonicalPath"
  StrCpy $0 "$INSTDIR" 3
  System::Call 'kernel32::GetDriveTypeW(w r0) i .r1'
  ${If} $1 <> 3
    StrCpy $CheckError "Choose a local fixed disk."
    !insertmacro AbortIfCheckError
  ${EndIf}
  ; Never overlap Roaming application data (including if it was relocated to D
  ; using a junction). This remains a distinct storage location.
  StrCpy $2 "$APPDATA\AIHUB-Secure-Personal\"
  StrCpy $3 "$INSTDIR\"
  StrLen $0 $2
  StrCpy $1 $3 $0
  ${If} $1 == $2
    StrCpy $CheckError "Program directory must be separate from application data."
    !insertmacro AbortIfCheckError
  ${EndIf}
  StrLen $0 $3
  StrCpy $1 $2 $0
  ${If} $1 == $3
    StrCpy $CheckError "Program directory must not contain application data."
    !insertmacro AbortIfCheckError
  ${EndIf}
  ; Check the entire directory chain, not only the leaf folder.
  StrCpy $CheckPath "$INSTDIR"
  ${Do}
    Call ${prefix}CheckDir
    !insertmacro AbortIfCheckError
    StrLen $2 "$CheckPath"
    ${GetParent} "$CheckPath" $1
    StrLen $0 "$1"
    ${If} $0 >= $2
      StrCpy $CheckError "Cannot safely determine the parent installation directory."
      !insertmacro AbortIfCheckError
    ${EndIf}
    StrCpy $CheckPath "$1"
  ${LoopWhile} $0 > 3
FunctionEnd
!macroend
!insertmacro DefineCanonicalInstallPath ""
!insertmacro DefineCanonicalInstallPath "un."
!insertmacro DefineCheckFilesystem ""
!insertmacro DefineCheckFilesystem "un."
!insertmacro CommonFunctions ""
!insertmacro CommonFunctions "un."

Function .onInit
  SetShellVarContext current
  ReadRegStr $PreviousDir HKCU "${REGKEY}" "InstallLocation"
  ReadRegStr $PreviousVersion HKCU "${REGKEY}" "DisplayVersion"
FunctionEnd

Function ValidateTarget
  Call ValidateRoot
  ; All current payload paths must be ordinary files/directories or absent.
  !insertmacro CheckPayload ""
  ; Non-empty directories are only accepted as a verified existing installation
  ; for this user. Legacy 0.1.0 can upgrade at its original default location.
  ${If} $INSTDIR == $PreviousDir
    ${If} ${FileExists} "$INSTDIR\AIHUB Secure.exe"
    ${AndIf} ${FileExists} "$INSTDIR\resources\app.asar"
      ${If} ${FileExists} "$INSTDIR\aihub-install.marker"
        Return
      ${ElseIf} $PreviousVersion == "0.1.0"
      ${AndIf} $INSTDIR == "$LOCALAPPDATA\Programs\AIHUB-Secure"
        Return
      ${EndIf}
    ${EndIf}
  ${EndIf}
  ; A new directory or an existing empty directory is safe. No unrelated files
  ; or another install in it may be overwritten.
  StrCpy $R0 "$INSTDIR"
  System::Call 'kernel32::GetFileAttributesW(w R0) i .r0'
  ${If} $0 = -1
    Return
  ${EndIf}
  ClearErrors
  FindFirst $0 $1 "$INSTDIR\*.*"
  ${If} ${Errors}
    StrCpy $CheckError "Cannot verify contents of installation directory."
    !insertmacro AbortIfCheckError
  ${EndIf}
  ${Do}
    ${If} $1 != "."
    ${AndIf} $1 != ".."
      FindClose $0
      StrCpy $CheckError "Choose a new or empty dedicated app directory. Existing files will not be overwritten."
      !insertmacro AbortIfCheckError
    ${EndIf}
    FindNext $0 $1
  ${LoopUntil} ${Errors}
  FindClose $0
  ClearErrors
FunctionEnd

Section "Install"
  SetShellVarContext current
  ; Also validate here: silent mode skips the directory page entirely.
  Call ValidateTarget
  ClearErrors
  StrCpy $InstallStage "create directory"
  SetOutPath "$INSTDIR"
  IfErrors install_failed
  StrCpy $InstallStage "extract payload"
  File /r "dist\win-unpacked\*.*"
  IfErrors install_failed
  StrCpy $InstallStage "write uninstaller"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  IfErrors install_failed
  StrCpy $InstallStage "create marker"
  FileOpen $0 "$INSTDIR\aihub-install.marker" w
  IfErrors install_failed
  FileWrite $0 "AIHUB Secure Personal 0.1.5$\r$\n"
  FileClose $0
  IfErrors install_failed
  StrCpy $InstallStage "create shortcuts"
  CreateDirectory "$SMPROGRAMS\AIHUB Secure"
  CreateShortcut "$SMPROGRAMS\AIHUB Secure\AIHUB Secure.lnk" "$INSTDIR\AIHUB Secure.exe"
  CreateShortcut "$DESKTOP\AIHUB Secure.lnk" "$INSTDIR\AIHUB Secure.exe"
  IfErrors install_failed
  StrCpy $InstallStage "update registry"
  WriteRegStr HKCU "${REGKEY}" "DisplayName" "AIHUB Secure"
  WriteRegStr HKCU "${REGKEY}" "DisplayVersion" "0.1.5"
  WriteRegStr HKCU "${REGKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${REGKEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegStr HKCU "${REGKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${REGKEY}" "DisplayIcon" "$INSTDIR\AIHUB Secure.exe"
  WriteRegDWORD HKCU "${REGKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${REGKEY}" "NoRepair" 1
  IfErrors install_failed
  ; An existing installation in another directory is not removed. This prevents
  ; data loss and lets the migration script preserve it as a recoverable backup.
  SetErrorLevel 0
  Goto install_done
install_failed:
  !insertmacro LogDiagnostic "Install failed: stage=$InstallStage | selected=$INSTDIR"
  SetErrorLevel 50
  MessageBox MB_OK|MB_ICONSTOP "Installation did not complete. Close AIHUB Secure, check folder access and try again. No application data was intentionally deleted." /SD IDOK
  Abort
install_done:
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Call un.ValidateRoot
  !insertmacro CheckPayload "un."
  ReadRegStr $PreviousDir HKCU "${REGKEY}" "InstallLocation"
  ${If} $INSTDIR != $PreviousDir
  ${OrIfNot} ${FileExists} "$INSTDIR\aihub-install.marker"
    StrCpy $CheckError "Uninstall refused: this is not the current registered AIHUB Secure installation."
    !insertmacro AbortIfCheckError
  ${EndIf}
  ; Delete only known build-time payload files. Never recursive-delete any
  ; user-selected installation dir. Unknown files and data are retained.
  SetOutPath "$TEMP"
  ClearErrors
  !insertmacro DeletePayload
  RMDir "$INSTDIR"
  Delete "$DESKTOP\AIHUB Secure.lnk"
  Delete "$SMPROGRAMS\AIHUB Secure\AIHUB Secure.lnk"
  RMDir "$SMPROGRAMS\AIHUB Secure"
  DeleteRegKey HKCU "${REGKEY}"
SectionEnd
