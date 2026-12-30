"""Checks of the course site's sources: python3 -B tests/site_test.py

Run after `python3 -B build.py preflight`, with the shared checkout in .work/shared.
"""
import hashlib, html, json, pathlib, re, subprocess, sys, tarfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
fail = []


def run(*args):
    return subprocess.run([sys.executable, "-B", *args], cwd=ROOT).returncode == 0


# The home page matches plan.json and the chapter pages.
if not run("contents.py", "--check"):
    fail.append("site/index.html is out of date: run contents.py")
# The home page asks a new learner's first question right under its description, and the words of
# the link are the title of the page that answers it (course design guide, "The home page").
folder, question = re.search(r"^HOW = \('([^']+)', '([^']+)'\)", (ROOT / "contents.py").read_text(), re.M).groups()
if f'</p>\n<p class="how-link"><a href="{folder}">{question}</a></p>\n<ul class="home-facts">' not in (SITE / "index.html").read_text():
    fail.append("the home page does not ask the new learner's question right under its description")
how = (SITE / folder / "index.html").read_text()
for part in (f"<h1>{question}</h1>", "<h2>What is real</h2>", "<h2>What is different</h2>", "<h2>Where your work is kept</h2>", "have no part in this course"):
    if part not in how:
        fail.append(f"site/{folder}index.html has no {part}")
# site/shell/ is the shared shell at the pinned commit, and every input matches its pin.
rev = re.search(r"REV = '([0-9a-f]{40})'", (ROOT / "build.py").read_text())[1]
if not run("shell_import.py", rev, "--check"):
    fail.append("the shell copies or the pins do not match")
# Every local link and file a page names exists.
for page in SITE.rglob("*.html"):
    text = page.read_text()
    for ref in re.findall(r'(?:href|src)="([^"#:]+)"', text):
        ref = ref.split("?")[0]
        if ref.startswith("/"):
            continue
        target = page.parent / ref
        if ref.endswith("/") or ref == "":
            target = target / "index.html"
        # The build puts the manual set (manuals/ in the repository) at manuals/ in the site.
        rel = target.resolve().relative_to(SITE.resolve()) if target.resolve().is_relative_to(SITE.resolve()) else None
        if rel and rel.parts[:1] == ("manuals",) and (ROOT / rel).exists():
            continue
        if not target.exists():
            fail.append(f"{page.relative_to(ROOT)} names {ref}, which does not exist")
    # Every page has the shared header, the course's icon, and the source block that the header's links open.
    for part in ('class="site-header"', 'id="source-and-licences"', 'shell/course-parts.css', '<link rel="icon" type="image/svg+xml"'):
        if part not in text:
            fail.append(f"{page.relative_to(ROOT)} has no {part}")
    # app.mjs mounts the shell's Manuals panel on every page that loads it, and the panel and reader need their styles.
    if re.search(r'<script type="module" src="[./]*app\.mjs', text):
        for style in ("code-runner.css", "manuals.css", "manual-reader.css"):
            if not re.search(rf'<link rel="stylesheet" href="[./]*shell/{re.escape(style)}', text):
                fail.append(f"{page.relative_to(ROOT)} loads app.mjs, which mounts the Manuals panel, but does not link shell/{style}")
# The lessons keep the machine's protocol: framed commands, on HOST, lab-up, lab-check with a scale
# of 2, and lesson 5.4 checks the four things that its scenario was checked with in the guest.
lab = "".join((SITE / name).read_text() for name in ("lab.mjs", "lesson-form.mjs", "lessons/5-4/lesson.mjs"))
for part in (r"\\036S%s", r"\\036E%s %s", "timeout -s INT 60 on ${host}", "lab-up ${name}", "LAB_TIMEOUT_SCALE=2 lab-check ${",
             "checks: ['reaches-r4', 'r1-route-unchanged', 'r3-forwards', 'r2-forwards']"):
    if part not in lab:
        fail.append(f"the lessons' machine code no longer has {part}")
