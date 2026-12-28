# Builds the test images for spike/proxy, from the course's own guest and in one container, so that
# every size is compared with the same base. It leaves the course's image and its scripts unchanged.
# Run as spike/proxy/README.md says. /src is spike/v86/guest, /proxy is spike/proxy, /out is spike/proxy/out.
#   initrd-min.img      the course's image as build-min.sh makes it
#   initrd-nginx.img    + nginx              initrd-haproxy.img  + HAProxy
#   initrd-both.img     + both               initrd-tools.img    + both, curl, openssl and socat
#   initrd-lean.img     the same as tools, without the programs and modules that a proxy course would not use
#   initrd-test.img     tools + ab (ApacheBench), for the measurements only
set -e
sh /src/build-min.sh
apt-get install -y -qq --no-install-recommends nginx haproxy curl openssl socat apache2-utils >/dev/null 2>&1
add() {  # add PROGRAM... to $R with the libraries that it needs
  for b in "$@"; do
    p=$(command -v $b); rm -f $R/bin/$b; cp -L $p $R/bin/$b
    ldd $p | awk '/=>/ {print $3}' | while read l; do
      n=$(basename $l); [ -e $R/lib/$n ] || { cp -L $l $R/lib/; ln -sf ../$n $R/lib/i386-linux-gnu/$n; }
    done
  done
}
nginx_files() {
  add nginx; mkdir -p $R/etc/nginx $R/var/lib/nginx $R/var/log/nginx
  cp /etc/nginx/mime.types /etc/nginx/nginx.conf $R/etc/nginx/
}
haproxy_files() { add haproxy; mkdir -p $R/etc/haproxy $R/var/lib/haproxy; cp /etc/haproxy/haproxy.cfg $R/etc/haproxy/; }
tool_files() { add curl openssl socat; mkdir -p $R/etc/ssl/certs $R/lib/ssl; cp /etc/ssl/openssl.cnf $R/etc/ssl/; ln -sf /etc/ssl/openssl.cnf $R/lib/ssl/openssl.cnf; }
pack() {
  (cd $R && find . | cpio -o -H newc --quiet | xz --check=crc32 --lzma2=preset=9e,dict=1MiB) > /out/initrd-$1.img
  echo "$1 $(du -sk --apparent-size $R | cut -f1) $(stat -c %s /out/initrd-$1.img)" >> /out/sizes.txt
}
new() { R=/img-$1; cp -a /min $R; }
squash() {  # squash NAME: pack $R as initrd-NAME.img, with its files kept compressed in memory
  K=$(ls /lib/modules)
  apt-get install -y -qq --no-install-recommends squashfs-tools >/dev/null 2>&1
  Q=/sq-$1; mkdir -p $Q/bin $Q/m $Q/proc $Q/dev $Q/low $Q/up $Q/new
  mksquashfs $R $Q/root.sqfs -comp zstd -Xcompression-level 19 -b 131072 -noappend -quiet -no-progress
  cp /bin/busybox $Q/bin/; for m in loop squashfs overlay; do modprobe -S $K --show-depends $m | awk '/^insmod/ {print $2}'; done | awk '!s[$0]++' > /tmp/mods
  n=10; while read f; do cp $f $Q/m/$n-$(basename $f); n=$((n + 1)); done < /tmp/mods
  cat > $Q/init <<'I'
#!/bin/busybox sh
b=/bin/busybox
$b mount -t proc proc /proc; $b mount -t devtmpfs dev /dev
for f in /m/*; do $b insmod $f; done
$b mknod /dev/loop0 b 7 0 2>/dev/null
$b losetup -r /dev/loop0 /root.sqfs && $b mount -t squashfs -o ro /dev/loop0 /low
$b mount -t tmpfs -o size=60m tmpfs /up; $b mkdir /up/u /up/w
$b mount -t overlay -o lowerdir=/low,upperdir=/up/u,workdir=/up/w overlay /new
$b umount /proc; $b umount /dev
exec $b switch_root /new /init
I
  chmod +x $Q/init; (cd $Q && find . | cpio -o -H newc --quiet | xz --check=crc32 --lzma2=preset=1,dict=1MiB) > /out/initrd-$1.img
  echo "$1 $(du -sk --apparent-size $Q | cut -f1) $(stat -c %s /out/initrd-$1.img)" >> /out/sizes.txt
}
# ONLY=stops builds the image of the trial lesson prototype/a-server-stops (copied to out/lesson by its build.sh)
if [ "${ONLY:-}" = stops ]; then
  L=/proxy/out/lesson
  printf 'www-data:x:33:33::/var/www:/usr/sbin/nologin\nhaproxy:x:101:103::/var/lib/haproxy:/usr/sbin/nologin\nnobody:x:65534:65534::/nonexistent:/usr/sbin/nologin\n' >> /min/etc/passwd
  printf 'www-data:x:33:\nhaproxy:x:103:\nnogroup:x:65534:\n' >> /min/etc/group
  new stops; nginx_files; haproxy_files; tool_files
  rm -rf $R/root/lab $R/root/scn; mkdir -p $R/root/scn $R/etc/scenes; cp -r $L/scn/. $R/root/scn/
  rm -f $R/bin/bird $R/bin/birdc $R/bin/iperf3 $R/bin/ethtool $R/bin/traceroute $R/bin/nft $R/bin/openssl
  for m in wireguard vxlan mpls_router mpls_iptunnel vrf 8021q tcp_bbr ipip ip_gre ip6_tunnel tun ifb macvlan cls_bpf nf_tables nft_ct nft_masq; do find $R/lib/modules -name "$m.ko" -delete; done
  depmod -b $R $(ls $R/lib/modules)
  # only the libraries of the programs that are left
  rm -f $R/lib/*.so* $R/lib/i386-linux-gnu/*; cp -L /lib/ld-linux.so.2 $R/lib/
  for p in $R/bin/*; do [ -L $p ] || ldd $p 2>/dev/null || true; done | awk '/=>/ {print $3}' | sort -u | while read l; do
    [ -f "$l" ] && cp -L $l $R/lib/ && ln -sf ../$(basename $l) $R/lib/i386-linux-gnu/$(basename $l); done
  echo "libraries: $(ls $R/lib/*.so* | wc -l)"
  R=$R; for p in haproxy nginx mount curl socat; do chroot $R /bin/$p --help >/dev/null 2>/tmp/err || grep -q "error while loading" /tmp/err && { cat /tmp/err; }; done || true
  cp $L/guest/scene $L/guest/visitors $R/bin/; cp $L/guest/*.cfg $R/etc/scenes/; cp $L/guest/example.cfg $R/etc/haproxy/haproxy.cfg; cp $L/guest/nginx.conf $R/etc/nginx/nginx.conf
  squash stops
  { grep '^#' /out/packages.txt; find $R/bin $R/lib -type f -name '[a-z]*' | sed "s#^$R##" | while read f; do for g in /usr$f $f /usr/lib/i386-linux-gnu/$(basename $f) /lib/i386-linux-gnu/$(basename $f) /usr/s$(echo $f | cut -c2-) /s$(echo $f | cut -c2-); do dpkg -S "$g" 2>/dev/null && break; done; done | cut -d: -f1 | sort -u | xargs dpkg-query -W -f='${Package} ${Version} ${source:Package} ${source:Version}\n'; } > /out/packages-stops.txt
  exit
fi
# ONLY=balance builds the one image for the load balancing measurements: tools + dnsmasq, keepalived, ipvsadm and ab,
# and the kernel's modules for balancing (IPVS, and nftables' numgen and nat)
if [ "${ONLY:-}" = balance ]; then
  apt-get install -y -qq --no-install-recommends dnsmasq-base keepalived ipvsadm redis-server redis-tools nfs-kernel-server nfs-common >/dev/null 2>&1
  mkdir -p /min/root/scn; cp -r /proxy/out/scn/. /min/root/scn/
  printf 'www-data:x:33:33::/var/www:/usr/sbin/nologin\nhaproxy:x:101:103::/var/lib/haproxy:/usr/sbin/nologin\nnobody:x:65534:65534::/nonexistent:/usr/sbin/nologin\n' >> /min/etc/passwd
  printf 'www-data:x:33:\nhaproxy:x:103:\nnogroup:x:65534:\n' >> /min/etc/group
  new balance; nginx_files; haproxy_files; tool_files; K=$(ls /lib/modules)
  add ab; pack_base=$(du -sk --apparent-size $R | cut -f1); add dnsmasq keepalived ipvsadm
  add redis-server redis-cli rpc.mountd rpc.nfsd exportfs mount.nfs; ln -sf mount.nfs $R/bin/mount.nfs4; cp /etc/netconfig /etc/protocols /etc/services /etc/rpc $R/etc/ 2>/dev/null || true
  mkdir -p $R/var/lib/nfs/v4recovery $R/var/lib/nfs/rpc_pipefs; touch $R/var/lib/nfs/etab $R/var/lib/nfs/rmtab
  for m in ip_vs ip_vs_rr ip_vs_wrr ip_vs_lc ip_vs_sh nft_nat nft_numgen nft_hash nft_chain_nat nfsd nfs nfsv4; do
    modprobe -S $K --show-depends $m | awk '/^insmod/ {print $2}'
  done | sort -u | while read f; do mkdir -p $R$(dirname $f); cp $f $R$f; done
  depmod -b $R $K
  sed -i '/^balance/d' /out/sizes.txt 2>/dev/null || true
  pack balance; echo "balance-added-kB $(($(du -sk --apparent-size $R | cut -f1) - pack_base))" >> /out/sizes.txt
  # The same files, kept compressed in memory: a small first system mounts root.sqfs (SquashFS) with a layer in memory
  # above it for changes, and starts the guest's own init from there. Files are unpacked only when they are read.
  squash balance-sq
  dpkg-query -W -f='${Package} ${Version}\n' dnsmasq-base keepalived ipvsadm redis-server nfs-kernel-server > /out/programs-balance.txt
  exit
fi
# The same accounts and lab network in every image but the course's own
echo "min $(du -sk --apparent-size /min | cut -f1) $(stat -c %s /out/initrd-min.img)" > /out/sizes.txt
mkdir -p /min/root/scn; cp -r /proxy/out/scn/. /min/root/scn/
printf 'www-data:x:33:33::/var/www:/usr/sbin/nologin\nhaproxy:x:101:103::/var/lib/haproxy:/usr/sbin/nologin\n' >> /min/etc/passwd
printf 'www-data:x:33:\nhaproxy:x:103:\nnogroup:x:65534:\n' >> /min/etc/group
new nginx; nginx_files; pack nginx &
new haproxy; haproxy_files; pack haproxy &
new both; nginx_files; haproxy_files; pack both &
new tools; nginx_files; haproxy_files; tool_files; pack tools &
new lean; nginx_files; haproxy_files; tool_files
rm -f $R/bin/bird $R/bin/birdc $R/bin/iperf3 $R/bin/ethtool $R/bin/traceroute $R/lib/libiperf* $R/lib/i386-linux-gnu/libiperf*
rm -rf $R/root/lab
for m in wireguard vxlan mpls_router mpls_iptunnel vrf 8021q tcp_bbr ipip ip_gre ip6_tunnel tun ifb macvlan cls_bpf; do find $R/lib/modules -name "$m.ko" -delete; done
depmod -b $R $(ls $R/lib/modules)
pack lean &
new test; nginx_files; haproxy_files; tool_files; add ab;
pack test &
wait
du -b $(readlink -f $(command -v nginx)) $(readlink -f $(command -v haproxy)) /usr/lib/i386-linux-gnu/libssl.so.3 /usr/lib/i386-linux-gnu/libcrypto.so.3 $(readlink -f $(command -v curl openssl socat)) > /out/programs.txt
dpkg-query -W -f='${Package} ${Version}\n' nginx haproxy curl openssl socat libssl3 >> /out/programs.txt
nginx -V 2>&1 | tr ' ' '\n' > /out/nginx-V.txt; haproxy -vv > /out/haproxy-vv.txt
