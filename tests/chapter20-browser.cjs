// The lessons and the task of chapter 20 end to end in a real browser, with the real hosts:
//
//   node tests/chapter20-browser.cjs .work/web [20-1 20-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// option. Then the manual page that the task asks for, and the home and chapter pages. Screenshots
// go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8180, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/;
// Lets a session come up, or a way settle: the same command again until its output is right.
const until = (host, command, want) => [host, command, want, true];
const change = (host, about, from, to) => [host, `sed -i s/${from}/${to}/ /etc/bird/${about}.conf`, NONE], configure = host => [host, 'birdc configure', /\nReconfigured\n/], restart = host => [host, 'birdc configure', /\nReconfiguration in progress\n/];
const cat = (host, about, want) => [host, `cat /etc/bird/${about}.conf`, want], dots = address => address.replace(/\./g, '\\.');
// One trace, with these addresses on its lines in this order, and no other line.
const trace = (host, address, ...hops) => until(host, `traceroute -n -q 1 -w 1 ${address}`, new RegExp(`\\n${[...hops, address].map((hop, i) => ` ?${i + 1}  ${dots(hop)}  [\\d.]+ ms *\\n`).join('')}$`));
// One line of a file. And a list of routes with these networks, in any order, and no other network.
const line = (host, about, n, from, to) => [host, `sed -i ${n}s/${from}/${to}/ /etc/bird/${about}.conf`, NONE];
const routes = (host, what, ...want) => until(host, `birdc show route ${what}`.trim(), new RegExp(`^${want.map(net => `(?=[^]*\\n${dots(net)} +unicast)`).join('')}(?![^]*(?:\\n\\d[\\d./]+ +unicast[^]*){${want.length + 1}})`));
const numbered = (host, about, want) => [host, `cat -n /etc/bird/${about}.conf`, want];
const REPLY = / 0% packet loss/, noWay = from => new RegExp(`From ${dots(from)} icmp_seq=1 Destination Net Unreachable`);
const LESSONS = {
  '20-1': {id: 'bgp-policy-1', wrongGuess: 'C', right: 'B', run: /ready\.\nTable master4:\n10\.0\.2\.0\/24 +unicast \[r2 [\d:.]+\] \* \(100\) \[AS65002i\]\n\tvia 10\.0\.12\.2 on eth1\s*$/, putBack: true,
    tryIt: [numbered('r1', 'r2', / 5\t  reject;\n/), ['pc', 'ping -c 1 10.0.3.10', noWay('10.0.1.1')], line('r1', 'r2', 5, 'reject', 'accept'), configure('r1'), routes('r1', 'protocol r2', '10.0.2.0/24', '10.0.2.128/25', '10.0.3.0/24'), until('pc', 'ping -c 1 10.0.3.10', REPLY)],
    look: [['pc', 'ping -c 1 10.7.4.10', noWay('10.7.12.2')], until('r1', 'birdc show route for 10.7.4.10 all', /as_path: 65020\n[^]*as_path: 65030 65040\n/), numbered('r1', 'r2', / 5\t  accept;\n/), line('r1', 'r2', 5, 'reject', 'accept'), configure('r1')],
    untouched: /Go through the filter from the top, with the route 10\.7\.4\.0\/24/, wrong: [change('r1', 'r2', 'accept', 'reject'), configure('r1')], wrongHint: /The rule for 10\.7\.2\.0\/24, the network of r2, does not take it/, third: /line 5 said accept, without if/,
    fix: [line('r1', 'r2', 5, 'accept', 'reject'), configure('r1'), routes('r1', 'protocol r2', '10.7.2.0/24'), until('pc', 'ping -c 1 10.7.4.10', REPLY)]},
  '20-2': {id: 'bgp-policy-2', wrongGuess: 'C', right: 'B', run: /\n 1  10\.0\.2\.1  [^\n]*\n 2  10\.0\.23\.3  [^\n]*\n 3  10\.0\.3\.10  /, putBack: true,
    tryIt: [routes('r1', 'export r2', '10.0.1.0/24'), until('r2', 'birdc show route for 10.0.3.10', /\[r3 [\d:.]+\] \* \(100\) \[AS65003i\]\n\tvia 10\.0\.23\.3 on eth2\n$/), line('r1', 'r2', 5, 'reject', 'accept'), configure('r1'), trace('user', '10.0.3.10', '10.0.2.1', '10.0.12.1', '10.0.13.3')],
    look: [trace('user', '10.7.3.10', '10.7.2.1', '10.7.12.1', '10.7.13.3'), routes('r1', 'export r2', '10.7.1.0/24', '10.7.3.0/24', '10.7.5.0/24'), routes('r1', 'export r3', '10.7.1.0/24', '10.7.5.0/24'), numbered('r1', 'r2', / 6\t  if net = 10\.7\.3\.0\/24 then accept;\n/), line('r1', 'r2', 5, 'reject', 'accept'), configure('r1')],
    untouched: /r1 announced three networks to r2/, wrong: [change('r1', 'r3', 'all', 'none'), configure('r1'), trace('user', '10.7.3.10', '10.7.2.1', '10.7.23.3')], wrongHint: /do not pass the firm any more. But the filter for r2 is not right yet/, third: /line 6 in \/etc\/bird\/r2\.conf on r1 let it out/,
    fix: [line('r1', 'r2', 6, 'accept', 'reject'), configure('r1'), trace('user', '10.7.3.10', '10.7.2.1', '10.7.23.3')]},
  '20-3': {id: 'bgp-policy-3', wrongGuess: 'A', right: 'C', run: /\n 1  10\.0\.1\.1  [^\n]*\n 2  10\.0\.13\.3  [^\n]*\n 3  10\.0\.34\.4  [^\n]*\n 4  10\.0\.4\.10  /, putBack: true,
    tryIt: [routes('r1', '', '10.0.4.0/25', '10.0.4.0/24', '10.0.1.0/24'), until('r1', 'birdc show route for 10.0.4.200', /\n10\.0\.4\.0\/24 +unicast \[r2 /), change('r1', 'r3', 'all', 'none'), configure('r1'), trace('pc', '10.0.4.10', '10.0.1.1', '10.0.12.2', '10.0.24.4')],
    look: [['pc', 'ping -c 1 10.7.4.10', noWay('10.7.35.5')], routes('r1', '', '10.7.4.0/25', '10.7.4.0/24', '10.7.5.0/24', '10.7.1.0/24'), until('r1', 'birdc show route for 10.7.4.10 all', /as_path: 65030 65050\n/), numbered('r1', 'r3', / 4\t  if net ~ 10\.7\.0\.0\/24 then reject;\n/)],
    untouched: /two routes on r1 fit the address of the server/, wrong: [line('r1', 'r2', 4, '7.0.0', '7.4.0'), configure('r1')], wrongHint: /r2 passes on the true announcement/, third: /The false route is 10\.7\.4\.0\/25/,
    fix: [line('r1', 'r3', 4, '7.0.0', '7.4.0'), configure('r1'), routes('r1', '', '10.7.4.0/24', '10.7.5.0/24', '10.7.1.0/24'), until('pc', 'ping -c 1 10.7.4.10', REPLY)]},
  '20-task': {id: 'bgp-policy-task', task: true, look: [numbered('r1', 'r2', / 9\t  REST;\n/), ['r1', 'bird', /r2\.conf:4:\d+ syntax error/]], untouched: /still a word in capitals/,
    wrong: [change('r1', 'r2', 'NORMAL', 50), change('r1', 'r2', 'SPECIAL', 200), change('r1', 'r2', 'OWN', 'accept'), change('r1', 'r2', 'REST', 'reject'), ['r1', 'bird', NONE], trace('pc', '10.7.4.10', '10.7.1.1', '10.7.13.3', '10.7.34.4')], wrongHint: /your colleague's file about r3 is not/,
    fix: [line('r1', 'r3', 8, 'accept', 'reject'), configure('r1'), routes('r1', 'export r3', '10.7.1.0/24'), trace('pc', '10.7.5.10', '10.7.1.1', '10.7.12.2', '10.7.24.4')],
    after: [['r1', 'ping -c 1 -I 10.7.1.1 10.7.5.10', REPLY]]},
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
  async function run(term, [host, command, want, again], tries = 15) {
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
    if (again && !want.test(last) && tries) { await page.waitForTimeout(1000); return run(term, [host, command, want, again], tries - 1); }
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
    check(!/[`]|\*\*/.test(said), 'the hint has no marks of the document in it');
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
    check(L.run.test(await text('[data-output]')), 'the run prints what the lesson says');
    check(/Your guess was not right/.test(await text('[data-verdict]')), 'the verdict says the guess was not right');
    check(await page.locator(`.lesson-choice.is-answer input[value=${L.right}]`).count() === 1, `${L.right} is marked as the answer`);
    check(await page.locator('[data-step=read].is-missed').count() === 1, 'step 1 has a cross');
    await shot('2-run');
    await fits('step 2');
    await page.click('[data-go-why]');
    check(await page.locator('[data-explain] .takeaway').isVisible(), 'step 3 explains what happened');
    for (const step of L.tryIt) await run('#term-example', step);
    await shot('3-why');
    const marks = await page.evaluate(() => { const copy = document.querySelector('main').cloneNode(true); copy.querySelectorAll('pre, code, .term').forEach(part => part.remove()); return copy.textContent.match(/.{0,30}[*`].{0,30}/)?.[0]; });
    check(!marks, `the text has no marks of the document in it${marks ? ': ' + marks : ''}`);
    await fits('step 3');
    if (L.again) {
      await page.click('#step-2');
      await page.click('[data-run]');
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, {timeout: MINUTE});
      check(L.run.test(await text('[data-output]')) && await page.locator('[data-verdict]').isVisible(), 'a second run after Try it prints the same');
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
      check(L.run.test(await text('[data-output]')), 'with the network put back, the run prints the same again');
      await page.click('#step-3');
    }
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network with two providers/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  // Commands that only look, and commands of the example, on the network to fix, do not mend it.
  for (const step of L.look) await run('#term-fix', step);
  await press(L.untouched, L.task ? 'before anything is set, Check fails, with a hint that is true' : 'after commands of the example, the first Check fails, with a hint that is true');
  for (const step of L.wrong) await run('#term-fix', step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  // The third wrong Check has a hint of its own, and offers the answer.
  if (L.third) {
    await reset();
    await press(L.third, 'the third wrong Check says more');
    check(await page.locator('[data-fix-feedback] details').count() === 1, 'the third wrong Check offers the answer');
  }
  if (L.reset) await reset();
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
  if (L.task) check(/^Right: -I/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -I\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['I', /^Almost.*dash/], ['-i', /Capitals matter/], ['-B', /keeps the address/], ['-s 100', /about a size/], ['-W 1', /how long ping waits/], ['-n', /names of hosts/], ['-t', /source address/], ['source', /Look in the section OPTIONS/], ['ping I', /^Almost/],
    ['\u2013I', RIGHT], ['"-I"', RIGHT], ['-I.', RIGHT], ['-I interface', RIGHT], ['the option -I', RIGHT], ['ping -I', RIGHT], ['sudo ping -c 1 -I 10.7.1.1 10.7.5.10', RIGHT], ['r1# ping -I10.7.1.1 10.7.5.10', RIGHT], ['(-I)', RIGHT], ['-I', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the option ${typed} gets its own reply`);
    if (typed === '-i') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === '-B') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the option, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/20-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/(^|\s)-I\b|source address/.test(shown)) throw new Error('the task shows the option that the learner has to find');
  await page.fill('#term-fix input', 'man ping');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ping"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="ping"]').textContent.replace(/\s+/g, ' '));
  if (!/-I interface ?interface is either an address, an interface name/.test(entry)) throw new Error('the manual page of ping does not have the answer');
  log.push('  ok man ping opens the page with the option of the task');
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
      const state = await page.locator('[data-chapter="bgp-policy"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 20`); } else log.push('  ok the home page shows chapter 20 as done');
      await page.goto(BASE + 'chapters/bgp-policy/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter20.png`), fullPage: true});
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
