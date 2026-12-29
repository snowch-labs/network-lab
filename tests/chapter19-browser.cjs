// The lessons and the task of chapter 19 end to end in a real browser, with the real hosts:
//
//   node tests/chapter19-browser.cjs .work/web [19-1 19-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8179, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/;
// Lets a session come up, or a way settle: the same command again until its output is right.
const until = (host, command, want) => [host, command, want, true];
const change = (host, about, from, to) => [host, `sed -i s/${from}/${to}/ /etc/bird/${about}.conf`, NONE], configure = host => [host, 'birdc configure', /\nReconfigured\n/], restart = host => [host, 'birdc configure', /\nReconfiguration in progress\n/];
const cat = (host, about, want) => [host, `cat /etc/bird/${about}.conf`, want], dots = address => address.replace(/\./g, '\\.');
// One trace, with these addresses on its lines in this order, and no other line.
const trace = (host, address, ...hops) => until(host, `traceroute -n -q 1 -w 1 ${address}`, new RegExp(`\\n${[...hops, address].map((hop, i) => ` ?${i + 1}  ${dots(hop)}  [\\d.]+ ms *\\n`).join('')}$`));
// The AS paths that a router has for an address, the best one first.
const paths = (host, address, ...want) => until(host, `birdc show route for ${address} all`, new RegExp(`^(?:(?!as_path)[^])*${want.map(path => `BGP\\.as_path: ${path}\\n(?:(?!as_path)[^])*`).join('')}$`));
const REPLY = / 0% packet loss/;
const LESSONS = {
  '19-1': {id: 'bgp-paths-1', wrongGuess: 'B', right: 'C', run: /\n10\.0\.4\.0\/24 +unicast \[r2 [\d:.]+\] \* \(100\) \[AS65004i\]\n\tvia 10\.0\.12\.2 on eth1\n\tType: BGP univ\n\tBGP\.origin: IGP\n\tBGP\.as_path: 65002 65003 65004\n\tBGP\.next_hop: 10\.0\.12\.2\n\tBGP\.local_pref: 100\n/, again: true,
    tryIt: [cat('r2', 'r1', /\nlocal as 65002;\nneighbor 10\.0\.12\.1 as 65001;\nipv4 \{ import all; export all; \};\n$/), paths('r3', '10.0.4.10', '65004'), paths('r4', '10.0.1.10', '65003 65002 65001'), trace('pc', '10.0.4.10', '10.0.1.1', '10.0.12.2', '10.0.23.3', '10.0.34.4')],
    look: [['r1', 'birdc show route for 10.7.4.10 all', /\nNetwork not found\n/], paths('r2', '10.7.4.10', '65030 65010'), cat('r4', 'r3', /local as 65010;/), cat('r3', 'r4', /as 65010;/), ['pc', 'ping -c 1 10.7.4.10', /Destination Net Unreachable/]],
    untouched: /the path on r2 had two numbers/, wrong: [change('r4', 'r3', 65010, 65040), restart('r4')], wrongHint: /the file about r4, on r3, is not/, third: /Its number is in two files: \/etc\/bird\/r3\.conf on r4, and \/etc\/bird\/r4\.conf on r3\./,
    fix: [change('r4', 'r3', 65010, 65040), restart('r4'), change('r3', 'r4', 65010, 65040), restart('r3'), until('pc', 'ping -c 1 10.7.4.10', REPLY)]},
  '19-2': {id: 'bgp-paths-2', wrongGuess: 'A', right: 'B', run: /\n 1  10\.0\.1\.1  [^\n]*\n 2  10\.0\.15\.5  [^\n]*\n 3  10\.0\.45\.4  [^\n]*\n 4  10\.0\.4\.10  /, again: true,
    tryIt: [paths('r1', '10.0.4.10', '65005 65004', '65002 65003 65004'), trace('server', '10.0.1.10', '10.0.4.1', '10.0.45.5', '10.0.15.1'), ['r5', 'pkill bird', NONE], trace('pc', '10.0.4.10', '10.0.1.1', '10.0.12.2', '10.0.23.3', '10.0.34.4'), ['r5', 'bird', NONE], trace('pc', '10.0.4.10', '10.0.1.1', '10.0.15.5', '10.0.45.4')],
    look: [trace('pc', '10.7.3.10', '10.7.1.1', '10.7.15.5', '10.7.45.4', '10.7.34.3'), paths('r1', '10.7.3.10', '65050 65040 65030'), paths('r2', '10.7.3.10', '65010 65050 65040 65030'), ['r3', 'birdc show route export r2', /10\.7\.3\.0\/24 +unicast \[direct1/], ['r2', 'birdc show route protocol r3', /\nBIRD 2\.0\.12 ready\.\n$/]],
    untouched: /Does r3 announce its network to r2\? Does r2 take it/, wrong: [change('r2', 'r3', 'none', 'all')], wrongHint: /BIRD reads a file only when you tell it to/, third: /import none: take nothing\. It is \/etc\/bird\/r3\.conf on r2/,
    fix: [change('r2', 'r3', 'none', 'all'), configure('r2'), trace('pc', '10.7.3.10', '10.7.1.1', '10.7.12.2', '10.7.23.3'), paths('r1', '10.7.3.10', '65020 65030', '65050 65040 65030')]},
  '19-3': {id: 'bgp-paths-3', wrongGuess: 'B', right: 'C', run: /\n 1  10\.0\.1\.1  [^\n]*\n 2  10\.0\.13\.3  [^\n]*\n 3  10\.0\.34\.4  [^\n]*\n 4  10\.0\.4\.10  /, putBack: true,
    tryIt: [cat('r1', 'r3', /\ndefault bgp_local_pref 200;\n$/), until('r1', 'birdc show route for 10.0.4.10 all', /^(?=[^]*as_path: 65004\n)(?=[^]*as_path: 65002 65004\n)(?:(?!as_path)[^])*as_path: 65003 65004\n/), trace('server', '10.0.1.10', '10.0.4.1', '10.0.14.1'), change('r1', 'r3', 200, 20), restart('r1'), trace('pc', '10.0.4.10', '10.0.1.1', '10.0.14.4')],
    look: [trace('pc', '10.7.4.10', '10.7.1.1', '10.7.12.2', '10.7.24.4'), paths('r1', '10.7.4.10', '65020 65040', '65030 65040'), change('r1', 'r3', 200, 20), configure('r1')],
    untouched: /Which neighbour has it now, and which one should have it/, wrong: [change('r1', 'r2', 200, 100), restart('r1'), until('r1', 'birdc show route protocol r2 all', /local_pref: 100/)], wrongHint: /which has the lower router ID/, third: /200 in \/etc\/bird\/r2\.conf, and 100 in \/etc\/bird\/r3\.conf/,
    fix: [change('r1', 'r2', 200, 100), change('r1', 'r3', 100, 200), restart('r1'), trace('pc', '10.7.4.10', '10.7.1.1', '10.7.13.3', '10.7.34.4')]},
  '19-task': {id: 'bgp-paths-task', task: true, look: [trace('pc', '10.7.3.10', '10.7.1.1', '10.7.12.2', '10.7.23.3'), trace('server', '10.7.1.10', '10.7.3.1', '10.7.23.2', '10.7.12.1'), paths('r1', '10.7.3.10', '65020 65030')], untouched: /Where does it stop/,
    wrong: [change('r4', 'r5', 'none', 'all'), configure('r4'), paths('r1', '10.7.3.10', '65020 65030', '65050 65040 65030'), change('r1', 'r5', 100, 200), restart('r1'), trace('pc', '10.7.3.10', '10.7.1.1', '10.7.15.5', '10.7.45.4', '10.7.34.3')], wrongHint: /Which router decides for the packets of the server/,
    fix: [change('r3', 'r4', 100, 200), restart('r3'), trace('server', '10.7.1.10', '10.7.3.1', '10.7.34.4', '10.7.45.5', '10.7.15.1')],
    after: [['pc', 'traceroute -A -n -q 1 -w 1 10.7.3.10', /Servname not supported/]]},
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
    await page.waitForFunction(() => /running: the network before the repair/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  if (L.task) check(/^Right: -A/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -A\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['A', /^Almost.*one dash/], ['-a', /Capitals matter/], ['-n', /names of the routers/], ['-w 1', /how long it waits/], ['traceroute -q', /how long it waits/], ['-e', /asks no registry/], ['-I', /speaks of AS paths/], ['--mtu', /speaks of AS paths/], ['AS path', /Look in the section OPTIONS/], ['as-path-lookups', /^Almost/], ['traceroute A', /^Almost/],
    ['--as-path-lookups', RIGHT], ['\u2014as-path-lookups', RIGHT], ['\u2013A', RIGHT], ['"-A"', RIGHT], ['-A.', RIGHT], ['the option -A', RIGHT], ['traceroute -A', RIGHT], ['sudo traceroute -n -A 10.7.3.10', RIGHT], ['pc# traceroute -An 10.7.3.10', RIGHT], ['-A, --as-path-lookups', RIGHT], ['-A,--as-path-lookups', RIGHT], ['-A?', RIGHT], ['(-A)', RIGHT], ['traceroute -Anq1 10.7.3.10', RIGHT], ['-A', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the option ${typed} gets its own reply`);
    if (typed === '-a') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === '-n') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the option, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/19-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/(^|\s)-A\b|as-path/.test(shown)) throw new Error('the task shows the option that the learner has to find');
  await page.fill('#term-fix input', 'man traceroute');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="traceroute"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="traceroute"]').textContent.replace(/\s+/g, ' '));
  if (!/-A, --as-path-lookups ?Perform AS path lookups in routing registries/.test(entry)) throw new Error('the manual page of traceroute does not have the answer');
  log.push('  ok man traceroute opens the page with the option of the task');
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
      const state = await page.locator('[data-chapter="bgp-paths"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 19`); } else log.push('  ok the home page shows chapter 19 as done');
      await page.goto(BASE + 'chapters/bgp-paths/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter19.png`), fullPage: true});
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
