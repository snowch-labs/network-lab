// The lessons and the task of chapter 28 end to end in a real browser, with the real hosts:
//
//   node tests/chapter28-browser.cjs .work/web [28-1 28-task ...] [390-light 1200-dark ...]
//
// The pages of this chapter put BIRD 2.20.1 into the machine (site/programs.mjs), so every page also proves that way.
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8188, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/;
// Lets a session come up, or a way settle: the same command again until its output is right.
const until = (host, command, want) => [host, command, want, true];
const REPLY = / 0% packet loss/;
const dots = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const change = (from, to) => ['leaf3', `sed -i s/${from}/${to}/ /etc/bird/net20.conf`, NONE], configure = host => [host, 'birdc configure', /\nBIRD 2\.20\.1 ready\.\n[^]*\nReconfigured *\n/], restart = host => [host, 'birdc restart net20', /\nnet20: restarted *\n/];
const add = (host, address) => [host, `ip addr add ${address}/32 dev lo`, NONE], del = (host, address) => [host, `ip addr del ${address}/32 dev lo`, NONE], port = (host, state) => [host, `ip link set eth0 ${state}`, NONE];
const ping = (address, want = REPLY) => until('pc', `ping -c 1 ${address}`, want), LOST = / 100% packet loss/;
const all = (...patterns) => new RegExp('^' + patterns.map(pattern => `(?=[^]*${pattern})`).join('')), none = (...patterns) => '(?![^]*' + patterns.join('|') + ')';
// The line for broadcasts of a leaf's tunnel, that of a host, and BIRD's news about a host.
const Z = leaf => `\\n00:00:00:00:00:00 dst ${dots(leaf)} self extern_learn permanent`, mac = (n, leaf) => `\\n02:00:00:00:00:${n} dst ${dots(leaf)} self extern_learn permanent`, about = (n, leaf) => `\\nevpn mac ${dots(leaf)}:\\d+ 0 02:00:00:00:00:${n} \\* `;
const tunnel = (host, n, ...want) => until(host, `bridge fdb show dev vxlan${n}`, all(...want)), news = (host, ...want) => until(host, 'birdc show route table evpntab', all(...want));
const page = (rack, year) => until('pc', 'wget -qO - 10.7.5.50', new RegExp(`\\napp in rack ${rack}: the timetable of ${year} year\\n$`));
const file = (host, n, target) => [host, `cat /etc/bird/net${n}.conf`, new RegExp(`\\nvni ${n};\\nroute target \\(rt, 65000, ${target}\\);\\n$`)];
const LESSONS = {
  '28-1': {id: 'vxlan-evpn-1', wrongGuess: 'A', right: 'C', run: /^(?![^]*(?:^|\n)10\.0\.5\.)[^]*10\.255\.0\.1 via 10\.0\.11\.2 dev eth0 proto bird metric 32 *\n10\.255\.0\.2 via 10\.0\.12\.2 dev eth1 proto bird metric 32/, again: true,
    tryIt: [until('spine1', 'tcpdump -n -c 2 udp', /IP 10\.255\.0\.1\.\d+ > 10\.255\.0\.2\.4789: VXLAN, flags \[I\] \(0x08\), vni 10 *\n[^\n]*10\.0\.5\.10 > 10\.0\.5\.20: ICMP echo request/), ['pc', 'traceroute -n 10.0.5.20', /\n 1  10\.0\.5\.20  [^\n]*\n$/], ['spine1', 'ping -c 1 10.0.5.10', /Network is unreachable/]],
    look: [['pc', 'ping -c 1 10.7.5.20', LOST], ['spine1', 'ip route', /^(?![^]*10\.255\.7\.3)[^]*\n10\.255\.7\.1 via [^\n]*\n10\.255\.7\.2 via /], ['leaf3', 'ip addr', /^(?![^]*10\.255\.7)[^]*inet 127\.0\.0\.1\/8/]],
    untouched: /Which leaf should announce this one/, wrong: [['leaf3', 'ip addr add 10.255.7.3/24 dev lo', NONE]], wrongHint: /but not as in the plan/, third: /The leaf is leaf3\. At the start, it had only 127\.0\.0\.1/,
    fix: [add('leaf3', '10.255.7.3'), ping('10.7.5.20')]},
  '28-2': {id: 'vxlan-evpn-2', wrongGuess: 'C', right: 'A', run: /^(?=[^]*02:00:00:00:00:14 dev vxlan10 extern_learn master br10)(?=[^]*02:00:00:00:00:1e dev vxlan10 extern_learn master br10)/, again: true,
    tryIt: [tunnel('leaf1', 10, Z('10.255.0.2'), mac('14', '10.255.0.2'), mac('1e', '10.255.0.2')), news('leaf1', about('14', '10.255.0.2'), '\\nevpn imet 10\\.255\\.0\\.2:10 0 '), file('leaf1', 10, 10), ping('10.0.5.20'),
      until('leaf2', 'bridge fdb show dynamic', all(':0a dev vxlan10 extern_learn', ':14 dev eth0 master', ':1e dev eth2 master')), news('leaf1', about('0a', '10.255.0.1') + 'mpls 10  \\[net10 ')],
    look: [tunnel('leaf1', 20, Z('10.255.7.2'), none('10\\.255\\.7\\.3')), file('leaf1', 20, 20), file('leaf3', 20, 200)],
    untouched: /A leaf takes only news that has its own route target/, wrong: [change(200, 20), configure('leaf3'), tunnel('leaf3', 20, Z('10.255.7.1'), Z('10.255.7.2'))], wrongHint: /leaf1 does not have both others in its lines with zeros/, third: /the last number of its route target was 200/,
    fix: [change(200, 20), configure('leaf3'), restart('leaf3'), tunnel('leaf1', 20, Z('10.255.7.2'), Z('10.255.7.3')), ping('10.7.5.20')]},
  '28-3': {id: 'vxlan-evpn-3', wrongGuess: 'A', right: 'B', run: /^(?=[^]*:32 dst 10\.255\.0\.2 )(?![^]*:32 dst 10\.255\.0\.1 )/, again: true,
    tryIt: [ping('10.0.5.50'), port('leaf1', 'up'), ['vm', 'sh /etc/vm/move 1', NONE], news('leaf3', about('32', '10.255.0.1'), about('32', '10.255.0.2')), ['pc', 'ping -c 1 10.0.5.50', LOST], port('leaf2', 'down'), ping('10.0.5.50')],
    look: [page(3, 'last'), news('leaf1', about('32', '10.255.7.2'), about('32', '10.255.7.3'))],
    untouched: /Which leaf should not announce it any more/, wrong: [port('leaf2', 'down')], wrongHint: /The port of app in rack 2 is off/, third: /10\.255\.7\.3 is leaf3/,
    fix: [port('leaf3', 'down'), page(2, 'this'), news('leaf1', about('32', '10.255.7.2'), none(about('32', '10.255.7.3')))]},
  '28-task': {id: 'vxlan-evpn-task', task: true, look: [page(2, 'last'), ['spine1', 'ip route', /\n10\.255\.7\.33 via 10\.7\.13\.2 /]], untouched: /Compare the addresses of leaf3 with the plan/,
    wrong: [del('leaf3', '10.255.7.33'), add('leaf3', '10.255.7.3')], wrongHint: /does its file about network 20 say the same/,
    fix: [change(30, 20), configure('leaf3'), restart('leaf3'), news('leaf1', about('32', '10.255.7.2'), about('32', '10.255.7.3')), port('leaf2', 'down'), page(3, 'this')],
    after: [['leaf1', 'ip link set br20 type bridge ageing_time 1000', NONE], ['leaf1', 'ip -d link show br20', / ageing_time 1000 /]]},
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
    }, [term, line, before], {timeout: 3 * MINUTE});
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
    await page.waitForFunction(() => /The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: 3 * MINUTE});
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
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled && !document.querySelector('[data-verdict]').hidden, null, {timeout: 3 * MINUTE});
      check(L.run.test(await text('[data-output]')), 'with the network put back, the run prints the same again');
      await page.click('#step-3');
    }
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network with a third rack/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  if (L.task) check(/^Right: ageing_time/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: ageing_time\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['ageing', /word for a tunnel/], ['max_age', /belongs to STP/], ['aging_time', /Copy the word from there/], ['fdb_flush', /empties the table once/], ['mcast_router', /about multicast/], ['nolearning', /learning on or off/], ['-details', /That is an option/], ['time', /BRIDGE Type Support/], ['ip link set br20 type bridge max_age 1000', /belongs to STP/],
    ['Ageing_Time', RIGHT], ['"ageing_time"', RIGHT], ['ageing_time.', RIGHT], ['the word ageing_time', RIGHT], ['the word is ageing_time', RIGHT], ['ageing_time 1000', RIGHT], ['ip link set br20 type bridge ageing_time 1000', RIGHT], ['leaf1# ip link set br20 type bridge ageing_time 1000', RIGHT], ['ip link set dev br20 type bridge ageing_time 1000', RIGHT], ['type bridge ageing_time', RIGHT], ['bridge ageing_time', RIGHT], ['ageing_time=1000', RIGHT], ['leaf1:~# ip link set br20 type bridge ageing_time 1000', RIGHT], ['$ ageing_time', RIGHT], ['ageing_time', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === 'max_age') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'aging_time') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the word, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the word shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/28-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/ageing_time/.test(shown)) throw new Error('the task shows the word that the learner has to find');
  await page.fill('#term-fix input', 'man ip-link');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-link"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="ip-link"]').textContent.replace(/\s+/g, ' '));
  if (!/ageing_time AGEING_TIME - configure the bridge's FDB entries ageing time/.test(entry)) throw new Error('the manual page of ip link does not have the answer');
  log.push('  ok man ip-link opens the page with the word of the task');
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
      const state = await page.locator('[data-chapter="vxlan-evpn"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 28`); } else log.push('  ok the home page shows chapter 28 as done');
      await page.goto(BASE + 'chapters/vxlan-evpn/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter28.png`), fullPage: true});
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
