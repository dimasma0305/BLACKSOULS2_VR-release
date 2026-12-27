# Linux x64 and Steam Deck preview

Extract the archive on a Linux filesystem that preserves symlinks and executable permissions. Run `./play.sh "/path/to/BLACK SOULS II"`. The original game stays in place. Steam Deck owners can add play.sh as a non-Steam game in Desktop Mode and use a keyboard and mouse layout. Leave Steam's compatibility override off for this Linux launcher.

The game window uses bundled Chromium. The existing Windows data service still needs Wine, winepath and .NET Framework support. It puts saves and settings under `$XDG_DATA_HOME/blacksouls-vr/saves` or `~/.local/share/blacksouls-vr/saves`. The default service port is 18373. Set SOULS_SERVICE_PORT to change it. Set SOULS_GAME for a non-default install, SOULS_RTP for the optional RTP directory, SOULS_LANG for en, ru, ja, ko or zh, SOULS_PAGE=editor for the rule editor or SOULS_MAP_RULES=0 to disable map rules.

If another process is already running the local game service, set SOULS_PORT to its port to skip Wine startup and use that service's saves and settings. Close the window before stopping the service. The game requests WebGPU on supported hardware and falls back to WebGL 2. Set SOULS_RENDERER=webgl to force WebGL 2. Full SteamOS gameplay and controllers have yet to be verified. Use the Windows browser path for WebXR.
