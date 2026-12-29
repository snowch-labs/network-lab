// A practice page at the end of a part: one network that the learner knows, broken by one of several faults, with the hosts
// in this tab (lab.mjs). The page says what does not work, and not where to look. A fault stays until the learner asks for
// another one, also after a reload.
//
// mountPractice(data). data is the default export of the page's practice-faults.mjs, which says what stands in it:
//   {id, scenario, machine, hosts, names, chips, works, closed, lanes, layers, hintChecks, slips, faults}
// and, when a page needs them:
//   place       what the page calls the network, inside a sentence. Without it: the network of the firm
//   hostLayers  the keys of the layers whose checks HOST-KEY a host's one check HOST-plan covers. Without it: HOST_LAYERS
//   first       checks that wait until the network has settled, such as OSPF and BGP. They run one after the other before all others of a
//               Check, and before those of a Hint, but not for a layer with first: false. They decide nothing. A slip may ask for them
//   rebuild     true: Another fault builds the network from nothing, for a page where as-planned could not take back what a learner
//               makes, such as namespaces and programs in the kernel. The scenario then needs no as-planned
//   machine     may have tools (programs.mjs)
//
// Check runs the checks of data.works (what people can do) and of every layer's plan (how the network is set up). All must
// pass, so a mend that leaves something out is told so, and any mend that brings the plan back is right. HOST-plan is one
// check for the first layers of a host (hostLayers). Only when it fails, the page asks for each of them: HOST-link, HOST-address and so on.
// Hint asks the network itself, one layer after the other: a hint is about the network as it is now. Rules that are written in
// another way than in the plan, and do the same, are good.
//
// Another fault does not build the network again. The scenario's fault as-planned puts every host back to the plan, the page
// runs every check, and then applies the fault. When a check does not pass, it builds the network from nothing.
//
// Kept in this browser (progress.mjs): {fault, met, found, total, tries, notes, shown, mended, done}. met: the faults
// that the page has shown, found: those that the learner mended without the answer. mended: the fault that the page has now was
// mended once; the network may have it again. done: every fault was found, once.
//
// ?practice-fault=KEY,KEY takes these faults first, in this order. The browser tests use it.
import { mountTerminal } from './lab.mjs';
import { mountAgain, mountMachine, TRIES } from './lesson-form.mjs';
import { read, write } from './progress.mjs';

