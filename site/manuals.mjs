// Network Lab's manual reader: whole manual pages, in the header's Manuals panel on
// every page, on a page of its own (manuals/?page=ip-route.8#via), and from `man`
// in a lesson's terminal (lab.mjs).
//
// The pages are the manual set in manuals/ (built by shared's platform/manuals: manual_set.py): HTML
// fragments of Debian 12's manual pages, each ending with its licence notice. The
// reader shows a page whole and unchanged. It adds a list of the page's sections,
// a search in the page, a search of every page (manuals/search.json), links
// between pages, and links to one option that scroll to it and mark it.
//
// The shell's Manuals panel (shell manuals.mjs) shows short entries only, so
// Network Lab has its own panel. It keeps the shell's contract for the control:
// the book icon, the label Manuals, before Settings, a nonmodal popover with focus
// on Close, Escape and Close return focus, a click outside closes it.
//
// Offline: the course's worker (sw.js, the shared course-worker.js) keeps every
// file of the course that a visit reads, and Settings saves the whole course. The
// first time the reader opens, it reads every manual page once, so that the worker
// keeps them and Manuals works without a connection from then on.
import { icon } from './shell/header-controls.mjs';

export const ROOT = new URL('./', import.meta.url);
export const SET = new URL('manuals/', ROOT);
// The course's caches: the saved copy and the files kept from visits (shell/course-copy.mjs).
const PREFIX = `network-lab:${ROOT.pathname}:`;
// The cache in which earlier versions of the course kept the manual pages. It goes at a visit.
const OLD_CACHE = PREFIX + 'manuals';

const esc = value => String(value).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const json = async url => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url.pathname}: HTTP ${response.status}`);
  return response.json();
};

// The index of pages: {pages, byId, names}. names maps a name (ip-route) and an
// alias (birdc) to the ids of its pages, in course order.
let index, search;
export function loadIndex() {
  return index ??= json(new URL('index.json', SET)).then(data => {
    const byId = new Map(data.pages.map(page => [page.id, page])), names = new Map();
    for (const page of data.pages) for (const name of [page.name, ...(page.aliases ?? [])]) {
      if (!names.has(name)) names.set(name, []);
      names.get(name).push(page.id);
    }
    return {...data, byId, names};
  }).catch(error => { index = null; throw error; });
}
const loadSearch = () => search ??= json(new URL('search.json', SET)).catch(error => { search = null; throw error; });

// The address of a page on the reader's own page.
export const pageHref = (id, anchor) => new URL(`manuals/?page=${encodeURIComponent(id)}${anchor ? '#' + encodeURIComponent(anchor) : ''}`, ROOT).href;

// A page asked for by name, as `man` takes it: ip-route, ip-route.8, ip-route(8),
// or a section and a name. null when there is none.
export function findPage(idx, name, section) {
  const m = /^([^()]+?)(?:\((\w+)\)|\.(\d\w*))?$/.exec(name.trim());
  if (!m) return null;
  const base = m[1], sec = section ?? m[2] ?? m[3];
  if (idx.byId.has(name)) return name;
  const ids = idx.names.get(base) ?? [];
  return (sec ? ids.find(id => idx.byId.get(id).section === sec) : ids[0]) ?? null;
}

// Up to five pages whose names are near a name that is not one: those that contain
// it or that it contains, then those a few letters away.
export function nearPages(idx, name) {
  const word = name.toLowerCase().replace(/\(.*$/, '');
  const distance = (a, b) => {
    let row = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  };
  return idx.pages.map(page => {
    const names = [page.name, ...(page.aliases ?? [])].map(n => n.toLowerCase());
    const score = Math.min(...names.map(n => n.includes(word) || word.includes(n) ? 0 : distance(word, n)));
    return {page, score};
  }).filter(({score}) => score <= Math.max(2, Math.floor(word.length / 3))).sort((a, b) => a.score - b.score).slice(0, 5).map(({page}) => page);
}

// A line typed in a lesson's terminal. null unless it is a `man` command; then
// {kind: 'page'|'piped'|'unknown'|'which', page?, near?, name?}.
export async function manCommand(line) {
  const text = line.trim();
  if (!/^man(?:\s|$)/.test(text)) return null;
  const piped = /[|<>;&`$]/.test(text);
  const words = text.split(/[|<>;&]/)[0].trim().split(/\s+/).slice(1).filter(word => !word.startsWith('-'));
  const idx = await loadIndex();
  let section, name = words[0];
  if (words.length >= 2 && /^\d\w*$/.test(words[0])) [section, name] = words;
  if (!name) return {kind: 'which'};
  const id = findPage(idx, name, section);
  if (!id) return {kind: piped ? 'piped' : 'unknown', name, near: nearPages(idx, name)};
  return {kind: piped ? 'piped' : 'page', page: idx.byId.get(id)};
}

