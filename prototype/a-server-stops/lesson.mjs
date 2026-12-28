// The trial lesson "A server stops". The steps, terminals and machine are Network Lab's (steps.mjs and lab.mjs, copied
// by build.sh and unchanged). New here: the row of visitors (strip.mjs) and the configuration file (config-file.mjs).
import { mountSteps, reveal } from './steps.mjs';
import { createLab, mountTerminal } from './lab.mjs';
import { read, write, clear } from './progress.mjs';
import { mountStrip } from './strip.mjs';
import { mountConfig } from './config-file.mjs';

const ID = 'trial-a-server-stops', RIGHT = 'C', TRIES = 3, SERVERS = ['web1', 'web2', 'web3'];
const NETWORK = ['server-stops', 'the network'];
const article = document.querySelector('article[data-lesson]'), $ = selector => article.querySelector(selector);
const record = {...read(ID)}, save = () => write(ID, record);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const original = await (await fetch('fix-cfg.txt')).text(), {bytes} = await (await fetch('machine.json')).json();

// ---- Times on this device, for the trial ----
const times = new Map(), opened = performance.now();
function timing(name, ms) {
  times.set(name, [...(times.get(name) ?? []), ms / 1000]);
  $('[data-times]').textContent = [...times].map(([key, list]) => `${key}: ${list.map(s => s.toFixed(1)).join(', ')} s`).join('\n') +
    `\nScreen: ${innerWidth} x ${innerHeight}\n${navigator.userAgent}`;
}

// ---- The machine ----
const machineBox = $('[data-machine]'), machineText = $('[data-machine-text]'), meter = $('[data-machine-meter]');
let steps = null, scene = 'example', wanted = 'example', downloaded = 0;
const lab = createLab({base: new URL('./', import.meta.url), bytes, start: NETWORK[0], noun: 'servers', status(message, part) {
  machineText.textContent = message;
  meter.hidden = part == null;
  if (part != null) meter.style.setProperty('--part', Math.round(100 * part) + '%');
  if (part === 1 && !downloaded) { downloaded = performance.now(); timing('Download', downloaded - opened); }
  machineBox.classList.toggle('is-ready', lab?.booted === true);
  show();
}});
// One command on a host, or in the guest itself.
const on = (host, command) => lab.shell(lab.onHost(host, command));
const status = async () => Object.fromEntries((await on('lb', 'echo "show stat" | socat stdio /run/haproxy.sock')).text
  .split('\n').map(line => line.split(',')).filter(f => SERVERS.includes(f[1])).map(f => [f[1], f[17]]));

// ---- The visitors ----
const strips = {example: mountStrip($('[data-strip=example]'), SERVERS), fix: mountStrip($('[data-strip=fix]'), SERVERS)};
const watchers = new Set();
let seen = 0;
addEventListener('visitor', ({detail}) => {
  if (!seen++) timing('Restore, until the first visitor', detail.at - downloaded);
  if (scene === wanted) strips[scene].add(detail);
  for (const watcher of watchers) watcher(detail);
});
// Collects visitors until enough(list) is true, or the time is up.
function watch(enough, limit) {
  return new Promise(resolve => {
    const list = [], end = () => { watchers.delete(look); clearTimeout(timer); resolve(list); };
    const look = visitor => { list.push(visitor); if (enough(list)) end(); };
    const timer = setTimeout(end, limit);
    watchers.add(look);
  });
}

// ---- The two scenes: the example, and the balancer to fix. The guest's `scene` puts everything back. ----
let turn = Promise.resolve();
function setScene(name, {again = false} = {}) {
  wanted = name;
  const job = turn.then(async () => {
    if (scene === name && !again) return;
    strips[name].clear('Setting up the servers…');
    lab.interrupt();
    const from = performance.now(), {text} = await lab.shell(`scene ${name}`);
    timing(`Set up: ${name}`, performance.now() - from);
    scene = name;
    strips[name].clear(/SCENE/.test(text) ? 'Here they come…' : 'The servers could not be set up. Reload the page.');
  });
  turn = job.catch(() => {});
  return job;
}
// A terminal belongs to one scene, which is set up before its command runs.
const labFor = name => new Proxy(lab, {get: (target, key) => key !== 'typed' ? Reflect.get(target, key, target)
  : async (...args) => { await setScene(name); return target.typed(...args); }});

