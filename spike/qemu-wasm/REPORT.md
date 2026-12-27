# QEMU-wasm engine spike: report (2026-12-27)

## What ran
- **ktock/qemu-wasm**, prebuilt `qemu-system-x86_64.wasm` taken from github.com/ktock/qemu-wasm-demo-images
  (commit b7c549b, 2025-08-28). The qemu-wasm repo itself has no releases; its README only documents an emscripten docker build.
  No build was needed.
- Guest 1: the demo's Alpine 3.21 image (kernel 6.12.43-virt, x86_64). Boots to login in 61-72 s. No BTF, busybox `ip` (no netns). Only used as a smoke test.
- Guest 2 (the one measured): **Debian 13 trixie amd64**, kernel 6.12.122+deb13-amd64, bird 2.17.6, iproute2, bpftool.
  Built here: build/mkroot.sh + build/pack.sh. The disk is an ext4 image, and a custom busybox initramfs (1.7 MB) loads virtio_blk and ext4.
  `/sbin/qinit` gives bash on ttyS0, not systemd. Same lab scripts as v86 (bgp-ring.sh, fail-link.sh, mem.sh).
- Headless Chromium 159, 4-core container, `-M pc -smp 1 -accel tcg`. Kernel args need `no_timer_check` (without it the IO-APIC timer check panics).

## Results (Debian amd64, -m 512M, tb-size 500 unless noted)
| metric | qemu-wasm x86_64 | v86 baseline (i386) |
|---|---|---|
| 64-bit guest | yes (x86_64) | no |
| /sys/kernel/btf/vmlinux | yes (4.9 MB, `bpftool btf dump` works) | no |
| cold boot to shell | 34-41 s (guest uptime at init ~30 s) | 26-27 s |
| netns + veth | works (ping across a veth into a netns) | works |
| ring setup (6 routers) | 30.6-38 s (warm second run 32-36 s) | ~3.8 s |
| BGP convergence | 2.2-4.9 s | ~4.1 s |
| link-cut reconvergence | 1.0-2.2 s | ~150 ms |
| guest RAM used (with ring) | 41-42 MB (`free`), bird 18.5 MB over 6 processes | 19-23 MB |
| renderer RSS max | 1.92-2.0 GB at 512M/tb500; 1.25 GB at 256M/tb64; 1.11 GB at 160M/tb32 | ~520 MB |
| bytes downloaded (served uncompressed, disk gzip-1) | 121-130 MB | n/a |
| bytes if wasm gzip-9, disk gzip-9 | about 14.4 + 12 kernel + 1.7 initrd + 60.5 disk + 0.5 roms = ~89 MB | n/a |
| cross-origin isolation | **required** (pthreads + SharedArrayBuffer) | not required |

- Process spawn is the bottleneck: fork+exec of /bin/true takes ~75 ms, and `ip link show` ~215 ms. Neither gets faster on repeat runs.
  `mitigations=off nopti` changed nothing. This is why setup is about 9x slower than v86. BIRD's own run time (convergence) is on par.
  Reconvergence is slower mostly because fail-link.sh polls by spawning `ip`.
- tb-size 32 MB halves the RSS saving but makes setup 86 s; 64 MB is a reasonable middle (setup 34-43 s).
- `-smp 2` boots, but the ring script hung (MTTCG). `-smp 4` never reached init. Use 1 vCPU.
- The binary is linked with a **fixed 2.3 GB shared wasm memory** (INITIAL_MEMORY 2411724800). That's risky on phones. Lowering it needs our own emscripten rebuild.
- The guest RAM and the TB cache look fully resident (RSS falls almost 1:1 with -m and tb-size). The disk image sits in MEMFS (JS memory). There is no lazy disk loading.

## Hosting
- COOP `same-origin` + COEP `require-corp` (or the coi-serviceworker hack that the demo uses on GitHub Pages).
- Static files only. Serve the wasm with gzip/brotli. The demo's TTY needs a patch to make poll non-blocking, or QEMU's main loop stalls.

## Licences
- qemu-wasm: QEMU, GPL-2.0 (firmware blobs have their own licences). Demo repo: Apache-2.0. xterm-pty, xterm.js and coi-serviceworker: MIT.
- container2wasm: Apache-2.0 (output bundles Bochs LGPL-2.1, TinyEMU MIT, or QEMU GPL-2.0). Its `--to-js` path *is* qemu-wasm, so it is not a separate engine. Its WASI paths (Bochs/TinyEMU) have no JIT. Not tried.
- Debian guest: DFSG packages. Kernel GPL-2.0, BIRD GPL-2.0+.

## Not measured
- Real phone (any). aarch64/riscv64 guests (no prebuilt riscv64; arm64 rootfs would need binfmt/cross build).
- Snapshot/restore. Lazy disk loading. Our own emscripten build (lower memory cap, stripped wasm). container2wasm hands-on.
- Guest networking to the outside (not needed for netns labs).

## Recommendation
Keep v86 as the primary engine. qemu-wasm does deliver a real 64-bit Debian with BTF, netns and BIRD. But it spawns processes ~9x slower, uses 2-4x the renderer memory (1.1-2 GB), needs cross-origin isolation, and reserves 2.3 GB of wasm memory. Those are phone-hostile. Reserve qemu-wasm for an optional "advanced / eBPF" track on desktop. Revisit after an own build with lower INITIAL_MEMORY, or once upstream QEMU merges the wasm TCG backend.
