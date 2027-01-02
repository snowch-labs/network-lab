# How to write a chapter and put it online

For every chapter after 5. The owner decided on 2026-12-28 that all chapters are finished and put online without a question
for each one, and that each chapter is written in a session of its own. This file is what those sessions follow. When a chapter teaches
something about the work itself, add it here in the same pull request.

## Read first

1. `README.md`, then the chapter's rows in [course-plan.md](course-plan.md), with the notes above them, "How a network lesson uses the
   lesson form" and "What the runtime has to provide".
2. The shared rules in [course-and-lab-shared](https://github.com/snowch-labs/course-and-lab-shared): `AGENTS.md` and
   `docs/course-design-guide.md` on its main branch. The commit that the README names is the one that the build uses.
3. The newest chapter document in `docs/chapters/` as the model for the form, and the chapters that the new one relies on, to know
   exactly what was taught.

## What a chapter has

- **`docs/chapters/FOLDER.md`:** each lesson with its question, the real mistakes behind the wrong choices, the output, the explanation, Try
  it, the fix step with its checks and hint table, the answer, decisions, and "What I verified". Then the chapter task, with one question whose
  answer is only in the manual. `FOLDER` and the titles are those of `plan.json`.
- **`scenarios/`:** a network for each example and each fix step, in the shared format, which does not change.
- **`spike/v86/bench/FOLDER-steps.mjs`:** every quoted command, run in the real guest, with what it must print; each fix, each wrong
  answer that a hint names, and other right answers; and the commands of the example and of Try it on the network to fix, which must not mend it.
- **The pages:** `site/chapters/FOLDER/`, `site/lessons/N-M/` and `N-task/`, on `lesson-form.mjs`. A `lesson.mjs` names its networks by
  their scenarios, and that is all: `build.py seal` compiles them into `site/networks/`, and the page puts them into the machine.
- **`tests/chapterN-browser.cjs`:** every lesson and the task at 390 px light and 1200 px dark. CI finds each `tests/*-browser.cjs` by
  itself, so the workflow needs no change. The port of the test is 8160 + N for a chapter from 12 on, so that no two have the same.
- **The plan:** the chapter's own section of `course-plan.md`: its new commands and what it relies on. The README, the home page and `contents.py` find the chapter by its files.

## Decide it yourself

- **Follow the plan's rows.** Where the guest or the teaching shows that a row does not work, choose the nearest thing that teaches the same
  idea, and write it under "Decisions" in the document. Do not stop to ask.
- **A new package** is one that Debian 12 has under a free licence that allows passing it on. Follow the shared licensing checklist, and keep
  `packages.txt`, `NOTICE.txt` and the manual set (`manuals/pages.json`, built with `manual_set.py build`) in step. A new machine or bundle also changes its
  entries in `sources.json` and `served-files.json`, which must agree (README, "The course site"). If the rights to something are not
  clear, choose another program. Chapter 28 has the one exception: see "Programs for one chapter only" below.
- **What is not decided here:** a change of the shared repository, of the shared scenario format or of the shared shell. Find a way
  inside this repository. If there is none, leave that part out, say so in the document, and open an issue.

## What the reviews found before, so check it yourself first

- **A hint is false in a state that a learner can reach.** Walk each hint table from the top for every state: a second address, a missing
  prefix, an interface off, a thing put back in another way, a step done ahead.
- **A right answer is refused,** or a wrong state passes. A Check that waits for something to settle runs before the checks that need it settled:
  see `first` in `site/project.mjs`.
- **The text gives the answer away** before the guess, or in the name of a check or a network, or in the lesson's title: the plan's titles
  often do. In a task, part 2 stands below part 1, so it must not name the answer of part 1. The learner can open the Manuals panel before the guess, so its notes
  must not answer the question.
- **The example does not run again** after the learner changed the network in Try it.
- **The mend is made on the wrong host, and Check passes.** Every host has an eth0. A program, a rule or a stopped sender on the host that should be dropped looks like the right answer, so check that this host is as it was.
- **Right ways to type a word are refused** in the task: capitals, quotation marks, the word in a whole command.
- **A step needs two commands at once.** The page runs one command at a time: while tcpdump runs on one host, the learner cannot ping from another. Let a service or a
  fault of the scenario send the packets in the background, and say so in the text. The bench does not show this mistake; the browser test does.
- **An output has words that nothing explains.** Every word that the learner sees is explained where it is first shown, or stands in a closed
  list that says what it means and which chapter comes back to it: see "What do all the other words mean?" in 1.1. The owner asked for
  this twice.
- **A step builds on what the learner may have changed.** Look at the state that the real page has, not only at a fresh network.
- Text is short, plain English. Inline code is one name, without spaces or operators, and starts no sentence. Do the shared humanisation
  review by hand when its skill is missing, and say so in the pull request.

## What happened shows only live output (CDG-203)

The shared design guide says that recorded output is an anti-pattern, also when it is marked as recorded. So step 3 shows no
output kept from an earlier run. Chapter 1 is the pilot (#132); the owner decides on the form before other chapters change.

- **The step-2 command's output** is the learner's own. Leave the `pre class="output"` empty, give it an attribute such as
  `data-your-run`, and list it in `example.explain` in `lesson.mjs` with the patterns of the lines that the text explains:
  `look` picks out a line, `mark` marks a word, and `pick` keeps only a part, such as eth0's lines in 1.4. The block shows the run only
  when every pattern is in it. Write "your output from step 2", never "one run".
- **Another command's output** is decided block by block, and the owner approves the list in the chapter's PR: a **chip** (an
  `explain` entry with `host` and `command`, which runs only when tapped), **words** only, or **drop**. Nothing runs without a tap.
- **Name fields, not numbers** that change from run to run: "the time on the first reply", not "10.9 ms". Where the text compares
  numbers, fill them from the run with `example.fill`, as 1.2 does for its times.
- **Make the command show what the text explains.** If the text says the first ping waits for ARP, forget the neighbour first
  (`also.before`, 1.2). Where the event still happens only often, say "often", and say what the learner sees when it did not.
- **The chapter test requires it:** every output block in What happened is live, the explained lines are in the live output and
  picked out, the filled numbers are those of the run, and after a reload no earlier output shows. For a chip, it records every line
  that the page sends to the guest, and fails if the chip's command was sent before the tap, in view or not, or not exactly once
  after it. See `explained()` in `tests/chapter1-browser.cjs`.
- `mark` patterns are matched on the output as printed, with their own flags (`/i` works, and so do `<` and `&`). Where two
  marks overlap in a line, the one that starts first is shown, and at the same start the one listed first. The other one is not
  shown, and the page reports it as a script error, so the chapter test fails: change the patterns so that they do not overlap.
  `marking()` in `tests/chapter1-browser.cjs` tests these rules.
- Files and rule lists shown as configuration are not output: show them as `code-block`, say whose they are ("r1's rules are:"),
  and never "this command prints".

## The guest and the machine

- **Most chapters need no new machine.** The networks are not in it. Copy nothing and build nothing: the steps file runs on the site's own machine, with the
  scenarios as they are now: `cd spike/v86`, `node bench/server.mjs web 8086 &`, `node bench/first-network.mjs --steps ./FOLDER-steps.mjs`. Do not run
  `coursesnap.mjs`, and do not commit `lab.bin.gz`.
- **A new machine is needed** for a new program, a new kernel module, or a change of `init-min`, `guest/lesson/` or `guest/etc/`, and when the scenario `first-loopback` changes,
  because that network is up in the saved state. Such a pull request builds the machine from the newest main, so that no program of another chapter is lost, and
  builds it again when another new machine reached main first. Say in the pull request's first line that it has one: two of them cannot be ready side by side.
- To build it: "Rebuilding the v86 image" in `spike/README.md`. Start `dockerd` first. The build takes about two minutes.
- **A new program goes into `/sw.img`:** add it to the list in `build-min.sh` that says `stow`. The guest's files are in its memory, and only that image is compressed. Look at
  `ldd` first: one library can be larger than the guest. Its settings that are the same in every lab go into `spike/v86/guest/etc/`.
- The page's terminal has one line and no editor. A learner changes a file with `sed -i s/OLD/NEW/ FILE` (8.2) or `echo LINE > FILE` (8.3), without quotation marks, which are hard to type on a phone.
  The file has to be in a folder of `private_dirs`: `sed -i` cannot replace a file that is mounted by itself.
- **Programs for one chapter only** need no new machine: the page can put a file of the site into the running machine, as chapter 26 does with its C compiler (`site/programs.mjs`, `tools` in `lab.mjs`; the file and its licences are in a folder of `site/`).
  A steps file that exports `tools = true` has them too, and one that exports `tools = "FOLDER"` has those of another folder, such as `ws-tools` with the WebSocket client and server of 16.8 and 16.9, or `bpf-tools` with bpftool and the BPF programs of chapters 30 and 31. `tools = ["bpf-tools", "bpf-cc"]` adds this course's own small C compiler for BPF, as in the Part 7 project (`site/bpf-cc/`,
  built by `spike/v86/guest/build-bpf-cc.sh` from `spike/v86/guest/bpf-cc/`). It knows no `switch`, no functions of the learner's own and no global variables, and says so.
  Chapter 28's BIRD 2.20.1 is the one program that is not a package of Debian 12, because Debian 12's BIRD has no EVPN, and FRR, which has it, does not fit into the guest. It is built from Debian's own source package, and the site has the source beside it. A page can have a field for a file of a host (`site/file-field.mjs`, `files` in `lesson-form.mjs`).
- **A program that listens for UDP:** `lab-listen NAME ADDRESS PORT [ANSWER [WORD]]` in a service of the scenario (`spike/v86/guest/lesson/lab-listen`, and `scenarios/ports-*`). It writes what it gets into `/srv/NAME.txt`, so the host needs `/srv` in its
  `private_dirs`. A loop in a service runs in a shell of its own: write `\$` for the variables in it.
- **The services of a scenario start host by host.** One that waits for the routes of others has to be on the host that starts last.
- **A BPF program** needs a source in `spike/v86/guest/bpf/` and a new `site/bpf-tools/` (`spike/v86/guest/build-bpf-tools.sh`). A host of a scenario needs the service `bpf-ready`, as in `scenarios/bpf-*`. A program at a cgroup stays when its
  network goes away, so that service takes off older ones. All hosts share one kernel, so `bpftool` shows the maps of every host.
  The map of an XDP program goes away a moment after its network. So a service that finds a map by its name waits until no older one is left, as in `scenarios/xdp-one-address`.
- A steps file can export `before`, and the bench then builds a network once for all its sections.
- **IPv6 in a scenario:** the shared format knows IPv4 only, and a service's variables take no colon. Give the host a file `/etc/lab/ipv6` and the service `ipv6`, as in `scenarios/ip6-*`: one line for each
  address, route or hardware address, and one for forwarding.
- **Where the learner traces,** set `net.ipv4.icmp_ratelimit` to 0 on every host that answers, the server too: Linux limits how often a host sends ICMP errors, so a second trace soon after the first
  one shows stars. Run the trace several times in a row in the steps file. Where the way back is another one, set `net.ipv4.icmp_errors_use_inbound_ifaddr` to 1 on
  the routers, or the trace shows an address that is not on the way. Leave the limit as it is where a lesson needs *Destination Net Unreachable* (see chapter 7 in the plan).
- `lab.bin.gz` is 39.8 million bytes (38 MB on the page) since chapter 24. A new machine changes the size in `site/app.mjs` and `site/how-it-works/` too. A pull request with a new machine commits it once, at the end. The site stays under 60 MiB, which is 62.9 million bytes (`build.py`).
- `lab.bin.gz`, `files.sha256`, the size in `machine.mjs`, the build time in `NOTICE.txt`, `packages.txt` and `LICENCES-guest.txt` come from one build of the
  newest main. `coursesnap.mjs` prints the command for `files.sha256`.
- Four emulators at once run at less than half speed. Long runs go in the background.
- Playwright: `export NODE_PATH=$(npm root -g)`.

## One pull request for each chapter, and who merges

A chapter is one pull request: document, scenarios, steps, pages and browser test, written and reviewed together. Several chapters can be written side by
side. Open it with `gh api` (REST). It has a progress note in its body, kept up to date, so that another session can go on from it. After every
change of `site/` or `scenarios/`: `python3 -B contents.py && python3 -B build.py seal`.

Change only the chapter's own files. A mend of `site/*.mjs`, the styles, the shell, `build.py`, `contents.py` or another chapter goes into a pull request of its own: it runs every test, and
every other branch has to take it in. Chapters come online in any order. A chapter links to a later one only when that one is online.

**When main moved:** commit, then `python3 -B merge_main.py`. It merges main, makes these files again, and commits:

| File | Why two chapters both change it | What the script does |
|---|---|---|
| `course.sha256`, `pages.sha256` | Digests of the whole site | Takes main's, and `build.py seal` writes them again |
| `site/index.html`, `site/course.json` | The list of chapters and their counts | `contents.py` writes the home page's `<main>` and the counts again; the rest of the home page is merged as any other file |
| `site/networks/*.tar.gz` | Only when both changed one scenario | Takes main's, and `build.py seal` compiles them again |
| `?v=` marks | Only when a shared script or style changed | Leaves them out of the merge, and `build.py seal` writes them again |

What both sides wrote by hand it names, and leaves to you: resolve it, `git add`, `python3 -B merge_main.py --continue`. In `docs/course-plan.md` keep both
chapters' changes. For `lessons/machine/`, `packages.txt` and the other files of a machine, take main's side and build the machine again. The digest files always conflict, on purpose: a chapter that is merged was
tested with everything that is on main.

**CI** runs the chapter's own browser test, one other chapter's, the test of the home page when its list changed and that of the networks when a scenario changed, or all of them when something shared changed. The run's summary says which, and why. Main then deploys the
tested site without testing it again.

A pull request is ready when:

- `build.py` preflight, build and verify, `node networks.mjs --check`, `tests/site_test.py`, `manual_set.py check` and the course-style check pass;
- the steps file and the chapter's browser test pass, and you have looked at the screenshots;
- a separate reviewer agent, which did not write the chapter, has read it and approves after its findings are mended;
- CI is green at its head.

**The writing session does not merge.** It reports the number and the head commit to the session that coordinates, which checks, merges with
a merge commit, waits for the deploy, and compares the live pages with the tested ones. One merge to main at a time: a second one stops the
deploy of the first (#40).

Follow-ups are GitHub issues. Commits are by "Claude" <noreply@anthropic.com>, and no model name stands in a commit, a pull request or the code.
