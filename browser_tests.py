"""Which browser tests a run of CI needs: python3 -B browser_tests.py plan (in .github/workflows/pages.yml).

The whole set of tests takes many machines for many minutes, and other pull requests wait for them. So:

- A site that a green run has tested, with the same tests, is not tested again. This is how main deploys what the
  pull request tested, and how a pull request goes on after a change of its documents only.
- A pull request that changes only the pages, networks and tests of some chapters, projects or practice pages runs the tests of
  those, and of one chapter that it does not change. A change of the home page's list also runs the test that reads it. The commit that it is merged into must have been tested.
- Everything else runs every test: site/*.mjs, the styles, the shell, the machine, the manual set, the build, the workflow,
  and any file that is not known here.

What was tested is known by its key: a digest of pages.sha256 (the digest of the built site, which CI has compared with the
build), of the tests, of this script and of the workflow. The job "tested" uploads a file named tested-KEY after every
test that the run needed has passed. A key counts when a successful run of this workflow, in this repository and not in a
fork, has it. When anything cannot be found out, the key does not count and every test runs.
"""
from pathlib import Path
import hashlib
import json
import os
import re
import subprocess
import sys

WORKFLOW = '.github/workflows/pages.yml'
KEYED = ('pages.sha256', 'plan.json', 'tests', 'browser_tests.py', WORKFLOW)
# Lists and pins that are made from other files. build.py preflight, contents.py --check and networks.mjs --check
# refuse one that does not fit its sources, so a change of one says nothing by itself.
MADE = {'course.sha256', 'pages.sha256', 'site/course.json', 'site/course-files.json'}
# Files that are not in the site and that no browser test reads. tests/site_test.py, tests/ci_test.py, tests/conformance_test.py, the check of CONFORMANCE.json and the licence check (served-files.json) run on every run.
APART = re.compile(r'(docs|spike|prototype)/|(README\.md|LICENSE|\.gitignore|merge_main\.py|CONFORMANCE\.json|served-files\.json|tests/(site|ci|conformance)_test\.py)$')
# The home page's list, which changes with every new chapter: its name among the changed paths, and the test that reads it with plan.json.
LIST, HOME = 'site/index.html <main>', 'lesson'
# Shared's header check (tests/header-browser.cjs) runs on one page of each kind whenever a page changes.
HEADER = 'header'
# Tests beside tests/chapterN-browser.cjs that open a chapter's pages.
MORE = {1: ['offline'], 2: ['offline'], 5: ['lesson', 'networks']}
# The tests of the practice pages, which share tests/practice.cjs.
PRACTICE = ('find-the-fault-one-network', 'find-the-fault', 'find-the-fault-programs', 'find-the-fault-routing', 'find-the-fault-inside-linux',
            'find-the-fault-data-centre', 'find-the-fault-ebpf')
# How long the tests take on GitHub's runners, in minutes, for jobs(). A test that is not here counts as USUAL.
MINUTES = {'chapter1': 6, 'chapter2': 4, 'chapter3': 4, 'chapter4': 7, 'chapter5': 5, 'chapter6': 5, 'chapter7': 6, 'chapter8': 8, 'chapter9': 5, 'chapter10': 10,
           'chapter11': 11, 'chapter12': 6, 'chapter13': 6, 'chapter14': 6, 'chapter15': 8, 'chapter16': 10, 'chapter17': 12, 'chapter18': 6, 'chapter19': 8, 'chapter20': 7,
           'chapter21': 16, 'chapter22': 4, 'chapter23': 5, 'chapter24': 6, 'chapter25': 5, 'chapter26': 7, 'chapter27': 5, 'chapter28': 6, 'chapter29': 7, 'chapter30': 6,
           'chapter31': 5, 'lesson': 3, 'networks': 1, 'offline': 1, 'small-office': 5,
           'branch-offices': 7, 'slow-download': 7, 'three-networks': 14, 'container-network': 6, 'home-router': 7, 'many-programs': 6, 'two-machines': 9,
           'three-servers': 9, 'find-the-fault': 7, 'find-the-fault-programs': 10,
           # Not measured yet.
           'find-the-fault-one-network': 10, 'find-the-fault-routing': 14, 'find-the-fault-inside-linux': 10, 'find-the-fault-data-centre': 14,
           'find-the-fault-ebpf': 10, 'small-data-centre': 9, 'count-and-drop': 8, 'header': 2}
