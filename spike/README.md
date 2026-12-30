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

### On a real phone

Samsung Galaxy S22 Ultra (Exynos 2200, 8 GB), in the Claude Android app's web view, using `phone-index.html`:

| Measure | S22 Ultra | Cloud VM | Phone vs VM |
|---|---|---|---|
| Instant start, total | 4.7 s (4.0 s to download 31 MB, 0.7 s to restore) | under 1 s (local files) | network time |
| Build 6 routers | 14.0 s | 4–8 s | about 2–3× slower |
| BGP convergence | 3.9 s | about 4.2 s | the same |
| Failover after a link cut | 538 ms | 150–260 ms | about 2–3× slower |
| Guest RAM used | 47 of 95 MB | 47 of 95 MB | the same |

- The phone's CPU runs the emulator about 2–3× slower than the cloud VM, not 10×: phones are a workable target.
- Convergence is bounded by BIRD's timers, not the CPU, so protocol behaviour looks the same on every device.
- The slow step is building the topology, because the script launches about 150 short processes and process launch is the expensive part under emulation. The fix is a snapshot per lab with the topology already built: `lab-prebuilt-index.html` opens straight into the converged 6-router ring (`bench/make-lab-snapshot.mjs` makes that snapshot).

The pre-built lab on the same phone (`lab-prebuilt-index.html`):

| Step | Build the lab after opening | Pre-built lab snapshot |
|---|---|---|
| Snapshot download (about 31 MB) | 4.0 s | 3.9 s |
| Restore | 0.7 s | 0.7 s |
| Build routers and converge | 14.0 s + 3.9 s | none: already running |
| Confirm 5 routes and 12 BGP sessions | none | 2.4 s |
| **Ready to use** | **about 22.6 s** | **7.0 s** |
| Failover after a link cut | 538 ms | 787 ms (single runs; likely noise) |

- Shipping each lab as its own snapshot makes it about 3× faster to open.
- Most of what remains is the download. Base64 in JSON (needed on the artifact host) adds about a third; plain static hosting would serve the 24 MB gzip file directly.
- The 2.4 s check runs `birdc` six times; checking one router, or not checking, would remove most of it.
- Not yet tested: a cold boot on a phone, a low-memory Android, an iPhone.

Raw numbers: `v86/bench/result-phone-s22-ultra.json` and `v86/bench/result-phone-s22-ultra-prebuilt.json`.

### Findings worth keeping

- New network namespaces start with `net.ipv4.ip_forward=0`, so routers drop transit traffic until it is turned on. Good early lesson.
- The kernel's xz decompressor allocates the dictionary size: an initramfs packed with `xz -9` (64 MB dictionary) panics a 128 MB guest. Use `--lzma2=dict=1MiB`.
- Debian's `busybox-static` runs its own applets ahead of PATH, so `ip`, `date` etc. silently become BusyBox versions. The minimal image uses dash and bash instead.
- Debian 13 dropped 32-bit x86 kernels, and 32-bit has no BTF: the v86 path has a limited future. Watch qemu-wasm upstream.
- qemu-wasm costs about 75–215 ms per program launch, which is what makes script-heavy setup slow. Its prebuilt binary reserves 2.3 GB of shared memory; lowering that needs our own emscripten build.

## Layout