// What the terminal prints for a `man` command. It never goes to the guest.
export function manReply(result) {
  const near = result.near?.length ? ` Pages with a similar name: ${result.near.map(page => page.title).join(', ')}.` : '';
  switch (result.kind) {
    case 'page': return `${result.page.title} is open in Manuals, the reader at the top of the page. Close it, or press Escape, to come back here.`;
    case 'piped': return 'Manual pages open in Manuals, the reader at the top of the page, so they cannot go through a pipe here. '
      + 'To find words, use "Find in this page" in the reader.' + (result.page ? ` ${result.page.title} is open there now.` : near);
    case 'unknown': return `No manual page for ${result.name} in this course.${near} Manuals lists every page.`;
    default: return 'Which page? For example: man ip-route. Manuals lists every page.';
  }
}

// Earlier versions of the course kept the manual pages in a cache of their own. The
// worker no longer reads it, so it goes, and nothing stale stays on the device.
export const removeOldCopy = () => globalThis.caches?.delete(OLD_CACHE).catch(() => false);

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
// Whether the course's caches have the file: the saved copy, or the files kept from visits.
// A copy of the lessons counts only once it is complete (course-copy.mjs marks it so):
// the worker never reads one that a save left half done.
const MARK = new URL('__saved__', ROOT).href;
async function stored(url) {
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX) || name === OLD_CACHE) continue;
    if (name.startsWith(PREFIX + 'lessons-') && !await caches.match(MARK, {cacheName: name})) continue;
    if (await caches.match(url, {cacheName: name})) return true;
  }
  return false;
}
// The reader and every manual page, as the worker names them.
async function setFiles() {
  const idx = await loadIndex();
  return [SET.href + 'index.html', new URL('index.json', SET).href, new URL('search.json', SET).href, ...idx.pages.map(page => new URL(page.file, SET).href)];
}

// Read the reader and every manual page once, so that the course's worker keeps them.
// The worker keeps a file from a visit only once the course copy has given it the list
// of files (course-copy.mjs, listed) and has taken this page, so this waits for both.
// It runs once a visit, and resolves true when every file is on this device.
let keeping;
export function keepOffline() {
  return keeping ??= (async () => {
    const workers = navigator.serviceWorker;
    if (!('caches' in globalThis) || !workers || !isSecureContext) return false;
    const copies = globalThis[Symbol.for('lab-shell:course-files-listed')] ?? new Map();
    await Promise.all([...copies].filter(([base]) => ROOT.href.startsWith(base)).map(([, listed]) => listed));
    if (!workers.controller) {
      await workers.ready;
      if (!workers.controller) await new Promise(resolve => { workers.addEventListener('controllerchange', resolve, {once: true}); setTimeout(resolve, 5000); });
    }
    const urls = await setFiles(), missing = [];
    for (const url of urls) if (!await stored(url)) missing.push(url);
    await Promise.allSettled(missing.map(url => fetch(url).then(answer => answer.arrayBuffer())));
    // The worker keeps each file just after it answers.
    for (let at = Date.now(); Date.now() - at < 5000; await wait(200)) {
      if ((await Promise.all(missing.map(stored))).every(Boolean)) return true;
    }
    keeping = null;
    return false;
  })().catch(() => { keeping = null; return false; });
}