# No inline code in a lesson's text holds a space or an operator (course design guide). In chapter 1
# that goes for the feedback and the hints too; words to search a manual for are the exception.
# The script that each kind of page has of its own.
MODULES = {"lessons": "lesson.mjs", "projects": "project-steps.mjs", "practice": "practice-faults.mjs"}
SEARCH = {"addresses to names", "NAT STATEMENTS", "new protocol address", "change the state", "ip route"}
for page in sorted([*SITE.glob("lessons/*/index.html"), *SITE.glob("projects/*/index.html"), *SITE.glob("practice/*/index.html")]):
    text = page.read_text()
    # Lesson 5.4's feedback and hints are older than the rule; they are left as they were.
    if page.parent.name == "5-4":
        text = re.sub(r"<template\b[^>]*>.*?</template>", "", text, flags=re.S)
    else:
        text += (page.parent / MODULES[page.parent.parent.name]).read_text()
    for code in re.findall(r"<code>([^<]*)</code>", text):
        if re.search(r"[ |=()\[\]]", code) and code not in SEARCH:
            fail.append(f"inline code with a space or an operator in {page.relative_to(ROOT)}: {code}")
# One machine for every lesson: the saved state and the emulator are in lessons/machine/ only, so
# that the browser downloads them once and the site stays under build.py's cap. Every lesson page
# loads the emulator from there and links to its one notice.
MACHINE_FILES = {"lab.bin.gz", "libv86.js", "v86.wasm", "seabios.bin", "vgabios.bin", "LICENSE-v86.txt", "files.sha256", "NOTICE.txt"}
for folder in sorted(path for path in SITE.glob("lessons/*") if path.is_dir() and path.name != "machine"):
    for path in sorted(folder.rglob("*")):
        if path.name in MACHINE_FILES or path.suffix in (".gz", ".bin", ".wasm") or "v86" in path.name:
            fail.append(f"{path.relative_to(ROOT)}: a lesson ships its own machine or emulator; use lessons/machine/")
    page = folder / "index.html"
    if page.exists():
        text = page.read_text()
        for part in ('<script src="../machine/libv86.js', 'href="../../lessons/machine/NOTICE.txt"', 'href="../../lessons/machine/LICENSE-v86.txt"'):
            if part not in text:
                fail.append(f"{page.relative_to(ROOT)} has no {part}")
# Every page links the private route for reporting a licence concern or missing source (shared's LCR-1),
# beside the machine's notice. The shared licence check (served-files.json) requires it too.
REPORT = 'href="https://github.com/snowch-labs/course-and-lab-shared/blob/main/docs/licence-compliance-and-remediation.md#report-a-concern">Report a licence concern</a>'
for page in sorted(SITE.rglob("*.html")):
    if REPORT not in page.read_text():
        fail.append(f"{page.relative_to(ROOT)} has no link to report a licence concern")
for path in sorted(SITE.rglob("*")):
    if path.is_file() and path.name in MACHINE_FILES - {"NOTICE.txt", "files.sha256"} and SITE / "lessons" not in path.parents:
        fail.append(f"{path.relative_to(ROOT)} is a copy of a machine file outside lessons/")
# The licences of everything in the machine are served beside its notice.
licences = (SITE / "lessons/machine/LICENCES-guest.txt").read_text()
for row in (ROOT / "spike/v86/guest/packages.txt").read_text().splitlines():
    if row and not row.startswith("#") and "= {} {} (source package {} {}) =".format(*row.split()) not in licences:
        fail.append(f"lessons/machine/LICENCES-guest.txt does not have the copyright file of {row.split()[0]}")
# The network that is up in the saved state stays in the machine, and the page never sends it. So a change of its
# scenario needs a new machine: files.sha256 pins the compiled network that the state was saved with.
start = re.search(r"start: '([a-z0-9-]+)'", (SITE / "lessons/machine/machine.mjs").read_text())[1]
if f"  ../../networks/{start}.tar.gz\n" not in (SITE / "lessons/machine/files.sha256").read_text():
    fail.append(f"lessons/machine/files.sha256 does not pin networks/{start}.tar.gz, the network of the saved state")
