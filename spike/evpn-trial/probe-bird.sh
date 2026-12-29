sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
for s in bookworm-backports trixie trixie-backports sid; do echo "deb https://deb.debian.org/debian $s main
deb-src https://deb.debian.org/debian $s main"; done > /etc/apt/sources.list.d/more.list
apt-get update -qq 2>&1 | tail -3
apt-get install -y -qq --no-install-recommends dpkg-dev xz-utils >/dev/null 2>&1
apt-cache madison bird2 bird3 frr gobgpd exabgp
cd /tmp; for x in bird2/sid bird3/sid; do apt-get source --download-only $x 2>&1 | tail -1; done; ls -l *.orig*
mkdir s; for t in bird*.orig.tar.*; do tar -xf $t -C s; done; ls s
for d in s/*/; do echo "=== $d"; head -60 $d/NEWS; grep -n -i evpn $d/NEWS; ls $d/proto; grep -rli evpn $d --include=*.[chY] --include=*.sgml | head -20; done
mkdir -p /out/birdsrc; cp bird* /out/birdsrc/ 2>/dev/null