// ---- The steps ----
const stripHome = $('[data-strip=example]').parentElement;
steps = mountSteps($('.lesson-form'), {changed(step) {
  // The row of visitors goes along to the step where the learner may try things.
  (step === 'why' ? $('[data-strip-slot=why]') : stripHome).append($('[data-strip=example]'));
  if (step && step !== record.step) { record.step = step; save(); }
  if (lab.booted && step) setScene(step === 'fix' ? 'fix' : 'example');
}});

// Step 1: the guess.
const choices = [...article.querySelectorAll('[data-choices] input')];
for (const input of choices) {
  input.checked = input.value === record.guess;
  input.addEventListener('change', () => { record.guess = input.value; save(); show(); });
}

// Step 2: the run. It ends when a visitor got an error and enough others got a page.
const runButton = $('[data-run]'), verdict = $('[data-verdict]'), afterRun = $('[data-after-run]'), stripBox = $('[data-strip=example]');
let running = false, ranHere = false, odd = 0;
async function runExample() {
  if (running) return;
  running = true;
  odd = 0;
  show();
  reveal(stripBox, stripBox);
  if (!(await lab.ready())) { strips.example.clear(lab.notReady()); running = false; return show(); }
  await setScene('example', {again: ranHere || scene !== 'example'});
  // First the three servers in turn, so that the learner sees what is usual. web2 stops right after its own
  // turn, so that it has stopped when its next visitor comes. That one gives up after three retries, about 3 s, and always
  // gets the error, because three failed checks take longer. A second visitor may or may not get one.
  await watch(list => SERVERS.every(name => list.slice(-6).some(v => v.server === name)) && list.length >= 6 && list.at(-1).server === 'web2', 20000);
  strips.example.note('web2 stops now.');
  const from = performance.now(), all = watch(list => {
    const at = list.findLastIndex(v => v.code !== '200');
    return at >= 0 && list.length - at > 8 && list.slice(-8).every(v => v.server !== 'web2');
  }, 45000);
  let down = 0;
  await on('web2', 'nginx -s stop 2>/dev/null');
  for (let i = 0; i < 90 && !down; i++) { if ((await status()).web2 === 'DOWN') down = performance.now() - from; else await pause(150); }
  const list = await all, errors = list.filter(v => v.code !== '200');
  if (down) timing('HAProxy marks web2 DOWN', down);
  if (errors[0]) timing('The visitor with the error waited', errors[0].ms);
  odd = errors.length === 1 || errors.length === 2 ? 0 : errors.length ? 2 : 1;
  const line = $('[data-your-run]');
  line.hidden = !errors.length;
  if (errors.length) line.textContent = `In your run, ${errors.length === 1 ? 'one visitor' : errors.length + ' visitors'} waited ${(errors[0].ms / 1000).toFixed(1)} seconds and got an error` +
    (down ? `. The balancer marked web2 as down ${(down / 1000).toFixed(1)} seconds after the command.` : '.');
  running = false;
  ranHere = record.ran = record.marked = true;
  save();
  show();
  reveal(stripBox, afterRun, {smooth: true});
}

// Step 3: the terminal. Step 4: the file, its terminal and the check.
const stat = 'echo "show stat" | socat stdio /run/haproxy.sock | cut -d, -f1,2,18';
const terminals = {
  example: mountTerminal($('[data-terminal=example]'), {lab: labFor('example'), hosts: ['web2', 'web1', 'web3', 'lb', 'visitor'], network: NETWORK,
    chips: ['nginx', 'nginx -s stop', 'curl -s http://shop.example/', stat, 'ss -ltn'], label: 'Terminal output, the example'}),
  fix: mountTerminal($('[data-terminal=fix]'), {lab: labFor('fix'), hosts: ['lb', 'visitor', 'web1', 'web2', 'web3'], network: NETWORK,
    chips: [stat, 'curl -s http://shop.example/', 'ss -ltn'], label: 'Terminal output, the balancer to fix'}),
};
const config = mountConfig($('[data-file]'), {original, timing,
  async run(line, {guest = false} = {}) {
    if (!(await lab.ready())) throw new Error('not started');
    await setScene('fix');
    lab.interrupt();
    let result;
    for (const part of guest ? line.split('\n') : [line]) result = guest ? await lab.shell(part) : await on('lb', part + ' 2>&1');
    return result;
  },
  reloaded() {
    strips.fix.note('The balancer was reloaded.');
    reveal($('[data-reload]'), checkButton, {smooth: true});
  }});

