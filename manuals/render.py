#!/usr/bin/env python3
"""Render the manual set. Runs inside the build container (stage.sh), after the pinned packages
are downloaded and unpacked into out/work. Writes out/pages, out/licences, out/source,
out/index.json, out/search.json, out/NOTICE.md and out/LICENCES.md.

Nothing in a page's text is changed: mandoc (manual pages) and docutils (the kernel's .rst)
convert it to HTML, then this script adds ids, links between pages in the set, and the licence
notice. Every step is deterministic, so a rebuild from the same packages.lock gives the same bytes.
"""
import collections
import gzip
import hashlib
import html
import json
import os
import re
import shutil
import subprocess
import sys

M = os.environ.get("MANUALS", "/m")
O = os.path.join(M, "out")
W = os.path.join(O, "work")
CFG = json.load(open(os.path.join(M, "pages.json")))
DATE = CFG["converted_on"]
SOURCES = "https://sources.debian.org/src"


def die(msg):
    print("render.py: " + msg, file=sys.stderr)
    sys.exit(1)


def sha256(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


def read_lock():
    lock = {}
    for line in open(os.path.join(M, "packages.lock")):
        if line.startswith("#") or not line.strip():
            continue
        kind, pkg, ver, sha = line.split()
        lock[(kind, pkg)] = (ver, sha)
    return lock


LOCK = read_lock()


def noepoch(v):
    return re.sub(r"^\d+:", "", v)


def src_ver(src):
    return LOCK[("src", src)][0]


def src_dir(src):
    return os.path.join(W, "src", src)


def deb_file(binary):
    d = os.path.join(W, "deb")
    for f in sorted(os.listdir(d)):
        if f.startswith(binary + "_") and f.endswith(".deb"):
            return os.path.join(d, f)
    die("no .deb for " + binary)


# ---------------------------------------------------------------- debian/copyright (DEP-5)

def dep5_stanzas(text):
    out = []
    for para in re.split(r"\n\s*\n", text):
        fields, key = {}, None
        for line in para.splitlines():
            m = re.match(r"^([A-Za-z-]+):\s?(.*)$", line)
            if m and not line.startswith((" ", "\t")):
                key = m.group(1)
                fields[key] = m.group(2)
            elif key:
                fields[key] += "\n" + line
        if "Files" in fields:
            out.append(fields)
    return out


def dep5_stanza(src, files_value):
    text = open(os.path.join(src_dir(src), "debian", "copyright"), encoding="utf-8").read()
    if not text.startswith("Format:"):
        return None
    for st in dep5_stanzas(text):
        if " ".join(st["Files"].split()) == files_value:
            return st
    die(f"{src}: no 'Files: {files_value}' stanza in debian/copyright")


def dep5_for_path(src, path):
    """The DEP-5 stanza that applies to a path: the last matching Files pattern wins."""
    text = open(os.path.join(src_dir(src), "debian", "copyright"), encoding="utf-8").read()
    if not text.startswith("Format:"):
        return None
    hit = None
    for st in dep5_stanzas(text):
        for pat in st["Files"].split():
            rx = "^" + re.escape(pat).replace(r"\*", ".*").replace(r"\?", ".") + "$"
            if re.match(rx, path):
                hit = st
    return hit


# ---------------------------------------------------------------- roff handling

FONT = {"B": "B", "I": "I", "R": "R"}


def font_macro_inline(macro, args):
    """.B/.I/.BI/.BR/... as inline font escapes: same text, same fonts."""
    words = re.findall(r'"[^"]*"|(?:\\.|[^\s\\])+', args)  # roff arguments: "\ " does not split
    words = [w[1:-1] if w.startswith('"') and w.endswith('"') else w for w in words]
    if macro in ("B", "I"):
        return "\\f" + macro + " ".join(words) + "\\fR"
    fonts = [macro[0], macro[1]]
    return "".join("\\f" + fonts[i % 2] + w for i, w in enumerate(words)) + "\\fR"


def preprocess_tables(roff):
    """mandoc does not run macro lines inside tbl tables: it prints their text in a row of its
    own, without the font. Rewrite font-macro lines there as the equivalent inline font escapes,
    so the text stays in its cell with its font. Returns the roff and the list of changes for
    the modification notice."""
    out, changes, in_tbl = [], [], False
    for n, line in enumerate(roff.split("\n"), 1):
        if line.startswith(".TS"):
            in_tbl = True
        elif line.startswith(".TE"):
            in_tbl = False
        elif in_tbl:
            m = re.match(r"^\.(B|I|BI|IB|BR|RB|IR|RI)(?:\s+(.*))?$", line)
            if m and m.group(2):
                out.append(font_macro_inline(m.group(1), m.group(2)))
                changes.append(f"line {n}: the .{m.group(1)} macro inside a table was written as inline font escapes, so its text stays in its table cell")
                continue
        out.append(line)
    return "\n".join(out), changes


def leading_comments(roff):
    lines, rows = [], roff.split("\n")
    # unbound(8) has its title line first, and its copyright comments right below.
    if rows[0].startswith(".TH "):
        rows = rows[1:]
    for line in rows:
        if re.match(r"^[.']\\\"", line) or line.strip() in (".", ""):
            lines.append(line)
        else:
            break
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines)


