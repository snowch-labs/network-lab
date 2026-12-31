"""Build the course site: exactly the reviewed pages, the lesson's machine files
and the shared shell copies.

    python3 -B build.py            # check the inputs, then build .work/web/network-lab
    python3 -B build.py preflight  # only check the inputs
    python3 -B build.py verify     # check the inputs and the built site again
    python3 -B build.py seal       # after a change of site/ or scenarios/: write the compiled networks
                                   # (networks.mjs) and the pins again

The build downloads nothing and changes nothing: it copies site/ byte for byte, and
the manual set (manuals/: the pages, their search data, notices, licences and sources)
into manuals/ beside the reader's own page.
It follows C Foundry's build.py. Network Lab pins no runtime release: the lessons' one
machine pins its files (site/lessons/machine/files.sha256)."""
from pathlib import Path
import hashlib
import json
import re
import shutil
import subprocess
import sys

SHARED = Path('.work/shared')
REV = 'f5872ec01cd70eba0784598d1ecb4143b902467d'
SITE = Path('.work/web/network-lab')
COURSE = Path('site')
# The manual set that shared's platform/manuals builds and checks (manual_set.py). The site has
# it at manuals/, where its pages' links to ../licences/ and ../source/ still lead. Its inputs
# (pages.json, packages.lock) and checksums.json stay in the repository.
MANUALS = Path('manuals')
MANUAL_SET = ('pages', 'licences', 'source', 'index.json', 'search.json', 'NOTICE.md', 'LICENCES.md')
# The shared app shell is copied unchanged into site/shell/ beside a course notice
# and the shared project's licence, which covers the shell code.
SHELL_NOTICE = 'README.txt'
SHELL_LICENCE = 'LICENSE.txt'
# Every file of the site with its size and SHA-256, for the copy that a learner saves
# in Settings (site/shell/course-files.mjs writes the same list from the built site).
# The machine is among the course's own files, so the list pins no runtime.
LIST = 'course-files.json'
# No file may come near GitHub's 50 MB warning, and the site stays small.
LARGEST, TOTAL = 50 << 20, 60 << 20


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def pins(path):
    values = {}
    for row in path.read_text().splitlines():
        sha, name = row.split('  ', 1)
        require(name not in values and not Path(name).is_absolute() and '..' not in Path(name).parts, name)
        values[name] = sha
    return values


def files(root):
    result = {}
    for path in sorted(root.rglob('*')):
        require(not path.is_symlink(), 'Symlink ' + str(path))
        if not path.is_dir():
            require(path.is_file(), 'Nonregular file ' + str(path))
            result[path.relative_to(root).as_posix()] = digest(path)
    return result


def inputs():
    """Every file of the site: its name there, and the file it is copied from."""
    result = {name: COURSE/name for name in files(COURSE)}
    for part in MANUAL_SET:
        source = MANUALS/part
        names = [source] if source.is_file() else [path for path in sorted(source.rglob('*')) if not path.is_dir()]
        for path in names:
            require(not path.is_symlink() and path.is_file(), 'Unexpected file ' + str(path))
            name = 'manuals/' + path.relative_to(MANUALS).as_posix()
            require(name not in result, 'Two files for ' + name)
            result[name] = path
    return result


def input_digests():
    return {name: digest(path) for name, path in sorted(inputs().items())}


def versions():
    """{page: the version of the styles and scripts that it can use}, twelve signs. A lesson's, a project's or a practice page's own
    scripts count only for its own page, so a new chapter leaves the other pages as they are."""
    scripts = {name: sha for name, sha in files(COURSE).items() if name.endswith(('.css', '.js', '.mjs'))}

    def own(name):
        """The lesson's, project's or practice page's folder that a file is in, or None for one that all pages share."""
        parts = Path(name).parts
        return parts[:2] if len(parts) > 2 and parts[0] in ('lessons', 'projects', 'practice') and parts[1] != 'machine' else None

    marks = {}
    for page in sorted(COURSE.rglob('*.html')):
        folder = own(page.relative_to(COURSE).as_posix())
        known = ''.join(f'{sha}  {name}\n' for name, sha in scripts.items() if own(name) in (None, folder))
        marks[page] = hashlib.sha256(known.encode()).hexdigest()[:12]
    return marks


def with_version(text, mark):
    """A page that names its styles and its own scripts with the version, so that no
    browser uses earlier ones that it still has (GitHub Pages lets it, for ten minutes)."""
    return re.sub(r'(<(?:link rel="stylesheet" href|script(?: type="module")? src)="[^":?]+\.(?:css|m?js))(?:\?v=\w+)?"',
                  rf'\g<1>?v={mark}"', text)


