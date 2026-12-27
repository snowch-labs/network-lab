# Network Lab

A course for learning networking on real Linux, in the browser, on a phone as well as a computer.
Every lab is a small network of real Linux hosts, built as network namespaces inside one guest. The
learner types real commands (`ip`, `ping`, `traceroute`, `tcpdump`, `nft`, `birdc`) and fixes real
faults.

"Network Lab" is a working title. The course follows the shared rules in
[course-and-lab-shared](https://github.com/snowch-labs/course-and-lab-shared), as C Foundry does.

## Status

Planning. No lesson page is built yet.

- [`plan.json`](plan.json): every part and chapter in order, in C Foundry's form. Five parts, plus two
  optional ones (data-centre networks; eBPF and fast paths).
- [`docs/course-plan.md`](docs/course-plan.md): the lessons planned for every chapter, how a network
  lesson uses the lesson form, what the runtime has to provide, and the decisions that are the owner's.
- [`docs/chapters/first-network.md`](docs/chapters/first-network.md): chapter 1, "Your first
  network", with all four lessons and the chapter task written out in full and checked in a real guest.
- [`docs/chapters/routers.md`](docs/chapters/routers.md): chapter 5, "Routers and forwarding", with
  lesson 5.4 "Why can't r1 reach r4?" written out in full and checked in a real guest.
- [`scenarios/`](scenarios/): the networks for those lessons, in the shared scenario format
  (hosts, networks, faults and checks in YAML, compiled by `course-and-lab-shared/platform/scenario`).
- [`spike/`](spike/): the engine spike that came first: v86 and qemu-wasm compared, phone results,
  and the test pages. See [`spike/README.md`](spike/README.md).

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
