// A project, at the end of a part or in the part "Rebuild real systems": one network that the learner builds and mends
// in four to six steps, with the hosts in this tab (lab.mjs). It follows C Foundry's projects. The page lists the steps in
// <ol class="steps project-steps">, each with its text, its closed hints and its outline. The terminal,
// Check and Reset network (the bench) stand in the step that the learner is at, and move with the
// learner. The network goes on from step to step as the learner left it.
//
// mountProject({id, name, machine, scenario, steps, place, plural, noun, files}). machine can have tools (programs.mjs). place (optional) is what
// the page calls the network: 'the office'. The default is 'the network'. With plural: true it can be
// 'the two machines'. noun is as in lesson-form.mjs. files (optional) is mountFiles of
// file-field.mjs, for a project with fields in which the learner changes a file of a host. A field stands in the step-body of the step
// that it belongs to, and each step has files of its own. When a step begins, its files are there, with exactly the text that the page has.
// Each step:
//   begin     (optional) what changes in the network when the step begins: a fault of the scenario (not for step 1)
//   start     the faults that build the start of the step from nothing, in order: for a reload and for
//             Reset network
//   hosts, chips, checks, hintChecks, hint(ok, wrong), answer   as in lesson-form.mjs
//   first     (optional) checks that run before all others, because they wait for something to settle. They only choose a
//             hint, or count in also
//   also(ok)  (optional) what must be true beside checks, such as one of two hintChecks
//   passed    what the page says when the step has passed
//   question  (optional) a word to type, or a choice, as in askQuestion of lesson-form.mjs. The step has a [data-question] for it.
//             A step without checks is decided by its question alone, and has no Check, hint and answer. A step with both needs both
//
// Kept in this browser (progress.mjs): {stage, tries, done}. stage is how many steps have passed, and tries the wrong Checks of
// the step that the learner is at. A step with a question also keeps misses, its wrong answers, and half, the part of a step
// with both that is done: 'check' or 'question'. A project with fields also keeps files, the learner's texts. The network is not kept, so a later visit builds the start of the step.
import { mountSteps } from './steps.mjs';
import { mountTerminal } from './lab.mjs';
import { askQuestion, mountAgain, mountMachine, runChecks, TRIES } from './lesson-form.mjs';
import { read, write } from './progress.mjs';

const article = document.querySelector('article[data-lesson]');
const $ = selector => article.querySelector(selector);

