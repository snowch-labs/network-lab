// The lessons and the task of chapter 17 end to end in a real browser, with the real hosts:
//
//   node tests/chapter17-browser.cjs .work/web [17-1 17-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8177, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, FILE = '/etc/bird/ospf.conf';
// Lets routers find each other: the same command again until its output is right, for half a minute at most.
const until = (host, command, want) => [host, command, want, true];
const change = (host, from, to) => [host, `sed -i s/${from}/${to}/ ${FILE}`, NONE], configure = host => [host, 'birdc configure', /\nReconfigured\n/];
const list = (host, want) => [host, 'birdc show ospf neighbors', want], cat = (host, want) => [host, `cat ${FILE}`, want];
const trace = (host, to, ...hops) => [host, `traceroute -n -q 1 -w 1 ${to}`, new RegExp(hops.map((hop, n) => `\n ${n + 1}  ${hop.replace(/\./g, '\\.')}  [^]*`).join(''))];
const NO_WAY = /From 10\.7\.1\.1 icmp_seq=1 Destination Net Unreachable/, REPLY = / 1 received/;
const replies = (net, ...last) => new RegExp('^' + last.map(n => `(?=[^]*from ${net.replace(/\./g, '\\.')}\\.${n}: icmp_seq=1 )`).join('') + `(?:(?!icmp_seq=1 )[^]*?icmp_seq=1 ){${last.length}}(?![^]*icmp_seq=1 )`);
const LESSONS = {
  '17-1': {id: 'ospf-1', wrongGuess: 'B', right: 'C', run: /^pc# [^\n]*\nPING 224\.0\.0\.5 [^\n]*\n64 bytes from 10\.0\.1\.[12]: icmp_seq=1 [^\n]*\n64 bytes from 10\.0\.1\.[12]: icmp_seq=1 [^\n]*\n64 bytes from 10\.0\.1\.[12]: icmp_seq=2 /, again: true,
    tryIt: [['printer', 'tcpdump -n -c 2', /(IP 10\.0\.1\.[12] > 224\.0\.0\.5: OSPFv2, Hello, length 48[^]*){2}/], ['printer', 'ip -4 maddr', /eth0\n\tinet  224\.0\.0\.1\n$/], ['r1', 'ip -4 maddr', /eth0\n\tinet  224\.0\.0\.5\n\tinet  224\.0\.0\.1\n$/], ['pc', 'ping -c 2 224.0.0.1', replies('10.0.1', 1, 2, 10, 20)]],
    look: [['pc', 'ping -c 2 224.0.0.5', replies('10.7.1', 1, 2, 4)], ['r3', 'ip -4 maddr', /eth0\n\tinet  224\.0\.0\.1\n$/], ['r3', 'pgrep -a bird', NONE]],
    untouched: /Which router does not reply/, wrong: [['r3', 'bird', NONE], ['r4', 'pkill bird', NONE]], wrongHint: /BIRD does not run on one of the other routers any more/, reset: true,
    fix: [['r3', 'bird', NONE], ['r3', 'pgrep -a bird', /\n\d+ bird\n/]]},
  '17-2': {id: 'ospf-2', wrongGuess: 'B', right: 'C', run: /\n10\.0\.3\.0\/24 via 10\.0\.12\.2 dev eth1 proto bird metric 32/, again: true,
    tryIt: [list('r2', /1\.1\.1\.1 [^\n]*Full\/PtP[^\n]*eth0[^]*3\.3\.3\.3 [^\n]*Full\/PtP[^\n]*eth1/), ['r1', 'birdc show ospf state', /\n\trouter 3\.3\.3\.3\n\t\tdistance 20\n[^]*stubnet 10\.0\.3\.0\/24/], ['r3', 'pkill bird', NONE], until('r1', 'ip route', /^(?![^]*10\.0\.3\.0)[^]*10\.0\.23\.0/), ['r3', 'bird', NONE], ['r1', 'sleep 14', NONE], until('r1', 'ip route', /10\.0\.3\.0\/24 via 10\.0\.12\.2/)],
    look: [['pc', 'ping -c 1 10.7.3.10', NO_WAY], list('r3', /Router IP\n$/), cat('r2', /"eth0"[^\n]*\ninterface "eth2"/), ['r1', 'ip route', /^(?![^]*10\.7\.3\.0)/]],
    untouched: /Which one names an interface that the router does not have/, wrong: [change('r2', 'eth2', 'eth1')], wrongHint: /BIRD reads it only when you tell it to/,
    fix: [configure('r2'), until('pc', 'ping -c 1 10.7.3.10', REPLY)]},
  '17-3': {id: 'ospf-3', wrongGuess: 'A', right: 'B', run: /\n 1  10\.0\.12\.2  [^\n]*\n 2  10\.0\.23\.3  /, putBack: true,
    tryIt: [change('r1', 100, 20), configure('r1'), until('r1', 'traceroute -n -w 1 10.0.4.10', /\n 1  10\.0\.14\.4  /), ['r1', 'birdc show route for 10.0.4.10', /\(150\/30\) \[4\.4\.4\.4\]/], ['server', 'traceroute -n -w 1 10.0.12.1', /\n 2  10\.0\.34\.3  /]],
    look: [trace('pc', '10.7.4.10', '10.7.1.1', '10.7.13.3', '10.7.34.4', '10.7.4.10'), cat('r1', /cost 10;[^]*cost 30;/), cat('r2', /cost 10;[^]*cost 100;/), change('r1', 100, 20), configure('r1')],
    untouched: /Add up the costs of each way/, wrong: [change('r2', 100, 20), configure('r2')], wrongHint: /Which cost on r2 is not 10/,
    fix: [change('r2', 20, 10), configure('r2'), until('pc', 'traceroute -n -q 1 -w 1 10.7.4.10', /\n 2  10\.7\.12\.2  /)]},
  '17-4': {id: 'ospf-4', wrongGuess: 'A', right: 'C', run: /\n 1  10\.0\.13\.3  [^\n]*\n 2  10\.0\.34\.4  [^\n]*\n 3  10\.0\.4\.10  /, putBack: true,
    tryIt: [list('r2', /^(?![^]*4\.4\.4\.4)[^]*1\.1\.1\.1/), ['r2', 'ip link set eth1 up', NONE], until('r1', 'traceroute -n -q 1 -w 1 10.0.4.10', /\n 1  10\.0\.12\.2  /), ['r2', 'ip link set eth1 down', NONE], ['r3', 'ip link set eth1 down', NONE], until('r1', 'ping -c 1 10.0.4.10', /connect: Network is unreachable/)],
    look: [['pc', 'ping -c 1 10.7.4.10', NO_WAY], list('r3', /^(?![^]*4\.4\.4\.4)[^]*1\.1\.1\.1/), list('r4', /Router IP\n$/), cat('r4', /cost 30; hello 1; dead 40;/)],
    untouched: /compare it word by word/, wrong: [['r2', 'ip link set eth1 up', NONE]], wrongHint: /it has to stay off until tonight/, reset: true,
    fix: [change('r4', 40, 4), configure('r4'), until('pc', 'ping -c 1 10.7.4.10', REPLY)]},
  '17-task': {id: 'ospf-task', task: true, look: [list('r1', /^(?![^]*2\.2\.2\.2)[^]*3\.3\.3\.3/), ['r2', 'pgrep -a bird', NONE], cat('r1', /"eth1"[^\n]*cost 10;[^\n]*\n[^\n]*"eth2"[^\n]*cost 10;/)], untouched: /Is there a program on r2 that speaks OSPF/,
    wrong: [['r2', 'bird', NONE], change('r3', 'eth2', 'eth1'), configure('r3')], wrongHint: /Compare the file on r4 with the plan/,
    fix: [change('r4', 40, 4), configure('r4'), change('r5', 5, 100), configure('r5'), until('pc', 'traceroute -n -q 1 -w 1 10.7.5.10', /\n 2  10\.7\.13\.3  [^\n]*\n 3  10\.7\.34\.4  /)],
    after: [['r1', 'birdc -r show ospf neighbors', /\nAccess restricted\nospf1:/], ['r1', 'birdc -r configure', /\nAccess restricted\nAccess denied\n/]]},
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
    await page.waitForFunction(() => /running: the network of the plan/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  if (L.task) check(/^Right: -r/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -r\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['r', /^Almost.*begins with a dash/], ['-p', /only looks for mistakes/], ['-v', /allows only some commands/], ['birdc r', /^Almost/], ['birdc -s', /allows only some commands/], ['restricted', /Type the option itself/], ['--restricted', /Type the option itself/], ['-x', /two lists of options/], ['bird -c', /two lists of options/], ['-R', /Capitals matter/], ['test', /the second list is for birdc/], ['ping -c 1 10.7.5.10', /the second list is for birdc/],
    ['\u2013r', RIGHT], ['"-r"', RIGHT], ['-r.', RIGHT], ['-r,', RIGHT], ['the option -r', RIGHT], ['The option -r', RIGHT], ['Option -r', RIGHT], ['the -r option', RIGHT], ['BIRDC -r', RIGHT], ['Birdc -r show route', RIGHT], ['sudo /usr/sbin/birdcl -r', RIGHT], ['Use the option -R', /Capitals matter/], ['Birdc -R', /Capitals matter/], ['bird -r', /two lists of options/], ['birdc -r', RIGHT], ['sudo birdc -r', RIGHT], ['r1# birdc -r show ospf neighbors', RIGHT], ['-r', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the option ${typed} gets its own reply`);
    if (typed === '-p') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === '-v') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the option, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/17-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/(^|\s)-r\b|restricted/.test(shown)) throw new Error('the task shows the option that the learner has to find');
  await page.fill('#term-fix input', 'man bird');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="bird"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="bird"]').textContent.replace(/\s+/g, ' '));
  if (!/-r ?Run birdc in restricted mode/.test(entry)) throw new Error('the manual page of BIRD does not have the answer');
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
      const state = await page.locator('[data-chapter="ospf"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 17`); } else log.push('  ok the home page shows chapter 17 as done');
      await page.goto(BASE + 'chapters/ospf/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter17.png`), fullPage: true});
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
