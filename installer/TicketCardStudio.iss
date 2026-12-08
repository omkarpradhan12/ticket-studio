#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

[Setup]
AppId={{8F3E5D1A-2B4C-49A1-8E67-3C9D4A5E1102}
AppName=Ticket Card Studio
AppVersion={#AppVersion}
AppPublisher=Ticket Card Studio
AppPublisherURL=https://github.com/omkarpradhan12/ticket-studio
AppSupportURL=https://github.com/omkarpradhan12/ticket-studio/releases
AppUpdatesURL=https://github.com/omkarpradhan12/ticket-studio/releases/latest
DefaultDirName={autopf}\Ticket Card Studio
DefaultGroupName=Ticket Card Studio
AllowNoIcons=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
OutputDir=Output
OutputBaseFilename=TicketCardStudio-Setup-v{#AppVersion}
SetupIconFile=..\build\ticket-studio.ico
UninstallDisplayIcon={app}\TicketCardStudio.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
; User saves and WebView2 state live under %LOCALAPPDATA%\TicketCardStudio and are untouched across upgrades.
Source: "..\dist\TicketCardStudio\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Ticket Card Studio"; Filename: "{app}\TicketCardStudio.exe"
Name: "{group}\{cm:UninstallProgram,Ticket Card Studio}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Ticket Card Studio"; Filename: "{app}\TicketCardStudio.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\TicketCardStudio.exe"; Description: "{cm:LaunchProgram,Ticket Card Studio}"; Flags: nowait postinstall skipifsilent
