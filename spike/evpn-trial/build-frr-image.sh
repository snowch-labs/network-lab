# In debian:bookworm linux/386. Makes /out/frr.sqfs (xz squashfs) with zebra, bgpd, vtysh + the libs the guest lacks.
set -e
sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
apt-get update -qq; export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends frr squashfs-tools xz-utils binutils >/dev/null 2>&1
for variant in novtysh full; do
R=/img-$variant; mkdir -p $R/bin $R/lib $R/share/yang
B="/usr/lib/frr/zebra /usr/lib/frr/bgpd"; [ $variant = full ] && B="$B /usr/bin/vtysh"
cp -L $B $R/bin/
for b in $B; do ldd $b | awk '/=>/{print $3}'; done | sort -u | while read l; do cp -Ln $l $R/lib/ || true; done
rm -f $R/lib/libc.so.6 $R/lib/libm.so.6          # the guest has these
[ $variant = full ] && { mkdir -p $R/security; cp -L /lib/i386-linux-gnu/security/pam_permit.so $R/security/; printf 'auth sufficient pam_permit.so\naccount sufficient pam_permit.so\n' > $R/pam-frr; }
cp /f/install.sh $R/; chmod +x $R/install.sh
cp /usr/share/yang/*.yang $R/share/yang/
mkdir -p $R/doc; cp -L /usr/share/doc/frr/copyright $R/doc/frr.copyright; cp -L /usr/share/doc/libyang2/copyright $R/doc/libyang2.copyright
echo "== $variant raw:"; du -sb $R
ls -l $R/bin $R/lib
rm -f /out/frr-$variant.sqfs
mksquashfs $R /out/frr-$variant.sqfs -comp xz -Xbcj x86 -b 128K -all-root -no-progress -quiet >/dev/null
mksquashfs $R /out/frr-$variant-zstd.sqfs -comp zstd -Xcompression-level 22 -all-root -noappend -no-progress -quiet >/dev/null
tar -C $R -cf /out/frr-$variant.tar .; gzip -9 -c /out/frr-$variant.tar > /out/frr-$variant.tar.gz; xz -9e -c /out/frr-$variant.tar > /out/frr-$variant.tar.xz
done
ls -l /out
for p in frr libyang2 libjson-c5 libcap2 libpcre2-8-0 libcrypt1 libreadline8; do dpkg-query -W -f='${Package} ${Version}\n' $p; done
grep -A3 -iE '^License' /usr/share/doc/frr/copyright | head -30
grep frr /etc/passwd /etc/group; ls -l /etc/frr
