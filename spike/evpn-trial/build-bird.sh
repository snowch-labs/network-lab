# In debian:bookworm linux/386: BIRD 2.20.1 (Debian sid's source package) built against bookworm. /out/bird-2.20.1/{bird,birdc,birdcl}
set -e
sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
echo "deb-src https://deb.debian.org/debian sid main" > /etc/apt/sources.list.d/sid.list
apt-get update -qq; export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends dpkg-dev gcc make autoconf automake libc6-dev m4 flex bison libncurses-dev libreadline-dev xz-utils zstd squashfs-tools >/dev/null 2>&1
mkdir -p /b; cd /b; apt-get source -qq bird2/sid 2>&1 | tail -1; cd bird2-*/
ls debian/patches; [ -x configure ] || autoreconf -fi
CFLAGS="${CF:--O2} -g0" ./configure --prefix=/usr --sysconfdir=/etc/bird --runstatedir=/run/bird --localstatedir=/var --disable-libssh ${PROTO:+--with-protocols=$PROTO} | tail -22
make -j4 >/tmp/make.log 2>&1 || tail -20 /tmp/make.log
strip bird birdc birdcl; O=/out/bird-2.20.1${TAG}; mkdir -p $O; cp bird birdc birdcl $O/; ls -l $O; ldd bird birdc birdcl
for f in bird birdc birdcl; do gzip -9 -c $f | wc -c; xz -9e -c $f | wc -c; done
rm -rf /out/birdsrc/doc; mkdir -p /out/birdsrc; cp doc/bird.sgml NEWS README debian/copyright /out/birdsrc/; ls -l /usr/sbin/bird 2>/dev/null

