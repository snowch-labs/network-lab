# Build a minimal initramfs-only lab guest: busybox + real networking tools + only the network modules.
set -e
sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
apt-get update -qq
export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends linux-image-686 kmod busybox-static coreutils \
  iproute2 bird2 tcpdump iperf3 nftables iputils-ping traceroute ethtool procps cpio xz-utils util-linux tini \
  mandoc bsdextrautils >/dev/null
R=/min; mkdir -p $R/bin $R/lib $R/etc $R/root $R/proc $R/sys $R/dev $R/run $R/tmp $R/var/run
ln -s bin $R/sbin; ln -s . $R/usr
cp /bin/busybox $R/bin/; for a in $(/bin/busybox --list); do [ -e $R/bin/$a ] || ln -s busybox $R/bin/$a; done
# real tools (override busybox applets where both exist)
for b in dash bash ip bridge tc ss bird birdc tcpdump iperf3 nft ping traceroute ethtool ps free kmod date seq pgrep nsenter unshare mount umount setsid timeout tini sysctl hostname mman col; do
  p=$(command -v $b); rm -f $R/bin/$b; cp -L $p $R/bin/$b
  ldd $p 2>/dev/null | awk '/=>/ {print $3} /ld-linux/ {print $1}' | while read l; do [ -f "$l" ] && cp -Ln "$l" $R/lib/ 2>/dev/null || true; done
done
mkdir -p $R/lib/i386-linux-gnu; cp -L /lib/ld-linux.so.2 $R/lib/; for l in $R/lib/*.so*; do ln -sf ../$(basename $l) $R/lib/i386-linux-gnu/; done
for m in modprobe insmod lsmod depmod; do rm -f $R/bin/$m; ln -s kmod $R/bin/$m; done
rm -f $R/bin/sh; ln -s dash $R/bin/sh
echo 'export PS1="\h:\w# "' > $R/root/.bashrc
printf 'export HOME=/root\n. /root/.bashrc\n' > $R/root/.profile
# manual pages of the tools that chapter 1 teaches, and a man command that prints a page (see lesson/man)
mkdir -p $R/share/man/man8
for m in ip ip-address ip-link ping; do cp -L /usr/share/man/man8/$m.8.gz $R/share/man/man8/; done
makewhatis $R/share/man
cp -r /usr/lib/tc $R/lib/ 2>/dev/null || true; cp -r /etc/iproute2 $R/etc/ 2>/dev/null || true
echo 'root:x:0:0:root:/root:/bin/sh' > $R/etc/passwd; echo 'root:x:0:' > $R/etc/group
printf 'hosts: files\n' > $R/etc/nsswitch.conf; printf '127.0.0.1 localhost\n' > $R/etc/hosts
# manual pages of the tools that chapter 5 teaches
mkdir -p $R/share/man/man1; cp -L /usr/share/man/man1/traceroute.1.gz $R/share/man/man1/
for m in ip-route sysctl; do cp -L /usr/share/man/man8/$m.8.gz $R/share/man/man8/; done
makewhatis $R/share/man
# tcpdump gives up root for this user, and does not start without it
echo 'tcpdump:x:100:102::/nonexistent:/usr/sbin/nologin' >> $R/etc/passwd; echo 'tcpdump:x:102:' >> $R/etc/group
# only the kernel modules the labs need, with dependencies
K=$(ls /lib/modules); mkdir -p $R/lib/modules/$K
for m in veth bridge 8021q vxlan sch_netem sch_tbf sch_htb sch_fq tcp_bbr wireguard mpls_router mpls_iptunnel vrf nf_tables nft_chain_nat nft_ct nft_masq dummy macvlan ipip ip_gre ip6_tunnel tun ifb act_mirred cls_bpf sch_ingress; do
  modprobe -S $K --show-depends $m 2>/dev/null | awk '/^insmod/ {print $2}'
done | sort -u | while read f; do mkdir -p $R$(dirname $f); cp $f $R$f; done
cp /lib/modules/$K/modules.order /lib/modules/$K/modules.builtin* $R/lib/modules/$K/
depmod -b $R $K
cp /src/init-min $R/init; chmod +x $R/init
mkdir -p $R/root/lab; cp /src/lab/*.sh $R/root/lab/; chmod +x $R/root/lab/*.sh
mkdir -p $R/root/scn $R/etc/netns; cp -r /src/scn/. $R/root/scn/
cp /src/lesson/on /src/lesson/lab-up /src/lesson/lab-check $R/bin/; rm -f $R/bin/man; cp /src/lesson/man $R/bin/; chmod +x $R/bin/on $R/bin/lab-up $R/bin/lab-check $R/bin/man
sed -i 's#^\#!/bin/sh#\#!/bin/sh#' $R/root/lab/*.sh
du -sh $R; du -sh $R/lib/modules $R/lib $R/bin
(cd $R && find . | cpio -o -H newc --quiet | xz --check=crc32 --lzma2=preset=9e,dict=1MiB) > /out/initrd-min.img
cp /boot/vmlinuz-* /out/bzImage
ls -la /out/initrd-min.img
