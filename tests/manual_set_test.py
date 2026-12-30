"""Checks of manual_set.py's message for a pinned version that Debian no longer lists: python3 -B tests/manual_set_test.py"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import manual_set

LOCK = '''# kind package version sha256
bin bpftool 7.1.0+6.1.195-1 8ad9
bin linux-image-6.1.0-59-686 6.1.195-1 0d77
src linux 6.1.195-1 a9d3
tool mandoc 1.14.6-1+b1 7b88
'''
fail = []
for output, want in (
        # apt-get download, as on 2026-12-30
        (["Reading package lists...\n", "E: Version '7.1.0+6.1.195-1' for 'bpftool' was not found\n"], ['bin bpftool 7.1.0+6.1.195-1 8ad9']),
        # apt-get source
        (["E: Can not find version '6.1.195-1' of package 'linux'\n"], ['src linux 6.1.195-1 a9d3']),
        (["E: Version '1.14.6-1+b1' for 'mandoc' was not found\n"], ['tool mandoc 1.14.6-1+b1 7b88']),
        # Another failure, or another version of a pinned package: no line.
        (["build.sh --verify: pages differs from the committed set\n"], []),
        (["E: Version '7.1.0+6.1.196-1' for 'bpftool' was not found\n"], []),
        # Found by URL (shared's fetch_pinned.py), and the build failed later: not a missing pin.
        (["E: Version '7.1.0+6.1.195-1' for 'bpftool' was not found\n",
          "fetch_pinned.py: bpftool_7.1.0+6.1.195-1_i386.deb: the pinned bytes\n", "check.py: an error\n"], []),
        (["E: Can not find version '6.1.195-1' of package 'linux'\n",
          "fetch_pinned.py: linux_6.1.195-1.dsc: the pinned bytes\n"], []),
        # stage.sh's own line, for a source whose apt errors it hides.
        (["stage.sh: apt has no linux 6.1.195-1: fetching the pinned file by URL\n",
          "fetch_pinned.py: no place has the pinned .dsc of source linux 6.1.195-1 (a9d3): ...\n"], ['src linux 6.1.195-1 a9d3']),
        # Not found by URL either.
        (["E: Version '7.1.0+6.1.195-1' for 'bpftool' was not found\n",
          "fetch_pinned.py: no place has the pinned bpftool 7.1.0+6.1.195-1 (8ad9): ...\n"], ['bin bpftool 7.1.0+6.1.195-1 8ad9'])):
    if (got := manual_set.missing_pins(output, LOCK)) != want:
        fail.append(f'{output}: {got}, not {want}')
message = manual_set.explain(['bin bpftool 7.1.0+6.1.195-1 8ad9'])
if 'bpftool 7.1.0+6.1.195-1' not in message.splitlines()[0] or 'UPDATE_LOCK=1' not in message:
    fail.append(f'the message does not name the pin and the way to re-pin: {message}')

# The manuals job's choice (rebuild-needed). A push compares with the newest successful run of pages.yml on main.
A, B, C = 'a' * 40, 'b' * 40, 'c' * 40
good = {'conclusion': 'success', 'head_branch': 'main', 'event': 'push', 'path': manual_set.WORKFLOW,
        'head_repository': {'id': 1}, 'repository': {'id': 1}, 'head_sha': A}
for runs, want in (
        ([good], A),
        # A cancelled or failed run, a pull request's, another workflow's or a fork's does not count: the next one does.
        ([{**good, 'conclusion': 'cancelled', 'head_sha': B}, good], A),
        ([{**good, 'conclusion': 'failure', 'head_sha': B}, good], A),
        ([{**good, 'conclusion': None, 'head_sha': B}, good], A),
        ([{**good, 'event': 'pull_request', 'head_sha': B}, good], A),
        ([{**good, 'head_branch': 'other', 'head_sha': B}, good], A),
        ([{**good, 'path': '.github/workflows/other.yml', 'head_sha': B}, good], A),
        ([{**good, 'head_repository': {'id': 2}, 'head_sha': B}, good], A),
        ([{**good, 'head_sha': 'not a commit'}], None),
        # A scheduled run rebuilt the set, so it counts.
        ([{**good, 'event': 'schedule', 'head_sha': C}, good], C),
        ([], None)):
    if (got := manual_set.last_verified(runs)) != want:
        fail.append(f'last_verified({runs}): {got}, not {want}')
for args, want in (
        (('push', A, ['manuals/pages.json']), True), (('push', A, ['site/index.html']), False),
        (('push', A, ['shared.sha256', 'README.md']), True), (('push', A, ['.github/workflows/pages.yml']), True),
        (('push', A, []), False), (('push', None, None), True), (('push', A, None), True),
        (('pull_request', 'HEAD^1', ['docs/x.md']), False), (('pull_request', 'HEAD^1', ['manual_set.py']), True),
        (('schedule', A, []), True), (('workflow_dispatch', A, []), True)):
    if manual_set.needs_rebuild(*args)[0] != want:
        fail.append(f'needs_rebuild{args}: not {want}')
# rebuild_needed itself: what the API and git say, mocked.
import contextlib, io, json, os, subprocess
os.environ['GITHUB_REPOSITORY'] = 'o/r'
real = manual_set.subprocess.check_output, manual_set.changed_since
for api, changed, want in (
        (lambda *a, **k: json.dumps({'workflow_runs': [good]}), lambda base: ['manuals/x'] if base == A else None, True),
        (lambda *a, **k: json.dumps({'workflow_runs': [good]}), lambda base: ['site/x'] if base == A else None, False),
        # The commit cannot be fetched, there is no successful run, or the API fails: rebuild.
        (lambda *a, **k: json.dumps({'workflow_runs': [good]}), lambda base: None, True),
        (lambda *a, **k: json.dumps({'workflow_runs': []}), lambda base: [], True),
        (lambda *a, **k: (_ for _ in ()).throw(subprocess.CalledProcessError(1, 'gh')), lambda base: [], True),
        (lambda *a, **k: 'not json', lambda base: [], True)):
    manual_set.subprocess.check_output, manual_set.changed_since = api, changed
    with contextlib.redirect_stderr(io.StringIO()):
        if manual_set.rebuild_needed('push') != want:
            fail.append(f'rebuild_needed(push) with {changed(A)}: not {want}')
manual_set.subprocess.check_output, manual_set.changed_since = real
print('\n'.join(fail) or 'ok')
sys.exit(1 if fail else 0)
