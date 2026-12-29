// The lessons and the task of chapter 14 end to end in a real browser, with the real hosts:
//
//   node tests/chapter14-browser.cjs .work/web [14-1 14-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8174, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, esc = text => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const quiet = (host, command) => [host, command, NONE];
const PING = 'ping -q -c 200 -i 0.02', DEL = 'tc qdisc del dev eth0 root', NO_LAB = /No such file or directory/;
// ping with 200 requests: a loss between two numbers. Chance leaves these limits less than once in a thousand runs.
const loses = (host, address, low, high) => [host, `${PING} ${address}`, {test: out => { const found = /200 packets transmitted, \d+ received, ([\d.]+)% packet loss/.exec(out); return found && +found[1] >= low && +found[1] <= high; }}];
const shop = address => `tcpdump -n -r /srv/prices.pcap host ${address}`, NEW = '/etc/prices/new-cable', RADIO = '/etc/hut/radio-on';
// Five tries of the same bytes, and the last of them later than three seconds.
const FIVE = /(?:\[P\.\], seq 1:7, [^\n]*\n[^\n]*){4} 00:00:03\.\d+ IP [^\n]*seq 1:7, /;
const LESSONS = {
  '14-1': {id: 'tcp-loss-1', wrongGuess: 'A', right: 'B', run: /200 packets transmitted, \d+ received, (?:6[3-9]|7\d|8[0-6])(?:\.\d+)?% packet loss/, putBack: true,
    tryIt: [['pc', 'tc qdisc show dev eth0', /\nqdisc netem \d+: root refcnt 2 limit 1000 loss 50%/], quiet('server', DEL), ['server', DEL, /Cannot delete qdisc with handle of zero/], loses('pc', '10.0.1.80', 38, 62), quiet('pc', 'tc qdisc replace dev eth0 root netem loss 10%'), ['pc', 'ping -q -c 5 -i 0.02 10.0.1.80', /5 packets transmitted/]],
    look: [loses('pc', '10.7.1.1', 0, 0), loses('pc', '10.7.2.2', 12, 38), loses('pc', '10.7.3.80', 12, 38), ['r1', 'tc qdisc show', /dev eth2 root refcnt 2 limit 1000 loss 40%/], ['r2', 'tc qdisc show', /dev eth1 root refcnt 2 limit 1000 loss 25%/], ['r2', DEL, /handle of zero/]],
    untouched: /Have you looked at both ends/, wrong: [quiet('r1', 'tc qdisc del dev eth2 root')], wrongHint: /The line from r1 to the test bench/, reset: true,
    fix: [quiet('r2', 'tc qdisc del dev eth1 root'), loses('pc', '10.7.3.80', 0, 0)]},
  '14-2': {id: 'tcp-loss-2', wrongGuess: 'B', right: 'A', run: /seq 101:201, [^]*seq 501:601, [^]*(?:ack 101, [^]*){3}seq 101:201, [^]*ack 601, /, again: true,
    tryIt: [['station', 'tcpdump -n -r /srv/station.pcap', /^(?!.*seq 101:201.*seq 101:201).*seq 501:601.*seq 101:201,/s], ['station', 'cat /srv/log.txt', /packet 1, line 4 of 4\.\.\.\npacket 2, line 1 of 4[^]*packet 6, line 4 of 4\.\.\.\n$/]],
    look: [['server', shop('10.7.1.20'), /^(?!.*(seq \d+:\d+,).*\1).*seq 43:53/s], ['server', shop('10.7.1.30'), /(seq 22:32,)[^]*\1/], ['server', shop('10.7.1.40'), /(seq 1:12,)[^]*\1[^]*(seq 22:32,)[^]*\2[^]*(seq 32:43,)[^]*\3/], ['server', 'tcpdump -n -r /srv/pc.pcap', NO_LAB]],
    untouched: /Which shop has the most of them/, wrong: [quiet('server', `echo east > ${NEW}`)], wrongHint: /only one packet to east/,
    fix: [quiet('server', `echo south > ${NEW}`)]},
  '14-3': {id: 'tcp-loss-3', wrongGuess: 'A', right: 'C', run: FIVE, again: true,
    tryIt: [['pc', 'tcpdump -n -ttttt -r /srv/pc.pcap', FIVE], ['pc', 'ss -tno', /ESTAB +0 +6 [^]*timer:\(on,[\d.]+(?:ms|sec),\d+\)/]],
    look: [['hut', 'tcpdump -n -ttttt -r /srv/hut.pcap', / 00:00:03\.\d+ IP [^\n]*seq 1:14, [^\n]*\n$/], ['hut', 'tcpdump -n -ttttt -r /srv/pc.pcap', NO_LAB], ['hut', 'ss -tno', /timer:\(on,/]],
    untouched: /How long is the next one/, wrong: [quiet('hut', `echo 4 > ${RADIO}`)], wrongHint: /The next wait is longer/,
    fix: [quiet('hut', `echo 6 > ${RADIO}`)], after: [['hut', 'tcpdump -n -ttttt -r /srv/last.pcap', /ack 14, /]]},
  '14-task': {id: 'tcp-loss-task', task: true, look: [loses('r1', '10.7.2.2', 15, 45), loses('r1', '10.7.3.2', 3, 24), loses('r1', '10.7.4.2', 0, 8), ['r1', 'tc qdisc show', /^(?!.*netem)/s]], untouched: /r1 still sends over line-a/,
    wrong: [quiet('r1', 'ip route replace default via 10.7.3.2')], wrongHint: /But is it the best of the three/,
    fix: [quiet('r1', 'ip route replace default via 10.7.4.2'), loses('pc', '10.7.8.80', 0, 8)],
    after: [['r1', 'sysctl net.ipv4.tcp_retries2', / = 15\n$/]]},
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
    await page.waitForFunction(() => /The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: MINUTE});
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
    await page.waitForFunction(() => /running: the network with the three lines/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  if (L.task) check(/^Right: tcp_retries2/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong name gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: tcp_retries2\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['tcp_retries1', /^Not this one.*asks for another route/], ['tcp_syn_retries', /^Not this one.*not open yet/], ['tcp retries2', /^Almost.*one word/], ['retries2', /^Almost/], ['tcp-retries2', /^Almost/], ['tcp_retries_2', /^Almost/], ['tcp_retries2 or tcp_retries1', /look for the word retries/],
    ['tcp_synack_retries', /somebody else opens/], ['it is tcp_retries1', /asks for another route/], ['syn_retries', /not open yet/], ['/proc/sys/net/ipv4/tcp_retries1', /asks for another route/], ['tcp_orphan_retries', /closed already/], ['net.ipv4.tcp_syn_retries', /not open yet/], ['tcp_keepalive_probes', /questions of keepalive/], ['tcp_retries', /^Not quite.*Two settings/], ['retries', /^Not quite/], ['15', /look for the word retries/], ['_'.repeat(80), /look for the word/],
    ['Tcp_retries2', RIGHT], ['TCP_RETRIES2', RIGHT], ['"tcp_retries2"', RIGHT], ['\u201ctcp_retries2\u201d', RIGHT], ['tcp_retries2.', RIGHT], ['the setting tcp_retries2', RIGHT], ['net.ipv4.tcp_retries2', RIGHT], ['net.ipv4.tcp_retries2 = 15', RIGHT], ['tcp_retries2=8', RIGHT], ['tcp_retries2 (integer; default: 15; since Linux 2.2)', RIGHT], ['it is tcp_retries2?', RIGHT],
    ['sysctl net.ipv4.tcp_retries2', RIGHT], ['sysctl -w net.ipv4.tcp_retries2=8', RIGHT], ['r1# sysctl net.ipv4.tcp_retries2', RIGHT], ['/proc/sys/net/ipv4/tcp_retries2', RIGHT], ['tcp_retries2', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === 'tcp_syn_retries') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'tcp retries2') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the setting, and the task's page gives away neither the setting nor the faults.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the name shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/14-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/tcp_\w*retries|\b\d+ %|netem|10\.7\.4\.2 (?:is|loses)/.test(shown)) throw new Error('the task shows the setting or a loss that the learner has to measure');
  for (const [name, want] of [['tcp', /tcp_retries2.*The maximum number of times a TCP packet is retransmitted in established state before giving up/], ['tc-netem', /loss random/], ['tc', /traffic control/]]) {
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

// After the chapters before it the course goes on with 14.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 13) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 14\.1/.test(next)) throw new Error(`after chapter 13 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 13 the home page goes on with ${next}`);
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
      const state = await page.locator('[data-chapter="tcp-loss"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 14`); } else log.push('  ok the home page shows chapter 14 as done');
      await page.goto(BASE + 'chapters/tcp-loss/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter14.png`), fullPage: true});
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
