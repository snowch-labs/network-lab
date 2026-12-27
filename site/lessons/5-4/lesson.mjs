// Lesson 5.4, Why can't r1 reach r4? The four steps (steps.mjs), the routers in this
// tab (lab.mjs), and the check of the fix step with its hints. The learner's guess,
// step and done mark are kept in this browser (progress.mjs); the output is not, so
// a later visit shows output only after a run.
import { mountSteps } from '../../steps.mjs';
import { createLab, mountTerminal } from '../../lab.mjs';
import { clear, read, write } from '../../progress.mjs';

const ID = 'routers-4';
const RIGHT = 'C';
const EXAMPLE = ['r2-not-forwarding', 'the network of the example'];
const FIX = ['r1-to-r4', 'the network to fix', 'r3-not-forwarding'];
const COMMAND = 'ping -c 3 10.0.23.2';
// The size of lab.bin.gz, for the download's progress.
const BYTES = 24250283;

const article = document.querySelector('article[data-lesson]');
const form = article.querySelector('.lesson-form');
const $ = selector => article.querySelector(selector);
const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// What is kept: {step, guess, marked, ran, done}. marked: a run has shown the answer.
const record = {...read(ID)};
const save = () => write(ID, record);

// The machine's state, between the text above the steps and the steps.
const machine = $('[data-machine]'), machineText = $('[data-machine-text]'), meter = $('[data-machine-meter]');
const lab = createLab({
  base: new URL('./', import.meta.url),
  bytes: BYTES,
  start: EXAMPLE[0],
  status(text, part) {
    machineText.textContent = text;
    meter.hidden = part == null;
    if (part != null) meter.style.setProperty('--part', Math.round(100 * part) + '%');
    machine.classList.toggle('is-ready', lab?.booted === true);
    show();
  },
});

