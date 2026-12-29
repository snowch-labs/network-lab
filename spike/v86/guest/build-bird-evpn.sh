# Build site/bird-evpn/: BIRD 2.20.1 with EVPN, for the pages of chapter 28. The guest has Debian 12's BIRD, 2.0.12, which
# knows no EVPN. Only the pages of chapter 28 load this file, and put it into the running machine (site/programs.mjs).
#
#   cd spike/v86 && ./run386.sh -v $PWD/guest:/src -v $PWD/../../site/bird-evpn:/site \
#     debian:bookworm@sha256:b67460dbc208490b4a9bc304fbf64bdbba683ac535343686e2fe5639eeffd9e6 sh /src/build-bird-evpn.sh
#
# It writes bird-evpn.tar.gz, NOTICE.txt, LICENCES.txt and source/, which is Debian's source package as it is. The program is
# not one of Debian 12: it is built here, for the libraries of Debian 12, from the source package of Debian sid that is
# named below. DEBIAN_SNAPSHOT (YYYYMMDDTHHMMSSZ) takes the compiler and the libraries from snapshot.debian.org, as in build-min.sh.
set -e
VERSION=2.20.1-1 SID=20261229T081055Z    # Debian sid at this time has this version
OPTIONS="--prefix=/usr --sysconfdir=/etc/bird --runstatedir=/run/bird --localstatedir=/var --disable-libssh --with-protocols=bgp,bridge,evpn,l3vpn,ospf,static,pipe"
cat > /tmp/sums <<SUMS
80c67e430b8776b8293d5f143865303e6b7f42dc8b14c7993dc26c4eb6526fb2  bird2_2.20.1-1.dsc
00c52f19875ae09bd3252f7580086ebe0a589d5df5c2e55f19e20c3c3a4b5537  bird2_2.20.1-1.debian.tar.xz
067a5e34cac3f87e8c9c01896c9ee88cc3d93c63dc0d7b90e660667626449d5c  bird2_2.20.1.orig.tar.xz
SUMS
if [ -n "${DEBIAN_SNAPSHOT:-}" ]; then
  sed -i -e "s#http://deb.debian.org/debian-security#https://snapshot.debian.org/archive/debian-security/$DEBIAN_SNAPSHOT#" \
    -e "s#http://deb.debian.org/debian#https://snapshot.debian.org/archive/debian/$DEBIAN_SNAPSHOT#" /etc/apt/sources.list.d/debian.sources
  echo 'Acquire::Check-Valid-Until "false";' > /etc/apt/apt.conf.d/99snapshot
else
  sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
fi
apt-get update -qq
export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends autoconf automake gcc make bison flex m4 libc6-dev libreadline-dev libncurses-dev dpkg-dev xz-utils curl >/dev/null
# The source package: from Debian's archive while sid still has this version, and later from snapshot.debian.org. The digests
# above say that it is the same one.
mkdir -p /site/source /tmp/src; cd /site/source
sha256sum -c --status /tmp/sums 2>/dev/null || for f in $(awk '{print $2}' /tmp/sums); do
  curl -fsSLo "$f" "https://deb.debian.org/debian/pool/main/b/bird2/$f" || curl -fsSLo "$f" "https://snapshot.debian.org/archive/debian/$SID/pool/main/b/bird2/$f"
done
sha256sum -c /tmp/sums
cd /tmp/src; dpkg-source --no-check -x /site/source/bird2_$VERSION.dsc bird >/dev/null; cd bird    # with Debian's patches
export SOURCE_DATE_EPOCH=$(dpkg-parsechangelog -STimestamp)
[ -x configure ] || autoreconf -fi >/dev/null 2>&1
CFLAGS="-Os -g0 -ffile-prefix-map=$PWD=." ./configure $OPTIONS >/tmp/configure.txt
make -j"$(nproc)" >/tmp/make.txt 2>&1 || { tail -30 /tmp/make.txt; exit 1; }
strip bird birdc
./bird --version 2>&1 | grep -q 'version 2\.20\.1$'
for l in $(ldd bird birdc | awk '/=>/ {print $1}' | sort -u); do echo "$l"; done
# In the place of the guest's own BIRD, so that a learner types birdc as in the chapters before.
mkdir -p /tools/bin; cp bird birdc /tools/bin/
(cd /tools && tar -c --owner=0 --group=0 --numeric-owner --mtime=@0 bin/bird bin/birdc | gzip -9n) > /site/bird-evpn.tar.gz
{
  echo "Third-party software in bird-evpn.tar.gz: BIRD $VERSION, the programs bird and birdc. The pages of chapter 28 put"
  echo "them into the emulated machine, in the place of Debian 12's BIRD 2.0.12, which has no EVPN."
  echo
  echo "BIRD Internet Routing Daemon: GNU GPL version 2 or later. Its copyright file, as Debian has it, and the text of the"
  echo "licence are in LICENCES.txt in this folder."
  echo
  echo "The complete source is in the folder source/ beside this file: Debian's source package bird2 $VERSION, unchanged,"
  echo "as Debian sid had it at $SID. Debian's patches in it are part of the program. The files and their SHA-256:"
  echo
  sed 's/^/  /' /tmp/sums
  echo
  echo "The same package is at https://snapshot.debian.org/package/bird2/$VERSION/"
  echo
  echo "Debian did not build this program. spike/v86/guest/build-bird-evpn.sh in https://github.com/snowch-labs/network-lab"
  echo "did, at $(date -u +%Y%m%dT%H%M%SZ), in Debian $(cat /etc/debian_version) (i386), with"
  echo
  echo "  $(gcc --version | head -1)"
  echo "  CFLAGS=\"-Os -g0\" ./configure $(echo "$OPTIONS" | sed 's/ --/ \\\n    --/g')"
  echo
  echo "Parts of three libraries of Debian 12 are used while it runs. They are in the machine already, with their licences:"
  echo "libc6, libreadline8 and libtinfo6."
} > /site/NOTICE.txt
{
  echo "The copyright file of the Debian source package bird2 $VERSION, and the licence text that it names."
  printf '\n\n==================== bird2 %s ====================\n\n' "$VERSION"; cat debian/copyright
  printf '\n\n==================== The text of GPL-2 ====================\n\n'; cat /usr/share/common-licenses/GPL-2
} > /site/LICENCES.txt
ls debian/patches; ls -la /site /tools/bin
