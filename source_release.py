"""The source of every program that the site serves, and the check that it is there.

    python3 -B source_release.py check               # offline: sources.json covers every served binary (below)
    python3 -B source_release.py check --release     # and each source file is on the release, with its size and SHA-256
    python3 -B source_release.py check --release --pending-ok
                                                     # the same, but a release whose tag does not exist at all yet passes:
                                                     # a pull request's check, as the merge publishes it
    python3 -B source_release.py check --download D  # and each source file downloads without signing in, with its SHA-256
    python3 -B source_release.py fetch D KEYRING     # download and verify every source file into D, and write sources.json
    python3 -B source_release.py fetch D KEYRING --check
                                                     # the same, but compare with sources.json instead of writing it
    python3 -B source_release.py notices             # write each SOURCE.txt beside the binaries, from sources.json

Publishing is not done here. After the merge to main, the job "release" of pages.yml runs shared's reusable
workflow course-source-release.yml (platform/source-release/course.py in snowch-labs/course-and-lab-shared). It runs
`fetch D KEYRING --check`, requires every file's size and SHA-256 to be the ones in sources.json, publishes the
release with the notes of source-release-notes.md, and downloads every file without signing in. Once the release is
published and a run has downloaded every file (a commit status records it), each run only checks it again.

A binary is a served file that is not UTF-8 text, or has a suffix of a binary or an archive, or is
compiled (COMPILED); the site's files (site/) and the manual set (manuals/, as build.py serves it) are
both scanned. sources.json lists each one with its SHA-256 and its parts: a part's licence, its source
and how that source was verified. A part under a copyleft licence (COPYLEFT: the GPL family, MPL, EPL,
CDDL, EUPL and others that ask for source), or whose licence the copyright file does not name, needs
its source. The source files are
assets of one GitHub release of this repository, each pinned by size and SHA-256 in sources.json.
The check fails on:
  - a served binary that sources.json does not list, or whose SHA-256 differs;
  - a Debian package in the guest's package list or in a bundle's notice that has no part;
  - a copyleft part with no source, or a source with a file that sources.json does not pin;
  - a file that no_source_needed exempts but that is not what the exemption says: a network archive
    (TEXT_ARCHIVES) with a member that is not text, or a source file whose SHA-256 sources.json does not pin;
  - a NOTICE.txt beside the binaries without the reporting routes (REPORT);
  - with --release, a pinned file that is not on the release, or has another size or SHA-256, or a release that is
    not published (with --pending-ok, only if its tag exists: no release and no tag passes, as the merge publishes it);
  - release.repository and release.target that are not this repository and course.commit;
  - release notes (NOTES) without the reporting routes;
  - a SOURCE.txt beside the binaries that is not the one that `notices` writes.

`fetch` takes Debian's files from deb.debian.org. It checks each archive's InRelease against
Debian's keyring (KEYRING, for example /usr/share/keyrings/debian-archive-keyring.gpg of the
debian:bookworm image), the Sources index against the InRelease, and each file against the
Sources index and against its .dsc. SeaBIOS and v86 are taken with git at the pinned commits,
and the course's own build scripts with git archive at the commit that built the site.
This is engineering towards shared's licensing policy. It is not a legal opinion."""
from pathlib import Path
import fnmatch
import hashlib
import json
import lzma
import os
import re
import subprocess
import sys
import urllib.request

ROOT = Path(__file__).resolve().parent
SITE = ROOT / 'site'
MANUALS = ROOT / 'manuals'
INVENTORY = ROOT / 'sources.json'
NOTES = ROOT / 'source-release-notes.md'
REPO = 'snowch-labs/network-lab'
GUEST = ROOT / 'spike/v86/guest/packages.txt'
# The bundles whose notice lists the Debian packages they were taken from.
BUNDLE_NOTICES = {'c-tools/c-tools.tar.gz': 'c-tools/NOTICE.txt', 'bpf-tools/bpf-tools.tar.gz': 'bpf-tools/NOTICE.txt',
                  'nft-modules/nft-modules.tar.gz': 'nft-modules/NOTICE.txt'}
