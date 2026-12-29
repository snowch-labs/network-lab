"""Merge the newest main into a chapter's branch, and make the generated files again:

    python3 -B merge_main.py              # with everything committed
    python3 -B merge_main.py --continue   # after you resolved the files that it named

Two chapters that are written side by side both change the lists and pins that are made from other files, so git
stops at them. This takes main's side there, takes the ?v= marks out of the way, and lets contents.py and
build.py seal write them all again. What both sides wrote by hand, it leaves to you, and names it."""
from pathlib import Path
import re
import subprocess
import sys

# Files that contents.py, build.py seal and networks.mjs write. In site/index.html only <main> is made: see plain().
MADE = re.compile(r'(course\.sha256|pages\.sha256|site/(course\.json|course-files\.json|networks/[^/]+\.tar\.gz))$')


def git(*args, check=True):
    return subprocess.run(['git', *args], check=check, capture_output=True).stdout


def unmerged():
    """{path: {stage: blob}} of the files that git could not merge. Stage 1 is the common base, 2 ours and 3 main's."""
    found = {}
    for row in git('ls-files', '-u', '-z').decode().split('\0')[:-1]:
        about, path = row.split('\t', 1)
        _, blob, stage = about.split()
        found.setdefault(path, {})[int(stage)] = blob
    return found


def plain(data):
    """A page without what is made again: its ?v= marks, and what is in the home page's <main> (contents.py)."""
    return re.sub(rb'(<main [^>]*data-course-contents>).*(</main>)', rb'\1\2', re.sub(rb'\?v=\w+"', b'"', data), flags=re.S)


def merged(blobs, *options):
    """The three-way merge of a text, plain, or None when both sides changed the same lines."""
    if len(blobs) != 3:
        return None
    work = Path(git('rev-parse', '--git-dir').decode().strip())
    names = []
    for stage in (2, 1, 3):
        names.append(work/f'merge-main-{stage}')
        names[-1].write_bytes(plain(git('cat-file', 'blob', blobs[stage])))
    done = subprocess.run(['git', 'merge-file', '-p', *options, *map(str, names)], capture_output=True)
    for name in names:
        name.unlink()
    return done.stdout if done.returncode == 0 else None


def resolve():
    left = []
    for path, blobs in unmerged().items():
        text = None
        if path.endswith('.html') or MADE.match(path) and not path.endswith('.gz'):
            text = merged(blobs, *(['--theirs'] if MADE.match(path) else []))
        if text is not None:
            Path(path).write_bytes(text)
        elif MADE.match(path) and 3 in blobs:
            Path(path).write_bytes(git('cat-file', 'blob', blobs[3]))
        elif MADE.match(path):
            Path(path).unlink(missing_ok=True)
        else:
            left.append(path)
            continue
        git('add', '-A', '--', path)
    return left


def finish():
    for command in (['contents.py'], ['build.py', 'seal']):
        subprocess.run([sys.executable, '-B', *command], check=True)
    git('add', '-A', '--', 'site', 'course.sha256', 'pages.sha256')
    subprocess.run(['git', 'commit', '--no-edit'], check=True)
    print('Merged. Look at the diff to main, run the checks, and push.')


if __name__ == '__main__':
    if sys.argv[1:] not in ([], ['--continue']):
        raise SystemExit('Use merge_main.py [--continue]')
    if not sys.argv[1:]:
        if git('status', '--porcelain'):
            raise SystemExit('Commit your work first')
        subprocess.run(['git', 'fetch', 'origin', 'main'], check=True)
        if not git('rev-list', 'HEAD..FETCH_HEAD'):
            raise SystemExit('Nothing new on main')
        subprocess.run(['git', 'merge', '--no-ff', '--no-commit', 'FETCH_HEAD'], stdout=subprocess.DEVNULL)
    if not Path(git('rev-parse', '--git-path', 'MERGE_HEAD').decode().strip()).exists():
        raise SystemExit('No merge is in progress')
    if left := resolve():
        raise SystemExit('Resolve these by hand, git add them, then run merge_main.py --continue:\n  ' + '\n  '.join(left))
    finish()
