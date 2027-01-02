// A lesson in the four steps (steps.mjs) with its hosts in this tab (lab.mjs): the guess,
// the run of one command, the terminals, and the check of the network to fix with its hints.
// A lesson's own module gives what is its own: mountLesson({...}). A chapter task has only
// the network to fix: mountTask({...}).
//
// The learner's guess, step and done mark are kept in this browser (progress.mjs); the
// output is not, so a later visit shows output only after a run.
//
// Both take:
//   id        the lesson's id in progress.mjs, such as first-network-1
//   name      what the page calls it: Lesson 1.1, The chapter 1 task
//   machine   {base, engine, bytes, start, tools}: the saved state (lab.mjs)
//   fix       {network, hosts, chips, checks, hintChecks, notYet, hint, answer, passed, word, files}: word (optional) stands
//             in place of "Fixed." where nothing was broken; files (optional) is mountFiles of file-field.mjs, for a page
//             with fields in which the learner changes a file of a host
// A lesson also takes:
//   right     the letter of the answer
//   noun      (optional) what the page calls the machines in it, such as routers. The default is hosts
//   example   {network, hosts, chips, host, command, ran, wide, also}: ran matches the output of a
//             run that shows the answer; wide keeps long lines of output whole, with a scroll;
//             also (optional) {before, after, into, shows, label}: guest lines run before and
//             after the command, in one piece with it; before may stand alone. When shows(text) is true for what after
//             printed, the element into (a selector) shows it, and the element label, which says
//             "one run" for the output that the page came with, says "your run"
//   explain   (optional) [{into, pick, look, mark, host, command}]: the output blocks of What happened (into, a selector).
//             What happened shows no output kept from an earlier run (CDG-203 of the shared design guide). A block without
//             command shows the learner's own output of the example, from the run on this visit that showed the answer:
//             pick(text) (optional) gives the part that it shows. look and mark (optional) are the patterns of what the text
//             explains: a line that a pattern of look matches is picked out, and the words that a pattern of mark matches are
//             marked. The block shows the run only when every pattern is in it. A block with host and command is a chip: a
//             button that runs the command on that host of the example's network when the learner taps it, never before.
//             Until there is a run, a block says how to get one
//   fill      (optional) {selector: text => html or null}: sentences of What happened that give the numbers of the
//             learner's own run, from what the example printed. Each stays hidden until a run gives it html
// A task may also take:
//   question  a one-word answer that the page checks, as a second part of the task (see askQuestion).
//             The task is done when both parts are.
// A network is [scenario, label, fault]. checks must all pass; hintChecks only choose a
// hint. hint(ok, wrong) gives the hint for the result of the checks, {name: true or false}, and
// wrong is how many Checks have failed, this one included.
import { mountPicture, mountSteps, reveal } from './steps.mjs';
import { createLab, mountTerminal } from './lab.mjs';
import { clear, read, write } from './progress.mjs';

const article = document.querySelector('article[data-lesson]');
const $ = selector => article.querySelector(selector);
const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// Wrong checks before the answer is offered.
export const TRIES = 3;

// What happened: a line that the text explains is picked out (look), and the words that it reads are marked (mark).
// The marks are found in each line as printed, with each pattern's own flags, and escaped after. Of two marks that
// overlap, the one that starts first is shown, and at the same start the one whose pattern comes first. The other one is
// not shown, and the page reports it as an error, so that a chapter test (which fails on script errors) finds it.
export function picked(text, {look = [], mark = []}, report = message => console.error(message)) {
  const lines = text.replace(/\s+$/, '').split('\n').map(line => {
    const found = mark.flatMap(pattern => [...line.matchAll(new RegExp(pattern.source, pattern.flags.replace('g', '') + 'g'))]
      .map(match => ({match, pattern}))).filter(({match}) => match[0]).sort((one, two) => one.match.index - two.match.index);
    let html = '', at = 0;
    for (const {match, pattern} of found) {
      if (match.index < at) {
        report(`lesson-form: the mark ${pattern} overlaps an earlier one, and is not shown: "${match[0]}" in "${line}"`);
        continue;
      }
      html += esc(line.slice(at, match.index)) + `<mark class="out-mark">${esc(match[0])}</mark>`;
      at = match.index + match[0].length;
    }
    html += esc(line.slice(at));
    return look.some(pattern => pattern.test(line)) ? `<span class="out-look">${html}</span>` : html + '\n';
  });
  return lines.join('').replace(/\n$/, '');
}