const feedback = $('[data-fix-feedback]'), checkButton = $('[data-check]'), resetButton = $('[data-reset-network]');
let checking = false, wrong = 0;
function result(state, html) {
  feedback.hidden = false;
  feedback.classList.toggle('is-wrong', state === 'wrong');
  feedback.innerHTML = html;
}
const PASSED = '<strong>Fixed. The lesson is done.</strong> The balancer now checks web3 too. It found that web3 is off, and every visitor gets a page from web1 or web2. When web3 is back, it gets visitors again.';
const ANSWER = '<p>The line of web3 has no <code>check</code>, so the balancer never notices that web3 is off. The line should be:</p><pre class="code-block">  server web3 10.0.2.13:80 check</pre><p>Then choose <strong>Reload</strong>, and <strong>Check</strong>.</p>';
// The hint for what the check found, or null when all is well.
async function look() {
  await setScene('fix');
  const inFile = (await on('lb', 'cat /etc/haproxy/haproxy.cfg')).text;
  let now = await status();
  if (!Object.keys(now).length) return '<p>The balancer does not run with these servers. Choose <strong>Test the file</strong> and read what it says, or choose <strong>Reset</strong>.</p>';
  if (config.text.trim() !== inFile.trim()) return '<p>You changed the file, but the balancer has not read it. Choose <strong>Reload</strong> first.</p>';
  if (!now.web3) return '<p>web3 is no longer in the list, so visitors are safe now, but web3 would get none when it is back. Put its line back, and let the balancer find out by itself whether web3 works.</p>';
  if (!now.web1 || !now.web2) return '<p>web1 and web2 both belong in the list. Put their lines back.</p>';
  if (now.web3 === 'no check') return wrong ? '<p>Compare the three <code>server</code> lines. What do web1 and web2 have at the end that web3 does not?</p>'
    : '<p>The balancer still sends visitors to web3. What tells it that a server has stopped? Look at step 3 again.</p>';
  if (now.web1 === 'no check' || now.web2 === 'no check') return '<p>web3 is checked now, but another server has lost its <code>check</code>. All three need it.</p>';
  // Two failed checks take a few seconds after a reload.
  for (let i = 0; i < 80 && !now.web3.startsWith('DOWN'); i++) { await pause(250); now = await status(); }
  if (!now.web3.startsWith('DOWN')) return '<p>web3 answers its checks, so it runs. It should stay off for the repair: choose <strong>Reset</strong> and change only the balancer\'s file.</p>';
  // A visitor who came before the check knew may still be waiting, so the first two do not count.
  const visitors = (await watch(list => list.length === 8, 30000)).slice(2);
  if (visitors.length < 6 || visitors.some(v => v.code !== '200')) return '<p>The balancer knows that web3 is off, but some visitors still get an error. Choose <strong>Check</strong> once more. If it stays, choose <strong>Reset</strong>.</p>';
  return null;
}
checkButton.addEventListener('click', async () => {
  if (checking) return;
  if (!lab.booted) return result('wrong', lab.notReady());
  checking = true;
  lab.interrupt();
  show();
  result('', 'Checking the balancer and the next visitors…');
  const from = performance.now(), hint = await look().catch(() => '<p>The check did not run. Choose <strong>Reset</strong> and try again.</p>');
  timing('Check', performance.now() - from);
  checking = false;
  if (hint === null) { record.done = true; save(); result('', PASSED); }
  else {
    wrong++;
    result('wrong', `<p><strong>Not fixed yet.</strong></p>${hint}` + (wrong >= TRIES ? `<details class="lesson-try"><summary>Show the answer</summary>${ANSWER}</details>` : ''));
  }
  show();
});
resetButton.addEventListener('click', async () => {
  if (!lab.booted || checking) return;
  resetButton.disabled = true;
  config.reset();
  await setScene('fix', {again: true}).catch(() => {});
  terminals.fix.clear('Everything was set up again.');
  if (!record.done) feedback.hidden = true;
  resetButton.disabled = false;
});
if (record.done) result('', PASSED);