def course_files():
    """The list of the site's files, as site/shell/course-files.mjs makes it with --no-runtime.
    The worker (sw.js) and the list itself are not in it: a saved copy needs neither."""
    rows = [{'path': name, 'bytes': path.stat().st_size, 'sha256': digest(path)}
            for name, path in sorted(inputs().items()) if name not in (LIST, 'sw.js')]
    known = ''.join(f"{row['sha256']}  {row['path']}\n" for row in rows)
    return json.dumps({'schema': 1, 'id': hashlib.sha256(known.encode()).hexdigest(), 'runtime': None,
                       'bytes': sum(row['bytes'] for row in rows), 'files': rows}, indent=1) + '\n'


def seal():
    """Write the pins again after a change of the course."""
    subprocess.run(['node', 'networks.mjs'], check=True)
    for page, mark in versions().items():
        page.write_text(with_version(page.read_text(), mark))
    (COURSE/LIST).write_text(course_files())
    Path('course.sha256').write_text(''.join(f'{sha}  {name}\n' for name, sha in input_digests().items()))
    shutil.rmtree('.work/web', ignore_errors=True)
    build()
    Path('pages.sha256').write_text(digest(Path('.work/SHA256SUMS')) + '  .work/SHA256SUMS\n')


def check_shell(pinned):
    """Each copy in site/shell/ is the pinned shared file at REV, byte for byte."""
    copies = {}
    for path, sha in pinned.items():
        require(Path(path).parent == Path('platform/shell/src'), 'Unexpected shell pin ' + path)
        actual = SHARED / path
        require(not actual.is_symlink() and digest(actual) == sha, 'Changed shared file ' + path)
        copies[Path(path).name] = sha
    present = files(COURSE/'shell')
    require(present.pop(SHELL_NOTICE, None) is not None, 'Missing site/shell/' + SHELL_NOTICE)
    require(present.pop(SHELL_LICENCE, None) == digest(SHARED/'LICENSE'), 'site/shell/' + SHELL_LICENCE + ' is not the shared licence')
    require(present == copies, 'site/shell/ differs from the shared shell at ' + REV)


def check_machines():
    """Each lesson's machine files are the ones that were checked in the guest."""
    for listing in sorted(COURSE.glob('lessons/*/files.sha256')):
        for name, sha in pins_spaces(listing).items():
            require(digest(listing.parent/name) == sha, f'{listing.parent/name} does not match {listing}')


def pins_spaces(path):
    """files.sha256 as sha256sum writes it: the digest, one or two spaces, the name."""
    values = {}
    for row in path.read_text().splitlines():
        sha, name = row.split()
        values[name] = sha
    return values


def preflight():
    """The shared checkout is at REV and every input matches its reviewed pin."""
    rev = subprocess.check_output(['git', '-C', SHARED, 'rev-parse', 'HEAD'], text=True).strip()
    require(rev == REV, 'Unexpected shared revision')
    for path, sha in pins(Path('shared.sha256')).items():
        actual = SHARED / path
        require(not actual.is_symlink() and digest(actual) == sha, 'Changed shared file ' + path)
    check_shell(pins(Path('shell.sha256')))
    require(Path('LICENSE').read_bytes() == (COURSE/'LICENSE.txt').read_bytes(), 'Shipped course licence differs from repository licence')
    check_machines()
    for page, mark in versions().items():
        text = page.read_text()
        require(text == with_version(text, mark), f'{page} names another version of the styles and scripts. Run build.py seal')
    require((COURSE/LIST).read_text() == course_files(), f'site/{LIST} is not current. Run build.py seal')
    require(input_digests() == pins(Path('course.sha256')), 'Unreviewed course files. Run build.py seal and review the change')


def verify():
    preflight()
    return inventory()


def inventory():
    """The built site must be the reviewed course files, nothing else."""
    require(SITE.is_dir(), 'No built site at '+str(SITE)+'. Run build.py first')
    expected = pins(Path('course.sha256'))
    actual = files(SITE)
    require(actual == expected, 'Site differs from the reviewed inventory')
    sizes = [(SITE/name).stat().st_size for name in actual]
    require(max(sizes) < LARGEST and sum(sizes) < TOTAL, 'The site\'s files are too large')
    manifest = ''.join(sha+'  '+name+'\n' for name, sha in actual.items())
    print(len(actual), 'files,', sum(sizes), 'bytes. SHA-256', hashlib.sha256(manifest.encode()).hexdigest())
    return manifest


def build():
    preflight()
    SITE.mkdir(parents=True, exist_ok=False)
    for name, path in inputs().items():
        (SITE/name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, SITE/name)
    Path('.work/SHA256SUMS').write_text(verify())


if __name__ == '__main__':
    if sys.argv[1:] == ['verify']:
        require(verify() == Path('.work/SHA256SUMS').read_text(), 'Build changed after sealing')
    elif sys.argv[1:] == ['preflight']:
        preflight()
    elif sys.argv[1:] == ['seal']:
        seal()
    elif len(sys.argv) == 1:
        build()
    else:
        raise SystemExit('Use build.py [preflight|verify|seal]')
