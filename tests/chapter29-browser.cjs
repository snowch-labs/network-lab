// The lessons and the task of chapter 29 end to end in a real browser, with the real hosts:
//
//   node tests/chapter29-browser.cjs .work/web [29-1 29-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8189, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/;
// Lets a session come up, or a route settle: the same command again until its output is right.
const until = (host, command, want) => [host, command, want, true];
const cat = (host, file, want) => [host, `cat ${file}`, want];
const ASK = 'curl -K /etc/visitors', twelve = Array.from({length: 12}, (_, i) => 11 + i);
const hello = (net, i, server, where = '') => `Hello, 10\\.${net}\\.9\\.${i}\\. This is web${server}${where}\\.`;
const FAILED = net => `curl: \\(7\\) Failed to connect to 10\\.${net}\\.50\\.1 port 80 after \\d+ ms: Couldn't connect to server`;
// The twelve visitors ask: all get a page from one of these servers; more than one server answers; or some get an error.
// Which server a visitor gets depends on the machine, so nothing here says it.
const pages = (net, servers, where) => until('visitors', ASK, new RegExp(`\n${twelve.map(i => hello(net, i, `[${servers}]`, where)).join('\n')}\n$`));
const shared = (net, servers, where) => until('visitors', ASK, new RegExp(`\n(?=[^]*This is web(\\d)[^]*This is web(?!\\1)\\d)${twelve.map(i => hello(net, i, `[${servers}]`, where)).join('\n')}\n$`));
const someErrors = net => ['visitors', ASK, new RegExp(`\n(?=[^]*Hello)(?=[^]*Failed)${twelve.map(i => `(?:${hello(net, i, 1)}|${FAILED(net)})`).join('\n')}\n$`)];
const allErrors = net => until('visitors', ASK, new RegExp(`\n${twelve.map(() => FAILED(net)).join('\n')}\n$`));
const RUN = {shared: /\n(?=[^]*web(\d)[^]*web(?!\1)\d)(?:Hello, 10\.0\.9\.\d+\. This is web[123]\.\s*){12}$/, oslo: /\n(?:Hello, 10\.0\.9\.\d+\. This is web1, in Oslo\.\s*){12}$/, some: /\n(?=[^]*Hello)(?=[^]*Failed to connect)(?:Hello, [^\n]* This is web1\.\s*|curl: \(7\) Failed to connect[^\n]*\s*){12}$/};
const lo = (host, want) => [host, 'ip addr show dev lo', want];
const add = (host, address, dev = 'lo') => [host, `ip addr add ${address} dev ${dev}`, NONE], del = (host, address) => [host, `ip addr del ${address} dev lo`, NONE];
const fill = (from, to) => ['web2', `sed -i s/${from}/${to}/ /etc/bird/r1.conf`, NONE];
const LESSONS = {
  '29-1': {id: 'load-balancing-1', wrongGuess: 'B', right: 'C', run: RUN.shared, again: true,
    tryIt: [shared(0, '123'), ['leaf1', 'ip route', /\n10\.0\.50\.1 proto bird metric 32 *\n\tnexthop via 10\.0\.1\.11 dev eth0 weight 1 *\n\tnexthop via 10\.0\.1\.12 dev eth0 weight 1 *\n\tnexthop via 10\.0\.1\.13 dev eth0 weight 1/], lo('web1', /inet 10\.0\.50\.1\/32 scope global lo/), cat('web1', '/etc/bird/leaf1.conf', /\nlocal as 65050;\nneighbor 10\.0\.1\.1 as 65001;\nipv4 \{ import none; export all; \};\n$/),
      cat('web1', '/var/log/nginx/access.log', /\n10\.0\.9\.\d+ "GET \/ HTTP\/1\.1" 200\n/), ['web3', 'pkill bird', NONE], pages(0, '12'), ['web3', 'bird', NONE], until('leaf1', 'ip route', /nexthop via 10\.0\.1\.13 /)],
    look: [['leaf1', 'birdc show protocols', /\nweb3 +BGP +--- +up +[\d:.]+ +Established/], ['leaf1', 'birdc show route for 10.7.50.1', /^(?=[^]*via 10\.7\.1\.11 )(?=[^]*via 10\.7\.1\.12 )(?![^]*10\.7\.1\.13)/], lo('web1', /inet 10\.7\.50\.1\/32/), lo('web3', /^(?![^]*10\.7\.50\.1)/), pages(7, '12')],
    untouched: /What do web1 and web2 have on lo that web3 does not have/, wrong: [add('web3', '10.7.50.1/24')], wrongHint: /another number after the slash/, third: /All three servers need the same one, 10\.7\.50\.1\/32, on lo/,
    fix: [add('web3', '10.7.50.1/32'), until('leaf1', 'birdc show route for 10.7.50.1', /via 10\.7\.1\.13 /), shared(7, '123')]},
  '29-2': {id: 'load-balancing-2', wrongGuess: 'A', right: 'B', run: RUN.oslo, again: true,
    tryIt: [['r1', 'birdc show route for 10.0.50.1 all', /\n10\.0\.50\.0\/24 +unicast \[web1 [\d:.]+\] \* \(100\) \[AS65050i\]\n\tvia 10\.0\.1\.11 on eth0\n[^]*as_path: 65050\n[^]*unicast \[r2 [\d:.]+\] \(100\) \[AS65050i\]\n\tvia 10\.0\.12\.2 on eth1\n[^]*as_path: 65002 65050\n/], ['pc', 'curl http://10.0.50.1', /\nHello, 10\.0\.8\.10\. This is web2, in Rome\.\n$/],
      ['web1', 'pkill bird', NONE], pages(0, '2', ', in Rome'), ['web1', 'bird', NONE], pages(0, '1', ', in Oslo')],
    look: [pages(7, '2', ', in Rome'), ['r1', 'ip route', /\n10\.7\.50\.0\/25 via 10\.7\.12\.2 [^\n]*\n10\.7\.50\.0\/24 via 10\.7\.1\.11 /], lo('web1', /inet 10\.7\.50\.1\/24/), lo('web2', /inet 10\.7\.50\.1\/25/)],
    untouched: /Compare the numbers after the slash/, wrong: [del('web2', '10.7.50.1/25'), pages(7, '1', ', in Oslo')], wrongHint: /Now web2 needs the one of the plan, 10\.7\.50\.1\/24, on lo/, third: /On web2, the shared address has \/25, which is half of the network/,
    fix: [del('web2', '10.7.50.1/25'), add('web2', '10.7.50.1/24'), pages(7, '1', ', in Oslo'), ['pc', 'curl http://10.7.50.1', /web2, in Rome/]]},
  '29-3': {id: 'load-balancing-3', wrongGuess: 'A', right: 'B', run: RUN.some, putBack: true,
    tryIt: [['leaf1', 'ip route', /nexthop via 10\.0\.1\.11 [^\n]*\n\tnexthop via 10\.0\.1\.12 /], ['leaf1', 'ping -c 1 10.0.1.12', / 0% packet loss/], ['leaf1', 'curl http://10.0.1.12', /\(7\) Failed to connect to 10\.0\.1\.12 port 80/], del('web2', '10.0.50.1/32'), pages(0, '1')],
    look: [someErrors(7), cat('web1', '/etc/watch/question', /\ncurl -s -f http:\/\/10\.7\.1\.11\n$/), cat('web2', '/etc/watch/question', /\nping -c 1 10\.7\.1\.12\n$/)],
    untouched: /Who gives the answer, the web server or the host/, wrong: [['web2', 'echo curl -s -f http://10.7.50.1 > /etc/watch/question', NONE]], wrongHint: /the address on web2 comes and goes/, third: /Write a question like the one on web1/,
    fix: [['web2', 'echo curl -s -f http://10.7.1.12 > /etc/watch/question', NONE], pages(7, '1')]},
  '29-task': {id: 'load-balancing-task', task: true, look: [pages(7, '3', ', in Rome'), cat('web2', '/etc/bird/r1.conf', /\nlocal as MY-AS;\nneighbor THEIR-ADDRESS as THEIR-AS;\nipv4 \{ import none; export all; \};\n$/), lo('web3', /inet 10\.7\.50\.1\/25/)], untouched: /What decides before the length of the path/,
    wrong: [del('web3', '10.7.50.1/25'), add('web3', '10.7.50.1/24'), allErrors(7)], wrongHint: /think of what an announcement does not say/,
    fix: [['web1', 'nginx', NONE], pages(7, '1', ', in Oslo'), add('web2', '10.7.50.1/24'), fill('MY-AS', 65060), fill('THEIR-ADDRESS', '10.7.1.1'), fill('THEIR-AS', 65010), ['web2', 'bird', NONE], until('r1', 'ip route', /nexthop via 10\.7\.1\.12 /), shared(7, '12', ', in Oslo')],
    after: [['visitors', 'curl -m 2 http://10.7.50.1', /\nHello, 10\.7\.9\.11\. This is web[12], in Oslo\.\n$/]]},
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
    await page.waitForFunction(() => /running: the network of the service/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  if (L.task) check(/^Right: -m/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -m\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['m', /^Almost.*one dash/], ['--connect-timeout', /only until the connection is up/], ['-M', /Capitals matter/], ['--connect-timeout 2', /only until the connection is up/], ['curl --connect-timeout 2 http://10.7.50.1', /only until the connection is up/], ['--retry', /trying again/], ['--retry-max-time 2', /trying again/], ['--speed-time', /slow for a while/], ['-Y', /slow for a while/], ['-f', /begins with the words Maximum time/], ['--keepalive-time', /begins with the words Maximum time/], ['timeout', /Search the page for maximum time/], ['max-time', /^Almost/], ['--maxtime', /^Almost/], ['--m', /^Almost/], ['--MAX-TIME', /^Almost/], ['-max-time', /^Almost/], ['curl m', /^Almost/],
    ['--max-time', RIGHT], ['--max-time 2', RIGHT], ['\u2014max-time', RIGHT], ['\u2013m', RIGHT], ['"-m"', RIGHT], ['-m.', RIGHT], ['-m 2', RIGHT], ['-m2', RIGHT], ['the option -m', RIGHT], ['curl -m', RIGHT], ['curl -s -f -m 2 http://10.7.1.11', RIGHT], ['curl -sfm 2 http://10.7.1.11', RIGHT], ['visitors# curl --max-time 2 http://10.7.50.1', RIGHT], ['-m, --max-time', RIGHT], ['-m,--max-time', RIGHT], ['-m?', RIGHT], ['(-m)', RIGHT], ['-m', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the option ${typed} gets its own reply`);
    if (typed === '--connect-timeout') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === '-M') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the option, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/29-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/(^|\s)-m\b|max-time/.test(shown)) throw new Error('the task shows the option that the learner has to find');
  await page.fill('#term-fix input', 'man curl');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="curl"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="curl"]').textContent.replace(/\s+/g, ' '));
  if (!/-m, --max-time <fractional seconds> ?Maximum time in seconds that you allow each transfer to take/.test(entry)) throw new Error('the manual page of curl does not have the answer');
  log.push('  ok man curl opens the page with the option of the task');
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  // No hint and no answer has a mark of the document in it, also those that no step below reaches.
  for (const name of Object.keys(LESSONS)) {
    const module = fs.readFileSync(path.join(root, 'network-lab/lessons', name, 'lesson.mjs'), 'utf8');
    for (const [text] of module.matchAll(/'<p>(?:[^'\\]|\\.)*'/g)) if (/[`]|\*\*/.test(text)) throw new Error(`${name} has a mark of the document in it: ${text}`);
  }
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
      const state = await page.locator('[data-chapter="load-balancing"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 29`); } else log.push('  ok the home page shows chapter 29 as done');
      await page.goto(BASE + 'chapters/load-balancing/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter29.png`), fullPage: true});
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
