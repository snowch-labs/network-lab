// The lessons and the task of chapter 23 end to end in a real browser, with the real hosts:
//
//   node tests/chapter23-browser.cjs .work/web [23-1 23-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// option. Then the manual page that the task asks for, and the home and chapter pages. Screenshots go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8183, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, NOBODY = /Destination Host Unreachable|, 0 received/, NO_NET = /From 10\.23\.\d+\.1 icmp_seq=1 Destination Net Unreachable/;
const reply = ttl => new RegExp(`\\n64 bytes from [^\\n]* ttl=${ttl} `), REPLY = reply(64), ROUTED = reply(63);
const quiet = (host, ...commands) => commands.map(command => [host, command, NONE]);
const HOST = ' PVID Egress Untagged';
// The lines of bridge vlan: each port with its VLANs.
const vlans = (...rows) => new RegExp('\\nport +vlan-id *\\n' + rows.map(([port, ...list]) => list.map((vlan, i) => `${i ? '' : port} +${vlan} *\\n`).join('')).join('') + '$');
const TAG = n => new RegExp(`ethertype 802\\.1Q \\(0x8100\\), length 102: vlan ${n}, p 0, ethertype IPv4 `), NO_TAG = /ethertype IPv4 \(0x0800\), length 98: /;
const onSwitch = (port, vlan) => quiet('switch', `bridge vlan add dev ${port} vid ${vlan} pvid untagged`, `bridge vlan del dev ${port} vid 1`, `bridge vlan add dev eth3 vid ${vlan}`);
const onRouter = vlan => quiet('r1', `ip link add link eth0 name eth0.${vlan} type vlan id ${vlan}`, `ip addr add 10.23.${vlan}.1/24 dev eth0.${vlan}`, `ip link set eth0.${vlan} up`);
const LESSONS = {
  '23-1': {id: 'vlans-1', wrongGuess: 'C', right: 'B', run: /From 10\.0\.1\.10 icmp_seq=1 Destination Host Unreachable/, putBack: true,
    tryIt: [['pc-a', 'ping -c 1 10.0.1.30', REPLY], ['switch', 'bridge fdb show dynamic', /02:00:00:00:00:0a dev eth0 vlan 10 master br0/], ...quiet('switch', 'bridge vlan add dev eth1 vid 10 pvid untagged'),
      ['switch', 'bridge vlan', vlans(['eth0', '10' + HOST], ['eth1', '10' + HOST, '20 Egress Untagged'], ['eth2', '10' + HOST])], ...quiet('switch', 'bridge vlan del dev eth1 vid 20'), ['pc-a', 'ping -c 1 10.0.1.20', REPLY]],
    look: [['desk', 'ping -c 1 10.23.30.20', NOBODY], ['switch', 'bridge vlan', vlans(['eth0', '30' + HOST], ['eth1', '40' + HOST], ['eth2', '40' + HOST])]],
    untouched: /Which port is not in the VLAN of its host/, wrong: quiet('switch', 'bridge vlan add dev eth2 vid 30 pvid untagged'), wrongHint: /it is still in another VLAN too/,
    fix: [...quiet('switch', 'bridge vlan del dev eth2 vid 40'), ['desk', 'ping -c 1 10.23.30.20', REPLY]]},
  '23-2': {id: 'vlans-2', wrongGuess: 'A', right: 'C', run: /# tcpdump -e -n -c 1 icmp\n[^]*ethertype IPv4 \(0x0800\), length 98: 10\.0\.1\.10 > 10\.0\.1\.30: ICMP echo request/, again: true,
    tryIt: [['switch-2', 'tcpdump -e -n -i eth2 -c 1 icmp', TAG(10)], ['switch-2', 'tcpdump -e -n -i eth0 -c 1 icmp', NO_TAG], ...quiet('switch-2', 'bridge vlan del dev eth2 vid 20'), ['pc-b', 'ping -c 1 10.0.2.40', NOBODY], ['pc-a', 'ping -c 1 10.0.1.30', REPLY],
      ...quiet('switch-2', 'bridge vlan add dev eth2 vid 20'), ['pc-b', 'ping -c 1 10.0.2.40', REPLY]],
    look: [['phone-1', 'ping -c 1 10.23.40.20', NOBODY], ['desk-1', 'ping -c 1 10.23.30.20', REPLY], ['floor-1', 'bridge vlan', vlans(['eth0', '30' + HOST], ['eth1', '40' + HOST], ['eth2', '30', '40'])], ['floor-2', 'bridge vlan', vlans(['eth0', '30' + HOST], ['eth1', '40' + HOST], ['eth2', '30'])], ...quiet('floor-2', 'bridge vlan add dev eth2 vid 20')],
    untouched: /What does one have that the other does not/, wrong: quiet('floor-2', 'bridge vlan add dev eth2 vid 40 pvid untagged'), wrongHint: /but as a port for a host/,
    fix: [...quiet('floor-2', 'bridge vlan add dev eth2 vid 40'), ['phone-1', 'ping -c 1 10.23.40.20', REPLY]]},
  '23-3': {id: 'vlans-3', wrongGuess: 'B', right: 'A', run: /vlan 10, [^\n]*ICMP echo request[^\n]*\n[^\n]*vlan 20, [^\n]*ICMP echo request/, again: true,
    tryIt: [['pc-a', 'ping -c 1 10.0.2.20', ROUTED], ['r1', 'tcpdump -e -n -i eth0.10 -c 2 icmp', NO_TAG], ['r1', 'ip route', /\n10\.0\.2\.0\/24 dev eth0\.20 /]],
    look: [['desk', 'ping -c 1 10.23.50.10', NO_NET], ['r1', 'ip addr', /eth0\.30@eth0[^]*eth0\.40@eth0(?![^]*eth0\.50)/]],
    untouched: /For which one has r1 no interface/, wrong: quiet('r1', 'ip link add link eth0 name eth0.50 type vlan id 50', 'ip addr add 10.23.50.10/24 dev eth0.50', 'ip link set eth0.50 up'), wrongHint: /So r1 replies in its place/,
    fix: [...quiet('r1', 'ip addr del 10.23.50.10/24 dev eth0.50', 'ip addr add 10.23.50.1/24 dev eth0.50'), ['desk', 'ping -c 1 10.23.50.10', ROUTED]]},
  '23-task': {id: 'vlans-task', task: true, look: [['switch', 'bridge vlan', vlans(['eth0', '10' + HOST], ['eth1', '1' + HOST], ['eth2', '1' + HOST], ['eth3', '10'])], ['desk', 'ping -c 1 10.23.20.10', NO_NET]], untouched: /The port of the phone, eth1, is not in VLAN 20 yet/,
    wrong: [...onSwitch('eth1', 20), ...onRouter(20)], wrongHint: /The port of the guest, eth2, is not in VLAN 30 yet/,
    fix: [...onSwitch('eth2', 30), ...onRouter(30).slice(0, 2)], late: /On r1, the interface for VLAN 30 is off/, lateFix: [...onRouter(30).slice(2), ['guest', 'ping -c 1 10.23.20.10', ROUTED]],
    after: [['desk', 'ping -c 1 10.23.20.10', ROUTED], ['switch', 'bridge -s vlan', /eth3 +10 *\n +RX: \d+ bytes \d+ packets *\n +TX: [1-9]/]]},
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
    const marks = await page.evaluate(() => { const copy = document.querySelector('main').cloneNode(true); copy.querySelectorAll('pre, .term').forEach(part => part.remove()); return copy.textContent.match(/.{0,30}[*`].{0,30}/)?.[0]; });
    check(!marks, `the text has no marks of the document in it${marks ? ': ' + marks : ''}`);
    await fits('step 3');
    if (L.again || L.ranAgain) {
      await page.click('#step-2');
      await page.click('[data-run]');
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, {timeout: MINUTE});
      check((L.ranAgain ?? L.run).test(await text('[data-output]')) && await page.locator('[data-verdict]').isVisible(), 'a second run after Try it prints the same');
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
    await page.waitForFunction(() => /running: the network to build/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  for (const step of L.begun ?? []) await run('#term-fix', step);
  for (const step of L.fix) await run('#term-fix', step);
  if (L.late) {
    await press(L.late, 'the last part that is missing gets its hint');
    for (const step of L.lateFix) await run('#term-fix', step);
  }
  await press(L.task ? /^Right\. Part 1 is done/ : /^Fixed\./, 'the Check passes after the fix');
  if (L.task) await word(page, check);
  for (const step of L.after ?? []) await run('#term-fix', step);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that it is done');
  await shot('5-fixed');
  await fits('the last step');
  await page.reload();
  await page.waitForSelector('[data-donebar]:not([hidden])');
  check((L.task ? /^Right\. Part 1/ : /^Fixed\./).test(await text('[data-fix-feedback]')), 'after a reload the result still shows');
  if (L.task) check(/^Right: -statistics/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -statistics\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['-d', /settings of each VLAN/], ['--details', /settings of each VLAN/], ['show', /It is a command/], ['bridge -j vlan', /how the output looks/], ['monitor', /in the place of vlan/], ['-x', /about the traffic of each VLAN/], ['bridge vlan show', /It is a command/],
    ['-s', RIGHT], ['s', RIGHT], ['-S', RIGHT], ['-stats', RIGHT], ['-stat', RIGHT], ['--statistics', RIGHT], ['\u2014statistics', RIGHT], ['"-statistics"', RIGHT], ['\u201c-s\u201d', RIGHT], ['-s.', RIGHT], ['statistics', RIGHT], ['bridge -s vlan', RIGHT], ['bridge -statistics vlan show', RIGHT],
    ['switch# bridge -s vlan show dev eth3', RIGHT], ['sudo bridge -s vlan', RIGHT], ['the option is -s', RIGHT], ['it is -s', RIGHT], ['-s[tatistics]', RIGHT], ['root@switch:~# bridge -s vlan', RIGHT], ['$ bridge -s vlan', RIGHT], ['-statistics', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === '--details') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'show') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the word, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the word shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/23-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  if (/statistic|(?:^|\s)-s\b/i.test(await page.locator('main').innerText())) throw new Error('the task shows the word that the learner has to find');
  await page.fill('#term-fix input', 'man bridge');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="bridge"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="bridge"]').textContent.replace(/\s+/g, ' '));
  if (!/With the -statistics option, the command displays per-vlan traffic statistics/.test(entry)) throw new Error('the manual page of bridge does not have the answer');
  log.push('  ok man bridge opens the page with the word of the task');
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
      const state = await page.locator('[data-chapter="vlans"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 23`); } else log.push('  ok the home page shows chapter 23 as done');
      await page.goto(BASE + 'chapters/vlans/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter23.png`), fullPage: true});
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
