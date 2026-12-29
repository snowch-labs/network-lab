// The lessons and the task of chapter 24 end to end in a real browser, with the real hosts:
//
//   node tests/chapter24-browser.cjs .work/web [24-1 24-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8184, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, TUNNEL = 'ssh -f -N -o ExitOnForwardFailure=yes -L 8080:', HERE = 'wget -qO - 127.0.0.1:8080';
const ARCHIVE = 'wg set wg0 peer sMo82IJOSCdO8R1ZSrgyZTuzTKhsBTN1kf2IirEJ0nA=', HILL = 'wg set wg0 peer lJ6xK869rVLW70Elc6ng/6UMM+AqrHjuhkMcKQtbcX0=';
const LESSONS = {
  '24-1': {id: 'tunnels-1', wrongGuess: 'B', right: 'C', run: /IP 203\.0\.113\.2 > 198\.51\.100\.2: GREv0, length 88: IP 10\.0\.1\.10 > 10\.0\.2\.20: ICMP echo request/, again: true,
    tryIt: [['pc', 'traceroute -n 10.0.2.20', /\n 1  10\.0\.1\.1 [^\n]*\n 2  10\.0\.2\.1 [^\n]*\n 3  10\.0\.2\.20 /], ['isp', 'ip route', /# ip route\n198\.51\.100\.0\/24 [^\n]*\n203\.0\.113\.0\/24 [^\n]*\n$/], ['r1', 'ip tunnel show', /\ntun1: gre\/ip remote 198\.51\.100\.2 local 203\.0\.113\.2 ttl 64\s*\n/]],
    look: [['r1', 'tcpdump -n -i eth1 -c 6 ip', /ICMP host 198\.51\.100\.50 unreachable/], ['r1', 'ip tunnel show', /gre7: gre\/ip remote 198\.51\.100\.50 local 203\.0\.113\.7 ttl 64/], ['r2', 'ip tunnel show', /gre7: gre\/ip remote 203\.0\.113\.7 local 198\.51\.100\.80 ttl 64/]],
    untouched: /Which address does it name/, wrong: [['r1', 'ip link set gre7 down', NONE]], wrongHint: /has no tunnel gre7 that is on/, reset: true,
    fix: [['r1', 'ip link set gre7 type gre remote 198.51.100.80', NONE], ['pc', 'ping -c 5 10.7.2.20', /ttl=62 /]]},
  '24-2': {id: 'tunnels-2', wrongGuess: 'A', right: 'B', run: /IP 203\.0\.113\.2\.51820 > 198\.51\.100\.2\.51820: UDP, length \d+/, again: true,
    tryIt: [['r1', 'wg show', /peer: eviuLM04IIWQDfL\/A41gp6RAhe9gCBEclWPBtVepOWg=\n  endpoint: 198\.51\.100\.2:51820\n  allowed ips: 10\.0\.2\.0\/24\n  latest handshake: /], ['r1', 'tcpdump -n -i wg0 -c 2', /IP 10\.0\.1\.10 > 10\.0\.2\.20: ICMP echo request/], ['r2', 'wg show', /peer: dWg2k6qm4GFcckFc0jiIUsMzvij92uBnHWl0\/sR8ZwY=/]],
    look: [['pc', 'ping -c 1 10.7.2.20', /ttl=62 /], ['pc', 'ping -c 1 10.7.3.30', /From 10\.7\.1\.1 icmp_seq=1 Destination Host Unreachable/], ['r1', 'ip route', /10\.7\.3\.0\/24 dev wg0/], ['r1', 'wg show', /allowed ips: 10\.7\.2\.0\/24\n/]],
    untouched: /which peer may have the address 10\.7\.3\.30/, wrong: [['r1', `${ARCHIVE} allowed-ips 10.7.3.0/24`, NONE]], wrongHint: /store replies now, and the server does not any more/,
    fix: [['r1', `${ARCHIVE} allowed-ips 10.7.2.0/24,10.7.3.0/24`, NONE], ['pc', 'ping -c 1 10.7.3.30', /ttl=62 /]]},
  '24-3': {id: 'tunnels-3', wrongGuess: 'B', right: 'A', run: /bytes? packets\n 1  10\.0\.5\.20 [^\n]*\n$/, again: true,
    tryIt: [['r1', 'tcpdump -n -c 1 udp', /VXLAN, flags \[I\] \(0x08\), vni 7\s*\n(IP|ARP)/], ['pc', 'ip neigh', /10\.0\.5\.20 dev eth0 lladdr 02:00:00:00:00:14 /], ['printer', 'ip link', /link\/ether 02:00:00:00:00:14 /], ['sw1', 'bridge link', /mtu 1500 master br0 state forwarding[^\n]*\n\d+: vxlan7: [^\n]* mtu 1450 master br0 state forwarding/]],
    look: [['pc', 'ping -c 1 -M do -s 1472 10.7.5.80', / 0 received/], ['sw1', 'ip link', /vxlan20: [^\n]* mtu 1450 /], ['pc', 'wget -qO - 10.7.5.80', /Welcome to the library\./]],
    untouched: /Which two hosts can send packets that are larger/, wrong: [['web', 'ip link set eth0 mtu 1450', NONE], ['pc', 'wget -qO - 10.7.5.80/shelves.txt', /This is the last shelf\./]], wrongHint: /eth0 on the pc still has an MTU above 1450/,
    fix: [['pc', 'ip link set eth0 mtu 1450', NONE], ['pc', 'ping -c 1 -s 3000 10.7.5.80', /3008 bytes from 10\.7\.5\.80/]]},
  '24-4': {id: 'tunnels-4', wrongGuess: 'A', right: 'B', run: /^pc# [^\n]*\nThis page is on gate\.\n/, again: true,
    tryIt: [['pc', 'wget -qO - 127.0.0.1', /\nThis page is on the pc\.\n/], ['pc', 'pgrep -a ssh', /\d+ ssh -f -N -L 8080:localhost:80 gate\n/], ['pc', 'pkill ssh', NONE], ['pc', HERE, /Connection refused/], ['pc', `${TUNNEL}localhost:80 gate`, NONE],
      // A terminal on gate would take the next command.
      ['pc', 'ssh gate', NONE], ['pc', 'hostname', /# hostname\npc\n$/]],
    look: [['pc', HERE, /\nwget: error getting response(: Connection reset by peer)?\n/], ['pc', 'pgrep -a ssh', /-L 8080:localhost:80 gate\n/], ['pc', `${TUNNEL}10.7.2.80:80 gate`, /\[127\.0\.0\.1\]:8080: Address already in use\n[^\n]*\nCould not request local forwarding\./]],
    untouched: /what is localhost there/, wrong: [['pc', 'pkill ssh', NONE]], wrongHint: /No forward runs on the pc now/,
    fix: [['pc', `${TUNNEL}10.7.2.80:80 gate`, NONE], ['pc', HERE, /Rota: Monday is Ama's shift\./]]},
  '24-task': {id: 'tunnels-task', task: true, look: [['r2', 'wg show', NONE], ['r1', 'wg show', /public key: lJ6xK869rVLW70Elc6ng\/6UMM\+AqrHjuhkMcKQtbcX0=/]], untouched: /r2 has no WireGuard interface yet/,
    wrong: [['r2', 'ip link add wg0 type wireguard', NONE], ['r2', 'wg set wg0 private-key /etc/wireguard/private.key', NONE], ['r2', `${HILL} endpoint 203.0.113.7:51820 allowed-ips 0.0.0.0/0`, NONE]], wrongHint: /may have addresses that are not on the hill/,
    fix: [['r2', `${HILL} allowed-ips 10.7.1.0/24`, NONE], ['r2', 'ip link set wg0 up', NONE], ['r2', 'ip route add 10.7.1.0/24 dev wg0', NONE], ['pc', 'wget -qO - 10.7.1.80', /Milk today: 412 litres\./]],
    after: [['r2', `${HILL} persistent-keepalive 25`, NONE], ['r2', 'wg show', /persistent keepalive: every 25 seconds/]]},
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
    await page.waitForFunction(() => /running: the network to finish/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  if (L.task) check(/^Right: persistent-keepalive/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: persistent-keepalive\./, LOOK = /look at the command set/;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['keepalive', /^Almost/], ['persistent keepalive', /^Almost/], ['persistent', /^Almost/], ['endpoint', /says where r1 is/], ['allowed-ips', /sends nothing by itself/], ['fwmark', /sends nothing by itself/], ['every', LOOK], ['/'.repeat(30) + ' x', LOOK],
    ['persistent-keepalive', RIGHT], ['Persistent-Keepalive', RIGHT], ['PersistentKeepalive', RIGHT], ['PersistentKeepalive = 25', RIGHT], ['persistent-keepalive 25', RIGHT], ['persistent-keepalive <interval seconds>', RIGHT], ['[persistent-keepalive <interval seconds>]', RIGHT], ['persistent-keepalive 25 seconds', RIGHT], ['persistent-keepalive off', RIGHT], ['the word is persistent-keepalive', RIGHT], ['persistent\u2011keepalive', RIGHT], ['\u201cpersistent-keepalive\u201d', RIGHT], ['the word persistent-keepalive.', RIGHT],
    [`${HILL} persistent-keepalive 25`, RIGHT], [`r2# ${HILL} endpoint 203.0.113.7:51820 persistent-keepalive 25 allowed-ips 10.7.1.0/24`, RIGHT], ['persistent-keepalive', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === 'persistent keepalive') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'persistent') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the word, and no page of the chapter gives it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the word shows.
  const context = await browser.newContext(), page = await context.newPage();
  for (const name of Object.keys(LESSONS)) {
    await page.goto(`${BASE}lessons/${name}/`);
    if (/keep-?alive/i.test(await page.locator('main').textContent())) throw new Error(`the page of ${name} shows the word that the learner has to find`);
  }
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  for (const [command, words] of [['ssh', /-L \[?bind_address:\]?port:host:hostport/], ['wg', /The use of persistent-keepalive is optional[^]*how often to send an authenticated empty packet to the peer/]]) {
    await page.fill('#term-fix input', `man ${command}`);
    await page.press('#term-fix input', 'Enter');
    await page.waitForFunction(name => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector(`#manuals-dialog article[data-page^="${name}"]`), command);
    const entry = await page.evaluate(name => document.querySelector(`#manuals-dialog article[data-page^="${name}"]`).textContent.replace(/\s+/g, ' '), command);
    if (!words.test(entry)) throw new Error(`the manual page of ${command} does not have what the lesson says`);
    await page.keyboard.press('Escape');
    log.push(`  ok man ${command} opens the page with what the chapter needs`);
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
    const jobs = [...only.map(name => () => lesson(context, name, label, log)), ...(names.length ? [] : [() => manual(browser, log)])];
    // Each page is a whole machine: two at a time.
    await Promise.all([0, 1].map(async () => {
      for (let job; (job = jobs.shift());) await job().catch(error => { failed++; log.push('  FAILED ' + error.message); });
    }));
    if (!names.length && !failed) {
      const page = await context.newPage();
      await page.goto(BASE);
      const state = await page.locator('[data-chapter="tunnels"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 24`); } else log.push('  ok the home page shows chapter 24 as done');
      await page.goto(BASE + 'chapters/tunnels/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter24.png`), fullPage: true});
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
