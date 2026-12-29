# Runs inside debian:bookworm (linux/386), started by build.sh. /m is the manuals directory.
set -eu
M=/m; O=$M/out; W=$O/work; C=$O/cache
export DEBIAN_FRONTEND=noninteractive
sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
sed -i "s#^Types: deb\$#Types: deb deb-src#" /etc/apt/sources.list.d/debian.sources
apt-get update -qq
apt-get install -y -qq --no-install-recommends mandoc python3-docutils dpkg-dev xz-utils >/dev/null
rm -rf "$W"; mkdir -p "$W/deb" "$W/x" "$W/src" "$C"

if [ "$UPDATE_LOCK" = 1 ]; then
  # Pin the archive's current versions. Binary sha256 from the signed Packages index.
  {
    echo "# kind package version sha256 (written by UPDATE_LOCK=1 build.sh; checked on every build)"
    for p in iproute2 iputils-ping iputils-tracepath traceroute tcpdump libpcap0.8 util-linux procps nftables bird2 iperf3 ethtool dnsmasq-base unbound bind9-dnsutils isc-dhcp-client netcat-openbsd wireguard-tools openssh-client keepalived curl openssl nginx tinyproxy-bin bpftool manpages linux-image-686; do
      v=$(apt-cache policy $p | awk '/Candidate:/ {print $2}')
      real=$p; [ $p = linux-image-686 ] && real=$(apt-cache depends linux-image-686 | awk '/Depends: linux-image-/ {print $2; exit}')
      v=$(apt-cache policy $real | awk '/Candidate:/ {print $2}')
      s=$(apt-cache show "$real=$v" | awk '/^SHA256:/ {print $2; exit}')
      echo "bin $real $v $s"
    done
    for s in iproute2 iputils traceroute tcpdump libpcap util-linux procps nftables bird2 iperf3 ethtool dnsmasq unbound bind9 isc-dhcp netcat-openbsd wireguard openssh keepalived curl openssl nginx tinyproxy manpages linux; do
      v=$(apt-cache showsrc $s | awk '/^Version:/ {print $2}' | sort -V | tail -1)
      d=$(apt-cache showsrc $s | awk -v v="$v" '/^Package:/ {ok=0} $1=="Version:" && $2==v {ok=1} ok && /^Checksums-Sha256:/ {f=1; next} ok && f && /\.dsc$/ {print $1; exit}')
      echo "src $s $v $d"
    done
  } > $M/packages.lock
fi

# Binary packages: download the pinned version and check its sha256.
cd "$W/deb"
grep '^bin ' $M/packages.lock | while read k p v s; do
  case $p in linux-image-*) continue;; esac
  apt-get download -qq "$p=$v"
  f=$(ls ${p}_*.deb); echo "$s  $f" | sha256sum -c --quiet
  mkdir -p "$W/x/$p"; dpkg-deb -x "$f" "$W/x/$p"
done
# Source packages: the corresponding source of every page (apt checks the .dsc against the signed Sources index).
cd "$W/src"
grep '^src ' $M/packages.lock | while read k p v s; do
  if [ $p = linux ]; then
    # 140 MB: keep a cache, and take only the files used from it.
    (cd "$C" && { ls linux_*.dsc >/dev/null 2>&1 || apt-get source -qq --download-only "linux=$v"; })
    dsc=$(ls "$C"/linux_*.dsc); echo "$s  $dsc" | sha256sum -c --quiet
    up=${v%-*}; mkdir -p linux; tar -xJf "$C/linux_$up.orig.tar.xz" -C linux --strip-components=1 \
      "linux-$up/Documentation/networking/ip-sysctl.rst" "linux-$up/COPYING" "linux-$up/LICENSES/preferred/GPL-2.0" "linux-$up/tools/bpf/bpftool/Documentation"
    tar -xJf "$C/linux_$v.debian.tar.xz" -C linux debian/copyright debian/patches
    if grep -rl 'ip-sysctl' linux/debian/patches >/dev/null; then echo "a Debian patch touches ip-sysctl.rst: apply it" >&2; exit 1; fi
    rm -rf linux/debian/patches
    continue
  fi
  apt-get source -qq --download-only "$p=$v" 2>/dev/null
  echo "$s  ${p}_$v.dsc" | sed 's/_[0-9]*:/_/' | sha256sum -c --quiet
  dpkg-source -q -x "${p}_$(echo $v | sed 's/^[0-9]*://').dsc" "$p" >/dev/null 2>&1
done
dpkg-query -W -f='${Version}\n' base-files > "$W/base-files.version"
cp /usr/share/common-licenses/GPL-2 "$W/GPL-2"
cd $M && python3 $M/render.py
chown -R "${HOST_UID:-0}:${HOST_GID:-0}" "$O" "$M/packages.lock" 2>/dev/null || true
