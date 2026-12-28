// A lesson as four steps, in the shared lesson form (course-parts.css). The page has
// <ol class="steps"> with all four steps open, so that it is whole without scripts
// and on paper. Here each title becomes a button and one step is open. Nothing
// opens or closes by itself, nothing is locked, and a tap on any row opens that
// step. It follows C Foundry's chapters/steps.mjs, without its editor.
//
// There is one column at every width, because commands print long lines and a network's
// picture needs its width too. The shared form's two columns (is-wide) are for a program and
// its steps. The picture stands in the step that is open: the lesson moves it (mountPicture).

export const STEPS = ['read', 'run', 'why', 'fix'];

function make(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// ids: the steps of the page, a lesson's four unless a project gives its own (project.mjs).
export function mountSteps(form, {changed = () => {}, ids = STEPS} = {}) {
  const list = form.querySelector('.steps');
  const rows = ids.map((id, index) => {
    const item = list.querySelector(`[data-step="${id}"]`), heading = item.querySelector('.step-title'), body = item.querySelector('.step-body');
    const button = make('button'), name = make('span', 'step-name', heading.textContent), result = make('span', 'step-result');
    button.type = 'button';
    // The step's address leads to its button.
    button.id = heading.id;
    heading.removeAttribute('id');
    body.id = button.id + '-body';
    button.setAttribute('aria-controls', body.id);
    button.append(make('span', 'visually-hidden', `Step ${index + 1} of ${ids.length}: `), name, result);
    heading.replaceChildren(button);
    return {id, item, body, button, result};
  });
  const row = id => rows.find(step => step.id === id);
  let current = null;

  // Opens one step, or none. focus: the step's button takes the focus. scroll: the step comes into view.
  function open(id, {focus = false, scroll = true} = {}) {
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
      if (scroll) step.item.scrollIntoView({block: 'nearest'});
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

// Scrolls just enough to show everything from one element to another. When that is more than the
// screen holds, it shows the start. In a step that is not open, nothing moves.
export function reveal(from, to, {smooth = false} = {}) {
  if (!from.offsetParent) return;
  const room = 12, top = from.getBoundingClientRect().top - room, bottom = to.getBoundingClientRect().bottom + room;
  const seen = document.documentElement.clientHeight;
  if (top >= 0 && bottom <= seen) return;
  scrollBy({top: top < 0 || bottom - top > seen ? top : bottom - seen,
    behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto'});
}

// The picture of the example's network: it stands in the step that is open, or in the first
// when that one has no place for it. Gives the function that moves it to a step's place.
export function mountPicture(article) {
  const picture = article.querySelector('[data-net=example]'), more = article.querySelector('[data-show-network]');
  let step = null;
  const put = name => article.querySelector(`[data-slot=${name}]`).append(picture);
  const place = () => put(['run', 'why'].includes(step) ? step : 'read');
  // Where the screen has the room, the step that runs the command shows the picture at once, also
  // after a tablet is turned, unless the learner has folded or unfolded it.
  const wide = matchMedia('(min-width: 48rem)');
  let chosen = false;
  const unfold = () => { if (more && wide.matches && !chosen) more.open = true; };
  more?.querySelector('summary').addEventListener('click', () => { chosen = true; });
  wide.addEventListener('change', unfold);
  unfold();
  // Paper leaves out what folds away, so the picture goes back to the first step for it.
  addEventListener('beforeprint', () => put('read'));
  addEventListener('afterprint', place);
  return next => {
    step = next;
    place();
  };
}