# The size that the download shows is the size of its file.
size = (SITE / "lessons/machine/lab.bin.gz").stat().st_size
if f"bytes: {size}," not in (SITE / "lessons/machine/machine.mjs").read_text():
    fail.append(f"lessons/machine/machine.mjs does not give the size of lab.bin.gz, {size}")
# The BPF programs are compiled beforehand. Each object in the archive was made from the source beside it, which is the one
# in spike/v86/guest/bpf/: the build writes the digests of both, and a changed source needs a new build.
sources = ROOT / "spike/v86/guest/bpf"
pinned = {name: digest for digest, name in (row.split() for row in (sources / "programs.sha256").read_text().splitlines() if not row.startswith("#"))}
with tarfile.open(SITE / "bpf-tools/bpf-tools.tar.gz") as archive:
    packed = {member.name.removeprefix("srv/"): hashlib.sha256(archive.extractfile(member).read()).hexdigest() for member in archive if member.name.startswith("srv/")}
written = {path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in sources.glob("*.c")}
if packed != pinned or written != {name: digest for name, digest in pinned.items() if name.endswith(".c")} or {name[:-2] for name in pinned if name.endswith(".o")} != {name[:-2] for name in written}:
    fail.append("site/bpf-tools/ was not built from spike/v86/guest/bpf/: run build-bpf-tools.sh")
pinned = {name: sha for sha, name in (line.split() for line in (ROOT / "spike/v86/guest/bpf-cc/build.sha256").read_text().splitlines())}
with tarfile.open(SITE / "bpf-cc/bpf-cc.tar.gz") as archive:
    made = {pathlib.PurePath(item.name).name: archive.extractfile(item).read() for item in archive}
made |= {name: (ROOT / "spike/v86/guest/bpf-cc" / name).read_bytes() for name in ("bpf-cc.c", "headers.h", "clock.c", "old-device.c")}
if {name: hashlib.sha256(data).hexdigest() for name, data in made.items()} != pinned:
    fail.append("site/bpf-cc/ was not built from spike/v86/guest/bpf-cc/: run build-bpf-cc.sh")
if not (SITE / "bpf-cc/NOTICE.txt").exists() or (SITE / "bpf-cc/LICENSE.txt").read_bytes() != (SITE / "LICENSE.txt").read_bytes():
    fail.append("site/bpf-cc/ needs its NOTICE.txt, and a copy of the site's LICENSE.txt")
# lab-ws and lab-live are compiled beforehand too: the list has the digests of their sources and of the programs in the archive.
sources = ROOT / "spike/v86/guest/ws"
pinned = {name: digest for digest, name in (row.split() for row in (sources / "programs.sha256").read_text().splitlines() if not row.startswith("#"))}
with tarfile.open(SITE / "ws-tools/ws-tools.tar.gz") as archive:
    packed = {member.name.removeprefix("bin/"): hashlib.sha256(archive.extractfile(member).read()).hexdigest() for member in archive}
written = {path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in sources.glob("*.[ch]")}
if {**written, **packed} != pinned or not packed:
    fail.append("site/ws-tools/ was not built from spike/v86/guest/ws/: run build-ws-tools.sh")
# The two modules of nftables fit the kernel of the machine only: their notice names the same package as packages.txt.
kernel = re.search(r"^linux-image-.*$", (ROOT / "spike/v86/guest/packages.txt").read_text(), re.M)[0]
if f"  {kernel}\n" not in (SITE / "nft-modules/NOTICE.txt").read_text():
    fail.append("site/nft-modules/ is for another kernel than the machine's: run build-nft-modules.sh")
