// The lessons and the task of chapter 5 that use lesson-form.mjs, end to end in a real browser,
// with the real routers (5.4 has its own test, lesson-browser.cjs). Made from chapter1-browser.cjs:
//
//   node tests/chapter5-browser.cjs .work/web [5-1 5-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, a command in the
// example's terminal, a first Check that fails with the hint for a network that nobody has
// touched, a wrong answer with its own hint (and in 5.1 the answer after three), the fix, a Check that passes, and a reload that
// keeps it all. Then the home and chapter pages show the chapter as done.
// Screenshots go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8159, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const LESSONS = {
  '5-1': {id: 'routers-1', wrongGuess: 'A', right: 'B', run: /inet 10\.0\.1\.1\/24[^]*inet 10\.0\.2\.1\/24/,
    tryIt: ['pc-a', 'ip route', /default via 10\.0\.1\.1 dev eth0/], untouched: /compare the inet line of each interface/,
    wrong: [['router', 'ip addr add 10.1.3.1 dev eth2']], wrongHint: /but without \/24/, answerAfterThree: true, reset: true,
    fix: [['pc-3', 'ping -c 1 10.1.1.10', /Destination Host Unreachable/], ['router', 'ip addr add 10.1.3.1/24 dev eth2']]},
  '5-2': {id: 'routers-2', wrongGuess: 'A', right: 'C', run: /Error: Nexthop has invalid gateway\./,
    tryIt: ['pc-a', 'ip route add default via 10.0.1.1; ping -c 1 10.0.2.10', /1 received/], untouched: /no line begins with default/,
    wrong: [['pc-2', 'ip route add default via 10.1.2.10']], wrongHint: /it is not the router/,
    fix: [['pc-2', 'ip route add default via 10.1.1.1', /Nexthop has invalid gateway/], ['pc-2', 'ip route replace default via 10.1.2.1'], ['pc-2', 'ping -c 1 10.1.3.10', /1 received/]]},
  '5-3': {id: 'routers-3', wrongGuess: 'C', right: 'B', run: /1\s+10\.0\.12\.2[^]*2\s+10\.0\.23\.3[^]*3\s+10\.0\.34\.4/,
    tryIt: ['r1', 'ping -c 1 10.0.34.4', /ttl=62/], fixFirst: ['r1', 'traceroute -n -q 1 -w 1 10.0.35.5', /2\s+10\.0\.24\.4/], untouched: /Find the first line with a router that should not be there/,
    wrong: [['r2', 'ip route del 10.0.35.0/24']], wrongHint: /r2 has no route to r5's network now/,
    fix: [['r2', 'ip route add 10.0.35.0/24 via 10.0.23.3'], ['r1', 'sleep 1; traceroute -n -q 1 -w 1 10.0.35.5', /2\s+10\.0\.23\.3/]]},
  '5-5': {id: 'routers-5', wrongGuess: 'B', right: 'A', run: /3 packets transmitted, 0 received/, seen: /ICMP echo request[^]*seq 3/,
    tryIt: ['pc-b', 'ping -c 1 10.0.1.10', /Network is unreachable/], untouched: /look at the way back/,
    wrong: [['r3', 'ip route add 10.0.12.0/24 via 10.0.34.4']], wrongHint: /does not go through r2/, reset: true,
    fix: [['r4', 'ping -c 1 10.0.12.1', /From 10\.0\.34\.3 icmp_seq=1 Destination Net Unreachable/], ['r3', 'ip route add 10.0.12.0/24 via 10.0.23.2']]},
  '5-task': {id: 'routers-task', task: true, untouched: /Begin at left/,
    wrong: [['left', 'ip route add default via 10.0.5.1']], wrongHint: /left is ready. On r1/,
    fix: [['r1', 'ip route add 10.0.7.0/24 via 10.0.6.2'], ['right', 'ip route add default via 10.0.7.1'], ['r2', 'ip route add 10.0.5.0/24 via 10.0.6.1'],
      ['r2', 'sysctl -w net.ipv4.ip_forward=1'], ['left', 'ping -c 1 10.0.7.10', /1 received/]],
    question: [['show', /Not this one\. It prints all the routes/], ['route', /Not this one\. In the manual/], ['get', /Right: get/]]},
};
const names = wanted.filter(name => LESSONS[name]), only = names.length ? names : Object.keys(LESSONS);
const runs = wanted.filter(name => /^\d+-(light|dark)$/.test(name));

