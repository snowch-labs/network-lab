// The lessons and the task of chapter 8 end to end in a real browser, with the real hosts:
//
//   node tests/chapter8-browser.cjs .work/web [8-1 8-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8168, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const FILE = '/etc/dnsmasq.d/office.conf', ZONE = '/etc/unbound/names.zone', LEASE = /\nDHCPACK of 10\.[\d.]+\.1\d\d from 10\.[\d.]+\.[12]\nbound to /;
const www = (seconds, address) => new RegExp(`\\nwww\\.shop\\.test\\.\\s+${seconds}\\s+IN\\s+A\\s+${address.replace(/\./g, '\\.')}\\n`);
const LESSONS = {
  '8-1': {id: 'dhcp-dns-1', wrongGuess: 'A', right: 'B', run: /\nDHCPDISCOVER on eth0 to 255\.255\.255\.255 port 67 [^]*\nDHCPACK of 10\.0\.1\.100 from 10\.0\.1\.2\n/, again: true, shows: '255\\.255\\.255\\.255',
    tryIt: [['pc', 'ip addr show dev eth0', /dynamic eth0\n +valid_lft 3\d{3}sec/], ['pc', 'dhclient -r eth0'], ['pc', 'dhclient -v eth0', LEASE]],
    look: [['pc-2', 'dhclient -v eth0', /No DHCPOFFERS received\./], ['r1', 'pgrep -a dnsmasq', /\d+ dnsmasq/], ['pc-2', 'dhclient -r eth0']],
    untouched: /which other host is on net2/, wrong: [['r2', 'dnsmasq']], wrongHint: /runs now, but pc-2 has no address yet/,
    fix: [['r2', 'pgrep -a dnsmasq', /\d+ dnsmasq/], ['pc-2', 'dhclient -v eth0', LEASE], ['pc-2', 'ping -c 1 10.7.1.1', /1 received/]]},
  '8-2': {id: 'dhcp-dns-2', wrongGuess: 'C', right: 'B', run: /default via 10\.0\.1\.1 dev eth0 *\n10\.0\.1\.0\/24 dev eth0 proto kernel/, again: true,
    tryIt: [['pc', 'cat /var/lib/dhcp/dhclient.leases', /option routers 10\.0\.1\.1;/], ['server', `cat ${FILE}`, /option:router,10\.0\.1\.1\n/], ['pc', 'ping -c 1 10.0.3.10', /ttl=63 /]],
    look: [['pc-1', 'ip route', /default via 10\.7\.1\.2 /], ['server', `cat ${FILE}`, /option:router,10\.7\.1\.2\n/], ['pc-1', 'ping -c 1 -W 2 10.7.3.10', /0 received/]],
    untouched: /look at the line with router in its file/, wrong: [['server', `sed -i s/10.7.1.2/10.7.1.1/ ${FILE}`]], wrongHint: /program still has the old settings/,
    fix: [['server', 'pkill dnsmasq'], ['server', 'dnsmasq'], ...['pc-1', 'pc-2'].flatMap(pc => [[pc, 'dhclient -r eth0'], [pc, 'dhclient -v eth0', LEASE], [pc, 'ping -c 1 10.7.3.10', /1 received/]])]},
  '8-3': {id: 'dhcp-dns-3', wrongGuess: 'B', right: 'C', run: www(300, '10.0.3.10'), again: true, shows: '10\\.0\\.1\\.2#53',
    tryIt: [['pc', 'ping -c 1 www.shop.test', /PING www\.shop\.test \(10\.0\.3\.10\)/], ['pc', 'dig nosuch.shop.test', /status: NXDOMAIN/], ['server', `cat ${FILE}`, /host-record=mail\.shop\.test/]],
    look: [['pc-1', 'ping -c 1 www.shop.test', /Temporary failure in name resolution/], ['pc-1', 'cat /etc/resolv.conf', /nameserver 10\.7\.1\.1\n/], ['pc-2', 'cat /etc/resolv.conf', /nameserver 10\.7\.1\.53\n/]],
    untouched: /Whose address does pc-1 have/, wrong: [['pc-1', 'echo 10.7.1.53 > /etc/resolv.conf']], wrongHint: /no line that Linux understands/,
    fix: [['pc-1', 'echo nameserver 10.7.1.53 > /etc/resolv.conf'], ['pc-1', 'ping -c 1 www.shop.test', /1 received/]]},
  '8-4': {id: 'dhcp-dns-4', wrongGuess: 'A', right: 'B', run: /\nshop\.test\.\s+3600\s+IN\s+NS\s+ns\.shop\.test\.\n/, again: true, shows: 'ns\\.shop\\.test\\.(?=\\n)',
    tryIt: [['pc', 'dig @10.0.1.20 www.shop.test', /flags: qr aa rd;/], ['pc', 'dig +trace www.shop.test', www(300, '10.0.3.10')], ['top', `cat ${ZONE}`, /ns\.shop\.test\. +3600 +IN A +10\.0\.1\.20/]],
    look: [['pc', 'dig www.shop.test', /status: SERVFAIL/], ['pc', 'dig @10.7.1.5 www.shop.test', /ns\.shop\.test\.\s+3600\s+IN\s+A\s+10\.7\.1\.21\n/]],
    untouched: /read the additional section/, wrong: [['top', `sed -i s/10.7.1.21/10.7.1.20/ ${ZONE}`]], wrongHint: /program still has the old one/,
    fix: [['top', 'pkill unbound'], ['top', 'unbound'], ['pc', 'dig @10.7.1.5 www.shop.test', /10\.7\.1\.20\n/]]},
  '8-5': {id: 'dhcp-dns-5', wrongGuess: 'A', right: 'B', run: www('8\\d{4}', '10.0.1.80'), putBack: true, shows: '10\\.0\\.1\\.80',
    tryIt: [['pc', 'dig www.shop.test', www('86[0-3]\\d\\d', '10.0.1.80')], ['pc', 'dig @10.0.1.20 www.shop.test', www(86400, '10.0.1.90')], ['resolver', 'pkill unbound'], ['resolver', 'unbound'], ['pc', 'dig www.shop.test', www(86400, '10.0.1.90')]],
    look: [['pc-2', 'dig www.shop.test', www('8\\d{4}', '10.7.1.80')], ['pc-1', 'dig www.shop.test', www('8\\d{4}', '10.7.1.90')], ['dns-2', 'pkill unbound']],
    untouched: /which host has this address/, wrong: [['pc-2', 'echo nameserver 10.7.1.53 > /etc/resolv.conf']], wrongHint: /still gives the old address to every other host/,
    fix: [['pc-2', 'echo nameserver 10.7.1.54 > /etc/resolv.conf'], ['dns-2', 'pkill dnsmasq'], ['dns-2', 'dnsmasq'], ['pc-2', 'ping -c 1 www.shop.test', /1 received/]]},
  '8-task': {id: 'dhcp-dns-task', task: true, look: [['server', `cat ${FILE}`, /dhcp-range=FIRST,LAST,1h/], ['server', 'dnsmasq', /at line 1 of /], ['pc-1', 'ip addr show dev eth0', /^(?![^]*inet )/]], untouched: /still a gap in the server's file/,
    wrong: [['FIRST', '10.7.1.100'], ['LAST', '10.7.1.199'], ['GATEWAY', '10.7.1.2'], ['RESOLVER', '10.7.1.2'], ['WEB', '10.7.3.10']].map(([gap, address]) => ['server', `sed -i s/${gap}/${address}/ ${FILE}`]), wrongHint: /does not have the address of the router/,
    fix: [['server', `sed -i s/router,10.7.1.2/router,10.7.1.1/ ${FILE}`], ['server', 'dnsmasq'], ...['pc-1', 'pc-2'].flatMap(pc => [[pc, 'dhclient -v eth0', LEASE], [pc, 'ping -c 1 www.shop.test', /1 received/]])],
    after: [['pc-1', 'dig -x 10.7.3.10', /in-addr\.arpa\.\s+\d+\s+IN\s+PTR\s+www\.shop\.test\./]]},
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
    // The answer to the question shows whole, without a scroll inside the output, down or sideways.
    if (L.shows) check(await page.evaluate(want => {
      const box = document.querySelector('[data-output]'), text = box.lastChild, found = text.data.match(new RegExp(want)), range = document.createRange();
      if (!found) return false;
      range.setStart(text, found.index);
      range.setEnd(text, found.index + found[0].length);
      const at = range.getBoundingClientRect(), room = box.getBoundingClientRect();
      return at.bottom <= room.bottom && at.right <= room.right;
    }, L.shows), 'the answer shows whole without a scroll inside the output');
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
      // Try it cleared what the resolver kept. The next run says so, and the page offers the network as the lesson gave it.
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
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong option gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -x\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['x', /with one dash in front/], ['dig x', /with one dash in front/], ['--x', /with one dash in front/], ['minus x', /with one dash in front/], ['-x or -t', /^Almost.*Type it alone/], ['+trace', /the way from the top/], ['-t PTR', /a shorter way/], ['ptr', /a shorter way/], ['-b', /how dig sends/], ['@10.7.1.2', /names the server that dig asks/], ['the option -x', /^Almost.*Type it alone/], ['nslookup', /reverse lookups/], ['-xyz', /reverse lookups/],
    ['-X', RIGHT], ['"-x"', RIGHT], ['\u2018-x\u2019', RIGHT], ['\u2013x', RIGHT], ['\u2011x', RIGHT], ['`-x`', RIGHT], ['-x10.7.3.10', RIGHT], ['-x.', RIGHT], ['-x addr', RIGHT], ['dig -x', RIGHT], ['dig @10.7.1.2 -x 10.7.3.10', RIGHT], ['dig +short -x 10.7.3.10', RIGHT], ['-x', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the option ${typed} gets its own reply`);
  }
}

// The manual page that the task names has the option, and the task's page does not give away either answer.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/8-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/(^|\s)-x\b|reverse/i.test(shown)) throw new Error('the task shows the option that the learner has to find');
  await page.fill('#term-fix input', 'man dig');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="dig"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="dig"]').textContent.replace(/\s+/g, ' '));
  if (!/-x addr This option sets simplified reverse lookups, for mapping addresses to names\./.test(entry)) throw new Error('the manual page of dig does not have the answer');
  log.push('  ok man dig opens the page with the option of the task');
  await context.close();
}

// After chapter 7 the course goes on with 8.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 7) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 8\.1/.test(next)) throw new Error(`after chapter 7 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 7 the home page goes on with ${next}`);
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
      const state = await page.locator('[data-chapter="dhcp-dns"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 8`); } else log.push('  ok the home page shows chapter 8 as done');
      await page.goto(BASE + 'chapters/dhcp-dns/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter8.png`), fullPage: true});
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
