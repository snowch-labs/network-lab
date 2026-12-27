set -e
sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
apt-get update -qq
export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends linux-image-686 initramfs-tools kmod \
  iproute2 bird2 tcpdump iperf3 nftables iputils-ping traceroute ethtool procps less tini >/dev/null
printf 'ata_piix\nsd_mod\next4\n' >> /etc/initramfs-tools/modules
sed -i 's/^MODULES=.*/MODULES=list/' /etc/initramfs-tools/initramfs.conf
update-initramfs -u -k all >/dev/null
cp /src/init /sbin/lab-init; chmod +x /sbin/lab-init
mkdir -p /root/lab && cp /src/lab/*.sh /root/lab/ && chmod +x /root/lab/*.sh
echo 'export PS1="\h:\w# "' > /root/.profile
# slim the image
rm -rf /var/lib/apt/lists/* /usr/share/doc /usr/share/man /usr/share/locale /usr/share/info /var/cache/apt/*
cd /lib/modules/*/kernel && rm -rf sound drivers/gpu drivers/media drivers/infiniband drivers/net/wireless drivers/bluetooth drivers/staging drivers/usb drivers/hid drivers/input/touchscreen fs/xfs fs/btrfs fs/ocfs2 fs/gfs2 fs/nfs fs/ceph fs/cifs fs/smb
depmod -a $(ls /lib/modules)
cp /boot/vmlinuz-* /out/bzImage; cp /boot/initrd.img-* /out/initrd.img
mv /boot /tmp/boot-unused
tar -C / --one-file-system --exclude=./proc --exclude=./sys --exclude=./dev --exclude=./out --exclude=./src --exclude=./tmp -cf /out/rootfs.tar .
