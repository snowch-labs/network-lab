#!/bin/sh
# Build the offline manual set (HTML manual pages + the kernel's ip-sysctl document) from the
# exact Debian 12 (bookworm, i386) package versions pinned in packages.lock.
#
#   manuals/build.sh              build into manuals/out/ and copy the committed parts into manuals/
#   UPDATE_LOCK=1 manuals/build.sh   re-pin packages.lock to the archive's current versions
#
# Needs Docker. Runs everything inside a debian:bookworm linux/386 container (see stage.sh).
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$HERE/out"
docker info >/dev/null 2>&1 || { echo "build.sh: Docker is not running" >&2; exit 1; }
docker run --rm --platform linux/386 --network host \
  -e HTTPS_PROXY="${HTTPS_PROXY:-}" -e https_proxy="${HTTPS_PROXY:-}" -e http_proxy="${HTTPS_PROXY:-}" \
  -e UPDATE_LOCK="${UPDATE_LOCK:-0}" -e HOST_UID="$(id -u)" -e HOST_GID="$(id -g)" \
  $( [ -f /root/.ccr/ca-bundle.crt ] && echo "-v /root/.ccr/ca-bundle.crt:/etc/ssl/certs/ca-certificates.crt:ro" ) \
  -v "$HERE":/m debian:bookworm sh /m/stage.sh
# The committed copy: pages, index, search data, licences and the original sources.
python3 "$HERE/check.py" --out
for d in pages licences source; do rm -rf "$HERE/$d"; cp -r "$HERE/out/$d" "$HERE/$d"; done
cp "$HERE/out/NOTICE.md" "$HERE/out/LICENCES.md" "$HERE/out/index.json" "$HERE/out/search.json" "$HERE/"
python3 "$HERE/check.py"
du -sh "$HERE/pages" "$HERE/licences" "$HERE/source"
