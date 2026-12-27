#!/bin/bash
set -euxo pipefail
KV=$(ls /lib/modules)
R=/work/root; rm -rf /work; mkdir -p $R
tar -C / --one-file-system -cf - --exclude=./work --exclude=./out --exclude=./proc --exclude=./sys --exclude=./dev . | tar -C $R -xf -
mkdir -p $R/proc $R/sys $R/dev $R/run $R/tmp
rm -rf $R/usr/share/doc $R/usr/share/man $R/usr/share/locale $R/usr/share/info $R/var/cache/apt/* $R/var/lib/apt/lists/* $R/boot/* $R/initrd.img* $R/vmlinuz* $R/usr/lib/firmware
M=$R/lib/modules/$KV/kernel
for d in $(ls $M); do case $d in net|lib|crypto|fs|arch|drivers) ;; *) rm -rf $M/$d;; esac; done
for d in $(ls $M/drivers); do case $d in net|block) ;; *) rm -rf $M/drivers/$d;; esac; done
for d in $(ls $M/drivers/net); do case $d in veth.ko.xz|dummy.ko.xz|vrf.ko.xz|bonding|macvlan.ko.xz|ipvlan|vxlan|geneve.ko.xz|tun.ko.xz|bareudp.ko.xz|wireguard|ifb.ko.xz|nlmon.ko.xz|netdevsim|team) ;; *) rm -rf $M/drivers/net/$d;; esac; done
depmod -b $R $KV
mkdir -p $R/root/lab && cp /lab/*.sh $R/root/lab/ && chmod +x $R/root/lab/*.sh
rm -rf $R/usr/lib/udev/hwdb.bin $R/usr/lib/udev/hwdb.d $R/usr/lib/x86_64-linux-gnu/gconv $R/var/lib/dpkg/info/*.md5sums $R/var/log/*
du -sm $R/* $R/usr/* $R/usr/lib/* 2>/dev/null | sort -n | tail -12
cat > $R/sbin/qinit <<'EOI'
#!/bin/sh
mount -t proc proc /proc; mount -t sysfs sys /sys; mount -t devtmpfs dev /dev 2>/dev/null
mkdir -p /dev/pts; mount -t devpts devpts /dev/pts; mount -t tmpfs tmpfs /run; mount -t tmpfs tmpfs /tmp
mount -t bpf bpf /sys/fs/bpf 2>/dev/null; mount -t debugfs debugfs /sys/kernel/debug 2>/dev/null
hostname lab; ip link set lo up
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin HOME=/root TERM=dumb
echo "QINIT-READY $(cut -d' ' -f1 /proc/uptime)"
while true; do setsid sh -c 'exec /bin/bash -i </dev/ttyS0 >/dev/ttyS0 2>&1'; done
EOI
chmod +x $R/sbin/qinit
echo 'PS1="lab# "' >> $R/root/.bashrc
# initramfs
I=/work/initrd; mkdir -p $I/bin $I/mods $I/dev $I/proc $I/sys $I/newroot
cp /usr/bin/busybox $I/bin/busybox
for m in drivers/block/virtio_blk arch/x86/crypto/crc32c-intel crypto/crc32c_generic fs/jbd2/jbd2 fs/mbcache lib/crc16 fs/ext4/ext4; do
  xz -dc /lib/modules/$KV/kernel/$m.ko.xz > $I/mods/$(basename $m).ko; done
cat > $I/init <<'EOI'
#!/bin/busybox sh
/bin/busybox --install -s /bin
mount -t proc proc /proc; mount -t sysfs sys /sys; mount -t devtmpfs dev /dev
for m in virtio_blk crc32c-intel crc32c_generic jbd2 mbcache crc16 ext4; do insmod /mods/$m.ko 2>/dev/null; done
i=0; while [ ! -b /dev/vda ] && [ $i -lt 200 ]; do sleep 0.05; i=$((i+1)); done
mount -t ext4 -o rw,noatime /dev/vda /newroot || { echo MOUNT FAILED; exec sh; }
umount /proc /sys; mount --move /dev /newroot/dev 2>/dev/null || umount /dev
exec switch_root /newroot /sbin/qinit
EOI
chmod +x $I/init
(cd $I && find . | cpio -o -H newc | gzip -9) > /out/initrd.gz
SZ=$(du -sm $R | cut -f1); IMG=$((SZ*115/100+24))
rm -f /out/disk.img; mke2fs -q -t ext4 -O ^has_journal -L root -d $R /out/disk.img ${IMG}M
du -sm $R; ls -la /out
