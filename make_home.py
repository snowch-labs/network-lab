#!/usr/bin/env python3
"""Write site/index.html, the course's home page, from plan.json and the lessons that exist.

A lesson exists when site/lessons/<id>/index.html does. Run after changing plan.json or adding a
lesson; tests/site_test.py fails if the page is out of date.
"""
import html, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent
# The lessons that are online, by chapter folder: (id, title).
LESSONS = {"routers": [("5-4", "5.4 Why can't r1 reach r4?")]}


def page():
    plan = json.loads((ROOT / "plan.json").read_text())
    out, n = [], 0
    for part in plan["parts"]:
        e = html.escape
        out.append(f'<section class="part"><h2>{e(part["title"])}{" <span class=opt>(optional)</span>" if part.get("optional") else ""}</h2>')
        out.append(f'<p class="summary">{e(part["summary"])}</p><ol class="chapters" role="list">')
        for ch in part["chapters"]:
            n += 1
            lessons = [(i, t) for i, t in LESSONS.get(ch["folder"], []) if (ROOT / "site/lessons" / i / "index.html").exists()]
            links = "".join(f'<li><a class="lesson" href="lessons/{i}/">{e(t)}</a></li>' for i, t in lessons)
            state = '<span class="state">Planned</span>' if not lessons else '<span class="state on">1 lesson online</span>' if len(lessons) == 1 else f'<span class="state on">{len(lessons)} lessons online</span>'
            out.append(f'<li class="chapter"><div class="head"><h3><span class="n">{n}.</span> {e(ch["title"])}</h3>{state}</div>'
                       f'<p>{e(ch["summary"])}</p>{f"<ul class=lessons role=list>{links}</ul>" if links else ""}</li>')
        out.append("</ol></section>")
    return TEMPLATE.replace("{{parts}}", "\n".join(out))


TEMPLATE = """<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Network Lab: learn networking on real Linux routers in your browser</title>
<meta name="description" content="Learn how networks work by building them: small networks of real Linux routers in your browser, on a phone too.">
<link rel="stylesheet" href="home.css">
<header><a class="brand" href="/"><span aria-hidden="true">&gt;_</span> Snowch Labs</a></header>
<main>
<h1>Network Lab</h1>
<p class="lead">Learn how networks work by building them. Each lab is a small network of real Linux routers, running in your browser, on a phone too. You type real commands, find out why a packet does not arrive, and mend it.</p>
<p class="status">The course is being written. One lesson is online so far; the rest of the chapters are planned.</p>
{{parts}}
</main>
<footer>
<p><a href="https://github.com/snowch-labs/network-lab">Source code</a> · MIT licence for the course's own files. The guest runs Debian 12's Linux kernel and packages, under their own licences, in the v86 emulator (BSD-2-Clause).</p>
</footer>
</html>
"""

if __name__ == "__main__":
    text = page()
    target = ROOT / "site/index.html"
    if "--check" in sys.argv:
        sys.exit(0 if target.read_text() == text else "site/index.html is out of date: run make_home.py")
    target.write_text(text)
