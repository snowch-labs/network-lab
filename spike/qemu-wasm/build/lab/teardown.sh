#!/bin/sh
for i in $(seq 1 ${1:-6}); do ip netns pids r$i 2>/dev/null | xargs -r kill; done
sleep 0.5
for i in $(seq 1 ${1:-6}); do ip netns del r$i 2>/dev/null; done
rm -rf /run/bird-r*
echo TORN
