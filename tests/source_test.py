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
# A part under a file-based copyleft licence (MPL, EPL, CDDL) with no source.
for licence in ('MPL-2.0', 'EPL-2.0', 'CDDL-1.0', 'Mozilla Public License 2.0'):
    broken = copy.deepcopy(inventory)
    broken['served']['ws-tools/ws-tools.tar.gz']['parts'].append({'name': 'a library', 'licence': licence, 'source': [], 'verified': 'test'})
    cases.append((f'{licence} part without source', broken, release, f'under {licence}, with no source'))
# A pattern that would exempt any file at a path.
broken = copy.deepcopy(inventory); broken['no_source_needed']['bird-evpn/source/*'] = 'any file'
cases.append(('pattern exemption', broken, release, 'is a pattern'))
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

# A release that does not exist yet. On a pull request (--pending-ok) it passes only when neither the release nor
# its tag exists, and every other check still runs; on main it fails.
absent, tag_only = {'state': 'absent', 'assets': []}, {'state': 'tag', 'assets': []}
pending = [('no release on main', sr.check(inventory, release=absent), 'is not published, and its tag does not exist'),
           ('a tag without a release', sr.check(inventory, release=tag_only, pending_ok=True), 'exists, but no published release'),
           ('offline check while pending', sr.check(cases[0][1], release=absent, pending_ok=True),
            'a served binary that sources.json does not list')]
for label, errors, words in pending:
    expect(label, errors, words)
if sr.check(inventory, release=absent, pending_ok=True):
    fail.append(f'no release and no tag, on a pull request: {sr.check(inventory, release=absent, pending_ok=True)[:3]}')
broken = copy.deepcopy(inventory); broken['release']['target'] = '0' * 40
pending.append(('release target', sr.check(broken), 'its target course.commit'))
expect(*pending[-1])
pending.append(('notes without the routes', sr.check(inventory, notes='The source.\n'), 'does not give the reporting routes'))
expect(*pending[-1])


# release_listing reads GitHub with gh: a missing release with and without its tag, and a release's paged listing.
class Done:
    def __init__(self, code, out='', err=''):
        self.returncode, self.stdout, self.stderr = code, out, err


def fake(answers):
    def run(argv, **_):
        for key, answer in answers.items():
            if key in ' '.join(argv):
                return answer
        raise AssertionError(argv)
    return run


tag = inventory['release']['tag']
missing = Done(1, err='gh: Not Found (HTTP 404)')
listing_cases = [
    ('no release, no tag', {'releases/tags/': missing, 'matching-refs': Done(0, '')}, {'state': 'absent', 'assets': []}),
    ('a tag, no release', {'releases/tags/': missing, 'matching-refs': Done(0, f'refs/tags/{tag}\n')}, {'state': 'tag', 'assets': []}),
    ('a longer tag only', {'releases/tags/': missing, 'matching-refs': Done(0, f'refs/tags/{tag}-2\n')}, {'state': 'absent', 'assets': []}),
    ('published', {'releases/tags/': Done(0, '7\n'), '--paginate repos/snowch-labs/network-lab/releases/7/assets?per_page=100':
                   Done(0, '{"name": "a", "size": 1, "digest": "sha256:00"}\n')},
     {'state': 'published', 'assets': [{'name': 'a', 'size': 1, 'digest': 'sha256:00'}]}),
    ('cannot read', {'releases/tags/': Done(1, err='gh: Server Error (HTTP 502)')}, {'missing': ['gh: Server Error (HTTP 502)'], 'assets': []}),
]
for label, answers, want in listing_cases:
    got = sr.release_listing(inventory, run=fake(answers))
    if got != want:
        fail.append(f'release_listing, {label}: {got}')

# fetch --check: only the dates of Debian's indexes may differ.
later_day = json.loads(json.dumps(inventory).replace('Wed, 30 Dec 2026 11:14:01 UTC', 'Thu, 31 Dec 2026 09:00:00 UTC'))
if later_day == inventory or sr.compare(later_day, inventory):
    fail.append(f'fetch --check: a later index date is refused, or did not change: {sr.compare(later_day, inventory)[:3]}')
