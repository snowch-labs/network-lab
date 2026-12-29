# EVPN trial

What was tried on 2026-12-29 for chapter 28. Not part of the site, and not for main. The result: BIRD 2.20.1, built for Debian 12
i386, does EVPN in the course's guest. FRR 8.4.4 does too, but five routers need about 75 MB.

| File | What it is |
|---|---|
| `build-bird.sh` | Builds BIRD in `debian:bookworm` (linux/386). Slim: `CF=-Os TAG=-slim PROTO=bgp,bridge,evpn,l3vpn,ospf,static,pipe`. Its source is Debian sid's: pin it by a date of snapshot.debian.org |
| `birdlab.sh`, `lab.sh` | The trial network: two spines, three leaves, three hosts. `birdlab.sh` reads the first half of `lab.sh`; the rest of `lab.sh` is FRR's |
| `birdcheck.sh`, `birdmove.sh [stale]` | The checks, and a host that moves |
| `build-frr-image.sh`, `install.sh`, `load.sh`, `check.sh`, `move.sh`, `frrstale.sh` | The same for FRR |
| `guestd.mjs`, `env.sh` | Drive a guest over HTTP. The paths are those of the trial. `/put` needs a guest with 9p; `/puts` works with the site's machine |
| `out-*.txt` | The outputs. `guest` ran in v86, `ctr` in a container |
