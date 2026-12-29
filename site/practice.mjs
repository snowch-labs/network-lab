// A practice page at the end of a part: one network that the learner knows, broken by one of several faults, with the hosts
// in this tab (lab.mjs). The page says what does not work, and not where to look. A fault stays until the learner asks for
// another one, also after a reload.
//
// mountPractice(data). data is the default export of the page's practice-faults.mjs, which says what stands in it:
//   {id, scenario, machine, hosts, chips, works, lanes, layers, hintChecks, faults}
//
// Check runs the checks of data.works (what people can do) and of every layer's plan (how the network is set up). All must
// pass, so a mend that leaves something out is told so, and any mend that brings the plan back is right. HOST-plan is one
// check for the first layers of a host. Only when it fails, the page asks for each of them: HOST-link, HOST-address and so on.
// Hint asks the network itself, one layer after the other: a hint is about the network as it is now.
//
// Another fault does not build the network again. The scenario's fault as-planned puts every host back to the plan, the page
// runs every check, and then applies the fault. When a check does not pass, it builds the network from nothing.
//
// Kept in this browser (progress.mjs): {fault, met, found, total, tries, notes, shown, mended, done}. met: the faults
// that the page has shown, found: those that the learner mended without the answer. done: every fault was found, once.
//
// ?practice-fault=KEY,KEY takes these faults first, in this order. The browser tests use it.
import { mountTerminal } from './lab.mjs';
import { mountAgain, mountMachine, TRIES } from './lesson-form.mjs';
import { read, write } from './progress.mjs';