USUAL, LONG, JOBS = 7, 12, 10


def git(*args):
    return subprocess.check_output(['git', *args], text=True)


def content(revision, path):
    """A file at a revision, or None."""
    done = subprocess.run(['git', 'show', f'{revision}:{path}'], capture_output=True)
    return done.stdout if done.returncode == 0 else None


def key(revision):
    return hashlib.sha256(git('ls-tree', '-r', revision, '--', *KEYED).encode()).hexdigest()


def plain(path, data):
    """A page without its ?v= marks, and the home page also without its <main> (contents.py), which counts by itself: LIST."""
    if data is None or not path.endswith('.html'):
        return data
    text = re.sub(r'\?v=\w+"', '"', data.decode())
    if path == 'site/index.html':
        text = re.sub(r'<main .*</main>', '', text, flags=re.S)
    return text


def select(changed, tests, folders, uses, pick=0):
    """(tests to run, why). changed: the paths that differ. tests: every test's name. folders: {chapter's folder: number}.
    uses: {scenario: the tests' subjects, chapter numbers or the names of projects and practice pages, whose pages name it}."""
    subjects, sent, home = set(), False, False
    for path in sorted(changed):
        if path in MADE or APART.match(path):
            continue
        if path in (LIST, 'plan.json'):
            home = True
        elif match := re.match(r'site/lessons/(\d+)-(?:\d+|task)/', path):
            subjects.add(int(match[1]))
        elif (match := re.match(r'site/chapters/([^/]+)/', path)) and match[1] in folders:
            subjects.add(folders[match[1]])
        elif match := re.match(r'site/(?:projects|practice)/([^/]+)/', path):
            subjects.add(match[1])
        elif match := re.match(r'(?:scenarios/([^/]+)/|site/networks/([^/]+)\.tar\.gz$)', path):
            subjects |= uses.get(match[1] or match[2], set())
            sent = True
        elif path == 'tests/practice.cjs':
            subjects |= set(PRACTICE)
        elif match := re.match(r'tests/(.+)-browser\.cjs$', path):
            name = match[1]
            chapter = re.fullmatch(r'chapter(\d+)', name)
            subjects.add(int(chapter[1]) if chapter else name)
        else:
            return tests, f'every test: {path} is shared'
    if not subjects and not sent and not home:
        return [], 'none: nothing that a browser test sees has changed'
    # tests/networks-browser.cjs puts every network into the guest.
    wanted = {'networks'} & set(tests) if sent else set()
    if home:
        if HOME not in tests:
            return tests, 'every test: the test of the home page is gone'
        wanted.add(HOME)
    for subject in subjects:
        names = [f'chapter{subject}', *MORE.get(subject, [])] if isinstance(subject, int) else [subject]
        found = [name for name in names if name in tests]
        # A test that this change deletes has nothing to run; pages without any test do not pass by themselves.
        if not found and (isinstance(subject, int) or any(Path('site', kind, subject).is_dir() for kind in ('projects', 'practice'))):
            return tests, f'every test: {subject} has no test of its own'
        wanted |= set(found)
    if HEADER in tests and (subjects or home):
        wanted.add(HEADER)
    others = subjects and [name for name in tests if re.fullmatch(r'chapter\d+', name) and name not in wanted]
    if others:
        wanted.add(others[pick % len(others)])
    return [name for name in tests if name in wanted], 'the changed chapters, projects and practice pages, and one other chapter'


def jobs(chosen):
    """The tests in at most JOBS jobs, each about as long as the others. Runners are few, so a job runs several tests one after
    the other: many jobs only wait, and each of them installs and downloads the same again."""
    groups = [[] for _ in range(JOBS)]
    length = lambda group: sum(MINUTES.get(name, USUAL) for name in group)
    for name in sorted(chosen, key=lambda name: (-MINUTES.get(name, USUAL), name)):
        # The first job that stays within what one long test takes, else the shortest one.
        group = next((group for group in groups if length(group) + MINUTES.get(name, USUAL) <= LONG), None)
        (min(groups, key=length) if group is None else group).append(name)
    return [' '.join(group) for group in groups if group]