// Everything that follows from the state.
function show() {
  if (!steps) return;
  const marked = Boolean(record.marked), guess = record.guess ?? null;
  steps.mark('read', marked && guess ? (guess === RIGHT ? 'done' : 'missed') : '',
    marked ? (guess === RIGHT ? 'Right' : guess ? 'Not right' : 'Answer: ' + RIGHT) : guess ? `Your guess: ${guess}` : '');
  steps.mark('run', record.ran ? 'done' : '', record.ran ? 'Done' : '');
  steps.mark('fix', record.done ? 'done' : '', record.done ? 'Fixed: lesson done' : '');
  for (const input of choices) {
    const label = input.closest('.lesson-choice'), answer = input.value === RIGHT, mine = input.value === guess;
    label.querySelector('.lesson-verdict')?.remove();
    label.classList.toggle('is-answer', marked && answer);
    label.classList.toggle('is-guess', marked && mine && !answer);
    input.disabled = marked;
    if (!marked || (!answer && !mine)) continue;
    const line = document.createElement('span');
    line.className = 'lesson-verdict';
    line.textContent = answer && mine ? 'Your guess was right' : answer ? 'This is the answer' : 'Your guess';
    label.append(line);
  }
  $('[data-go-run]').textContent = marked ? 'Go to the result' : guess ? 'Run it' : 'Skip the guess, and run it';
  runButton.textContent = running ? 'Running…' : lab.booted || lab.failed ? 'Run' : 'Run (the servers are starting)';
  runButton.disabled = $('[data-try-again]').disabled = running;
  runButton.classList.toggle('primary', !ranHere);
  afterRun.hidden = !ranHere || running;
  verdict.hidden = !marked || running;
  verdict.classList.toggle('is-wrong', Boolean(guess) && guess !== RIGHT);
  if (marked) verdict.innerHTML = article.querySelector(`template[data-feedback="${guess ?? ''}"]`).innerHTML +
    (odd ? ' This run was unusual: ' + (odd === 1 ? 'no visitor met web2 before the check found out.' : 'more than two visitors got an error.') + ' Choose Run to see it again.' : '');
  $('[data-need-run]').hidden = Boolean(record.ran);
  $('[data-explain]').hidden = !record.ran;
  checkButton.disabled = checking;
  checkButton.textContent = checking ? 'Checking…' : 'Check';
  $('[data-donebar]').hidden = !record.done;
  $('.lesson-form').classList.toggle('is-onward', Boolean(record.done));
  $('[data-start-again]').hidden = !(record.guess || record.ran || record.done);
}
const go = (button, step, then = () => {}) => $(button).addEventListener('click', () => { steps.open(step, {focus: true}); then(); });
go('[data-go-run]', 'run', () => { if (!record.marked && !ranHere) runExample(); });
go('[data-go-why]', 'why');
go('[data-go-run-step]', 'run');
go('[data-go-fix]', 'fix');
runButton.addEventListener('click', runExample);
$('[data-try-again]').addEventListener('click', () => {
  record.marked = false;
  record.guess = undefined;
  for (const input of choices) input.checked = false;
  save();
  show();
  steps.open('read', {focus: true});
});
$('[data-start-again]').addEventListener('click', () => { clear(ID); location.reload(); });
$('[data-copy-times]').addEventListener('click', async event => {
  const box = $('[data-times]');
  try { await navigator.clipboard.writeText(box.textContent); event.target.textContent = 'Copied'; } catch {
    getSelection().selectAllChildren(box);
    event.target.textContent = 'Selected: now use Copy';
  }
});

show();
steps.open(['read', 'run', 'why', 'fix'].includes(record.step) ? record.step : 'read');
lab.ready().then(running => { if (running && steps.current === 'fix') setScene('fix'); });
lab.boot();
