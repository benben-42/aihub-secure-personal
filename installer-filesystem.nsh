; Use signed integer comparisons for all Win32 attribute values and masks.
; LogicLib '!='/'==' are STRING comparisons, e.g. decimal 16 != "0x10" is true,
; which caused v0.1.2 to reject any existing normal ancestor directory.
!macro DefineCheckFilesystem prefix
Function ${prefix}CheckDir
  StrCpy $CheckError ""
  StrCpy $R0 "$CheckPath"
  System::Call 'kernel32::GetFileAttributesW(w R0) i .r0 ?e'
  Pop $1
  ${If} $0 = -1
    ${If} $1 <> 2
    ${AndIf} $1 <> 3
      StrCpy $CheckError "Cannot safely access directory: $CheckPath (Win32 error $1)"
    ${EndIf}
    Return
  ${EndIf}
  IntOp $1 $0 & 0x410
  ${If} $1 <> 0x10
    StrCpy $CheckError "Not a normal directory (junction, link, or file): $CheckPath (attributes=$0, mask=$1)"
  ${EndIf}
FunctionEnd

Function ${prefix}CheckFile
  StrCpy $CheckError ""
  StrCpy $R0 "$CheckPath"
  System::Call 'kernel32::GetFileAttributesW(w R0) i .r0 ?e'
  Pop $1
  ${If} $0 = -1
    ${If} $1 <> 2
    ${AndIf} $1 <> 3
      StrCpy $CheckError "Cannot safely access file: $CheckPath (Win32 error $1)"
    ${EndIf}
    Return
  ${EndIf}
  IntOp $1 $0 & 0x410
  ${If} $1 <> 0
    StrCpy $CheckError "Not a normal file (junction, link, or directory): $CheckPath (attributes=$0, mask=$1)"
  ${EndIf}
FunctionEnd
!macroend