def scenario_uses():
    """{scenario: {chapter number, project or practice page}}, from the names in the pages' own scripts."""
    uses = {}
    for script in [*Path('site/lessons').glob('*-*/*.mjs'), *Path('site/projects').glob('*/*.mjs'), *Path('site/practice').glob('*/*.mjs')]:
        folder = script.parent.name
        subject = int(folder.split('-')[0]) if script.parts[1] == 'lessons' else folder
        for name in set(re.findall(r"['\"`]([a-z0-9-]+)['\"`]", script.read_text())):
            uses.setdefault(name, set()).add(subject)
    return uses


def api(path):
    return json.loads(subprocess.check_output(['gh', 'api', path], text=True))


def tested(wanted):
    """The address of a successful run of this repository's own that tested the key, or None."""
    try:
        repo = os.environ['GITHUB_REPOSITORY']
        for artifact in api(f'repos/{repo}/actions/artifacts?name=tested-{wanted}&per_page=20')['artifacts']:
            run = api(f'repos/{repo}/actions/runs/{artifact["workflow_run"]["id"]}')
            if (artifact['name'] == f'tested-{wanted}' and run['conclusion'] == 'success' and run['path'].split('@')[0] == WORKFLOW
                    and (run['head_repository'] or {}).get('id') == run['repository']['id']):
                return run['html_url']
    except (KeyError, ValueError, TypeError, subprocess.CalledProcessError) as error:
        print('Could not look up what was tested:', error, file=sys.stderr)
    return None


def plan():
    event = os.environ.get('GITHUB_EVENT_NAME')
    tests = sorted(path.name.removesuffix('-browser.cjs') for path in Path('tests').glob('*-browser.cjs'))
    if not tests:
        raise SystemExit('No browser tests')
    mine = key('HEAD')
    if event == 'workflow_dispatch':
        return mine, tests, 'every test: started by hand'
    if run := tested(mine):
        return mine, [], f'none: {run} tested this site with these tests'
    if event != 'pull_request':
        return mine, tests, 'every test: no green run has tested this site'
    # The checked commit is the merge of the pull request into its base, HEAD^1.
    base = tested(key('HEAD^1'))
    if not base:
        return mine, tests, 'every test: no green run has tested the commit that this is merged into'
    names = git('diff', '--no-renames', '--name-only', '-z', 'HEAD^1', 'HEAD').split('\0')[:-1]
    changed = {path for path in names if plain(path, content('HEAD^1', path)) != plain(path, content('HEAD', path))}
    if content('HEAD^1', 'site/index.html') != content('HEAD', 'site/index.html') and 'site/index.html' in names:
        lists = [re.search(r'<main .*</main>', (content(revision, 'site/index.html') or b'').decode(), re.S) for revision in ('HEAD^1', 'HEAD')]
        if not all(lists) or lists[0][0] != lists[1][0]:
            changed.add(LIST)
    chapters = [chapter['folder'] for part in json.loads(Path('plan.json').read_text())['parts'] for chapter in part.get('chapters', [])]
    chosen, why = select(changed, tests, {folder: number for number, folder in enumerate(chapters, 1)}, scenario_uses(), int(mine, 16))
    return mine, chosen, f'{why}. {base} tested the commit that this is merged into'


if __name__ == '__main__':
    if sys.argv[1:] != ['plan']:
        raise SystemExit('Use browser_tests.py plan')
    mine, chosen, why = plan()
    lines = f'Browser tests: {", ".join(chosen) or "none"}\n\nWhy: {why}\n\nKey: {mine}\n'
    print(lines)
    for name, text in (('GITHUB_OUTPUT', f'jobs={json.dumps(jobs(chosen))}\nkey={mine}\n'), ('GITHUB_STEP_SUMMARY', lines)):
        if os.environ.get(name):
            with open(os.environ[name], 'a') as out:
                out.write(text)