def mandoc(roff):
    r = subprocess.run(["mandoc", "-T", "html", "-O", "fragment"], input=roff.encode(),
                       capture_output=True, check=True)
    lint = subprocess.run(["mandoc", "-T", "lint", "-W", "unsupp"], input=roff.encode(),
                          capture_output=True)
    msgs = [re.sub(r"^mandoc: <stdin>:", "line ", l) for l in (lint.stdout + lint.stderr).decode().splitlines() if "UNSUPP" in l]
    return r.stdout.decode(), msgs


def summarise_unsupp(msgs):
    """Group mandoc's UNSUPP notes: 'line 260:4: UNSUPP: ignoring macro in table: sp' x N."""
    groups = {}
    for m in msgs:
        mm = re.match(r"^line (\d+):\d+: UNSUPP: (.*)$", m)
        if not mm:
            groups.setdefault(m, []).append(None)
            continue
        groups.setdefault(mm.group(2), []).append(int(mm.group(1)))
    out = []
    for what, lines in sorted(groups.items()):
        lines = [l for l in lines if l is not None]
        where = ""
        if lines:
            where = f" at line {lines[0]}" if len(lines) == 1 else f" {len(lines)} times, lines {min(lines)} to {max(lines)}"
        why = ""
        if re.search(r"ignoring macro in table: (sp|br)$", what):
            why = " (vertical space or a line break inside a table cell; no text)"
        out.append(f"mandoc: {what}{where}{why}")
    return out


# ---------------------------------------------------------------- HTML post-processing

def text_of(fragment):
    t = re.sub(r"<[^>]+>", "", fragment)
    t = html.unescape(t).replace("\u00a0", " ")
    return re.sub(r"\s+", " ", t).strip()


def slug(text):
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "section"


def option_token(text):
    """'-c count' -> 'c'; '--interface=X' -> 'interface'; 'via [ FAMILY ] ADDRESS' -> 'via';
    'ip_forward - BOOLEAN' -> 'ip_forward'; 'neigh/default/gc_thresh1' -> 'neigh.default.gc_thresh1'
    (the sysctl name's dotted form). Case is kept: ping's -i and -I differ."""
    first = re.split(r"[\s,=\[{(|]", text.strip(), maxsplit=1)[0]
    tok = re.sub(r"[^A-Za-z0-9_.:+-]", "", first.lstrip("-").replace("/", "."))
    tok = tok.strip(".:")
    return tok


class Anchors:
    def __init__(self):
        self.used, self.list = set(), []

    def add(self, base, label, kind, context):
        aid = base
        if aid in self.used and context:
            aid = f"{context}-{base}"
        n = 2
        root = aid
        while aid in self.used:
            aid = f"{root}-{n}"
            n += 1
        self.used.add(aid)
        self.list.append({"id": aid, "label": label if len(label) <= 80 else label[:79] + "…", "kind": kind})
        return aid


def add_ids(frag, strip_all=True):
    """Give every heading and every option/term an id. Removes the converter's own ids first,
    so the ids depend only on this function."""
    frag = re.sub(r'<a class="permalink" href="#[^"]*">(.*?)</a>', r"\1", frag, flags=re.S)
    strip = r"[a-z][a-z0-9]*" if strip_all else r"section|h[1-6]|dt"
    frag = re.sub(r'(<(?:' + strip + r')\b[^>]*?) id="[^"]*"', r"\1", frag)
    A = Anchors()
    A.used.update(re.findall(r'\sid="([^"]+)"', frag))  # ids the converter keeps (footnotes)
    current = [None]
    pat = re.compile(
        r'(?P<h><(?P<ht>h[1-6])(?P<ha>[^>]*)>(?P<hc>(?:(?!</h[1-6]>).)*?)</(?P=ht)>)'
        r'|(?P<dt><dt(?P<da>[^>]*)>(?P<dc>(?:(?!</dt>).)*?)</dt>)'
        r'|(?P<p><p class="Pp">(?P<pc><b>(?:(?!</p>).)*?)</p>(?P<pn>\s*<div class="Bd-indent">))', re.S)

    def rep(m):
        if m.group("h"):
            label = text_of(m.group("hc"))
            aid = A.add(slug(label), label, "section", None)
            current[0] = aid
            return f'<{m.group("ht")}{m.group("ha")} id="{aid}">{m.group("hc")}</{m.group("ht")}>'
        if m.group("dt"):
            label = text_of(m.group("dc"))
            if not label:
                return m.group(0)
            tok = option_token(label) or slug(label)
            aid = A.add(tok, label, "term", current[0])
            return f'<dt{m.group("da")} id="{aid}">{m.group("dc")}</dt>'
        label = text_of(m.group("pc"))
        tok = option_token(label) or slug(label)
        aid = A.add(tok, label, "term", current[0])
        return f'<p class="Pp" id="{aid}">{m.group("pc")}</p>{m.group("pn")}'

    frag = pat.sub(rep, frag)
    # A link of an mdoc page to one of its own sections (.Sx) names the title: #TIME_FORMATS.
    return re.sub(r'(<a class="Sx" href="#)([^"]*)"', lambda m: m[1] + slug(m[2]) + '"', frag), A.list


