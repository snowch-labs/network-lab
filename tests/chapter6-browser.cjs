// The lessons and the task of chapter 6 end to end in a real browser, with the real hosts:
//
//   node tests/chapter6-browser.cjs .work/web [6-1 6-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// word. Then the manual page that the task asks for, and the home and chapter pages. Screenshots
// go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8166, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const LOOP = /\n 1  10\.0\.1\.1 [^\n]*\n 2  10\.0\.12\.2 [^\n]*\n 3  10\.0\.1\.1 [^\n]*\n 4  10\.0\.12\.2 [^\n]*\n 5  10\.0\.1\.1 [^\n]*\n 6  10\.0\.12\.2 /;
const LESSONS = {
  '6-1': {id: 'routing-tables-1', wrongGuess: 'A', right: 'C', run: /# ip route get 10\.7\.3\.5\n10\.7\.3\.5 via 10\.0\.1\.4 dev eth0 src 10\.0\.1\.1 uid 0 ?\n    cache/, putBack: true,
    tryIt: [['r1', 'ip route get 10.7.9.1', /via 10\.0\.1\.3 /], ['r1', 'ip route get 10.8.1.1', /via 10\.0\.1\.2 /], ['r1', 'ip route del 10.7.3.0/24'], ['r1', 'ip route get 10.7.3.5', /via 10\.0\.1\.3 /]],
    look: [['pc', 'ping -c 1 10.6.7.10', /From 10\.6\.13\.3 icmp_seq=1 Destination Net Unreachable/], ['r1', 'ip route del 10.7.3.0/24', /No such process/], ['r1', 'ip route get 10.6.7.10', /via 10\.6\.13\.3 /]],
    untouched: /but another route also fits 10\.6\.7\.10/, wrong: [['r1', 'ip route add 10.6.7.10/32 via 10.6.12.2']], wrongHint: /not for every address of 10\.6\.7\.0\/24/,
    fix: [['r1', 'ip route del 10.6.7.0/24'], ['pc', 'ping -c 1 10.6.7.10', /1 received/]]},
  '6-2': {id: 'routing-tables-2', wrongGuess: 'C', right: 'B', run: /\n 1  10\.0\.12\.2(?:  [\d.]+ ms){3} ?\n 2  10\.0\.2\.10(?:  [\d.]+ ms){3}/, again: true,
    tryIt: [['r1', 'ip link set eth0 down'], ['r1', 'ip route', /^(?![^]*10\.0\.12\.)[^]*metric 200/], ['r1', 'traceroute -n -w 1 10.0.2.10', /\n 1  10\.0\.13\.3 /], ['r1', 'ip link set eth0 up'], ['r1', 'sleep 1; ip route', /^(?![^]*metric 100)[^]*10\.0\.12\.0\/24 dev eth0/], ['r1', 'ip route add 10.0.2.0/24 via 10.0.12.2 metric 100']],
    look: [['office', 'traceroute -n -q 1 -w 1 10.6.9.10', /\n 1  10\.6\.22\.3 /], ['office', 'ip route add 10.0.2.0/24 via 10.0.12.2 metric 100', /Error/], ['office', 'ip route', /default via 10\.6\.22\.3 dev eth1 metric 50 ?\ndefault via 10\.6\.21\.2 dev eth0 metric 100/]],
    untouched: /compare the metrics of all the default routes/, wrong: [['office', 'ip route del default via 10.6.22.3']], wrongHint: /so it has no backup/,
    fix: [['office', 'ip route add default via 10.6.22.3 metric 200'], ['office', 'sleep 1; traceroute -n -q 1 -w 1 10.6.9.10', /\n 1  10\.6\.21\.2 /]]},
  '6-3': {id: 'routing-tables-3', wrongGuess: 'B', right: 'C', run: LOOP, putBack: true,
    tryIt: [['pc', 'ping -c 1 10.0.9.10', /From 10\.0\.12\.2 icmp_seq=1 Time to live exceeded/], ['r1', 'ip route get 10.0.9.10', /via 10\.0\.12\.2 /], ['r2', 'ip route get 10.0.9.10', /via 10\.0\.12\.1 /], ['r2', 'ip route del default'], ['pc', 'ping -c 1 10.0.9.10', /From 10\.0\.12\.2 icmp_seq=1 Destination Net Unreachable/]],
    look: [['r1', 'traceroute -n -q 1 -w 1 -m 6 10.6.45.5', /\n 1  10\.6\.12\.2 [^\n]*\n 2  10\.6\.23\.3 [^\n]*\n 3  10\.6\.12\.2 [^\n]*\n 4  10\.6\.23\.3 /], ['r3', 'ip route', /10\.6\.45\.0\/24 via 10\.6\.23\.2 /], ['r3', 'ip route get 10.0.9.10']],
    untouched: /which of them is nearer to the server/, wrong: [['r3', 'ip route del 10.6.45.0/24']], wrongHint: /it does not send them to r4 either/,
    fix: [['r3', 'ip route replace 10.6.45.0/24 via 10.6.34.4'], ['r1', 'ping -c 1 10.6.45.5', /1 received/]]},
  '6-4': {id: 'routing-tables-4', wrongGuess: 'B', right: 'A', run: /# ip route get 10\.0\.7\.10\n10\.0\.7\.10 via 10\.0\.2\.2 dev eth0 src 10\.0\.2\.1 uid 0 ?\n    cache/, again: true,
    tryIt: [['r1', 'ip route get 10.0.8.10', /via 10\.0\.3\.3 /], ['r1', 'ping -c 1 10.0.7.1', /1 received/], ['r1', 'ip route add 10.0.6.0/22 via 10.0.2.2', /Error: Invalid prefix for given prefix length\./]],
    look: [['pc', 'ping -c 1 10.6.6.1', /Time to live exceeded/], ['r1', 'ip route get 10.6.6.1', /via 10\.6\.2\.2 /], ['r1', 'ip route', /10\.6\.4\.0\/22 via 10\.6\.2\.2 /], ['r1', 'ip route add 10.0.6.0/22 via 10.0.2.2', /Error/]],
    untouched: /Which networks does that route cover, from the first to the last/, wrong: [['r1', 'ip route del 10.6.4.0/22']], wrongHint: /not send all packets for 10\.6\.4\.0\/24 to r2 now/,
    fix: [['r1', 'ip route add 10.6.4.0/23 via 10.6.2.2'], ['pc', 'ping -c 1 10.6.6.1', /1 received/]]},
  '6-task': {id: 'routing-tables-task', task: true, look: [['r1', 'ip route', /default via 10\.6\.1\.9 /]], untouched: /not send all packets for 10\.6\.8\.0\/24 to r2 yet/,
    wrong: [['r1', 'ip route add 10.6.8.0/21 via 10.6.2.2']], wrongHint: /Which rule decides when two routes fit/,
    fix: [['r1', 'ip route add 10.6.11.0/24 via 10.6.3.3'], ['isp', 'traceroute -n -q 1 -w 1 -m 6 10.6.14.1', /\n 3  10\.6\.1\.1 [^\n]*\n 4  10\.6\.2\.2 /]],
    // What the page says after the right word.
    after: [['r2', 'ip route add blackhole 10.6.8.0/21'], ['isp', 'sleep 1; traceroute -n -q 1 -w 1 -m 6 10.6.14.1', /\n 1  10\.6\.1\.1 [^\n]*\n 2  \*/], ['r1', 'ping -c 1 10.6.12.1', /1 received/]]},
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
  // The page does not scroll sideways, and no command or table that shows is cut off.
  const fits = async part => {
    const cut = await page.evaluate(() => [...document.querySelectorAll('main .code-block, main .table-box')].filter(box => box.offsetParent && box.scrollWidth > box.clientWidth + 1).map(box => box.textContent));
    check(!cut.length, `${part}: every command and table shows whole${cut.length ? ': ' + cut.join(' | ') : ''}`);
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${part}: no sideways scroll of the page`);
  };
  // Runs a command in a terminal and waits for its end.
  async function run(term, [host, command, want]) {
    await page.click(`${term} .term-tabs button[data-host=${host}]`);
    check((await text(`${term} .term-prompt span`)) === host, `the prompt names ${host}`);
    // The same command can stand there from an earlier step: wait for one more of it.
    const line = `${host}# ${command}\n`, before = (await text(`${term} .term-out`)).split(line).length;
    await page.fill(`${term} input`, command);
    await page.press(`${term} input`, 'Enter');
    await page.waitForFunction(([selector, line, before]) => {
      const box = document.querySelector(selector);
      return box.querySelector('[data-term-stop]').hidden && box.querySelector('.term-out').textContent.split(line).length > before;
    }, [term, line, before], {timeout: 2 * MINUTE});
    const out = await text(`${term} .term-out`), last = out.slice(out.lastIndexOf(`${host}# ${command}`));
    if (want) {
      const right = want.test(last);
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

  await page.goto(`${BASE}lessons/${name}/`);
  if (!L.task) {
    await shot('1-read');
    await fits('step 1');
    check(await page.evaluate(() => { const box = document.querySelector('.net-command'); return box.scrollWidth <= box.clientWidth + 1; }), 'the whole command shows');
    await page.locator('.lesson-choice', {has: page.locator(`input[value=${L.wrongGuess}]`)}).click();
    await page.click('[data-go-run]');
    await page.waitForSelector('[data-verdict]:not([hidden])', {timeout: 3 * MINUTE});
    check(L.run.test(await text('[data-output]')), 'the run prints what the lesson says');
    check(/Your guess was not right/.test(await text('[data-verdict]')), 'the verdict says the guess was not right');
    check(await page.locator(`.lesson-choice.is-answer input[value=${L.right}]`).count() === 1, `${L.right} is marked as the answer`);
    check(await page.locator('[data-step=read].is-missed').count() === 1, 'step 1 has a cross');
    await shot('2-run');
    check(await page.evaluate(() => { const box = document.querySelector('[data-output]'); return box.scrollHeight <= box.clientHeight + 1; }), 'the whole output shows');
    await fits('step 2');
    await page.click('[data-go-why]');
    check(await page.locator('[data-explain] .takeaway').isVisible(), 'step 3 explains what happened');
    for (const step of L.tryIt) await run('#term-example', step);
    await shot('3-why');
    await fits('step 3');
    if (L.again) {
      await page.click('#step-2');
      await page.click('[data-run]');
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, {timeout: MINUTE});
      check(L.run.test(await text('[data-output]')) && await page.locator('[data-verdict]').isVisible(), 'a second run after Try it prints the same');
      await page.click('#step-3');
    }
    if (L.putBack) {
      // Try it took a route away. The next run says so, and the page offers the network as the lesson gave it.
      await page.click('#step-2');
      await page.click('[data-run]');
      const back = page.getByRole('button', {name: 'Put the network back, and run again'});
      await back.waitFor({timeout: MINUTE});
      check(!await page.locator('[data-verdict]').isVisible(), 'a run after Try it says that the network has changed');
      await back.click();
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled && !document.querySelector('[data-verdict]').hidden, null, {timeout: 2 * MINUTE});
      check(L.run.test(await text('[data-output]')), 'with the network put back, the run prints the same again');
      await page.click('#step-3');
    }
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network to set up/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  // Commands that only look, and commands of the example, on the network to fix, do not mend it.
  for (const step of L.look) await run('#term-fix', step);
  await press(L.untouched, L.task ? 'before any route is added, Check fails, with a hint that is true' : 'after commands of the example, the first Check fails, with a hint that is true');
  for (const step of L.wrong) await run('#term-fix', step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  for (const step of L.fix) await run('#term-fix', step);
  await press(L.task ? /^Right\. Part 1 is done/ : /^Fixed\./, 'the Check passes after the fix');
  if (L.task) await word(page, check);
  for (const step of L.after ?? []) await run('#term-fix', step);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that it is done');
  await shot('5-fixed');
  await fits('the last step');
  await page.reload();
  await page.waitForSelector('[data-donebar]:not([hidden])');
  check((L.task ? /^Right\. Part 1/ : /^Fixed\./).test(await text('[data-fix-feedback]')), 'after a reload the result still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: blackhole\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['unreachable', /sends the sender a message/], ['prohibit', /sends the sender a message/], ['throw', /ends the search in one list/], ['unicast', /does not drop packets/], ['drop', /look for the list of route types/], ['blackhole or prohibit', /^Almost/], ['black hole', /one word/],
    ['Blackhole', RIGHT], ['"blackhole"', RIGHT], ['\u2018blackhole\u2019', RIGHT], ['blackhole.', RIGHT], ['blackhole 10.6.8.0/21', RIGHT], ['ip route add blackhole 10.6.8.0/21', RIGHT], ['blackhole', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
  }
}

// The manual page that the task names has the word, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the word shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/6-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/blackhole/i.test(shown)) throw new Error('the task shows the word that the learner has to find');
  if (shown.includes('10.6.8.0/21')) throw new Error('part 2 shows the summary that the learner has to find in part 1');
  if (shown.includes('10.6.14.')) throw new Error('the page shows how far the summary reaches before part 1 is done');
  await page.fill('#term-fix input', 'man ip-route');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-route"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="ip-route"]').textContent.replace(/\s+/g, ' '));
  // The link beside the task leads to the list of route types.
  const link = await page.evaluate(() => JSON.parse(document.querySelector('[data-lesson-manuals]').textContent).pages[0].anchor);
  const near = await page.evaluate(id => { const at = document.querySelector('#manuals-dialog article[data-page^="ip-route"]').textContent; const start = document.getElementById(id) ?? document.querySelector(`#manuals-dialog [id$="${id}"]`); return at.slice(at.indexOf(start.textContent)).replace(/\s+/g, ' ').slice(0, 1500); }, link);
  if (!/Route types: unicast/.test(near)) throw new Error(`the manual link of the task leads to ${link}, and not to the route types: ${near.slice(0, 200)}`);
  if (!/blackhole - these destinations are unreachable\. Packets are discarded silently\./.test(entry)) throw new Error('the manual page of ip route does not have the answer');
  log.push('  ok man ip-route opens the page with the word of the task');
  await context.close();
}

// After chapter 5 the course goes on with 6.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 5) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 6\.1/.test(next)) throw new Error(`after chapter 5 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 5 the home page goes on with ${next}`);
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  for (const label of runs.length ? runs : ['390-light', '1200-dark']) {
    const [width, theme] = label.split('-'), log = [label];
    const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme});
    const jobs = [...only.map(name => () => lesson(context, name, label, log)), ...(names.length ? [] : [() => manual(browser, log), () => onward(browser, log)])];
    // Each page is a whole machine: two at a time.
    await Promise.all([0, 1].map(async () => {
      for (let job; (job = jobs.shift());) await job().catch(error => { failed++; log.push('  FAILED ' + error.message); });
    }));
    if (!names.length && !failed) {
      const page = await context.newPage();
      await page.goto(BASE);
      const state = await page.locator('[data-chapter="routing-tables"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 6`); } else log.push('  ok the home page shows chapter 6 as done');
      await page.goto(BASE + 'chapters/routing-tables/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter6.png`), fullPage: true});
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
