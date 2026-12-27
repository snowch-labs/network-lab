// A chapter page: a done mark on each lesson that the learner has finished.
import { PREFIX, isDone } from './progress.mjs';

export function mount(main) {
  const rows = [...main.querySelectorAll('.lessons li[data-lesson]')];
  function show() {
    for (const row of rows) {
      const done = isDone(row.dataset.lesson);
      row.classList.toggle('is-done', done);
      const state = row.querySelector('[data-state]');
      if (state) state.textContent = done ? 'Done' : '';
    }
  }
  show();
  const changed = event => { if (event.key === null || event.key?.startsWith(PREFIX)) show(); };
  addEventListener('storage', changed);
  return {unmount() { removeEventListener('storage', changed); }};
}