def link_xrefs(frag, targets, self_id):
    """name(N) and <b>name</b>(N) become links when the page is in the set."""
    links = []

    def resolve(name, sec):
        key = f"{name}.{sec}"
        if key in targets["exact"]:
            return targets["exact"][key]
        cands = targets["name"].get(name, [])
        if len(cands) == 1:
            return cands[0]
        return None

    pat = re.compile(r'<(b|i)>([A-Za-z_][\w.+-]*)</\1>(?:\s|&#x00A0;)?\(([1-8])[a-z]*\)'
                     r'|(?<![\w/.>-])([A-Za-z_][\w.+-]*)(?:\s|&#x00A0;)?\(([1-8])[a-z]*\)')

    def rep(m):
        name, sec = (m.group(2), m.group(3)) if m.group(1) else (m.group(4), m.group(5))
        tgt = resolve(name, sec)
        if not tgt or tgt == self_id:
            return m.group(0)
        links.append(tgt)
        return f'<a class="xr" href="{tgt}.html">{m.group(0)}</a>'

    parts = re.split(r"(<a\b.*?</a>|<[^>]+>)", frag, flags=re.S)
    # Work on text between anchors only; tags are rejoined untouched.
    out, buf = [], ""
    for p in parts:
        if p.startswith("<a") and p.endswith("</a>"):
            out.append(pat.sub(rep, buf)); buf = ""; out.append(p)
        else:
            buf += p
    out.append(pat.sub(rep, buf))
    return "".join(out), sorted(set(links))


def nested_wrap(frag):
    out, depth, i = [], 0, 0
    for m in re.finditer(r"<table\b|</table>", frag):
        out.append(frag[i:m.start()])
        if m.group(0) == "<table":
            if depth == 0:
                out.append('<div class="table-wrap">')
            depth += 1
            out.append("<table")
        else:
            depth -= 1
            out.append("</table>")
            if depth == 0:
                out.append("</div>")
        i = m.end()
    out.append(frag[i:])
    return "".join(out)


# ---------------------------------------------------------------- licences

LICENCE_NAMES = {
    "GPL-2.0-only": "GNU General Public License, version 2",
    "GPL-2.0-or-later": "GNU General Public License, version 2 or any later version",
    "BSD-3-Clause": "BSD 3-Clause License",
    "BSD-3-Clause-LBNL": "Lawrence Berkeley National Labs BSD variant licence",
    "BSD-4-Clause-Shortened": "BSD 4 Clause Shortened (University of California / LBL licence)",
    "BSD-4.3TAHOE": "BSD 4.3 TAHOE License",
    "CC-BY-SA-4.0": "Creative Commons Attribution-ShareAlike 4.0 International",
    "MPL-2.0": "Mozilla Public License 2.0",
    "SSH-OpenSSH AND BSD-2-Clause": "OpenSSH licence (Tatu Ylonen's terms and the BSD 2-Clause License)",
    "curl": "curl License",
    "Apache-2.0": "Apache License 2.0",
    "BSD-2-Clause": "BSD 2-Clause License",
    "Linux-man-pages-1-para": "Linux man-pages one-paragraph licence (VERBATIM_ONE_PARA)",
}
LICENCE_FILE = {
    "GPL-2.0-only": "GPL-2.0.txt",
    "GPL-2.0-or-later": "GPL-2.0.txt",
    "BSD-3-Clause": "iputils-LICENSE.BSD3.txt",
    "BSD-3-Clause-LBNL": "iperf3-LICENSE.txt",
    "BSD-4-Clause-Shortened": None,  # per package: the page header, see licence_file()
    "BSD-4.3TAHOE": "BSD-4.3TAHOE-resolv.conf.txt",
    "CC-BY-SA-4.0": "CC-BY-SA-4.0.txt",
    "MPL-2.0": "MPL-2.0.txt",
    "Linux-man-pages-1-para": "Linux-man-pages-1-para.txt",
}


