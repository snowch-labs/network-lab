"""Write the home page's contents from plan.json and the chapter pages.

The home page (site/index.html) lists every part and chapter in plan.json, in
order, one row for each chapter. A chapter with a page in site/chapters/ is a
link; its lessons are on the chapter page, which lists every lesson planned for
the chapter. A lesson that is online is a link there; the others are plain rows,
marked Planned. Any chapter without a page is plain text, marked Planned. A
part's optional project is a link to its page in site/projects/, and its optional practice page one to
site/practice/. Until it has a page it is a plain row: Optional project, or Optional practice, Planned. In a part of chapters that is optional as a whole, such a
row does not say Optional again. A part can have
"projects" in place of chapters, and then has one row for each of them. Projects and practice pages count for themselves and not towards
the course, so they are not in the course's data, and Continue never leads to one. Every part is in the same list, in the same form, so the page shows the
whole course. The parts with "optional": true stand last, under Optional.

It follows C Foundry's contents.py. One difference: a chapter page may list
lessons that are not online yet, and its row on the home page then says how
many of its lessons are online. So the home page never calls a chapter ready
before every lesson in it is online. Run this after changing plan.json or a
chapter's lessons:

    python3 -B contents.py          # rewrite <main> in site/index.html, and the lists below
    python3 -B contents.py --check  # fail if any of them is out of date

Which chapters are online comes from the pages that are there, so nothing here changes
when a chapter goes online, in any order.

It also writes two lists that must not drift from their sources: the titles of a
chapter page's lessons, from the chapter's text, docs/chapters/FOLDER.md,
and the plain list of manual pages on site/manuals/index.html, from
manuals/index.json, which a learner without scripts sees.

Then run build.py seal, as for any change to site/. The build copies site/ byte
for byte, so the result is committed, not made at build time.

It also writes site/course.json, as C Foundry does: how many chapters are ready and how
many are planned. The page of all courses, https://snowch-labs.github.io/, shows them.
"""
from html import escape, unescape
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import sys

SITE = Path('site')
HOME = SITE/'index.html'
COUNTS = SITE/'course.json'
START = '<main class="home-main" data-course-contents>'
END = '</main>'
PLAN = Path(__file__).parent/'plan.json'
HEADING = 'Learn how networks work by building them'
LEAD = ('Each lab is a small network of real Linux routers, running in your browser, on a phone too. '
        'You type real commands, find out why a packet does not arrive, and mend it.')
# The question of a new learner, and the page that answers it (site/how-it-works/).
HOW = ('how-it-works/', 'How can I run a whole network in a browser tab?')
FACTS = ('Real Linux routers', 'Nothing to install', 'No sign-up', 'Works on a phone', 'Works offline once saved')


def require(condition, message):
    if not condition:
        raise ValueError(message)


class ChapterPage(HTMLParser):
    """The chapter's h1 and its list of lessons: link, number, title and saved-work id.
    A row with data-planned is a lesson that is not online yet."""

    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.title, self.lessons = None, []
        self.into = None
        self.in_list = False
        self.feed(text)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'h1' and self.title is None:
            self.into, self.text = 'title', []
        elif tag == 'ol' and 'lessons' in (attrs.get('class') or '').split():
            self.in_list = True
        elif self.in_list and tag == 'li':
            self.lessons.append({'id': attrs.get('data-lesson'), 'planned': 'data-planned' in attrs})
        elif self.in_list and tag == 'a':
            require(self.lessons and 'href' not in self.lessons[-1], 'A row with no lesson, or with two links')
            self.lessons[-1]['href'] = attrs.get('href')
        elif self.in_list and tag == 'span' and attrs.get('class') in ('n', 'name'):
            self.into, self.text = attrs['class'], []

    def handle_endtag(self, tag):
        if self.into == 'title' and tag == 'h1':
            self.title, self.into = ' '.join(''.join(self.text).split()), None
        elif self.into in ('n', 'name') and tag == 'span':
            self.lessons[-1][self.into] = ' '.join(''.join(self.text).split())
            self.into = None
        elif tag == 'ol':
            self.in_list = False

    def handle_data(self, data):
        if self.into:
            self.text.append(data)