const article = document.querySelector('article[data-lesson]');
const $ = selector => article.querySelector(selector);
// The layers that HOST-plan covers on a page that does not name its own.
export const HOST_LAYERS = ['link', 'address', 'route', 'forwarding'];
const lesson = ([number, title]) => `<a href="../../lessons/${number.replace('.', '-')}/">lesson ${number}, ${title}</a>`;
// The same at the end of a sentence: a title that asks has its mark already.
const lessonEnds = one => lesson(one) + (one[1].endsWith('?') ? '' : '.');
const list = (items, tag = 'ul') => `<${tag}>${items.map(item => `<li>${item}</li>`).join('')}</${tag}>`;
const esc = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function mountPractice(data) {
  const {id, faults, layers, place: label = 'the network of the firm', hostLayers = HOST_LAYERS, first = [], closed = [], hintChecks = [], slips = []} = data, total = faults.length, keys = faults.map(fault => fault.key);
  const known = names => Array.isArray(names) ? [...new Set(names)].filter(name => keys.includes(name)) : [];
  const kept = read(id) ?? {};
  const record = {fault: keys.includes(kept.fault) ? kept.fault : null, met: known(kept.met), found: known(kept.found), total, tries: kept.tries || 0,
    notes: Array.isArray(kept.notes) && !kept.mended ? kept.notes : [], shown: kept.shown === true, mended: kept.mended === true, done: kept.done === true};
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
  const whole = [data.scenario, label], broken = () => [data.scenario, label, record.fault];
  const feedback = $('[data-fix-feedback]'), hints = $('[data-hints]'), hintBox = $('[data-hint-box]'), box = $('[data-terminal=practice]');
  const buttons = {check: $('[data-check]'), hint: $('[data-hint]'), reset: $('[data-reset-network]'), answer: $('[data-answer]'), another: $('[data-another]')};
  const again = mountAgain(id, 'Start this practice again? This clears the list of the faults that you have found. Lessons stay as they are.');
  // mendedNow: the network that runs is mended. After Reset network or a reload it has the fault again.
  let busy = '', terminal = null, ready = false, mendedNow = false;
  // Where the hints are: the layer, and how much was said about it.
  let hinted = {at: 0, depth: 0};
  // The points that Hint has ticked, and not the learner.
  const ticked = new Set();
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
    buttons.hint.hidden = mendedNow;
    buttons.answer.hidden = mendedNow || shown;
    buttons.answer.textContent = tries >= TRIES ? 'Show the answer' : 'Give up, and show the answer';
    buttons.check.classList.toggle('primary', !mendedNow);
    buttons.another.classList.toggle('primary', mendedNow);
    box.inert = busy === 'move';
    $('[data-count]').textContent = found.length === total ? `You have found all ${total} faults.` : `${found.length} of ${total} faults found.`;
    $('[data-found]').hidden = !found.length;
    $('[data-found-list]').innerHTML = found.map(key => faults.find(one => one.key === key)).map(one => `<li>${one.name} (${lesson(one.lesson)})</li>`).join('');
    $('[data-donebar]').hidden = !record.done;
    again.hidden = !(found.length || record.met.length > 1 || tries || mended);
  }

  // Runs checks side by side, one lane for each list: most of a check that fails is waiting. {name: true or false}, or null when
  // they did not run. before: the checks that wait for the network, one after the other.
  async function look(network, lanes, before = []) {
    const names = lanes.flat();
    if (!(await lab.useNetwork(network))) return null;
    const {text} = await lab.shell(`${before.length ? `LAB_TIMEOUT_SCALE=2 lab-check ${before.join(' ')}; ` : ''}( ${lanes.filter(lane => lane.length).map(lane => `LAB_TIMEOUT_SCALE=2 lab-check ${lane.join(' ')}`).join(' & ')} & wait )`);
    const ok = Object.fromEntries([...text.matchAll(/LAB-CHECK (.+)/g)].flatMap(match => match[1].trim().split(/\s+/)).map(pair => pair.split('=')).map(([key, value]) => [key, value === 'pass']));
    return names.every(name => name in ok) ? ok : null;
  }
  const works = Object.keys(data.works), plan = Object.assign({}, ...layers.map(layer => layer.plan));
  // The host of a check for one of the first layers, such as r1 for r1-route.
  const hostOf = name => data.hosts.find(host => hostLayers.some(layer => name === `${host}-${layer}`));
  const rest = Object.keys(plan).filter(name => !hostOf(name)), planned = data.hosts.filter(host => Object.keys(plan).some(name => hostOf(name) === host));
  async function lookAtAll(network) {
    const ok = await look(network, [...data.lanes, [...planned.map(host => host + '-plan'), ...rest]], first);
    if (!ok) return null;
    // Side by side, a check can run out of time on a slow computer. So what fails gets a second look, one after the other, unless
    // it is just what the fault breaks.
    const {bad} = fault(), failed = [...works, ...rest].filter(name => !ok[name]), usual = [...works, ...rest].filter(name => bad.includes(name));
    if (failed.length && !(network.length > 2 && failed.join() === usual.join())) {
      const second = await look(network, [failed]);
      if (!second) return null;
      Object.assign(ok, second);
    }
    const names = Object.keys(plan).filter(hostOf), wrong = names.filter(name => !ok[hostOf(name) + '-plan']);
    for (const name of names) ok[name] = true;
    if (!wrong.length && [...works, ...rest].every(name => ok[name])) return ok;
    if (!wrong.length && !hintChecks.length) return ok;
    const more = await look(network, [[...wrong, ...hintChecks]]);
    return more && Object.assign(ok, more);
  }
  const NOT_RUN = 'The check did not run. Choose <strong>Reset network</strong>, and try again.';

  const answer = () => {
    const {name, lesson: from, find, mend} = fault(), blocks = [];
    for (const [host, command] of mend) {
      if (blocks.at(-1)?.host !== host) blocks.push({host, commands: []});
      blocks.at(-1).commands.push(command);
    }
    return `<p><strong>${name}.</strong> It is a fault from ${lessonEnds(from)} A short way to find it:</p>${list(find, 'ol')}<p>One way to mend it:</p>` +
      blocks.map(({host, commands}) => `<p>On ${data.names?.[host] ?? host}:</p><pre class="code-block practice-code">${esc(commands.join('\n'))}</pre>`).join('');
  };

  // What stands under Check without a Check: that the fault is mended, or the answer that the learner asked for.
  function tellState() {
    const {name, lesson: from, find} = fault();
    if (mendedNow) say('', `<p><strong>It works again, and the page finds nothing else that is broken.</strong></p><p><strong>The fault:</strong> ${name}. You know it from ${lessonEnds(from)}</p><p>A short way to find it:</p>${list(find, 'ol')}` +
      (record.shown && !record.found.includes(record.fault) ? '<p>You asked for the answer, so this fault does not count as found. It comes back when you have met the others.</p>' : ''));
    else if (record.shown) say('', answer() + (record.found.includes(record.fault) ? '' : '<p>This fault does not count as found now. It comes back later.</p>'));
    else if (record.mended) say('', '<p><strong>You have mended this fault already.</strong> The network was built again, and it has the fault again. Take another fault, or mend this one once more.</p>');
    else say('', '');
  }
  // The wrong mends that the page knows. Hint asks only for those of its layer.
  const slipOf = (ok, layer) => [...slips, ...fault().slips].find(([when, , of = fault().layer]) => (!layer || of === layer) && when.every(name => name.startsWith('!') ? ok[name.slice(1)] === false : ok[name]));
  // A button that was off while the page worked has lost the focus.
  const refocus = button => { if (document.activeElement === document.body) button.focus({preventScroll: true}); };
  // Runs one of the learner's requests. busy goes when it ends, also when the machine does not answer.
  async function during(what, button, work) {
    busy = what;
    lab.interrupt();
    show();
    try {
      await work();
    } catch {
      lab.forget();
      mendedNow = false;
      say('wrong', NOT_RUN);
    }
    busy = '';
    show();
    if (!button.hidden) refocus(button);
  }

  async function check() {
    if (busy) return;
    if (!lab.booted) return say('wrong', lab.notReady());
    await during('check', buttons.check, async () => {
      say('', 'Checking… When something does not work, this can take a minute or two.');
      const ok = await lookAtAll(broken()), {bad} = fault();
      if (!ok) return say('wrong', NOT_RUN);
      const fails = works.filter(name => !ok[name]), off = Object.keys(plan).filter(name => !ok[name]);
      if (!fails.length && !off.length) {
        mendedNow = record.mended = true;
        if (!record.shown) record.found = [...record.found, record.fault];
        save();
        tellState();
        buttons.another.disabled = false;
        return refocus(buttons.another);
      }
      mendedNow = false;
      record.tries++;
      save();
      const slip = slipOf(ok), text = name => data.works[name] ?? plan[name][1];
      const parts = fails.length ? [`<p><strong>It does not work yet.</strong></p>${list(fails.map(text))}`] : ['<p><strong>It works again, but not everything is as the plan says.</strong></p>'];
      if (slip) parts.push(`<p>${slip[1]}</p>`);
      else if (!fails.length) parts.push(list(off.map(text)));
      // What was right when the fault came, and is not now. What does not work any more stands above already.
      const changed = off.filter(name => !bad.includes(name) && !slip?.[0].includes('!' + name));
      if (changed.length && (fails.length || slip)) parts.push(`<p>This was right before, and is not now:</p>${list(changed.map(text))}`);
      else if (!slip && fails.every(name => bad.includes(name)) && fails.length) parts.push('<p>The page finds nothing else that is broken. Go on in the order of checking, or choose <strong>Hint</strong>.</p>');
      if (record.shown) parts.push(answer());
      say('wrong', parts.join(''));
    });
  }

  // One more hint with each press: the layers in turn while they are good; then, for the first that is not, that it is not,
  // the host, and what is wrong there.
  async function hint() {
    if (busy) return;
    if (!lab.booted) return say('wrong', lab.notReady());
    // This layer takes a moment, and all of them take longer.
    const wait = document.createElement('li');
    wait.textContent = 'Looking… This can take a minute or two.';
    hints.append(wait);
    hintBox.hidden = false;
    await during('hint', buttons.hint, async () => {
      const {at, depth} = hinted, layer = layers[at], checks = {...layer.plan, ...layer.hints}, names = Object.keys(checks), half = Math.ceil(names.length / 2);
      const {bad, clue} = fault(), own = fault().layer === layer.key, seen = await look(broken(), [names.slice(0, half), names.slice(half)], layer.first === false ? [] : first);
      if (!seen) return say('wrong', NOT_RUN);
      let wrong = names.filter(name => !seen[name]), all = null, text;
      // Only the way the rules are written differs: what do they do?
      if (wrong.length && wrong.every(name => !(name in layer.plan))) {
        all = await lookAtAll(broken());
        // They are good when everything works. When something does not, another layer has to be the reason.
        const other = all && Object.keys(plan).some(name => !(name in layer.plan) && !all[name]);
        if (all && (works.every(name => all[name]) || other && own && [...bad, ...closed].every(name => all[name]))) wrong = [];
      }
      if (!wrong.length) {
        text = layer.good;
        note(layer.key, true, true);
        hinted = {at: at + 1, depth: 0};
        if (at === layers.length - 1) {
          all ??= await lookAtAll(broken());
          // The learner can have changed a layer after its hint.
          const back = all ? layers.findIndex(one => Object.keys(one.plan).some(name => !all[name])) : 0;
          hinted = {at: Math.max(back, 0), depth: 0};
          if (back >= 0) {
            note(layers[back].key, false);
            text += ` But one of the points before is not good any more. Choose <strong>Hint</strong> to begin there again.`;
          } else text += works.every(name => all[name]) ? ' Everything is as the plan says now: choose <strong>Check</strong>.' : ' Everything is as the plan says, but something does not work yet: choose <strong>Check</strong> to see what.';
        }
      } else {
        const one = wrong.find(name => bad.includes(name)) ?? wrong[0], mine = bad.includes(one) || own && !(one in layer.plan);
        note(layer.key, false);
        hinted = {at, depth: Math.min(depth + 1, 2)};
        if (depth === 0) text = layer.bad;
        else if (depth === 1) text = `Look at ${checks[one][0]}.`;
        else {
          all ??= await lookAtAll(broken());
          // A mend that lets in more than it should.
          const slip = all && slipOf(all, layer.key), open = all && own && bad.every(name => all[name]) && closed.find(name => !all[name]);
          text = slip ? slip[1] : open ? `${data.works[open]} So a rule lets in too much.` : mine && own ? `This is how it was when the fault came. ${clue}` : mine ? checks[one][1]
            : `${checks[one][1]} It was right when the fault came, so something that you did has changed it. Put it back, or choose <strong>Reset network</strong>.`;
        }
      }
      const item = document.createElement('li');
      item.innerHTML = `<strong>${layer.name}:</strong> ${text}`;
      // The same words again stand once, at the end, and are said again.
      for (const other of [...hints.children]) if (other.innerHTML === item.innerHTML) other.remove();
      wait.replaceWith(item);
      item.scrollIntoView({block: 'nearest'});
    });
    wait.remove();
    hintBox.hidden = !hints.children.length;
  }

  function showAnswer() {
    if (busy || record.tries < TRIES && !record.found.includes(record.fault) && !confirm('Show the answer? The fault then does not count as found. It comes back later.')) return;
    record.shown = true;
    save();
    tellState();
    show();
    feedback.scrollIntoView({block: 'nearest'});
    refocus(buttons.check);
  }

  // The network has the fault as it came: the hints and their ticks are about one that is gone.
  function begin() {
    mendedNow = false;
    hinted = {at: 0, depth: 0};
    hints.replaceChildren();
    hintBox.hidden = true;
    tellState();
  }
  function place() {
    ticked.clear();
    $('[data-say]').textContent = fault().say;
    for (const input of article.querySelectorAll('[data-note]')) input.checked = record.notes.includes(input.dataset.note);
    terminal = mountTerminal(box, {lab, hosts: data.hosts, network: broken(), chips: data.chips, label: 'Terminal output'});
    begin();
    show();
  }
  const NOT_BUILT = 'The network could not be built. Choose Reset network to try again.';

  async function reset() {
    if (!lab.booted || busy) return;
    await during('move', buttons.reset, async () => {
      lab.forget();
      const built = await lab.useNetwork(broken());
      terminal.clear(built ? 'The network was built again, with the same fault.' : NOT_BUILT);
      for (const key of ticked) note(key, false);
      ticked.clear();
      begin();
    });
  }

  async function another() {
    if (busy) return;
    if (!record.mended && !record.shown && !confirm('Take another fault? This one is not mended yet. It comes back later.')) return;
    await during('move', buttons.check, async () => {
      const from = broken(), running = lab.isUp(from);
      take(choose());
      place();
      say('', 'Preparing another fault… This can take a minute or two.');
      $('#fault-title').focus({preventScroll: true});
      $('#fault-title').scrollIntoView({block: 'start'});
      if (running && data.rebuild) lab.forget();
      else if (running) {
        await lab.goOn(from, whole, 'as-planned');
        const ok = await lookAtAll(whole), {bad} = fault(), sign = fault().sign ?? bad.find(name => name in plan) ?? bad[0];
        if (!ok || ![...works, ...Object.keys(plan)].every(name => ok[name])) lab.forget();
        // One thing that the fault breaks has to be broken now.
        const now = await look(broken(), [[sign]]);
        if (!now || now[sign]) lab.forget();
      }
      if (lab.booted && !(await lab.useNetwork(broken()))) terminal.clear(NOT_BUILT);
      tellState();
    });
  }

  // Hint's own ticks are about the network that runs, so the browser does not keep them.
  function note(key, on, byHint = false) {
    article.querySelector(`[data-note="${key}"]`).checked = on;
    if (byHint && !record.notes.includes(key)) return ticked.add(key);
    ticked.delete(key);
    record.notes = [...record.notes.filter(other => other !== key), ...on ? [key] : []];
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
