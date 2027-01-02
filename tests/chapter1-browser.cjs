// The lessons and the task of chapter 1 end to end in a real browser, with the real hosts:
//
//   node tests/chapter1-browser.cjs .work/web [1-1 1-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, a command in the
// example's terminal, a first Check that fails with the hint for a network that nobody has
// touched, a wrong answer with its own hint (and in 1.1 the answer after three), the fix, a Check that passes, and a reload that
// keeps it all. What happened shows only live output (CDG-203): the learner's own run, with the lines that the text
// explains in it and picked out, the numbers that it compares from that run, and a chip that runs another command when tapped.
// After a reload it shows no output until the next run. Then a tab chosen too early, a forgotten ping and a failed download, and the home and chapter pages show the chapter as done.
// Screenshots go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8158, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const LESSONS = {
  '1-1': {id: 'first-network-1', wrongGuess: 'A', right: 'B', run: /127\.0\.0\.1\/8[^]*10\.0\.1\.10\/24/,
    explained: {looks: [/^1: lo: /, /^ +inet 127\.0\.0\.1\/8 /, /^2: eth0@/, /^ +inet 10\.0\.1\.10\/24 /]},
    tryIt: ['pc-b', 'ip addr', /10\.0\.1\.20\/24/], untouched: /run this and look under eth0/,
    wrong: [['printer', 'ip addr add 10.0.2.20 dev eth0']], wrongHint: /but without \/24/,
    fix: [['printer', 'ip addr add 10.0.2.20/24 dev eth0'], ['printer', 'ip addr', /10\.0\.2\.20\/24/]]},
  '1-2': {id: 'first-network-2', wrongGuess: 'C', right: 'B', run: /64 bytes from 10\.0\.1\.20: icmp_seq=3[^]*3 received/,
    explained: {looks: [/^3 packets transmitted, 3 received, 0% packet loss/], fill: '[data-first-time]',
      chip: ['[data-no-reply]', /^From 10\.0\.1\.10 icmp_seq=1 Destination Host Unreachable$/]},
    tryIt: ['pc-a', 'ping -c 1 10.0.1.99', /From 10\.0\.1\.10 icmp_seq=1 Destination Host Unreachable/], stop: ['pc-a', 'ping 10.0.1.20'],
    untouched: /Which one prints no line that begins with 64 bytes from/,
    wrong: [['printer', 'ip addr add 10.0.3.30/24 dev eth0']], wrongHint: /A host that was right has a different address/, reset: true,
    fix: [['laptop', 'ping -c 1 10.0.3.30', /Destination Host Unreachable/], ['camera', 'ip addr', /10\.0\.3\.3\/24/], ['camera', 'ip addr add 10.0.3.30/24 dev eth0']]},
  '1-3': {id: 'first-network-3', wrongGuess: 'A', right: 'B', run: /from 127\.0\.0\.1[^]*3 received/,
    tryIt: ['pc-a', 'ping -c 1 10.0.1.20', /Destination Host Unreachable/], untouched: /Which one has no UP between/,
    wrong: [['server', 'ip link set eth0 down']], wrongHint: /The laptop reached the server before/, reset: true,
    fix: [['server', 'ip addr', /lo: <LOOPBACK>/], ['server', 'ip link set lo up'], ['server', 'ping -c 1 127.0.0.1', /1 received/]]},
  '1-4': {id: 'first-network-4', wrongGuess: 'B', right: 'C', run: /NO-CARRIER[^]*10\.0\.1\.10\/24/,
    explained: {looks: [], marks: ['NO-CARRIER'], first: /^2: eth0@if\d+: <NO-CARRIER,BROADCAST,MULTICAST,UP> [^]* inet 10\.0\.1\.10\/24 /},
    tryIt: ['pc-b', 'ip link', /BROADCAST,MULTICAST,UP,LOWER_UP/], untouched: /At which end does eth0 have no UP/,
    wrong: [['laptop', 'ip link set eth0 down']], wrongHint: /The laptop's eth0 is off now/,
    fix: [['laptop', 'ip link set eth0 up'], ['printer', 'ip link set eth0 up'], ['laptop', 'ping -c 1 10.0.5.20', /1 received/]]},
  '1-task': {id: 'first-network-task', task: true, untouched: /At least one is not there yet/,
    wrong: [['studio', 'ip addr add 192.168.7.10/24 dev eth0'], ['office', 'ip addr add 192.168.7.20/24 dev eth0']], wrongHint: /On the office, ping says Network is unreachable/,
    fix: [['office', 'ip link set eth0 up'], ['office', 'ping -c 1 192.168.7.10', /1 received/]]},
};
const names = wanted.filter(name => LESSONS[name]), only = names.length ? names : Object.keys(LESSONS);
const runs = wanted.filter(name => /^\d+-(light|dark)$/.test(name));

