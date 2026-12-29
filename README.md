# Network Lab

A course for learning networking on real Linux, in the browser, on a phone as well as a computer.
Every lab is a small network of real Linux hosts, built as network namespaces inside one guest. The
learner types real commands (`ip`, `ping`, `traceroute`, `tcpdump`, `nft`, `birdc`) and fixes real
faults.

"Network Lab" is a working title. The course follows the shared rules in
[course-and-lab-shared](https://github.com/snowch-labs/course-and-lab-shared), as C Foundry does.

## Status

Chapters 1 to 13 are drafted in full in `docs/chapters/`. The course site is online at
<https://snowch-labs.github.io/network-lab/>: the home page with the whole plan, all of
chapters 1 to 10, and the manual reader. The other chapters are planned.

- [`plan.json`](plan.json): every part and chapter in order, in C Foundry's form. Five parts, plus two
  optional ones (data-centre networks; eBPF and fast paths).
- [`docs/course-plan.md`](docs/course-plan.md): the lessons planned for every chapter, how a network
  lesson uses the lesson form, what the runtime has to provide, and the decisions that are the owner's.
- [`docs/chapters/first-network.md`](docs/chapters/first-network.md): chapter 1, "Your first
  network", with all four lessons and the chapter task written out in full and checked in a real guest. All online.
- [`docs/chapters/ethernet-arp.md`](docs/chapters/ethernet-arp.md): chapter 2, "Ethernet and ARP", with
  all five lessons and the chapter task written out in full and checked in a real guest. All online.
- [`docs/chapters/subnets.md`](docs/chapters/subnets.md): chapter 3, "Addresses and subnets", with
  all four lessons and the chapter task written out in full and checked in a real guest. All online.
- [`docs/chapters/switches.md`](docs/chapters/switches.md): chapter 4, "Switches and broadcasts", with
  all four lessons and the chapter task written out in full and checked in a real guest. All online.
- [`docs/chapters/routers.md`](docs/chapters/routers.md): chapter 5, "Routers and forwarding", with
  all five lessons and the chapter task written out in full and checked in a real guest. All online.
- [`docs/chapters/routing-tables.md`](docs/chapters/routing-tables.md): chapter 6, "Routing tables", with
  all four lessons and the chapter task written out in full and checked in a real guest. All online.
- [`docs/chapters/icmp-mtu.md`](docs/chapters/icmp-mtu.md): chapter 7, "ICMP, TTL and packet size", with
  all four lessons and the chapter task written out in full and checked in a real guest. All online.
- [`docs/chapters/dhcp-dns.md`](docs/chapters/dhcp-dns.md): chapter 8, "DHCP and DNS", with
  all five lessons and the chapter task written out in full and checked in a real guest. All online.
- [`docs/chapters/nat.md`](docs/chapters/nat.md): chapter 9, "Address translation", with
  all three lessons and the chapter task written out in full and checked in a real guest. All online.
- [`docs/chapters/firewalls.md`](docs/chapters/firewalls.md): chapter 10, "Firewalls", with
  all four lessons and the chapter task written out in full and checked in a real guest. All online.
- [`docs/chapters/ipv6.md`](docs/chapters/ipv6.md): chapter 11, "IPv6", with
  all seven lessons and the chapter task written out in full and checked in a real guest. Its pages are not online yet.
- [`docs/chapters/ports-udp.md`](docs/chapters/ports-udp.md): chapter 12, "Ports and UDP", with
  all four lessons and the chapter task written out in full and checked in a real guest. Its pages are not online yet.
- [`docs/chapters/tcp-connections.md`](docs/chapters/tcp-connections.md): chapter 13, "TCP connections", with
  all five lessons and the chapter task written out in full and checked in a real guest. All online.
- [`docs/projects/small-office.md`](docs/projects/small-office.md): the optional project of Part 1, "Wire up a small
  office", in five steps, checked in a real guest. Online.
- [`manuals/`](manuals/): the manual pages of the course's tools, from Debian 12, built by
  `manuals/build.sh` and checked by `manuals/check.py`. The site's **Manuals** control, its page
  [`manuals/`](https://snowch-labs.github.io/network-lab/manuals/) and `man PAGE` in a lesson's terminal
  show each page whole, with its licence; they work offline once opened (`site/manuals.mjs`), as the whole course does once saved (below).
- [`site/`](site/): the course site, published byte for byte. It uses the shared app shell
  (`site/shell/`, copied by `shell_import.py`), as C Foundry does.
- [`scenarios/`](scenarios/): the networks for those lessons, in the shared scenario format
  (hosts, networks, faults and checks in YAML, compiled by `course-and-lab-shared/platform/scenario`).
- [`spike/`](spike/): the engine spike that came first: v86 and qemu-wasm compared, phone results,
  and the test pages. See [`spike/README.md`](spike/README.md).

## The course site

The site is made the way C Foundry's is:

- `site/shell/` holds copies of the shared app shell (`course-and-lab-shared/platform/shell/src`) at
  one commit. `shell.sha256` pins each copy, `shared.sha256` the other shared files the checks use.
  `python3 -B shell_import.py COMMIT` moves the course to another shared commit.
- `contents.py` writes the home page's contents from `plan.json` and the chapter pages, chapter 5's
  lesson rows from `docs/chapters/routers.md`, and the plain list of pages on `site/manuals/`. It also
  writes `site/course.json`, the number of chapters that <https://snowch-labs.github.io/> shows.
- `site/lesson-form.mjs` runs every lesson of chapters 1 to 10 and their tasks; a lesson's own `lesson.mjs`
  has only its networks, checks and hints. `site/project.mjs` runs a part's project: several checked steps on
  one network that goes on from step to step. Every lesson and project uses one machine, `site/lessons/machine/`: the
  v86 emulator, its BIOS files, the saved state that `spike/v86/bench/coursesnap.mjs` saves, and their one
  `NOTICE.txt`. `tests/site_test.py` fails if a lesson's folder ships its own machine or emulator.
- `build.py` checks every input against its pin and copies `site/`, and the manual set to `manuals/`,
  into `.work/web/network-lab/`.
  `course.sha256` lists every file of the site, and `pages.sha256` the digest of the built inventory.
  After any change of `site/`, run `python3 -B build.py seal` and review the diff. It also writes
  `site/course-files.json`; `build.py preflight` refuses a stale one.
- Offline, the course is a course of small pages that pins no runtime (the shared
  `docs/offline-update-design.md`, "A course of small pages"). `site/course-files.json` lists every
  file of the built site, the machine and the manual set included, with its size and SHA-256, and
  `"runtime": null`. CI checks it with the shared `site/shell/course-files.mjs --no-runtime --check`.
  Settings saves the whole course with one button (`shell/course-offline.mjs`); without that, the
  pages and files a visit reads are kept. `site/sw.js` is the shared `shell/course-worker.js`, which
  reads that copy when the site does not answer. `tests/offline-browser.cjs` saves the course, ends
  every connection, opens every page, and runs a command in a lesson's hosts.
- `.github/workflows/pages.yml` runs the checks below on every pull request, and on main deploys the
  built site to GitHub Pages.
  Each `tests/NAME-browser.cjs` runs in a job of its own, side by side with the others.
- [`docs/writing-a-chapter.md`](docs/writing-a-chapter.md): how a chapter is written, checked and put online.

### Verify locally

Use Linux with Python 3.11+, Git, Node 22+, npm and Chromium or Chrome. Run in a fresh checkout. The
build downloads nothing.

~~~sh
set -eu
mkdir -p .work
git clone --no-checkout https://github.com/snowch-labs/course-and-lab-shared.git .work/shared
git -C .work/shared checkout --detach 7d5628ea73d6bf43537918123d883511ecd403a8
python3 -B build.py preflight
python3 -B tests/site_test.py
python3 -B manuals/check.py
python3 -B build.py
node .work/shared/platform/shell/scripts/course-style.mjs --own network-lab.css .work/web/network-lab
sha256sum --check pages.sha256
python3 -B build.py verify
npm ci --prefix .work/shared/templates/minimal-lab/tests --ignore-scripts --no-audit --no-fund
export NODE_PATH="$PWD/.work/shared/templates/minimal-lab/tests/node_modules"
export CHROMIUM=/usr/bin/chromium
for t in tests/*-browser.cjs; do node "$t" .work/web; done   # every chapter and project at 390 and 1200 px
~~~

Adjust CHROMIUM for the installed browser. `node tests/serve.cjs .work/web` serves the built site at
<http://127.0.0.1:8157/network-lab/>, as GitHub Pages does.

## The engine

The course runs 32-bit v86 with a small Debian guest, so that it works on a phone. This is an
exception to the shared v64 rule, approved on 2026-12-27: see "The engine" in the course plan.

## Check a scenario

```sh
git clone https://github.com/snowch-labs/course-and-lab-shared.git
cd course-and-lab-shared/platform/scenario && npm install
node bin/scenario.js validate ../../../network-lab/scenarios/r1-to-r4/scenario.yaml
node bin/scenario.js build ../../../network-lab/scenarios/r1-to-r4/scenario.yaml -o /tmp/r1-to-r4
```

In the guest, as root: `LAB_TIMEOUT_SCALE=10 sh up.sh`, then `sh checks/reaches-r4.sh`;
`sh faults/r3-not-forwarding.apply.sh` breaks it.

## Licence

MIT (see [LICENSE](LICENSE)), for this repository's own files. The guest, emulators and Debian
packages that the labs use keep their own licences.
