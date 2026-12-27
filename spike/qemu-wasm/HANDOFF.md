# QEMU-wasm spike handoff
## Done
- ktock/qemu-wasm: no releases; README = build-from-source via emscripten docker. BUT prebuilt binaries exist in
  github.com/ktock/qemu-wasm-demo-images (cloned to dl/qemu-wasm-demo-images, 879 MB, commit b7c549b 2025-08-28).
  ktock.github.io is blocked by proxy, github clone works.
- Server: scripts/serve.mjs (COOP/COEP/CORP, Range, byte counter at /__bytes, /__reset). Running on 127.0.0.1:8090, root www/.
- Driver: scripts/drive.mjs URL steps.json logfile (Playwright, renderer RSS poll, timings).
- www/pty.js = headless stand-in for xterm-pty slave. MUST patch TTY poll non-blocking after init (as demo does), else main loop stalls.
- Prebuilt Alpine 3.21 x86_64 (kernel 6.12.43-virt) boots to login in ~72 s; 147.7 MB downloaded; renderer RSS ~1.6-1.9 GB.
  Needed kernel arg no_timer_check (else IO-APIC timer panic).
- Alpine shell: kernel 6.12.43-virt x86_64, NO /sys/kernel/btf/vmlinux, busybox ip (no netns). login ~61-72 s.
- Debian trixie amd64 guest built: build/mkroot.sh (container qwroot:1 image), build/pack.sh -> build/out/{vmlinuz,initrd.gz,disk.img}
  (custom busybox initramfs, /sbin/qinit init, bash on ttyS0, prompt 'lab# '). Page www/deb/index.html (disk.img.gz decompressed via DecompressionStream).
- Debian boot to shell 41 s, BTF present (bpftool dump works), netns+veth+ping OK, bird 2.17.6. 130 MB downloaded, renderer RSS 1.97 GB.
- Ring test done (see REPORT.md). Microbench, smp, memory and tb-size variants done. Logs in logs/.
## In progress
- nothing; spike complete. Server on 8090 stopped.
## Next
- Optional: own emscripten build with smaller INITIAL_MEMORY; try on a real phone; lazy disk.
## How to resume
- cd scratchpad/qemuwasm/www && node ../scripts/serve.mjs . 8090 &
- node scripts/drive.mjs 'http://127.0.0.1:8090/deb/index.html?m=256M&tb=64' scripts/deb_micro.json logs/X.log
- Rebuild disk: cd build && docker run --rm -v $PWD/pack.sh:/pack.sh:ro -v $PWD/lab:/lab:ro -v $PWD/out:/out qwroot:1 /pack.sh; gzip -1 -c out/disk.img > ../www/deb/disk.img.gz
## Open questions
- Does a 2.3 GB shared wasm memory allocate on mid-range Android Chrome? Why does smp>1 hang?
