"""Checks of the choice of browser tests (browser_tests.py): python3 -B tests/ci_test.py"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import browser_tests as ci

ALL = ['chapter1', 'chapter2', 'chapter5', 'chapter13', 'lesson', 'networks', 'offline', 'small-office', *ci.PRACTICE]
FOLDERS = {'first-network': 1, 'ethernet-arp': 2, 'routers': 5, 'tcp': 13}
USES = {'tcp-task': {13}, 'both': {1, 'small-office'}}
MACHINE = 'site/lessons/machine/lab.bin.gz'
CASES = [
    # A whole new chapter, with the files that every chapter changes: its test and one other chapter's.
    (['docs/chapters/tcp.md', 'docs/course-plan.md', 'README.md', 'scenarios/tcp-task/scenario.yaml', 'site/networks/tcp-task.tar.gz', 'site/lessons/13-1/index.html',
      'site/lessons/13-task/lesson.mjs', 'site/chapters/tcp/index.html', 'site/course.json', 'course.sha256', 'pages.sha256', 'tests/chapter13-browser.cjs',
      'spike/v86/bench/tcp-steps.mjs', ci.LIST], {'chapter13', 'networks', 'lesson', 'chapter1'}),
    (['site/lessons/5-4/index.html'], {'chapter5', 'lesson', 'networks', 'chapter1'}),
    (['site/projects/small-office/index.html'], {'small-office', 'chapter1'}),
    (['site/practice/find-the-fault/practice-faults.mjs', 'tests/find-the-fault-browser.cjs', 'docs/writing-a-project.md'], {'find-the-fault', 'chapter1'}),
    (['tests/practice.cjs'], {*ci.PRACTICE, 'chapter1'}),
    # The home page's list, or the plan that it comes from, never goes online unread.
    ([ci.LIST, 'pages.sha256'], {'lesson'}),
    (['plan.json'], {'lesson'}),
    (['site/lessons/1-1/index.html'], {'chapter1', 'offline', 'chapter2'}),
    (['scenarios/both/scenario.yaml'], {'offline', 'chapter1', 'small-office', 'networks', 'chapter2'}),
    (['scenarios/not-used-yet/scenario.yaml', 'docs/writing-a-chapter.md', 'course.sha256'], {'networks'}),
    (['docs/writing-a-chapter.md', 'README.md', 'spike/v86/guest/build-min.sh'], set()),
    (['CONFORMANCE.json', 'tests/conformance_test.py'], set()),
    (['served-files.json'], set()),
    (['tests/lesson-browser.cjs'], {'lesson', 'chapter1'}),
    # Shared, or not known: everything.
    *(([path, 'site/lessons/13-1/index.html'], set(ALL)) for path in (MACHINE, 'site/lab.mjs', 'site/programs.mjs', 'site/project.mjs', 'site/practice.mjs', 'site/nft-modules/nft-modules.tar.gz', 'site/file-field.mjs', 'site/c-tools/c-tools.tar.gz', 'site/network-lab.css', 'site/shell/course-parts.css', 'site/index.html',
      'site/how-it-works/index.html', 'site/manuals/index.html', 'manuals/index.json', 'build.py', 'contents.py', 'networks.mjs', 'browser_tests.py', 'tests/serve.cjs', ci.WORKFLOW, 'shared.sha256', 'new.txt')),
    # A chapter without a browser test does not pass by itself.
    (['site/lessons/7-1/index.html'], set(ALL)),
]
fail = [f'{paths}: {got}, not {want}' for paths, want in CASES if (got := set(ci.select(paths, ALL, FOLDERS, USES)[0])) != want]
# The reusable workflow of shared is pinned by full commit, once, and the check job checks every such pin against
# shared's main (as for .work/shared), so a pin that is not on shared's main fails once a pull request is ready.
import re
workflow = (ROOT / '.github/workflows/pages.yml').read_text()
pins = re.findall(r'uses: snowch-labs/course-and-lab-shared/\.github/workflows/course-source-release\.yml@(\S+)', workflow)
if len(pins) != 1 or not re.fullmatch('[0-9a-f]{40}', pins[0]):
    fail.append(f'pages.yml: the reusable workflow must be pinned once by full commit, not {pins}')
# Shared's licence check (LC-27) too, and its own reading of the workflows (callers.py of the pinned shared commit) passes:
# it runs on every pull request and push to main, with no if, and the deploy waits for it.
pins = re.findall(r'uses: snowch-labs/course-and-lab-shared/\.github/workflows/course-licence-check\.yml@(\S+)', workflow)
if len(pins) != 1 or not re.fullmatch('[0-9a-f]{40}', pins[0]):
    fail.append(f'pages.yml: the licence check must be called once, pinned by full commit, not {pins}')
callers = ROOT / '.work/shared/platform/licence-check/callers.py'
if callers.exists():
    import subprocess
    run = subprocess.run([sys.executable, '-I', '-B', str(callers), str(ROOT / '.github/workflows')], capture_output=True, text=True)
    if run.returncode:
        fail.append('callers.py of shared: ' + (run.stderr.strip() or run.stdout.strip()))
else:
    fail.append('.work/shared has no platform/licence-check/callers.py: check out the pinned shared commit')
# An if that ${{ }} wraps only in part is a string to GitHub, so it is always true, and a deploy with one would not wait
# (shared issue 156). No if in the workflows uses ${{ }}: an if is an expression without it. Read with callers.py's reader.
if callers.exists():
    sys.path.insert(0, str(callers.parent))
    import callers as reader
    for path in sorted((ROOT / '.github/workflows').glob('*.yml')):
        for name, job in (reader.load(path.read_text()).get('jobs') or {}).items():
            for where, item in [(name, job), *((f'{name}, a step', step) for step in job.get('steps') or [])]:
                if '${{' in str(item.get('if', '')):
                    fail.append(f'{path.name}: job {where} has an if with ${{{{ }}}}: write the expression without it')
step = workflow.split("name: Check that the shared commits are on shared's main", 1)[-1].split('- name:', 1)[0]
if 'course-and-lab-shared/\\.github/workflows/' not in step or 'compare/main...$rev' not in step:
    fail.append("pages.yml: the check that shared's commits are on its main does not cover the reusable workflow's pin")
# The header check runs whenever a page changes, and not when nothing that a browser sees has changed.
for paths, want in ((['site/lessons/5-4/index.html'], {'chapter5', 'lesson', 'networks', 'chapter1', 'header'}), (['plan.json'], {'lesson', 'header'}),
                    (['README.md'], set()), (['scenarios/not-used-yet/scenario.yaml'], {'networks'})):
    if (got := set(ci.select(paths, [*ALL, 'header'], FOLDERS, USES)[0])) != want:
        fail.append(f'with the header check, {paths}: {got}, not {want}')
if len({tuple(ci.select(['site/lessons/13-1/index.html'], ALL, FOLDERS, USES, pick)[0]) for pick in range(3)}) != 3:
    fail.append('the other chapter is always the same one')
# The jobs are few, hold every test once, and are about as long as each other.
for chosen in (ALL, ['chapter1', 'chapter2'], [f'chapter{n}' for n in range(1, 31)], []):
    made = ci.jobs(chosen)
    long = [sum(ci.MINUTES.get(name, ci.USUAL) for name in job.split()) for job in made]
    if sorted(' '.join(made).split()) != sorted(chosen) or len(made) > ci.JOBS or long and max(long) > max(ci.LONG, sum(long) / ci.JOBS + 8):
        fail.append(f'the jobs of {len(chosen)} tests: {made}')
# Marks and the home page's list do not count as a change of a page; anything else in them does.
page = b'<script src="a.js?v=%s"></script><main data-x>%s</main>%s'
if ci.plain('site/x.html', page % (b'1a', b'', b'')) != ci.plain('site/x.html', page % (b'2b', b'', b'')):
    fail.append('a ?v= mark counts as a change')
if ci.plain('site/index.html', page % (b'1', b'one', b'')) != ci.plain('site/index.html', page % (b'1', b'two', b'')) or ci.plain('site/x.html', page % (b'1', b'one', b'')) == ci.plain('site/x.html', page % (b'1', b'two', b'')):
    fail.append('the home page alone has a list that is made from other files')
if ci.plain('site/index.html', page % (b'1', b'', b'')) == ci.plain('site/index.html', page % (b'1', b'', b'more')):
    fail.append('the rest of the home page does not count')
# A key counts only from a successful run of this workflow in this repository.
import os
os.environ['GITHUB_REPOSITORY'] = 'o/r'
good = {'conclusion': 'success', 'path': ci.WORKFLOW, 'head_repository': {'id': 1}, 'repository': {'id': 1}, 'html_url': 'run'}
for change, want in (({}, 'run'), ({'conclusion': 'failure'}, None), ({'conclusion': None}, None), ({'path': '.github/workflows/other.yml'}, None), ({'head_repository': {'id': 2}}, None), ({'head_repository': None}, None)):
    ci.api = lambda path: {'artifacts': [{'name': 'tested-k', 'workflow_run': {'id': 5}}]} if 'artifacts' in path else {**good, **change}
    if ci.tested('k') != want:
        fail.append(f'a run with {change} gives {ci.tested("k")}')
print('\n'.join(fail) or 'ok')
sys.exit(1 if fail else 0)
