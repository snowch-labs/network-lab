# in the guest: mount the image that the page put into the 9p folder, and switch zram swap on
mkdir -p /sw-frr; mount -t squashfs -o loop,ro ${IMG:-/tmp/frr.sqfs} /sw-frr; sh /sw-frr/install.sh
[ "$1" = nozram ] || { modprobe zram 2>/dev/null || { insmod /tmp/zsmalloc.ko; insmod /tmp/zram.ko; }; echo ${2:-lzo-rle} > /sys/block/zram0/comp_algorithm; echo ${1:-128M} > /sys/block/zram0/disksize; mkswap /dev/zram0 >/dev/null; swapon /dev/zram0; echo 100 > /proc/sys/vm/swappiness; echo 0 > /proc/sys/vm/page-cluster; }