# mandoc writes the look of a few table cells as style attributes. The course's pages allow no
# style attribute (its Content-Security-Policy and its shared style check), so the same look is
# named by a class, which the reader styles. Only these are expected.
STYLE_CLASSES = (
    ('<table class="tbl" border="1" style="border-style: solid;"', '<table class="tbl tbl-box" border="1"'),
    ('<td style="vertical-align: top;"', '<td class="td-top"'),
    (' style="text-align: center;"', ' class="td-center"'),
    ('<dd style="width: auto;">', '<dd>'),   # ssh(1): the width that a <dd> has anyway
    ('<tr style="border-bottom-style: solid;">', '<tr>'),   # keepalived(8): a line under the heads of two small tables
)


def classes_for_styles(frag):
    for old, new in STYLE_CLASSES:
        frag = frag.replace(old, new)
    if " style=" in frag:
        die("an unexpected style attribute: " + frag[frag.index(" style="):][:80])
    return frag


def licence_file(page):
    # A licence text that names its own copyright holder has a file of its own: "file" in pages.json.
    if page["licence"].get("file"):
        return page["licence"]["file"]
    spdx = page["licence"]["spdx"]
    if spdx == "BSD-4-Clause-Shortened":
        return f"BSD-4-Clause-Shortened-{page['source']}.txt"
    return LICENCE_FILE[spdx]


def write_licences(pages, kernel):
    L = os.path.join(O, "licences")
    os.makedirs(os.path.join(L, "debian"), exist_ok=True)
    shutil.copy(os.path.join(W, "GPL-2"), os.path.join(L, "GPL-2.0.txt"))
    shutil.copy(os.path.join(M, "licence-texts", "CC-BY-SA-4.0.txt"), os.path.join(L, "CC-BY-SA-4.0.txt"))
    shutil.copy(os.path.join(src_dir("iputils"), "Documentation", "LICENSE.BSD3"), os.path.join(L, "iputils-LICENSE.BSD3.txt"))
    shutil.copy(os.path.join(src_dir("iperf3"), "LICENSE"), os.path.join(L, "iperf3-LICENSE.txt"))
    shutil.copy(os.path.join(src_dir("unbound"), "LICENSE"), os.path.join(L, "unbound-LICENSE.txt"))
    shutil.copy(os.path.join(src_dir("bind9"), "LICENSE"), os.path.join(L, "MPL-2.0.txt"))
    shutil.copy(os.path.join(src_dir("openssh"), "LICENCE"), os.path.join(L, "openssh-LICENCE.txt"))
    shutil.copy(os.path.join(src_dir("curl"), "COPYING"), os.path.join(L, "curl-COPYING.txt"))
    shutil.copy(os.path.join(src_dir("openssl"), "LICENSE.txt"), os.path.join(L, "openssl-LICENSE.txt"))
    shutil.copy(os.path.join(src_dir("linux"), "COPYING"), os.path.join(L, "linux-COPYING.txt"))
    shutil.copy(os.path.join(src_dir("linux"), "LICENSES", "preferred", "GPL-2.0"), os.path.join(L, "linux-LICENSES-preferred-GPL-2.0.txt"))
    # The one-paragraph man-pages licence, exactly as it stands in the pages' headers.
    texts = set()
    for p in pages:
        if p["licence"]["spdx"] == "Linux-man-pages-1-para":
            m = re.search(r"%%%LICENSE_START\(VERBATIM_ONE_PARA\)\n(.*?)\n[.']\\\" %%%LICENSE_END", p["_roff"], re.S)
            if not m:
                die(p["id"] + ": VERBATIM_ONE_PARA block not found")
            texts.add("\n".join(re.sub(r"^[.']\\\" ?", "", l) for l in m.group(1).split("\n")))
    if len(texts) != 1:
        die("the man-pages VERBATIM_ONE_PARA text differs between pages: check each one")
    open(os.path.join(L, "Linux-man-pages-1-para.txt"), "w").write(
        "Linux man-pages one-paragraph licence (SPDX: Linux-man-pages-1-para), as it stands in the\n"
        "header of each page that uses it (%%%LICENSE_START(VERBATIM_ONE_PARA)):\n\n" + texts.pop() + "\n")
    # The licences of the University of California, exactly as it stands in each page's header.
    for p in pages:
        if p["licence"]["spdx"] in ("BSD-4-Clause-Shortened", "BSD-4.3TAHOE"):
            hdr = "\n".join(re.sub(r"^[.']\\\"\s?", "", l) for l in leading_comments(p["_roff"]).split("\n"))
            open(os.path.join(L, licence_file(p)), "w").write(
                f"Licence of {p['name']}({p['section']}) from Debian package {p['binary']} {LOCK[('bin', p['binary'])][0]},\n"
                "exactly as it stands in the page's header (SPDX: " + p["licence"]["spdx"] + "):\n\n" + hdr.strip() + "\n")
    # Debian's copyright file for every package used.
    for src in sorted({p["source"] for p in pages} | {"linux"}):
        shutil.copy(os.path.join(src_dir(src), "debian", "copyright"),
                    os.path.join(L, "debian", f"{src}_{noepoch(src_ver(src))}.copyright.txt"))
    for name in ["iputils-LICENSE.BSD3.txt", "iperf3-LICENSE.txt", "unbound-LICENSE.txt", "MPL-2.0.txt", "openssh-LICENCE.txt", "CC-BY-SA-4.0.txt", "GPL-2.0.txt"]:
        if not os.path.getsize(os.path.join(L, name)):
            die("empty licence file " + name)