def read_plan(path=PLAN):
    """The parts, each with its chapters, or with projects in their place. A chapter's number is its place in the plan."""
    parts, folders, optional, extras = json.loads(path.read_text())['parts'], set(), False, []
    for part in parts:
        chapters, projects = part.setdefault('chapters', []), part.setdefault('projects', [])
        require(part['title'] and part['summary'] and bool(chapters) != bool(projects), 'A part without a title or a summary, or not with either chapters or projects')
        require(chapters or part.get('optional'), f'The part {part["title"]} has no chapters, so it has to be optional')
        extras += [*projects, *(part[kind] for kind in ('project', 'practice') if part.get(kind))]
        require(part.get('optional', False) or not optional, f'The part {part["title"]} is not optional, but a part before it is')
        optional = part.setdefault('optional', False)
        for chapter in part['chapters']:
            folder = chapter['folder']
            require(re.fullmatch(r'[a-z][a-z0-9]*(-[a-z0-9]+)*', folder) and folder not in folders, f'Unusable or repeated folder {folder} in the plan')
            require(chapter['title'] and chapter['summary'], f'No title or summary for {folder} in the plan')
            folders.add(folder)
            chapter['number'] = len(folders)
    for extra in extras:
        require(re.fullmatch(r'[a-z][a-z0-9]*(-[a-z0-9]+)*', extra['folder']) and extra['title'], f'Unusable folder or title: {extra}')
    require(len({extra['folder'] for extra in extras}) == len({extra['id'] for extra in extras}) == len(extras), 'Two projects or practice pages with one folder or id')
    return parts


def chapters(site=SITE, plan=None):
    """Every chapter that has a page, in course order. Each must be in the plan."""
    planned = {chapter['folder']: chapter for part in plan or read_plan() for chapter in part['chapters']}
    found = []
    for page in sorted((site/'chapters').glob('*/index.html')):
        folder = page.parent.name
        parsed = ChapterPage(page.read_text())
        match = re.fullmatch(r'Chapter (\d+): (.+)', parsed.title or '')
        require(match, f'No "Chapter N: title" heading in {page}')
        require(folder in planned, f'Chapter {folder} is not in plan.json')
        require((int(match[1]), match[2]) == (planned[folder]['number'], planned[folder]['title']),
                f'{page} is "{parsed.title}", but plan.json has Chapter {planned[folder]["number"]}: {planned[folder]["title"]}')
        lessons, total, planned_lessons = [], 0, 0
        for lesson in parsed.lessons:
            number, title = lesson.get('n'), lesson.get('name')
            require(re.fullmatch(rf'{match[1]}\.\d+|Task', number or '') and title, f'A row without a number or a title in {page}')
            total += 1
            planned_lessons += number != 'Task'
            if lesson['planned']:
                require('href' not in lesson and not lesson['id'], f'The planned row {number} in {page} has a link')
                continue
            href = lesson.get('href')
            require(re.fullmatch(r'(\.\./)*[a-z0-9/-]+/', href or '') and (page.parent/href/'index.html').is_file(),
                    f'Unexpected lesson link {href} in {page}')
            require(lesson.get('id'), f'No data-lesson for {href} in {page}')
            # The lesson's own heading is its full name, and the row has to agree with it.
            text = ChapterPage((page.parent/href/'index.html').read_text()).title or ''
            require((number, title) == tuple(text.split(' ', 1)), f'The row "{number} {title}" in {page} leads to "{text}"')
            path = (page.parent/href).resolve().relative_to(site.resolve()).as_posix() + '/'
            lessons.append({'href': path, 'id': lesson['id'], 'number': number, 'title': title, 'text': text})
        require(lessons, f'No lesson online in {page}')
        found.append({'number': int(match[1]), 'title': match[2], 'folder': folder, 'total': total, 'planned': planned_lessons,
                      'summary': planned[folder]['summary'], 'lessons': lessons})
    found.sort(key=lambda chapter: chapter['number'])
    require(found, 'No chapter has a page')
    return found


