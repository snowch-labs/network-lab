// The lessons and the task of chapter 4 end to end in a real browser, with the real hosts:
//
//   node tests/chapter4-browser.cjs .work/web [4-1 4-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8162, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const MAC = '([0-9a-f]{2}:){5}[0-9a-f]{2}', re = (text, flags) => new RegExp(text.replace(/MAC/g, MAC), flags);
// Steps in a terminal: [host, command, what its output must show, choose Stop after this many ms].
const PORTS = /eth0@if\d+: [^\n]*\n[^\n]*eth1@if\d+: [^\n]*\n[^\n]*eth2@if\d+: /;
const LESSONS = {
  '4-1': {id: 'switches-1', wrongGuess: 'C', right: 'B', run: /64 bytes from 10\.0\.1\.20: icmp_seq=1 ttl=64 /,
    tryIt: [['switch', 'bridge link', PORTS], ['switch', 'ip addr', /^(?![^]*inet 10)[^]*br0: /], ['switch', 'ip link set eth1 nomaster'], ['pc-a', 'ping -c 1 10.0.1.20', /0 received/], ['switch', 'ip link set eth1 master br0'], ['pc-a', 'ping -c 1 10.0.1.20', /1 received/]],
    look: [['laptop', 'ping -c 1 10.4.1.20', /Destination Host Unreachable/], ['switch', 'bridge link', /eth1@[^\n]*master guests/], ['switch', 'ip link set eth1 master br0']],
    untouched: /Which port is not where its host belongs/, wrong: [['switch', 'ip link set eth1 nomaster']], wrongHint: /is on neither office nor guests now/,
    fix: [['switch', 'ip link set eth1 master office'], ['laptop', 'ping -c 1 10.4.1.20', /1 received/]]},
  '4-2': {id: 'switches-2', wrongGuess: 'C', right: 'B', run: /# bridge fdb show dynamic\n(?:02:00:00:00:00:0[ab] dev eth[01] master br0 ?\n?){2}$/, again: true,
    tryIt: [['pc-c', 'ping -c 1 10.0.1.10', /1 received/], ['switch', 'bridge fdb show dynamic', /02:00:00:00:00:0c dev eth2 master br0/], ['pc-c', 'ip link', /link\/ether 02:00:00:00:00:0c/]],
    look: [['laptop', 'ping -c 1 10.4.2.66', /1 received/], ['laptop', 'ip neigh', re('10\\.4\\.2\\.66 dev eth0 lladdr MAC')], ['switch', 'bridge fdb show dynamic', re('MAC dev eth2 master office')]],
    // The computer's hardware address, from the laptop, is in the line of eth2 in the switch's table.
    lookProof: ([, neigh, table]) => { const mac = neigh.match(re('10\\.4\\.2\\.66 dev eth0 lladdr (MAC)'))?.[1]; return Boolean(mac) && table.includes(`${mac} dev eth2 master office`); },
    proves: 'the hardware address of 10.4.2.66 is at eth2 in the table',
    untouched: /Which line of the switch's table begins with the same address/, wrong: [['switch', 'ip link set eth1 down']], wrongHint: /does not reach the camera any more/, reset: true,
    fix: [['switch', 'ip link set eth2 down'], ['laptop', 'ping -c 1 10.4.2.66', /0 received/]]},
  '4-3': {id: 'switches-3', wrongGuess: 'A', right: 'B', run: /(?:ARP, Request who-has 10\.0\.1\.20 tell 10\.0\.1\.10[^]*){2}2 packets captured/,
    tryIt: [['pc-b', 'tcpdump -n -c 2 arp', /Reply 10\.0\.1\.20 is-at 02:00:00:00:00:0b/], ['pc-c', 'tcpdump -e -n -c 1 arp', /02:00:00:00:00:0a > ff:ff:ff:ff:ff:ff/], ['pc-c', 'tcpdump -n icmp', /\n0 packets captured/, 10_000]],
    look: [['laptop', 'ping -c 1 10.4.3.20', /Destination Host Unreachable/], ['switch', 'bridge -d link', /eth2@[^]*bcast_flood off/]],
    untouched: /The question for the printer is a broadcast/, wrong: [['printer', 'ping -c 1 10.4.3.10', /1 received/], ['laptop', 'ping -c 1 10.4.3.20', /1 received/]], wrongHint: /because it already knows the printer's hardware address/,
    fix: [['switch', 'bridge link set dev eth2 bcast_flood on'], ['laptop', 'ping -c 1 10.4.3.20', /1 received/]]},
  '4-4': {id: 'switches-4', wrongGuess: 'B', right: 'C', run: /(?:ARP, Request who-has 10\.0\.1\.99 tell 10\.0\.1\.10[^]*){5}5 packets captured/, again: true,
    // Stop ends a tcpdump in the middle of the flood. If it is writing a line just then, it says so, and prints no summary (#56).
    tryIt: [['pc-a', 'ping -c 3 10.0.1.20', /0 received/], ['pc-b', 'tcpdump -n arp', /(?:who-has[^]*){3}(?:packets captured|Unable to write output: Interrupted system call)/, 5000], ['switch-1', 'ip link set br0 type bridge stp_state 1'], ['switch-2', 'ip link set br0 type bridge stp_state 1'],
      ['switch-1', 'sleep 15; bridge link', PORTS], ['switch-2', 'bridge link', PORTS], ['pc-a', 'ping -c 3 10.0.1.20', /[123] received/], ['switch-1', 'ip link set eth1 down'], ['pc-a', 'sleep 15; ping -c 3 10.0.1.20', /[123] received/]],
    proof: seen => (seen[4] + seen[5]).split('blocking').length === 2 && /eth2@[^\n]*blocking/.test(seen[4] + seen[5]),
    proves: 'with STP, eth2 of one of the two switches is closed, and nothing else',
    look: [['laptop', 'tcpdump -n arp', /(?:who-has[^]*){3}(?:packets captured|Unable to write output: Interrupted system call)/, 4000], ['switch', 'bridge link', /eth3@eth4[^]*eth4@eth3/], ['switch', 'ip link set br0 type bridge stp_state 1'], ['switch', 'ip link set eth1 down']],
    untouched: /The port of the camera does not pass frames now/, afterLook: [['switch', 'ip link set eth1 up']], wrong: [['switch', 'ip link set eth2 nomaster'], ['switch', 'ip link set eth2 master office']], wrongHint: /the name after the @ is another port of the same switch/, reset: true,
    fix: [['switch', 'ip link set office type bridge stp_state 1']]},
  '4-task': {id: 'switches-task', task: true, look: [['switch', 'bridge link', /eth2@[^\n]*master guests[^]*eth4@eth5/]], untouched: /The circle is still closed/,
    wrong: [['switch', 'ip link set eth5 down'], ['switch', 'ip link set eth2 master office']], wrongHint: /no broadcasts to the port of the server/,
    fix: [['switch', 'bridge link set dev eth3 bcast_flood on'], ['laptop', 'ping -c 1 10.4.5.40', /1 received/]]},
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
  async function run(term, [host, command, want, stopAfter]) {
    await page.click(`${term} .term-tabs button[data-host=${host}]`);
    check((await text(`${term} .term-prompt span`)) === host, `the prompt names ${host}`);
    // The same command can stand there from an earlier step: wait for one more of it.
    const line = `${host}# ${command}\n`, before = (await text(`${term} .term-out`)).split(line).length;
    await page.fill(`${term} input`, command);
    await page.press(`${term} input`, 'Enter');
    if (stopAfter) {
      await page.waitForSelector(`${term} [data-term-stop]:not([hidden])`, {timeout: MINUTE});
      await page.waitForTimeout(stopAfter);
      await page.click(`${term} [data-term-stop]`);
    }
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
    const seen = [];
    for (const step of L.tryIt) seen.push(await run('#term-example', step));
    if (L.proof) check(L.proof(seen), L.proves);
    await shot('3-why');
    await fits('step 3');
    if (L.again) {
      // A second run, after Try it, begins with an empty table again.
      await page.click('#step-2');
      await page.click('[data-run]');
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, {timeout: MINUTE});
      check(L.run.test(await text('[data-output]')) && await page.locator('[data-verdict]').isVisible(), 'a second run after Try it prints the same');
      await page.click('#step-3');
    }
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network to mend/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  // The example's commands, on the network to fix, do not mend it.
  const looked = [];
  for (const step of L.look) looked.push(await run('#term-fix', step));
  if (L.lookProof) check(L.lookProof(looked), L.proves);
  await press(L.untouched, 'after commands of the example, the first Check fails, with a hint that is true');
  for (const step of L.afterLook ?? []) await run('#term-fix', step);
  for (const step of L.wrong) await run('#term-fix', step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  if (L.reset) {
    await page.click('[data-reset-network]');
    await page.waitForFunction(() => /The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: 2 * MINUTE});
  }
  for (const step of L.fix) await run('#term-fix', step);
  await press(L.task ? /^Fixed\. Part 1 is done/ : /^Fixed\./, 'the Check passes after the fix');
  if (L.task) await word(page, check);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that it is done');
  await shot('5-fixed');
  await fits('the last step');
  await page.reload();
  await page.waitForSelector('[data-donebar]:not([hidden])');
  check((L.task ? /^Fixed\. Part 1/ : /^Fixed\./).test(await text('[data-fix-feedback]')), 'after a reload the result still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: isolated\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['guard', /about the messages of STP/], ['bcast_flood', /they would still reach each other/], ['hairpin', /which other ports a port can reach/], ['vlan', /can communicate with/], ['isolated off', /^Almost/],
    ['Isolated', RIGHT], ['isolated on', RIGHT], ['bridge link set dev eth1 isolated on', RIGHT], ['"isolated"', RIGHT], ['\u2018isolated\u2019', RIGHT], ['isolated.', RIGHT],
    ['bridge link set isolated on dev eth0', RIGHT], ['bridge link set dev eth0 isolated on; bridge link set dev eth1 isolated on', RIGHT], ['isolated on or isolated off', /^Almost/], ['isolated', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
  }
}

// The manual page that the task names has the word, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the word shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/4-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  if (/isolated/.test(await page.locator('main').innerText())) throw new Error('the task shows the word that the learner has to find');
  await page.fill('#term-fix input', 'man bridge');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="bridge"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="bridge"]').textContent.replace(/\s+/g, ' '));
  if (!/isolated on or isolated off Controls whether a given port will be isolated, which means it will be able to communicate with non-isolated ports only/.test(entry)) throw new Error('the manual page of bridge does not have the answer');
  log.push('  ok man bridge opens the page with the word of the task');
  await context.close();
}

// After chapter 3 the course goes on with 4.1, and after chapter 4 with chapter 5.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  const finish = async folders => {
    await page.evaluate(folders => {
      for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
        if (folders.includes(chapter.folder)) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
      }
    }, folders);
    await page.reload();
    return page.locator('[data-next-title]').textContent();
  };
  for (const [folders, want] of [[['first-network', 'ethernet-arp', 'subnets'], /^Lesson 4\.1/], [['switches'], /^Lesson 5\.1/]]) {
    const next = await finish(folders);
    if (!want.test(next)) throw new Error(`after ${folders.join(', ')} the home page goes on with "${next}"`);
    log.push(`  ok after ${folders.join(', ')} the home page goes on with ${next}`);
  }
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
      const state = await page.locator('[data-chapter="switches"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 4`); } else log.push('  ok the home page shows chapter 4 as done');
      await page.goto(BASE + 'chapters/switches/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter4.png`), fullPage: true});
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