def check_evidence(page, roff):
    src = page["source"]
    for where, needle in page["licence"].get("evidence", []):
        if where == "page":
            hay = roff
        elif where.startswith("upstream:"):
            hay = open(os.path.join(src_dir(src), where.split(":", 1)[1]), encoding="utf-8", errors="replace").read()
        else:
            hay = open(os.path.join(src_dir(src), where), encoding="utf-8", errors="replace").read()
        if needle not in hay:
            die(f"{page['id']}: licence evidence not found: '{needle}' in {where}. Review the licence before rebuilding.")


# ---------------------------------------------------------------- notice block

def notice_block(page, header, stanza, sections, extra_changes, source_files, online_path):
    lic = page["licence"]
    spdx = lic["spdx"]
    src, ver = page["source"], src_ver(page["source"])
    bver = LOCK[("bin", page["binary"])][0]
    e = html.escape
    date = page.get("converted_on", DATE)
    parts = [f'<footer class="man-notice" id="licence-notice">', '<h2 class="notice-title">Licence and source</h2>']
    parts.append(f'<p>From the Debian 12 (bookworm) package <b>{e(page["binary"])}</b> version <b>{e(bver)}</b> '
                 f'(source package {e(src)} {e(ver)}).</p>')
    parts.append(f'<p>Licence: <a class="licence" href="../licences/{licence_file(page)}">{e(LICENCE_NAMES[spdx])}</a> '
                 f'(SPDX: <code>{e(spdx)}</code>), as stated in {e(lic["read_from"])}.'
                 + (f' Licence URL: <a href="{lic["url"]}">{lic["url"]}</a>.' if lic.get("url") else "")
                 + "</p>")
    if spdx == "CC-BY-SA-4.0":
        parts.append("<p>This HTML version is an adaptation of the original page and is licensed under the same "
                     "licence, CC BY-SA 4.0. The original's authors and copyright are in its AUTHORS and COPYRIGHT "
                     "sections above.</p>")
    for f in [x for x in lic.get("extra_files", []) if x != licence_file(page)]:
        parts.append(f'<p>See also: <a class="licence" href="../licences/{f}">{e(f)}</a>.</p>')
    if header:
        parts.append("<p>The page's original header, reproduced verbatim:</p>")
        parts.append(f'<pre class="notice-header">{e(header)}</pre>')
    if sections:
        links = ", ".join(f'<a href="#{a}">{e(t)}</a>' for a, t in sections)
        parts.append(f"<p>Authors and copyright as stated in the page: {links}.</p>")
    if stanza:
        parts.append(f'<p>Copyright, from Debian\'s copyright file for this package (<a href="../licences/debian/'
                     f'{src}_{noepoch(ver)}.copyright.txt">debian/copyright</a>, "Files: {e(" ".join(stanza["Files"].split()))}"):</p>')
        parts.append(f'<pre class="notice-copyright">{e(stanza.get("Copyright", "").strip())}</pre>')
    links = []
    for kind, rel, path in source_files:
        links.append(f'<a class="source" href="../source/{rel}">{e(path)}</a> ({kind})')
    parts.append("<p>Source of this page, unmodified: " + "; ".join(links) + ". "
                 f'Online: <a href="{SOURCES}/{src}/{noepoch(ver)}/{online_path}/">sources.debian.org/src/{e(src)}/{e(noepoch(ver))}/{e(online_path)}</a>.</p>')
    mod = f"Converted from the original manual page to HTML on {date}: anchors and links added; text unchanged."
    if page.get("_kernel"):
        mod = f"Converted from the original reStructuredText document to HTML on {DATE}: anchors and links added; text unchanged."
    parts.append(f'<p class="notice-modified">{e(mod)} Converted by the Network Lab course '
                 '(<a href="https://github.com/snowch-labs/network-lab">github.com/snowch-labs/network-lab</a>, manuals/render.py).</p>')
    if extra_changes:
        parts.append("<p>Rendering notes (formatting only; no text was removed):</p><ul class=\"notice-changes\">"
                     + "".join(f"<li>{e(c)}</li>" for c in extra_changes) + "</ul>")
    parts.append("</footer>")
    return "\n".join(parts)


# ---------------------------------------------------------------- main

def copy_source(src, ver, relpath, data=None, from_path=None):
    rel = f"{src}-{noepoch(ver)}/{relpath}"
    dst = os.path.join(O, "source", rel)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if data is not None:
        open(dst, "wb").write(data)
    else:
        shutil.copy(from_path, dst)
    return rel


