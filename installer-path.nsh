; Shared by installer and uninstall and the Windows regression test harness.
; This uses the Win32 kernel API (pure path resolution); the NSIS instruction
; GetFullPathName is unsuitable because it clears the output for missing parents.
!macro DefineCanonicalInstallPath prefix
Function ${prefix}CanonicalizeInstallPath
  StrCpy $CheckError ""
  StrCpy $0 "$INSTDIR"
  StrCpy $1 $0 1 1
  StrCpy $2 $0 1 2
  ${If} $1 != ":"
  ${OrIf} $2 != "\"
    StrCpy $CheckError "Choose an absolute path on a local disk, e.g. D:\AIHUB-Secure."
    Return
  ${EndIf}
  ; The source is passed via a register, not inserted in the System call string.
  ; Microsoft documents that this native API works even if the file/parent does
  ; not exist. Return value is chars copied (without NUL) or required capacity.
  StrCpy $1 ""
  System::Call 'kernel32::GetFullPathNameW(w r0, i ${NSIS_MAX_STRLEN}, w .r1, p 0) i .r2'
  ${If} $2 == 0
  ${OrIf} $2 >= ${NSIS_MAX_STRLEN}
    StrCpy $CheckError "Cannot resolve installation path. Choose a valid, shorter folder."
    Return
  ${EndIf}
  StrLen $3 "$1"
  ${If} $3 != $2
    StrCpy $CheckError "Installation path was not resolved completely. Try a shorter folder."
    Return
  ${EndIf}
  ; Normalize trailing separators, preserving a drive root for the rejection.
  ${Do}
    StrLen $3 "$1"
    ${If} $3 <= 3
      ${ExitDo}
    ${EndIf}
    StrCpy $4 "$1" 1 -1
    ${If} $4 != "\"
      ${ExitDo}
    ${EndIf}
    StrCpy $1 "$1" -1
  ${Loop}
  StrLen $3 "$1"
  ${If} $3 <= 3
    StrCpy $CheckError "Do not install to a drive root. Choose a dedicated subfolder."
    Return
  ${EndIf}
  ; Defense in depth: verify the normalized DOS path and reject alias syntax,
  ; including alternate streams and 8.3 short alias names. Interior spaces in
  ; normal directory names (e.g. Program Files) and Unicode are accepted.
  StrCpy $4 $1 1 1
  StrCpy $5 $1 1 2
  ${If} $4 != ":"
  ${OrIf} $5 != "\"
    StrCpy $CheckError "Choose an absolute path on a local disk."
    Return
  ${EndIf}
  StrCpy $3 3
  StrCpy $5 "\"
  ${Do}
    StrCpy $4 $1 1 $3
    ${If} $4 == ":"
    ${OrIf} $4 == "~"
      StrCpy $CheckError "Avoid alternate stream and short alias syntax. Type the full folder name."
      Return
    ${EndIf}
    ${If} $4 == "\"
    ${OrIf} $4 == ""
      ${If} $5 == "."
      ${OrIf} $5 == " "
        StrCpy $CheckError "Folder names must not end with a dot or space."
        Return
      ${EndIf}
    ${EndIf}
    ${If} $4 == ""
      ${ExitDo}
    ${EndIf}
    StrCpy $5 $4
    IntOp $3 $3 + 1
  ${Loop}
  ; Never replace the user's path with an empty/error result.
  StrCpy $INSTDIR "$1"
FunctionEnd
!macroend
