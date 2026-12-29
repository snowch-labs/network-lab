sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
apt-get update -qq; export DEBIAN_FRONTEND=noninteractive
apt-cache policy frr bird2 exabgp gobgpd | grep -E '^[a-z]|Candidate'
apt-cache show frr | grep -E 'Arch|Version|Depends|Size'
apt-get install -y -qq --no-install-recommends frr squashfs-tools xz-utils binutils file >/dev/null 2>&1
dpkg -L frr | while read f; do [ -f $f ] && ls -l $f; done | sort -k5 -n -r | head -40
for b in /usr/lib/frr/zebra /usr/lib/frr/bgpd /usr/bin/vtysh; do echo "== $b"; ldd $b; done
ldd /usr/lib/frr/zebra /usr/lib/frr/bgpd /usr/bin/vtysh | awk '/=>/{print $3}' | sort -u | xargs ls -lL
dpkg -s libyang2 | grep Version
