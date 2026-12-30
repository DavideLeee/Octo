#ifndef MyAppVersion
  #define MyAppVersion "0.9.26"
#endif

[Setup]
AppId={{8E74A2E2-4C6B-4E19-9D7D-1B9E880F3A71}
AppName=Octo
AppVersion={#MyAppVersion}
AppVerName=Octo {#MyAppVersion}
AppPublisher=Octo (octodesk.cn)
AppPublisherURL=https://octodesk.cn
AppSupportURL=https://octodesk.cn/docs
DefaultDirName={localappdata}\Programs\Octo
DefaultGroupName=Octo
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
LicenseFile=..\mac\installer\license.txt
SetupIconFile=octo.ico
UninstallDisplayIcon={app}\Octo.exe
OutputDir=..\dist
OutputBaseFilename=Octo-{#MyAppVersion}-windows-setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Messages]
WelcomeLabel1=Welcome to Octo {#MyAppVersion} Setup
WelcomeLabel2=This wizard will install Octo on your computer with an embedded Node.js runtime — no manual dependency setup required.%n%nOne Creator. Thousandfold Output.%n%nClick Next to review the license agreement and continue.
LicenseLabel3=Please read the license agreement below. Select "I accept the agreement" and click Next to continue.
FinishedHeadingLabel=Octo {#MyAppVersion} is ready
FinishedLabel=Octo has been installed on your computer. You can launch it from the Desktop shortcut or Start Menu.

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut (创建桌面快捷方式)"; GroupDescription: "Additional icons:"

[Files]
Source: "..\dist\win-stage\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Octo"; Filename: "{app}\Octo.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\Octo"; Filename: "{app}\Octo.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\Octo.exe"; Description: "Launch Octo now (立即启动 Octo)"; Flags: nowait postinstall skipifsilent
