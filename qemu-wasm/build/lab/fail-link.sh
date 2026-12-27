#!/bin/sh
# Cut the r1<->r2 link and time how long until r1 reroutes to 10.2.0.0/24 the long way round.
N=${1:-6}
before=$(ip -n r1 route get 10.2.0.1 | head -1)
t0=$(date +%s%N)
ip -n r1 link set r1-r2 down
while ip -n r1 route get 10.2.0.1 2>/dev/null | grep -q r1-r2 || ! ip -n r1 route get 10.2.0.1 >/dev/null 2>&1; do sleep 0.05; done
t1=$(date +%s%N)
echo "BEFORE: $before"; echo "AFTER:  $(ip -n r1 route get 10.2.0.1 | head -1)"
echo "RECONVERGE_MS=$(( (t1 - t0) / 1000000 ))"
