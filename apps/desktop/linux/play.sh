#!/usr/bin/env bash
set -euo pipefail
here=$(cd -- "$(dirname -- "$0")" && pwd)
export SOULS_LANG="${SOULS_LANG:-en}" SOULS_PAGE="${SOULS_PAGE:-game}"
launch() { (cd "$here/SoulsDesktop/bin" && ./launcher); }
# A caller that already owns the game server also owns its lifetime.
if [[ -n "${SOULS_PORT:-}" ]]; then launch; exit; fi
game=${1:-${SOULS_GAME:-"$HOME/.local/share/Steam/steamapps/common/BLACK SOULS II"}}
if [[ ! -d "$game" ]]; then echo 'Pass the original game directory to play.sh or set SOULS_GAME.' >&2; exit 2; fi
for cmd in wine winepath; do
  command -v "$cmd" >/dev/null || { echo 'The Windows data service needs Wine with .NET Framework support and winepath.' >&2; exit 2; }
done
data=${XDG_DATA_HOME:-"$HOME/.local/share"}/blacksouls-vr
mkdir -p "$data/saves"
export WINEPREFIX=${WINEPREFIX:-"$data/service-prefix"}
export SOULS_PORT=${SOULS_SERVICE_PORT:-18373}
dir=$(mktemp -d)
ready="$dir/ready"
rtp=''
if [[ -n "${SOULS_RTP:-}" ]]; then rtp=$(winepath -w "$SOULS_RTP"); fi
gamepath=$(winepath -w "$(cd "$game" && pwd)")
savepath=$(winepath -w "$data/saves")
flag=$(winepath -w "$ready")
wine "$here/SoulsServer.exe" "$SOULS_PORT" "$gamepath" "$savepath" "$rtp" "$flag" &
service=$!
close_service() {
  rm -f -- "$ready"
  for ((i=0;i<50;i++)); do
    if ! kill -0 "$service" 2>/dev/null; then break; fi
    sleep 0.1
  done
  if kill -0 "$service" 2>/dev/null; then kill "$service"; fi
  wait "$service" || true
  rm -f -- "$ready"
  rmdir -- "$dir"
}
trap close_service EXIT
for ((i=0;i<600;i++)); do
  if [[ -s "$ready" ]]; then launch; exit; fi
  if ! kill -0 "$service" 2>/dev/null; then break; fi
  sleep 0.1
done
echo 'Game service did not start. Check Wine, the original game path and the local port.' >&2
exit 1
