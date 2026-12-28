#!/bin/sh
# Compile the network and build the test images into spike/proxy/out (needs Docker; see ../README.md).
set -eu
cd "$(dirname "$0")"
v86=$(cd ../v86 && pwd); mkdir -p out/scn web
compiler=${SCENARIO_COMPILER:-$PWD/../../.work/shared/platform/scenario/bin/scenario.js}
node "$compiler" build scenario/scenario.yaml -o out/scn/proxy-lab
node "$compiler" build balance/scenario.yaml -o out/scn/balance-lab
"$v86/run386.sh" -e ONLY="${ONLY:-}" -v "$v86/guest:/src:ro" -v "$PWD:/proxy" debian:bookworm sh /proxy/guest/build-proxy.sh
m=../../site/lessons/machine
cp $m/libv86.js $m/v86.wasm $m/seabios.bin $m/vgabios.bin web/
cp out/bzImage out/initrd-*.img web/