def main():
    for d in ("pages", "licences", "source"):
        shutil.rmtree(os.path.join(O, d), ignore_errors=True)
        os.makedirs(os.path.join(O, d))
    pages = CFG["pages"]
    for p in pages:
        p["id"] = f"{p['name']}.{p['section']}"
    kernel = dict(CFG["kernel"])
    kernel["id"] = kernel["name"]
    targets = {"exact": {}, "name": {}}
    for p in pages:
        targets["exact"][p["id"]] = p["id"]
        targets["name"].setdefault(p["name"], []).append(p["id"])
        for a in p.get("aliases", []):
            targets["exact"][f"{a}.{p['section']}"] = p["id"]
            targets["name"].setdefault(a, []).append(p["id"])

    # Unpack every page's roff from its .deb (following .so links).
    debroot = os.path.join(W, "x")
    for p in pages:
        path = os.path.join(debroot, p["binary"], p["deb_path"])
        raw = gzip.open(path).read()
        p["_raw"] = raw
        p["_roff"] = raw.decode("utf-8")
        if re.match(r"^\.so ", p["_roff"]):
            die(p["id"] + ": is a .so link; point deb_path at its target")

    index, search = [], []
    for p in pages:
        roff = p["_roff"]
        check_evidence(p, roff)
        src, ver = p["source"], src_ver(p["source"])
        bver, bsha = LOCK[("bin", p["binary"])]
        # Corresponding source: the roff exactly as installed by the .deb (decompressed), and the
        # upstream file(s) it is made from when they differ.
        files = [("as installed by the .deb", copy_source(src, ver, "installed/" + p["deb_path"][:-3], data=p["_raw"]), p["deb_path"][:-3])]
        for up in p["upstream"]:
            fp = os.path.join(src_dir(src), up)
            if not os.path.exists(fp):
                die(f"{p['id']}: upstream source {up} not found")
            if open(fp, "rb").read() != p["_raw"]:
                files.append(("source package", copy_source(src, ver, "upstream/" + up, from_path=fp), up))
        pre, changes = preprocess_tables(roff)
        frag, unsupp = mandoc(pre)
        orig_text = text_of(mandoc(roff)[0])
        conv_text = text_of(frag)
        # Every character (spaces aside: roff's .BR joins its arguments) must still be there.
        if collections.Counter("".join(orig_text.split())) != collections.Counter("".join(conv_text.split())):
            die(p["id"] + ": the table rewrite changed the text")
        # .UR given an e-mail address: link it as mailto: (the text is unchanged).
        frag = re.sub(r'href="([^":/#]+@[^":/#]+)"', r'href="mailto:\1"', frag)
        frag, anchors = add_ids(frag)
        frag, links = link_xrefs(frag, targets, p["id"])
        frag = nested_wrap(frag)
        frag = classes_for_styles(frag)
        if text_of(frag) != conv_text:
            die(p["id"] + ": post-processing changed the text")
        header = leading_comments(roff) if p["copyright"].get("header") else ""
        if p["copyright"].get("header") and "opyright" not in header:
            die(p["id"] + ": no copyright line in the page's header")
        stanza = dep5_stanza(src, p["copyright"]["debian_stanza"]) if p["copyright"].get("debian_stanza") else None
        secs = []
        for want in p["copyright"].get("sections", []):
            hit = [a for a in anchors if a["kind"] == "section" and a["label"].upper().startswith(want)]
            if not hit:
                die(f"{p['id']}: section {want} not found")
            secs.append((hit[0]["id"], hit[0]["label"]))
        extra = changes + summarise_unsupp(unsupp)
        notice = notice_block(p, header, stanza, secs, extra, files, p["upstream"][0])
        name_line = ""
        m = re.search(r'<h1[^>]*id="name"[^>]*>.*?</h1>\s*(.*?)</section>', frag, re.S)
        if m:
            name_line = text_of(m.group(1))
        desc = re.split(r"\s+(?:\\-|-|—)\s+", name_line, maxsplit=1)[-1] if name_line else ""
        title = f"{p['name']}({p['section']})"
        body = (f'<article class="man-page" data-page="{p["id"]}" lang="en">\n{frag}\n{notice}\n</article>\n')
        open(os.path.join(O, "pages", p["id"] + ".html"), "w").write(body)
        deb_stanza = dep5_for_path(src, p["upstream"][0])
        index.append({
            "id": p["id"], "file": f"pages/{p['id']}.html", "name": p["name"], "section": p["section"],
            "title": title, "description": desc, "aliases": p.get("aliases", []),
            "command": p.get("command"), "in_guest": not p.get("not_in_guest", False) if p.get("command") else None,
            "package": p["binary"], "version": bver, "deb_sha256": bsha,
            "source_package": src, "source_version": ver,
            "source_url": f"{SOURCES}/{src}/{noepoch(ver)}/{p['upstream'][0]}/",
            "source_files": [f"source/{r}" for _, r, _ in files],
            "licence": p["licence"]["spdx"], "licence_file": f"licences/{licence_file(p)}",
            "licence_read_from": p["licence"]["read_from"],
            "debian_copyright_licence": (deb_stanza or {}).get("License", "").split("\n")[0] or "(not machine-readable)",
            "links_to": links, "anchors": anchors,
        })
        search.append(search_entry(p["id"], title, desc, frag, anchors))

    # The kernel document.
    k = kernel
    kver = src_ver("linux")
    rst_path = os.path.join(src_dir("linux"), k["path"])
    rst = open(rst_path, encoding="utf-8").read()
    k_page = {"id": k["id"], "name": k["name"], "section": "", "binary": k["binary"], "source": "linux",
              "licence": k["licence"], "copyright": k["copyright"], "_kernel": True}
    check_evidence(k_page, rst)
    from docutils.core import publish_parts
    import io
    warn = io.StringIO()
    parts = publish_parts(rst, writer_name="html5", settings_overrides={
        "report_level": 2, "halt_level": 5, "embed_stylesheet": False, "syntax_highlight": "none",
        "warning_stream": warn, "initial_header_level": 2, "doctitle_xform": True})
    frag = parts["html_title"] + parts["body"]
    # Section ids from docutils move to the heading (same scheme as the manual pages).
    old_ids = re.findall(r'<section id="([^"]+)">\s*<h(\d)>(.*?)</h\2>', frag, re.S)
    frag, anchors = add_ids(frag, strip_all=False)
    for old, _, htext in old_ids:
        new = next(a["id"] for a in anchors if a["kind"] == "section" and a["label"] == text_of(htext))
        frag = frag.replace(f'href="#{old}"', f'href="#{new}"')
    frag, links = link_xrefs(frag, targets, None)
    frag = nested_wrap(frag)
    rel = copy_source("linux", kver, k["path"], from_path=rst_path)
    stanza = dep5_stanza("linux", "*")
    extra = [l for l in warn.getvalue().splitlines() if l.strip()]
    notice = notice_block(k_page, rst.split("\n", 1)[0], stanza, [], extra, [("kernel source", rel, k["path"])], k["path"])
    open(os.path.join(O, "pages", k["id"] + ".html"), "w").write(
        f'<article class="man-page kernel-doc" data-page="{k["id"]}" lang="en">\n{frag}\n{notice}\n</article>\n')
    kbver, kbsha = LOCK[("bin", k["binary"])]
    index.append({
        "id": k["id"], "file": f"pages/{k['id']}.html", "name": k["name"], "section": "kernel",
        "title": f"{k['title']} (Linux kernel documentation)",
        "description": "Kernel settings under /proc/sys/net (sysctl net.*), for the guest's kernel",
        "aliases": [], "command": None, "in_guest": None,
        "package": k["binary"], "version": kbver, "deb_sha256": kbsha,
        "source_package": "linux", "source_version": kver,
        "source_url": f"{SOURCES}/linux/{kver}/{k['path']}/",
        "source_files": [f"source/{rel}"],
        "licence": k["licence"]["spdx"], "licence_file": "licences/GPL-2.0.txt",
        "licence_read_from": k["licence"]["read_from"],
        "debian_copyright_licence": stanza.get("License", "").split("\n")[0],
        "links_to": links, "anchors": anchors,
    })
    search.append(search_entry(k["id"], index[-1]["title"], index[-1]["description"], frag, anchors))

    write_licences(pages, kernel)
    meta = {"format": 1, "converted_on": DATE, "distribution": CFG["distribution"],
            "kernel": f"{k['binary']} ({kbver})",
            "packages": [{"kind": kd, "package": pk, "version": v, "sha256": s} for (kd, pk), (v, s) in sorted(LOCK.items())],
            "pages": index}
    json.dump(meta, open(os.path.join(O, "index.json"), "w"), separators=(",", ":"), ensure_ascii=False)
    json.dump({"format": 1, "pages": search}, open(os.path.join(O, "search.json"), "w"),
              separators=(",", ":"), ensure_ascii=False)
    write_docs(pages, index, k_page)
    print(f"render.py: {len(index)} pages")