// The pictures: on a wide screen in the bench beside the steps, on a phone in the step.
const example = $('[data-net=example]'), fixNet = $('[data-net=fix]');
const slot = name => $(`[data-slot=${name}]`);
const steps = mountSteps(form, {
  changed(step, wide) {
    if (wide) {
      steps?.bench.replaceChildren(step === 'fix' ? fixNet : example);
      if (step !== 'fix') slot('fix').append(fixNet);
    } else {
      slot(['run', 'why'].includes(step) ? step : 'read').append(example);
      slot('fix').append(fixNet);
    }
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
let ranHere = false, running = false;
async function runExample() {
  if (running) return;
  running = true;
  show();
  if (!lab.booted) {
    output.textContent = 'The routers are still starting. The command runs as soon as they are ready…';
    if (!(await lab.ready())) {
      output.textContent = lab.notReady();
      running = false;
      return show();
    }
  }
  lab.interrupt();
  if (!(await lab.useNetwork(EXAMPLE))) {
    running = false;
    return show();
  }
  const prompt = `<span class="term-cmd">r1# ${esc(COMMAND)}</span>\n`;
  output.innerHTML = prompt;
  const result = await lab.shell(lab.onHost('r1', COMMAND), text => { output.innerHTML = prompt + esc(text); });
  output.innerHTML = prompt + esc(result.text);
  running = false;
  ranHere = true;
  record.ran = true;
  if (/3 received/.test(result.text)) record.marked = true;
  save();
  show();
}

// The choices after the run: the answer, and the learner's own guess, in words.
function markChoices() {
  for (const input of choices) {
    const label = input.closest('.lesson-choice');
    label.querySelector('.lesson-verdict')?.remove();
    const answer = input.value === RIGHT, guess = input.value === record.guess;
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

// Step 4: the terminal, the check and its hints.
const fixFeedback = $('[data-fix-feedback]'), checkButton = $('[data-check]'), resetButton = $('[data-reset-network]');
const donebar = $('[data-donebar]'), again = $('[data-start-again]');
let checks = 0, checking = false;

const terminals = {
  example: mountTerminal($('[data-terminal=example]'), {lab, hosts: ['r1', 'r2', 'r3'], network: EXAMPLE, label: 'Terminal output, the network of the example',
    chips: ['ping -c 3 -W 1 10.0.23.3', 'sysctl net.ipv4.ip_forward', 'sysctl -w net.ipv4.ip_forward=1', 'traceroute -n -q 1 -w 1 -m 4 10.0.23.3', 'ip route', 'ip -br addr']}),
  fix: mountTerminal($('[data-terminal=fix]'), {lab, hosts: ['r1', 'r2', 'r3', 'r4'], network: FIX, label: 'Terminal output, the network to fix',
    chips: ['ping -c 1 -W 1 10.0.34.4', 'traceroute -n -q 1 -w 1 -m 4 10.0.34.4', 'ip route', 'ip -br addr', 'sysctl net.ipv4.ip_forward']}),
};

function result(good, html) {
  fixFeedback.hidden = false;
  fixFeedback.classList.toggle('is-wrong', !good);
  fixFeedback.innerHTML = html;
}
const PASSED = '<strong>Fixed. Lesson 5.4 is done.</strong> r3 forwards again, so r1\'s ping crosses r2 and r3 to reach r4.';

async function check() {
  if (checking) return;
  if (!lab.booted) return result(false, lab.notReady());
  checking = true;
  lab.interrupt();
  show();
  result(true, 'Checking…');
  fixFeedback.classList.remove('is-wrong');
  if (!(await lab.useNetwork(FIX))) {
    checking = false;
    fixFeedback.hidden = true;
    return show();
  }
  const answer = await lab.shell('LAB_TIMEOUT_SCALE=2 lab-check reaches-r4 r1-route-unchanged r3-forwards r2-forwards');
  checking = false;
  const match = answer.text.match(/LAB-CHECK(.*)/), ok = {};
  if (match) for (const pair of match[1].trim().split(/\s+/)) {
    const [name, value] = pair.split('=');
    ok[name] = value === 'pass';
  }
  if (ok['reaches-r4'] && ok['r1-route-unchanged'] && ok['r3-forwards'] && ok['r2-forwards']) {
    record.done = true;
    save();
    result(true, PASSED);
    return show();
  }
  checks++;
  let hint;
  if (ok['r1-route-unchanged'] === false) hint = 'r1\'s route changed. The fault is not on r1: choose Reset network and look at the routers between r1 and r4.';
  else if (ok['r2-forwards'] === false) hint = 'r2 was forwarding, and now it is not. Run <code>sysctl -w net.ipv4.ip_forward=1</code> on r2 to put it back, then look further along the line.';
  else if (ok['r3-forwards'] && !ok['reaches-r4']) hint = 'r3 forwards now. Something else changed on the way: choose Reset network and change only one setting.';
  else if (!ok['r3-forwards'] && ok['r2-forwards'] && checks === 1) hint = 'Run <code>traceroute -n -q 1 -w 1 -m 4 10.0.34.4</code> on r1. The first <code>*</code> is the router that drops the packet.';
  else hint = 'One router between r1 and r4 is not passing packets on. Which one answers for itself, but not for others?';
  result(false, `<strong>Not fixed yet: r1 still cannot reach r4.</strong> ${hint}` + (checks >= 3
    ? '<details class="lesson-try"><summary>Show the answer</summary><p>On r3: <code>sysctl -w net.ipv4.ip_forward=1</code>. traceroute from r1 lists r2 and then a <code>*</code>, so r3 is the router that drops the packets. r3 has the routes, but forwarding was off.</p></details>' : ''));
  show();
}

async function resetNetwork() {
  if (!lab.booted || checking) return;
  resetButton.disabled = true;
  lab.interrupt();
  lab.forget();
  await lab.useNetwork(FIX);
  terminals.fix.clear('The network was rebuilt.');
  if (!record.done) fixFeedback.hidden = true;
  resetButton.disabled = false;
}

// Everything that follows from the state: marks, texts and which button is the main one.
function show() {
  const marked = Boolean(record.marked), guess = record.guess ?? null;
  steps.mark('read', marked && guess ? (guess === RIGHT ? 'done' : 'missed') : '',
    marked ? (guess === RIGHT ? 'Right' : guess ? 'Not right' : 'Answer: C') : guess ? `Your guess: ${guess}` : '');
  steps.mark('run', record.ran ? 'done' : '', record.ran ? 'Done' : '');
  steps.mark('fix', record.done ? 'done' : '', record.done ? 'Fixed: lesson done' : '');
  markChoices();
  $('[data-go-run]').textContent = marked ? 'Go to the result' : guess ? 'Run it' : 'Skip the guess, and run it';
  // One main button: Run until the run has shown its output, then the way on.
  runButton.textContent = running ? 'Running…' : lab?.booted || lab?.failed ? 'Run' : 'Run (the routers are starting)';
  runButton.disabled = running;
  $('[data-try-again]').disabled = running;
  runButton.classList.toggle('primary', !ranHere);
  afterRun.hidden = !ranHere;
  verdict.hidden = !marked;
  verdict.classList.toggle('is-wrong', Boolean(guess) && guess !== RIGHT);
  if (marked) verdict.innerHTML = feedback(guess);
  $('[data-need-run]').hidden = Boolean(record.ran);
  $('[data-explain]').hidden = !record.ran;
  checkButton.disabled = checking;
  checkButton.textContent = checking ? 'Checking…' : 'Check';
  form.classList.toggle('is-onward', Boolean(record.done));
  donebar.hidden = !record.done;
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
  save();
  show();
  steps.open('read', {focus: true});
});
checkButton.addEventListener('click', check);
resetButton.addEventListener('click', resetNetwork);
again.addEventListener('click', () => {
  if (!confirm('Start this lesson again? This clears your guess, your place in the lesson and the done mark of lesson 5.4.')) return;
  clear(ID);
  location.reload();
});

// A passed check still says so on a later visit.
if (record.done) result(true, PASSED);
show();
steps.open(['read', 'run', 'why', 'fix'].includes(record.step) ? record.step : 'read');
lab.boot();
