#!/bin/bash
# runs inside debian:trixie container; output to /out
set -euxo pipefail
sed -i 's#http://#https://#g' /etc/apt/sources.list.d/debian.sources
echo "Acquire::https::CAInfo \"/etc/ssl/certs/ca-certificates.crt\";" > /etc/apt/apt.conf.d/99ca
apt-get update -q
DEBIAN_FRONTEND=noninteractive apt-get install -y -q --no-install-recommends linux-image-amd64 bird2 iproute2 kmod procps busybox-static iputils-ping bpftool e2fsprogs xz-utils cpio zstd ca-certificates
KV=$(ls /lib/modules | head -1); echo $KV > /out/kver
cp /boot/vmlinuz-$KV /out/vmlinuz; cp /boot/config-$KV /out/config
grep -E 'CONFIG_(VIRTIO_PCI|VIRTIO_BLK|EXT4_FS|DEBUG_INFO_BTF|VETH|NET_NS|BPF_SYSCALL|SERIAL_8250)=' /boot/config-$KV
modprobe -S $KV --show-depends virtio_blk ext4 virtio_pci 2>&1 | tee /out/deps