// How many manual pages are on this device, of how many. For Settings.
export async function offlineState() {
  if (!('caches' in globalThis)) return {saved: 0, total: null};
  const idx = await loadIndex().catch(() => null);
  if (!idx) return {saved: 0, total: null};
  const here = await Promise.all(idx.pages.map(page => stored(new URL(page.file, SET).href)));
  return {saved: here.filter(Boolean).length, total: idx.pages.length};
}

// The reader in an element. mode 'page' keeps the address in step with the page shown.
// lesson: [{page, anchor, note}] for the pages a lesson uses, shown above the page.
export function createReader(root, {mode = 'panel', lesson = null, heading = 'h2'} = {}) {
  const sub = heading === 'h2' ? 'h3' : 'h2';
  const uid = mode === 'page' ? 'man' : 'man-panel';
  root.classList.add('man-reader');
  root.innerHTML = `${lesson?.length ? `<details class="man-lesson" open>
<summary><${sub} class="man-lesson-title">In this ${document.querySelector('.project-steps') ? 'project' : document.querySelector('[data-lesson^="practice-"]') ? 'practice' : 'lesson'}</${sub}><span class="man-lesson-count">${lesson.length} pages</span></summary>
<ul class="man-lesson-list" data-man-lesson></ul></details>` : ''}
<form class="man-search" role="search" data-man-search>
<label class="man-label" for="${uid}-search">Search all manual pages</label>
<div class="man-row"><input class="man-input" id="${uid}-search" type="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" placeholder="A word, an option or a setting"><button type="submit">Search</button></div>
</form>
<div class="man-results" data-man-results hidden></div>
<p class="visually-hidden" role="status" data-man-status></p>
<div class="man-view" data-man-view></div>`;
  const $ = selector => root.querySelector(selector);
  const view = $('[data-man-view]'), results = $('[data-man-results]'), status = $('[data-man-status]');
  const searchForm = $('[data-man-search]'), searchBox = searchForm.querySelector('input');
  let shown = null, findHits = [], findAt = -1;

  const link = (id, anchor, text, extra = '') =>
    `<a href="${esc(id ? pageHref(id, anchor) : SET.href)}" data-man-page="${esc(id)}"${anchor ? ` data-man-anchor="${esc(anchor)}"` : ''}${extra}>${text}</a>`;

  async function drawLesson() {
    const list = $('[data-man-lesson]');
    if (!list) return;
    const idx = await loadIndex();
    list.innerHTML = lesson.map(({page, anchor, note}) => {
      const entry = idx.byId.get(page), target = entry?.anchors.find(a => a.id === anchor);
      if (!entry) return '';
      return `<li>${link(page, null, `<span class="man-lesson-name">${esc(entry.title)}</span>`, ' class="man-lesson-page"')}
<p class="man-lesson-note">${esc(note)}</p>${target ? `<p class="man-lesson-jump">${link(page, anchor, `Go to <code>${esc(target.label)}</code>`)}</p>` : ''}</li>`;
    }).join('');
  }

  // Every page, by kind, with the line of its NAME section.
  async function drawIndex() {
    const idx = await loadIndex();
    shown = null;
    const groups = [['Commands', page => ['1', '8'].includes(page.section)], ['Configuration files', page => page.section === '5'],
      ['How the kernel works', page => page.section === '7'], ['Kernel documentation', page => !page.section]];
    view.innerHTML = `<${heading} class="man-title" tabindex="-1">All manual pages</${heading}>
<p class="man-from">${esc(idx.pages.length)} pages from ${esc(idx.distribution)}, each whole, with its licence at the end.
<a href="${esc(new URL('NOTICE.md', SET).href)}">Notices and licences of the manual pages</a></p>
${groups.map(([name, test]) => `<${sub} class="man-group">${esc(name)}</${sub}><ul class="man-pages">${idx.pages.filter(test).map(page =>
      `<li>${link(page.id, null, `<span class="man-lesson-name">${esc(page.title)}</span> <span class="man-lesson-what">${esc(page.description)}</span>`)}</li>`).join('')}</ul>`).join('')}`;
    if (mode === 'page') document.title = 'Manuals · Network Lab';
  }

  // One page, whole. Its links to other pages open them here.
  async function drawPage(id) {
    const idx = await loadIndex(), entry = idx.byId.get(id);
    if (!entry) {
      view.innerHTML = `<${heading} class="man-title" tabindex="-1">No such page</${heading}><p>The course has no manual page ${esc(id)}. ${link('', null, 'All manual pages', ' data-man-index')}</p>`;
      shown = null;
      return;
    }
    const file = new URL(entry.file, SET);
    const response = await fetch(file);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    const sections = entry.anchors.filter(a => a.kind === 'section');
    view.innerHTML = `<${heading} class="man-title" tabindex="-1"><span class="man-title-name">${esc(entry.title)}</span> <span class="man-title-what">${esc(entry.description)}</span></${heading}>
<p class="man-from">From Debian 12, ${esc(entry.package)} ${esc(entry.version)}. Its licence and source are at the end of the page. ${link('', null, 'All manual pages', ' data-man-index')}</p>
<details class="man-contents"><summary>Sections of this page</summary><ol class="man-contents-list">${sections.map(a => `<li>${link(id, a.id, esc(a.label))}</li>`).join('')}</ol></details>
<form class="man-find" data-man-find>
<label class="man-label" for="${uid}-find">Find in this page</label>
<div class="man-row"><input class="man-input" id="${uid}-find" type="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
<button type="submit" data-man-next>Next</button><button type="button" data-man-previous>Previous</button></div>
<p class="man-status" role="status" data-man-found></p>
</form>
<div class="man-body" data-man-body>${html}</div>`;
    shown = id;
    const body = view.querySelector('[data-man-body]');
    for (const a of body.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href');
      if (/^[a-z]+:/i.test(href)) {
        if (mode === 'panel' && /^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
        continue;
      }
      if (href.startsWith('#')) { a.href = pageHref(id, href.slice(1)); a.dataset.manPage = id; a.dataset.manAnchor = href.slice(1); continue; }
      const m = /^([^/#]+)\.html(?:#(.*))?$/.exec(href);
      if (m && idx.byId.has(m[1])) { a.href = pageHref(m[1], m[2]); a.dataset.manPage = m[1]; if (m[2]) a.dataset.manAnchor = m[2]; continue; }
      a.href = new URL(href, file).href;
    }
    // A block that is wider than the page scrolls inside itself, and says so.
    requestAnimationFrame(() => {
      for (const block of body.querySelectorAll('pre, .table-wrap')) if (block.scrollWidth > block.clientWidth + 1) {
        block.tabIndex = 0;
        block.setAttribute('role', 'region');
        block.setAttribute('aria-label', block.matches('pre') ? 'Example, scrolls sideways' : 'Table, scrolls sideways');
      }
    });
    mountFind(view.querySelector('[data-man-find]'), body);
    if (mode === 'page') document.title = `${entry.title} · Manuals · Network Lab`;
  }

  // Find in this page: each match is marked, and Next and Previous move between them.
  function mountFind(form, body) {
    const box = form.querySelector('input'), found = form.querySelector('[data-man-found]');
    const clear = () => {
      for (const mark of body.querySelectorAll('mark.man-hit')) mark.replaceWith(...mark.childNodes);
      body.normalize();
      findHits = []; findAt = -1;
    };
    const go = step => {
      if (!findHits.length) return;
      findHits[findAt]?.classList.remove('is-current');
      findAt = (findAt + step + findHits.length) % findHits.length;
      findHits[findAt].classList.add('is-current');
      findHits[findAt].scrollIntoView({block: 'center'});
      found.textContent = `${findAt + 1} of ${findHits.length}`;
    };
    let last = '';
    const run = () => {
      const word = box.value.trim().toLowerCase();
      if (word === last) return go(1);
      last = word;
      clear();
      if (!word) { found.textContent = ''; return; }
      const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT), nodes = [];
      while (walker.nextNode()) if (walker.currentNode.nodeValue.toLowerCase().includes(word)) nodes.push(walker.currentNode);
      for (const node of nodes) {
        let rest = node;
        for (let at; (at = rest.nodeValue.toLowerCase().indexOf(word)) >= 0;) {
          const hit = rest.splitText(at);
          rest = hit.splitText(word.length);
          const mark = document.createElement('mark');
          mark.className = 'man-hit';
          hit.replaceWith(mark);
          mark.append(hit);
          findHits.push(mark);
        }
      }
      if (!findHits.length) found.textContent = `Not in this page: ${box.value.trim()}`;
      else go(1);
    };
    form.addEventListener('submit', event => { event.preventDefault(); run(); });
    form.querySelector('[data-man-previous]').addEventListener('click', () => { if (box.value.trim().toLowerCase() !== last) run(); else go(-1); });
    box.addEventListener('keydown', event => { if (event.key === 'Enter' && event.shiftKey) { event.preventDefault(); go(-1); } });
  }

  // Mark the target of a link to one part of a page, and bring it into view.
  function mark(anchor, focus) {
    for (const old of view.querySelectorAll('.is-target')) old.classList.remove('is-target');
    const body = view.querySelector('[data-man-body]');
    const target = anchor && body && [...body.querySelectorAll('[id]')].find(node => node.id === anchor);
    const title = view.querySelector('.man-title');
    if (!target) {
      title?.scrollIntoView({block: 'start'});
      if (focus) title?.focus({preventScroll: true});
      return null;
    }
    target.classList.add('is-target');
    // An option's text follows its name: a dd after a dt, or an indented block after a paragraph.
    const next = target.nextElementSibling;
    if (target.matches('dt') && next?.matches('dd') || target.matches('.Pp') && next?.matches('.Bd-indent')) next.classList.add('is-target');
    if (target.matches('h1, h2, h3')) target.closest('section')?.classList.add('is-target');
    target.closest('details')?.setAttribute('open', '');
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.scrollIntoView({block: 'start'});
    if (focus) target.focus({preventScroll: true});
    return target;
  }

  // Show a page (and the part of it), all pages (id null), or a search.
  let queue = Promise.resolve();
  function show(id, anchor, {focus = false, push = false} = {}) {
    queue = queue.then(async () => {
      try {
        hideResults();
        if (!id) await drawIndex();
        else if (id !== shown) await drawPage(id);
        if (mode === 'page' && push) {
          const url = id ? pageHref(id, anchor) : SET.href;
          if (url !== location.href) history.pushState({id, anchor}, '', url);
        }
        root.dataset.page = id ?? '';
        return mark(anchor, focus);
      } catch (error) {
        view.innerHTML = `<${heading} class="man-title" tabindex="-1">The page did not load</${heading}><p>${esc(error.message)}. Without a connection, Manuals works only after it has been opened once with one.</p>`;
        shown = null;
      }
    });
    return queue;
  }

  function hideResults() { results.hidden = true; results.innerHTML = ''; status.textContent = ''; }

  // Search every page: a page's title and description, its options and settings, its
  // section headings, then its text. Every word has to be there.
  async function find(query) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return hideResults();
    let data;
    try { data = await loadSearch(); } catch (error) {
      results.hidden = false;
      results.textContent = `The search did not load: ${error.message}. Without a connection, it works only after Manuals has been opened once with one.`;
      return;
    }
    const has = text => { const low = text.toLowerCase(); return words.every(word => low.includes(word)); };
    const plain = text => text.replace(/<[^>]*>?/g, ' ').replace(/\s+/g, ' ').trim();
    const hits = [], whole = query.trim().toLowerCase();
    for (const page of data.pages) {
      if (has(`${page.t} ${page.d}`)) hits.push({rank: 1, page, anchor: null, label: page.d});
      for (const [label, anchor] of page.o) if (has(label)) hits.push({rank: anchor.toLowerCase() === whole || label.toLowerCase().split(/[\s,]+/)[0] === whole ? 0 : 2, page, anchor, label});
      for (const [label, anchor] of page.h) if (has(label)) hits.push({rank: 3, page, anchor, label});
      for (const [anchor, text] of page.c) if (has(plain(text)) && !hits.some(hit => hit.page === page && hit.anchor === anchor)) hits.push({rank: 4, page, anchor, label: plain(text)});
    }
    // The shorter of two equal options first: it is the entry for that name, not a mention.
    hits.sort((a, b) => a.rank - b.rank || (a.rank <= 2 ? a.label.length - b.label.length : 0));
    const top = hits.slice(0, 50);
    results.hidden = false;
    results.innerHTML = `<p class="man-results-head"><span>${hits.length ? `${hits.length} ${hits.length === 1 ? 'place' : 'places'} found${hits.length > top.length ? `, the first ${top.length} shown` : ''}` : `Nothing found for ${esc(query.trim())}.`}</span> <button type="button" data-man-results-close>Close the results</button></p>
<ol class="man-results-list">${top.map(({page, anchor, label}) => `<li>${link(page.id, anchor, `<span class="man-lesson-name">${esc(page.t)}${anchor ? ` <span class="man-at">${esc(anchor)}</span>` : ''}</span>`)}<span class="man-result-text">${esc(label.length > 160 ? label.slice(0, 157) + '…' : label)}</span></li>`).join('')}</ol>`;
    status.textContent = hits.length ? `${hits.length} places found.` : 'Nothing found.';
    results.querySelector('[data-man-results-close]').addEventListener('click', () => { hideResults(); searchBox.focus(); });
  }
  searchForm.addEventListener('submit', event => { event.preventDefault(); find(searchBox.value); });
  let timer;
  searchBox.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => find(searchBox.value), 250); });

  // Links inside the reader open in the reader. With a key held they open as links do.
  root.addEventListener('click', event => {
    const a = event.target.closest?.('a[data-man-page], a[data-man-index]');
    if (!a || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (a.hasAttribute('data-man-index')) return show(null, null, {focus: true, push: true});
    show(a.dataset.manPage, a.dataset.manAnchor ?? null, {focus: true, push: true});
  });

  drawLesson().catch(() => {});
  return {show, get page() { return shown; }, root};
}