// The hosts' state, above the steps.
export function mountMachine({base, engine, bytes, start, tools}, changed, noun) {
  const machine = $('[data-machine]'), text = $('[data-machine-text]'), meter = $('[data-machine-meter]');
  const lab = createLab({base, engine, bytes, start, tools, noun, status(message, part) {
    text.textContent = message;
    meter.hidden = part == null;
    if (part != null) meter.style.setProperty('--part', Math.round(100 * part) + '%');
    machine.classList.toggle('is-ready', lab?.booted === true);
    changed();
  }});
  return lab;
}

// Runs checks on a network: {name: true or false}, or null when they did not run.
export async function runChecks(lab, network, names) {
  const answer = await lab.useNetwork(network) ? await lab.shell(`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(' ')}`) : null;
  const line = answer?.text.match(/LAB-CHECK (.+)/);
  return line ? Object.fromEntries(line[1].trim().split(/\s+/).map(pair => pair.split('=')).map(([key, value]) => [key, value === 'pass'])) : null;
}

// The network to fix: its terminal, Check with its hints, and Reset network.
function mountFix(lab, record, save, {name, fix, changed, complete = () => true, part = ''}) {
  const feedback = $('[data-fix-feedback]'), checkButton = $('[data-check]'), resetButton = $('[data-reset-network]');
  const terminal = mountTerminal($('[data-terminal=fix]'), {lab, hosts: fix.hosts, network: fix.network, chips: fix.chips,
    label: 'Terminal output, the network to fix'});
  const files = fix.files?.({lab, network: fix.network, record, save});
  const passed = `<strong>${fix.word ?? 'Fixed.'} ${part || `${name} is done.`}</strong> ${fix.passed}`;
  let wrong = 0, checking = false;

  function result(state, html) {
    feedback.hidden = false;
    feedback.classList.toggle('is-wrong', state === 'wrong');
    feedback.innerHTML = html;
  }

  async function check() {
    if (checking) return;
    if (!lab.booted) return result('wrong', lab.notReady());
    if (files?.unsaved()) return result('wrong', `You have changed ${files.unsaved()}, and not saved it yet. Choose <strong>Save</strong> first.`);
    checking = true;
    lab.interrupt();
    show();
    result('', 'Checking…');
    const ok = await runChecks(lab, fix.network, [...fix.checks, ...(fix.hintChecks ?? [])]);
    checking = false;
    if (!ok) result('wrong', 'The check did not run. Choose <strong>Reset network</strong>, and try again.');
    else if (fix.checks.every(key => ok[key])) {
      record.fixed = true;
      record.done = complete();
      save();
      result('', passed);
    } else {
      wrong++;
      result('wrong', `<p><strong>${fix.notYet}</strong></p>${fix.hint(ok, wrong)}` +
        (wrong >= TRIES ? `<details class="lesson-try"><summary>Show the answer</summary>${fix.answer}</details>` : ''));
    }
    changed();
  }

  async function reset() {
    if (!lab.booted || checking) return;
    if (files?.touched() && !confirm('Build the network again? What you wrote in the field goes too, and the first text comes back. To keep your text, choose Cancel and reload the page.')) return;
    resetButton.disabled = true;
    lab.interrupt();
    let built = false;
    try {
      await files?.hold();
      lab.forget();
      built = await lab.useNetwork(fix.network);
    } catch { /* the machine did not answer: the page says that the network could not be built */ }
    files?.release(built);
    terminal.clear(built ? 'The network was rebuilt.' : 'The network could not be built. Choose Reset network to try again.');
    if (!record.fixed && !record.done) feedback.hidden = true;
    resetButton.disabled = false;
  }

  function show() {
    files?.show();
    checkButton.disabled = checking;
    checkButton.textContent = checking ? 'Checking…' : 'Check';
    $('[data-donebar]').hidden = !record.done;
  }
  checkButton.addEventListener('click', check);
  resetButton.addEventListener('click', reset);
  // A passed check still says so on a later visit.
  if (record.fixed || record.done) result('', passed);
  return {show};
}