BINARY_SUFFIXES = ('.gz', '.xz', '.bz2', '.zst', '.tar', '.zip', '.bin', '.img', '.wasm', '.o', '.ko', '.so', '.a')
COMPILED = ('lessons/machine/libv86.js',)
# Licences that ask for the source of the binaries they cover: the GPL family, and the file-based ones
# (MPL, EPL and its predecessor CPL, CDDL, EUPL, OSL). A licence that offers one of them as a choice counts too,
# which errs on the side of shipping source. Matched in SPDX ids, DEP-5 short names and plain names.
COPYLEFT = re.compile(r'\b(A|L)?GPL|\bGNU\b|\bMPL\b|Mozilla|\bEPL\b|Eclipse|\bCPL\b|\bCDDL\b|\bEUPL\b|\bOSL\b', re.I)
# The networks' archives are exempt only while every member is a text file (no compiled program in them).
TEXT_ARCHIVES = ('networks/*.tar.gz',)
# How to report a missing source or a licence problem: written into each SOURCE.txt and the release notes,
# and each NOTICE.txt beside a served binary must have it too (the bundles' build scripts write it).
REPORT = '''To report a missing source or a licence problem:
  - Report a concern or missing source, in private, by the route that shared's licence policy gives:
    https://github.com/snowch-labs/course-and-lab-shared/blob/main/docs/licence-compliance-and-remediation.md
  - or, also in private, with GitHub's form "Report a vulnerability" on this repository's Security tab. Only
    you and the course's maintainers can read the report, and it needs a GitHub account:
    https://github.com/snowch-labs/network-lab/security/advisories/new
  - for a problem that is not sensitive, such as a broken link, open an issue (issues are public):
    https://github.com/snowch-labs/network-lab/issues/new
'''
NOTICE = 'NOTICE.txt'
# A copyright file that is not machine-readable: its part needs its source, as a copyleft one does.
UNREAD = 'not machine-readable: see the copyright file'
LISTING = 'SOURCE.txt'
DEBIAN = 'https://deb.debian.org'
SUITES = (('debian', 'bookworm'), ('debian', 'bookworm-updates'), ('debian-security', 'bookworm-security'))


# Packages of the guest's list that the course builds itself from Debian's source (build-min.sh). The list names
# Debian's own build of that source, but the part is the source version that the course built.
BUILT_HERE = {'keepalived'}


def built_here(package, source_version):
    return f'{package} {source_version}, built by the course'


def fail_list():
    errors = []
    return errors, errors.append


