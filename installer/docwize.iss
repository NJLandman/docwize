; DocWize Windows installer (Inno Setup 6).
; Per user, no admin rights, no file associations, no default-app claim, unsigned.
; Installs to {autopf}\DocWize PDF so it sits next to the old LibreOffice DocWize at {autopf}\DocWize\26.8.0, and uses Start menu and Desktop names that do not overwrite "DocWize" or "DocWize PDF Editor".
; Build: iscc /DStage=<staging folder> /DOutDir=<output folder> docwize.iss  (box: work/installer/stage -> work/installer/release)
; The staging folder holds docwize.exe, WebView2Loader.dll, runtime\ (Java),
; server\docwize.jar and licences\ (every licence notice that ships).

#ifndef Stage
  #define Stage "stage"
#endif
#ifndef OutDir
  #define OutDir "out"
#endif
#define AppVersion "0.2.1"

[Setup]
AppId={{6B0F3E2A-2C1D-4B7E-9D3A-D0C5A1F7E2B4}
AppName=DocWize PDF
AppVersion={#AppVersion}
AppVerName=DocWize PDF {#AppVersion}
AppPublisher=NJ Landman
VersionInfoCompany=NJ Landman
VersionInfoDescription=DocWize setup
VersionInfoVersion={#AppVersion}
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=
DefaultDirName={autopf}\DocWize PDF
DefaultGroupName=DocWize PDF
DisableProgramGroupPage=yes
DisableDirPage=auto
ChangesAssociations=no
ChangesEnvironment=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
SetupIconFile={#Stage}\docwize.ico
UninstallDisplayIcon={app}\docwize.exe
UninstallDisplayName=DocWize PDF
LicenseFile={#Stage}\licences\LICENSE-DocWize-core-MIT.txt
OutputDir={#OutDir}
OutputBaseFilename=DocWize-{#AppVersion}-setup-x64
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: unchecked

[Files]
Source: "{#Stage}\docwize.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Stage}\WebView2Loader.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Stage}\server\*"; DestDir: "{app}\server"; Flags: ignoreversion recursesubdirs
Source: "{#Stage}\runtime\*"; DestDir: "{app}\runtime"; Flags: ignoreversion recursesubdirs
Source: "{#Stage}\licences\*"; DestDir: "{app}\licences"; Flags: ignoreversion recursesubdirs

[Icons]
Name: "{autoprograms}\DocWize PDF"; Filename: "{app}\docwize.exe"
Name: "{autoprograms}\DocWize PDF licences"; Filename: "{app}\licences"
Name: "{autodesktop}\DocWize PDF"; Filename: "{app}\docwize.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\docwize.exe"; Description: "Open DocWize PDF"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}\runtime"
Type: filesandordirs; Name: "{app}\server"