export function mountAgain(id, question) {
  const again = $('[data-start-again]');
  again.addEventListener('click', () => {
    if (!confirm(question)) return;
    clear(id);
    location.reload();
  });
  return again;
}

// A question that the page checks: a word to type, or a choice (radio inputs), in a [data-question] with a form and a
// [data-question-feedback]. The reply is chosen by what was typed, or by the value of the choice, and the answer is there after
// three wrong tries: {accept, replies: [[pattern, html]], other, answer, right}. The reply does not depend on capitals, unless keepCase is
// true. A form can have several choices, each with a name of its own: they count as one answer, their values in the order of the page with
// a space between them. misses() is how many answers were wrong before; missed() counts one more, and right() follows a right one.
export function askQuestion(box, question, {misses, missed, right}) {
  const form = box.querySelector('form'), reply = box.querySelector('[data-question-feedback]');
  const radios = [...form.querySelectorAll('input[type=radio]')], input = form.querySelector('input:not([type=radio])');
  const choices = [...new Set(radios.map(radio => radio.name))].map(name => radios.filter(radio => radio.name === name));
  const fold = text => question.keepCase ? text : text.toLowerCase();
  // The radio of each choice that together make the right answer.
  const rightOnes = (left = choices, taken = []) => left.length ? left[0].map(radio => rightOnes(left.slice(1), [...taken, radio])).find(Boolean)
    : question.accept.test(fold(taken.map(radio => radio.value).join(' '))) ? taken : undefined;
  function say(good, html) {
    reply.hidden = false;
    reply.classList.toggle('is-wrong', !good);
    reply.innerHTML = html;
  }
  const enough = () => misses() >= TRIES ? `<details class="lesson-try"><summary>Show the answer</summary>${question.answer}</details>` : '';
  form.addEventListener('submit', event => {
    event.preventDefault();
    const picked = choices.map(group => group.find(radio => radio.checked)?.value);
    if (picked.includes(undefined)) return say(false, choices.length > 1 ? 'Choose one answer to each question first.' : 'Choose an answer first.');
    const typed = fold((radios.length ? picked.join(' ') : input.value).trim().replace(/\s+/g, ' '));
    if (!typed) return;
    if (question.accept.test(typed)) return right();
    missed();
    const found = question.replies.find(([pattern]) => pattern.test(typed));
    say(false, (found ? found[1] : question.other) + enough());
  });
  return {
    box, reply, say,
    // The answer that three wrong tries have earned, after a reload.
    offer() { if (enough()) say(true, enough()); },
    // on: the question is answered. A choice then shows the right one, also on a later visit.
    lock(on) {
      for (const part of form.querySelectorAll('input, button')) part.disabled = on;
      if (on && radios.length) for (const radio of rightOnes() ?? []) radio.checked = true;
    },
  };
}

// The task's second part.
function mountQuestion(record, save, question, changed) {
  let wrong = 0;
  const asked = askQuestion($('[data-question]'), question, {
    misses: () => wrong,
    missed() {
      wrong++;
      changed();
    },
    right() {
      record.answered = true;
      record.done = Boolean(record.fixed);
      save();
      asked.say(true, question.right);
      changed();
    },
  });
  if (record.answered) asked.say(true, question.right);
}

