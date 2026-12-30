"""Build or check the manual set in manuals/: Debian 12's manual pages of the course's tools,
and the kernel's ip-sysctl document.

    python3 -B manual_set.py check    # the committed set, as CI checks it (Python only)
    python3 -B manual_set.py verify   # build it again with Docker and compare it with the committed set
    python3 -B manual_set.py build    # build it again with Docker, check it, and write it into manuals/

manuals/pages.json says which pages the set has and where each licence was read.
manuals/packages.lock pins the Debian packages, and the converters, by version and SHA-256.
Both use the format of shared's platform/manuals (its README.md), at the commit that
build.py pins, and that tool builds and checks the set. To pin newer packages, run
`build` with UPDATE_LOCK=1 and review what changed in packages.lock and in the pages.
After `build`, run python3 -B build.py seal.

`check` runs the tool's check.py on the committed set: every page ends with its notice,
and its licence text, its unmodified source and its line in NOTICE.md and LICENCES.md are
there; every file is the one checksums.json lists; each page marked as in the guest comes
from the guest's package version. `verify` and `build` also convert every page again
inside the build's container, with the pinned converters (check.py --reconvert).

Debian's archive lists only the newest version of a package in each suite, so a pinned
version can go from it after a security update or a point release. Shared's stage.sh then
fetches the pinned file from Debian's pool or snapshot.debian.org (fetch_pinned.py), and keeps
it only with the pinned SHA-256. When neither has it, `verify` and `build` end by naming the
line of packages.lock that it is.

It follows C Foundry's manual_set.py.
"""
import re
import shutil
import subprocess
import sys

import build

TOOL = build.SHARED/'platform/manuals'


def check():
    build.require(not (build.MANUALS/'out').exists(), 'manuals/out is left from a build. Remove it')
    subprocess.run([sys.executable, '-B', str(TOOL/'check.py'), str(build.MANUALS)], check=True)


# What apt says when the archive does not list a version: apt-get download, and apt-get source.
NOT_FOUND = (re.compile(r"E: Version '(?P<version>[^']+)' for '(?P<package>[^']+)' was not found"),
             re.compile(r"E: Can not find version '(?P<version>[^']+)' of package '(?P<package>[^']+)'"))


def fetched(output, package, version):
    """Whether fetch_pinned.py found the pinned file by URL after apt did not (a .deb, or a .dsc,
    which it writes last)."""
    name = re.escape(f"{package}_{version.split(':', 1)[-1]}")
    done = re.compile(rf"fetch_pinned\.py: {name}(_[^_ ]+\.deb|\.dsc): the pinned bytes")
    return any(done.search(line) for line in output)


def missing_pins(output, lock):
    """The lines of packages.lock (its text) whose version apt did not find, in its output, and
    that were not fetched by URL either."""
    found = {(m['package'], m['version']) for line in output for pattern in NOT_FOUND if (m := pattern.search(line))}
    found = {pin for pin in found if not fetched(output, *pin)}
    return [line for line in lock.splitlines()
            if len(f := line.split()) >= 3 and f[0] in ('bin', 'src', 'tool') and (f[1], f[2]) in found]


def explain(lines):
    names = ', '.join(f"{line.split()[1]} {line.split()[2]}" for line in lines)
    return '\n'.join([
        f'manual_set.py: Debian\'s archive no longer lists {names}, pinned by manuals/packages.lock,',
        'and no copy with the pinned SHA-256 was found in its pool or on snapshot.debian.org:',
        *(f'  {line}' for line in lines),
        'Debian lists only the newest version of a package in each suite. To pin the version it has now, run',
        '`UPDATE_LOCK=1 python3 -B manual_set.py build`, review packages.lock and the pages that change, then',
        '`python3 -B build.py seal`. A src line is the source of every page from that package: the bpftool pages',
        'and the kernel document share src linux, which is the guest kernel\'s version (spike/v86/guest/packages.txt).'])


def run_tool(args):
    """Run build.sh, passing its output through, and name a pinned version that apt did not find."""
    proc = subprocess.Popen(['sh', str(TOOL/'build.sh'), str(build.MANUALS), *args],
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace')
    output = []
    for line in proc.stdout:
        sys.stdout.write(line)
        sys.stdout.flush()
        output.append(line)
    if proc.wait():
        lines = missing_pins(output, (build.MANUALS/'packages.lock').read_text())
        raise SystemExit(explain(lines) if lines else f'manual_set.py: build.sh failed ({proc.returncode})')


def main(argv):
    if argv == ['check']:
        check()
    elif argv == ['verify']:
        run_tool(['--verify'])
    elif argv == ['build']:
        run_tool([])
        # build.sh leaves its work folder beside the set. It is not part of the course.
        shutil.rmtree(build.MANUALS/'out')
        check()
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
