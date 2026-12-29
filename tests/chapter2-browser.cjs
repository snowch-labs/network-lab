// The lessons and the task of chapter 2 end to end in a real browser, with the real hosts:
//
//   node tests/chapter2-browser.cjs .work/web [2-1 2-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, a command in the example's
// terminal, then on the network to fix the example's commands and a Check that still fails, a wrong
// answer with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also
// has its four letters. Then the searches in the manual that 2.1, 2.3 and the task ask for, and the home
// and chapter pages. Screenshots go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8160, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const MAC = '([0-9a-f]{2}:){5}[0-9a-f]{2}', re = (text, flags) => new RegExp(text.replace(/MAC/g, MAC), flags);
// Steps in a terminal: [host, command, what its output must show].
const LESSONS = {
  '2-1': {id: 'ethernet-arp-1', wrongGuess: 'A', right: 'B', run: /PING 10\.0\.1\.20(?![^]*icmp_seq)[^]*3 packets transmitted, 3 received/,
    tryIt: ['pc-a', 'ping -w 3 10.0.1.20', /packets transmitted/], look: [['laptop', 'ping -q -c 3 10.0.6.20', /3 received/], ['printer', 'ip addr', /10\.0\.6\.77/]],
    untouched: /Search the page for delete/, wrong: [['printer', 'ip addr del 10.0.6.20/24 dev eth0']], wrongHint: /The printer has lost 10\.0\.6\.20/, reset: true,
    fix: [['printer', 'ip address delete 10.0.6.77/24 dev eth0']]},
  '2-2': {id: 'ethernet-arp-2', wrongGuess: 'A', right: 'C', run: re('MAC > MAC, ethertype IPv4 [^\\n]* 10\\.0\\.1\\.10 > 10\\.0\\.1\\.20: ICMP echo request'),
    tryIt: ['pc-b', 'ip link', /link\/ether/], look: [['laptop', 'tcpdump -e -n -c 2 icmp', re('MAC > MAC[^\\n]* 10\\.0\\.7\\.99 > 10\\.0\\.7\\.10: ICMP echo request')], ['scanner', 'ip link', /link\/ether/]],
    untouched: /the first hardware address is the sender's/, wrong: [['camera', 'ip link set eth0 down']], wrongHint: /A host that did not send the pings is off/,
    fix: [['camera', 'ip link set eth0 up'], ['scanner', 'ip link set eth0 down']]},
  '2-3': {id: 'ethernet-arp-3', wrongGuess: 'A', right: 'C', run: re('MAC > ff:ff:ff:ff:ff:ff, ethertype ARP [^\\n]*who-has 10\\.0\\.1\\.20'),
    tryIt: ['pc-a', 'ip neigh', re('10\\.0\\.1\\.20 dev eth0 lladdr MAC')], look: [['laptop', 'ip neigh', /10\.0\.8\.20 dev eth0 lladdr 02:00:00:00:00:77 PERMANENT/], ['laptop', 'ping -c 1 10.0.8.20', /0 received/]],
    untouched: /The laptop still has the old entry/, wrong: [['printer', 'ip addr add 10.0.8.21/24 dev eth0']], wrongHint: /An IP address changed/, reset: true,
    fix: [['laptop', 'ip neigh del 10.0.8.20 dev eth0'], ['laptop', 'ping -c 1 10.0.8.20', /1 received/]]},
  '2-4': {id: 'ethernet-arp-4', wrongGuess: 'B', right: 'A', run: /ARP, Request[^\n]*\n[^\n]*ARP, Reply[^\n]*\n[^\n]*echo request[^\n]*\n[^\n]*echo reply/,
    tryIt: ['pc-b', 'tcpdump -e -n -c 4 arp or icmp', /ff:ff:ff:ff:ff:ff[^]*echo reply/], look: [['laptop', 'tcpdump -n -c 4 icmp', /^(?![^]*echo reply)[^]*echo request/], ['printer', 'tcpdump -e -n -c 2 icmp', /echo reply/]],
    untouched: /Does the reply go back to the same one/, wrong: [['laptop', 'ip neigh del 10.0.9.20 dev eth0']], wrongHint: /Does the reply go back to the same one/, later: /look at the printer's own list/,
    fix: [['printer', 'ip neigh del 10.0.9.10 dev eth0'], ['laptop', 'ping -c 1 10.0.9.20', /1 received/]]},
  '2-5': {id: 'ethernet-arp-5', wrongGuess: 'C', right: 'B', run: re('Request who-has 10\\.0\\.1\\.20 [^\\n]*\\n[^\\n]*is-at MAC[^\\n]*\\n[^\\n]*is-at MAC'),
    tryIt: ['pc-a', 'ip neigh', re('10\\.0\\.1\\.20 dev eth0 lladdr MAC')], look: [['laptop', 'tcpdump -n -c 3 arp', /Request[^\n]*\n[^\n]*Reply[^\n]*\n[^\n]*Reply/], ['scanner', 'ip link', /link\/ether/]],
    untouched: /The printer and another host both have 10\.0\.10\.20/, wrong: [['scanner', 'ip link set eth0 down']], wrongHint: /The scanner's eth0 is off, and it has to be on/,
    fix: [['scanner', 'ip link set eth0 up'], ['scanner', 'ip addr del 10.0.10.20/24 dev eth0'], ['scanner', 'ip addr add 10.0.10.40/24 dev eth0']]},
  '2-task': {id: 'ethernet-arp-task', task: true, look: [['till', 'tcpdump -n -c 4 arp or icmp', /echo reply/]], untouched: /The till has no file/,
    wrong: [['till', 'tcpdump -c 2 -w /tmp/ping.pcap icmp']], wrongHint: /The ping is there, but ARP is not/,
    fix: [['till', 'tcpdump -c 4 -w /tmp/ping.pcap arp or icmp', /4 packets captured/], ['till', 'tcpdump -n -r /tmp/ping.pcap', /Request[^]*Reply[^]*echo request[^]*echo reply/]]},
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
  const fits = async part => check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${part}: no sideways scroll of the page`);
  // Runs a command in a terminal and waits for its end.
  async function run(term, [host, command, want]) {
    await page.click(`${term} .term-tabs button[data-host=${host}]`);
    check((await text(`${term} .term-prompt span`)) === host, `the prompt names ${host}`);
    // The same command, or one that begins with it, can stand there from an earlier step: wait for one more whole line of it.
    const line = `${host}# ${command}\n`, before = (await text(`${term} .term-out`)).split(line).length;
    await page.fill(`${term} input`, command);
    await page.press(`${term} input`, 'Enter');
    await page.waitForFunction(([selector, line, before]) => {
      const box = document.querySelector(selector);
      return box.querySelector('[data-term-stop]').hidden && box.querySelector('.term-out').textContent.split(line).length > before;
    }, [term, line, before], {timeout: 2 * MINUTE});
    const out = await text(`${term} .term-out`), last = out.slice(out.lastIndexOf(line));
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
    // pc-a empties its list before each ping, so the list can be empty for a moment. The lesson says so;
    // look again only then, and only for that command.
    const [host, command, want] = L.tryIt;
    let seen = await run('#term-example', [host, command]);
    for (let i = 0; command === 'ip neigh' && seen.trim() === `${host}# ip neigh` && i < 5; i++) {
      await page.click('#term-example .term-clear');   // so that the wait cannot take the old line for the new one
      seen = await run('#term-example', [host, command]);
    }
    check(want.test(seen), `on ${host}, ${command} prints what the lesson says`);
    await shot('3-why');
    await fits('step 3');
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network to watch/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  // The example's commands, on the network to fix, do not mend it.
  for (const step of L.look) await run('#term-fix', step);
  await press(L.untouched, 'the first Check fails with the hint for an untouched network');
  for (const step of L.wrong) await run('#term-fix', step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  if (L.reset) {
    await page.click('[data-reset-network]');
    await page.waitForFunction(() => /The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: 2 * MINUTE});
  }
  if (L.later) {
    check(await page.locator('[data-fix-feedback] summary').count() === 0, 'two wrong checks do not offer the answer');
    await press(L.later, 'the third wrong check has a closer hint');
    check((await text('[data-fix-feedback] summary')) === 'Show the answer', 'the third wrong check offers the answer');
  }
  if (!L.reset) await shot('4-hint');
  for (const step of L.fix) await run('#term-fix', step);
  await press(L.task ? /^Right\. Part 1 is done/ : /^Fixed\./, 'the Check passes after the fix');
  if (L.task) await letters(page, check);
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

// The task's second part: wrong letters get their own reply, and the right ones finish the task.
async function letters(page, check) {
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['BCED', /C did not happen/], ['deba', /The ping cannot be first/], ['bed', /Type four different letters/], ['EBDA', /Not in this order/], ['deab,', /The ping cannot be first/], ['B, E, D, A.', /Right: B, E, D, A/]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the letters ${typed} get their own reply`);
  }
}

// The searches that the lessons ask for find what they say, in the page and in every page.
async function manual(context, log) {
  const page = await context.newPage();
  await page.goto(BASE + 'lessons/2-1/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  await page.click('#step-3');
  for (const [command, words, near] of [['man ping', 'seconds', /-w deadline/], ['man ip-address', 'delete', /delete protocol address/], ['man ip-neighbour', 'stale', /valid but suspicious/],
    ['man tcpdump', 'file', /Write the raw packets to file/], ['man tcpdump', 'save', /-w flag, which causes it to save/]]) {
    await page.keyboard.press('Escape');
    await page.fill('#term-example input', command);
    await page.press('#term-example input', 'Enter');
    const id = command.slice(4);
    await page.waitForFunction(id => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector(`#manuals-dialog article[data-page^="${id}"]`), id);
    await page.fill('#manuals-dialog [data-manual-find] input', words);
    await page.press('#manuals-dialog [data-manual-find] input', 'Enter');
    await page.waitForFunction(() => /^1 of \d+$/.test(document.querySelector('#manuals-dialog [data-manual-found]').textContent));
    const around = await page.evaluate(() => [...document.querySelectorAll('#manuals-dialog mark.manual-hit')].map(hit => {
      const block = hit.closest('h2, h3, dd, p, .Bd-indent') ?? hit.parentElement;
      return `${block.previousElementSibling?.textContent ?? ''} ${block.textContent}`.replace(/\s+/g, ' ');
    }).join('\n'));
    if (!near.test(around)) throw new Error(`${command}: "${words}" does not lead to ${near}: ${around.slice(0, 600)}`);
    log.push(`  ok ${command}: "${words}" leads to the right place`);
  }
  await page.fill('#manuals-dialog input[id$="-search"]', 'delete address');
  await page.waitForFunction(() => /ip-address/.test(document.querySelector('#manuals-dialog .manual-results-list')?.textContent ?? ''));
  log.push('  ok Search all manual pages finds ip-address');
  // 2.1's page does not name the command to find.
  await page.keyboard.press('Escape');
  await page.click('#step-4');
  if (/ip addr(ess)? del/.test(await page.locator('main').textContent())) throw new Error('2.1 names the command that the learner has to find');
  log.push('  ok 2.1 does not name the command to find');
  await page.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  for (const label of runs.length ? runs : ['390-light', '1200-dark']) {
    const [width, theme] = label.split('-'), log = [label];
    const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme});
    const jobs = [...only.map(name => () => lesson(context, name, label, log)), ...(names.length ? [] : [() => manual(context, log)])];
    // Each page is a whole machine: two at a time.
    await Promise.all([0, 1].map(async () => {
      for (let job; (job = jobs.shift());) await job().catch(error => { failed++; log.push('  FAILED ' + error.message); });
    }));
    if (!names.length && !failed) {
      const page = await context.newPage();
      await page.goto(BASE);
      const state = await page.locator('[data-chapter="ethernet-arp"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 2`); } else log.push('  ok the home page shows chapter 2 as done');
      await page.goto(BASE + 'chapters/ethernet-arp/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter2.png`), fullPage: true});
      if (done !== 6) { failed++; log.push(`  FAILED the chapter page shows ${done} of 6 done`); } else log.push('  ok the chapter page shows all six done');
    }
    await context.close();
    console.log(log.join('\n'));
  }
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