def search_entry(pid, title, desc, frag, anchors):
    """Compact search data: headings and options with their anchors, and one short text chunk per
    anchor (the first ~120 characters that follow it)."""
    h = [[a["label"], a["id"]] for a in anchors if a["kind"] == "section"]
    o = [[a["label"][:80], a["id"]] for a in anchors if a["kind"] == "term"]
    chunks = []
    ids = [a["id"] for a in anchors]
    pos = [(m.start(), m.group(1)) for m in re.finditer(r' id="([^"]+)"', frag) if m.group(1) in ids]
    for i, (start, aid) in enumerate(pos):
        end = pos[i + 1][0] if i + 1 < len(pos) else len(frag)
        seg = frag[start:end]
        seg = re.sub(r"^[^>]*>", "", seg)
        t = text_of(seg)
        if len(t) > 120:
            t = t[:120].rsplit(" ", 1)[0] + " …"
        if t:
            chunks.append([aid, t])
    return {"id": pid, "t": title, "d": desc, "h": h, "o": o, "c": chunks}


def write_docs(pages, index, k_page):
    by_id = {e["id"]: e for e in index}
    rows, nrows = [], []
    for p in pages + [k_page]:
        e = by_id[p["id"]]
        lic = p["licence"]
        rows.append(f"| [{e['title']}](pages/{e['id']}.html) | {e['package']} | {e['version']} | {e['source_package']} {e['source_version']} "
                    f"| `{lic['spdx']}` | {lic['read_from']} | {e['debian_copyright_licence']} | {lic.get('note', '')} |")
        srcs = ", ".join("[%s](%s)" % (x.split("/", 1)[1], x) for x in e["source_files"])
        nrows.append(f"| {e['title']} | {e['package']} {e['version']} | `{lic['spdx']}` | [{e['licence_file'].split('/')[-1]}]({e['licence_file']}) "
                     f"| {srcs} |")
    open(os.path.join(O, "LICENCES.md"), "w").write(
        "# Manual pages: licence review\n\n"
        "Generated by `manuals/render.py`; do not edit by hand. One row per page in the set.\n"
        "Where the page's own licence and Debian's copyright file differ, the page's own licence governs.\n\n"
        "| Page | Binary package | Version | Source package | Licence (SPDX) | Where it was read | debian/copyright says | Notes |\n"
        "|---|---|---|---|---|---|---|---|\n" + "\n".join(rows) + "\n\n"
        "## How each requirement is met\n\n"
        "- **Notice of changes** (GPL-2 section 2(a), CC BY-SA 4.0 section 3(a)(1)(B), the man-pages one-paragraph licence): "
        "every page ends with a notice block: \"Converted from the original manual page to HTML on DATE: anchors and links added; text unchanged.\", "
        "plus any rendering notes.\n"
        "- **Notice retention** (BSD, LBL, man-pages licences): the page's original header comment block is reproduced verbatim "
        "in the notice block; the copyright lines from Debian's copyright file are shown for pages without a header.\n"
        "- **Licence text**: the notice block links to the full licence text in `licences/`; Debian's copyright file for each "
        "package is in `licences/debian/`.\n"
        "- **Corresponding source** (GPL-2 section 3, MPL-2.0 section 3.2, CC BY-SA): the roff exactly as installed by the .deb, and the upstream "
        "file it is generated from (DocBook XML, AsciiDoc, `.in` template) when that differs, are committed unmodified in "
        "`source/<package>-<version>/`, and linked from the notice block, with the sources.debian.org link.\n"
        "- **ShareAlike** (nft(8), CC BY-SA 4.0): the HTML version is licensed CC BY-SA 4.0, stated in its notice block.\n"
        "- **Text unchanged**: mandoc and docutils convert the text, and the build fails if adding ids and links changes "
        "any word. The only roff change is that font macros inside tables (which mandoc prints outside their cell, without "
        "the font) are rewritten as equivalent inline font escapes; the build checks that every character is kept, and each page's "
        "notice block lists these lines. Remaining mandoc notes (line breaks and spacing inside table cells) are listed too.\n"
        "- The full text of CC BY-SA 4.0 is from the SPDX License List data (npm package spdx-license-list 6.12.0, CC0); "
        "GPL-2.0 is Debian's /usr/share/common-licenses/GPL-2 (base-files).\n")
    open(os.path.join(O, "NOTICE.md"), "w").write(
        "# Notices for the manual pages\n\n"
        "The manual pages in `pages/` are HTML conversions of manual pages from Debian 12 (bookworm) packages, and of\n"
        "`Documentation/networking/ip-sysctl.rst` from the Linux kernel source that Debian's kernel is built from.\n"
        "Each is distributed under its own licence, listed below; the course's own files are under the MIT licence.\n"
        "Each page was converted to HTML: anchors and links were added; the text is unchanged.\n"
        "Each page's notice block gives the date of that, its copyright lines, its licence and links to its unmodified source.\n\n"
        "| Page | Package | Licence | Licence text | Source |\n|---|---|---|---|---|\n" + "\n".join(nrows) + "\n\n"
        "This product includes software developed by the University of California, Lawrence Berkeley Laboratory and its\n"
        "contributors (tcpdump(8) and pcap-filter(7), whose licence asks for this acknowledgement in advertising materials).\n"
        "resolv.conf(5): this software was developed by the University of California, Berkeley.\n")


if __name__ == "__main__":
    main()
