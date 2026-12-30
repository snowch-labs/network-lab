// The course application on every page: the shared header with Settings (theme
// and "Start the course again"), the Source and licences block, and the page's
// own part: the home page's contents or a chapter's done marks. A lesson page
// loads its own module as well (lessons/<id>/lesson.mjs).
//
// It follows C Foundry's app.mjs with what Network Lab uses of the shared shell.
// Network Lab has no code runner of the shell: each lesson starts its own routers
// in the page (lab.mjs). Its Manuals control is the shell's, with the shared manual reader (manuals.mjs).
//
// Offline: the course is a course of small pages that pins no runtime (shared
// offline-update-design.md). Its machine, lessons/machine/, is one of its own files, so
// Settings saves the whole course with one button (shell/course-offline.mjs), and the
// worker sw.js reads the saved copy, or the files kept from visits, without a connection.
import { mountHeaderControls } from './shell/header-controls.mjs';
import { mountCourseCopy } from './shell/course-copy.mjs';
import { megabytes, mountCourseOffline } from './shell/course-offline.mjs';
import { mountCourseReset } from './shell/course-reset.mjs';
import { isWork } from './progress.mjs';
import * as contents from './home.mjs';
import * as chapter from './chapter.mjs';
import { mountCourseManuals, mountReaderPage, offlineState, removeOldCopy } from './manuals.mjs';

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
  // The part that saves the course comes after these two paragraphs (mountCourseOffline, below).
  dialog.innerHTML = `<div class="status-heading"><h2 id="app-status-title">Settings</h2><button type="button" data-status-close>Close</button></div>
<p>Your progress is kept in this browser. A lesson downloads its hosts, about 38 MB, when it opens. All lessons share one download.</p>
<p data-manuals-offline>Manuals keeps in this browser the manual pages that a lesson names, and each page you open. Save the course below to keep every page.</p>`;
  document.body.append(dialog);
  const close = dialog.querySelector('[data-status-close]'), manuals = dialog.querySelector('[data-manuals-offline]');
  button.addEventListener('click', () => {
    dialog.showModal();
    close.focus();
    // Say what is saved, from what is in this browser's cache, not from a guess.
    offlineState().then(({saved, total}) => {
      if (total && saved >= total) manuals.textContent = `Manuals: all ${total} manual pages are saved in this browser, so Manuals works without a connection.`;
      else if (saved) manuals.textContent = `Manuals: ${saved} of ${total ?? 'the'} manual pages are saved in this browser. Save the course below to keep the rest.`;
    }).catch(() => {});
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (!document.activeElement || document.activeElement === document.body) button.focus({preventScroll: true});
  });
  return dialog;
}

// The lessons, their machine and the manual pages on this device: the files kept from
// visits, and the whole course once the learner saves it in Settings. The worker is sw.js.
const copy = mountCourseCopy({appId: 'network-lab', root: ROOT.href});
// The checks wait for this: the copy has done its work for this visit.
copy.updated.then(() => { window.networkLabOfflineReady = true; });
removeOldCopy();

const actions = document.querySelector('header .header-actions');
if (actions) {
  mountSettings(actions);
  // A lesson's machine has read its files whole when it starts, so Remove has nothing to stop.
  mountCourseOffline({copy, appId: 'network-lab', after: '[data-manuals-offline]', text: {
    saved: {complete: 'Every lesson, its hosts and the manual pages are saved on this device. You can use this course without a connection.'},
    saving: (done, total) => `Saving the lessons, their hosts and the manual pages: ${megabytes(done)} of ${megabytes(total)}. You can close this and keep working.`,
    savedAll: 'Every lesson, its hosts and the manual pages are saved on this device, and every file was checked.',
    removeQuestion: 'Remove the saved lessons, their hosts and the manual pages from this device? Your progress is kept.',
  }});
  mountCourseManuals();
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
const readerPage = document.querySelector('[data-manual-reader]');
if (readerPage) mountReaderPage(readerPage);
