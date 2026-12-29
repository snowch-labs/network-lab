sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources; apt-get update -qq; apt-get install -y -qq --no-install-recommends iproute2 iputils-ping procps libreadline8 tcpdump >/dev/null 2>&1
mount -t tmpfs t /run; export BIRD=/out/bird-2.20.1/bird BIRDC=/out/bird-2.20.1/birdcl
sh /f/birdlab.sh 2>&1 | grep -v disable_ipv6; sh /f/birdcheck.sh; sh /f/birdmove.sh
for p in $(pgrep -x bird); do echo "$(cat /proc/$p/comm) $(awk '/^Pss:|^Private_Dirty|^Pss_Anon/{printf "%s %s ",$1,$2}' /proc/$p/smaps_rollup)"; done
