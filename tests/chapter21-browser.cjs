// The lessons and the task of chapter 21 end to end in a real browser, with the real hosts:
//
//   node tests/chapter21-browser.cjs .work/web [21-1 21-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8181, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/;
// Lets a session come up or go: the same command again until its output is right, for half a minute at most.
const until = (host, command, want) => [host, command, want, true];
const change = (host, name, from, to) => [host, `sed -i s/${from}/${to}/ /etc/bird/${name}.conf`, NONE], configure = host => [host, 'birdc configure', /\nReconfigur(ed|ation in progress)\n/];
const cat = (host, name, want) => [host, `cat /etc/bird/${name}.conf`, want], session = (host, name, want) => until(host, `birdc show protocols ${name}`, want), bfd = (host, want) => [host, 'birdc show bfd sessions', want];
// The summary of ping -q. A slow guest can add "+1 errors".
const pings = (every, count, address, received) => ['pc', `ping -q -i ${every} -c ${count} ${address}`, new RegExp(`\\n${count} packets transmitted, ${received} received, `)];
// The link or the switch works again 25 seconds after it broke: wait on the page, as the learner counts.
const works = (host, name) => until(host, `birdc show protocols ${name}`, / up +[\d:.]+ +Established/);
const UP = / Up +[\d:.]+ +0\.200 +0\.600/, KEEPALIVED = '/etc/keepalived/keepalived.conf', PAUSE = 4;
const trace = (address, ...hops) => until('pc', `traceroute -n -q 1 -w 1 ${address}`, new RegExp(hops.map((hop, n) => ` ${n + 1}  ${hop}  [^\\n]*\\n`).join('')));
const MANY = '(?:[4-9]\\d|1[01]\\d)', FEW = '1[1-4]\\d';
const LESSONS = {
  '21-1': {id: 'convergence-1', wrongGuess: 'A', right: 'B', run: /\n500 packets transmitted, 4[5-9]\d received/, rest: 40, again: true,
    tryIt: [pings('0.02', 500, '10.0.2.10', '4[5-9]\\d'), session('r1', 'r2', / start +[\d:.]+ +Idle +Error: Neighbor lost/), trace('10.0.2.10', '10.0.1.1', '10.0.13.3', '10.0.23.2', '10.0.2.10'), works('r1', 'r2'), trace('10.0.2.10', '10.0.1.1', '10.0.12.2', '10.0.2.10'), pings('0.1', 100, '10.0.2.10', '(?:9\\d|100)')],
    look: [['pc', 'ping -c 3 -W 1 10.7.2.10', /\n3 packets transmitted, 0 received, 100% packet loss/], ['r1', 'ip route', /\n10\.7\.2\.0\/24 via 10\.7\.13\.3 dev eth2 proto bird metric 32/], ['r2', 'ip route', /\n10\.7\.1\.0\/24 via 10\.7\.12\.1 dev eth1 *\n10\.7\.1\.0\/24 via 10\.7\.23\.3 dev eth2 proto bird metric 32/]],
    untouched: /Which route does r2 take for 10\.7\.1\.0\/24/, wrong: [['r1', 'ip link set eth1 up', NONE], works('r1', 'r2')], wrongHint: /it has to stay off until tonight/,
    fix: [['r1', 'ip link set eth1 down', NONE], ['r2', 'ip route del 10.7.1.0/24 via 10.7.12.1', NONE], until('pc', 'ping -c 3 -W 1 10.7.2.10', / 0% packet loss/)]},
  '21-2': {id: 'convergence-2', wrongGuess: 'C', right: 'B', run: new RegExp(`\\n150 packets transmitted, ${MANY} received`), rest: 40,
    tryIt: [works('r1', 'r2'), pings('0.1', 150, '10.0.2.10', MANY), session('r1', 'r2', / start +[\d:.]+ +\w+ +BGP Error: Hold timer expired/), ['r1', 'ip addr show dev eth1', /<BROADCAST,MULTICAST,UP,LOWER_UP>[^\n]* state UP /], cat('r1', 'r2', /\nhold time 9;\n$/), works('r1', 'r2')],
    look: [cat('r1', 'r2', /\nhold time 90;\n$/), cat('r2', 'r1', /\nhold time 90;\n$/)],
    untouched: /How long does r1 wait before it gives r2 up/, wrong: [change('r1', 'r2', 90, 9)], wrongHint: /BIRD reads it only when you tell it to/,
    fix: [configure('r1'), works('r1', 'r2'), pings('0.1', 150, '10.7.2.10', MANY)]},
  '21-3': {id: 'convergence-3', wrongGuess: 'C', right: 'B', run: new RegExp(`\\n150 packets transmitted, ${FEW} received`), rest: 40,
    tryIt: [works('r1', 'r2'), until('r1', 'birdc show bfd sessions', UP), ['r1', 'tcpdump -n -i eth1 -c 4 udp', /\n[\d:.]+ IP 10\.0\.12\.[12]\.\d+ > 10\.0\.12\.[12]\.3784: BFDv1, Control, State Up, /], pings('0.1', 150, '10.0.2.10', FEW), bfd('r1', /\n10\.0\.12\.2 +eth1 +Down /), session('r1', 'r2', /Error: BFD session down/), cat('r1', 'bfd', /interval 200 ms; multiplier 3;/)],
    look: [bfd('r1', /\n10\.7\.12\.2 +eth1 +Down /), bfd('r2', /Timeout *\n$/), cat('r2', 'r1', /\nbfd off;\n$/)],
    untouched: /Who should ask for it on r2/, wrong: [change('r2', 'r1', 9, 3), configure('r2')], wrongHint: /look for a word that is not the same on both routers/, reset: true,
    fix: [change('r2', 'r1', 'off', 'on'), configure('r2'), until('r2', 'birdc show bfd sessions', UP), pings('0.1', 150, '10.7.2.10', FEW)]},
  '21-4': {id: 'convergence-4', wrongGuess: 'C', right: 'B', run: /\n100 packets transmitted, [4-7]\d received/, rest: 40,
    tryIt: [until('r1', 'ip addr show dev eth0', /inet 10\.0\.1\.1\/24 scope global secondary eth0/), ['pc', 'tcpdump -n -c 3 host 224.0.0.18', /IP 10\.0\.1\.2 > 224\.0\.0\.18: VRRPv2, Advertisement, vrid 1, prio 200, authtype none, intvl 1s, length 20/], ['pc', 'ip neigh', /\n10\.0\.1\.1 dev eth0 lladdr /], pings('0.1', 100, '10.0.2.10', '[4-8]\\d'), ['r2', 'ip addr show dev eth0', /inet 10\.0\.1\.1\/24 scope global secondary eth0/],
      until('r1', 'ip addr show dev eth0', /state UP [^]*inet 10\.0\.1\.1\/24/), ['r1', 'pkill keepalived', NONE], until('r2', 'ip addr show dev eth0', /inet 10\.0\.1\.1\/24/), PAUSE, ['r1', 'keepalived', NONE], until('r1', 'ip addr show dev eth0', /inet 10\.0\.1\.1\/24/)],
    look: [['r1', 'ip addr show dev eth0', /inet 10\.7\.1\.1\/24/], ['r2', 'ip addr show dev eth0', /inet 10\.7\.1\.1\/24/], ['pc', 'tcpdump -n -c 4 host 224.0.0.18', /(?=[^]*vrid 5, prio 200)(?=[^]*vrid 15, prio 100)/], ['r2', `cat ${KEEPALIVED}`, /virtual_router_id 15/]],
    untouched: /compare the number after vrid/, wrong: [['r2', `sed -i s/15/5/ ${KEEPALIVED}`, NONE]], wrongHint: /keepalived reads its file only when it starts/,
    fix: [['r2', 'pkill keepalived', NONE], PAUSE, ['r2', 'keepalived', NONE], until('r2', 'ip addr show dev eth0', /^(?![^]*inet 10\.7\.1\.1\/)[^]*inet 10\.7\.1\.3\//)]},
  '21-task': {id: 'convergence-task', task: true, look: [session('r3', 'r2', /BGP Error: Bad peer AS/), bfd('r1', /Timeout *\n$/), ['r2', 'ip route', /\n10\.7\.1\.0\/24 via 10\.7\.12\.1 dev eth1 *\n10\.7\.1\.0\/24 via 10\.7\.12\.1 dev eth1 proto bird metric 32/], cat('r2', 'bfd', /interval 2000 ms;/)], untouched: /The way through r3 is not ready/,
    wrong: [change('r3', 'r2', 65002, 65020), configure('r3'), works('r3', 'r2'), change('r1', 'r2', 'off', 'on'), configure('r1'), ['r2', 'ip route del 10.7.1.0/24 via 10.7.12.1', NONE]], wrongHint: /The times of BFD on r2 are not those of the plan/,
    fix: [change('r2', 'bfd', 2000, 200), configure('r2'), until('r1', 'birdc show bfd sessions', UP), pings('0.1', 150, '10.7.2.10', FEW)],
    after: [works('r1', 'r2'), ['pc', 'ping -O -i 0.2 -c 30 10.7.2.10', /\nno answer yet for icmp_seq=\d+\n/]]},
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
  async function run(term, [host, command, want, again], tries = 40) {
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
  // A number is a pause in seconds.
  const step = (term, next) => typeof next === 'number' ? page.waitForTimeout(next * 1000) : run(term, next);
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
    // The failure of the first run is over when the learner has counted to forty.
    await page.waitForTimeout(L.rest * 1000);
    for (const next of L.tryIt) await step('#term-example', next);
    await shot('3-why');
    const marks = await page.evaluate(() => { const copy = document.querySelector('main').cloneNode(true); copy.querySelectorAll('pre, code, .term').forEach(part => part.remove()); return copy.textContent.match(/.{0,30}[*`].{0,30}/)?.[0]; });
    check(!marks, `the text has no marks of the document in it${marks ? ': ' + marks : ''}`);
    await fits('step 3');
    if (L.again) {
      await page.waitForTimeout(L.rest * 1000);
      await page.click('#step-2');
      await page.click('[data-run]');
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, {timeout: MINUTE});
      check(L.run.test(await text('[data-output]')) && await page.locator('[data-verdict]').isVisible(), 'a second run after Try it prints the same');
      await page.click('#step-3');
    }
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network of the task/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  // Commands that only look, and commands of the example, on the network to fix, do not mend it.
  for (const next of L.look) await step('#term-fix', next);
  await press(L.untouched, L.task ? 'before anything is set, Check fails, with a hint that is true' : 'after commands of the example, the first Check fails, with a hint that is true');
  for (const next of L.wrong) await step('#term-fix', next);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  if (L.reset) await reset();
  for (const next of L.fix) await step('#term-fix', next);
  await press(L.task ? /^Right\. Part 1 is done/ : /^Fixed\./, 'the Check passes after the fix');
  if (L.task) await word(page, check);
  for (const next of L.after ?? []) await step('#term-fix', next);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that it is done');
  await shot('5-fixed');
  await fits('the last step');
  await page.reload();
  await page.waitForSelector('[data-donebar]:not([hidden])');
  check((L.task ? /^Right\. Part 1/ : /^Fixed\./).test(await text('[data-fix-feedback]')), 'after a reload the result still shows');
  if (L.task) check(/^Right: -O/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -O\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['O', /^Almost.*begins with a dash/], ['-o', /Capitals matter/], ['-f', /as fast as it can/], ['- O', /^Almost/], ['ping O', /^Almost/], ['ping -v', /about a missing reply/], ['-D', /about a missing reply/], ['-W 1', /prints something/], ['-i', /prints something/], ['-q', /another word for missing/], ['--help', /another word for missing/], ['report', /before it sends the next packet/],
    ['\u2013O', RIGHT], ['"-O"', RIGHT], ['-O.', RIGHT], ['The option -O', RIGHT], ['the -O option', RIGHT], ['Ping -O', RIGHT], ['ping -O 10.7.2.10', RIGHT], ['pc# ping -i 0.2 -O 10.7.2.10', RIGHT], ['-O', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the option ${typed} gets its own reply`);
    if (typed === '-o') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === '-f') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the option, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/21-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/(^|\s)-O\b|outstanding/i.test(shown)) throw new Error('the task shows the option that the learner has to find');
  await page.fill('#term-fix input', 'man ping');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ping"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="ping"]').textContent.replace(/\s+/g, ' '));
  if (!/-O ?Report outstanding ICMP ECHO reply before sending next packet/.test(entry)) throw new Error('the manual page of ping does not have the answer');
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
      const state = await page.locator('[data-chapter="convergence"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 21`); } else log.push('  ok the home page shows chapter 21 as done');
      await page.goto(BASE + 'chapters/convergence/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter21.png`), fullPage: true});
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