export function mountTask({id, name, machine, fix, question}) {
  const record = {...read(id)}, save = () => write(id, record);
  let part = null;
  const task = name[0].toLowerCase() + name.slice(1);
  const again = mountAgain(id, `Start this task again? This clears ${question ? 'both parts' : 'the done mark'} of ${task}.`);
  function show() {
    part?.show();
    again.hidden = !(record.done || record.fixed || record.answered);
    article.querySelector('.lesson-form').classList.toggle('is-onward', Boolean(record.done));
  }
  const lab = mountMachine(machine, show, 'hosts');
  part = mountFix(lab, record, save, question
    ? {name, fix, changed: show, complete: () => Boolean(record.answered), part: 'Part 1 is done.'}
    : {name, fix, changed: show});
  if (question) mountQuestion(record, save, question, show);
  show();
  lab.ready().then(running => running && lab.useNetwork(fix.network));
  lab.expect([fix.network]);
  lab.boot();
}

export function mountLesson({id, name, machine, right, example, fix, noun = 'hosts'}) {
  const form = $('.lesson-form');
  // What is kept: {step, guess, marked, ran, done}. marked: a run has shown the answer.
  const record = {...read(id)}, save = () => write(id, record);
  let steps = null, part = null;
  const lab = mountMachine(machine, () => show(), noun);

  const placePicture = mountPicture(article);
  steps = mountSteps(form, {
    changed(step) {
      placePicture(step);
      if (step && step !== record.step) {
        record.step = step;
        save();
      }
    },
  });

  // Step 1: the guess.
  const choices = [...article.querySelectorAll('[data-choices] input')];
  const feedback = guess => article.querySelector(`template[data-feedback="${guess ?? ''}"]`).innerHTML;
  for (const input of choices) {
    input.checked = input.value === record.guess;
    input.addEventListener('change', () => {
      record.guess = input.value;
      save();
      show();
    });
  }

  // Step 2: the run of the example.
  const output = $('[data-output]'), verdict = $('[data-verdict]'), runButton = $('[data-run]'), afterRun = $('[data-after-run]');
  let ranHere = false, running = false, other = false;
  // A run can print something else than the question is about, above all after the learner
  // changed the network. The page says so, and offers the network as the lesson gave it.
  const otherRun = document.createElement('div');
  otherRun.className = 'lesson-feedback is-wrong';
  otherRun.hidden = true;
  otherRun.innerHTML = '<p role="status">This run does not show what the question is about. If you changed the network, put it back.</p><button type="button">Put the network back, and run again</button>';
  otherRun.querySelector('button').addEventListener('click', () => {
    if (running) return;
    lab.forget();
    output.focus();
    runExample();
  });
  verdict.after(otherRun);
  // The page brings the output into view when a run starts, and with it the verdict and the way on
  // when it ends. A learner who scrolls away during the run, by any means, stays where they are:
  // the page has moved, and the output is not where the page put it. (Folding the picture moves
  // only the output; a change above it can move only the page.)
  const outputTitle = $('#output-title'), outputTop = () => outputTitle.getBoundingClientRect().top;
  async function runExample() {
    if (running) return;
    running = true;
    show();
    // The output keeps its height until the new one is there, so that the page does not jump.
    output.style.minHeight = ranHere ? getComputedStyle(output).height : '';
    output.classList.remove('has-output');
    reveal(outputTitle, output);
    const placed = outputTop(), at = scrollY;
    if (!lab.booted) {
      output.textContent = `The ${noun} are still starting. The command runs as soon as they are ready…`;
      if (!(await lab.ready())) {
        output.textContent = lab.notReady();
        output.style.minHeight = '';
        running = false;
        return show();
      }
    }
    lab.interrupt();
    if (!lab.isUp(example.network)) output.textContent = 'Building the network…';
    if (!(await lab.useNetwork(example.network))) {
      output.textContent = 'The network could not be built. Reload the page to try again.';
      output.style.minHeight = '';
      running = false;
      return show();
    }
    const prompt = `<span class="term-cmd">${example.host}# ${esc(example.command)}</span>\n`;
    output.innerHTML = prompt;
    output.classList.toggle('has-output', Boolean(example.wide));
    // One line for the guest, so that nothing else, such as a check, can come in between.
    // \x1eA stands between what the command prints and what the line after it prints.
    const {also} = example, command = lab.onHost(example.host, example.command);
    const result = await lab.shell([also?.before, command, also?.after && `printf '\\036A\\n'; ${also.after}`].filter(Boolean).join('; '),
      text => { output.innerHTML = prompt + esc(text.split('\x1eA')[0]); });
    const [printed, seen = ''] = result.text.split('\x1eA\n');
    output.innerHTML = prompt + esc(printed);
    other = !example.ran.test(printed);
    explain(other ? '' : printed);
    if (also?.after && !other && also.shows(seen)) {
      $(also.into).textContent = seen.trimEnd();
      $(also.label).textContent = 'your run';
    }
    const stayed = Math.abs(scrollY - at) < 2 || Math.abs(outputTop() - placed) < 60;
    output.style.minHeight = '';
    running = false;
    ranHere = true;
    record.ran = true;
    if (!other) record.marked = true;
    save();
    show();
    if (stayed) reveal(outputTitle, afterRun, {smooth: true});
  }

  // What happened: the learner's own output, never one kept from an earlier run.
  // A wide block keeps its long lines whole only when it has output, so that its note before a run wraps.
  const explained = (example.explain ?? []).map(block => ({...block, box: $(block.into), wide: $(block.into).classList.contains('has-output')}));
  const fills = Object.entries(example.fill ?? {}).map(([selector, from]) => ({box: $(selector), from}));
  const shows = (text, {look = [], mark = []}) => {
    const lines = text.split('\n');
    return look.every(pattern => lines.some(line => pattern.test(line))) && mark.every(pattern => pattern.test(text));
  };
  function waiting({box}, words) {
    box.classList.remove('has-output');
    box.textContent = '';
    box.dataset.empty = words;
  }
  function fill({box, wide}, html) {
    box.classList.toggle('has-output', wide);
    box.innerHTML = html;
  }
  // printed: what the example printed in a run on this visit that shows the answer, or null.
  function explain(printed) {
    for (const block of explained) {
      if (block.command) continue;
      const text = printed == null ? null : block.pick ? block.pick(printed) : printed;
      if (text && shows(text, block)) fill(block, picked(text, block));
      else waiting(block, printed == null ? 'Run the command in step 2 to see your output here.'
        : 'This run does not show every line that the text explains. Run the command again in step 2.');
    }
    for (const {box, from} of fills) {
      const html = printed == null ? null : from(printed);
      box.hidden = html == null;
      box.innerHTML = html ?? '';
    }
  }
  // A chip: the command runs only when the learner taps it, on the example's network.
  for (const block of explained) {
    block.box.dataset.live = block.command ? 'chip' : 'your-run';
    if (!block.command) continue;
    const chip = document.createElement('p');
    chip.className = 'explain-chip';
    chip.innerHTML = `<button type="button">${esc(block.command)}</button>`;
    block.box.before(chip);
    block.box.hidden = true;
    const button = chip.querySelector('button'), line = `<span class="term-cmd">${block.host}# ${esc(block.command)}</span>\n`;
    button.setAttribute('aria-label', `Run ${block.command} on ${block.host}`);
    button.addEventListener('click', async () => {
      block.box.hidden = false;
      if (!lab.booted) return waiting(block, lab.notReady());
      button.disabled = true;
      block.box.innerHTML = line;
      lab.interrupt();
      const result = await lab.typed(example.network, block.host, block.command, text => { block.box.innerHTML = line + esc(text); });
      block.box.innerHTML = result ? line + picked(result.text, block) : 'The network could not be built. Reload the page to try again.';
      button.disabled = false;
    });
  }
  explain(null);

  // The choices after the run: the answer, and the learner's own guess, in words.
  function markChoices() {
    for (const input of choices) {
      const label = input.closest('.lesson-choice');
      label.querySelector('.lesson-verdict')?.remove();
      const answer = input.value === right, guess = input.value === record.guess;
      label.classList.toggle('is-answer', Boolean(record.marked) && answer);
      label.classList.toggle('is-guess', Boolean(record.marked) && guess && !answer);
      input.disabled = Boolean(record.marked);
      if (!record.marked || (!answer && !guess)) continue;
      const line = document.createElement('span');
      line.className = 'lesson-verdict';
      line.textContent = answer && guess ? 'Your guess was right' : answer ? 'This is the answer' : 'Your guess';
      label.append(line);
    }
  }

  // Steps 3 and 4: the terminals and the check.
  mountTerminal($('[data-terminal=example]'), {lab, hosts: example.hosts, network: example.network, chips: example.chips,
    label: 'Terminal output, the network of the example'});
  part = mountFix(lab, record, save, {name, fix, changed: () => show()});
  const again = mountAgain(id, `Start this lesson again? This clears your guess, your place in the lesson and the done mark of lesson ${name.replace(/^Lesson /, '')}.`);

  // Everything that follows from the state: marks, texts and which button is the main one.
  function show() {
    if (!steps || !part) return;
    const marked = Boolean(record.marked), guess = record.guess ?? null;
    steps.mark('read', marked && guess ? (guess === right ? 'done' : 'missed') : '',
      marked ? (guess === right ? 'Right' : guess ? 'Not right' : 'Answer: ' + right) : guess ? `Your guess: ${guess}` : '');
    steps.mark('run', record.ran ? 'done' : '', record.ran ? 'Done' : '');
    steps.mark('fix', record.done ? 'done' : '', record.done ? 'Fixed: lesson done' : '');
    markChoices();
    $('[data-go-run]').textContent = marked ? 'Go to the result' : guess ? 'Run it' : 'Skip the guess, and run it';
    // One main button: Run until the run has shown its output, then the way on.
    runButton.textContent = running ? 'Running…' : lab.booted || lab.failed ? 'Run' : `Run (the ${noun} are starting)`;
    runButton.disabled = running;
    $('[data-try-again]').disabled = running;
    runButton.classList.toggle('primary', !ranHere);
    afterRun.hidden = !ranHere;
    verdict.hidden = !marked || (ranHere && other);
    otherRun.hidden = !(ranHere && other) || running;
    verdict.classList.toggle('is-wrong', Boolean(guess) && guess !== right);
    if (marked) verdict.innerHTML = feedback(guess);
    $('[data-need-run]').hidden = Boolean(record.ran);
    $('[data-explain]').hidden = !record.ran;
    part.show();
    form.classList.toggle('is-onward', Boolean(record.done));
    again.hidden = !(record.guess || record.ran || record.done);
  }

  $('[data-go-run]').addEventListener('click', () => {
    steps.open('run', {focus: true});
    if (!record.marked && !ranHere) runExample();
  });
  runButton.addEventListener('click', runExample);
  $('[data-go-why]').addEventListener('click', () => steps.open('why', {focus: true}));
  $('[data-go-run-step]').addEventListener('click', () => steps.open('run', {focus: true}));
  $('[data-go-fix]').addEventListener('click', () => steps.open('fix', {focus: true}));
  $('[data-try-again]').addEventListener('click', () => {
    record.marked = false;
    record.guess = undefined;
    ranHere = false;
    for (const input of choices) input.checked = false;
    output.textContent = '';
    explain(null);
    save();
    show();
    steps.open('read', {focus: true});
  });

  show();
  steps.open(['read', 'run', 'why', 'fix'].includes(record.step) ? record.step : 'read');
  // The network of the step that is open is ready before the learner needs it.
  lab.ready().then(running => running && lab.useNetwork(record.step === 'fix' ? fix.network : example.network));
  lab.expect([example.network, fix.network]);
  lab.boot();
}
