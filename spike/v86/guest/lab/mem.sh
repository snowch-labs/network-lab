#!/bin/sh
# Report guest memory use and the resident size of each BIRD process.
free -m | sed -n 1,2p
echo "BIRD_RSS_KB=$(ps -o rss= -C bird | awk '{s+=$1} END {print s}') over $(pgrep -c bird) processes"
