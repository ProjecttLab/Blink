#define AppVersion GetFileVersion("publish\BlinkDesktop.exe")
[Setup]
AppId={{FE06C92B-F62D-4481-B836-F030ADCAF1D1}
AppName=Blink Desktop
AppVersion={#AppVersion}
AppPublisher=ProjecttLab
AppPublisherURL=https://github.com/ProjecttLab/Blink
AppUpdatesURL=https://github.com/ProjecttLab/Blink/releases
DefaultDirName={localappdata}\Programs\ProjecttLab\BlinkDesktop
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
DisableProgramGroupPage=yes
DisableWelcomePage=no
WizardStyle=modern
SetupIconFile=..\reader\icons\Blink.ico
UninstallDisplayIcon={app}\BlinkDesktop.exe
OutputDir=dist
OutputBaseFilename=Blink-Setup
Compression=lzma2/fast
SolidCompression=yes
CloseApplications=yes
RestartApplications=no
[Tasks]
Name: desktopicon; Description: "Create a desktop shortcut"; Flags: unchecked
Name: login; Description: "Start Blink Desktop in the tray when I sign in to Windows"; Flags: unchecked
[Files]
Source: "publish\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{userprograms}\Blink Desktop"; Filename: "{app}\BlinkDesktop.exe"
Name: "{userdesktop}\Blink Desktop"; Filename: "{app}\BlinkDesktop.exe"; Tasks: desktopicon
Name: "{userstartup}\Blink Desktop"; Filename: "{app}\BlinkDesktop.exe"; Parameters: "--tray"; Tasks: login
[Run]
Filename: "{app}\BlinkDesktop.exe"; Description: "Launch Blink Desktop"; Flags: nowait postinstall skipifsilent
[UninstallDelete]
Type: files; Name: "{localappdata}\ProjecttLab\BlinkDesktop\accounts.dat"
Type: files; Name: "{localappdata}\ProjecttLab\BlinkDesktop\accounts.dat.tmp"
Type: filesandordirs; Name: "{localappdata}\ProjecttLab\BlinkDesktop\WebView"
Type: filesandordirs; Name: "{localappdata}\ProjecttLab\BlinkDesktop\Updates"
Type: files; Name: "{localappdata}\ProjecttLab\BlinkDesktop\alerts.dat"
Type: files; Name: "{localappdata}\ProjecttLab\BlinkDesktop\alerts.dat.tmp"
