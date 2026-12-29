// Network Lab's Manuals: the shared Manuals panel (shell/manuals.mjs) with the shared
// manual reader (shell/manual-reader.mjs), on every page, on a page of its own
// (manuals/?page=ip-route.8#via), and from `man` in a lesson's terminal (lab.mjs).
//
// The pages are the manual set in manuals/ (built by shared's platform/manuals: manual_set.py):
// fragments of Debian 12's manual pages, each ending with its licence notice. The
// shared reader shows a page whole and unchanged, with a list of its sections, a
// search in the page, a search of every page, links between pages, and links to one
// option that scroll to it and mark it. This module only gives it the course's set,
// words and lesson entries.
//
// A lesson names its pages in <script type="application/json" data-lesson-manuals>:
// {"pages": [{page, anchor, note}]}. Each becomes an entry of the panel, with its note
// and a button that opens the page at that part, and names it.
//
// Offline: the course's worker (sw.js, the shared course-worker.js) keeps every file of
// the course that a visit reads, and Settings saves the whole course. The panel also
// reads the pages that a lesson's entries name once the page is idle (OU-20), so that
// they work without a connection.
import { mountManuals } from './shell/manuals.mjs';
import { loadManualSet, mountManualPage } from './shell/manual-reader.mjs';

export const ROOT = new URL('./', import.meta.url);
export const SET = new URL('manuals/', ROOT);
const NAME = 'Network Lab';
// The course's caches: the saved copy and the files kept from visits (shell/course-copy.mjs).
const PREFIX = `network-lab:${ROOT.pathname}:`;
// The cache in which earlier versions of the course kept the manual pages. It goes at a visit.
const OLD_CACHE = PREFIX + 'manuals';

// The groups of the list of every page, as the course had them.
const GROUPS = [
  ['Commands', page => ['1', '8'].includes(page.section)],
  ['Configuration files', page => page.section === '5'],
  ['How the kernel works', page => page.section === '7'],
  ['Kernel documentation', () => true],
];
// The reader's words where the course's differ from the shared ones.
const TEXT = {
  from: page => `From Debian 12, ${page.package} ${page.version}. Its licence and source are at the end of the page.`,
  notices: 'Notices and licences of the manual pages',
  pageTitle: page => page ? `${page.title} · Manuals · ${NAME}` : `Manuals · ${NAME}`,
};
// What the terminal prints for `man`, as the course said it.
const MAN_TEXT = {
  page: page => `${page.title} is open in Manuals, the reader at the top of the page. Close it, or press Escape, to come back here.`,
  piped: page => 'Manual pages open in Manuals, the reader at the top of the page, so they cannot go through a pipe here. '
    + 'To find words, use "Find in this page" in the reader.' + (page ? ` ${page.title} is open there now.` : ''),
  which: 'Which page? For example: man ip-route.',
};

// The set's index, once it has loaded: the entries then name each page's package.
let set = null;
const loaded = loadManualSet(SET).then(value => (set = value), () => null);

// The pages this page's lesson, task or project names, as entries of the panel.
function lessonPages() {
  try { return JSON.parse(document.querySelector('script[data-lesson-manuals]')?.textContent ?? 'null')?.pages ?? []; } catch { return []; }
}
function entries(pages) {
  return pages.map(({page, anchor, note}) => {
    const entry = set?.byId.get(page);
    const name = entry?.name ?? page.replace(/\.\w+$/, '');
    return {tool: entry?.title ?? page.replace(/^(.+)\.(\w+)$/, '$1($2)'), version: entry ? `Debian 12, ${entry.package} ${entry.version}` : 'Debian 12',
      command: `man ${name}`, page, ...(anchor ? {anchor} : {}), ...(note ? {note} : {})};
  });
}

// The Manuals control and its panel, in the header of every page but the reader's own.
let manuals = null;
export function mountCourseManuals() {
  if (document.querySelector('[data-manual-reader]')) return null;
  const pages = lessonPages(), where = document.querySelector('.project-steps') ? 'project' : document.querySelector('[data-lesson^="practice-"]') ? 'practice' : 'lesson';
  manuals = mountManuals({
    appId: 'network-lab',
    headerTargets: ['header .header-actions'],
    references: () => entries(pages),
    getRoute: () => location.pathname,
    set: {url: SET.href, pageUrl: SET.href, notices: 'NOTICE.md', groups: GROUPS, text: TEXT, manText: MAN_TEXT},
    text: pages.length ? {intro: `The manual pages for the tools in this ${where}.`}
      : {empty: 'This page names no manual pages. Search them all, or list them, below.'},
  });
  return manuals;
}

// A line typed in a lesson's terminal: null unless it is a `man` command; then what
// the terminal prints. A page the set has opens in the panel. It never goes to the guest.
export async function man(line) {
  if (!/^\s*man(?:\s|$)/.test(String(line))) return null;
  return manuals ? manuals.man(line) : 'The manual pages did not load. Open Manuals at the top of the page.';
}

// The reader's own page: manuals/?page=ip-route.8#via.
export function mountReaderPage(element) {
  return mountManualPage(element, {set: SET.href, pageUrl: SET.href, notices: 'NOTICE.md', groups: GROUPS, text: TEXT});
}

// Earlier versions of the course kept the manual pages in a cache of their own. The
// worker no longer reads it, so it goes, and nothing stale stays on the device.
export const removeOldCopy = () => globalThis.caches?.delete(OLD_CACHE).catch(() => false);

// Whether the course's caches have the file: the saved copy, or the files kept from visits.
// A copy of the lessons counts only once it is complete (course-copy.mjs marks it so).
const MARK = new URL('__saved__', ROOT).href;
async function stored(url) {
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX) || name === OLD_CACHE) continue;
    if (name.startsWith(PREFIX + 'lessons-') && !await caches.match(MARK, {cacheName: name})) continue;
    if (await caches.match(url, {cacheName: name})) return true;
  }
  return false;
}
// How many manual pages are on this device, of how many. For Settings.
export async function offlineState() {
  if (!('caches' in globalThis)) return {saved: 0, total: null};
  const index = await loaded;
  if (!index) return {saved: 0, total: null};
  const here = await Promise.all(index.pages.map(page => stored(new URL(page.file, SET).href)));
  return {saved: here.filter(Boolean).length, total: index.pages.length};
}
