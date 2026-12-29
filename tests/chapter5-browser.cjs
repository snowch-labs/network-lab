// The lessons and the task of chapter 5 that use lesson-form.mjs, end to end in a real browser,
// with the real routers (5.4 has its own test, lesson-browser.cjs). Made from chapter1-browser.cjs:
//
//   node tests/chapter5-browser.cjs .work/web [5-1 5-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, a command in the
// example's terminal, a first Check that fails with the hint for a network that nobody has
// touched, a wrong answer with its own hint (and in 5.1 the answer after three), the fix, a Check that passes, and a reload that
// keeps it all. For 5.5 also a Check during the run, two runs in a row, and a run on a changed network. Then the home and chapter pages show the chapter as done.
// Screenshots go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8159, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const LESSONS = {
  '5-1': {id: 'routers-1', wrongGuess: 'A', right: 'B', begins: /^10\.0\.1\.0\/24 dev eth0/, run: /10\.0\.1\.0\/24 dev eth0[^]*10\.0\.2\.0\/24 dev eth1/,
    tryIt: ['router', 'ip addr del 10.0.2.1/24 dev eth1; ip route', /\n10\.0\.1\.0\/24 dev eth0 [^\n]*\s*$/],
    tryMore: ['router', 'ip addr add 10.0.2.1/24 dev eth1; ip route', /\n10\.0\.2\.0\/24 dev eth1 /],
    // Try it once more on the network to fix: it mends nothing there.
    example: ['pc-3', 'router', 'pc-1', 'pc-2'].map(host => [host, 'ip addr del 10.0.2.1/24 dev eth1; ip addr add 10.0.2.1/24 dev eth1; ip route']), untouched: /One of the router's three addresses is not on its interface/,
    wrong: [['router', 'ip addr add 10.1.3.1 dev eth2']], wrongHint: /but without \/24/, answerAfterThree: true, reset: true,
    fix: [['pc-3', 'ping -c 1 10.1.1.10', /Destination Host Unreachable/], ['router', 'ip addr add 10.1.3.1/24 dev eth2']]},
  '5-2': {id: 'routers-2', wrongGuess: 'A', right: 'C', begins: /^Error:/, run: /Error: Nexthop has invalid gateway\./,
    tryIt: ['pc-a', 'ip route add default via 10.0.1.1; ping -c 1 10.0.2.10', /1 received/], untouched: /No line sends default through the router yet/,
    // A default route to the link itself: the hint must be true for that too.
    firstWrong: [['pc-2', 'ip route add default dev eth0'], /No line sends default through the router yet.*use replace in place of add/],
    wrong: [['pc-2', 'ip route replace default via 10.1.2.10']], wrongHint: /it is not the router/,
    fix: [['pc-2', 'ip route add default via 10.1.1.1', /Nexthop has invalid gateway/], ['pc-2', 'ip route replace default via 10.1.2.1'], ['pc-2', 'ping -c 1 10.1.3.10', /1 received/]]},
  '5-3': {id: 'routers-3', wrongGuess: 'C', right: 'B', begins: /^traceroute to 10\.0\.34\.4/, runTwice: true, run: /1\s+10\.0\.12\.2[^]*2\s+10\.0\.23\.3[^]*3\s+10\.0\.34\.4/,
    tryIt: ['r1', 'ping -c 1 10.0.34.4', /ttl=62/], fixFirst: ['r1', 'traceroute -n -q 1 -w 1 10.0.35.5', /2\s+10\.0\.24\.4/], untouched: /Find the first line with a router that should not be there/,
    firstWrong: [['r2', 'ip route del 10.0.35.0/24'], /through another router now\. Set one on r2, with replace/],
    wrong: [['r2', 'ip route replace 10.0.35.0/24 dev eth1']], wrongHint: /through another router now\. Set one on r2, with replace/,
    fix: [['r2', 'ip route replace 10.0.35.0/24 via 10.0.23.3'], ['r1', 'sleep 1; traceroute -n -q 1 -w 1 10.0.35.5', /2\s+10\.0\.23\.3/]]},
  '5-5': {id: 'routers-5', wrongGuess: 'B', right: 'A', begins: /^PING 10\.0\.2\.10/, run: /3 packets transmitted, 0 received/, seen: true,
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
      return !box.querySelector('[data-term-run]').disabled && box.querySelector('.term-out').textContent.split(line).length > before;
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
  const shipped = L.seen && await text('[data-seen]');
  if (L.seen) check((await text('[data-seen-run]')) === 'one run', 'before a run, step 3 calls its output one run');
  if (!L.task) {
    await shot('1-read');
    await fits('step 1');
    await page.locator('.lesson-choice', {has: page.locator(`input[value=${L.wrongGuess}]`)}).click();
    await page.click('[data-go-run]');
    await page.waitForSelector('[data-verdict]:not([hidden])', {timeout: 3 * MINUTE});
    check(L.run.test(await text('[data-output]')), 'the run prints what the lesson says');
    check(L.begins.test((await text('[data-output]')).split('\n')[1]), 'the output begins with the first line of the command, and nothing of the page\'s own');
    if (L.runTwice) {
      await page.click('[data-run]');
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, {timeout: MINUTE});
      check(L.run.test(await text('[data-output]')) && await page.locator('[data-verdict]').isVisible(), 'a second run at once prints the same');
    }
    check(/Your guess was not right/.test(await text('[data-verdict]')), 'the verdict says the guess was not right');
    if (L.seen) {
      const seen = await text('[data-seen]');
      check(seen !== shipped && threeRequests(seen), 'step 3 shows what tcpdump saw in this run, and not the output that the page came with');
      check((await text('[data-seen-run]')) === 'your run', 'step 3 calls it your run');
    }
    check(await page.locator(`.lesson-choice.is-answer input[value=${L.right}]`).count() === 1, `${L.right} is marked as the answer`);
    check(await page.locator('[data-step=read].is-missed').count() === 1, 'step 1 has a cross');
    await shot('2-run');
    await fits('step 2');
    await page.click('[data-go-why]');
    check(await page.locator('[data-explain] .takeaway').isVisible(), 'step 3 explains what happened');
    await run('#term-example', L.tryIt);
    if (L.tryMore) await run('#term-example', L.tryMore);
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
  for (const step of L.example ?? []) await run('#term-fix', step);
  await press(L.untouched, `the first Check fails with the hint for ${L.example ? 'a network that only the commands of the example touched' : 'an untouched network'}`);
  if (L.firstWrong) {
    await run('#term-fix', L.firstWrong[0]);
    await press(L.firstWrong[1], 'another wrong answer gets a hint that is true for it');
  }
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
  if (L.seen) check((await text('[data-seen-run]')) === 'one run' && (await text('[data-seen]')) === shipped, 'after a reload step 3 calls its output one run again');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// Three requests and no other line: what lesson 5.5 says under the output of tcpdump.
function threeRequests(seen) {
  const lines = seen.trim().split('\n');
  return lines.length === 3 && lines.every((line, i) => /^[\d:.]+ IP 10\.0\.1\.10 > 10\.0\.2\.10: ICMP echo request, id \d+, seq \d, length 64$/.test(line.trim()) && line.includes(`seq ${i + 1},`));
}

// What can go wrong around the run of 5.5, which starts tcpdump on another host.
async function around(shared, log) {
  // A profile of its own: the lesson's own test keeps its progress in the shared one.
  const context = await shared.browser().newContext({viewport: {width: +log[0].split('-')[0], height: 844}, colorScheme: log[0].split('-')[1]});
  const page = await context.newPage(), text = selector => page.locator(selector).first().textContent();
  const check = (condition, message) => { if (!condition) throw new Error('5-5: ' + message); log.push('  ok 5-5 ' + message); };
  const runs = async () => page.waitForFunction(() => !document.querySelector('[data-run]').disabled && !document.querySelector('[data-after-run]').hidden, null, {timeout: 3 * MINUTE});
  await page.goto(BASE + 'lessons/5-5/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shipped = await text('[data-seen]');
  // A Check in the middle of the run waits for it, and does not take the hosts away from it.
  await page.click('[data-go-run]');
  await page.waitForTimeout(500);
  await page.click('#step-4');
  await page.click('[data-check]');
  await runs();
  check(/^pc-a# ping [^\n]*\nPING 10\.0\.2\.10 [^\n]*\n\s*--- 10\.0\.2\.10 ping statistics ---\n3 packets transmitted, 0 received[^\n]*\s*$/.test(await text('[data-output]')), 'a Check during the run leaves its output whole, and nothing else in it');
  check(threeRequests(await text('[data-seen]')) && (await text('[data-seen]')) !== shipped, 'and what tcpdump saw');
  await page.waitForFunction(() => /^Not fixed/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 3 * MINUTE});
  // Run again straight after a run: the packets of one run only.
  await page.click('#step-2');
  await page.click('[data-run]');
  await runs();
  const first = await text('[data-seen]');
  await page.click('[data-run]');
  await runs();
  check(threeRequests(await text('[data-seen]')) && (await text('[data-seen]')) !== first, 'a second run at once shows its own three packets');
  // Give pc-b its gateway, as Try it says. Then Run shows something else than the question is about.
  await page.click('#step-3');
  await page.click('#term-example .term-tabs button[data-host=pc-b]');
  await page.fill('#term-example input', 'ip route add default via 10.0.2.1');
  await page.press('#term-example input', 'Enter');
  await page.waitForFunction(() => /pc-b# ip route add/.test(document.querySelector('#term-example .term-out').textContent) && !document.querySelector('#term-example [data-term-run]').disabled, null, {timeout: 2 * MINUTE});
  await page.click('#step-2');
  await page.click('[data-run]');
  await runs();
  check(/3 received/.test(await text('[data-output]')), 'with a gateway on pc-b the run gets three replies');
  check(await page.locator('[data-verdict]').isHidden() && await page.getByText('This run does not show what the question is about').isVisible(), 'the page does not judge the guess by that run, and says why');
  check(threeRequests(await text('[data-seen]')), 'step 3 keeps output that fits its text');
  await page.click('text=Put the network back, and run again');
  await page.waitForFunction(() => /0 received/.test(document.querySelector('[data-output]').textContent), null, {timeout: 3 * MINUTE});
  await runs();
  check(await page.locator('[data-verdict]').isVisible() && await page.getByText('This run does not show what the question is about').isHidden(), 'the network can be put back');
  await context.close();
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
  await page.fill('#manuals-dialog [data-manual-find] input', 'ip route');
  await page.press('#manuals-dialog [data-manual-find] input', 'Enter');
  await page.waitForFunction(() => /^1 of \d+$/.test(document.querySelector('#manuals-dialog [data-manual-found]').textContent));
  if (!/ip route get\s+get a single route/.test((await page.locator('#manuals-dialog article').textContent()).replace(/\s+/g, ' '))) throw new Error('man ip-route: no line under ip route get says what it does');
  log.push('  ok man ip-route opens Manuals, where ip route is found, and the line under ip route get says what it does');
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
    const jobs = [...only.map(name => () => lesson(context, name, label, log)), ...(names.length ? [] : [() => manual(context, log)]), ...(only.includes('5-5') ? [() => around(context, log)] : [])];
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
