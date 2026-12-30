"""source_release.py check fails when a served binary has no source: each case below breaks one thing
and must give an error. The release is the listing that GitHub's API gives, made here from sources.json."""
from pathlib import Path
import copy
import json
import shutil
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import source_release as sr  # noqa: E402

inventory = json.loads((ROOT / 'sources.json').read_text())
release = {'assets': [{'name': pin.get('name', name), 'size': pin['size'], 'digest': 'sha256:' + pin['sha256']}
                      for name, pin in inventory['assets'].items()]}
fail = []


def expect(label, errors, words):
    if not any(words in e for e in errors):
        fail.append(f'{label}: expected an error with "{words}", got {errors[:3]}')


if sr.check(inventory, release=release):
    fail.append(f'the inventory as committed fails: {sr.check(inventory, release=release)[:3]}')

linux = next(k for k in inventory['sources'] if k.startswith('debian:linux '))
asset = inventory['sources'][linux]['assets'][0]
cases = []
# A served binary with no entry.
broken = copy.deepcopy(inventory); del broken['served']['nft-modules/nft-modules.tar.gz']
cases.append(('missing entry', broken, release, 'a served binary that sources.json does not list'))
# A served binary whose bytes are not the ones listed.
broken = copy.deepcopy(inventory); broken['served']['lessons/machine/seabios.bin']['sha256'] = '0' * 64
cases.append(('changed binary', broken, release, 'its SHA-256 is not the one in sources.json'))
# A GPL part with no source.
broken = copy.deepcopy(inventory); broken['served']['lessons/machine/vgabios.bin']['parts'][0]['source'] = []
cases.append(('LGPL part without source', broken, release, 'with no source'))
# A source whose file is not pinned.
broken = copy.deepcopy(inventory); del broken['assets'][asset]
cases.append(('unpinned file', broken, release, 'is not pinned in sources.json'))
# A Debian package of the guest with no part.
broken = copy.deepcopy(inventory)
broken['served']['lessons/machine/lab.bin.gz']['parts'] = [p for p in broken['served']['lessons/machine/lab.bin.gz']['parts']
                                                          if not p['name'].startswith('busybox-static ')]
cases.append(('guest package without part', broken, release, 'busybox-static 1:1.35.0-4+deb12u1+b1 has no part'))
# The kernel's part naming the wrong source package.
broken = copy.deepcopy(inventory)
for part in broken['served']['lessons/machine/lab.bin.gz']['parts']:
    if part['name'].startswith('linux-image-'):
        part['source'] = [s for s in part['source'] if s != linux]
cases.append(('kernel without linux', broken, release, 'does not name its source debian:linux 6.1.195-1'))
# The release: a file missing, and a file with a bad hash.
missing = {'assets': [a for a in release['assets'] if a['name'] != asset]}
cases.append(('file missing from the release', inventory, missing, 'not on the release'))
bad = copy.deepcopy(release)
for a in bad['assets']:
    if a['name'] == asset:
        a['digest'] = 'sha256:' + 'f' * 64
cases.append(('bad hash on the release', inventory, bad, 'another size or SHA-256'))
cases.append(('no release', inventory, {'missing': ['Not Found (HTTP 404)'], 'assets': []}, 'cannot be read'))
for label, inv, rel, words in cases:
    expect(label, sr.check(inv, release=rel), words)

# A new binary on the site, and a stale SOURCE.txt, in a copy of the site.
with tempfile.TemporaryDirectory() as tmp:
    site = Path(tmp) / 'site'
    shutil.copytree(ROOT / 'site', site)
    (site / 'c-tools/extra.bin').write_bytes(b'\x7fELF\x00')
    (site / 'nft-modules/SOURCE.txt').write_text('stale\n')
    errors = sr.check(inventory, site=site, release=release)
    expect('new binary', errors, 'c-tools/extra.bin: a served binary that sources.json does not list')
    expect('stale listing', errors, 'nft-modules/SOURCE.txt is not the one')

print('\n'.join(fail) or f'ok: {len(cases) + 2} ways of breaking it, each caught')
sys.exit(1 if fail else 0)
