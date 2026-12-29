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

It follows C Foundry's manual_set.py.
"""
import shutil
import subprocess
import sys

import build

TOOL = build.SHARED/'platform/manuals'


def check():
    build.require(not (build.MANUALS/'out').exists(), 'manuals/out is left from a build. Remove it')
    subprocess.run([sys.executable, '-B', str(TOOL/'check.py'), str(build.MANUALS)], check=True)


def main(argv):
    if argv == ['check']:
        check()
    elif argv == ['verify']:
        subprocess.run(['sh', str(TOOL/'build.sh'), str(build.MANUALS), '--verify'], check=True)
    elif argv == ['build']:
        subprocess.run(['sh', str(TOOL/'build.sh'), str(build.MANUALS)], check=True)
        # build.sh leaves its work folder beside the set. It is not part of the course.
        shutil.rmtree(build.MANUALS/'out')
        check()
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
