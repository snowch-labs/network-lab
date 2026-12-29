# How to write a project or a practice page and put it online

For the projects at the end of Parts 1 to 7, the four of the part "Rebuild real systems", and the practice pages, "Find the fault", at the end of Parts 1
to 7. A practice page has a section of its own below, and everything after it holds for both. Read [writing-a-chapter.md](writing-a-chapter.md) first: its rules for the text, the scenarios,
the guest and the reviews hold here too. The model is the project of Part 1: [projects/small-office.md](projects/small-office.md),
`scenarios/small-office/`, `site/projects/small-office/` and `tests/small-office-browser.cjs`.

## What a project has

`FOLDER`, the id and the title are those of `plan.json`.

| File | What it is |
|---|---|
| `docs/projects/FOLDER.md` | Every step as the learner reads it: its text, *Done when*, closed hints, outline, checks, hint table, what the page says when it has passed, and the answer. Then decisions, the Manuals panel, and "What I verified" |
| `scenarios/FOLDER/scenario.yaml` | One network for all steps. The scenario has the project's name |
| `spike/v86/bench/FOLDER-steps.mjs` | Every command of the text and each state that a hint names, run in the real guest |
| `site/projects/FOLDER/index.html` | The page: copy the one of the small office |
| `site/projects/FOLDER/project-steps.mjs` | The steps, for `mountProject` of `site/project.mjs`: the comment at its top says what a step has |
| `tests/FOLDER-browser.cjs` | Every step at 390 px light and 1200 px dark |

The heading is `Project: ` and the title with a small first letter, and `data-lesson` is the id. `contents.py` refuses anything else. The place
line is `Part 2: Between networks` or, for the last part, `Part 8: Rebuild real systems`. The last step has its answer in the manual only, unless the plan
names another step.

Ports of the browser tests: find-the-fault 8192, find-the-fault-programs 8193, branch-offices 8194, three-networks 8196, container-network 8197,
two-machines 8201, three-servers 8202, slow-download 8203, home-router 8208, many-programs 8209, find-the-fault-one-network 8210, find-the-fault-routing 8211,
find-the-fault-inside-linux 8212, find-the-fault-data-centre 8213, find-the-fault-ebpf 8214, small-data-centre 8215, count-and-drop 8216. The next free one is 8217.

## The steps

A project has four to six steps on one network. `place` is what the page calls it, such as `'the office'`, or `'the two machines'` with `plural: true`. Without it the
page says "the network". It stands in "Building the office at step 2…", so write it as it is inside a sentence.

**How a step begins.** The scenario has faults in pairs: `begin-N` is what changes when step N begins, and `done-N` is what the learner does
in it. There are two ways to the start of a step, and both have to give the same network:

- **The learner goes on.** The page applies `begin-N` to the network as the learner left it. Any right way to do the step
  before has to be fine here, and also a leftover that the Check of that step accepts.
- **A reload, or Reset network.** The page builds the network from nothing: `start` lists `done-1`, `begin-2`, `done-2` and so on, to `begin-N`, in this
  order. So `done-N` has to wait until its work has settled, as `done-4` of the small office waits for STP.

Write `begin: 'begin-N', start: ` at the start of a line with six spaces before it. `tests/site_test.py` reads that. A step in which nothing changes when it begins
has only `start: `. Run each `begin-N` in the steps file in both ways, and compare.

**Two kinds of steps, and both together:**

- **Check decides.** The step has `checks`, `hint` and `answer`, and if needed `first`, `hintChecks` and `also`.
- **A question decides.** The step has `question`, and no `checks`, `hint` and `answer`. The learner can still use the terminals and Reset network. No `done-N` belongs to it.
- **Both.** The step has all of them. The learner can do the two in any order, and the page keeps which one is done.

A question is a word to type or a choice, and has the form of a chapter task's question:

```js
      question: {
        accept: /^b$/,
        replies: [[/^a$/, '<p><strong>Not this one.</strong> The mistake behind A.</p>']],
        other: '<p><strong>Not this one.</strong> For every other answer.</p>',
        answer: '<p>The answer, after three wrong tries.</p>',
        right: '<p><strong>Right.</strong> Why.</p>',
      },
```

`accept` and the patterns see the answer in small letters, so write `/^b$/` for the choice B, unless the question has `keepCase: true`. The page says `right`, and under it the
`passed` of the step. In a step with a choice, give each wrong choice its own reply.
Two choices in one form, `name="choice-4a"` and `name="choice-4b"`, count as one answer, their values in the order of the page: `accept: /^b c$/`.

On the page the question is the last thing in `step-body` of its step. It stays out of sight until the learner has come to the step. Its attributes have to
be written like this, and the names and ids differ from step to step:

