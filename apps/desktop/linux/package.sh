#!/usr/bin/env bash
# Run from apps/desktop after build:linux. Stage only the playable host.
set -euo pipefail
cd "$(dirname -- "$0")/.."
root=$(mktemp -d)
host="$root/SoulsDesktop"
archive=artifacts/stable-linux-x64-SoulsDesktop.tar.zst
if command -v zstd >/dev/null; then
  tar --zstd -xf "$archive" -C "$root"
else
  python3 -m tarfile -e "$archive" "$root"  # Python 3.14+ supports zstd
fi
test -s "$host/bin/libcef.so"
test -x "$host/bin/launcher"
grep -q '"defaultRenderer":"cef"' "$host/Resources/build.json"
cp linux/play.sh linux/README.md "$root/"
chmod +x "$root/play.sh"
cp ../launcher/dist/SoulsServer.exe "$root/"
cp -R ../client/dist "$root/app"
test -s "$root/app/index.html"
test ! -e "$root/app/saves"
test ! -e "$root/app/local-assets"
cp node_modules/electrobun/LICENSE "$root/LICENSE.electrobun"
cp ../../LICENSE "$root/"
cp ../engine/upstream.json "$root/engine-upstream.json"
curl -fsSL https://raw.githubusercontent.com/chromiumembedded/cef/47dbc1d/LICENSE.txt -o "$root/LICENSE.cef"
echo "058c3827ffb827ff3edda471ae7e1bb1d1aa5931985f0126043ccd33409e792f  $root/LICENSE.cef" | sha256sum -c -
out=artifacts/SoulsDesktop-linux-x64.tar.gz
tar -C "$root" -cf - SoulsDesktop app SoulsServer.exe play.sh README.md LICENSE LICENSE.cef LICENSE.electrobun engine-upstream.json | gzip -1 > "$out"
sha256sum "$out" > "$out.sha256"
echo "Staged in $root"