async function lesson(context, name, label, log) {
  const L = LESSONS[name], page = await context.newPage(), errors = [];
  const check = (condition, message) => { if (!condition) throw new Error(`${name}: ${message}`); log.push(`  ok ${name} ${message}`); };
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const text = selector => page.locator(selector).first().textContent();
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-${name}-${part}.png`), fullPage: true});
  const fits = async part => check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${part}: no sideways scroll of the page`);
  // Runs a command in a terminal and waits for its end.
  async function run(term, [host, command, want], stopAfter) {
    await page.click(`${term} .term-tabs button[data-host=${host}]`);
    check((await text(`${term} .term-prompt span`)) === host, `the prompt names ${host}`);
    await page.fill(`${term} input`, command);
    await page.press(`${term} input`, 'Enter');
    if (stopAfter) {
      await page.waitForFunction(selector => /icmp_seq=2/.test(document.querySelector(selector).textContent), `${term} .term-out`, {timeout: MINUTE});
      await page.click(`${term} [data-term-stop]`);
    }
    await page.waitForFunction(([selector, line]) => {
      const box = document.querySelector(selector);
      return box.querySelector('[data-term-stop]').hidden && box.querySelector('.term-out').textContent.includes(line);
    }, [term, `${host}# ${command}`], {timeout: 2 * MINUTE});
    const out = await text(`${term} .term-out`), last = out.slice(out.lastIndexOf(`${host}# ${command}`));
    if (want) check(want.test(last), `on ${host}, ${command} prints what the lesson says`);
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
    if (L.seen) check(L.seen.test(await text('[data-seen]')), 'step 3 shows what tcpdump saw in this run');
    check(await page.locator(`.lesson-choice.is-answer input[value=${L.right}]`).count() === 1, `${L.right} is marked as the answer`);
    check(await page.locator('[data-step=read].is-missed').count() === 1, 'step 1 has a cross');
    await shot('2-run');
    await fits('step 2');
    await page.click('[data-go-why]');
    check(await page.locator('[data-explain] .takeaway').isVisible(), 'step 3 explains what happened');
    await run('#term-example', L.tryIt);
    if (L.stop) check(/packets transmitted/.test(await run('#term-example', L.stop, true)), 'Stop ends ping, which then prints its statistics');
    await shot('3-why');
    await fits('step 3');
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network to set up/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
    for (const [word, want] of L.question) {
      await page.fill('[data-question] input', word);
      await page.click('[data-question] button[type=submit]');
      check(want.test((await text('[data-question-feedback]')).replace(/\s+/g, ' ')), `the word ${word} gets its reply`);
    }
    check(await page.locator('[data-donebar]').isHidden(), 'part 2 alone does not finish the task');
  }
  if (L.fixFirst) await run('#term-fix', L.fixFirst);
  await press(L.untouched, 'the first Check fails with the hint for an untouched network');
  for (const step of L.wrong) await run('#term-fix', step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  if (L.answerAfterThree) {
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
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

async function manual(context, log) {
  const page = await context.newPage();
  await page.goto(BASE + 'lessons/5-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  // man in the terminal opens the page in Manuals, and the task's search finds ip route get.
  await page.fill('#term-fix input', 'man ip-route');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-route"]'));
  if (!/ip-route/.test(await page.locator('#term-fix .term-out').textContent())) throw new Error('man ip-route: the terminal does not say where the page opened');
  await page.fill('#manuals-dialog [data-man-find] input', 'get a single route');
  await page.press('#manuals-dialog [data-man-find] input', 'Enter');
  await page.waitForFunction(() => /^1 of \d+$/.test(document.querySelector('#manuals-dialog [data-man-found]').textContent));
  log.push('  ok man ip-route opens Manuals, and the page has get a single route');
  await page.screenshot({path: path.join(SHOTS, `${log[0]}-5-task-man.png`), fullPage: false});
  await page.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  for (const label of runs.length ? runs : ['390-light', '1200-dark']) {
    const [width, theme] = label.split('-'), log = [label];
    const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme});
    const jobs = [...only.map(name => () => lesson(context, name, label, log)), ...(names.length ? [] : [() => manual(context, log)])];
    // Each page is a whole machine: two at a time.
    await Promise.all([0, 1].map(async () => {
      for (let job; (job = jobs.shift());) await job().catch(error => { failed++; log.push('  FAILED ' + error.message); });
    }));
    if (!names.length && !failed) {
      const page = await context.newPage();
      await page.goto(BASE);
      await page.goto(BASE + 'chapters/routers/');
      const done = await page.locator('.lessons li.is-done').count(), links = await page.locator('.lessons li[data-lesson] a').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter5.png`), fullPage: true});
      if (links !== 6) { failed++; log.push(`  FAILED the chapter page links ${links} of 6 lessons`); } else log.push('  ok the chapter page lists all six as online');
      if (done !== 5) { failed++; log.push(`  FAILED the chapter page shows ${done} done, not the five of this test`); } else log.push('  ok the chapter page shows the five of this test as done');
    }
    await context.close();
    console.log(log.join('\n'));
  }
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
