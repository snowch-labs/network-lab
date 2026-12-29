// The lessons and the task of chapter 25 end to end in a real browser, with the real hosts:
//
//   node tests/chapter25-browser.cjs .work/web [25-1 25-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// word, and Reset network takes away what the learner made. Then the manual page that the task asks for, and
// the home and chapter pages. Screenshots go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8185, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show]. want is a pattern, or a function that says whether the
// output is right. What a machine measures without a limit differs from one to the next, so the bounds are wide.
const NONE = /# [^\n]*\n$/, NOTHING_THERE = /Cannot delete qdisc with handle of zero/;
const quiet = (host, ...commands) => commands.map(command => [host, command, NONE]);
const times = out => [...out.matchAll(/ time=([\d.]+) ms/g)].map(found => +found[1]);
const between = (low, high) => out => times(out).length > 0 && times(out).every(time => time >= low && time <= high);
// The receiver's line of iperf3, in Mbit per second.
const speed = (low, high) => out => {
  const found = out.match(/ ([\d.]+) ([KMG])bits\/sec +receiver/), rate = found && found[1] * {K: 0.001, M: 1, G: 1000}[found[2]];
  return found && rate >= low && rate <= high;
};
const order = out => [...out.matchAll(/icmp_seq=(\d+)/g)].map(found => +found[1]);
const netem = (dev, rest) => `tc qdisc replace dev ${dev} root netem ${rest}`, tbf = (dev, rate) => `tc qdisc replace dev ${dev} root tbf rate ${rate} burst 10kb latency 100ms`;
const RADIO = 'delay 40ms 10ms loss 1%';
const LESSONS = {
  '25-1': {id: 'traffic-control-1', wrongGuess: 'A', right: 'B', run: between(300, 1500), putBack: true,
    tryIt: [['router', 'tc -s qdisc show dev eth1', /limit 1000 rate 1Mbit *\n Sent \d+ bytes \d+ pkt \(dropped 0, overlimits 0 requeues 0\) *\n backlog \w+b \d\d+p requeues 0\n$/], ...quiet('router', netem('eth1', 'rate 1mbit limit 10')),
      ['pc', 'ping -c 10 10.0.2.10', out => Math.min(...times(out)) < 300], ['router', 'tc -s qdisc show dev eth1', /limit 10 rate 1Mbit *\n Sent [^\n]*\(dropped [1-9]/]],
    look: [['desk', 'ping -c 5 10.7.3.10', between(300, 1500)], ['r1', 'tc -s qdisc show dev eth1', / backlog \d+b [0-3]p /], ['r2', 'tc -s qdisc show dev eth0', / backlog \w+b \d\d+p /]],
    untouched: /Compare backlog at the two ends/, wrong: quiet('r1', netem('eth1', 'rate 2mbit limit 10')), wrongHint: /Was anything waiting in it/,
    fix: [...quiet('r2', netem('eth0', 'rate 2mbit limit 10')), ['desk', 'ping -c 5 10.7.3.10', out => Math.min(...times(out)) < 300]]},
  '25-2': {id: 'traffic-control-2', wrongGuess: 'B', right: 'C', run: speed(1, 99999), putBack: true,
    tryIt: [['pc', 'iperf3 -c 10.0.3.20 -t 3', speed(0.2, 0.8)], ['pc', 'tc -s qdisc show dev eth0', /tbf \w+: root refcnt 2 rate 500Kbit burst 10Kb lat 100ms *\n Sent [^\n]* overlimits [1-9]/], ...quiet('server', tbf('eth0', '500kbit')), ['pc', 'iperf3 -c 10.0.3.20 -t 3 -R', speed(0.2, 0.8)]],
    look: [['guest', 'iperf3 -c 10.7.5.10 -t 3', speed(0.3, 1.7)], ['r1', 'tc qdisc show', /dev eth0 root refcnt 2 *\nqdisc tbf \w+: dev eth1 root refcnt 2 rate 1Mbit burst 10Kb lat 100ms/]],
    untouched: /Which packets leave r1 there/, wrong: [...quiet('r1', 'tc qdisc del dev eth1 root'), ['r1', 'tc qdisc del dev eth1 root', NOTHING_THERE], ...quiet('r1', tbf('eth0', '1mbps'))], wrongHint: /not one of 1 Mbit per second/,
    fix: [...quiet('r1', tbf('eth0', '1mbit')), ['guest', 'iperf3 -c 10.7.5.10 -t 3 -R', speed(0.3, 1.7)]]},
  '25-3': {id: 'traffic-control-3', wrongGuess: 'C', right: 'A', run: between(200, 2000),
    tryIt: [['pc', 'ping -c 15 -i 0.02 10.0.4.20', out => order(out).some((n, i, all) => i && n < all[i - 1])], ...quiet('pc', netem('eth0', 'delay 300ms')), ['pc', 'ping -c 5 10.0.4.20', between(300, 500)], ...quiet('pc', netem('eth0', 'delay 300ms 100ms loss 20%')),
      ['pc', 'tc qdisc show dev eth0', /limit 1000 delay 300ms  100ms loss 20%/], ['pc', 'ping -c 15 -i 0.3 10.0.4.20', between(200, 2000)]], ranAgain: between(200, 2000),
    look: [['tester', 'ping -c 15 -i 0.3 10.7.7.10', between(0, 500)], ['r1', 'tc qdisc show', /dev eth1 root refcnt 2 limit 1000 delay 100ms  200ms/]],
    untouched: /The first number is not the shortest time/, wrong: quiet('r1', netem('eth1', 'delay 150ms 100ms')), wrongHint: /How far is it from there to 100/,
    fix: [...quiet('r1', netem('eth1', 'delay 150ms 50ms')), ['tester', 'ping -c 15 -i 0.3 10.7.7.10', between(100, 400)]]},
  '25-task': {id: 'traffic-control-task', task: true, look: [['phone', 'tc qdisc show', /dev eth0 root refcnt 2/], ['phone', 'ping -c 10 -i 0.3 172.20.2.10', between(0, 100)]], untouched: /netem is at neither end/,
    wrong: [...quiet('phone', netem('eth0', `${RADIO} rate 1mbit`)), ...quiet('mast', netem('eth1', `${RADIO} rate 4mbit`))], wrongHint: /The mast has a setting at eth1/, reset: true,
    begun: [['phone', 'tc qdisc show', /dev eth0 root refcnt 2/]], fix: quiet('phone', netem('eth0', `${RADIO} rate 1mbit`)),
    late: /There is no netem at eth0 of the mast yet/, lateFix: [...quiet('mast', netem('eth0', `${RADIO} rate 4mbit`)), ['phone', 'iperf3 -c 172.20.2.10 -t 3', speed(0.1, 1.5)]],
    // The replies come in groups: in each one, a reply takes less time than the one before.
    after: [...quiet('phone', netem('eth0', 'slot 500ms')), ['phone', 'ping -c 20 -i 0.1 172.20.2.10', out => Math.max(...times(out)) > 350 && times(out).filter((time, i, all) => i && time < all[i - 1] - 40).length >= 8]]},
};
const matches = (want, out) => typeof want === 'function' ? Boolean(want(out)) : want.test(out);
const names = wanted.filter(name => LESSONS[name]), only = names.length ? names : Object.keys(LESSONS);
const runs = wanted.filter(name => /^\d+-(light|dark)$/.test(name));

async function lesson(context, name, label, log) {
  const L = LESSONS[name], page = await context.newPage(), errors = [];
  const check = (condition, message) => { if (!condition) throw new Error(`${name}: ${message}`); log.push(`  ok ${name} ${message}`); };
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const text = selector => page.locator(selector).first().textContent();
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-${name}-${part}.png`), fullPage: true});
  // The page does not scroll sideways, and no command or table that shows is cut off.
  const fits = async part => {
    const cut = await page.evaluate(() => [...document.querySelectorAll('main .code-block, main .table-box, main .intro pre')].filter(box => box.offsetParent && box.scrollWidth > box.clientWidth + 1).map(box => box.textContent));
    check(!cut.length, `${part}: every command and table shows whole${cut.length ? ': ' + cut.join(' | ') : ''}`);
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${part}: no sideways scroll of the page`);
  };
  // Runs a command in a terminal and waits for its end.
  async function run(term, [host, command, want]) {
    await page.click(`${term} .term-tabs button[data-host=${host}]`);
    check((await text(`${term} .term-prompt span`)) === host, `the prompt names ${host}`);
    // The same command can stand there from an earlier step: wait for one more of it.
    if (typeof command === 'function') command = command(await text(`${term} .term-out`));
    const line = `${host}# ${command}\n`, before = (await text(`${term} .term-out`)).split(line).length;
    await page.fill(`${term} input`, command);
    await page.press(`${term} input`, 'Enter');
    await page.waitForFunction(([selector, line, before]) => {
      const box = document.querySelector(selector);
      return box.querySelector('[data-term-stop]').hidden && box.querySelector('.term-out').textContent.split(line).length > before;
    }, [term, line, before], {timeout: 2 * MINUTE});
    const out = await text(`${term} .term-out`), last = out.slice(out.lastIndexOf(`${host}# ${command}`));
    if (want) {
      const right = matches(want, last);
      check(right, `on ${host}, ${command} prints what the lesson says${right ? '' : ', and not this: ' + JSON.stringify(last.length > 1200 ? last.slice(0, 600) + ' … ' + last.slice(-600) : last)}`);
    }
    return last;
  }
  async function press(want, message) {
    await page.click('[data-check]');
    await page.waitForFunction(() => /^(Not|Fixed|Right|The check)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 3 * MINUTE});
    const said = (await text('[data-fix-feedback]')).replace(/\s+/g, ' ');
    check(want.test(said), `${message}: ${said.slice(0, 130)}`);
  }

  async function reset() {
    await page.click('[data-reset-network]');
    await page.waitForFunction(() => /The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: MINUTE});
  }

  await page.goto(`${BASE}lessons/${name}/`);
  if (!L.task) {
    await shot('1-read');
    await fits('step 1');
    check(await page.evaluate(() => { const box = document.querySelector('.net-command'); return box.scrollWidth <= box.clientWidth + 1; }), 'the whole command shows');
    await page.locator('.lesson-choice', {has: page.locator(`input[value=${L.wrongGuess}]`)}).click();
    await page.click('[data-go-run]');
    await page.waitForSelector('[data-verdict]:not([hidden])', {timeout: 3 * MINUTE});
    check(matches(L.run, await text('[data-output]')), 'the run prints what the lesson says');
    check(/Your guess was not right/.test(await text('[data-verdict]')), 'the verdict says the guess was not right');
    check(await page.locator(`.lesson-choice.is-answer input[value=${L.right}]`).count() === 1, `${L.right} is marked as the answer`);
    check(await page.locator('[data-step=read].is-missed').count() === 1, 'step 1 has a cross');
    await shot('2-run');
    await fits('step 2');
    await page.click('[data-go-why]');
    check(await page.locator('[data-explain] .takeaway').isVisible(), 'step 3 explains what happened');
    for (const step of L.tryIt) await run('#term-example', step);
    await shot('3-why');
    const marks = await page.evaluate(() => { const copy = document.querySelector('main').cloneNode(true); copy.querySelectorAll('pre, .term').forEach(part => part.remove()); return copy.textContent.match(/.{0,30}[*`].{0,30}/)?.[0]; });
    check(!marks, `the text has no marks of the document in it${marks ? ': ' + marks : ''}`);
    await fits('step 3');
    if (L.again || L.ranAgain) {
      await page.click('#step-2');
      await page.click('[data-run]');
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, {timeout: MINUTE});
      check(matches(L.ranAgain ?? L.run, await text('[data-output]')) && await page.locator('[data-verdict]').isVisible(), L.ranAgain ? 'a second run after Try it still answers the question' : 'a second run after Try it prints the same');
      await page.click('#step-3');
    }
    if (L.putBack) {
      // Try it mended the network. The next run says so, and the page offers the network as the lesson gave it.
      await page.click('#step-2');
      await page.click('[data-run]');
      const back = page.getByRole('button', {name: 'Put the network back, and run again'});
      await back.waitFor({timeout: MINUTE});
      check(!await page.locator('[data-verdict]').isVisible(), 'a run after Try it says that the network has changed');
      await back.click();
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled && !document.querySelector('[data-verdict]').hidden, null, {timeout: 2 * MINUTE});
      check(matches(L.run, await text('[data-output]')), 'with the network put back, the run prints the same again');
      await page.click('#step-3');
    }
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network to change/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  // Commands that only look, and commands of the example, on the network to fix, do not mend it.
  for (const step of L.look) await run('#term-fix', step);
  await press(L.untouched, L.task ? 'before anything is set, Check fails, with a hint that is true' : 'after commands of the example, the first Check fails, with a hint that is true');
  for (const step of L.wrong) await run('#term-fix', step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  if (L.reset) await reset();
  for (const step of L.begun ?? []) await run('#term-fix', step);
  for (const step of L.fix) await run('#term-fix', step);
  if (L.late) {
    await press(L.late, 'the last part that is missing gets its hint');
    for (const step of L.lateFix) await run('#term-fix', step);
  }
  await press(L.task ? /^Right\. Part 1 is done/ : /^Fixed\./, 'the Check passes after the fix');
  if (L.task) await word(page, check);
  for (const step of L.after ?? []) await run('#term-fix', step);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that it is done');
  await shot('5-fixed');
  await fits('the last step');
  await page.reload();
  await page.waitForSelector('[data-donebar]:not([hidden])');
  check((L.task ? /^Right\. Part 1/ : /^Fixed\./).test(await text('[data-fix-feedback]')), 'after a reload the result still shows');
  if (L.task) check(/^Right: slot/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: slot\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['slots', /^Almost.*without the last letter/], ['delay', /a time of its own/], ['distribution', /more often than others/], ['jitter', /a time of its own/], ['rate', /steady pace/], ['limit', /how many packets may wait/], ['reorder', /single packets/], ['ecn', /single packets/], ['turn', /accumulated/], ['I think it is slot', /^Almost.*Type it alone/],
    ['SLOT', RIGHT], ['"slot"', RIGHT], ['\u201cslot\u201d', RIGHT], ['slot.', RIGHT], ['slot 500ms', RIGHT], ['netem slot', RIGHT], ['slot min_delay', RIGHT], ['tc qdisc replace dev eth0 root netem slot 800us', RIGHT], ['phone# tc qdisc add dev eth0 root netem slot 20ms 30ms', RIGHT], ['the word is slot', RIGHT], ['slot', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === 'delay') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'distribution') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the word, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the word shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/25-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  if (/\bslots?\b/i.test(await page.locator('main').innerText() + await page.locator('script[data-lesson-manuals]').textContent())) throw new Error('the task shows the word that the learner has to find');
  await page.fill('#term-fix input', 'man tc-netem');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="tc-netem"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="tc-netem"]').textContent.replace(/\s+/g, ' '));
  if (!/slot ?defer delivering accumulated packets to within a slot[^]*WiFi, and LTE/.test(entry)) throw new Error('the manual page of netem does not have the answer');
  log.push('  ok man tc-netem opens the page with the word of the task');
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  for (const label of runs.length ? runs : ['390-light', '1200-dark']) {
    const [width, theme] = label.split('-'), log = [label];
    const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme});
    const jobs = [...only.map(name => () => lesson(context, name, label, log)), ...(names.length ? [] : [() => manual(browser, log)])];
    // Each page is a whole machine: two at a time.
    await Promise.all([0, 1].map(async () => {
      for (let job; (job = jobs.shift());) await job().catch(error => { failed++; log.push('  FAILED ' + error.message); });
    }));
    if (!names.length && !failed) {
      const page = await context.newPage();
      await page.goto(BASE);
      const state = await page.locator('[data-chapter="traffic-control"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 25`); } else log.push('  ok the home page shows chapter 25 as done');
      await page.goto(BASE + 'chapters/traffic-control/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter25.png`), fullPage: true});
      if (done !== 4) { failed++; log.push(`  FAILED the chapter page shows ${done} of 4 done`); } else log.push('  ok the chapter page shows all four done');
    }
    await context.close();
    console.log(log.join('\n'));
  }
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
