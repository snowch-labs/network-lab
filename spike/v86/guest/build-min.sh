# Build a minimal initramfs-only lab guest: busybox + real networking tools + only the network modules.
set -e
sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
apt-get update -qq
export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends linux-image-686 kmod busybox-static coreutils \
  iproute2 bird2 tcpdump iperf3 nftables iputils-ping traceroute ethtool procps cpio xz-utils util-linux tini mandoc >/dev/null
R=/min; mkdir -p $R/bin $R/lib $R/etc $R/root $R/proc $R/sys $R/dev $R/run $R/tmp $R/var/run
ln -s bin $R/sbin; ln -s . $R/usr
cp /bin/busybox $R/bin/; for a in $(/bin/busybox --list); do [ -e $R/bin/$a ] || ln -s busybox $R/bin/$a; done
# real tools (override busybox applets where both exist)
for b in dash bash ip bridge tc ss bird birdc tcpdump iperf3 nft ping traceroute ethtool ps free kmod date seq pgrep nsenter unshare mount umount setsid timeout tini sysctl hostname; do
  p=$(command -v $b); rm -f $R/bin/$b; cp -L $p $R/bin/$b
  ldd $p 2>/dev/null | awk '/=>/ {print $3} /ld-linux/ {print $1}' | while read l; do [ -f "$l" ] && cp -Ln "$l" $R/lib/ 2>/dev/null || true; done
done
mkdir -p $R/lib/i386-linux-gnu; cp -L /lib/ld-linux.so.2 $R/lib/; for l in $R/lib/*.so*; do ln -sf ../$(basename $l) $R/lib/i386-linux-gnu/; done
for m in modprobe insmod lsmod depmod; do rm -f $R/bin/$m; ln -s kmod $R/bin/$m; done
rm -f $R/bin/sh; ln -s dash $R/bin/sh
echo 'export PS1="\h:\w# "' > $R/root/.bashrc
# man: mandoc and the manual pages of the commands the lessons teach. Debian's mandoc acts as man only
# when it is called mman. No pager and no overstrikes (bold as x, backspace, x), so the page's terminal
# shows plain text and grep can search it.
rm -f $R/bin/man; cp -L /usr/bin/mandoc $R/bin/mandoc; ln -s mandoc $R/bin/mman
printf '#!/bin/sh\nmman "$@" 2>&1 | sed "s/.\\x08//g"\n' > $R/bin/man; chmod +x $R/bin/man
ldd /usr/bin/mandoc | awk '/=>/ {print $3}' | while read l; do cp -Ln "$l" $R/lib/ 2>/dev/null || true; done
echo 'export MANPAGER=cat MANWIDTH=80' >> $R/root/.bashrc
for p in ip-address ip-link ip-route ping traceroute sysctl; do
  f=$(ls /usr/share/man/man[18]/$p.*.gz | head -1); d=$R/share/man/$(basename $(dirname $f)); mkdir -p $d; cp -L $f $d/$(basename $f)
done
makewhatis $R/share/man
printf 'export HOME=/root\n. /root/.bashrc\n' > $R/root/.profile
cp -r /usr/lib/tc $R/lib/ 2>/dev/null || true; cp -r /etc/iproute2 $R/etc/ 2>/dev/null || true
echo 'root:x:0:0:root:/root:/bin/sh' > $R/etc/passwd; echo 'root:x:0:' > $R/etc/group
# tcpdump gives up root for this user, and does not start without it
echo 'tcpdump:x:100:102::/nonexistent:/usr/sbin/nologin' >> $R/etc/passwd; echo 'tcpdump:x:102:' >> $R/etc/group
printf 'hosts: files\n' > $R/etc/nsswitch.conf; printf '127.0.0.1 localhost\n' > $R/etc/hosts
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
cp /src/lesson/on /src/lesson/lab-up /src/lesson/lab-check $R/bin/; chmod +x $R/bin/on $R/bin/lab-up $R/bin/lab-check
sed -i 's#^\#!/bin/sh#\#!/bin/sh#' $R/root/lab/*.sh
du -sh $R; du -sh $R/lib/modules $R/lib $R/bin
(cd $R && find . | cpio -o -H newc --quiet | xz --check=crc32 --lzma2=preset=9e,dict=1MiB) > /out/initrd-min.img
cp /boot/vmlinuz-* /out/bzImage
ls -la /out/initrd-min.img
