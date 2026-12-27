"""Checks of the published site: python3 -B tests/site_test.py"""
import hashlib, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
fail = []
# The home page matches plan.json.
if subprocess.run([sys.executable, "-B", str(ROOT / "make_home.py"), "--check"]).returncode:
    fail.append("site/index.html is out of date")
# Every local link and file a page names exists.
for page in SITE.rglob("*.html"):
    text = page.read_text()
    for ref in re.findall(r'(?:href|src)="([^"#:]+)"', text) + re.findall(r'fetchBytes\("([^"]+)"', text) + re.findall(r'wasm_path: "([^"]+)"', text):
        if ref.startswith("/"):
            continue
        target = (page.parent / ref)
        if ref.endswith("/"):
            target = target / "index.html"
        if not target.exists():
            fail.append(f"{page.relative_to(ROOT)} names {ref}, which does not exist")
# The lesson's large files are the ones that were checked in the guest.
for line in (SITE / "lessons/5-4/files.sha256").read_text().splitlines():
    digest, name = line.split()
    if hashlib.sha256((SITE / "lessons/5-4" / name).read_bytes()).hexdigest() != digest:
        fail.append(f"lessons/5-4/{name} does not match files.sha256")
# No file is over GitHub's 50 MB warning size, and the whole site stays under 60 MB.
sizes = [p.stat().st_size for p in SITE.rglob("*") if p.is_file()]
if max(sizes) > 50 << 20 or sum(sizes) > 60 << 20:
    fail.append("the site's files are too large")
print("\n".join(fail) or "ok")
sys.exit(1 if fail else 0)