```html
<section class="project-question" data-question aria-labelledby="question-2">
<h3 id="question-2">Why do they not reach each other?</h3>
<form>
<fieldset class="lesson-choices" aria-labelledby="question-2">
<label class="lesson-choice"><input type="radio" name="choice-2" value="A" autocomplete="off"><span class="lesson-letter">A</span><span>…</span></label>
<label class="lesson-choice"><input type="radio" name="choice-2" value="B" autocomplete="off"><span class="lesson-letter">B</span><span>…</span></label>
</fieldset>
<button type="submit">Check the answer</button>
</form>
<div class="lesson-feedback feedback-text" data-question-feedback role="status" hidden></div>
</section>
```

For a word, the form is that of a chapter task: `<form class="term-form">` with a label, an `input class="term-input"` and the button "Check the word".

A project that only asks for commands is a list to type. Let the learner decide something in each step: which size, which host, which way.

**Fields for files.** `mountProject({..., files: mountFiles})`, with `mountFiles` from `site/file-field.mjs`. A field is a `lesson-code` box with `data-file` and `data-host`, as in lesson 26.1, inside
`step-body` of the step that it belongs to. It is out of sight until the learner has come to the step, and can only be read when they have left it. Each step has files of its own, and the scenario
has all of them from the start, or gets the file of step N in `begin-N`, with exactly the text that the page has. `ls` and `cat` show a file that is there too early, so one that gives an answer away comes with its step. The host needs their folder in `private_dirs`.

**More programs, or a kernel module.** `machine: {...machine, tools: programs('nft-modules', 'two parts of nftables')}`, with `programs` from `site/programs.mjs`, and
`export const tools = "nft-modules";` in the steps file, or a list such as `["bpf-tools", "nft-modules"]`. A module needs no new machine: `site/nft-modules/` has two, and its build script is the model for others. A service of the
scenario loads them:

```sh
modprobe nf_tables; for m in nft_numgen nft_hash; do [ -e /sys/module/$m ] || insmod /lib/modules/nft/$m.ko || exit 1; done
```

## A practice page

One network that the learner sees with its whole plan, broken by one of several faults. The page says only what does not work. The model is
`site/practice/find-the-fault/`, and [practice/find-the-fault.md](practice/find-the-fault.md) says how the page works and why.

| File | What it is |
|---|---|
| `docs/practice/FOLDER.md` | The network, its plan, the hints of the layers, every fault with its mends and refused mends, decisions, and "What I verified" |
| `scenarios/NAME/scenario.yaml` | The network without a fault, one fault for each fault of the page, and `as-planned`. Its name begins with `practice-` |
| `spike/v86/bench/FOLDER-steps.mjs` | `sectionsOf(data, usually, cases)` of `practice.mjs` makes it from the page's data. Copy `find-the-fault-steps.mjs` |
| `site/practice/FOLDER/index.html` | The page: copy the one of `find-the-fault`. The texts, the picture, the plan, the order of checking, the Manuals list and the number of faults are the page's own |
| `site/practice/FOLDER/page.mjs` | Copy it as it is |
| `site/practice/FOLDER/practice-faults.mjs` | All data: the comments at the top of the one in `find-the-fault` and of `site/practice.mjs` say what each part means |
| `tests/FOLDER-browser.cjs` | One call of `testPractice` in `tests/practice.cjs`, with the port, some wrong mends, `walk`, and `slower: 2` when the network needs long to settle |

**The faults.** From 7 to 14, and each is one that a lesson of the course up to this part taught: `lesson` names it, with its title. Several faults share one sentence of `say`, which
names no layer, no program and no host that is to blame. A fault is in one place, stays until it is mended there, and can be found with commands that the learner knows, one at a time. What depends
on chance, or on the speed of the computer, is no fault.

**The layers** are the page's own: any keys and names, in the order in which the learner checks. Each has a box to tick on the page, `data-note="KEY"`. A key is one word in small letters. `plan` of a layer
has the checks that say that the network is as planned, and `hints` those that only choose a hint. Every host that a fault, or a likely wrong mend, can change needs a check in some `plan`:
otherwise Check says that nothing else is broken, and that is false.

**One check for a host.** The checks in `plan` that are named `HOST-LAYER`, such as `r1-link` and `r1-route`, are run as one check, `HOST-plan`, and one by one only when that fails. So the scenario has `HOST-plan`
for every host that has one of them, and it fails when any of them does. `hostLayers: ['link', 'address']` does this for some layers only, and `hostLayers: []` for none.

**What a page can set in its data,** when the usual is not right:

