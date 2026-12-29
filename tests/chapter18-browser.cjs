// The lessons and the task of chapter 18 end to end in a real browser, with the real hosts:
//
//   node tests/chapter18-browser.cjs .work/web [18-1 18-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8178, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, FILE = '/etc/bird/bgp.conf';
// Lets a session come up or go: the same command again until its output is right, for half a minute at most.
const until = (host, command, want) => [host, command, want, true];
const change = (host, from, to) => [host, `sed -i s/${from}/${to}/ ${FILE}`, NONE], configure = host => [host, 'birdc configure', /\nReconfigured\n/], restart = host => [host, 'birdc configure', /\nReconfiguration in progress\n/];
const says = (host, want) => until(host, 'birdc show protocols', want), cat = (host, want) => [host, `cat ${FILE}`, want];
const UP = /\nr[12] +BGP +--- +up +[\d:.]+ +Established/, SILENT = /\n3 packets transmitted, 0 received, 100% packet loss/;
const HUNG_UP = /\nr1 +BGP +--- +start +[\d:.]+ +Active +Socket: Connection (closed|reset by peer)/;
const NO_WAY = /From 10\.\d\.1\.1 icmp_seq=1 Destination Net Unreachable/, REPLY = / 0% packet loss/;
const LESSONS = {
  '18-1': {id: 'bgp-sessions-1', wrongGuess: 'A', right: 'B', run: /^r1# [^\n]*\nBIRD 2\.0\.12 ready\.\nName [^]*\nkernel1 [^\n]*\nr2 +BGP +--- +up +[\d:.]+ +Established *\n$/, again: true,
    tryIt: [cat('r1', /\nlocal as 65001;\nneighbor 10\.0\.9\.2 as 65002;\n$/), ['r1', 'ip route', /^(?![^]*10\.0\.3\.0)[^]*\n10\.0\.2\.0\/24 via 10\.0\.9\.2 dev eth1 proto bird metric 32/], says('r3', HUNG_UP), ['r3', 'ping -c 1 10.0.9.1', REPLY]],
    look: [['pc', 'ping -c 1 10.7.2.10', NO_WAY], says('r1', /Received: Bad peer AS/), says('r2', /BGP Error: Bad peer AS/), cat('r2', /as 65001;/)],
    untouched: /Compare the line on r1 with r2 in the picture/, wrong: [change('r1', 65010, 65001), restart('r1'), says('r1', UP)], wrongHint: /they have to be the real ones/, reset: true,
    fix: [change('r2', 65001, 65010), restart('r2'), until('pc', 'ping -c 1 10.7.2.10', REPLY)]},
  '18-2': {id: 'bgp-sessions-2', wrongGuess: 'A', right: 'B', run: /\nFrom 10\.0\.1\.1 icmp_seq=1 Destination Net Unreachable/, putBack: true,
    tryIt: [says('r1', /\nr2 +BGP +--- +start +[\d:.]+ +Active +Socket: Connection refused/), ['r2', 'birdc show protocols', /Unable to connect to server control socket/], ['r1', 'ip link set eth1 down', NONE], says('r1', /Idle +Error: Neighbor lost/), ['r1', 'ip link set eth1 up', NONE], ['r2', 'bird', NONE], says('r1', UP), until('pc', 'ping -c 1 10.0.2.10', REPLY)],
    look: [['pc', 'ping -c 1 10.7.2.10', NO_WAY], says('r1', /(Connect|Active) +Socket: No route to host/), says('r2', HUNG_UP), cat('r1', /10\.7\.12\.20 as 65020/), ['r2', 'bird', /another BIRD running/]],
    untouched: /which one is in the picture/, wrong: [change('r1', '12.20', '12.2')], wrongHint: /BIRD reads a file only when you tell it to/,
    fix: [restart('r1'), says('r1', UP), until('pc', 'ping -c 1 10.7.2.10', REPLY)]},
  '18-3': {id: 'bgp-sessions-3', wrongGuess: 'B', right: 'C', run: SILENT, putBack: true,
    tryIt: [['pc', 'ping -c 3 -W 1 10.0.2.10', NO_WAY], cat('r2', /export none;/), ['r2', 'birdc show route export r1', /\nBIRD 2\.0\.12 ready\.\n$/], ['r1', 'birdc show route export r2', /\n10\.0\.1\.0\/24 +unicast \[direct1 [\d:.]+\] \* \(240\)\n\tdev eth0/], ['r2', 'birdc show route protocol r1', /\[r1 [\d:.]+\] \* \(100\) \[AS65001i\]\n\tvia 10\.0\.12\.1 on eth1/],
      change('r2', 'none', 'all'), configure('r2'), until('server', 'ping -c 3 -W 1 10.0.1.10', REPLY), ['r1', 'ip route', /\n10\.0\.2\.0\/24 via 10\.0\.12\.2 dev eth1 proto bird metric 32/]],
    look: [['pc', 'ping -c 3 -W 1 10.7.2.10', SILENT], says('r1', UP), says('r2', UP), ['r1', 'ip route', /10\.7\.2\.0\/24 via 10\.7\.12\.2/], ['r2', 'ip route', /^(?![^]*10\.7\.1\.0)/], change('r2', 'none', 'all'), configure('r2')],
    untouched: /Who can announce this network to r2/, wrong: [['r2', 'ip route add 10.7.1.0/24 via 10.7.12.1', NONE]], wrongHint: /a route that somebody typed/, reset: true,
    fix: [change('r1', 'none', 'all'), configure('r1'), until('pc', 'ping -c 1 10.7.2.10', REPLY)]},
  '18-task': {id: 'bgp-sessions-task', task: true, look: [cat('r1', /\nlocal as MY-AS;\nneighbor THEIR-ADDRESS as THEIR-AS;\nipv4 \{ import all; export none; \};\n$/), ['r1', 'bird', /bgp\.conf:1:10 syntax error/], cat('r2', /as 65001;/)], untouched: /there is still a word in capitals/,
    wrong: [change('r1', 'MY-AS', 65010), change('r1', 'THEIR-ADDRESS', '10.7.12.2'), change('r1', 'THEIR-AS', 65020), ['r1', 'bird', NONE], says('r2', /BGP Error: Bad peer AS/)], wrongHint: /Which one says BGP Error/,
    fix: [change('r2', 65001, 65010), restart('r2'), says('r1', UP), change('r1', 'none', 'all'), configure('r1'), until('pc', 'ping -c 1 10.7.2.10', REPLY)],
    after: [['r1', 'bird -p', NONE]]},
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
    await page.waitForFunction(() => /running: the network of the firm/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  if (L.task) check(/^Right: -p/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -p\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['p', /^Almost.*begins with a dash/], ['-c', /which file BIRD reads/], ['-r', /talks to a BIRD that runs already/], ['bird p', /^Almost/], ['bird -d', /BIRD starts all the same/], ['-f', /BIRD starts all the same/], ['parse', /Type the option itself/], ['--parse', /Type the option itself/], ['-g', /and then ends/], ['--help', /and then ends/], ['-P', /Capitals matter/], ['birdc -v', /Look in the first list/], ['test', /the first list is for bird/], ['birdc -p', /The option is in there/], ['- p', /The option is in there/], ['bird -f -p', /The option is in there/],
    ['\u2013p', RIGHT], ['"-p"', RIGHT], ['-p.', RIGHT], ['The option -p', RIGHT], ['the -p option', RIGHT], ['BIRD -p', RIGHT], ['bird -p', RIGHT], ['sudo bird -p', RIGHT], ['r1# bird -p -c /etc/bird/bird.conf', RIGHT], ['bird -c new.conf -p', RIGHT], ['-p', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the option ${typed} gets its own reply`);
    if (typed === '-c') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === '-r') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the option, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/18-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/(^|\s)-p\b|parse/.test(shown)) throw new Error('the task shows the option that the learner has to find');
  await page.fill('#term-fix input', 'man bird');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="bird"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="bird"]').textContent.replace(/\s+/g, ' '));
  if (!/-p ?Just parse the config file and exit/.test(entry)) throw new Error('the manual page of BIRD does not have the answer');
  log.push('  ok man bird opens the page with the option of the task');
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
      const state = await page.locator('[data-chapter="bgp-sessions"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 18`); } else log.push('  ok the home page shows chapter 18 as done');
      await page.goto(BASE + 'chapters/bgp-sessions/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter18.png`), fullPage: true});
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
