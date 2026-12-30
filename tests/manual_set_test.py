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
        # Not found by URL either.
        (["E: Version '7.1.0+6.1.195-1' for 'bpftool' was not found\n",
          "fetch_pinned.py: no place has the pinned bpftool 7.1.0+6.1.195-1 (8ad9): ...\n"], ['bin bpftool 7.1.0+6.1.195-1 8ad9'])):
    if (got := manual_set.missing_pins(output, LOCK)) != want:
        fail.append(f'{output}: {got}, not {want}')
message = manual_set.explain(['bin bpftool 7.1.0+6.1.195-1 8ad9'])
if 'bpftool 7.1.0+6.1.195-1' not in message.splitlines()[0] or 'UPDATE_LOCK=1' not in message:
    fail.append(f'the message does not name the pin and the way to re-pin: {message}')
print('\n'.join(fail) or 'ok')
sys.exit(1 if fail else 0)