- `v86/guest/` builds the guest. `build-min.sh` makes the phone image: kernel plus a 10.9 MB xz initramfs with BusyBox, bash/dash, iproute2, BIRD 2, tcpdump, iperf3, nftables and only the network kernel modules. The programs from chapter 8 on (dnsmasq, Unbound, dig, dhclient, nc, socat, wg, ssh, curl, openssl, nginx, tinyproxy, keepalived) are inside it in a compressed image, which `init-min` mounts at `/sw`; `guest/etc/` has their settings. With them the initramfs has 26 MB. `build.sh` makes a full Debian root on a 320 MB ext4 disk.
- `v86/guest/lab/` holds the lab scripts: `bgp-ring.sh` (N routers in a ring, eBGP), `fail-link.sh`, `mem.sh`.
- `v86/web/dev-index.html` is the test page (`?mem=128`, `?img=disk`, `?state=<snapshot>`). `phone-index.html` is the page used for the phone test: it resumes a booted machine, loading the snapshot and BIOS as base64 JSON. `lab-prebuilt-index.html` resumes a snapshot of the running 6-router lab and checks that all 12 BGP sessions are up.
- `v86/bench/` holds the static server with Range support and the Playwright drivers (`drive.mjs` runs cold boot, snapshot, lab and restore, then writes `result-*.json`; `make-lab-snapshot.mjs` saves a snapshot of the built lab; `phonetest.mjs` and `phonetest2.mjs` drive the two phone pages with phone emulation).
  `first-network.mjs` runs every command that a chapter quotes, one guest per lesson, and compares the results: `--steps ./FOLDER-steps.mjs`
  names the chapter, and names of sections run only those, such as `1.2-ex 1.2-fix`. Without a built guest in `v86/web/` it runs the site's own machine.
- `qemu-wasm/` holds the comparison: `REPORT.md`, the agent's `HANDOFF.md`, and its build and benchmark scripts.

`v86/bench/run-lesson.mjs` runs a file of guest commands and records what each prints; it checked the commands that chapter 5 quotes. Its header says how to start it.

## Rebuilding the v86 image

Only for a new program, kernel module or change of `init-min` or `guest/`. The networks are not in the image: each bench script
compiles what it needs from `../scenarios/` and puts it into the guest (`v86/bench/networks.mjs`), as a lesson's page does.

Needs Docker with 32-bit (linux/386) images, and HTTPS access to deb.debian.org.

```sh
cd v86
./run386.sh -v $PWD/guest:/src debian:bookworm sh /src/build-min.sh   # writes out/bzImage, out/initrd-min.img, out/packages.txt
# fetch v86 itself (BSD-2-Clause): npm pack v86@0.5.530, plus bios/seabios.bin and bios/vgabios.bin (LGPL-3.0) from
# github.com/copy/v86 at 02983caf881d0f6b45552d112bf71487185ec33f; site/lessons/machine/NOTICE.txt names their sources
# then put libv86.js, v86.wasm, the BIOS files, bzImage and initrd-min.img in web/ and run:
node bench/server.mjs web 8086 &
node bench/drive.mjs 128 min
```

`run386.sh` passes an HTTPS proxy into the container; edit it for your own network.

`out/licences.txt` has the copyright file of each package and the licence texts: commit it as
`site/lessons/machine/LICENCES-guest.txt`. `out/packages.txt` lists the Debian packages in that image and the date of each archive the build
used. Commit it as `guest/packages.txt` together with snapshots made from the same image: the
lessons' `NOTICE.txt` names its build time, and `tests/site_test.py` checks that they agree. To repeat
a build from the archive as it was, add `-e DEBIAN_SNAPSHOT=YYYYMMDDTHHMMSSZ` (a snapshot.debian.org
time) to `run386.sh`; this needs access to snapshot.debian.org.

A lesson's snapshot: with the image in `web/` and `node bench/server.mjs web 8086 &`, run
`node bench/lessonsnap.mjs` (`CHROMIUM` names the browser if Playwright has none). It boots the guest
with 128 MiB, brings up the lesson's networks, checks them, and saves `out/lesson-example.bin`; then
`gzip -9 -k out/lesson-example.bin` makes the lesson's `lab.bin.gz`.

## Licences

v86 is BSD-2-Clause. QEMU is GPL-2.0. The Debian packages in the guest images keep their own licences. The scripts and pages in this repository are under the MIT licence (see `LICENSE`). That covers this repository's own files only, not the v86, QEMU or Debian software they download or build.