def ranges(numbers):
    """1, 2, 3, 5, 7, 8 as "1 to 3, 5, 7 and 8"."""
    runs = []
    for number in sorted(numbers):
        if runs and runs[-1][-1] == number - 1:
            runs[-1].append(number)
        else:
            runs.append([number])
    words = [word for run in runs for word in ([f'{run[0]} to {run[-1]}'] if len(run) > 2 else map(str, run))]
    return ' and '.join(filter(None, [', '.join(words[:-1]), words[-1]]))


def status(found, plan):
    """What the home page says of the course so far."""
    if sum(len(chapter['lessons']) == chapter['total'] for chapter in found) == sum(len(part['chapters']) for part in plan):
        return 'Every chapter is online.'
    one = len(found) == 1
    return f'The course is being written. Chapter{"" if one else "s"} {ranges(chapter["number"] for chapter in found)} {"is" if one else "are"} online so far; the rest is planned.'


def online(chapter):
    """What a chapter's row says before the learner has done any of it: nothing when
    every lesson and the task are online, else how many of its lessons are online."""
    count = sum(lesson['number'] != 'Task' for lesson in chapter['lessons'])
    return '' if len(chapter['lessons']) == chapter['total'] else f'{count} of {chapter["planned"]} lessons online'


def live_html(chapter):
    """A chapter with a page: one row that leads to it, where the lessons are."""
    return (f'<li><a href="chapters/{chapter["folder"]}/" data-chapter="{chapter["folder"]}">'
            f'<span class="n"><span class="visually-hidden">Chapter </span>{chapter["number"]}</span> '
            f'<span class="what">{escape(chapter["title"])}</span> '
            f'<span class="state" data-state>{online(chapter)}</span></a></li>')


def planned_html(chapter):
    """A chapter without a page: the same row as plain text, marked Planned."""
    return (f'<li><span class="home-planned"><span class="n"><span class="visually-hidden">Chapter </span>{chapter["number"]}</span> '
            f'<span class="what">{escape(chapter["title"])}</span> <span class="state">Planned</span></span></li>')


def extra_html(kind, extra, site=SITE, named=False, plain=False):
    """An optional project, or practice page, of a part: a link to its page, or a plain row, marked Planned. named: a part
    of projects has a row with each one's own title. The others say what kind of page it is. plain: in a part that is optional as a whole, the
    row does not say Optional again."""
    if not extra:
        return []
    folder, name = {'project': 'projects', 'practice': 'practice'}[kind], f'{kind.capitalize()}: {extra["title"][0].lower() + extra["title"][1:]}'
    page = site/folder/extra['folder']/'index.html'
    if not page.is_file():
        return [f'<li><span class="home-planned"><span class="n"></span> <span class="what">{escape(extra["title"]) if named else kind.capitalize() if plain else "Optional " + kind}</span> '
                '<span class="state">Planned</span></span></li>']
    text = page.read_text()
    require(ChapterPage(text).title == name, f'The heading of {page} is not "{name}", as in plan.json')
    require(f'data-lesson="{extra["id"]}"' in text, f'{page} does not have the id {extra["id"]} of plan.json')
    return [f'<li><a href="{folder}/{extra["folder"]}/" data-{kind}="{extra["id"]}"><span class="n"></span> '
            f'<span class="what">{escape(extra["title"] if named else name)}</span> <span class="state" data-state{" data-plain></span>" if plain else ">Optional</span>"}</a></li>']


def part_html(number, part, live, opened):
    """A part of the course: one line. Opened, it has a row for each chapter, then its practice page and its project."""
    return [f'<details class="home-part"{" open" if opened else ""}>',
            f'<summary><span><span class="home-label">Part {number}</span> <h3>{escape(part["title"])}</h3></span></summary>',
            f'<p class="home-small">{escape(part["summary"])}</p>', '<ol class="home-rows">',
            *(live_html(live[chapter['folder']]) if chapter['folder'] in live else planned_html(chapter) for chapter in part['chapters']),
            *(row for project in part['projects'] for row in extra_html('project', project, named=True)),
            *(row for kind in ('practice', 'project') for row in extra_html(kind, part.get(kind), plain=part['optional'])), '</ol>', '</details>']


