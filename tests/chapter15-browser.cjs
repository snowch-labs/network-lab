// The lessons and the task of chapter 15 end to end in a real browser, with the real hosts:
//
//   node tests/chapter15-browser.cjs .work/web [15-1 15-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// word. Then the manual pages that the chapter names, and the home and chapter pages. Screenshots
// go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8175, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, esc = text => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const quiet = (host, command) => [host, command, NONE];
// A run of iperf3: Mbit/s in the line of the receiver, between two numbers. The limits are wide, because two machines run side by side
// and a test runner can be slow. They only have to keep the speeds of a lesson apart.
const mbits = out => { const found = /([\d.]+) ([KM]?)bits\/sec +receiver/.exec(out); return found ? +found[1] * {'': 1e-6, K: 1e-3, M: 1}[found[2]] : NaN; };
const between = (low, high) => ({test: out => mbits(out) >= low && mbits(out) <= high});
const iperf = (host, address, rest, low, high) => [host, `iperf3 -c ${address} ${rest}`, between(low, high)];
// The file in which a copy or a loader writes its speed.
const speed = (host, low, high) => [host, 'cat /srv/speed.txt', {test: out => { const found = /\n([\d.]+) Mbit\/s\n$/.exec(out); return Boolean(found) && +found[1] >= low && +found[1] <= high; }}];
const PCAP = 'tcpdump -n -ttttt -r /srv/pc.pcap', TC = 'tc qdisc show', INFO = /rwnd_limited:\d+ms\(/, NO_FILE = /No such file or directory/;
const WAITS = /ack 2921, win 0, length 0[^]*\.9100: Flags \[\.\], ack 1, win 64240, length 0/;
const window = (from, to) => quiet('store', `sed -i s/${from}/${to}/ /etc/keep/keep.conf`), restart = quiet('store', 'pkill keep');
const congestion = (host, name) => [host, `sysctl -w net.ipv4.tcp_congestion_control=${name}`, new RegExp(`= ${name}\\n$`)];
const LESSONS = {
  '15-1': {id: 'tcp-throughput-1', wrongGuess: 'A', right: 'C', run: between(1, 5.3), again: true,
    tryIt: [iperf('pc', '10.0.2.2', '-t 3', 1, 5.3), iperf('pc', '10.0.1.1', '-t 3', 2, 20)],
    look: [iperf('pc', '10.7.1.1', '-t 3', 2, 20), iperf('pc', '10.7.2.2', '-t 3', 1.1, 10), iperf('pc', '10.7.3.80', '-t 3', 0.2, 1.1), ['r1', TC, /dev eth1 root refcnt 2 rate 10Mbit/], ['r2', TC, /dev eth0 root refcnt 2 rate 10Mbit[^]*dev eth1 root refcnt 2 rate 1Mbit/]],
    untouched: /which router sends into it/, wrong: [quiet('r2', 'tc qdisc del dev eth0 root')], wrongHint: /The line has lost a limit that was right/, reset: true,
    fix: [quiet('r2', 'tc qdisc del dev eth1 root'), iperf('pc', '10.7.3.80', '-t 3', 1.1, 10)]},
  '15-2': {id: 'tcp-throughput-2', wrongGuess: 'A', right: 'C', run: WAITS, putBack: true,
    tryIt: [['pc', 'ss -tn', /ESTAB +0 +[1-9]\d* +10\.0\.1\.10:/], ['printer', 'ss -tnp', /ESTAB +2920 +0 [^]*"paper"/], quiet('printer', 'echo yes > /srv/paper.txt'), quiet('pc', 'sleep 8'), ['pc', PCAP, /win 0, length 0[^]*seq 2921:4381, /]],
    look: [['studio', 'tcpdump -n -c 20 tcp', /\.6003 > [^\n]*win 0, length 0/], ['store', 'ss -tanp', /ESTAB +[1-9]\d{3} +0 +10\.7\.2\.80:6003 [^\n]*"films"/], ['studio', PCAP, NO_FILE]],
    untouched: /Which program stands at the end of this line/, wrong: [quiet('store', 'pkill music')], wrongHint: /You have stopped a program that worked/, reset: true,
    fix: [quiet('store', 'pkill films')]},
  '15-3': {id: 'tcp-throughput-3', wrongGuess: 'A', right: 'B', run: between(0.6, 2.1), again: true,
    tryIt: [iperf('pc', '10.0.2.80', '-t 4', 1.1, 10), ['pc', 'ping -c 3 10.0.2.80', /time=[2-9]\d(?:\.\d+)? ms/], ['pc', 'ping -c 3 10.0.3.80', /time=2\d\d(?:\.\d+)? ms/], iperf('pc', '10.0.3.80', '-t 4 -w 100K', 1.1, 4.3)],
    look: [speed('shop', 0.3, 1.5), ['shop', 'ss -ti', INFO], ['shop', 'ping -c 4 10.7.2.80', /time=1\d\d(?:\.\d+)? ms/], ['store', 'cat /etc/keep/keep.conf', /window=20000\n$/]],
    untouched: /So the shop waits for room at the store/, wrong: [window(20000, 50000), restart], wrongHint: /This window is still too small/,
    fix: [window(50000, 150000), restart]},
  '15-4': {id: 'tcp-throughput-4', wrongGuess: 'A', right: 'C', run: between(0.2, 1.4), again: true,
    tryIt: [iperf('pc', '10.0.2.80', '-t 4 -C bbr', 0.5, 8), iperf('pc', '10.0.2.80', '-t 4 -C bbr', 0.5, 8), ['pc', 'sysctl net.ipv4.tcp_congestion_control', / = cubic\n$/]],
    look: [speed('ship', 0.1, 1.2), iperf('shore', '10.7.1.10', '-t 4 -C cubic', 0.2, 1.4), iperf('shore', '10.7.1.10', '-t 4 -C bbr', 0.5, 8)],
    untouched: /The maps still come with CUBIC/, wrong: [congestion('ship', 'bbr')], wrongHint: /The ship only receives them/,
    fix: [congestion('shore', 'bbr')]},
  '15-task': {id: 'tcp-throughput-task', task: true, look: [speed('office', 0, 1.1), iperf('office', '10.7.3.2', '-t 3', 0.6, 8), iperf('office', '10.7.4.80', '-t 3', 0.05, 1.1), ['r1', TC, /^(?!.*tbf)/s], ['office', 'ss -ti', INFO]], untouched: /Part of the way is much slower than the line/,
    wrong: [quiet('r2', 'tc qdisc del dev eth1 root')], wrongHint: /What does the connection wait for/,
    fix: [['office', 'ping -c 4 10.7.4.80', /time=1\d\d(?:\.\d+)? ms/], window(20000, 62500), restart],
    after: [['office', 'iperf3 -c 10.7.4.80 -t 3 -R', /Reverse mode, remote host 10\.7\.4\.80 is sending[^]*receiver/]]},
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
    if (typeof command === 'function') command = command(await text(`${term} .term-out`));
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

  async function reset() {
    await page.click('[data-reset-network]');
    await page.waitForFunction(() => /The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: 3 * MINUTE});
  }

  await page.goto(`${BASE}lessons/${name}/`);
  const dead = await page.evaluate(async () => { const links = [...document.querySelectorAll('main a[href^=".."]')].map(a => a.href); const found = await Promise.all(links.map(async link => (await fetch(link)).ok)); return links.filter((_, i) => !found[i]); });
  check(!dead.length, `every link of the page leads somewhere${dead.length ? ', but not ' + dead.join(' ') : ''}`);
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
    // ss has a star of its own, in *:80 and 0.0.0.0:*.
    const marks = await page.evaluate(() => { const copy = document.querySelector('main').cloneNode(true); copy.querySelectorAll('pre, .term').forEach(part => part.remove()); return copy.textContent.match(/.{0,30}(?:(?<!:)\*(?!:)|`).{0,30}/)?.[0]; });
    check(!marks, `the text has no marks of the document in it${marks ? ': ' + marks : ''}`);
    await fits('step 3');
    if (L.again) {
      await page.click('#step-2');
      await page.click('[data-run]');
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, {timeout: 3 * MINUTE});
      check(L.run.test(await text('[data-output]')) && await page.locator('[data-verdict]').isVisible(), 'a second run after Try it prints the same');
      await page.click('#step-3');
    }
    if (L.putBack) {
      // Try it mended the network. The next run says so, and the page offers the network as the lesson gave it.
      await page.click('#step-2');
      await page.click('[data-run]');
      const back = page.getByRole('button', {name: 'Put the network back, and run again'});
      await back.waitFor({timeout: 3 * MINUTE});
      check(!await page.locator('[data-verdict]').isVisible(), 'a run after Try it says that the network has changed');
      await back.click();
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled && !document.querySelector('[data-verdict]').hidden, null, {timeout: 2 * MINUTE});
      check(L.run.test(await text('[data-output]')), 'with the network put back, the run prints the same again');
      await page.click('#step-3');
    }
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network of the copy/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  if (L.task) check(/^Right: -R, or --reverse/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong option gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -R, or --reverse\. The short one is a large letter/, OTHER = /look at the options for the client/;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['--bidir', /^Not this one.*both directions at the same time/], ['-t', OTHER], ['reverse', /^Almost.*two dashes in front/], ['-reverse', /two dashes/], ['R', /^Almost/], ['--R', /^Almost/], ['-s', /an iperf3 that waits/], ['--server', /that waits/], ['-S', /a field in the header/],
    ['-d', OTHER], ['--parallel', OTHER], ['-R or --bidir', /both directions at the same time/], ['_'.repeat(80), OTHER],
    ['-R', RIGHT], ['-r', RIGHT], ['--reverse', RIGHT], ['"-R"', RIGHT], ['\u201c-R\u201d', RIGHT], ['\u2014reverse', RIGHT], ['--Reverse', RIGHT], ['-R, --reverse', RIGHT], ['-R/--reverse', RIGHT], ['-R.', RIGHT], ['the option is -R', RIGHT], ['iperf3 -c 10.7.4.80 -R', RIGHT], ['iperf3 -R -c 10.7.4.80 -t 3', RIGHT], ['office# iperf3 -c 10.7.4.80 --reverse', RIGHT], ['-R', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === '-t') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'reverse') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the option, and the task's page gives away neither the option nor the faults.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the name shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/15-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/reverse|-R\b|1 Mbit\/s into|20 000 bytes|tbf/.test(shown)) throw new Error('the task shows the option or what holds the copy back');
  for (const [name, want] of [['iperf3', /-R, --reverse.*so that the server sends data to the client/], ['ss', /snd_wnd|rcv_space/], ['tc-tbf', /Token Bucket Filter/i], ['tc', /traffic control/]]) {
    await page.fill('#term-fix input', `man ${name}`);
    await page.press('#term-fix input', 'Enter');
    await page.waitForFunction(name => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector(`#manuals-dialog article[data-page^="${name}."]`), name);
    const entry = await page.evaluate(name => document.querySelector(`#manuals-dialog article[data-page^="${name}."]`).textContent.replace(/\s+/g, ' '), name);
    if (!want.test(entry)) throw new Error(`the manual page of ${name} does not have what the chapter needs`);
    log.push(`  ok man ${name} opens the page that the chapter needs`);
    await page.keyboard.press('Escape');
  }
  await context.close();
}

// After the chapters before it the course goes on with 15.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 14) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 15\.1/.test(next)) throw new Error(`after chapter 14 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 14 the home page goes on with ${next}`);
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
      const state = await page.locator('[data-chapter="tcp-throughput"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 15`); } else log.push('  ok the home page shows chapter 15 as done');
      await page.goto(BASE + 'chapters/tcp-throughput/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter15.png`), fullPage: true});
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
