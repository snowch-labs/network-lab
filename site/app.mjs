// The course application on every page: the shared header with Settings (theme
// and "Start the course again"), the Source and licences block, and the page's
// own part: the home page's contents or a chapter's done marks. A lesson page
// loads its own module as well (lessons/<id>/lesson.mjs).
//
// It follows C Foundry's app.mjs with what Network Lab uses of the shared shell.
// Network Lab has no code runner of the shell: each lesson starts its own routers
// in the page (lab.mjs), and has no Manuals panel yet.
import { mountHeaderControls } from './shell/header-controls.mjs';
import { mountCourseReset } from './shell/course-reset.mjs';
import { isWork } from './progress.mjs';
import * as contents from './home.mjs';
import * as chapter from './chapter.mjs';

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
<p>Network Lab has no offline copy yet. Each lesson downloads its routers, about 24 MB, when it opens. Your progress is kept in this browser.</p>`;
  document.body.append(dialog);
  const close = dialog.querySelector('[data-status-close]');
  button.addEventListener('click', () => {
    dialog.showModal();
    close.focus();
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
