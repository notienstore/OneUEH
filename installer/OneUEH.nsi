; OneUEH v2.0.0 (.NET 10 WPF + WebView2 Hybrid) — NSIS Installer
; Compatible with Tauri v2 v1.1.9 perUser install path ($LOCALAPPDATA\OneUEH)
; and silent auto-update (/S, exit code 0, zero prompts).

Unicode true
SetCompressor /SOLID lzma
SetCompressorDictSize 64

!include "MUI2.nsh"
!include "FileFunc.nsh"

!define APP_NAME "OneUEH"
!ifndef APP_VERSION
  !define APP_VERSION "2.0.0"
!endif
!define EXE_NAME "OneUEH.exe"
!define PUBLISHER "OneUEH"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\OneUEH"
!ifndef PUBLISH_DIR
  !define PUBLISH_DIR "..\publish\win-x64-sc"
!endif
!ifndef OUT_FILE
  !define OUT_FILE "..\publish\OneUEH_${APP_VERSION}_x64-setup.exe"
!endif

Name "${APP_NAME} ${APP_VERSION}"
OutFile "${OUT_FILE}"
InstallDir "$LOCALAPPDATA\OneUEH"
InstallDirRegKey HKCU "${UNINST_KEY}" "InstallLocation"
RequestExecutionLevel user
ShowInstDetails show
ShowUnInstDetails show
BrandingText "OneUEH — Hệ sinh thái số UEH"

; File version info embedded in setup.exe
VIProductVersion "${APP_VERSION}.0"
VIAddVersionKey "ProductName" "${APP_NAME}"
VIAddVersionKey "CompanyName" "${PUBLISHER}"
VIAddVersionKey "FileDescription" "OneUEH Desktop Installer"
VIAddVersionKey "FileVersion" "${APP_VERSION}"
VIAddVersionKey "ProductVersion" "${APP_VERSION}"
VIAddVersionKey "LegalCopyright" "OneUEH"

; Icons
!define MUI_ICON "..\assets\icon.ico"
!define MUI_UNICON "..\assets\icon.ico"
!define MUI_ABORTWARNING

; Interactive pages (all automatically skipped when invoked with /S)
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE_NAME}"
!define MUI_FINISHPAGE_RUN_TEXT "Mở OneUEH ngay"
!insertmacro MUI_PAGE_FINISH

; Uninstaller pages
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "Vietnamese"

Section "OneUEH" SecMain
  SectionIn RO

  SetShellVarContext current
  SetOutPath "$INSTDIR"
  SetOverwrite on

  ; Remove old Tauri executable (case-insensitive NTFS) so the new binary uses OneUEH.exe cleanly.
  ; Note: v1.1.9 auto-updater launches "$LOCALAPPDATA\OneUEH\oneueh.exe" which resolves to OneUEH.exe on NTFS.
  Delete "$INSTDIR\oneueh.exe"

  ; Remove stale resources/adguard files only inside $INSTDIR before deploying fresh v2.0.0 bundle.
  ; User data (%APPDATA%\OneUEH and %LOCALAPPDATA%\vn.edu.oneueh.desktop\webview2) is NEVER touched!
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\wwwroot"

  ; Deploy entire self-contained .NET 10 WPF + WebView2 + React + AdGuard bundle
  File /r "${PUBLISH_DIR}\*.*"

  ; Create/update uninstaller
  WriteUninstaller "$INSTDIR\uninstall.exe"

  ; Update Desktop & Start Menu shortcuts (matching v1.1.9 Tauri locations)
  CreateShortcut "$DESKTOP\OneUEH.lnk" "$INSTDIR\${EXE_NAME}" "" "$INSTDIR\${EXE_NAME}" 0
  CreateShortcut "$SMPROGRAMS\OneUEH.lnk" "$INSTDIR\${EXE_NAME}" "" "$INSTDIR\${EXE_NAME}" 0

  ; Compute installed size in KB
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0

  ; Update Windows Installed Apps registry key (replaces v1.1.9 cleanly with no duplicate)
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "${UNINST_KEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayIcon" "$INSTDIR\${EXE_NAME},0"
  WriteRegStr HKCU "${UNINST_KEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegStr HKCU "${UNINST_KEY}" "QuietUninstallString" '"$INSTDIR\uninstall.exe" /S'
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "EstimatedSize" $0
SectionEnd

Section "Uninstall"
  SetShellVarContext current

  Delete "$DESKTOP\OneUEH.lnk"
  Delete "$SMPROGRAMS\OneUEH.lnk"
  DeleteRegKey HKCU "${UNINST_KEY}"

  ; Remove application binaries (preserve user logins/config in %APPDATA% & WebView2 data dir)
  RMDir /r "$INSTDIR"
SectionEnd