# Every network, fault and check that a lesson on lesson-form.mjs names is in the scenarios.
# The network to fix is the last one that the lesson names, and the checks are its checks.
for page in sorted(SITE.glob("lessons/*/lesson.mjs")):
    text = page.read_text()
    if "lesson-form.mjs" not in text:
        continue
    networks = re.findall(r"\['([a-z0-9-]+)', 'the network [^']+'(?:, '([a-z0-9-]+)')?\]", text)
    checks = re.findall(r"'([a-z0-9-]+)'", " ".join(re.findall(r"(?:checks|hintChecks): \[([^\]]*)\]", text)))
    if not networks or not networks[-1][1] or not checks:
        fail.append(f"{page.relative_to(ROOT)} names no network to fix with a fault and checks")
        continue
    for name, fault in networks:
        if fault and not re.search(rf"^  {fault}:$", (ROOT / "scenarios" / name / "scenario.yaml").read_text(), re.M):
            fail.append(f"{page.relative_to(ROOT)} names the fault {fault}, which scenario {name} does not have")
    name = networks[-1][0]
    scenario = (ROOT / "scenarios" / name / "scenario.yaml").read_text()
    for key in checks:
        if not re.search(rf"^  {key}:$", scenario, re.M):
            fail.append(f"{page.relative_to(ROOT)} names {key}, which scenario {name} does not have")
# A project (project.mjs) and a practice page run on the lessons' machine.
for page in sorted([*SITE.glob("projects/*/index.html"), *SITE.glob("practice/*/index.html")]):
    for part in ('<script src="../../lessons/machine/libv86.js', 'href="../../lessons/machine/NOTICE.txt"', 'href="../../lessons/machine/LICENSE-v86.txt"'):
        if part not in page.read_text():
            fail.append(f"{page.relative_to(ROOT)} has no {part}")
    # The title in the browser's tab names the same part as the page's place line.
    text = page.read_text()
    title, place = re.search(r"<title>.* · (Part \d) · Network Lab</title>", text), re.search(r'id="lesson-place">.*<span>(Part \d): ', text)
    if not title or not place or title[1] != place[1]:
        fail.append(f"{page.relative_to(ROOT)}: the title and the place line name different parts")
# A practice page (practice.mjs) names its scenario, and the faults and checks that it writes out are in it.
for page in sorted(SITE.glob("practice/*/index.html")):
    module = (page.parent / "practice-faults.mjs").read_text()
    known = [(ROOT / "scenarios" / name / "scenario.yaml").read_text() for name in set(re.findall(r"'([a-z0-9-]+)'", module)) if (ROOT / "scenarios" / name / "scenario.yaml").exists()]
    if not known:
        fail.append(f"{page.relative_to(ROOT)} names no scenario")
    for key in [*re.findall(r"\bfault: '([a-z0-9-]+)'", module), *re.findall(r"'([a-z0-9-]+)'", " ".join(re.findall(r"(?:checks|hintChecks): \[([^\]]*)\]", module)))]:
        if not any(re.search(rf"^  {key}:$", text, re.M) for text in known):
            fail.append(f"{page.relative_to(ROOT)} names {key}, which none of its scenarios has")
    # The faults of the page are in its scenario, each has a lesson that exists under this title, and the page says how many there are.
    found = re.findall(r"^    \{key: '([a-z0-9-]+)', layer: '[a-z]+', lesson: \['(\d+)\.(\d+)', '((?:[^'\\]|\\.)*)'\]", module, re.M)
    scenario = re.search(r"^  scenario: '([a-z0-9-]+)',$", module, re.M)
    faults = (ROOT / "scenarios" / scenario[1] / "scenario.yaml").read_text().split("\nfaults:\n")[1].split("\nchecks:\n")[0] if scenario else ""
    if len(found) < 4 or len(found) != len(re.findall(r"^      say: ", module, re.M)):
        fail.append(f"{page.relative_to(ROOT)}: a practice page has at least four faults, each written as in find-the-fault")
    for key in [*(key for key, *_ in found), *([] if re.search(r"^  rebuild: true,$", module, re.M) else ["as-planned"])]:
        if not re.search(rf"^  {key}:$", faults, re.M):
            fail.append(f"{page.relative_to(ROOT)} names the fault {key}, which its scenario does not have")
    for key, chapter, lesson, title in found:
        path = SITE / f"lessons/{chapter}-{lesson}/index.html"
        heading = re.search(r"<h1[^>]*>(.*?)</h1>", path.read_text(), re.S) if path.exists() else None
        plain = lambda text: html.unescape(re.sub(r"<[^>]+>", "", text)).replace("\\", "").replace("’", "'").strip()
        if not heading or plain(heading[1]) != plain(f"{chapter}.{lesson} {title}"):
            fail.append(f"{page.relative_to(ROOT)}: {key} names lesson {chapter}.{lesson}, {title}, which has another title")
    if (says := re.findall(r"\b(\d+) faults\b", page.read_text())) != [str(len(found))] * len(says) or not says:
        fail.append(f"{page.relative_to(ROOT)} says {says} faults, and has {len(found)}")