| Name | What it does |
|---|---|
| `place: 'the network of the club'` | What the page calls the network, as inside a sentence. The browser test waits for it too. Without it, "the network of the firm" |
| `machine: {...machine, tools: programs('bird-evpn', 'BIRD')}` | More programs for the machine, from `site/programs.mjs`. The steps file then has `export const tools = "bird-evpn";` |
| `first: ['settled']` | Checks that wait until the network has settled. They run side by side before all others, and decide nothing |
| `first: false` on a layer | Hint does not wait before it looks at this layer, such as Link and Address |
| `hostLayers` | See above |
| `rebuild: true` | Another fault builds the network from nothing, and the scenario needs no `as-planned` |

**A network with BIRD, or with anything else that needs time.** After a build, and after each mend, the sessions need seconds. A check that looks at once says that a good mend is wrong. So:

- A check such as `settled`, or one for each router, passes as soon as every session and every route of the plan is there. With the fault still there that never comes, so it gives up at its `timeout`, and each Check waits that long.
  Make it end early when nothing moves any more, for example when the output of `birdc show protocols` and `ip route` was the same for some seconds, longer than the longest timer that a mend starts.
- `LAB_TIMEOUT_SCALE` is 2 on the page, and `timeout` of a check is multiplied by it. A loop of your own is not, unless you write it.
- Choose short timers in the settings of BIRD (hello, dead, hold, connect retry), and say so in the plan when the learner sees them.
- The scenario's `apply` of a fault ends when the fault shows: wait in a loop until the route is gone. The page looks at `sign` right after it, and builds the network again when `sign` still passes.
- `as-planned` ends when everything is there again.

**`as-planned` or `rebuild`.** `as-planned` puts every host back to the plan, whatever the learner has changed, and is faster than a build. Where a learner makes things that are hard to take
back, such as namespaces, interfaces, or programs in the kernel, take `rebuild: true`. The learner then waits as long as a build takes.

**Wrong mends.** `slips` are hints for them. A hint must not fit before the learner has changed anything, or it gives the fault away: `sectionsOf` refuses such a one.

**The words that differ from page to page.** The quote is what somebody says who uses the network, in the page's own story: a firm, a club, a provider. Nothing on the page, in a file that the learner reads, in a
prompt or in the name of an interface gives the fault away. `tests/site_test.py` compares the faults with the scenario, their lessons with the titles, and the numbers of faults on the page with the data.

**The browser test** goes through half of the faults at each width, so it needs at least four, and gets longer with each. Tell the session of the shared parts how many minutes it takes.

## Faults that showed only on slow computers

Every one of these passed on the computer where it was written, and failed on GitHub's runners or on a phone. So run the browser test beside two other
browsers too, and with the browser's processor slowed to a third (`Emulation.setCPUThrottlingRate`, rate 3).

- **A check or a test looks before something has settled:** BIRD, STP, nginx, DHCP, a DNS server. Wait for the state itself, in a loop with an end, not for a fixed time.
  In a check, that is a check in `first`. In `done-N` and `begin-N`, it is the last command.
- **A message that comes and goes.** BIRD shows `Bad peer AS` for a moment only, and then `Idle` or `Connect`. Let a hint or a test accept each state that the
  fault can show, or read the setting that is wrong.
- **A test waits for a line that an earlier command printed too.** `ip addr` is a part of `ip addr add`. Count the whole command line before and after, as `run` in
  `tests/small-office-browser.cjs` does.
- **A table or an output is too wide** with the fonts of GitHub's runners or of a phone, at 390 px. Leave room, and let the test look at every table and block in every step.
- **Speeds are lower on a slow device.** Compare two speeds with each other, not with a number, and let the scenario's own limit be the smallest one.
- **Linux limits how often a host sends ICMP errors.** Set `net.ipv4.icmp_ratelimit=0` on every host, or a second trace has stars in it.
- **The learner's own command is still running** when Check comes. The page stops a command that has run for five seconds.

## Before you give it to the batch

1. Build on the branch of the shared parts, such as `claude/seven-shared`: merge that branch into yours again when it has moved. Change nothing that is shared: `site/*.mjs`, the styles, `plan.json`,
   `contents.py`, `build.py`, `browser_tests.py`, `tests/site_test.py`, the README. `tests/practice.cjs` and
   `spike/v86/bench/practice.mjs` are shared too. Say what you need there to the session of the shared parts.
2. `python3 -B contents.py && python3 -B build.py seal`, then `tests/site_test.py`, `tests/ci_test.py`, `node networks.mjs --check`, and the course-style check on the built site.
3. In `docs/course-plan.md`, change only the paragraph or the row of your own project.
4. The steps file, and the browser test at both widths, also beside other browsers and slowed down.
5. Look at every screenshot. Read the page as a learner would: does a step, a title, a check's name or a note in Manuals give an answer away?
6. A reviewer who did not write it reads the document and the page and tries the steps, and approves after its findings are mended.

What the reviews of the small office found, so look for it first: a right way that Check refused, a hint that was false after the learner had put something back
in another way, and an answer named in the step before.