def parts_html(plan, live):
    """Every part in the same form. The first part with a lesson online is open."""
    out, extra = [], False
    first = next(number for number, part in enumerate(plan, 1) if any(chapter['folder'] in live for chapter in part['chapters']))
    for number, part in enumerate(plan, 1):
        if part['optional'] and not extra:
            out.append('<p class="home-label home-extra">Optional</p>')
            extra = True
        out += part_html(number, part, live, number == first)
    return out


def data_html(found):
    """The lessons in course order: home.mjs needs them for the card and the counts."""
    data = [{'folder': chapter['folder'], 'number': chapter['number'], 'title': chapter['title'], 'total': chapter['total'], 'planned': chapter['planned'],
             'lessons': [{'id': lesson['id'], 'href': lesson['href'], 'text': lesson['text']} for lesson in chapter['lessons']]}
            for chapter in found]
    return ('<script type="application/json" data-course>' +
            json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c') + '</script>')


def main_html(found, plan=None):
    """The home page's <main>: the scripts-off page is the one a new visitor sees."""
    plan = plan or read_plan()
    live = {chapter['folder']: chapter for chapter in found}
    first = found[0]['lessons'][0]
    out = [START, f'<h1>{escape(HEADING)}</h1>', f'<p class="lead">{escape(LEAD)}</p>',
           f'<p class="how-link"><a href="{HOW[0]}">{escape(HOW[1])}</a></p>',
           '<ul class="home-facts">' + ''.join(f'<li>{escape(fact)}</li>' for fact in FACTS) + '</ul>',
           f'<p>{escape(status(found, plan))}</p>',
           # home.mjs changes this card for a returning learner. Without scripts it starts the course.
           '<section class="home-next" aria-labelledby="home-next-label">',
           '<div>',
           '<p class="home-label" id="home-next-label" data-next-label>Start</p>',
           f'<p class="home-next-title" data-next-title>{escape(first["text"])}</p>',
           '<div class="home-meter" data-next-meter hidden><span></span></div>',
           '<p class="home-small" data-next-progress>Your progress is kept in this browser.</p>',
           '</div>',
           f'<a class="button primary" href="{first["href"]}" aria-label="Start: {escape(first["text"])}" data-next-link>Start</a>',
           '</section>',
           '<h2 id="contents">Contents</h2>']
    out += parts_html(plan, live) + [data_html(found)]
    out += ['<p class="place"><a href="/">All courses</a></p>', END]
    return '\n'.join(out)


# A chapter page's lessons come from the chapter's text: each "## N.M Title" heading in
# order, then "## Chapter N task: Title". So a title on the page cannot drift from the
# text. The line under each title is the page's own (it says what the lesson asks
# without giving the answer away), and every lesson must have one.
LESSONS_START, LESSONS_END = '<ol class="lessons">', '</ol>'


def chapter_lessons(folder, number, root=Path(__file__).parent):
    """[(number, title)] for a chapter, from its text: its lessons, then its task."""
    path = f'docs/chapters/{folder}.md'
    text = (root/path).read_text()
    rows = [(n, title.strip()) for n, title in re.findall(rf'^## ({number}\.\d+) (.+)$', text, re.M)]
    task = re.search(rf'^## Chapter {number} task: (.+)$', text, re.M)
    require(rows and task, f'{path} has no lessons or no task')
    return rows + [('Task', task[1].strip())]


def lessons_html(folder, number, objectives, site=SITE):
    """The chapter page's rows: a lesson with a folder in site/lessons/ is a link."""
    out = [LESSONS_START]
    for n, title in chapter_lessons(folder, number):
        require(objectives.get(n), f'The page of {folder} has no line under {n}. Add one to its row')
        what = f'<span class="what"><span class="name">{escape(title, quote=False)}</span> <span class="objective">{escape(objectives[n], quote=False)}</span></span>'
        lesson = n.replace('.', '-') if n != 'Task' else f'{number}-task'
        if (site/'lessons'/lesson/'index.html').is_file():
            out.append(f'<li data-lesson="{folder}-{n.split(".")[-1] if n != "Task" else "task"}"><a href="../../lessons/{lesson}/">'
                       f'<span class="tick" aria-hidden="true"></span><span class="n">{n}</span> {what}<span class="state" data-state></span></a></li>')
        else:
            out.append(f'<li data-planned><span class="lesson-planned"><span class="tick" aria-hidden="true"></span><span class="n">{n}</span> '
                       f'{what}<span class="planned-note">Planned</span></span></li>')
    return '\n'.join(out + [LESSONS_END])


def render_chapter(text, folder, number):
    start = text.find(LESSONS_START)
    end = text.find(LESSONS_END, start)
    require(start >= 0 and end > start, f'The page of {folder} has no list of lessons')
    rows = re.findall(r'<span class="n">([^<]+)</span>.*?<span class="objective">(.*?)</span>', text[start:end])
    objectives = {n: unescape(line) for n, line in rows}
    return text[:start] + lessons_html(folder, number, objectives) + text[end + len(LESSONS_END):]


# The manual pages without scripts: one plain link to each page's file.
MANUALS_PAGE = SITE/'manuals'/'index.html'
STATIC_START, STATIC_END = '<ul class="manual-pages" data-manual-static>', '</ul>'


def render_manuals(text, root=Path(__file__).parent):
    pages = json.loads((root/'manuals'/'index.json').read_text())['pages']
    start = text.find(STATIC_START)
    end = text.find(STATIC_END, start)
    require(start >= 0 and end > start, f'{MANUALS_PAGE} has no plain list of pages')
    rows = [f'<li><a href="{escape(page["file"])}">{escape(page["title"])}: {escape(page["description"])}</a></li>' for page in pages]
    return text[:start] + '\n'.join([STATIC_START, *rows, STATIC_END]) + text[end + len(STATIC_END):]


def wanted_files():
    """Every file this script writes, with what it should hold."""
    plan = read_plan()
    numbers = {chapter['folder']: chapter['number'] for part in plan for chapter in part['chapters']}
    out = {}
    for page in sorted((SITE/'chapters').glob('*/index.html')):
        folder = page.parent.name
        require(folder in numbers, f'Chapter {folder} is not in plan.json')
        out[page] = render_chapter(page.read_text(), folder, numbers[folder])
    out[MANUALS_PAGE] = render_manuals(MANUALS_PAGE.read_text())
    return out


def counts_json(found, plan):
    """A chapter is ready when every lesson and the task are online; the rest is planned."""
    ready = sum(len(chapter['lessons']) == chapter['total'] for chapter in found)
    return json.dumps({'chapters': {'ready': ready, 'planned': sum(len(part['chapters']) for part in plan) - ready}}) + '\n'


def render(text, found):
    start, end = text.find(START), text.find(END)
    require(text.count(START) == 1 and text.count(END) == 1 and start < end, 'site/index.html has no single home <main>')
    return text[:start] + main_html(found) + text[end + len(END):]


if __name__ == '__main__':
    if sys.argv[1:] not in ([], ['--check']):
        raise SystemExit('Use contents.py [--check]')
    # The chapter pages first: the home page reads them.
    for path, wanted in [*wanted_files().items(), (HOME, None), (COUNTS, None)]:
        current = path.read_text() if path.exists() else ''
        if path == HOME:
            wanted = render(current, chapters())
        elif path == COUNTS:
            wanted = counts_json(chapters(), read_plan())
        if sys.argv[1:] == ['--check']:
            require(current == wanted, f'{path} is out of date. Run python3 -B contents.py')
        elif current != wanted:
            path.write_text(wanted)
            print('Updated', path)
