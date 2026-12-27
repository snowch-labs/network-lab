# Lesson 5.4 prototype

A working page for lesson 5.4, "Why can't r1 reach r4?", in the four-step lesson form, with a
terminal that has one tab per router and a real Check. It runs v86 in the page (the course's
approved exception to the v64 rule) and opens from a snapshot of the guest with the example network
already built. The fix step's network is built in the running guest when the learner first needs it.

`index.html` is the page. It also needs `libv86.js`, `v86.wasm`, `bios.json` and the snapshot,
packed as base64 JSON in `lab-0.json` to `lab-2.json` (about 32 MB), which are build outputs:

1. Build the guest with `spike/v86/guest/build-min.sh` (it copies `scenarios/` compiled into
   `guest/scn/`, and the `on`, `lab-up` and `lab-check` tools from `spike/v86/guest/lesson/`).
2. `node spike/v86/bench/lessonsnap.mjs` boots it, checks both networks, and saves the snapshots.
3. gzip the example snapshot and split it into the three JSON files.
4. `node spike/v86/bench/lessontest.mjs` drives the page: guess, run, terminal, Stop, fix, Check.

Not yet: saving the learner's progress between visits, and the course's shared shell and styles.