export function mountProject({id, name, machine, scenario, steps, place: called = 'the network', plural = false, noun = 'hosts', files}) {
  const kept = read(id), last = steps.length - 1, Called = called[0].toUpperCase() + called.slice(1);
  const record = {stage: Number.isSafeInteger(kept?.stage) ? Math.min(Math.max(kept.stage, 0), steps.length) : 0, tries: kept?.tries || 0, done: kept?.done === true};
  // Only a step with a question has these two, so what other projects keep has the same three names as before.
  if (kept?.misses) record.misses = kept.misses;
  if (['check', 'question'].includes(kept?.half)) record.half = kept.half;
  if (files && kept?.files && typeof kept.files === 'object') record.files = kept.files;
  // Another tab can have come further: what it kept stays, also when this one saves a wrong Check.
  const save = () => {
    const other = read(id), further = Number.isSafeInteger(other?.stage) && other.stage > record.stage;
    write(id, {...further ? {stage: other.stage, tries: other.tries || 0, misses: other.misses, half: other.half, files: record.files} : record, done: record.done || other?.done === true});
  };
  const form = $('.lesson-form'), bench = $('[data-bench]'), feedback = $('[data-fix-feedback]');
  const checkButton = $('[data-check]'), resetButton = $('[data-reset-network]');
  // The step that the learner is at. passed: its check has passed, and the learner has not gone on yet.
  // rebuilt: after that, Reset network or a reload built the start of this step again, without the learner's work.
  let at = Math.min(record.stage, last), passed = record.done, rebuilt = record.half === 'check', checking = false, moving = false, terminal = null, list = null;
  const network = n => [scenario, `${called} at step ${n + 1}`, steps[n].start.join(' ')];
  const again = mountAgain(id, `Start this project again? This clears the marks of its steps. Other lessons stay as they are.`);
  const lab = mountMachine(machine, () => show(), noun);
  const questions = steps.map((step, n) => step.question && mountStepQuestion(step, n));
  const fields = steps.map((step, n) => {
    const root = article.querySelector(`[data-step="${n + 1}"]`);
    return files && root.querySelector('[data-file]') ? files({root, lab, network: network(n), record, save}) : null;
  });
  const checked = () => passed || !steps[at].checks || record.half === 'check', answered = () => passed || !steps[at].question || record.half === 'question';

  function say(state, html) {
    feedback.hidden = false;
    feedback.classList.toggle('is-wrong', state === 'wrong');
    feedback.innerHTML = html;
  }

  function show() {
    if (!list) return;
    steps.forEach((step, n) => {
      const done = n < record.stage || record.done;
      list.mark(String(n + 1), done ? 'done' : '', done ? 'Done' : '');
      // A step that the learner is not at says so in place of the terminal.
      list.body(String(n + 1)).querySelector('[data-later]').hidden = n <= at;
      questions[n]?.show(n);
      fields[n]?.lock(n > at ? null : n < at);
      fields[n]?.show();
    });
    checkButton.disabled = checking || moving;
    checkButton.textContent = checking ? 'Checking…' : 'Check';
    checkButton.hidden = !steps[at].checks || checked() && !record.done;
    resetButton.disabled = checking || moving;
    const on = form.querySelector('[data-next]');
    if (on) on.disabled = moving;
    $('[data-donebar]').hidden = !record.done;
    form.classList.toggle('is-onward', record.done);
    again.hidden = !(record.stage || record.tries || record.misses || record.half || record.done);
  }

  // What the page says once the step has passed, with the way on. A finished project also says it on a later visit.
  // In a step with a question it stands under the question, which is the last thing in the step.
  function tellPassed() {
    const question = questions[at];
    if (question) {
      feedback.hidden = !steps[at].checks;
      if (steps[at].checks) say('', '<strong>The Check has passed.</strong>');
      question.say(true, steps[at].question.right + steps[at].passed);
    } else say('', steps[at].passed);
    if (at === last) return;
    const on = document.createElement('button');
    on.type = 'button';
    on.className = 'primary';
    on.dataset.next = '';
    on.textContent = `Go to step ${at + 2}`;
    on.addEventListener('click', goOn);
    const line = document.createElement('p');
    line.className = 'step-next';
    line.append(on);
    (question?.reply ?? feedback).append(line);
  }

  // The step has passed: its mark, and the way on, which takes the focus of what the learner used, in case that goes away.
  function finish(from) {
    const onward = document.activeElement === from || document.activeElement === document.body;
    passed = true;
    record.stage = Math.max(record.stage, at + 1);
    record.tries = 0;
    delete record.misses;
    delete record.half;
    record.done = record.done || at === last;
    save();
    tellPassed();
    if (onward) form.querySelector('[data-next]')?.focus({preventScroll: !questions[at]});
  }

  // One part of a step with both is done. What the learner used goes away, so the focus goes to the other part.
  function finishHalf(half, from) {
    const onward = document.activeElement === from || document.activeElement === document.body;
    record.half = half;
    save();
    tellHalf();
    if (onward) (half === 'check' ? questions[at].box.querySelector('button') : checkButton).focus({preventScroll: true});
  }

  function tellHalf() {
    if (record.half === 'check') say('', '<strong>The Check has passed.</strong> The question below is the other part of this step.');
    if (record.half === 'question') questions[at].say(true, `${steps[at].question.right}<p>The other part of this step is the network: choose <strong>Check</strong> when you have done it.</p>`);
  }

  // The question of a step. It shows when the learner has come to the step, and keeps its answer.
  function mountStepQuestion(step, n) {
    const box = article.querySelector(`[data-step="${n + 1}"] [data-question]`);
    const question = askQuestion(box, step.question, {
      misses: () => record.misses ?? 0,
      missed() {
        record.misses = (record.misses ?? 0) + 1;
        save();
        show();
      },
      right() {
        if (checked()) finish(document.activeElement);
        else finishHalf('question', document.activeElement);
        show();
      },
    });
    return {...question, show() {
      box.hidden = n > at;
      question.lock(n < at || n === at && answered());
      // A step that the learner has left keeps its answer, without the way on, also on a later visit.
      if (n < at && (question.reply.hidden || question.reply.querySelector('[data-next]'))) question.say(true, step.question.right + step.passed);
    }};
  }

  async function check() {
    if (checking || moving) return;
    if (!lab.booted) return say('wrong', lab.notReady());
    if (fields[at]?.unsaved()) return say('wrong', `You have changed ${fields[at].unsaved()}, and not saved it yet. Choose <strong>Save</strong> first.`);
    checking = true;
    lab.interrupt();
    show();
    say('', 'Checking… This can take some seconds.');
    const step = steps[at], ok = await runChecks(lab, network(at), [...(step.first ?? []), ...step.checks, ...(step.hintChecks ?? [])]);
    checking = false;
    if (!ok) say('wrong', 'The check did not run. Choose <strong>Reset network</strong>, and try again.');
    else if (step.checks.every(key => ok[key]) && (step.also?.(ok) ?? true)) {
      if (answered()) finish(checkButton);
      else finishHalf('check', checkButton);
    } else {
      record.tries++;
      save();
      say('wrong', `<p><strong>Step ${at + 1} is not done yet.</strong></p>${step.hint(ok, record.tries)}`);
      offerAnswer();
    }
    show();
  }

  // After three wrong Checks of a step its answer is there, closed, also after a reload.
  function offerAnswer() {
    if (steps[at].checks && record.tries >= TRIES) feedback.insertAdjacentHTML('beforeend', `<details class="lesson-try"><summary>Show the answer</summary>${steps[at].answer}</details>`);
  }

  async function goOn() {
    if (moving) return;
    moving = true;
    const from = network(at), left = fields[at];
    lab.interrupt();
    // A Save that still runs belongs to the step that the learner leaves.
    if (left) {
      show();
      await left.hold();
      left.release(false);
    }
    at++;
    passed = false;
    place();
    list.open(String(at + 1), {focus: true});
    list.body(String(at + 1)).closest('.step').scrollIntoView({block: 'start'});
    await (rebuilt ? lab.useNetwork(network(at)) : lab.goOn(from, network(at), steps[at].begin));
    rebuilt = false;
    moving = false;
    show();
  }

  async function reset() {
    if (!lab.booted || checking || moving) return;
    if (fields[at]?.touched() && !confirm('Build the network again? What you wrote in the field goes too, and the first text comes back. To keep your text, choose Cancel and reload the page.')) return;
    moving = true;
    show();
    lab.interrupt();
    let built = false;
    try {
      await fields[at]?.hold();
      lab.forget();
      built = await lab.useNetwork(network(at));
    } catch { /* the machine did not answer: the page says that the network could not be built */ }
    fields[at]?.release(built);
    terminal.clear(built ? `${Called} ${plural ? 'were' : 'was'} built again as ${plural ? 'they were' : 'it was'} at the start of step ${at + 1}.` : `${Called} could not be built. Choose Reset network to try again.`);
    rebuilt = Boolean(steps[at].checks) && checked();
    // The last hint was about the network that is gone.
    tellState();
    moving = false;
    show();
  }

  // The bench stands in the step that the learner is at, with the hosts of this step.
  function place() {
    const step = steps[at];
    list.body(String(at + 1)).append(...[bench, questions[at]?.box].filter(Boolean));
    terminal = mountTerminal($('[data-terminal=project]'), {lab, hosts: step.hosts, network: network(at), chips: step.chips, label: `Terminal output, step ${at + 1}`});
    tellState();
    show();
  }

  // What stands under Check without a Check: that the step has passed, or the answer when it was earned, or nothing.
  function tellState() {
    if (passed) return tellPassed();
    if (!answered()) questions[at].offer();
    say('', '');
    feedback.hidden = !steps[at].checks || record.tries < TRIES;
    offerAnswer();
    tellHalf();
  }

  list = mountSteps(form, {ids: steps.map((step, n) => String(n + 1))});
  steps.forEach((step, n) => {
    const note = document.createElement('p');
    note.className = 'step-later';
    note.dataset.later = '';
    note.textContent = `The terminal ${step.question ? 'and the question of' : 'for'} this step ${step.question ? 'open' : 'opens'} when step ${n} has passed.`;
    list.body(String(n + 1)).append(note);
  });
  checkButton.addEventListener('click', check);
  resetButton.addEventListener('click', reset);
  place();
  // A first visit begins with the introduction, and a later one at the learner's step.
  list.open(String(at + 1), {scroll: at > 0});
  lab.ready().then(running => running && lab.useNetwork(network(at)));
  lab.expect([network(at)]);
  lab.boot();
}
