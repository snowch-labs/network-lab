sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources; apt-get update -qq; cd /tmp
apt-cache search linux-image-6.1.0 | grep 686 | tail -5
apt-get download linux-image-6.1.0-59-686 2>&1 | tail -1; mkdir -p /k; dpkg-deb -x linux-image*.deb /k
cd /k; grep -E 'CONFIG_(SWAP|ZRAM|ZSMALLOC|KSM|ZSWAP|DEVMEM|STRICT_DEVMEM|IO_STRICT_DEVMEM|NET_9P|NET_9P_VIRTIO|9P_FS|VIRTIO|VIRTIO_PCI|LZO_COMPRESS|CRYPTO_LZO|CRYPTO_LZ4|CRYPTO_ZSTD|ZRAM_DEF.*|SCSI_VIRTIO|VIRTIO_BLK|BLK_DEV_SR|ATA_PIIX|MODULE_SIG.*|HIGHMEM.*|MTD_PHRAM|BLK_DEV_PMEM|FB_.*VESA|UIO.*|MTD_.*|NETDEVICES)=' boot/config*
mkdir -p /out/mods; cp $(find . -name 'zram.ko' -o -name zsmalloc.ko -o -name lz4.ko -o -name 'lz4*.ko' -o -name zstd.ko -o -name 'lzo*.ko' -o -name '9p*.ko' -o -name 'virtio*.ko' -o -name netfs.ko -o -name fscache.ko -o -name 'phram.ko' -o -name 'mtd*.ko' -o -name 'slram.ko') /out/mods/; ls -l /out/mods
