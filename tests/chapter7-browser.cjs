// The lessons and the task of chapter 7 end to end in a real browser, with the real hosts:
//
//   node tests/chapter7-browser.cjs .work/web [7-1 7-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8167, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const BIG = ' 1400\\(1428\\) bytes of data\\.\\n', END = '\\n--- [^\\n]*\\n1 packets transmitted, 0 received';
const LESSONS = {
  '7-1': {id: 'icmp-mtu-1', wrongGuess: 'A', right: 'C', run: /\nFrom 10\.0\.12\.2 icmp_seq=1 Destination Host Unreachable\n/, again: true,
    tryIt: [['r1', 'tcpdump -n -c 2 icmp', /10\.0\.12\.2 > 10\.0\.1\.10: ICMP host 10\.0\.3\.99 unreachable/], ['pc', 'ping -c 1 10.0.9.10', /From 10\.0\.12\.2 icmp_seq=1 Destination Net Unreachable/]],
    look: [['pc', 'ping -c 1 10.0.9.10'], ['pc', 'ping -c 1 10.7.3.10', /data\.\n\n--- [^\n]*\n1 packets transmitted, 0 received/], ['server', 'tcpdump -n -c 3 icmp', /ICMP echo reply[^\n]*\n[^\n]* IP 10\.7\.23\.2 > 10\.7\.3\.10: ICMP net 10\.7\.1\.10 unreachable/]],
    untouched: /One line comes from neither the pc nor the server/, wrong: [['r2', 'ip route add 10.7.1.10/32 via 10.7.12.1']], wrongHint: /not for every address of its network/,
    fix: [['r2', 'ip route add 10.7.1.0/24 via 10.7.12.1'], ['pc', 'ping -c 1 10.7.3.10', /1 received/]]},
  '7-2': {id: 'icmp-mtu-2', wrongGuess: 'C', right: 'B', run: /\n64 bytes from 10\.0\.3\.10: icmp_seq=1 ttl=61 /, again: true,
    tryIt: [['pc', 'ping -c 1 10.0.2.20', /ttl=126 /], ['office', 'sysctl net.ipv4.ip_default_ttl', /= 128/], ['pc', 'ping -c 1 -t 3 10.0.3.10', /From 10\.0\.23\.3 icmp_seq=1 Time to live exceeded/]],
    look: [['server', 'sysctl net.ipv4.ip_default_ttl', /= 3\n/], ['r3', 'ping -c 1 10.7.3.10', /ttl=3 /], ['r2', 'ping -c 1 10.7.3.10', /ttl=2 /], ['r1', 'ping -c 1 10.7.3.10', /ttl=1 /], ['pc', 'ping -c 1 10.7.3.10', /0 received/]],
    untouched: /What is left when a reply for the pc gets to r1/, wrong: [['server', 'sysctl -w net.ipv4.ip_default_ttl=128']], wrongHint: /another number than before, but not with 64/,
    fix: [['server', 'sysctl -w net.ipv4.ip_default_ttl=64'], ['pc', 'ping -c 1 10.7.3.10', /ttl=61 /]]},
  '7-3': {id: 'icmp-mtu-3', wrongGuess: 'A', right: 'B', run: new RegExp(`${BIG}From 10\\.0\\.1\\.1 icmp_seq=1 Frag needed and DF set \\(mtu = 1400\\)\\n`), again: true,
    tryIt: [['pc', 'ping -c 1 -M do -s 1372 10.0.3.10', /1380 bytes from 10\.0\.3\.10/], ['pc', 'ping -c 1 -M do -s 1373 10.0.3.10', /mtu ?= ?1400/], ['r1', 'tcpdump -n -c 3 icmp', /echo request[^\n]*length 1480\n[^\n]*ip-proto-1\n[^\n]*10\.0\.1\.10 > 10\.0\.3\.10: ip-proto-1\n/], ['r1', 'ip link', /eth1@[^\n]* mtu 1400 /]],
    look: [['pc', 'ping -c 1 -M do -s 1472 10.7.3.10', /From 10\.7\.12\.2 icmp_seq=1 Frag needed and DF set \(mtu = 1000\)/], ['r2', 'ip link', /eth1@[^\n]* mtu 1000 /], ['r2', 'ping -c 1 -s 3000 10.0.3.10']],
    untouched: /belongs to one of the routers in the picture/, wrong: [['r2', 'ip link set eth1 mtu 1400']], wrongHint: /another MTU than before, but not 1500/,
    fix: [['r2', 'ip link set eth1 mtu 1500'], ['pc', 'ping -c 1 -M do -s 1472 10.7.3.10', /1480 bytes from/]]},
  '7-4': {id: 'icmp-mtu-4', wrongGuess: 'A', right: 'C', run: new RegExp(BIG + END), putBack: true,
    tryIt: [['r2', 'tcpdump -n -c 2 icmp', /10\.0\.12\.2 > 10\.0\.1\.10: ICMP 10\.0\.3\.10 unreachable - need to frag \(mtu 1400\)/], ['r1', 'nft list ruleset', /table ip strict \{\s+chain transit \{[^]*icmp type destination-unreachable drop/],
      ['r1', 'nft delete table ip strict'], ['pc', 'ping -c 1 -M do -s 1400 10.0.3.10', /From 10\.0\.12\.2 icmp_seq=1 Frag needed/]],
    look: [['r3', 'tcpdump -n -c 2 icmp', /10\.7\.23\.3 > 10\.7\.1\.10: ICMP 10\.7\.3\.10 unreachable - need to frag \(mtu 1300\)/], ['r2', 'tcpdump -n -c 2 icmp', /^(?![^]*unreachable)[^]*echo request[^\n]*\n[^\n]*echo request/], ['r2', 'nft delete table ip strict', /No such file/]],
    untouched: /On which router do you not see it any more/, wrong: [['r1', 'nft delete table ip edge']], wrongHint: /dropped only redirects/, reset: true,
    fix: [['r2', 'nft list ruleset', /table ip core/], ['r2', 'nft delete table ip core'], ['pc', 'ping -c 1 -M do -s 1400 10.7.3.10', /mtu ?= ?1300/]]},
  '7-task': {id: 'icmp-mtu-task', task: true, look: [['pc', 'ping -c 1 -M do -s 1472 10.7.3.10', /From 10\.7\.1\.1 [^\n]*\(mtu = 1420\)/], ['pc', 'ping -c 1 -M do -s 1392 10.7.3.10', /From 10\.7\.12\.2 [^\n]*\(mtu = 1360\)/]], untouched: /still has an MTU of 1500/,
    wrong: [['pc', 'ip link set eth0 mtu 1360']], wrongHint: /An MTU of 1360 fits the link that the message was about/,
    fix: [['pc', 'ping -c 1 -M do -s 1332 10.7.3.10', /mtu ?= ?1316/], ['pc', 'ip link set eth0 mtu 1316'], ['pc', 'ping -c 1 -M do -s 1288 10.7.3.10', /1296 bytes from/]],
    // What the page says after the right option: the network as it was, and the run.
    after: ['reset', ['pc', 'traceroute --mtu -n -q 1 -w 1 10.7.3.10', /F=1500[^\n]*\n[^\n]*F=1420[^\n]*\n[^\n]*F=1360[^\n]*\n 4  10\.7\.3\.10 [^\n]*F=1316/]]},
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
    check(await page.evaluate(() => {
      const box = document.querySelector('[data-output]'), text = box.lastChild, at = text.data.indexOf('\n---'), range = document.createRange();
      range.setStart(text, 0);
      range.setEnd(text, at);
      return at > 0 && range.getBoundingClientRect().bottom <= box.getBoundingClientRect().bottom;
    }), 'the output shows down to the statistics without a scroll');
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
      // Try it took the firewall's table away. The next run says so, and the page offers the network as the lesson gave it.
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
  await press(L.untouched, L.task ? 'before anything is set, Check fails, with a hint that is true' : 'after commands of the example, the first Check fails, with a hint that is true');
  for (const step of L.wrong) await run('#term-fix', step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  if (L.reset) await reset();
  for (const step of L.fix) await run('#term-fix', step);
  await press(L.task ? /^Right\. Part 1 is done/ : /^Fixed\./, 'the Check passes after the fix');
  if (L.task) await word(page, check);
  for (const step of L.after ?? []) await (step === 'reset' ? reset() : run('#term-fix', step));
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

// The task's second part: a wrong option gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: --mtu\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['-F', /only forbids splitting/], ['--dont-fragment', /only forbids splitting/], ['-m', /how many routers/], ['--max-hops', /how many routers/], ['-M do', /chooses the kind of probe/], ['the option --mtu', /^Almost.*Type it alone/], ['1400', /size of the probes/], ['tracepath', /another program/], ['--back', /finds something out along the path/], ['mtu', /^Almost/], ['-mtu', /^Almost/],
    ['--MTU', RIGHT], ['"--mtu"', RIGHT], ['\u2018--mtu\u2019', RIGHT], ['\u2014mtu', RIGHT], ['--mtu.', RIGHT], ['traceroute --mtu', RIGHT], ['traceroute -n --mtu 10.7.3.10', RIGHT], ['--mtu', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the option ${typed} gets its own reply`);
  }
}

// The manual page that the task names has the option, and the task's page does not give away either answer.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/7-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/--mtu/i.test(shown)) throw new Error('the task shows the option that the learner has to find');
  if (/\b(1420|1360|1316|1288)\b/.test(shown)) throw new Error('the task shows a size that the learner has to find');
  await page.fill('#term-fix input', 'man traceroute');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="traceroute"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="traceroute"]').textContent.replace(/\s+/g, ' '));
  if (!/--mtu Discover MTU along the path being traced\./.test(entry)) throw new Error('the manual page of traceroute does not have the answer');
  log.push('  ok man traceroute opens the page with the option of the task');
  await context.close();
}

// After chapter 6 the course goes on with 7.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 6) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 7\.1/.test(next)) throw new Error(`after chapter 6 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 6 the home page goes on with ${next}`);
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
      const state = await page.locator('[data-chapter="icmp-mtu"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 7`); } else log.push('  ok the home page shows chapter 7 as done');
      await page.goto(BASE + 'chapters/icmp-mtu/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter7.png`), fullPage: true});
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
