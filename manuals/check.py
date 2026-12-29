#!/usr/bin/env python3
"""Check the manual set. `check.py` checks the committed copy in manuals/; `check.py --out`
checks the build output in manuals/out/. Exits 1 on any failure.

- every index entry has its page file, and every anchor in index.json exists in its page
- every link between pages resolves to a page in the set
- every page ends with its licence notice block, which links to a licence text and to committed
  source files that exist, and has the modification notice
- every page is listed in NOTICE.md and LICENCES.md
- sizes are under the limits
- every page marked in_guest comes from the same package version as the guest
  (spike/v86/guest/packages.txt, written by spike/v86/guest/build-min.sh)
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "out") if "--out" in sys.argv else HERE
# The course's own budgets. search.json is loaded only for a search of all pages, and is about a quarter of its size when
# it is sent. So it may grow with the pages: 700,000 since chapter 24, whose programs brought it to the old limit of 500,000.
# index.json has every page and its anchors: 350,000 since chapter 16, whose curl(1) alone has 500 options.
LIMITS = {"page": 400_000, "pages_total": 3_000_000, "search": 700_000, "index": 350_000}

errors = []


def err(msg):
    errors.append(msg)


def main():
    meta = json.load(open(os.path.join(ROOT, "index.json")))
    pages = meta["pages"]
    ids = {p["id"] for p in pages}
    notice_md = open(os.path.join(ROOT, "NOTICE.md")).read()
    licences_md = open(os.path.join(ROOT, "LICENCES.md")).read()
    total = 0
    for p in pages:
        path = os.path.join(ROOT, p["file"])
        if not os.path.exists(path):
            err(f"{p['id']}: missing {p['file']}")
            continue
        h = open(path, encoding="utf-8").read()
        total += len(h.encode())
        if len(h.encode()) > LIMITS["page"]:
            err(f"{p['id']}: {len(h.encode())} bytes, over {LIMITS['page']}")
        page_ids = re.findall(r'\sid="([^"]+)"', h)
        dup = {i for i in page_ids if page_ids.count(i) > 1}
        if dup:
            err(f"{p['id']}: duplicate ids {sorted(dup)[:5]}")
        for a in p["anchors"]:
            if a["id"] not in page_ids:
                err(f"{p['id']}: anchor #{a['id']} not in page")
        for href in re.findall(r'href="([^"]+)"', h):
            if href.startswith(("http://", "https://", "mailto:")):
                continue
            if href.startswith("#"):
                if href[1:] not in page_ids:
                    err(f"{p['id']}: in-page link {href} has no target")
                continue
            target, _, frag = href.partition("#")
            if target.startswith("../"):
                f = os.path.normpath(os.path.join(os.path.dirname(path), target))
                if not os.path.exists(f):
                    err(f"{p['id']}: link {href} -> missing file")
                continue
            if not target.endswith(".html") or target[:-5] not in ids:
                err(f"{p['id']}: link {href} is not a page in the set")
            elif frag:
                th = open(os.path.join(ROOT, "pages", target)).read()
                if f'id="{frag}"' not in th:
                    err(f"{p['id']}: link {href}: no such anchor")
        # Licence notice block.
        m = re.search(r'<footer class="man-notice" id="licence-notice">(.*?)</footer>\s*</article>\s*$', h, re.S)
        if not m:
            err(f"{p['id']}: no licence notice block at the end of the page")
            continue
        n = m.group(1)
        lic = re.findall(r'<a class="licence" href="([^"]+)"', n)
        if not lic:
            err(f"{p['id']}: notice block has no licence link")
        for l in lic:
            if not os.path.exists(os.path.normpath(os.path.join(os.path.dirname(path), l))):
                err(f"{p['id']}: licence text {l} missing")
        if not os.path.exists(os.path.join(ROOT, p["licence_file"])):
            err(f"{p['id']}: licence file {p['licence_file']} missing")
        srcs = re.findall(r'<a class="source" href="([^"]+)"', n)
        if not srcs:
            err(f"{p['id']}: notice block has no link to its committed source")
        for s in srcs:
            if not os.path.exists(os.path.normpath(os.path.join(os.path.dirname(path), s))):
                err(f"{p['id']}: source file {s} missing")
        for s in p["source_files"]:
            if not os.path.exists(os.path.join(ROOT, s)):
                err(f"{p['id']}: source file {s} missing")
        if "sources.debian.org/src/" not in n:
            err(f"{p['id']}: notice block has no sources.debian.org link")
        if not re.search(r"Converted from the original .* to HTML on \d{4}-\d{2}-\d{2}: anchors and links added; text unchanged\.", n):
            err(f"{p['id']}: notice block has no dated modification notice")
        if f"{p['package']} {p['version']}" not in notice_md or p["title"] not in notice_md:
            err(f"{p['id']}: not listed in NOTICE.md")
        if f"pages/{p['id']}.html" not in licences_md:
            err(f"{p['id']}: not listed in LICENCES.md")
    if total > LIMITS["pages_total"]:
        err(f"pages total {total} bytes, over {LIMITS['pages_total']}")
    for name, lim in (("search.json", LIMITS["search"]), ("index.json", LIMITS["index"])):
        size = os.path.getsize(os.path.join(ROOT, name))
        if size > lim:
            err(f"{name}: {size} bytes, over {lim}")
    search = json.load(open(os.path.join(ROOT, "search.json")))
    if {s["id"] for s in search["pages"]} != ids:
        err("search.json pages differ from index.json")
    for f in os.listdir(os.path.join(ROOT, "pages")):
        if f.endswith(".html") and f[:-5] not in ids:
            err(f"pages/{f} is not in index.json")
    guest = os.path.join(HERE, "..", "spike", "v86", "guest", "packages.txt")
    versions = {}
    for row in open(guest):
        if row.strip() and not row.startswith("#"):
            name, version = row.split()[:2]
            versions[name] = version
    in_guest = [p for p in pages if p.get("in_guest")]
    for p in in_guest:
        if p["package"] not in versions:
            err(f"{p['id']}: marked in_guest, but {p['package']} is not in spike/v86/guest/packages.txt")
        elif versions[p["package"]] != p["version"]:
            err(f"{p['id']}: from {p['package']} {p['version']}, but the guest has {versions[p['package']]}")
    if errors:
        print("\n".join(errors))
        print(f"check.py: {len(errors)} problem(s) in {ROOT}")
        sys.exit(1)
    print(f"check.py: {len(pages)} pages OK in {ROOT} ({total} bytes of pages); "
          f"{len(in_guest)} pages in the guest, each from the guest's package version")


main()
