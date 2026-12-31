# Network Lab

A course for learning networking on real Linux, in the browser, on a phone as well as a computer.
Every lab is a small network of real Linux hosts, built as network namespaces inside one guest. The
learner types real commands (`ip`, `ping`, `traceroute`, `tcpdump`, `nft`, `birdc`) and fixes real
faults.

"Network Lab" is a working title. The course follows the shared rules in
[course-and-lab-shared](https://github.com/snowch-labs/course-and-lab-shared), as C Foundry does.

## Status

The course site is online at <https://snowch-labs.github.io/network-lab/>. Its home page has the whole plan and says which
chapters are online. Nothing here has to be changed when a chapter goes online.

- [`plan.json`](plan.json): every part and chapter in order, in C Foundry's form. Five parts, plus three
  optional ones (data-centre networks; eBPF and fast paths; Rebuild real systems, which has projects in place of chapters).
- [`docs/course-plan.md`](docs/course-plan.md): the lessons planned for every chapter, how a network
  lesson uses the lesson form, what the runtime has to provide, and the decisions that are the owner's.
- [`docs/chapters/`](docs/chapters/): one document for each chapter that is written, `FOLDER.md` with the folder of `plan.json`: every
  lesson and the chapter task in full, checked in a real guest.
- [`docs/projects/`](docs/projects/): the optional projects, one document for each, `FOLDER.md` with the folder of `plan.json`: one at the end
  of each of Parts 1 to 7, and the four of the part "Rebuild real systems". Each has four to six steps on one network, checked in a
  real guest. [`docs/writing-a-project.md`](docs/writing-a-project.md) says how the
  projects and the practice pages are written.
- [`docs/practice/`](docs/practice/): the optional practice pages, "Find the fault", one at the end of each of Parts 1 to 7: a network that the learner
  sees with its plan, broken by one of several faults at random. `site/practice.mjs` runs them.
- [`manuals/`](manuals/): the manual pages of the course's tools, from Debian 12, built and checked by
  shared's `platform/manuals` at the pinned shared commit (`manual_set.py`). The site's **Manuals** control, its page
  [`manuals/`](https://snowch-labs.github.io/network-lab/manuals/) and `man PAGE` in a lesson's terminal
  show each page whole, with its licence, in the shared manual reader (`site/shell/manuals.mjs` and `manual-reader.mjs`, set up by `site/manuals.mjs`). A lesson keeps the pages it names, and each page opened, for use offline; the whole set is kept once the course is saved (below).
- [`site/`](site/): the course site, published byte for byte. It uses the shared app shell
  (`site/shell/`, copied by `shell_import.py`), as C Foundry does.
- [`scenarios/`](scenarios/): the networks for those lessons, in the shared scenario format
  (hosts, networks, faults and checks in YAML, compiled by `course-and-lab-shared/platform/scenario`).
  `networks.mjs` compiles each into `site/networks/NAME.tar.gz`, about 6 KB, which a lesson puts into its machine.
- [`spike/`](spike/): the engine spike that came first: v86 and qemu-wasm compared, phone results,
  and the test pages. See [`spike/README.md`](spike/README.md).

## The course site

The site is made the way C Foundry's is:

- `site/shell/` holds copies of the shared app shell (`course-and-lab-shared/platform/shell/src`) at
  one commit. `shell.sha256` pins each copy, `shared.sha256` the other shared files the checks use.
  `python3 -B shell_import.py COMMIT` moves the course to another shared commit.
- `contents.py` writes the home page's contents from `plan.json` and the chapter pages that are there, in any order, each
  chapter page's lesson rows from `docs/chapters/FOLDER.md`, and the plain list of pages on `site/manuals/`. It also
  writes `site/course.json`, the number of chapters that <https://snowch-labs.github.io/> shows.
- `site/lesson-form.mjs` runs every lesson and every chapter task; a lesson's own `lesson.mjs`
  has only its networks, checks and hints. `site/project.mjs` runs a part's project: several checked steps on
  one network that goes on from step to step. Every lesson and project uses one machine, `site/lessons/machine/`: the
  v86 emulator, its BIOS files, the saved state that `spike/v86/bench/coursesnap.mjs` saves, and their one
  `NOTICE.txt`. The machine has the programs and one network, the one that is up in the saved state. `lab.mjs` loads the other
  networks of a page from `site/networks/` beside the machine, and unpacks each in the guest over the serial line. So a new
  network needs no new machine. `tests/site_test.py` fails if a lesson's folder ships its own machine or emulator.
- `build.py` checks every input against its pin and copies `site/`, and the manual set to `manuals/`,
  into `.work/web/network-lab/`.
  `course.sha256` lists every file of the site, and `pages.sha256` the digest of the built inventory.
  After any change of `site/` or `scenarios/`, run `python3 -B build.py seal` and review the diff. It also compiles the networks,
  and writes the `?v=` marks: a page's mark changes with the shared scripts and styles and with its own scripts. It also writes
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
  The tests in `tests/NAME-browser.cjs` run in at most six jobs side by side. `browser_tests.py` chooses them: a
  pull request that changes only some chapters runs the tests of those and of one other chapter, and everything shared runs all of them.
  Main deploys a site that a green run has tested with the same tests without testing it again. The run's summary says what was chosen, and
  why. "Run workflow" on the Actions page runs every test.
- `tests/header-browser.cjs` runs shared's header check (`platform/shell/tests/header-controls.cjs`) unchanged on one page of each kind.
  `browser_tests.py` runs it whenever a page changes.
- `sources.json` lists every binary that the site serves (the machine, the BIOS files, the program bundles), each with its
  SHA-256 and its parts: each part's licence, its source and how that source was checked. The source files are on this
  repository's release `source-2026-12-30`, each pinned by size and SHA-256: Debian's source packages, unchanged and
  checked against Debian's signed archive, SeaBIOS and v86 at their commits, and the course's build scripts.
  `python3 -B source_release.py check` fails when a served binary (in `site/` or the manual set) is not listed, a part
  under a copyleft licence (the GPL family, MPL, EPL, CDDL and the like) has no source, or a notice beside the binaries
  lacks the reporting routes (private: shared's "Report a concern" and "Report a vulnerability" on the Security tab;
  public: an issue). With `--release`, as CI's job `source` runs it, it also fails when a file is not on the release or has another SHA-256.
  Merging publishes the release: CI's job `release` runs shared's reusable workflow `course-source-release.yml`, which on
  main fetches every file again (`fetch --check`), requires the pinned size and SHA-256, publishes the release with
  `source-release-notes.md` and downloads each file without signing in; the deploy waits for it. Once published and
  downloaded in full once, it only checks the release again. On a pull request a release whose tag does not exist yet passes, with a notice.
  `tests/source_test.py` shows each failure. `source_release.py notices` writes the `SOURCE.txt` beside the binaries,
  and `fetch` gets and checks the source files again. A new machine or bundle needs a new release of its source
  (a new tag in `sources.json`; never replace the files of a published one), then `fetch`, `notices` and `build.py seal`.
  `.github/workflows/source.yml` downloads every file each week without signing in.
- `served-files.json` lists every file the site serves, by path or pattern, with its SPDX licence and origin, in the
  form of shared's licence check (`platform/licence-check/README.md` there). Each binary has its SHA-256 and its parts,
  with their sources on the release (`release:NAME` of `sources.json`) or beside it on the site (`site:PATH`); the manual
  set is covered by its `checksums.json`. `LicenseRef-Debian-copyright-files` is the label of a `LICENCES*.txt` file
  that holds Debian's copyright files unchanged, with the licence texts they name: each section gives the terms of its
  own package, and the file is shipped as those licences ask. CI's job `licence` runs shared's reusable workflow `course-licence-check.yml`
  on the site that the check job built: it fails when a served file is not listed, a copyleft part has no pinned source,
  a page does not link a notice and the reporting route, the manual set fails shared's check, `CONFORMANCE.json` does
  not validate, or this workflow stops calling the check as shared's rule LC-27 asks. `tested`, and so the deploy, wait
  for it. A new file needs an entry, and a new binary its entry in both inventories (`tests/source_test.py` fails if their
  SHA-256 or parts differ). Every page's "Source and licences" footer links shared's "Report a concern"
  (`tests/site_test.py`). `shell_import.py` moves the check's pin with the shared pin.
- `merge_main.py` merges the newest main into a branch and makes the generated files again.
- [`docs/writing-a-chapter.md`](docs/writing-a-chapter.md): how a chapter is written, checked and put online.

### Verify locally

Use Linux with Python 3.11+, Git, Node 22+, npm and Chromium or Chrome. Run in a fresh checkout. The
build downloads nothing; `networks.mjs` installs the shared compiler's two packages with npm the first time.

~~~sh
set -eu
mkdir -p .work
git clone --no-checkout https://github.com/snowch-labs/course-and-lab-shared.git .work/shared
git -C .work/shared checkout --detach f5872ec01cd70eba0784598d1ecb4143b902467d
python3 -B build.py preflight
python3 -B tests/site_test.py
python3 -B tests/ci_test.py
python3 -B tests/conformance_test.py
python3 -B tests/manual_set_test.py
python3 -B .work/shared/conformance/validate.py CONFORMANCE.json --rules .work/shared/conformance/rules.json
node networks.mjs --check
python3 -B manual_set.py check
python3 -B source_release.py check
python3 -B build.py
node .work/shared/platform/shell/scripts/course-style.mjs --own network-lab.css .work/web/network-lab
sha256sum --check pages.sha256
python3 -B build.py verify
python3 -B .work/shared/platform/licence-check/check.py --site .work/web/network-lab --sources sources.json \
  --conformance CONFORMANCE.json --workflows .github/workflows --base-path /network-lab/
npm ci --prefix .work/shared/templates/minimal-lab/tests --ignore-scripts --no-audit --no-fund
export NODE_PATH="$PWD/.work/shared/templates/minimal-lab/tests/node_modules"
export CHROMIUM=/usr/bin/chromium
for t in tests/*-browser.cjs; do node "$t" .work/web; done   # every chapter and project at 390 and 1200 px
~~~

Adjust CHROMIUM for the installed browser. `node tests/serve.cjs .work/web` serves the built site at
<http://127.0.0.1:8157/network-lab/>, as GitHub Pages does.

### The answers to the shared rules

[`CONFORMANCE.json`](CONFORMANCE.json) answers every rule of shared's
[`conformance/rules.json`](https://github.com/snowch-labs/course-and-lab-shared/blob/main/conformance/README.md)
that applies to Network Lab, at the shared commit that the course pins, with evidence. An answer "partly" or
"does-not-meet" links its issue. The check job runs shared's `validate.py` of that commit on it, and
`tests/conformance_test.py` fails when the pin or the profile changes and the answers do not.

`shell_import.py` moves the pin but does not change the answers, so that test fails until someone has read the rules again:

1. List what changed: `git -C .work/shared diff OLD NEW -- conformance/rules.json`.
2. Answer the new rules and the changed ones again. An answer "partly" or "does-not-meet" needs an issue.
3. Write the new commit as `shared_revision`, and run the two checks of "Verify locally".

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