def sha256(path):
    with open(path, 'rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def served_files(site=SITE, manuals=MANUALS):
    """{name on the site: file} of every file the site serves: site/, and the manual set as build.py copies it."""
    from build import MANUAL_SET
    found = {path.relative_to(site).as_posix(): path for path in sorted(site.rglob('*')) if path.is_file()}
    for part in MANUAL_SET:
        source = manuals / part
        for path in [source] if source.is_file() else sorted(p for p in source.rglob('*') if p.is_file()):
            found['manuals/' + path.relative_to(manuals).as_posix()] = path
    return found


def served_binaries(site=SITE, manuals=MANUALS):
    found = []
    for name, path in sorted(served_files(site, manuals).items()):
        binary = name.endswith(BINARY_SUFFIXES) or name in COMPILED
        if not binary:
            try:
                path.read_bytes().decode('utf-8')
            except UnicodeDecodeError:
                binary = True
        if binary:
            found.append(name)
    return found


def debian_rows(text):
    """The lines 'binary version source source-version' of a package list or a notice."""
    rows = []
    for line in text.splitlines():
        m = re.fullmatch(r' *([a-z0-9][a-z0-9+.-]*) ([0-9]\S*) ([a-z0-9][a-z0-9+.-]*) ([0-9]\S*)', line)
        if m and not line.startswith('#'):
            rows.append(m.groups())
    return rows


def copyleft(licence):
    return bool(COPYLEFT.search(licence)) or licence == UNREAD


def text_archive_problems(path):
    """The members of a .tar.gz that are not plain text files (or folders)."""
    import tarfile
    bad = []
    with tarfile.open(path, 'r:gz') as archive:
        for member in archive:
            if member.isdir():
                continue
            if not member.isfile():
                bad.append(f'{member.name} (not a file)')
                continue
            data = archive.extractfile(member).read()
            try:
                data.decode('utf-8')
            except UnicodeDecodeError:
                bad.append(member.name)
                continue
            if member.name.endswith(BINARY_SUFFIXES) or b'\0' in data:
                bad.append(member.name)
    return bad


def check(inventory, site=SITE, release=None, manuals=MANUALS, pending_ok=False, notes=None):
    errors, err = fail_list()
    assets, sources, served = inventory['assets'], inventory['sources'], inventory['served']
    others = inventory.get('no_source_needed', {})
    files = served_files(site, manuals)
    source_files = {}
    for source in sources.values():
        for file_name, digest in source.get('files', {}).items():
            source_files.setdefault(file_name, set()).add(digest)
    for name in served_binaries(site, manuals):
        globs = [g for g in others if fnmatch.fnmatchcase(name, g)]
        if name in served and globs:
            err(f'{name}: listed both in served and in no_source_needed ({globs[0]})')
        elif name not in served and not globs:
            err(f'{name}: a served binary that sources.json does not list')
        elif globs and any(fnmatch.fnmatchcase(name, g) for g in TEXT_ARCHIVES):
            for member in text_archive_problems(files[name]):
                err(f'{name}: exempt as a text-only archive, but {member} is not a text file')
        elif globs and globs[0] not in TEXT_ARCHIVES:
            # Any other exemption is a source file itself: one of a pinned source's files, byte for byte.
            if sha256(files[name]) not in source_files.get(name.rsplit('/', 1)[-1], ()):
                err(f'{name}: exempt as a source file, but no source in sources.json pins its SHA-256')
    for glob in others:
        if glob not in TEXT_ARCHIVES and any(c in glob for c in '*?['):
            err(f'no_source_needed: {glob} is a pattern; name each source file')
    for name, entry in sorted(served.items()):
        path = files.get(name, site / name)
        if not path.is_file():
            err(f'{name}: listed in sources.json, but the site does not serve it')
            continue
        if sha256(path) != entry['sha256']:
            err(f'{name}: its SHA-256 is not the one in sources.json')
        if not entry.get('parts'):
            err(f'{name}: no parts')
        for part in entry.get('parts', []):
            label = f"{name}: {part.get('name')}"
            if not part.get('licence'):
                err(f'{label}: no licence')
            elif copyleft(part['licence']) and not part.get('source'):
                err(f'{label}: under {part["licence"]}, with no source')
            for source in part.get('source', []):
                if source not in sources:
                    err(f'{label}: its source {source} is not in sources.json')
            if part.get('source') and not part.get('verified'):
                err(f'{label}: does not say how its source was verified')
    # Every Debian package that the guest and the bundles name has its part, with its source package.
    wanted = {'lessons/machine/lab.bin.gz': debian_rows(GUEST.read_text())}
    wanted |= {binary: debian_rows((site / notice).read_text()) for binary, notice in BUNDLE_NOTICES.items()}
    for binary, rows in wanted.items():
        parts = {part['name']: part for part in served.get(binary, {}).get('parts', [])}
        for package, version, source, source_version in rows:
            part = parts.get(built_here(package, source_version) if package in BUILT_HERE else f'{package} {version}')
            if part is None:
                err(f'{binary}: {package} {version} has no part in sources.json')
            elif f'debian:{source} {source_version}' not in part.get('source', []) and not part.get('build_tool'):
                err(f'{binary}: the part {package} {version} does not name its source debian:{source} {source_version}')
    for key, source in sorted(sources.items()):
        if not source.get('assets'):
            err(f'source {key}: no files')
        for asset in source.get('assets', []):
            if asset not in assets:
                err(f'source {key}: its file {asset} is not pinned in sources.json')
    for asset, pin in sorted(assets.items()):
        if not re.fullmatch(r'[0-9a-f]{64}', pin.get('sha256', '')) or not isinstance(pin.get('size'), int):
            err(f'{asset}: needs its SHA-256 and size')
    tag = inventory['release'].get('tag')
    if inventory['release'].get('repository') != REPO or inventory['release'].get('target') != inventory['course']['commit']:
        err(f'release: its repository must be {REPO} and its target course.commit, the commit whose files it holds')
    if REPORT not in (notes if notes is not None else NOTES.read_text()):
        err(f'{NOTES.name} does not give the reporting routes (source_release.py REPORT)')
    if release is not None and release.get('missing') is not None:
        err(f"the release {tag} cannot be read: {' '.join(release['missing'])}")
    elif release is not None and release.get('state') == 'tag':
        err(f'the tag {tag} exists, but no published release has it. Find out where it came from; do not reuse it')
    elif release is not None and release.get('state') == 'absent':
        if not pending_ok:
            err(f'the release {tag} is not published, and its tag does not exist')
    elif release is not None:
        on_release = {a['name']: a for a in release.get('assets', [])}
        for asset, pin in sorted(assets.items()):
            got = on_release.get(pin.get('name', asset))
            if got is None:
                err(f'{asset}: not on the release {inventory["release"]["tag"]}')
            elif got.get('size') != pin['size'] or got.get('digest') != 'sha256:' + pin['sha256']:
                err(f'{asset}: on the release with another size or SHA-256')
    for folder, text in listings(inventory).items():
        path = site / folder / LISTING
        if not path.is_file() or path.read_text() != text:
            err(f'{folder}/{LISTING} is not the one that sources.json gives: run python3 -B source_release.py notices')
    for folder in sorted({name.rsplit('/', 1)[0] for name in served}):
        path = site / folder / NOTICE
        if not path.is_file() or REPORT not in path.read_text():
            err(f'{folder}/{NOTICE} does not give the reporting routes (source_release.py REPORT)')
    return errors


def download_url(inventory, asset):
    pin = inventory['assets'].get(asset, {})
    return f"https://github.com/{REPO}/releases/download/{inventory['release']['tag']}/{pin.get('name', asset)}"


def listings(inventory):
    """The text of SOURCE.txt in each folder that serves a binary with a source on the release."""
    folders = {}
    for name, entry in inventory['served'].items():
        keys = sorted({s for part in entry['parts'] for s in part.get('source', [])})
        if keys:
            folders.setdefault(name.rsplit('/', 1)[0], {})[name.rsplit('/', 1)[1]] = (entry, keys)
    out = {}
    for folder, files in sorted(folders.items()):
        lines = ['The source of the programs in this folder',
                 '',
                 'Written by source_release.py from sources.json in https://github.com/snowch-labs/network-lab',
                 f"Every file below is on the release {inventory['release']['tag']} of that repository:",
                 f"  https://github.com/{REPO}/releases/tag/{inventory['release']['tag']}",
                 'Each line: the file\'s SHA-256, its size in bytes and its address. sources.json says, for each part of each',
                 'binary, its licence, which source is its own and how that source was verified.']
        for binary, (entry, keys) in sorted(files.items()):
            lines += ['', f'{binary} (SHA-256 {entry["sha256"]})']
            for key in keys:
                source = inventory['sources'].get(key, {'what': 'not in sources.json', 'assets': []})
                lines += ['', f'  {key}: {source["what"]}']
                for asset in source['assets']:
                    pin = inventory['assets'].get(asset, {'sha256': 'not pinned', 'size': 0})
                    lines.append(f'    {pin["sha256"]}  {pin["size"]:>10}  {download_url(inventory, asset)}')
        lines += ['', *REPORT.splitlines(), '']
        out[folder] = '\n'.join(lines)
    return out


def release_listing(inventory, run=subprocess.run):
    """The release's files, from the paginated assets endpoint (the release's own listing may be cut short).

    {'state': 'absent'} when there is no published release and no tag of that name, {'state': 'tag'} when the tag
    exists without a published release, and {'missing': [why]} when GitHub could not be read."""
    tag = inventory['release']['tag']
    gh = lambda *a: run(['gh', 'api', *a], capture_output=True, text=True)
    result = gh(f'repos/{REPO}/releases/tags/{tag}', '--jq', '.id')
    if result.returncode and 'HTTP 404' in result.stderr:
        refs = gh(f'repos/{REPO}/git/matching-refs/tags/{tag}', '--jq', '.[].ref')
        if refs.returncode:
            return {'missing': (refs.stderr or refs.stdout).strip().splitlines()[-1:], 'assets': []}
        return {'state': 'tag' if f'refs/tags/{tag}' in refs.stdout.split() else 'absent', 'assets': []}
    if result.returncode:
        return {'missing': (result.stderr or result.stdout).strip().splitlines()[-1:], 'assets': []}
    listing = gh('--paginate', f'repos/{REPO}/releases/{result.stdout.strip()}/assets?per_page=100',
                 '--jq', '.[] | {name, size, digest}')
    if listing.returncode:
        return {'missing': (listing.stderr or listing.stdout).strip().splitlines()[-1:], 'assets': []}
    return {'state': 'published', 'assets': [json.loads(row) for row in listing.stdout.splitlines() if row.strip()]}


def download_check(inventory, folder):
    """Download every pinned file without signing in, and compare its SHA-256."""
    errors, err = fail_list()
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    for asset, pin in sorted(inventory['assets'].items()):
        target = folder / pin.get('name', asset)
        if not target.exists() or sha256(target) != pin['sha256']:
            subprocess.run(['curl', '-fsSL', '--retry', '3', '-o', str(target), download_url(inventory, asset)], check=False,
                           env={k: v for k, v in os.environ.items() if k not in ('GH_TOKEN', 'GITHUB_TOKEN')})
        if not target.exists():
            err(f'{asset}: could not be downloaded')
        elif sha256(target) != pin['sha256'] or target.stat().st_size != pin['size']:
            err(f'{asset}: downloaded with another SHA-256 or size')
    return errors


def write_notices(inventory):
    for folder, text in listings(inventory).items():
        (SITE / folder / LISTING).write_text(text)


# ---------------------------------------------------------------- fetch


def pack(files, prefix, target):
    """A tar of these files under one folder, the same bytes on every run: sorted, owner 0, time 0."""
    import tarfile
    with tarfile.open(target, 'w', format=tarfile.PAX_FORMAT) as archive:
        for path in sorted(files, key=lambda p: Path(p).name):
            info = archive.gettarinfo(str(path), f'{prefix}/{Path(path).name}')
            info.uid = info.gid = 0
            info.uname = info.gname = ''
            info.mtime = 0
            info.mode = 0o644
            with open(path, 'rb') as stream:
                archive.addfile(info, stream)


def asset_name(text):
    """A release file's name: GitHub may rename other characters, such as + and ~."""
    return re.sub(r'[^A-Za-z0-9._-]', '_', text)


def get(url, target):
    subprocess.run(['curl', '-fsSL', '--retry', '3', '-o', str(target), url], check=True)


def stanzas(path):
    text = lzma.open(path, 'rt').read() if str(path).endswith('.xz') else Path(path).read_text()
    for block in text.split('\n\n'):
        entry, key = {}, None
        for line in block.splitlines():
            if line[:1] in (' ', '\t') and key:
                entry[key] += '\n' + line.strip()
            elif ':' in line:
                key, value = line.split(':', 1)
                entry[key] = value.strip()
        if entry:
            yield entry


def signed_indexes(work, keyring):
    """Debian's InRelease of each suite, checked with gpgv, and the Sources and Packages indexes that it pins."""
    indexes = {}
    for archive, suite in SUITES:
        release = work / f'{suite}.InRelease'
        get(f'{DEBIAN}/{archive}/dists/{suite}/InRelease', release)
        result = subprocess.run(['gpgv', '--keyring', str(keyring), str(release)], capture_output=True, text=True)
        if result.returncode:
            raise SystemExit(f'{suite}: InRelease does not verify against {keyring}\n{result.stderr}')
        text = release.read_text()
        date = re.search(r'^Date: (.*)$', text, re.M)[1]
        pinned = {}
        part = text.split('\nSHA256:\n', 1)[1]
        for line in part.splitlines():
            if not line.startswith(' '):
                break
            sha, _size, name = line.split()
            pinned[name] = sha
        for name in ('main/source/Sources.xz', 'main/binary-i386/Packages.xz'):
            target = work / f"{suite}.{name.replace('/', '_')}"
            get(f'{DEBIAN}/{archive}/dists/{suite}/{name}', target)
            if sha256(target) != pinned[name]:
                raise SystemExit(f'{suite}: {name} is not the one that InRelease pins')
        signer = re.findall(r'Good signature from "([^"]+)"', result.stderr)
        indexes[suite] = {'archive': archive, 'date': date, 'signers': signer,
                          'sources': work / f'{suite}.main_source_Sources.xz',
                          'packages': work / f'{suite}.main_binary-i386_Packages.xz'}
    return indexes


def copyright_licences(text):
    """The licences that a copyright file names (DEP-5 'License:' lines), or UNREAD."""
    names = sorted({line.split(':', 1)[1].strip() for line in text.splitlines() if re.match(r'License:\s*\S', line)})
    return ' AND '.join(f'({n})' if ' ' in n else n for n in names) if names else UNREAD


def copyright_sections(path):
    """Each '=== package ... ===' section of a LICENCES file, by package."""
    sections, name = {}, None
    for line in Path(path).read_text().splitlines():
        m = re.match(r'^==================== (?:The text of .*|([a-z0-9][a-z0-9+.-]*)\b.*) ====================$', line)
        if m:
            name = m[1]
            if name:
                sections[name] = []
            continue
        if name:
            sections[name].append(line)
    return {k: '\n'.join(v) for k, v in sections.items()}


def without_dates(value):
    """The inventory with the dates of Debian's indexes left out: those change with each index, the files do not."""
    if isinstance(value, dict):
        return {k: without_dates(v) for k, v in value.items() if k != 'date'}
    if isinstance(value, list):
        return [without_dates(v) for v in value]
    if isinstance(value, str):
        return re.sub(r'whose InRelease of [^;]*? UTC is signed', 'whose InRelease of (date) is signed', value)
    return value


def compare(fetched, committed):
    """Errors where the fetched inventory differs from sources.json beyond the dates of Debian's indexes.

    The release, every file and every source must be the same. A served binary's part may differ only in how it was
    verified: a package that today's Packages index has dropped says so. That is printed, not an error."""
    errors, err = fail_list()
    old, new = without_dates(committed), without_dates(fetched)
    for section in sorted(set(old) | set(new)):
        if section == 'served':
            continue
        if section == 'assets':
            for name in sorted(set(old.get('assets', {})) | set(new.get('assets', {}))):
                a, b = old.get('assets', {}).get(name), new.get('assets', {}).get(name)
                if a != b:
                    err(f'{name}: fetched as {b and {k: b[k] for k in ("size", "sha256")}}, '
                        f'sources.json has {a and {k: a[k] for k in ("size", "sha256")}}'
                        + ('' if not a or not b or (a['size'], a['sha256']) != (b['size'], b['sha256'])
                           else ' (the same bytes; its "from" or "verified" differs)'))
        elif old.get(section) != new.get(section):
            keys = old.get(section, {}), new.get(section, {})
            changed = sorted(k for k in set(keys[0]) | set(keys[1]) if keys[0].get(k) != keys[1].get(k)) \
                if all(isinstance(x, dict) for x in keys) else ['(whole)']
            err(f'{section}: fetched differently from sources.json: {", ".join(changed[:10])}')
    if old.get('served') != new.get('served'):
        print('Note: the parts of served binaries differ beyond the dates (for example a package that today\'s '
              'Packages index no longer has). The source files are what counts here; sources.json is unchanged.')
    return errors


def fetch(out, keyring, check_only=False):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    work = out.parent / (out.name + '.index')
    work.mkdir(exist_ok=True)
    indexes = signed_indexes(work, Path(keyring))
    binaries, debsrc = {}, {}
    for suite, index in indexes.items():
        for entry in stanzas(index['packages']):
            binaries.setdefault((entry['Package'], entry['Version']), entry)
        for entry in stanzas(index['sources']):
            debsrc.setdefault((entry['Package'], entry['Version']), (suite, entry))
    plan = json.loads(INVENTORY.read_text()) if INVENTORY.exists() else {}
    inventory = {'schema': 1, 'release': plan.get('release', {}), 'assets': {}, 'sources': {}, 'served': {},
                 'no_source_needed': plan.get('no_source_needed', {}), 'course': plan.get('course', {})}
    assets, sources = inventory['assets'], inventory['sources']

    def pin_file(path, origin, verified, name=None):
        name = name or path.name
        entry = {'sha256': sha256(path), 'size': path.stat().st_size, 'from': origin, 'verified': verified}
        if name in assets and assets[name]['sha256'] != entry['sha256']:
            raise SystemExit(f'{name}: two files of one name')
        assets[name] = entry
        return name

    def debian_source(package, version):
        key = f'debian:{package} {version}'
        if key in sources:
            return key
        if (package, version) not in debsrc:
            raise SystemExit(f'{package} {version}: not in the Sources of {", ".join(indexes)} today. Debian has '
                             'dropped it from the archive that sources.json took it from (a newer security or point '
                             'release replaced it), so it cannot be fetched and checked as pinned. Nothing is published. '
                             'Pin the version that Debian has now, and rebuild what uses it, in a new pull request with '
                             'a new release tag; or take the pinned files from snapshot.debian.org by hand and check '
                             'them against the .dsc and the SHA-256 in sources.json.')
        suite, entry = debsrc[(package, version)]
        index = indexes[suite]
        files = {}
        for line in entry['Checksums-Sha256'].splitlines():
            if line.strip():
                sha, size, name = line.split()
                files[name] = (sha, int(size))
        names = []
        for name, (sha, size) in sorted(files.items()):
            target = out / name
            if not target.exists() or sha256(target) != sha:
                get(f"{DEBIAN}/{index['archive']}/{entry['Directory']}/{name}", target)
            if sha256(target) != sha or target.stat().st_size != size:
                raise SystemExit(f'{name}: not the file that the Sources index pins')
            names.append(name)
        dsc = next(n for n in names if n.endswith('.dsc'))
        listed = {}
        for row in stanzas(out / dsc):
            for line in row.get('Checksums-Sha256', '').splitlines():
                if line.strip():
                    sha, _size, name = line.split()
                    listed[name] = sha
        if listed != {n: sha256(out / n) for n in names if n != dsc}:
            raise SystemExit(f'{dsc}: its checksums do not match its files')
        how = (f"Sources of Debian {suite} ({index['archive']}), whose InRelease of {index['date']} is signed by "
               f"{'; '.join(index['signers'])}; each file's SHA-256 matches the Sources index and the .dsc")
        folder = asset_name(f'{package}_{version}')
        tar = out / f'debian-source_{folder}.tar'
        pack([out / n for n in names], folder, tar)
        pin_file(tar, f"{DEBIAN}/{index['archive']}/{entry['Directory']}/: " + ', '.join(names), how)
        sources[key] = {'what': f"Debian's source package {package} {version}, unchanged: its files in the folder {folder}/ of the tar",
                        'assets': [tar.name], 'verified': how,
                        'files': {n: sha256(out / n) for n in names}}
        return key

    def part(package, version, source, source_version, licences, extra=()):
        entry = binaries.get((package, version))
        keys = [debian_source(source, source_version)]
        built = []
        if entry and entry.get('Built-Using'):
            for item in entry['Built-Using'].split(','):
                m = re.match(r'\s*(\S+) \(= (\S+)\)', item)
                keys.append(debian_source(m[1], m[2]))
                built.append(f'{m[1]} {m[2]}')
        keys += [debian_source(*x) for x in extra]
        how = 'the binary package and its version are in Debian\'s signed Packages index' if entry else \
            'not in the Packages index of today: version from the build\'s own list'
        record = {'name': f'{package} {version}', 'licence': licences, 'source': list(dict.fromkeys(keys)), 'verified': how}
        if built:
            record['built_using'] = built
        return record

    guest_licences = copyright_sections(SITE / 'lessons/machine/LICENCES-guest.txt')
    # Debian's copyright file belongs to the source package, so a bundle's package whose LICENCES.txt has no section
    # of its own takes the section of another binary of the same source, from any LICENCES file the site serves.
    rows = debian_rows(GUEST.read_text())
    texts = [(guest_licences, rows)]
    for binary, notice in BUNDLE_NOTICES.items():
        texts.append((copyright_sections(SITE / binary.rsplit('/', 1)[0] / 'LICENCES.txt'), debian_rows((SITE / notice).read_text())))
    by_source = {}
    for sections, listed in texts:
        for package, _version, source, _source_version in listed:
            if package in sections:
                by_source.setdefault(source, sections[package])
    course = plan['course']
    parts = []
    for package, version, source, source_version in debian_rows(GUEST.read_text()):
        if package in BUILT_HERE:
            parts.append({'name': built_here(package, source_version), 'licence': copyright_licences(guest_licences[package]),
                          'source': [debian_source(source, source_version), 'network-lab build scripts'],
                          'verified': f"built by spike/v86/guest/build-min.sh from Debian's source {source} {source_version}, the .dsc "
                                      "whose SHA-256 the script pins, with the options in packages.txt; packages.txt names Debian's own "
                                      f"build of that source, {version}, which the course does not ship"})
            continue
        extra = [('linux-signed-i386', '6.1.195+1')] if package.startswith('linux-image-') else ()
        parts.append(part(package, version, source, source_version, copyright_licences(guest_licences[package]), extra))
    parts.append({'name': 'SeaBIOS and its VGA BIOS, as the saved state holds them in the machine\'s memory', 'licence': 'LGPL-3.0-only',
                  'source': ['seabios rel-1.16.2'], 'verified': 'the saved state was made with seabios.bin and vgabios.bin of this folder (spike/v86/bench/coursesnap.mjs)'})
    parts.append({'name': 'the guest\'s own files (init, settings)', 'licence': 'MIT',
                  'source': ['network-lab build scripts'], 'verified': 'the course\'s own files at the commit that built the site'})
    inventory['served']['lessons/machine/lab.bin.gz'] = {'parts': parts}
    for binary, notice in BUNDLE_NOTICES.items():
        sections = copyright_sections(SITE / binary.rsplit('/', 1)[0] / 'LICENCES.txt')
        parts = []
        for package, version, source, source_version in debian_rows((SITE / notice).read_text()):
            if package.startswith('clang-'):
                parts.append({'name': f'{package} {version}', 'licence': 'Apache-2.0 WITH LLVM-exception',
                              'build_tool': True, 'note': 'the compiler of the BPF programs; no file of it is in the bundle, '
                              'and its licence does not ask for its source, so the release does not have it',
                              'source': [], 'verified': 'build-bpf-tools.sh: clang only compiles srv/*.c'})
                continue
            licence = copyright_licences(sections[package] if package in sections else by_source.get(source, ''))
            extra = [('linux-signed-i386', '6.1.195+1')] if package.startswith('linux-image-') else ()
            parts.append(part(package, version, source, source_version, licence, extra))
        if binary.startswith('bpf-tools/'):
            parts.append({'name': 'the BPF programs in srv/', 'licence': 'MIT OR GPL-2.0', 'source': ['network-lab build scripts'],
                          'verified': 'tests/site_test.py: each object and its source match spike/v86/guest/bpf/programs.sha256'})
        inventory['served'][binary] = {'parts': parts}
    for key, spec in course['sources'].items():
        names = []
        for item in spec.get('files', []):
            path = out / item['name']
            subprocess.run(['bash', '-c', item['make'], 'make', str(path)], check=True, cwd=ROOT)
            names.append(pin_file(path, item['make'], spec['verified']))
        if 'pack' in spec:
            path = out / spec['pack']['name']
            pack([ROOT / f for f in spec['pack']['files']], spec['pack']['folder'], path)
            names.append(pin_file(path, 'source_release.py pack: ' + ', '.join(spec['pack']['files']), spec['verified']))
        sources[key] = {'what': spec['what'], 'assets': names, 'verified': spec['verified']}
        if 'pack' in spec:
            sources[key]['files'] = {Path(f).name: sha256(ROOT / f) for f in spec['pack']['files']}
    for name, entry in course['served'].items():
        inventory['served'][name] = json.loads(json.dumps(entry))
    for name, entry in inventory['served'].items():
        entry['sha256'] = sha256(SITE / name)
        inventory['served'][name] = {'sha256': entry.pop('sha256'), **entry}
    inventory['indexes'] = {suite: {'archive': i['archive'], 'date': i['date'], 'signed_by': i['signers']} for suite, i in indexes.items()}
    if check_only:
        errors = compare(inventory, plan)
        print('\n'.join(errors) or f'ok: the fetched files and sources are those of sources.json '
              f'({len(assets)} files, {sum(a["size"] for a in assets.values())} bytes); only the index dates may differ')
        return 1 if errors else 0
    INVENTORY.write_text(json.dumps(inventory, indent=1, ensure_ascii=False) + '\n')
    print(f"{len(assets)} files, {sum(a['size'] for a in assets.values())} bytes, {len(sources)} sources, {len(inventory['served'])} binaries")


def main(argv):
    if argv[:1] == ['fetch'] and len(argv) in (3, 4) and argv[3:] in ([], ['--check']):
        return fetch(argv[1], argv[2], check_only='--check' in argv)
    inventory = json.loads(INVENTORY.read_text())
    if argv == ['notices']:
        return write_notices(inventory)
    if argv[:1] == ['check']:
        release = release_listing(inventory) if '--release' in argv else None
        pending_ok = '--pending-ok' in argv
        errors = check(inventory, release=release, pending_ok=pending_ok)
        if release is not None and release.get('state') == 'absent' and pending_ok and not errors:
            print(f"::notice::The release {inventory['release']['tag']} has no release and no tag yet. It will be "
                  f"published when this merges (pages.yml, job release). Every other check ran.")
        if '--download' in argv:
            errors += download_check(inventory, argv[argv.index('--download') + 1])
        print('\n'.join(errors) or f"ok: {len(inventory['served'])} binaries, {len(inventory['assets'])} source files"
              f"{' on the release' if release is not None and release.get('state') == 'published' else ''}")
        return 1 if errors else 0
    raise SystemExit(__doc__)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