# Each step of a project begins with a fault that its scenario has, or with no change, and
# the start of the step is what comes before it: the work on every earlier step, and what each step began with.
for page in sorted(SITE.glob("projects/*/index.html")):
    name = page.parent.name
    text, module = page.read_text(), (page.parent / "project-steps.mjs").read_text()
    if f"scenario: '{name}'," not in module:
        fail.append(f"{page.relative_to(ROOT)} does not run the scenario {name}")
        continue
    faults, checks = (ROOT / "scenarios" / name / "scenario.yaml").read_text().split("\nfaults:\n")[1].split("\nchecks:\n")
    steps = len(re.findall(r'<li class="step" data-step="\d+">', text))
    begins = re.findall(r"^      (?:begin: '([a-z0-9-]+)', )?start: ", module, re.M)
    if not 4 <= steps <= 6 or len(begins) != steps or begins[0] or any(begin not in ("", f"begin-{n}") for n, begin in enumerate(begins, 1)):
        fail.append(f"{page.relative_to(ROOT)}: a project has four to six steps, each with a start, and each after the first with its begin-N or none")
    if text.count(" data-question ") != len(re.findall(r"^      question: \{", module, re.M)):
        fail.append(f"{page.relative_to(ROOT)}: a step has a question on the page and none in project-steps.mjs, or the other way round")
    for fault in {*re.findall(r"'((?:begin|done)-\d+)'", module), *filter(None, begins)}:
        if not re.search(rf"^  {fault}:$", faults, re.M):
            fail.append(f"{page.relative_to(ROOT)} names the fault {fault}, which scenario {name} does not have")
    # The names that the module writes out; the project's browser test runs those that it makes in another way, as small-office does with each().
    for key in re.findall(r"(?:ok\[)'([a-z0-9-]+)'\]", module):
        if not re.search(rf"^  {key}:$", checks, re.M):
            fail.append(f"{page.relative_to(ROOT)} names the check {key}, which scenario {name} does not have")
# A lesson's Manuals list names pages and parts of them that the manual set has.
pages = {page["id"]: {a["id"] for a in page["anchors"]} for page in json.loads((ROOT / "manuals/index.json").read_text())["pages"]}
for page in [*SITE.rglob("lessons/*/index.html"), *SITE.glob("projects/*/index.html"), *SITE.glob("practice/*/index.html")]:
    found = re.search(r'<script type="application/json" data-lesson-manuals>(.*?)</script>', page.read_text(), re.S)
    if not found:
        fail.append(f"{page.relative_to(ROOT)} has no list of the manual pages it uses")
        continue
    for entry in json.loads(found[1])["pages"]:
        if entry["page"] not in pages or entry.get("anchor") and entry["anchor"] not in pages[entry["page"]]:
            fail.append(f"{page.relative_to(ROOT)} names {entry['page']}#{entry.get('anchor')}, which the manual set does not have")
        if not 0 < len(entry["note"]) <= 200:
            fail.append(f"{page.relative_to(ROOT)}: the note on {entry['page']} must be one or two short lines")
# A lesson's saved machine and the guest's package list come from one build: the notice names
# the build time that build-min.sh wrote into packages.txt. Rebuild both together (spike/README.md).
built = re.search(r"^# Built at (\d{8}T\d{6}Z)", (ROOT / "spike/v86/guest/packages.txt").read_text(), re.M)
for notice in SITE.rglob("lessons/*/NOTICE.txt"):
    if (notice.parent / "lab.bin.gz").exists() and not (built and f"(at {built[1]})" in notice.read_text()):
        fail.append(f"{notice.relative_to(ROOT)} does not name the build of spike/v86/guest/packages.txt")
print("\n".join(fail) or "ok")
sys.exit(1 if fail else 0)
