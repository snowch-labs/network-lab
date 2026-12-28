#!/bin/sh
# Puts the trial page together in dist/. Needs Docker, Node and Playwright's Chromium: see README.md.
#   ./build.sh          the page only, from the machine that is already in dist/
#   ./build.sh machine  the guest, its saved state and the page
set -eu
cd "$(dirname "$0")"
repo=$(cd ../.. && pwd) spike=$(cd ../../spike/proxy && pwd) shell=$(cd ../../.work/shared/platform/shell/src && pwd)
mkdir -p dist
if [ "${1:-}" = machine ]; then
  ONLY=stops "$spike/build.sh"
  node "$repo/spike/v86/bench/server.mjs" "$spike/web" 8087 & server=$!
  trap 'kill $server' EXIT
  sleep 1
  (cd "$spike" && node bench/measure.mjs --image stops --clean 1 --up server-stops --save stops)
  node pack.mjs "$spike/web/state-stops.gz" "$repo/site/lessons/machine" dist
fi
cp index.html lesson.css ./*.mjs machine.js NOTICE.txt dist/; cp guest/fix.cfg dist/fix-cfg.txt; rm -f dist/pack.mjs dist/test.mjs
cat "$spike/out/packages-stops.txt" >> dist/NOTICE.txt
# Network Lab's own parts and the shared editor, unchanged
cp "$repo"/site/steps.mjs "$repo"/site/lab.mjs "$repo"/site/progress.mjs "$repo"/site/manuals.mjs "$repo"/site/network-lab.css "$repo"/site/theme.js dist/
mkdir -p dist/shell; cp "$repo"/site/shell/header-controls.mjs "$repo"/site/shell/settings-choice.mjs dist/shell/
cp "$repo"/site/shell/course-parts.css "$shell/editor.mjs" "$shell/editor.css" dist/
cp "$repo"/site/lessons/machine/libv86.js "$repo"/site/lessons/machine/v86.wasm dist/
