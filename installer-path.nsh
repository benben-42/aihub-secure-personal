; Shared by installer, uninstaller and the Windows regression harness.
; CandidatePath and CanonicalPath must be ordinary NSIS variables. INSTDIR has
; implicit NSIS filename sanitation on assignment (e.g. strips extra colons),
; so using it to test raw invalid inputs gave a misleading test result.
!macro DefineCanonicalInstallPath prefix
Function ${prefix}CanonicalizeInstallPath
  StrCpy $CheckError ""
  StrCpy $CanonicalPath ""
  StrCpy $0 "$CandidatePath"
  StrCpy $1 $0 1 1
  StrCpy $2 $0 1 2
  ${If} $1 != ":"
  ${OrIf} $2 != "\"
    StrCpy $CheckError "Choose an absolute path on a local disk, e.g. D:\AIHUB-Secure."
    Return
  ${EndIf}
  ; Check raw path components before normalization so trailing dot/space,
  ; alternate streams and 8.3 aliases cannot disappear during normalization.
  StrCpy $3 3
  StrCpy $5 ""
  ${Do}
    StrCpy $4 $0 1 $3
    ${If} $4 == ":"
    ${OrIf} $4 == "~"
    ${OrIf} $4 == "/"
      StrCpy $CheckError "Avoid alternate stream and short alias syntax. Type the full folder name."
      Return
    ${EndIf}
    ${If} $4 == "\"
    ${OrIf} $4 == ""
      ${If} $5 != "."
      ${AndIf} $5 != ".."
      ${AndIf} $5 != ""
        StrCpy $6 "$5" 1 -1
        ${If} $6 == "."
        ${OrIf} $6 == " "
          StrCpy $CheckError "Folder names must not end with a dot or space."
          Return
        ${EndIf}
      ${EndIf}
      StrCpy $5 ""
    ${Else}
      StrCpy $5 "$5$4"
    ${EndIf}
    ${If} $4 == ""
      ${ExitDo}
    ${EndIf}
    IntOp $3 $3 + 1
  ${Loop}
  ; Windows API works even if the file/parent does not exist. Unlike NSIS's
  ; built-in GetFullPathName, this is pure path resolution.
  StrCpy $1 ""
  System::Call 'kernel32::GetFullPathNameW(w r0, i ${NSIS_MAX_STRLEN}, w .r1, p 0) i .r2'
  ${If} $2 = 0
  ${OrIf} $2 >= ${NSIS_MAX_STRLEN}
    StrCpy $CheckError "Cannot resolve installation path. Choose a valid, shorter folder."
    Return
  ${EndIf}
  StrLen $3 "$1"
  ${If} $3 <> $2
    StrCpy $CheckError "Installation path was not resolved completely. Try a shorter folder."
    Return
  ${EndIf}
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
  StrCpy $4 $1 1 1
  StrCpy $5 $1 1 2
  ${If} $4 != ":"
  ${OrIf} $5 != "\"
    StrCpy $CheckError "Choose an absolute path on a local disk."
    Return
  ${EndIf}
  StrCpy $CanonicalPath "$1"
FunctionEnd
!macroend
