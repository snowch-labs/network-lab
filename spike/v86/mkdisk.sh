#!/bin/sh
# Re-pack disk.img from rootfs.tar plus the current lab scripts (no package downloads).
cd "$(dirname "$0")"
docker run --rm -v $PWD/out:/out -v $PWD/guest:/src debian:bookworm sh -c '
mkdir /r && tar -C /r -xpf /out/rootfs.tar && mkdir -p /r/root/lab && cp /src/lab/*.sh /r/root/lab/ && chmod +x /r/root/lab/*.sh && mkdir -p /r/dev /r/proc /r/sys /r/tmp /r/run && chmod 1777 /r/tmp && cp /src/init /r/sbin/lab-init && chmod +x /r/sbin/lab-init && cp -r /src/scn /r/root/scn &&
rm -f /out/disk.img && mke2fs -q -t ext4 -O ^has_journal,^metadata_csum,^64bit -L root -d /r /out/disk.img 320M'
