// A lesson as four steps, in the shared lesson form (course-parts.css). The page has
// <ol class="steps"> with all four steps open, so that it is whole without scripts
// and on paper. Here each title becomes a button and one step is open. Nothing
// opens or closes by itself, nothing is locked, and a tap on any row opens that
// step. It follows C Foundry's chapters/steps.mjs, without its editor.
//
// From 70rem the lesson's picture stays on the left in the bench, and the steps
// change beside it (the lesson moves its picture: changed(step, wide)).

const WIDE = '(min-width: 70rem)';
export const STEPS = ['read', 'run', 'why', 'fix'];

function make(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function mountSteps(form, {changed = () => {}} = {}) {
  const list = form.querySelector('.steps');
  const bench = make('div', 'steps-bench');
  list.before(bench);
  const rows = STEPS.map((id, index) => {
    const item = list.querySelector(`[data-step=${id}]`), heading = item.querySelector('.step-title'), body = item.querySelector('.step-body');
    const button = make('button'), name = make('span', 'step-name', heading.textContent), result = make('span', 'step-result');
    button.type = 'button';
    // The step's address leads to its button.
    button.id = heading.id;
    heading.removeAttribute('id');
    body.id = button.id + '-body';
    button.setAttribute('aria-controls', body.id);
    button.append(make('span', 'visually-hidden', `Step ${index + 1} of ${STEPS.length}: `), name, result);
    heading.replaceChildren(button);
    return {id, item, body, button, result};
  });
  const row = id => rows.find(step => step.id === id);
  const media = matchMedia(WIDE);
  let current = null;

  function layout() {
    form.classList.toggle('is-wide', media.matches);
    changed(current, media.matches);
  }

  // Opens one step, or none. focus: the step's button takes the focus.
  function open(id, {focus = false} = {}) {
    current = id;
    for (const step of rows) {
      const on = step.id === id;
      step.body.hidden = !on;
      step.button.setAttribute('aria-expanded', String(on));
      if (on) step.button.setAttribute('aria-current', 'step');
      else step.button.removeAttribute('aria-current');
    }
    layout();
    if (id) {
      const step = row(id);
      if (focus) step.button.focus({preventScroll: true});
      step.item.scrollIntoView({block: 'nearest'});
    }
  }

  for (const step of rows) step.button.addEventListener('click', () => open(current === step.id ? null : step.id));
  media.addEventListener('change', layout);
  form.classList.add('is-steps');

  return {
    open,
    bench,
    get current() { return current; },
    body: id => row(id).body,
    // A step's mark: 'done' (a tick), 'missed' (a cross) or '' (its number), and its result.
    mark(id, state, result = '') {
      const step = row(id);
      step.item.classList.toggle('is-done', state === 'done');
      step.item.classList.toggle('is-missed', state === 'missed');
      if (step.result.textContent !== result) step.result.textContent = result;
    },
  };
}
