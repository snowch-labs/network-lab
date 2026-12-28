// A lesson as four steps, in the shared lesson form (course-parts.css). The page has
// <ol class="steps"> with all four steps open, so that it is whole without scripts
// and on paper. Here each title becomes a button and one step is open. Nothing
// opens or closes by itself, nothing is locked, and a tap on any row opens that
// step. It follows C Foundry's chapters/steps.mjs, without its editor.
//
// There is one column at every width, because commands print long lines and a network's
// picture needs its width too. The shared form's two columns (is-wide) are for a program and
// its steps. The picture stands in the step that is open: the lesson moves it (changed(step)).

export const STEPS = ['read', 'run', 'why', 'fix'];

function make(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function mountSteps(form, {changed = () => {}} = {}) {
  const list = form.querySelector('.steps');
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
  let current = null;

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
    changed(current);
    if (id) {
      const step = row(id);
      if (focus) step.button.focus({preventScroll: true});
      step.item.scrollIntoView({block: 'nearest'});
    }
  }

  for (const step of rows) step.button.addEventListener('click', () => open(current === step.id ? null : step.id));
  form.classList.add('is-steps');

  return {
    open,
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
