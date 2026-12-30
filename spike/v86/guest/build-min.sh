# Build a minimal initramfs-only lab guest: busybox + real networking tools + only the network modules.
# The networks are not in it: they are files of the site (networks.mjs). Run it as the README says, in a debian:bookworm
# (linux/386) container with this folder at /src. It writes /out/initrd-min.img, /out/bzImage and
# /out/packages.txt (commit that as spike/v86/guest/packages.txt, from the same build as the image).
set -e
# DEBIAN_SNAPSHOT=YYYYMMDDTHHMMSSZ installs from snapshot.debian.org as the archive was at that time,
# so that a build can be repeated. Without it the build uses deb.debian.org as it is today.
if [ -n "${DEBIAN_SNAPSHOT:-}" ]; then
  sed -i -e "s#http://deb.debian.org/debian-security#https://snapshot.debian.org/archive/debian-security/$DEBIAN_SNAPSHOT#" \
    -e "s#http://deb.debian.org/debian#https://snapshot.debian.org/archive/debian/$DEBIAN_SNAPSHOT#" /etc/apt/sources.list.d/debian.sources
  echo 'Acquire::Check-Valid-Until "false";' > /etc/apt/apt.conf.d/99snapshot
else
  sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
fi
apt-get update -qq
export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends linux-image-686 kmod busybox-static coreutils \
  iproute2 bird2 tcpdump iperf3 nftables iputils-ping traceroute ethtool procps cpio xz-utils util-linux tini \
  dnsmasq-base unbound bind9-dnsutils isc-dhcp-client netcat-openbsd wireguard-tools socat openssh-client openssh-server curl openssl nginx-light tinyproxy-bin binutils squashfs-tools >/dev/null
R=/min; mkdir -p $R/bin $R/lib $R/etc $R/root $R/proc $R/sys $R/dev $R/run $R/tmp $R/var
ln -s /run $R/var/run   # as in Debian; each host of a lab has a /run of its own
ln -s bin $R/sbin; ln -s . $R/usr
cp /bin/busybox $R/bin/; for a in $(/bin/busybox --list); do [ -e $R/bin/$a ] || ln -s busybox $R/bin/$a; done
# real tools (override busybox applets where both exist)
for b in dash bash ip bridge tc ss bird birdc tcpdump iperf3 nft ping traceroute ethtool ps free kmod date seq pgrep pkill run-parts chown chmod nsenter unshare mount umount setsid timeout tini sysctl hostname; do
  p=$(command -v $b); rm -f $R/bin/$b; cp -L $p $R/bin/$b; echo $p >> /tmp/guest-files
  ldd $p 2>/dev/null | awk '/=>/ {print $3} /ld-linux/ {print $1}' | while read l; do [ -f "$l" ] && echo "$l" >> /tmp/guest-files && cp -Ln "$l" $R/lib/ 2>/dev/null || true; done
