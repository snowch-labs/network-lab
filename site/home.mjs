// The home page: how much of each chapter is done, and a card that starts the
// course or continues it. It follows C Foundry's home.mjs. The lessons come from
// the page's own data (contents.py). A chapter counts every lesson planned for it,
// so a chapter with lessons still to come is never shown as done. Without
// scripts, or with storage blocked, the page is the new visitor's page.
import { PREFIX, read } from './progress.mjs';

// Where to continue: Start before any lesson is done, then the first lesson in
// course order that is not done.
export function plan(records) {
  const done = records.map(record => record?.done === true);
  const count = done.filter(Boolean).length;
  if (!count) return {state: 'start', next: 0, count};
  const next = done.indexOf(false);
  return next < 0 ? {state: 'finished', next: null, count} : {state: 'continue', next, count};
}

// What a chapter's row says: how many of its lessons are online before any is done, then
// how many are done. A chapter is done when every lesson and its task are online and done.
// lessons: the rows online, each {done, task}; planned: the chapter's lessons; total: its rows.
export function progress(lessons, planned, total) {
  const count = lessons.filter(row => row.done).length, online = lessons.filter(row => !row.task).length;
  if (count === total) return 'Done';
  if (count) return lessons.length === total ? `${count} of ${total} done` : `${lessons.filter(row => row.done && !row.task).length} of ${planned} lessons done`;
  return lessons.length === total ? '' : `${online} of ${planned} lessons online`;
}

export function mount(main) {
  const card = main.querySelector('.home-next');
  const data = main.querySelector('[data-course]');
  const link = card?.querySelector('[data-next-link]');
  if (!card || !link || !data) return null;
  const chapters = JSON.parse(data.textContent);
  const lessons = chapters.flatMap(chapter => chapter.lessons.map(lesson => ({...lesson, chapter})));
  const parts = {
    label: card.querySelector('[data-next-label]'),
    title: card.querySelector('[data-next-title]'),
    meter: card.querySelector('[data-next-meter]'),
    progress: card.querySelector('[data-next-progress]'),
  };

  function show() {
    const records = lessons.map(({id}) => read(id));
    const {state, next, count} = plan(records);
    for (const chapter of chapters) {
      const row = main.querySelector(`[data-chapter="${chapter.folder}"]`);
      const rows = chapter.lessons.map(lesson => ({done: records[lessons.findIndex(({id}) => id === lesson.id)]?.done === true, task: /^Task /.test(lesson.text)}));
      row.classList.toggle('is-done', rows.filter(row => row.done).length === chapter.total);
      row.querySelector('[data-state]').textContent = progress(rows, chapter.planned, chapter.total);
    }
    // An optional project or practice page counts for itself, and not towards the course. In a part that is optional as a whole (data-plain) its row does not say so again.
    for (const row of main.querySelectorAll('[data-project], [data-practice]')) {
      const kept = read(row.dataset.project ?? row.dataset.practice), stage = kept?.stage ?? 0, found = Array.isArray(kept?.found) ? kept.found.length : 0;
      row.classList.toggle('is-done', kept?.done === true);
      const state = row.querySelector('[data-state]');
      state.textContent = kept?.done === true ? 'Done' : stage ? `${stage} ${stage === 1 ? 'step' : 'steps'} done` :
        found ? kept.total ? `${found} of ${kept.total} found` : `${found} found` : state.hasAttribute('data-plain') ? '' : 'Optional';
    }
    const total = lessons.length;
    parts.meter.hidden = state === 'start';
    parts.meter.style.setProperty('--part', Math.round(100 * count / total) + '%');
    // Lessons still to come: in a chapter that has a page, or in one that has none. A planned project or practice page has no number, and does not count.
    const more = chapters.some(chapter => chapter.lessons.length < chapter.total) || [...main.querySelectorAll('.home-planned .n')].some(number => number.textContent.trim());
    const online = `the ${total} ${total === 1 ? 'lesson' : 'lessons'}${more ? ' online' : ''}`;
    // The chapters come online in any order, so the next lesson can be some chapters further on.
    const previous = chapters[chapters.indexOf(lessons[next]?.chapter) - 1], from = previous?.number + 1, to = lessons[next]?.chapter.number - 1;
    const gap = state === 'continue' && lessons[next].id === lessons[next].chapter.lessons[0].id && from <= to
      ? ` · ${from === to ? `chapter ${from} is` : `chapters ${from} to ${to} are`} still planned` : '';
    parts.progress.textContent = state === 'start' ? 'Your progress is kept in this browser.' :
      `${count} of ${online} done · your progress is kept in this browser${gap}`;
    if (state === 'finished') {
      // Every lesson that is online is done: the card says so and leads to the last chapter.
      const last = lessons.at(-1).chapter;
      parts.label.textContent = more ? 'Every lesson so far is done' : 'Every lesson is done';
      parts.title.textContent = more ? 'More lessons are planned' : 'You have finished the course';
      link.textContent = 'Review Chapter ' + last.number;
      link.setAttribute('aria-label', `Review Chapter ${last.number}: ${last.title}`);
      link.setAttribute('href', `chapters/${last.folder}/`);
      return last;
    }
    const target = lessons[next];
    parts.label.textContent = state === 'start' ? 'Start' : 'Continue:';
    parts.title.textContent = state === 'continue' ? 'Lesson ' + target.text : target.text;
    link.textContent = state === 'start' ? 'Start' : 'Continue';
    link.setAttribute('aria-label', link.textContent + ': ' + parts.title.textContent);
    link.setAttribute('href', target.href);
    return state === 'continue' ? target.chapter : null;
  }

  show();
  // Work saved in another tab shows here too.
  const changed = event => { if (event.key === null || event.key?.startsWith(PREFIX)) show(); };
  addEventListener('storage', changed);
  return {unmount() { removeEventListener('storage', changed); }};
}
