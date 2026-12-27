# Network lab engine spike

A one-day spike for a browser-based networking course whose goal is: **an OS that is as real as possible, running in WebAssembly, usable on a phone, that takes learners to an advanced level.**

The design under test: **one real Linux kernel in the browser, with many routers built from network namespaces** (veth pairs, BIRD for BGP), instead of one emulated machine per node.

## Result

**v86 is the main engine.** QEMU compiled to WebAssembly works and gives a 64-bit guest with BTF (modern eBPF), but it is too heavy for phones today. Keep it as a possible desktop-only "advanced eBPF" track.

| Measure (headless Chromium, 4-core cloud VM) | v86, 32-bit Debian 12 | qemu-wasm, 64-bit Debian 13 |
|---|---|---|
| Cold boot to shell | 21–27 s | 34–41 s |
| Restore from snapshot | under 1 s after download | not tested |
| Build 6 routers (namespaces + BIRD) | 4–8 s | 30–38 s |
| BGP convergence (6-router eBGP ring) | about 4.2 s | 2.2–4.9 s |
| Failover after a link cut | 150–260 ms | 1.0–2.2 s |
| Guest RAM used | 47 MB (initramfs image) / 19–23 MB (disk image) | about 42 MB |
| Minimum guest RAM | 128 MB (initramfs image) | – |
| Browser tab memory | about 410 MB at start, 500–630 MB after the lab | 1.25–2 GB |
| Download | 18 MB cold boot; 23 MB gzip snapshot | about 89–130 MB |
| BTF / modern eBPF tooling | no | yes |
| Hosting needs | plain static files (Range requests optional) | cross-origin isolation headers |

Not yet measured on a real phone.

### Findings worth keeping

- New network namespaces start with `net.ipv4.ip_forward=0`, so routers drop transit traffic until it is turned on. Good early lesson.
- The kernel's xz decompressor allocates the dictionary size: an initramfs packed with `xz -9` (64 MB dictionary) panics a 128 MB guest. Use `--lzma2=dict=1MiB`.
- Debian's `busybox-static` runs its own applets ahead of PATH, so `ip`, `date` etc. silently become BusyBox versions. The minimal image uses dash and bash instead.
- Debian 13 dropped 32-bit x86 kernels, and 32-bit has no BTF: the v86 path has a limited future. Watch qemu-wasm upstream.
- qemu-wasm costs about 75–215 ms per program launch, which is what makes script-heavy setup slow. Its prebuilt binary reserves 2.3 GB of shared memory; lowering that needs our own emscripten build.

## Layout

- `v86/guest/` builds the guest. `build-min.sh` makes the phone image: kernel plus a 10.9 MB xz initramfs with BusyBox, bash/dash, iproute2, BIRD 2, tcpdump, iperf3, nftables and only the network kernel modules. `build.sh` makes a full Debian root on a 320 MB ext4 disk.
- `v86/guest/lab/` holds the lab scripts: `bgp-ring.sh` (N routers in a ring, eBGP), `fail-link.sh`, `mem.sh`.
- `v86/web/dev-index.html` is the test page (`?mem=128`, `?img=disk`, `?state=<snapshot>`). `phone-index.html` is the page used for the phone test, loading the snapshot and BIOS as base64 JSON.
- `v86/bench/` holds the static server with Range support and the Playwright drivers (`drive.mjs` runs cold boot, snapshot, lab and restore, then writes `result-*.json`).
- `qemu-wasm/` holds the comparison: `REPORT.md`, the agent's `HANDOFF.md`, and its build and benchmark scripts.

## Rebuilding the v86 image

Needs Docker with 32-bit (linux/386) images, and HTTPS access to deb.debian.org.

```sh
cd v86
./run386.sh -v $PWD/guest:/src debian:bookworm sh /src/build-min.sh   # writes out/bzImage, out/initrd-min.img
# fetch v86 itself (BSD-2-Clause): npm pack v86, plus bios/seabios.bin and bios/vgabios.bin from github.com/copy/v86
# then put libv86.js, v86.wasm, the BIOS files, bzImage and initrd-min.img in web/ and run:
node bench/server.mjs web 8086 &
node bench/drive.mjs 128 min
```

`run386.sh` passes an HTTPS proxy into the container; edit it for your own network.

## Licences

v86 is BSD-2-Clause. QEMU is GPL-2.0. The Debian packages in the guest images keep their own licences. The scripts and pages in this repository are under the MIT licence (see `LICENSE`). That covers this repository's own files only, not the v86, QEMU or Debian software they download or build.