done
mkdir -p $R/lib/i386-linux-gnu; cp -L /lib/ld-linux.so.2 $R/lib/; for l in $R/lib/*.so*; do ln -sf ../$(basename $l) $R/lib/i386-linux-gnu/; done
# The programs from chapter 8 on and the libraries that only they need: they are large, and the guest's files are in its memory.
# So they are in a compressed image, /sw.img, which init mounts at /sw, with a link to each file from its usual place.
# The kernel then keeps in memory only what is in use.
SW=/sw-root; mkdir -p $SW/bin $SW/lib
stow() { cp -L "$1" "$SW/$2/"; rm -f "$R/$2/$(basename "$1")"; ln -s "/sw/$2/$(basename "$1")" "$R/$2/$(basename "$1")"; echo "$1" >> /tmp/guest-files; }
for b in dnsmasq unbound dig dhclient nc.openbsd wg socat ssh sshd ssh-keygen curl openssl nginx tinyproxy; do
  p=$(command -v $b); stow "$p" bin
  ldd $p | awk '/=>/ {print $3}' | while read l; do
    n=$(basename "$l"); [ -e "$R/lib/$n" ] || [ -L "$R/lib/$n" ] || [ "${n#libicudata}" != "$n" ] || { stow "$l" lib; ln -sf ../$n $R/lib/i386-linux-gnu/$n; }
  done
done
# keepalived, for VRRP (chapter 21). Debian's binary needs net-snmp and through it perl's library, 28 MB that nothing here
# uses. So this is Debian's source, unchanged, built here without the parts for load balancing, SNMP, systemd and the
# firewall: one program that needs only libc. The compiler stays outside: the guest gets no file but this program.
KEEPALIVED=1:2.2.7-1 KEEPALIVED_DSC=6e0aad92343adfe2d2855365ce036bb638a6789cc5c52062c0c1ad451b32abad
KEEPALIVED_WITHOUT="--disable-lvs --disable-systemd --disable-iptables --disable-nftables --disable-track-process --disable-checksum-compat --disable-vrrp-auth --disable-routes --disable-linkbeat --disable-dynamic-linking"
KEEPALIVED_BIN=$(apt-cache policy keepalived | awk '/Candidate:/ {print $2}'); [ "${KEEPALIVED_BIN%+b*}" = "$KEEPALIVED" ]   # +b2: Debian built the same source again
apt-get install -y -qq --no-install-recommends gcc make libc6-dev dpkg-dev pkg-config >/dev/null
sed 's/^Types: deb$/Types: deb-src/' /etc/apt/sources.list.d/debian.sources > /etc/apt/sources.list.d/source.sources; apt-get update -qq
mkdir -p /tmp/keepalived; (
  cd /tmp/keepalived; apt-get source -qq --download-only "keepalived=$KEEPALIVED" 2>/dev/null
  echo "$KEEPALIVED_DSC  keepalived_${KEEPALIVED#*:}.dsc" | sha256sum -c --quiet
  dpkg-source -q -x "keepalived_${KEEPALIVED#*:}.dsc" src >/dev/null 2>&1; cd src
  ./configure --prefix=/usr --sysconfdir=/etc $KEEPALIVED_WITHOUT >/dev/null; make -j4 >/tmp/keepalived/make.log 2>&1; strip bin/keepalived
  [ "$(ldd bin/keepalived | awk '/=>/ {print $1}')" = libc.so.6 ]
  mkdir -p /usr/share/doc/keepalived; cp debian/copyright /usr/share/doc/keepalived/copyright
)
stow /tmp/keepalived/src/bin/keepalived bin
# nc is the one of OpenBSD, which knows UDP. BusyBox's does not.
rm -f $R/bin/nc; ln -s nc.openbsd $R/bin/nc
# dig needs libxml2, which needs ICU, whose data library has 31 MB of tables. Nothing here reads them, so the guest
# has an empty library of that name in its place, made here. It holds the one symbol that libicuuc asks for.
printf '.section .rodata\n.balign 16\n.globl icudt72_dat\n.type icudt72_dat,@object\nicudt72_dat: .fill 256,1,0\n.size icudt72_dat,.-icudt72_dat\n.section .note.GNU-stack,"",@progbits\n' | as --32 -o /tmp/icu.o -
ld -m elf_i386 -shared -soname libicudata.so.72 -o $R/lib/libicudata.so.72 /tmp/icu.o; ln -sf ../libicudata.so.72 $R/lib/i386-linux-gnu/
# dhclient runs this script to set what it was given. The guest's /etc/dhcp is Debian's, without its debug hooks. A host
# without a DHCP server gives up after 10 seconds, not after a minute, because the learner waits for it.
cp /sbin/dhclient-script $R/bin/; mkdir -p $R/etc/dhcp/dhclient-exit-hooks.d $R/var/lib/dhcp $R/var/lib/misc
echo '# no disks' > $R/etc/fstab   # dhclient-script reads it
sed 's/^#timeout 60;/timeout 10;/' /etc/dhcp/dhclient.conf > $R/etc/dhcp/dhclient.conf; grep -q '^timeout 10;' $R/etc/dhcp/dhclient.conf; cp /etc/dhcp/dhclient-exit-hooks.d/rfc3442-classless-routes $R/etc/dhcp/dhclient-exit-hooks.d/
cp -r /src/etc/. $R/etc/; mkdir -p $R/etc/dnsmasq.d   # the settings that are the same in every lab
mksquashfs $SW $R/sw.img -comp zstd -Xcompression-level 19 -all-root -no-progress -quiet >/dev/null; mkdir -p $R/sw
# The Debian packages whose files are now in the guest, with their versions. Shared's platform/manuals
# check.py (manual_set.py check) checks that each manual page marked in_guest comes from the same
# version (spike/v86/guest/packages.txt).
# Each line: binary package, its version, its source package, the source version.
echo /bin/busybox /lib/ld-linux.so.2 /boot/vmlinuz-* | tr ' ' '\n' >> /tmp/guest-files
{
  echo "# The Debian packages whose files are in the guest. Each line: binary package, its version, its source"
  echo "# package, the source version. Written by spike/v86/guest/build-min.sh in the same build as the guest"
  echo "# image (initrd-min.img and bzImage), from these archives (the Date of each archive's InRelease file):"
  for f in /var/lib/apt/lists/*_InRelease; do
    echo "#   $(basename "$f" _InRelease | sed 's#_dists_# #; s#_#/#g'): $(sed -n 's/^Date: //p' "$f")"
  done
  echo "# Base image: debian:bookworm (linux/386), Debian $(cat /etc/debian_version)."
  echo "# Built at $(date -u +%Y%m%dT%H%M%SZ)${DEBIAN_SNAPSHOT:+, from snapshot.debian.org at $DEBIAN_SNAPSHOT}. To repeat the build, run it with"
  echo "# DEBIAN_SNAPSHOT set to a snapshot.debian.org time that has all the archive dates above, such as the"
  echo "# build time. Each source package is at https://snapshot.debian.org/package/SOURCE/VERSION/"
  echo "# The kernel's image is from Debian's linux-signed-i386, which holds only its signatures and packaging. Its source"
  echo "# is the package linux that the image names in Built-Using, so its line names that."
  echo "# keepalived is not Debian's binary: build-min.sh built it from Debian's source of this version, with"
  echo "$KEEPALIVED_WITHOUT" | fold -s -w 110 | sed 's/^/#   /; s/ *$//'
} > /out/packages.txt
sort -u /tmp/guest-files | while read f; do
  for g in "$f" "$(readlink -f "$f")" "${f#/usr}" "/usr$f"; do dpkg -S "$g" 2>/dev/null && break; done
done | cut -d: -f1 | tr ', ' '\n\n' | grep -v '^$' | sort -u | {
  # Debian's linux-signed-* source packages hold only the signatures and the packaging of the kernel's image. Its source
  # is the package linux that the image names in Built-Using, so the line names that.
  xargs dpkg-query -W -f='${Package} ${Version} ${source:Package} ${source:Version} ${Built-Using}\n' |
    sed -E 's/^([^ ]+ [^ ]+) linux-signed-[^ ]+ [^ ]+ linux \(= ([^)]+)\).*$/\1 linux \2/; s/^([^ ]+ [^ ]+ [^ ]+ [^ ]+) .*$/\1/'
  echo "keepalived $KEEPALIVED_BIN keepalived $KEEPALIVED"
} | sort >> /out/packages.txt
# The copyright file of each of these packages, as Debian ships it, and the licence texts that they name. The machine
# holds these packages, so the site serves this beside its notice: site/lessons/machine/LICENCES-guest.txt.
{
  echo "The copyright files of the Debian packages in the emulated machine (lab.bin.gz), and the licence texts that they"
  echo "name. Written by spike/v86/guest/build-min.sh. spike/v86/guest/packages.txt has the version and the source of each."
  grep -v '^#' /out/packages.txt | while read p v s sv; do
    printf '\n\n==================== %s %s (source package %s %s) ====================\n\n' "$p" "$v" "$s" "$sv"
    cat "$(readlink -f /usr/share/doc/$p/copyright)" || exit 1
  done
  for f in /usr/share/common-licenses/*; do
    [ -L "$f" ] && continue
    printf '\n\n==================== The text of %s ====================\n\n' "$f"; cat "$f"
  done
} > /out/licences.txt
[ "$(grep -c '^==================== .* (source package ' /out/licences.txt)" = "$(grep -vc '^#' /out/packages.txt)" ]
for m in modprobe insmod lsmod depmod; do rm -f $R/bin/$m; ln -s kmod $R/bin/$m; done
rm -f $R/bin/sh; ln -s dash $R/bin/sh
echo 'export PS1="\h:\w# "' > $R/root/.bashrc
printf 'export HOME=/root\n. /root/.bashrc\n' > $R/root/.profile
cp -r /usr/lib/tc $R/lib/ 2>/dev/null || true; cp -r /etc/iproute2 $R/etc/ 2>/dev/null || true
echo 'root:x:0:0:root:/root:/bin/sh' > $R/etc/passwd; echo 'root:x:0:' > $R/etc/group
printf 'hosts: files dns\n' > $R/etc/nsswitch.conf; printf '127.0.0.1 localhost\n' > $R/etc/hosts
# tcpdump gives up root for this user, and does not start without it
echo 'tcpdump:x:100:102::/nonexistent:/usr/sbin/nologin' >> $R/etc/passwd; echo 'tcpdump:x:102:' >> $R/etc/group
# so do dnsmasq and unbound, for these two
echo 'nobody:x:65534:65534::/nonexistent:/usr/sbin/nologin' >> $R/etc/passwd; echo 'unbound:x:103:103::/nonexistent:/usr/sbin/nologin' >> $R/etc/passwd
printf 'nogroup:x:65534:\ndip:x:30:\nunbound:x:103:\n' >> $R/etc/group
# and sshd runs the part that talks to a stranger as this one, in an empty folder
echo 'sshd:x:104:65534::/run/sshd:/usr/sbin/nologin' >> $R/etc/passwd
# nginx and tinyproxy give up root for this one (chapter 16). guest/etc/nginx and guest/etc/tinyproxy have
# their settings, the same in every lab; Debian's nginx.conf needs modules that are not here. A host's sites are in /etc/nginx/conf.d.
echo 'www-data:x:33:33::/var/www:/usr/sbin/nologin' >> $R/etc/passwd; echo 'www-data:x:33:' >> $R/etc/group
mkdir -p $R/etc/nginx/conf.d $R/var/lib/nginx $R/var/log/nginx $R/var/www $R/etc/ssl/certs $R/etc/ssl/private $R/lib/ssl; cp /etc/nginx/mime.types $R/etc/nginx/
cp -L /usr/lib/ssl/openssl.cnf $R/etc/ssl/openssl.cnf; for f in openssl.cnf certs private; do ln -s /etc/ssl/$f $R/lib/ssl/$f; done
ln -s /etc/ssl/certs/ca-certificates.crt $R/lib/ssl/cert.pem   # openssl reads the same list of CAs as curl
# only the kernel modules the labs need, with dependencies
K=$(ls /lib/modules); mkdir -p $R/lib/modules/$K
for m in veth bridge 8021q vxlan sch_netem sch_prio sch_tbf sch_htb sch_fq tcp_bbr wireguard mpls_router mpls_iptunnel vrf nf_tables nft_chain_nat nft_ct nft_nat nft_masq nft_redir nft_reject_ipv4 nft_reject_ipv6 nft_reject_inet dummy macvlan ipip ip_gre ip6_tunnel tun ifb act_mirred cls_bpf sch_ingress loop squashfs inet_diag tcp_diag; do
  modprobe -S $K --show-depends $m 2>/dev/null | awk '/^insmod/ {print $2}'
done | sort -u | while read f; do mkdir -p $R$(dirname $f); cp $f $R$f; done
cp /lib/modules/$K/modules.order /lib/modules/$K/modules.builtin* $R/lib/modules/$K/
depmod -b $R $K
cp /src/init-min $R/init; chmod +x $R/init
mkdir -p $R/root/lab; cp /src/lab/*.sh $R/root/lab/; chmod +x $R/root/lab/*.sh
mkdir -p $R/root/scn $R/etc/netns   # a page or a bench puts its networks into /root/scn
cp /src/lesson/on /src/lesson/lab-up /src/lesson/lab-check /src/lesson/lab-listen /src/lesson/lab-cert $R/bin/; chmod +x $R/bin/on $R/bin/lab-up $R/bin/lab-check $R/bin/lab-listen $R/bin/lab-cert
sed -i 's#^\#!/bin/sh#\#!/bin/sh#' $R/root/lab/*.sh
du -sh $R; du -sh $R/lib/modules $R/lib $R/bin
(cd $R && find . | cpio -o -H newc --quiet | xz --check=crc32 --lzma2=preset=9e,dict=1MiB) > /out/initrd-min.img
cp /boot/vmlinuz-* /out/bzImage
ls -la /out/initrd-min.img