const article = document.querySelector('article[data-lesson]');
const $ = selector => article.querySelector(selector);
const LABEL = 'the network of the firm';
const lesson = ([number, title]) => `<a href="../../lessons/${number.replace('.', '-')}/">lesson ${number}, ${title}</a>`;
const list = (items, tag = 'ul') => `<${tag}>${items.map(item => `<li>${item}</li>`).join('')}</${tag}>`;
const esc = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function mountPractice(data) {
  const {id, faults, layers} = data, total = faults.length, keys = faults.map(fault => fault.key);
  const known = names => Array.isArray(names) ? [...new Set(names)].filter(name => keys.includes(name)) : [];
  const kept = read(id) ?? {};
  const record = {fault: keys.includes(kept.fault) ? kept.fault : null, met: known(kept.met), found: known(kept.found), total, tries: kept.tries || 0,
    notes: Array.isArray(kept.notes) ? kept.notes : [], shown: kept.shown === true, mended: kept.mended === true, done: kept.done === true};
  // Another tab can have found others: those stay.
  function save() {
    const other = read(id);
    record.found = known([...record.found, ...known(other?.found)]);
    record.met = known([...record.met, ...known(other?.met)]);
    record.done = record.done || other?.done === true || record.found.length === total;
    write(id, record);
  }

  // The faults not met yet come first, then those not found yet, then all.
  const wanted = known(new URLSearchParams(location.search).get('practice-fault')?.split(','));
  function choose() {
    if (wanted.length) return wanted[(wanted.indexOf(record.fault) + 1) % wanted.length];
    const others = keys.filter(key => key !== record.fault), unmet = others.filter(key => !record.met.includes(key)), open = others.filter(key => !record.found.includes(key));
    const from = unmet.length ? unmet : open.length ? open : others;
    return from[Math.floor(Math.random() * from.length)];
  }
  function take(key) {
    Object.assign(record, {fault: key, tries: 0, notes: [], shown: false, mended: false, met: [...record.met, key]});
    save();
  }
  if (!record.fault || wanted.length && !wanted.includes(record.fault)) take(choose());

  const fault = () => faults.find(({key}) => key === record.fault);
  const whole = [data.scenario, LABEL], broken = () => [data.scenario, LABEL, record.fault];
  const feedback = $('[data-fix-feedback]'), hints = $('[data-hints]'), box = $('[data-terminal=practice]');
  const buttons = {check: $('[data-check]'), hint: $('[data-hint]'), reset: $('[data-reset-network]'), answer: $('[data-answer]'), another: $('[data-another]')};
  const again = mountAgain(id, 'Start this practice again? This clears the list of the faults that you have found. Lessons stay as they are.');
  let busy = '', terminal = null, ready = false;
  // Where the hints are: the layer, and how much was said about it.
  let hinted = {at: 0, depth: 0};
  const lab = mountMachine(data.machine, () => show(), 'hosts');

  function say(state, html) {
    feedback.hidden = !html;
    feedback.classList.toggle('is-wrong', state === 'wrong');
    feedback.innerHTML = html;
  }

  function show() {
    if (!ready) return;
    const {found, mended, shown, tries} = record;
    for (const button of Object.values(buttons)) button.disabled = Boolean(busy);
    buttons.check.textContent = busy === 'check' ? 'Checking…' : 'Check';
    buttons.hint.textContent = busy === 'hint' ? 'Looking…' : hinted.at || hinted.depth ? 'Next hint' : 'Hint';
    buttons.hint.hidden = mended;
    buttons.answer.hidden = mended || shown;
    buttons.answer.textContent = tries >= TRIES ? 'Show the answer' : 'Give up, and show the answer';
    buttons.check.classList.toggle('primary', !mended);
    buttons.another.classList.toggle('primary', mended);
    box.inert = busy === 'move';
    $('[data-count]').textContent = found.length === total ? `You have found all ${total} faults.` : `${found.length} of ${total} faults found.`;
    $('[data-found]').hidden = !found.length;
    $('[data-found-list]').innerHTML = found.map(key => faults.find(one => one.key === key)).map(one => `<li>${one.name} (${lesson(one.lesson)})</li>`).join('');
    $('[data-donebar]').hidden = !record.done;
    again.hidden = !(found.length || record.met.length > 1 || tries || mended);
  }

  // Runs checks side by side, one lane for each list: most of a check that fails is waiting. {name: true or false}, or null when
  // they did not run.
  async function look(network, ...lanes) {
    const names = lanes.flat();
    if (!(await lab.useNetwork(network))) return null;
    const {text} = await lab.shell(`( ${lanes.filter(lane => lane.length).map(lane => `LAB_TIMEOUT_SCALE=2 lab-check ${lane.join(' ')}`).join(' & ')} & wait )`);
    const ok = Object.fromEntries([...text.matchAll(/LAB-CHECK (.+)/g)].flatMap(match => match[1].trim().split(/\s+/)).map(pair => pair.split('=')).map(([key, value]) => [key, value === 'pass']));
    return names.every(name => name in ok) ? ok : null;
  }
  const works = Object.keys(data.works), plan = Object.assign({}, ...layers.map(layer => layer.plan));
  // The host of a check for one of the first layers, such as r1 for r1-route.
  const hostOf = name => layers.some(layer => name.endsWith('-' + layer.key)) && data.hosts.find(host => layers.some(layer => name === `${host}-${layer.key}`));
  const rest = Object.keys(plan).filter(name => !hostOf(name));
  async function lookAtAll(network) {
    const ok = await look(network, ...data.lanes, [...data.hosts.map(host => host + '-plan'), ...rest]);
    if (!ok) return null;
    const names = Object.keys(plan).filter(hostOf), wrong = names.filter(name => !ok[hostOf(name) + '-plan']);
    for (const name of names) ok[name] = true;
    if (!wrong.length && [...works, ...rest].every(name => ok[name])) return ok;
    const more = await look(network, [...wrong, ...data.hintChecks]);
    return more && Object.assign(ok, more);
  }
  const NOT_RUN = 'The check did not run. Choose <strong>Reset network</strong>, and try again.';

  const answer = () => {
    const {name, lesson: from, find, mend} = fault(), blocks = [];
    for (const [host, command] of mend) {
      if (blocks.at(-1)?.host !== host) blocks.push({host, commands: []});
      blocks.at(-1).commands.push(command);
    }
    return `<p><strong>${name}.</strong> It is a fault from ${lesson(from)}. A short way to find it:</p>${list(find, 'ol')}<p>One way to mend it:</p>` +
      blocks.map(({host, commands}) => `<p>On ${data.names?.[host] ?? host}:</p><pre class="code-block">${esc(commands.join('\n'))}</pre>`).join('');
  };

  // What stands under Check without a Check: that the fault is mended, or the answer that the learner asked for.
  function tellState() {
    if (record.mended) {
      const {name, lesson: from, find} = fault();
      say('', `<p><strong>It works again, and nothing else is broken.</strong></p><p><strong>The fault:</strong> ${name}. You know it from ${lesson(from)}.</p>` +
        `<p>A short way to find it:</p>${list(find, 'ol')}` +
        (record.shown ? '<p>You asked for the answer, so this fault does not count as found. It comes back when you have met the others.</p>' : ''));
    } else if (record.shown) say('', answer());
    else say('', '');
  }

  async function check() {
    if (busy) return;
    if (!lab.booted) return say('wrong', lab.notReady());
    busy = 'check';
    lab.interrupt();
    show();
    say('', 'Checking… When something does not work, this takes up to half a minute.');
    const ok = await lookAtAll(broken()), {bad, slips} = fault();
    busy = '';
    if (!ok) say('wrong', NOT_RUN);
    else {
      const fails = works.filter(name => !ok[name]), off = Object.keys(plan).filter(name => !ok[name]);
      if (!fails.length && !off.length) {
        record.mended = true;
        if (!record.shown) record.found = [...record.found, record.fault];
        save();
        tellState();
        if (document.activeElement === buttons.check || document.activeElement === document.body) buttons.another.focus({preventScroll: true});
      } else {
        record.tries++;
        save();
        const slip = slips.find(([when]) => when.every(name => name.startsWith('!') ? !ok[name.slice(1)] : ok[name]));
        const changed = [...fails, ...off].filter(name => !bad.includes(name)), text = name => data.works[name] ?? plan[name][1];
        const parts = fails.length ? [`<p><strong>It does not work yet.</strong></p>${list(fails.map(text))}`] : ['<p><strong>It works again, but not everything is as the plan says.</strong></p>'];
        if (slip) parts.push(`<p>${slip[1]}</p>`);
        else if (!fails.length) parts.push(list(off.map(text)));
        // What was right when the fault came, and is not now. What does not work any more stands above already.
        const undone = changed.filter(name => !fails.includes(name));
        if (undone.length && (fails.length || slip) && !(slip && slip[0].some(name => undone.includes(name.replace('!', ''))))) parts.push(`<p>This was right before, and is not now:</p>${list(undone.map(text))}`);
        else if (fails.length && !slip && !changed.length) parts.push('<p>Everything else is as it was. Go on in the order of checking, or choose <strong>Hint</strong>.</p>');
        if (record.shown) parts.push(answer());
        say('wrong', parts.join(''));
      }
    }
    show();
  }

  // One more hint with each press: the layers in turn while they are good; then, for the first that is not, that it is not,
  // the host, and what is wrong there.
  async function hint() {
    if (busy) return;
    if (!lab.booted) return say('wrong', lab.notReady());
    busy = 'hint';
    lab.interrupt();
    show();
    const layer = layers[hinted.at], checks = {...layer.plan, ...layer.hints}, names = Object.keys(checks);
    const half = Math.ceil(names.length / 2), ok = layer && await look(broken(), names.slice(0, half), names.slice(half));
    busy = '';
    if (!ok) say('wrong', NOT_RUN);
    else {
      const {bad, clue} = fault(), wrong = names.filter(name => !ok[name]), first = wrong.find(name => bad.includes(name)) ?? wrong[0];
      // layer.hints are not in bad, because they do not have to pass.
      const mine = fault().layer === layer.key && (bad.includes(first) || first in (layer.hints ?? {}));
      let text;
      if (!wrong.length) {
        const last = hinted.at === layers.length - 1;
        text = `${layer.good}${last ? ' Everything is as the plan says now: choose <strong>Check</strong>.' : ''}`;
        hinted = last ? {at: 0, depth: 0} : {at: hinted.at + 1, depth: 0};
        note(layer.key, true);
      } else {
        const {depth} = hinted;
        text = depth === 0 ? layer.bad : depth === 1 ? `Look at ${checks[first][0]}.` : mine ? clue : `${checks[first][1]} It was right when this fault came, so something that you did has changed it. Put it back, or choose <strong>Reset network</strong>.`;
        hinted = {at: hinted.at, depth: Math.min(depth + 1, 2)};
      }
      const item = document.createElement('li');
      item.innerHTML = `<strong>${layer.name}:</strong> ${text}`;
      if (hints.lastElementChild?.innerHTML !== item.innerHTML) hints.append(item);
      hints.hidden = false;
      item.scrollIntoView({block: 'nearest'});
    }
    show();
  }
  function showAnswer() {
    if (busy || record.tries < TRIES && !confirm('Show the answer? The fault then does not count as found. It comes back later.')) return;
    record.shown = true;
    save();
    tellState();
    show();
    feedback.scrollIntoView({block: 'nearest'});
  }

  // The page as it is at the start of a fault.
  function place() {
    $('[data-say]').textContent = fault().say;
    for (const input of article.querySelectorAll('[data-note]')) input.checked = record.notes.includes(input.dataset.note);
    hints.replaceChildren();
    hints.hidden = true;
    hinted = {at: 0, depth: 0};
    terminal = mountTerminal(box, {lab, hosts: data.hosts, network: broken(), chips: data.chips, label: 'Terminal output'});
    tellState();
    show();
  }

  async function reset() {
    if (!lab.booted || busy) return;
    busy = 'move';
    show();
    lab.interrupt();
    lab.forget();
    const built = await lab.useNetwork(broken());
    terminal.clear(built ? 'The network was built again, with the same fault.' : 'The network could not be built. Choose Reset network to try again.');
    // The last words were about the network that is gone.
    tellState();
    busy = '';
    show();
  }

  async function another() {
    if (busy) return;
    if (!record.mended && !record.shown && !confirm('Take another fault? This one is not mended yet. It comes back later.')) return;
    busy = 'move';
    lab.interrupt();
    const from = broken(), running = lab.isUp(from);
    take(choose());
    place();
    $('#fault-title').focus({preventScroll: true});
    $('#fault-title').scrollIntoView({block: 'start'});
    if (running) {
      await lab.goOn(from, whole, 'as-planned');
      const ok = await lookAtAll(whole);
      if (!ok || ![...works, ...Object.keys(plan)].every(name => ok[name])) lab.forget();
    }
    if (lab.booted && !(await lab.useNetwork(broken()))) terminal.clear('The network could not be built. Choose Reset network to try again.');
    busy = '';
    show();
  }

  function note(key, on) {
    record.notes = [...record.notes.filter(other => other !== key), ...on ? [key] : []];
    article.querySelector(`[data-note=${key}]`).checked = on;
    save();
  }
  for (const input of article.querySelectorAll('[data-note]')) input.addEventListener('change', () => note(input.dataset.note, input.checked));
  buttons.check.addEventListener('click', check);
  buttons.hint.addEventListener('click', hint);
  buttons.reset.addEventListener('click', reset);
  buttons.answer.addEventListener('click', showAnswer);
  buttons.another.addEventListener('click', another);
  ready = true;
  place();
  lab.ready().then(running => running && !busy && lab.useNetwork(broken()));
  lab.expect([broken()]);
  lab.boot();
}