changed = copy.deepcopy(inventory); changed['assets'][asset]['sha256'] = '1' * 64
expect('fetch --check, another file', sr.compare(changed, inventory), f'{asset}: fetched as')
changed = copy.deepcopy(inventory); changed['sources'][linux]['files'] = {}
expect('fetch --check, another source', sr.compare(changed, inventory), 'sources: fetched differently')
changed = copy.deepcopy(inventory); changed['served']['lessons/machine/lab.bin.gz']['parts'][0]['verified'] = 'dropped today'
if sr.compare(changed, inventory):
    fail.append('fetch --check: a part verified differently today is refused')

# In a copy of the site and the manual set: a new binary, a stale SOURCE.txt, a notice without the reporting
# routes, a program in a network's archive, a new file beside the bird source, and a binary in the manuals.
import io
import tarfile
with tempfile.TemporaryDirectory() as tmp:
    site, manuals = Path(tmp) / 'site', Path(tmp) / 'manuals'
    shutil.copytree(ROOT / 'site', site)
    shutil.copytree(ROOT / 'manuals', manuals)
    (site / 'c-tools/extra.bin').write_bytes(b'\x7fELF\x00')
    (site / 'nft-modules/SOURCE.txt').write_text('stale\n')
    notice = site / 'bpf-cc/NOTICE.txt'
    notice.write_text(notice.read_text().replace('Report a vulnerability', 'Report it'))
    with tarfile.open(site / 'networks/first-ping.tar.gz', 'w:gz') as archive:
        data = b'\x7fELF\x01\x01\x01\x00' + bytes(range(256))
        info = tarfile.TarInfo('first-ping/assets/server/usr/bin/tool')
        info.size = len(data)
        archive.addfile(info, io.BytesIO(data))
    (site / 'bird-evpn/source/extra.orig.tar.xz').write_bytes(b'\xfd7zXZ\x00')
    (manuals / 'pages/extra.gz').write_bytes(b'\x1f\x8b\x08\x00')
    errors = sr.check(inventory, site=site, release=release, manuals=manuals)
    later = [('new binary', 'c-tools/extra.bin: a served binary that sources.json does not list'),
             ('stale listing', 'nft-modules/SOURCE.txt is not the one'),
             ('notice without the reporting routes', 'bpf-cc/NOTICE.txt does not give the reporting routes'),
             ('program in a network', 'networks/first-ping.tar.gz: exempt as a text-only archive, but first-ping/assets/server/usr/bin/tool'),
             ('new file beside the bird source', 'bird-evpn/source/extra.orig.tar.xz: a served binary that sources.json does not list'),
             ('binary in the manuals', 'manuals/pages/extra.gz: a served binary that sources.json does not list')]
    for label, words in later:
        expect(label, errors, words)
    # A changed file under an exact source-file exemption.
    (site / 'bird-evpn/source/extra.orig.tar.xz').unlink()
    (site / 'bird-evpn/source/bird2_2.20.1.orig.tar.xz').write_bytes(b'\xfd7zXZ\x00changed')
    errors = sr.check(inventory, site=site, release=release, manuals=manuals)
    expect('changed bird source file', errors, 'bird-evpn/source/bird2_2.20.1.orig.tar.xz: exempt as a source file, but no source')
    later.append(('changed bird source file', ''))

# served-files.json, which shared's licence check reads (LC-27), gives each binary of sources.json the same
# SHA-256, and each part the same name, licence and sources (as release:NAME), so that the two never disagree.
served = json.loads((ROOT / 'served-files.json').read_text())['files']
for key, entry in inventory['served'].items():
    listed = served.get(key, {})
    if listed.get('sha256') != entry['sha256']:
        fail.append(f'served-files.json: {key} has not the SHA-256 of sources.json')
    want = [(p['name'], p['licence'], ['release:' + s for s in p.get('source', [])]) for p in entry['parts']]
    got = [(p.get('name'), p.get('licence'), [s for s in p.get('source', []) if s.startswith('release:')])
           for p in listed.get('parts', [])]
    if got != want:
        fail.append(f'served-files.json: the parts of {key} are not those of sources.json')

print('\n'.join(fail) or f'ok: {len(cases) + len(later) + len(pending)} ways of breaking it, each caught; '
      f'{len(listing_cases)} release listings and 4 fetch comparisons as expected')
sys.exit(1 if fail else 0)
