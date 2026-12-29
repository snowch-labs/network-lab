sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources; apt-get update -qq; apt-get install -y -qq --no-install-recommends iproute2 iputils-ping procps >/dev/null 2>&1
mkdir /sw-frr; mount -t squashfs -o loop,ro /out/frr-full.sqfs /sw-frr && sh /sw-frr/install.sh
mount -t tmpfs t /run; mkdir -p /run/frr; chown frr:frr /run/frr
sh /f/lab.sh up >/dev/null 2>&1; sleep 6
for p in $(pgrep -o zebra) $(pgrep -n bgpd); do cat /proc/$p/comm; awk '/^[0-9a-f]+-/{n=$1" "$2" "$6} /^Private_Dirty/{if($2>=100)print $2,n}' /proc/$p/smaps | sort -rn; done
vtysh -N leaf1 -c "show memory bgpd" | sort -k4 -n -r | head -5
vtysh -N leaf1 -c "show memory" | grep -vE ': +0 ' | awk '{print}' | sort -t: -k2 | head -400 > /out/memory.txt
