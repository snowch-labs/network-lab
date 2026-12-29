sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources; apt-get update -qq; apt-get install -y -qq --no-install-recommends iproute2 iputils-ping procps >/dev/null 2>&1
mkdir /sw-frr; mount -t squashfs -o loop,ro /out/frr-full.sqfs /sw-frr && sh /sw-frr/install.sh
mount -t tmpfs t /run; mkdir -p /run/frr; chown frr:frr /run/frr
sh /f/lab.sh up; sh /f/check.sh; sh /f/move.sh
for p in $(pgrep 'zebra|bgpd'); do echo "$(cat /proc/$p/comm) $(awk '/^Pss:|^Private_Dirty|^Pss_Anon/{printf "%s %s ",$1,$2}' /proc/$p/smaps_rollup)"; done
cat /tmp/*.log
