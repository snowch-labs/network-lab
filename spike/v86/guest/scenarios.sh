#!/bin/sh
# Compile every scenario in the course's scenarios/ folder into scn/ beside this script.
# build-min.sh copies scn/ into the guest as /root/scn, where lab-up finds each network.
# Needs Node and the shared scenario compiler at the commit the course pins (see "Verify locally"
# in the README): .work/shared/platform/scenario, with `npm install` run there once.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../../.." && pwd)
compiler=${SCENARIO_COMPILER:-$repo/.work/shared/platform/scenario/bin/scenario.js}
rm -rf "$here/scn"
mkdir -p "$here/scn"
for yaml in "$repo"/scenarios/*/scenario.yaml; do
  name=$(basename "$(dirname "$yaml")")
  node "$compiler" build "$yaml" -o "$here/scn/$name" >/dev/null
done
echo "compiled $(ls "$here/scn" | wc -l) scenarios into $here/scn"
