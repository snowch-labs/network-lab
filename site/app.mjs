// The course application on every page: the shared header with Settings (theme
// and "Start the course again"), the Source and licences block, and the page's
// own part: the home page's contents or a chapter's done marks. A lesson page
// loads its own module as well (lessons/<id>/lesson.mjs).
//
// It follows C Foundry's app.mjs with what Network Lab uses of the shared shell.
// Network Lab has no code runner of the shell: each lesson starts its own routers
// in the page (lab.mjs). Its Manuals control shows whole manual pages (manuals.mjs).
import { mountHeaderControls } from './shell/header-controls.mjs';
import { mountCourseReset } from './shell/course-reset.mjs';
import { isWork } from './progress.mjs';
import * as contents from './home.mjs';
import * as chapter from './chapter.mjs';
import { mountManualsControl, mountReaderPage, offlineState } from './manuals.mjs';

const ROOT = new URL('./', import.meta.url);
const NAME = 'Network Lab';

// The Settings control and its panel, as C Foundry's status.mjs makes them.
function mountSettings(actions) {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'app-status-open';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', 'app-status-dialog');
  // Disabled until the header controls have decorated it.
  button.disabled = true;
  button.textContent = 'Settings';
  actions.append(button);
  const dialog = document.createElement('dialog');
  dialog.id = 'app-status-dialog';
  dialog.setAttribute('aria-labelledby', 'app-status-title');
  // A course without a complete offline copy says so in Settings (header-and-controls.md).
  dialog.innerHTML = `<div class="status-heading"><h2 id="app-status-title">Settings</h2><button type="button" data-status-close>Close</button></div>
<p>Network Lab has no offline copy of its lessons yet. A lesson downloads its hosts, about 24 MB, when it opens, and needs a connection. The lessons of chapter 1 share one download. Your progress is kept in this browser.</p>
<p data-manuals-offline>Manuals saves the manual pages in this browser the first time it opens with a connection. After that it works without one.</p>`;
  document.body.append(dialog);
  const close = dialog.querySelector('[data-status-close]'), manuals = dialog.querySelector('[data-manuals-offline]');
  button.addEventListener('click', () => {
    dialog.showModal();
    close.focus();
    // Say what is saved, from what is in this browser's cache, not from a guess.
    offlineState().then(({saved, total}) => {
      if (total && saved >= total) manuals.textContent = `Manuals: all ${total} manual pages are saved in this browser, so Manuals works without a connection.`;
      else if (saved) manuals.textContent = `Manuals: ${saved} of ${total ?? 'the'} manual pages are saved in this browser. Open Manuals with a connection to save the rest.`;
    }).catch(() => {});
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (!document.activeElement || document.activeElement === document.body) button.focus({preventScroll: true});
  });
  return dialog;
}

const actions = document.querySelector('header .header-actions');
if (actions) {
  mountSettings(actions);
  mountManualsControl({actions});
  mountCourseReset({appId: 'network-lab', name: NAME, home: ROOT.href, isWork});
}
mountHeaderControls({baseMeta: 'network-lab-base'});

// Source and licences: one closed block in the footer. A link to it opens it.
function reveal(block) {
  const details = block.closest('details');
  if (details) details.open = true;
  block.scrollIntoView({block: 'start'});
  block.focus({preventScroll: true});
}
document.addEventListener('click', event => {
  const link = event.target.closest?.('a[data-source-link]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const block = document.getElementById('source-and-licences');
  if (!block) return;
  event.preventDefault();
  link.closest('#app-status-dialog')?.close();
  reveal(block);
}, true);
if (location.hash === '#source-and-licences') {
  const block = document.getElementById('source-and-licences');
  if (block) reveal(block);
}

const main = document.querySelector('body > main');
if (main?.matches('[data-course-contents]')) contents.mount(main);
else if (main?.matches('[data-chapter-lessons]')) chapter.mount(main);
const readerPage = document.querySelector('[data-man-reader]');
if (readerPage) mountReaderPage(readerPage);