async function lesson(context, name, label, log) {
  const L = LESSONS[name], page = await context.newPage(), errors = [];
  const check = (condition, message) => { if (!condition) throw new Error(`${name}: ${message}`); log.push(`  ok ${name} ${message}`); };
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  // Everything that the page sends to the guest's shell, so that explained() can see which commands ran, whatever the way.
  await page.addInitScript(() => {
    window.sentToGuest = [];
    Object.defineProperty(window, 'V86', {configurable: true, get: () => undefined, set(V86) {
      const send = V86.prototype.serial0_send;
      V86.prototype.serial0_send = function (text) { window.sentToGuest.push(String(text)); return send.call(this, text); };
      Object.defineProperty(window, 'V86', {value: V86, writable: true, configurable: true});
    }});
  });
  const text = selector => page.locator(selector).first().textContent();
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-${name}-${part}.png`), fullPage: true});
  const fits = async part => check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${part}: no sideways scroll of the page`);
  // Runs a command in a terminal and waits for its end.
  async function run(term, [host, command, want], stopAfter) {
    await page.click(`${term} .term-tabs button[data-host=${host}]`);
    check((await text(`${term} .term-prompt span`)) === host, `the prompt names ${host}`);
    // The same command, or one that begins with it, can stand there from an earlier step: wait for one more whole line of it.
    const line = `${host}# ${command}\n`, before = (await text(`${term} .term-out`)).split(line).length;
    await page.fill(`${term} input`, command);
    await page.press(`${term} input`, 'Enter');
    if (stopAfter) {
      await page.waitForFunction(selector => /icmp_seq=2/.test(document.querySelector(selector).textContent), `${term} .term-out`, {timeout: MINUTE});
      await page.click(`${term} [data-term-stop]`);
    }
    await page.waitForFunction(([selector, line, before]) => {
      const box = document.querySelector(selector);
      return box.querySelector('[data-term-stop]').hidden && box.querySelector('.term-out').textContent.split(line).length > before;
    }, [term, line, before], {timeout: 2 * MINUTE});
    const out = await text(`${term} .term-out`), last = out.slice(out.lastIndexOf(line));
    if (want) {
      const right = want.test(last);
      check(right, `on ${host}, ${command} prints what the lesson says${right ? '' : ', and not this: ' + JSON.stringify(last.length > 1200 ? last.slice(0, 600) + ' … ' + last.slice(-600) : last)}`);
    }
    return last;
  }
  async function press(want, message) {
    await page.click('[data-check]');
    await page.waitForFunction(() => /^(Not|Fixed|The check)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 3 * MINUTE});
    const said = (await text('[data-fix-feedback]')).replace(/\s+/g, ' ');
    check(want.test(said), `${message}: ${said.slice(0, 130)}`);
  }

  await page.goto(`${BASE}lessons/${name}/`);
  if (!L.task) {
    await shot('1-read');
    await fits('step 1');
    await page.locator('.lesson-choice', {has: page.locator(`input[value=${L.wrongGuess}]`)}).click();
    await page.click('[data-go-run]');
    await page.waitForSelector('[data-verdict]:not([hidden])', {timeout: 3 * MINUTE});
    check(L.run.test(await text('[data-output]')), 'the run prints what the lesson says');
    check(/Your guess was not right/.test(await text('[data-verdict]')), 'the verdict says the guess was not right');
    check(await page.locator(`.lesson-choice.is-answer input[value=${L.right}]`).count() === 1, `${L.right} is marked as the answer`);
    check(await page.locator('[data-step=read].is-missed').count() === 1, 'step 1 has a cross');
    await shot('2-run');
    await fits('step 2');
    await page.click('[data-go-why]');
    check(await page.locator('[data-explain] .takeaway').isVisible(), 'step 3 explains what happened');
    await explained(page, L, check);
    await run('#term-example', L.tryIt);
    if (L.stop) check(/packets transmitted/.test(await run('#term-example', L.stop, true)), 'Stop ends ping, which then prints its statistics');
    await shot('3-why');
    await fits('step 3');
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network to set up/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  await press(L.untouched, 'the first Check fails with the hint for an untouched network');
  for (const step of L.wrong) await run('#term-fix', step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  if (name === '1-1') {
    check(await page.locator('[data-fix-feedback] summary').count() === 0, 'two wrong checks do not offer the answer');
    await press(L.wrongHint, 'a third wrong check');
    check((await text('[data-fix-feedback] summary')) === 'Show the answer', 'the third wrong check offers the answer');
  }
  if (L.reset) {
    await page.click('[data-reset-network]');
    await page.waitForFunction(() => /The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: 2 * MINUTE});
  }
  if (!L.reset) await shot('4-hint');
  for (const step of L.fix) await run('#term-fix', step);
  await press(/^Fixed\./, 'the Check passes after the fix');
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that it is done');
  await shot('5-fixed');
  await fits('the last step');
  await page.reload();
  await page.waitForSelector('[data-donebar]:not([hidden])');
  check(/^Fixed\./.test(await text('[data-fix-feedback]')), 'after a reload the result still says Fixed');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  if (!L.task) check(await page.evaluate(() => [...document.querySelectorAll('[data-explain] pre.output[data-live=your-run]')].every(box =>
    box.textContent === '' && /^Run the command in step 2/.test(box.dataset.empty))), 'after a reload What happened says to run the command, and shows no earlier output');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// What happened (CDG-203): every output block in it is live. A block of the example shows the learner's own run, line for
// line as Run it printed it, with every line that the text explains in it and picked out (looks), and the words that it reads
// marked (marks). A sentence that compares numbers takes them from the same run. A chip runs its command only when tapped.
async function explained(page, L, check) {
  const E = L.explained ?? {looks: []};
  const blocks = await page.evaluate(() => [...document.querySelectorAll('[data-explain] pre.output')].map(box => ({
    live: box.dataset.live ?? null, hidden: box.hidden, text: box.innerText.replace(/\n+$/, ''),
    looks: [...box.querySelectorAll('.out-look')].map(line => line.textContent), marks: [...box.querySelectorAll('.out-mark')].map(word => word.textContent)})));
  check(blocks.every(block => block.live), `What happened has no output kept from an earlier run (${blocks.length} live blocks)`);
  const run = (await page.locator('[data-output]').first().textContent()).split('\n').slice(1).join('\n');
  for (const block of blocks.filter(block => block.live === 'your-run')) {
    // Line for line: a picked-out line is a block of its own on the page, and ends no line of text.
    const ran = run.split('\n').map(line => line.trimEnd());
    check(block.text !== '' && block.text.split('\n').every(line => ran.includes(line.trimEnd())), 'What happened shows the output of the learner\'s own run');
    const lines = block.text.split('\n');
    for (const look of E.looks) check(lines.some(line => look.test(line)) && block.looks.some(line => look.test(line)),
      `the line that the text explains is in the live output, and picked out: ${look}`);
    for (const mark of E.marks ?? []) check(block.marks.includes(mark), `the word ${mark} is in the live output, and marked`);
    if (E.first) check(E.first.test(block.text), 'the block shows the lines that the text speaks of');
  }
  if (E.fill) {
    const said = await page.locator(E.fill).textContent(), times = [...run.matchAll(/time=([\d.]+) ms/g)].map(found => found[1]);
    check(await page.locator(E.fill).isVisible() && times.length === 3 && times.every(time => said.includes(time + ' ms') || said.includes(time + ',') || said.includes(time + ' and')),
      `the times in the text are those of the run: ${said}`);
  }
  if (E.chip) {
    const [selector, want] = E.chip;
    // The command itself, as a line or as the base64 that lab.mjs's onHost() sends.
    const command = await page.locator(`.explain-chip:has(+ ${selector}) button`).textContent();
    const sent = () => page.evaluate(command => {
      const coded = btoa(unescape(encodeURIComponent(command)));
      return window.sentToGuest.filter(text => text.includes(command) || text.includes(coded)).length;
    }, command);
    check(await page.locator(selector).isHidden() && (await sent()) === 0, 'the chip\'s command has not run, in view or out of it, before it is tapped');
    await page.click(`.explain-chip:has(+ ${selector}) button`);
    // The chip is on again when the command has ended.
    await page.waitForFunction(selector => {
      const box = document.querySelector(selector);
      return /packet loss/.test(box.textContent) && !box.previousElementSibling.querySelector('button').disabled;
    }, selector, {timeout: 2 * 60_000});
    check((await sent()) === 1, 'the tap runs the chip\'s command once');
    const looks = await page.locator(`${selector} .out-look`).allTextContents();
    check(looks.some(line => want.test(line)), `the chip's live output has the line that the text explains, picked out: ${want}`);
  }
}

// How lesson-form.mjs marks words in What happened, with the page's own module: a pattern's flags count, the output is
// escaped after the marks are found, and of two overlapping marks the first is shown and the other is reported as a
// script error, so that a chapter test finds it. Chapter 1 has none of these cases; later chapters will.
async function marking(context, log) {
  const page = await context.newPage(), errors = [];
  const say = (condition, message) => { if (!condition) throw new Error('marks: ' + message); log.push('  ok marks: ' + message); };
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(BASE + 'lessons/1-1/');
  const results = await page.evaluate(async () => {
    const {picked} = await import(new URL('../../lesson-form.mjs', location.href));
    const run = (text, mark) => { const reports = []; return {html: picked(text, {mark}, message => reports.push(message)), reports}; };
    const overlapped = picked('NO-CARRIER', {mark: [/CARRIER/, /NO-CARRIER/]});
    return {
      flags: run('state UP and up', [/up/i]),
      escaped: run('2: eth0: <NO-CARRIER> a&b', [/<NO-CARRIER>/, /&/]),
      global: run('a b a', [/a/g]),
      later: run('NO-CARRIER', [/CARRIER/, /NO-CARRIER/]),
      same: run('abc', [/ab/, /abc/]),
      inside: run('mark class', [/class/, /mark/, /k c/]),
      overlapped,
    };
  });
  const marks = html => [...html.matchAll(/<mark class="out-mark">(.*?)<\/mark>/g)].map(found => found[1]);
  say(JSON.stringify(marks(results.flags.html)) === '["UP","up"]', 'a pattern\'s flags count: /up/i marks UP and up');
  say(JSON.stringify(marks(results.escaped.html)) === '["&lt;NO-CARRIER>","&amp;"]' && !/<NO-/.test(results.escaped.html),
    'a pattern with < or & marks the output as printed, and the page gets it escaped');
  say(marks(results.global.html).length === 2, 'a pattern with the g flag marks every match');
  say(JSON.stringify(marks(results.later.html)) === '["NO-CARRIER"]' && results.later.reports.length === 1 && /\/CARRIER\//.test(results.later.reports[0]),
    'of two overlapping marks the one that starts first is shown, and the other is reported');
  say(JSON.stringify(marks(results.same.html)) === '["ab"]' && results.same.reports.length === 1 && /\/abc\//.test(results.same.reports[0]),
    'at the same start the first pattern wins, and the other is reported');
  say(JSON.stringify(marks(results.inside.html)) === '["mark","class"]' && results.inside.reports.length === 1 && (results.inside.html.match(/<mark/g) ?? []).length === 2,
    'no mark goes inside another, or inside the markup of one');
  say(marks(results.overlapped).length === 1 && errors.some(text => /overlaps an earlier one, and is not shown: "CARRIER"/.test(text)),
    'a mark that is not shown is a script error on the page, which a chapter test fails on');
  await page.close();
}

async function manual(context, log) {
  const page = await context.newPage();
  await page.goto(BASE + 'lessons/1-1/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  await page.click('#step-3');
  // The searches that the lessons ask for find what they say.
  for (const [command, words, near] of [['man ip-address', 'new protocol address', /address add/], ['man ip-link', 'change the state', /up and down/i], ['man ping', 'between sending each packet', /-i/]]) {
    await page.keyboard.press('Escape');
    await page.fill('#term-example input', command);
    await page.press('#term-example input', 'Enter');
    const id = command.slice(4);
    await page.waitForFunction(id => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector(`#manuals-dialog article[data-page^="${id}"]`), id);
    await page.fill('#manuals-dialog [data-manual-find] input', words);
    await page.press('#manuals-dialog [data-manual-find] input', 'Enter');
    await page.waitForFunction(() => /^1 of \d+$/.test(document.querySelector('#manuals-dialog [data-manual-found]').textContent));
    const around = await page.evaluate(() => {
      const hit = document.querySelector('#manuals-dialog mark.manual-hit.is-current'), block = hit.closest('h2, h3, dd, p, .Bd-indent');
      return `${block.previousElementSibling?.textContent ?? ''} ${block.textContent} ${block.parentElement.previousElementSibling?.textContent ?? ''}`;
    });
    if (!near.test(around)) throw new Error(`${command}: "${words}" was found in: ${around.slice(0, 200)}`);
    log.push(`  ok ${command}: "${words}" leads to the right place`);
  }
  await page.close();
}

// What goes wrong in practice: a tab chosen while a network is built, a ping that nobody
// stopped, and a download that fails. In a browser profile of its own, so that no step is open
// from another test.
async function trouble(browser, options, log) {
  const context = await browser.newContext(options);
  const say = (condition, message) => { if (!condition) throw new Error(message); log.push('  ok ' + message); };
  const page = await context.newPage(), out = () => page.locator('#term-fix .term-out').textContent();
  await page.goto(BASE + 'lessons/1-1/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  await page.click('#step-4');
  await page.fill('#term-fix input', 'ip addr show dev eth0');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => /Building the network/.test(document.querySelector('#term-fix .term-out').textContent));
  say(await page.locator('#term-fix [data-term-stop]').isHidden(), 'no Stop while a network is built');
  await page.click('#term-fix .term-tabs button[data-host=printer]');
  say(/^What you run on printer shows here/.test(await out()), 'the tab of another host does not show it');
  await page.click('#term-fix .term-tabs button[data-host=laptop]');
  await page.waitForFunction(() => /inet/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: 2 * MINUTE});
  say(/laptop# ip addr show dev eth0[^]*10\.0\.2\.10\/24/.test(await out()), 'a command runs on the host it was typed on, also when another tab is chosen meanwhile');
  // Its output shows before it ends, and the terminal takes no other command until then.
  await page.waitForSelector('#term-fix [data-term-stop]', {state: 'hidden'});
  // A ping that nobody stops: the laptop pings itself, because the printer has no address yet.
  await page.fill('#term-fix input', 'ping 10.0.2.10');
  await page.press('#term-fix input', 'Enter');
  await page.waitForSelector('#term-fix [data-term-stop]:not([hidden])');
  await page.waitForFunction(() => /icmp_seq=6/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: MINUTE});
  const started = Date.now();
  await page.click('[data-check]');
  await page.waitForFunction(() => /^Not fixed/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: MINUTE});
  say(Date.now() - started < 40_000, `Check ends a ping that still runs (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  // The same ping, typed while a network is built, and Check before the network is there.
  await page.click('[data-reset-network]');
  await page.fill('#term-fix input', 'ping 10.0.2.10');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => /Building the network/.test(document.querySelector('#term-fix .term-out').textContent));
  const early = Date.now();
  await page.click('[data-check]');
  await page.waitForFunction(() => /^Not fixed/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 2 * MINUTE});
  say(Date.now() - early < 40_000, `Check ends a ping that was typed while a network was built (${((Date.now() - early) / 1000).toFixed(0)} s)`);
  // The right command and Check straight after it: the check waits for the command.
  await page.click('#term-fix .term-tabs button[data-host=printer]');
  for (const wait of [0, 20, 120, 400]) {
    await page.click('[data-reset-network]');
    await page.waitForFunction(() => /The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent) && !document.querySelector('[data-reset-network]').disabled, null, {timeout: 2 * MINUTE});
    await page.fill('#term-fix input', 'ip addr add 10.0.2.20/24 dev eth0');
    // Both in the page, so that the time between them is what it says.
    await page.evaluate(wait => {
      document.querySelector('#term-fix form').requestSubmit();
      setTimeout(() => document.querySelector('[data-check]').click(), wait);
    }, wait);
    await page.waitForTimeout(wait + 50);
    await page.waitForFunction(() => /^(Not|Fixed|The check)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: MINUTE});
    say(/^Fixed\./.test(await page.locator('[data-fix-feedback]').textContent()), `Check ${wait} ms after the right command finds it fixed`);
  }
  // A command typed while a check runs waits for it, and has no Stop until it runs.
  await page.click('[data-check]');
  await page.fill('#term-fix input', 'ping -c 1 10.0.2.10');
  await page.press('#term-fix input', 'Enter');
  say(await page.locator('#term-fix [data-term-stop]').isHidden(), 'no Stop while a check runs before the command');
  await page.waitForFunction(() => /1 received/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: MINUTE});
  say(/^Fixed\./.test(await page.locator('[data-fix-feedback]').textContent()), 'a command typed during a check does not disturb it');
  await page.close();
  await context.close();
  // A first visit with no worker yet: the course's worker would answer from the hosts that the
  // lessons above kept on this device, so this page goes to the site itself.
  const failing = await browser.newContext({...options, serviceWorkers: 'block'}), broken = await failing.newPage();
  await broken.route('**/lab.bin.gz', route => route.fulfill({status: 404, body: ''}));
  await broken.goto(BASE + 'lessons/1-2/');
  await broken.waitForFunction(() => /Could not start the hosts/.test(document.querySelector('[data-machine-text]').textContent));
  await broken.click('#step-2');
  await broken.click('[data-run]');
  await broken.waitForFunction(() => /did not start\. Reload the page/.test(document.querySelector('[data-output]').textContent));
  await broken.click('#step-4');
  await broken.click('[data-check]');
  say(/did not start\. Reload the page/.test(await broken.locator('[data-fix-feedback]').textContent()), 'after a failed download, Run and Check say to reload the page');
  await failing.close();
}

// Commands print long lines, so a lesson has one column at every width: the output has the
// room and shows every line of `ip addr`, and the text keeps a width that reads well.
async function layout(browser, log) {
  for (const [name, width] of [['1-1', 835], ['1-1', 1366]]) {
    const page = await browser.newPage({viewport: {width, height: 1000}});
    const say = (condition, message) => { if (!condition) throw new Error(`${name} at ${width} px: ${message}`); };
    await page.goto(`${BASE}lessons/${name}/`);
    await page.click('[data-go-run]');
    await page.waitForSelector('[data-verdict]:not([hidden])', {timeout: 3 * MINUTE});
    const run = await page.evaluate(() => {
      const box = document.querySelector('[data-output]');
      return {width: box.clientWidth, line: box.scrollWidth, cut: box.scrollHeight - box.clientHeight, sideways: document.documentElement.scrollWidth > innerWidth + 1};
    });
    say(run.width >= 700 && run.cut <= 20 && !run.sideways && (width < 1300 || run.line <= run.width + 1), `the output: ${JSON.stringify(run)}`);
    say(await page.locator('[data-slot=run] [data-net=example]').isVisible(), 'the picture is not in view beside the run');
    // The width of the text itself, in rem: the feedback's first, then the explanation's.
    const widest = selector => page.evaluate(selector => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), range = document.createRange();
      return Math.max(...[...document.querySelectorAll(selector)].filter(node => node.offsetParent).map(node => {
        range.selectNodeContents(node);
        return range.getBoundingClientRect().width / rem;
      }));
    }, selector);
    const feedback = await widest('[data-verdict]');
    await page.click('[data-go-why]');
    const text = await widest('[data-explain] p');
    say(feedback <= 45 && text <= 45, `the text is ${feedback} and ${text} rem wide`);
    log.push(`  ok ${name} at ${width} px: the output is ${run.width} px wide and shows every line, the picture is in view, and the text is at most 45 rem wide`);
    await page.close();
  }
  // A small laptop: the end of a run brings the output and the way on into view, also when a key
  // that does not scroll is pressed and in a second run, unless the learner scrolls while it runs.
  // scrollTo stands for the scrollbar: it moves the page without a wheel, touch or key.
  const acts = {
    '': null,
    'with Tab pressed': page => page.keyboard.press('Tab'),
    'with the picture folded': page => page.click('[data-show-network] summary'),
    'with the wheel': async page => { await page.mouse.move(600, 400); await page.mouse.wheel(0, -5000); },
    'with the scrollbar': page => page.evaluate(() => scrollTo(0, 0)),
  };
  for (const [name, how] of [['1-1', ''], ['1-2', ''], ['1-2', 'with Tab pressed'], ['1-2', 'with the picture folded'], ['1-2', 'with the wheel'], ['1-2', 'with the scrollbar']]) {
    const act = acts[how], scrolls = /wheel|scrollbar/.test(how);
    const page = await browser.newPage({viewport: {width: 1366, height: 768}});
    await page.goto(`${BASE}lessons/${name}/`);
    await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await page.click('[data-go-run]');
    if (act) {
      await page.waitForFunction(() => /icmp_seq=1/.test(document.querySelector('[data-output]').textContent), null, {timeout: MINUTE});
      await act(page);
    }
    await page.waitForSelector('[data-verdict]:not([hidden])', {timeout: 3 * MINUTE});
    await page.waitForTimeout(1200);
    const look = () => page.evaluate(() => {
      const next = document.querySelector('[data-go-why]').getBoundingClientRect(), title = document.querySelector('#output-title').getBoundingClientRect();
      return {title: Math.round(title.top), next: Math.round(next.bottom), screen: innerHeight, at: Math.round(scrollY)};
    });
    const inView = seen => seen.title >= 0 && seen.next <= seen.screen, seen = await look();
    if (scrolls ? seen.at !== 0 : !inView(seen)) throw new Error(`${name} on a laptop ${how}: ${JSON.stringify(seen)}`);
    if (!how) {
      await page.click('[data-run]');
      await page.waitForFunction(() => document.querySelector('[data-run]').textContent === 'Running…');
      await page.waitForFunction(() => document.querySelector('[data-run]').textContent === 'Run', null, {timeout: MINUTE});
      await page.waitForTimeout(1200);
      const again = await look();
      if (!inView(again) || again.at !== seen.at) throw new Error(`${name} on a laptop, run again: ${JSON.stringify([seen, again])}`);
    }
    log.push(`  ok ${name} at 1366 x 768 px: ${scrolls ? `a learner who scrolls ${how} during the run stays there` : `after the run ${how || 'and a second one'} the output, the verdict and Next are in view`}`);
    await page.close();
  }
  // A tablet that is turned opens the picture, and leaves it folded once the learner folded it.
  const tablet = await browser.newPage({viewport: {width: 600, height: 960}});
  await tablet.goto(BASE + 'lessons/1-1/');
  await tablet.click('#step-2');
  const picture = tablet.locator('[data-slot=run] [data-net=example]'), before = await picture.isVisible();
  await tablet.setViewportSize({width: 960, height: 600});
  await picture.waitFor({state: 'visible'});
  await tablet.click('[data-show-network] summary');
  await tablet.setViewportSize({width: 600, height: 960});
  await tablet.setViewportSize({width: 960, height: 600});
  await tablet.waitForTimeout(300);
  if (before || await picture.isVisible()) throw new Error('turning a tablet does not open the picture, or opens it again');
  log.push('  ok turning a tablet opens the picture, but not after the learner folded it');
  await tablet.close();
  const phone = await browser.newPage({viewport: {width: 390, height: 844}});
  await phone.goto(BASE + 'lessons/1-1/');
  await phone.click('#step-2');
  if (await phone.locator('[data-slot=run] [data-net=example]').isVisible()) throw new Error('on a phone the picture is open in step 2');
  await phone.evaluate(() => dispatchEvent(new Event('beforeprint')));
  const printed = await phone.locator('[data-slot=read] [data-net=example]').count();
  await phone.evaluate(() => dispatchEvent(new Event('afterprint')));
  if (!printed || !await phone.locator('[data-slot=run] [data-net=example]').count()) throw new Error('printing does not move the picture to step 1 and back');
  log.push('  ok on a phone step 2 folds the picture away, and paper has it in step 1');
  await phone.close();
}

// clear, Ctrl+L and the Clear button empty the terminal, also while a command runs.
async function clearing(browser, options, log) {
  const page = await browser.newPage(options), T = '#term-example';
  const say = (condition, message) => { if (!condition) throw new Error(message); log.push('  ok ' + message); };
  const out = () => page.locator(`${T} .term-out`).textContent(), empty = async () => (await out()).trim() === 'What you run on pc-a shows here.';
  const type = async (command, want) => {
    await page.fill(`${T} input`, command);
    await page.press(`${T} input`, 'Enter');
    if (want) await page.waitForFunction(([selector, want]) => document.querySelector(selector).textContent.includes(want), [`${T} .term-out`, want], {timeout: MINUTE});
  };
  await page.goto(BASE + 'lessons/1-1/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  await page.click('#step-3');
  await type('ip addr', '10.0.1.10/24');
  await page.waitForSelector(`${T} [data-term-stop]`, {state: 'hidden'});
  await type('clear');
  say(await empty(), 'clear empties the terminal, and prints no codes');
  await type('hostname', 'pc-a\n');
  await page.waitForSelector(`${T} [data-term-stop]`, {state: 'hidden'});
  await page.press(`${T} input`, 'Control+l');
  say(await empty(), 'Ctrl+L empties the terminal');
  await type('ping 10.0.1.20', 'icmp_seq=2');
  await page.click(`${T} .term-clear`);
  const box = await page.locator(`${T} .term-clear`).boundingBox();
  say(box.width >= 44 && box.height >= 44, 'the Clear button is at least 44 px');
  await page.waitForFunction(selector => /icmp_seq=4/.test(document.querySelector(selector).textContent), `${T} .term-out`, {timeout: MINUTE});
  const during = await out();
  await page.click(`${T} [data-term-stop]`);
  await page.waitForFunction(selector => /packets transmitted/.test(document.querySelector(selector).textContent), `${T} .term-out`, {timeout: MINUTE});
  await page.waitForSelector(`${T} [data-term-stop]`, {state: 'hidden'});
  say(![during, await out()].some(text => /icmp_seq=1 /.test(text)) && /packets transmitted/.test(await out()), 'Clear during a ping removes the lines so far, and the ping goes on');
  await type('hostname', 'pc-a\n');
  say(/pc-a# hostname\npc-a\n/.test(await out()), 'the next command shows whole');
  // Typed while a command runs, when Run is off.
  await page.waitForSelector(`${T} [data-term-stop]`, {state: 'hidden'});
  await type('ping 10.0.1.20', 'icmp_seq=2');
  await type('clear');
  say(!/icmp_seq=1 /.test(await out()) && await page.inputValue(`${T} input`) === '', 'clear typed during a ping empties the terminal');
  await page.click(`${T} [data-term-stop]`);
  await page.waitForSelector(`${T} [data-term-stop]`, {state: 'hidden'});
  await type("printf '\\033c\\033(B\\033[1;31mred\\033[0m\\0337 end\\n'", 'end\n');
  await page.waitForSelector(`${T} [data-term-stop]`, {state: 'hidden'});
  say(/\nred end\n$/.test(await out()), 'no codes show in the output');
  // The first half of a colour code arrives, the terminal is cleared, and the rest follows.
  await type("printf 'first\\033[3'; sleep 4; printf '1msecond\\n'");
  await page.waitForFunction(selector => /\nfirst$/.test(document.querySelector(selector).textContent), `${T} .term-out`, {timeout: MINUTE});
  await page.click(`${T} .term-clear`);
  await page.waitForSelector(`${T} [data-term-stop]`, {state: 'hidden', timeout: MINUTE});
  say(await out() === 'second\n', 'clearing in the middle of a colour code loses no letters');
  await page.close();
}

// Each host's tab has its own output. A command goes on while another tab is chosen.
async function tabs(browser, options, log) {
  const page = await browser.newPage(options), T = '#term-fix';
  const say = (condition, message) => { if (!condition) throw new Error(message); log.push('  ok ' + message); };
  const out = () => page.locator(`${T} .term-out`).textContent(), tab = host => page.click(`${T} .term-tabs button[data-host=${host}]`);
  const shows = want => page.waitForFunction(([selector, want]) => document.querySelector(selector).textContent.includes(want), [`${T} .term-out`, want], {timeout: 2 * MINUTE});
  const type = async command => { await page.fill(`${T} input`, command); await page.press(`${T} input`, 'Enter'); };
  const stop = page.locator(`${T} [data-term-stop]`), marked = () => page.locator(`${T} .is-busy`).evaluateAll(all => all.map(one => one.dataset.host).join());
  const ended = () => stop.waitFor({state: 'hidden', timeout: MINUTE});
  await page.goto(BASE + 'lessons/1-1/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  await page.click('#step-4');
  await type('hostname');
  await shows('laptop\n');
  await ended();
  await type('ping 10.0.2.10');
  await shows('icmp_seq=1 ');
  const width = () => page.locator(`${T} .term-tabs`).evaluate(box => [...box.children].map(one => one.getBoundingClientRect().width).join());
  const busy = await width();
  await tab('printer');
  say(await out() === 'What you run on printer shows here.', "a host's tab shows only its own output");
  say(await marked() === 'laptop' && await stop.textContent() === 'Stop laptop' && await page.locator(`${T} [data-term-run]`).isDisabled(),
    "a command goes on when another tab is chosen: its tab has a mark, and Stop names it");
  const wait = page.locator(`${T} .term-wait`);
  await page.locator(`${T} .term-chips button`).first().click();
  say(/^laptop is still busy\. /.test(await wait.textContent()) && await page.inputValue(`${T} input`) === 'ip addr', 'a tapped command that has to wait stays in the input, and the page says why');
  await tab('laptop');
  await tab('printer');
  const before = await wait.textContent();
  await type('hostname');
  say(before === '' && /^laptop is still busy\. /.test(await wait.textContent()), 'so does one that is typed');
  await page.press(`${T} input`, 'Backspace');
  say(await wait.textContent() === '', 'the message goes when the waiting command is changed');
  // clear without typing over the message: the value is set, so only clear itself can empty it.
  await type('hostname');
  const refused = await wait.textContent();
  await page.evaluate(selector => { document.querySelector(selector).value = 'clear'; }, `${T} input`);
  await page.press(`${T} input`, 'Enter');
  say(/^laptop is still busy/.test(refused) && await wait.textContent() === '' && await page.inputValue(`${T} input`) === '', 'and when the terminal is cleared');
  await tab('laptop');
  const first = await out();
  say(/laptop# hostname\nlaptop\n/.test(first) && /icmp_seq=1 /.test(first), "clear on one tab leaves the other's output");
  await shows('icmp_seq=5 ');
  await tab('printer');
  await type('hostname');
  await stop.click();
  await ended();
  say(await wait.textContent() === '' && await page.inputValue(`${T} input`) === 'hostname', 'when the command ends, the message goes and the waiting command is still there');
  say(await marked() === '' && await out() === 'What you run on printer shows here.' && await width() === busy, 'Stop works from another tab, the mark goes, and the tabs keep their width');
  await type('hostname');
  await shows('printer# hostname\nprinter\n');
  await ended();
  await page.click(`${T} .term-clear`);
  await tab('laptop');
  say(/packets transmitted/.test(await out()) && !/printer/.test(await out()), 'the end of the ping is on its own tab');
  await page.click('[data-reset-network]');
  await shows('The network was rebuilt.');
  await tab('printer');
  say(await out() === 'The network was rebuilt.', "Reset network empties every host's output");
  await page.focus(`${T} .term-tabs button[data-host=laptop]`);
  await page.keyboard.press('Enter');
  say(await page.evaluate(() => document.activeElement.dataset.host === 'laptop'), 'a tab chosen by key keeps the focus');
  await page.close();
  // A touch screen: a chosen tab does not open the keyboard.
  const phone = await browser.newContext({...options, hasTouch: true, isMobile: true}), touch = await phone.newPage();
  await touch.goto(BASE + 'lessons/1-1/');
  await touch.tap('#step-4');
  await touch.tap(`${T} .term-tabs button[data-host=printer]`);
  say(await touch.evaluate(() => document.activeElement.tagName !== 'INPUT'), 'on a touch screen a tab does not open the keyboard');
  await phone.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  for (const label of runs.length ? runs : ['390-light', '1200-dark']) {
    const [width, theme] = label.split('-'), log = [label];
    const options = {viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme};
    const context = await browser.newContext(options);
    const jobs = [...only.map(name => () => lesson(context, name, label, log)), () => marking(context, log), ...(names.length ? [] : [() => manual(context, log), () => trouble(browser, options, log), () => clearing(browser, options, log), () => tabs(browser, options, log), ...(theme === 'light' ? [() => layout(browser, log)] : [])])];
    // Each page is a whole machine: two at a time.
    await Promise.all([0, 1].map(async () => {
      for (let job; (job = jobs.shift());) await job().catch(error => { failed++; log.push('  FAILED ' + error.message); });
    }));
    if (!names.length && !failed) {
      const page = await context.newPage();
      await page.goto(BASE);
      const state = await page.locator('[data-chapter="first-network"] [data-state]').textContent();
      const next = await page.locator('[data-next-title]').textContent();
      await page.screenshot({path: path.join(SHOTS, `${label}-home.png`), fullPage: true});
      if (state !== 'Done' || !/^Lesson 2\.1/.test(next)) { failed++; log.push(`  FAILED the home page says "${state}" and goes on with "${next}"`); }
      else log.push('  ok the home page shows chapter 1 as done and goes on with 2.1');
      await page.goto(BASE + 'chapters/first-network/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter.png`), fullPage: true});
      if (done !== 5) { failed++; log.push(`  FAILED the chapter page shows ${done} of 5 done`); } else log.push('  ok the chapter page shows all five done');
    }
    await context.close();
    console.log(log.join('\n'));
  }
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