// The Manuals control in the header and its panel, on every page of the course.
// A lesson names its pages in <script type="application/json" data-lesson-manuals>.
export function mountManualsControl({actions}) {
  if (!actions || location.pathname.startsWith(SET.pathname) && document.querySelector('[data-man-reader]')) return null;
  let lesson = null;
  try { lesson = JSON.parse(document.querySelector('script[data-lesson-manuals]')?.textContent ?? 'null')?.pages ?? null; } catch {}
  const button = document.createElement('button');
  button.type = 'button'; button.id = 'manuals-open'; button.className = 'lab-header-control';
  button.dataset.headerAction = 'manuals';
  for (const [name, value] of Object.entries({'aria-haspopup': 'dialog', 'aria-controls': 'manuals-dialog', 'aria-expanded': 'false', 'aria-label': 'Manuals', title: 'Manuals'}))
    button.setAttribute(name, value);
  button.innerHTML = `<span class="lab-header-visual" aria-hidden="true">${icon('menu_book')}</span><span class="lab-header-label" data-header-label aria-hidden="true">Manuals</span>`;
  const settings = actions.querySelector(':scope > #app-status-open');
  if (settings) settings.before(button); else actions.append(button);

  const panel = document.createElement('section');
  panel.id = 'manuals-dialog'; panel.className = 'man-panel';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', 'manuals-title'); panel.setAttribute('popover', 'auto');
  panel.innerHTML = `<div class="man-panel-top"><h2 class="man-panel-title" id="manuals-title">Manuals</h2>
<a class="man-own" href="${esc(SET.href)}" data-man-own>Open as a page</a><button type="button" data-man-close>Close</button></div><div data-man-panel-reader></div>`;
  document.body.append(panel);
  const own = panel.querySelector('[data-man-own]'), close = panel.querySelector('[data-man-close]');
  let reader = null, returnFocus = button;
  const opened = () => panel.matches(':popover-open');
  const fit = () => {
    const header = button.closest('header')?.getBoundingClientRect();
    panel.style.setProperty('--man-top', Math.max(8, Math.round(header ? header.bottom : 8)) + 'px');
  };
  const follow = () => { own.href = reader?.page ? pageHref(reader.page) : SET.href; };

  // Open the panel, at a page and a part of it if given. focus: 'close' or 'page'.
  async function open(id, anchor, {focus = 'close'} = {}) {
    if (!opened()) {
      const active = document.activeElement;
      returnFocus = active && active !== document.body && !panel.contains(active) ? active : button;
      fit();
      panel.showPopover();
    }
    button.setAttribute('aria-expanded', 'true');
    if (focus === 'close') close.focus({preventScroll: true});
    if (!reader) {
      reader = createReader(panel.querySelector('[data-man-panel-reader]'), {mode: 'panel', lesson});
      panel.addEventListener('click', () => setTimeout(follow, 0));
      if (!id) id = lesson?.[0]?.page ?? null;
      const shown = reader.show(id, anchor ?? null, {focus: focus === 'page'});
      shown.then(() => { follow(); if (!anchor && focus !== 'page') panel.scrollTop = 0; });
      keepOffline();
      return shown;
    }
    if (id !== undefined) await reader.show(id, anchor ?? null, {focus: focus === 'page'});
    follow();
  }
  const shut = (restore = true) => {
    if (opened()) panel.hidePopover();
    button.setAttribute('aria-expanded', 'false');
    if (restore) (returnFocus?.isConnected ? returnFocus : button).focus({preventScroll: true});
  };
  button.addEventListener('click', () => opened() ? shut() : open());
  close.addEventListener('click', () => shut());
  panel.addEventListener('toggle', event => {
    button.setAttribute('aria-expanded', String(event.newState === 'open'));
    if (event.newState === 'closed' && panel.contains(document.activeElement)) (returnFocus?.isConnected ? returnFocus : button).focus({preventScroll: true});
  });
  panel.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); shut(); } });
  addEventListener('resize', () => { if (opened()) fit(); });
  // A lesson's terminal opens a page here (lab.mjs).
  addEventListener('network-lab:open-manual', event => open(event.detail?.page ?? null, event.detail?.anchor ?? null, {focus: 'page'}));
  return {open, close: shut, button, panel};
}

// The reader's own page: manuals/?page=ip-route.8#via.
export function mountReaderPage(element) {
  const reader = createReader(element, {mode: 'page', heading: 'h2'});
  const fromAddress = focus => {
    const id = new URLSearchParams(location.search).get('page');
    const anchor = decodeURIComponent(location.hash.slice(1)) || null;
    return reader.show(id, anchor, {focus});
  };
  addEventListener('popstate', () => fromAddress(true));
  addEventListener('hashchange', () => fromAddress(true));
  fromAddress(false).then(() => keepOffline()).then(saved => { element.dataset.offline = saved ? 'saved' : 'not-saved'; });
  return reader;
}
