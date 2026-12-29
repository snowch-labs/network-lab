// The project "A home router from nothing" end to end in a real browser, with the real hosts:
//
//   node tests/home-router-browser.cjs .work/web [390-light 1200-dark ...]
//
// All five steps on one network: at the start of each step its Check fails, wrong answers get their own hints, and the
// fix passes. On the way: closed hints, the answer after three wrong Checks, a reload in the middle of a step, Reset network after a
// step has passed, the manual page that step 2 asks for, and what the neighbour gets before and after the last step. Then the
// home page: the project's row, and that Continue never leads to it. Screenshots go to $SHOTS (default .work/shots). With SLOW=3 the
// browser's processor runs at a third of its speed. Needs what lesson-browser.cjs needs. The widths run side by side, each with a
// machine of its own.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8208, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000, SLOW = +process.env.SLOW || 1;
const PAGE = BASE + 'projects/home-router/', KEY = 'network-lab:lesson:rebuild-1-project', TERM = '#term-project';
const runs = wanted.length ? wanted : ['390-light', '1200-dark'];

async function project(browser, label, log) {
  const [width, theme] = label.split('-');
  const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme}), page = await context.newPage(), errors = [];
  if (SLOW > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: SLOW});
  const check = (condition, message) => { if (!condition) throw new Error(message); log.push(`  ok ${message}`); };
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('dialog', dialog => dialog.accept());
  const text = selector => page.locator(selector).first().textContent();
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-home-router-${part}.png`), fullPage: true});
  const running = step => page.waitForFunction(step => document.querySelector('[data-machine-text]').textContent === `The hosts are running: the house at step ${step}.`, step, {timeout: 4 * MINUTE});
  const fits = async part => {
    const cut = await page.evaluate(() => [...document.querySelectorAll('main .code-block, main .table-box')].filter(box => box.offsetParent && box.scrollWidth > box.clientWidth + 1).map(box => box.textContent));
    check(!cut.length && !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${part}: every command shows whole, and the page does not scroll sideways${cut.length ? ': ' + cut.join(' | ') : ''}`);
  };
  // Runs a command on a host, and waits for its end.
  async function run(host, command, want) {
    await page.click(`${TERM} .term-tabs button[data-host=${host}]`);
    const line = `${host}# ${command}\n`, before = (await text(`${TERM} .term-out`)).split(line).length;
    await page.fill(`${TERM} input`, command);
    await page.press(`${TERM} input`, 'Enter');
    await page.waitForFunction(([selector, line, before]) => {
      const box = document.querySelector(selector);
      return box.querySelector('[data-term-stop]').hidden && box.querySelector('.term-out').textContent.split(line).length > before;
    }, [TERM, line, before], {timeout: 3 * MINUTE});
    const out = await text(`${TERM} .term-out`), last = out.slice(out.lastIndexOf(line));
    if (want) {
      const right = want.test(last);
      check(right, `on ${host}, ${command} prints what the project says${right ? '' : ', and not this: ' + JSON.stringify(last.length > 1200 ? last.slice(0, 600) + ' … ' + last.slice(-600) : last)}`);
    }
    return last;
  }
  async function press(want, message) {
    await page.click('[data-check]');
    await page.waitForFunction(() => /^(Step|The check)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 4 * MINUTE});
    const said = (await text('[data-fix-feedback]')).replace(/\s+/g, ' ');
    check(want.test(said), `${message}: ${said.slice(0, 150)}`);
  }
  // The step passes, its mark and the record say so, and the next step opens on the same network.
  // before: what the learner does after the step has passed, and before going on.
  async function pass(step, before = () => {}) {
    await press(new RegExp(`^Step ${step} is done\\.`), `step ${step}: the Check passes`);
    check(await page.locator(`[data-step="${step}"].is-done`).count() === 1, `step ${step} has a tick`);
    check(JSON.parse(await page.evaluate(key => localStorage.getItem(key), KEY)).stage === step, `the browser keeps that step ${step} is done`);
    await shot(`${step}-done`);
    if (step === 5) return;
    check(await page.locator('[data-check]').isHidden() && await page.evaluate(() => document.activeElement.matches('[data-next]')), 'the way on takes the place of Check, and the focus');
    await before();
    await page.click('[data-next]');
    check(await page.locator(`[data-step="${step + 1}"] ${TERM}`).isVisible(), `the terminal stands in step ${step + 1}`);
    await running(step + 1);
    await fits(`step ${step + 1}`);
    await shot(`${step + 1}-start`);
  }

  async function reset(step) {
    await page.click('[data-reset-network]');
    await page.waitForFunction(step => document.querySelector('#term-project .term-out').textContent === `The house was built again as it was at the start of step ${step}.`, step, {timeout: 4 * MINUTE});
  }

  // Asks for an address again, as lesson 8.2 does. The program ends when it has one.
  async function askAgain(host, want) {
    await run(host, 'dhclient -r eth0');
    await run(host, 'dhclient -v eth0', want);
  }
  async function restart() {
    await run('router', 'pkill dnsmasq');
    await run('router', 'dnsmasq');
  }
  const FILE = '/etc/dnsmasq.d/home.conf', RANGE = 'dhcp-range=192.168.8.100,192.168.8.199,1h', PRINTER = 'dhcp-host=5a:10:00:00:00:20,192.168.8.20';

  await page.goto(PAGE);
  await page.waitForTimeout(1000);
  check(!errors.length, `the page starts without script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  check(await page.evaluate(() => scrollY) === 0, 'a first visit begins with the introduction');
  await running(1);
  await fits('step 1');
  await shot('1-start');
  check(!/dhcp-host|ip_forward|masquerade|established|sysctl -w/.test(await page.locator('main').evaluate(node => node.textContent)), 'the page gives no answer away, also not in the closed hints');
  check(await page.locator('.step-more[open]').count() === 0, 'every hint is closed at first');
  for (const n of [2, 3, 4, 5]) {
    await page.click(`#step-${n}`);
    await fits(`step ${n}, read before its time`);
  }
  check(await page.locator('[data-step="5"] [data-later]').isVisible() && await page.locator(TERM).isHidden(), 'step 5 can be read before, without the terminal');
  await page.click('#step-1');

  // Step 1
  await press(/not done yet\. ?eth0 does not have the router's address in the house yet/, 'step 1: nothing is set up');
  await run('router', 'ip addr add 203.0.113.20/24 dev eth0');
  await press(/An address is on the wrong side/, 'step 1: the address of the line in the house');
  check(await page.locator('.lesson-try').count() === 0, 'no answer after two wrong Checks');
  await run('router', 'ip addr del 203.0.113.20/24 dev eth0');
  await run('router', 'ip addr add 192.168.8.1/24 dev eth0');
  await run('router', 'ip addr add 203.0.113.20/24 dev eth1');
  await press(/does not go to the provider's router yet/, 'step 1: no default route');
  check(await page.locator('.lesson-try').count() === 1, 'the answer is there after three wrong Checks');
  await page.click('.lesson-try summary');
  await fits('the answer of step 1');
  await run('router', 'ip route add default via 203.0.113.1');
  await run('router', 'ping -c 1 198.51.100.80', /1 received/);
  await press(/keeps packets that are for others/, 'step 1: no forwarding');
  await run('router', 'sysctl -w net.ipv4.ip_forward=1');
  await pass(1);

  // Step 2, on the network that the learner set up
  await run('router', 'ip route', /default via 203\.0\.113\.1 dev eth1/);
  await press(/The router's settings have no range of addresses yet/, 'step 2: no settings');
  await run('router', `echo ${RANGE} >> ${FILE}`);
  await press(/dnsmasq does not run on the router/, 'step 2: the program is not started');
  await run('router', 'dnsmasq');
  await run('laptop', 'dhclient -v eth0', /DHCPACK of 192\.168\.8\.1\d\d from 192\.168\.8\.1/);
  await press(/The laptop is ready\. For the printer, the settings have no line yet/, 'step 2: the printer has nothing');
  await page.click('.lesson-try summary');
  await fits('the answer of step 2');
  await shot('2-answer');
  await run('printer', 'dhclient -v eth0', /DHCPACK of 192\.168\.8\.1\d\d from/);
  await press(/The printer has an address from the router too, but not 192\.168\.8\.20/, 'step 2: the printer has an address from the range');
  await run('router', 'man dnsmasq');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="dnsmasq"]'));
  check(/a machine with a particular hardware address to be always allocated the same hostname, IP address/.test((await page.locator('#manuals-dialog article[data-page^="dnsmasq"]').textContent()).replace(/\s+/g, ' ')), 'the manual page of dnsmasq has the setting for the printer');
  await page.keyboard.press('Escape');
  await run('printer', 'ip link', /5a:10:00:00:00:20/);
  await run('router', `echo ${PRINTER} >> ${FILE}`);
  await press(/Perhaps it still has what it got before/, 'step 2: the program has the old settings');
  await restart();
  await askAgain('printer', /DHCPACK of 192\.168\.8\.20 from/);
  await pass(2);

  // Step 3
  await press(/does not give the address 192\.168\.8\.20 for printer\.home\.test yet/, 'step 3: the router knows no names');
  await run('router', `echo host-record=printer.home.test,192.168.8.20 >> ${FILE}`);
  await restart();
  await run('laptop', 'dig www.news.test', /REFUSED/);
  await press(/its settings do not name the provider's server yet/, 'step 3: the router has nobody to ask');
  // A reload builds the start of step 3 again: the addresses are there, and the names are not.
  await page.reload();
  await running(3);
  check(await page.locator('.step.is-done').count() === 2 && await page.locator(`[data-step="3"] ${TERM}`).isVisible(), 'after a reload the learner is at step 3');
  await run('router', `cat ${FILE}`, /dhcp-range=192\.168\.8\.100,192\.168\.8\.199,1h\ndhcp-host=5a:10:00:00:00:20,192\.168\.8\.20\n$/);
  await run('router', `echo host-record=printer.home.test,192.168.8.20 > ${FILE}`);
  await restart();
  await press(/The range of step 2 is gone from the router's settings/, 'step 3: one sign takes the file away');
  await page.click('.lesson-try summary');
  await fits('the answer of step 3');
  await run('router', `echo ${RANGE} >> ${FILE}`);
  await run('router', `echo ${PRINTER} >> ${FILE}`);
  await run('router', `echo server=203.0.113.1 >> ${FILE}`);
  await restart();
  await run('laptop', 'dig printer.home.test', /192\.168\.8\.20[^]*SERVER: 192\.168\.8\.1#53/);
  await run('laptop', 'dig www.news.test', /198\.51\.100\.80[^]*SERVER: 192\.168\.8\.1#53/);
  // Reset network after the step has passed: the next step still begins with the learner's work done.
  await pass(3, async () => {
    await reset(3);
    check(/^Step 3 is done/.test(await text('[data-fix-feedback]')), 'after Reset network the step is still done');
  });

  // Step 4
  await run('laptop', 'wget -qO - www.news.test', /timed out/);
  await press(/carry an address of the house/, 'step 4: the answers are lost');
  await run('router', 'nft add rule ip nat postrouting masquerade');
  await press(/changes the sender of packets that go into the house too/, 'step 4: a rule for both sides');
  await run('router', 'nft flush chain ip nat postrouting');
  await run('router', 'nft add rule ip nat postrouting oifname eth1 masquerade');
  await run('laptop', 'wget -qO - www.news.test', /News of the day\./);
  await pass(4);

  // Step 5
  await run('neighbour', 'wget -qO - 203.0.113.20', /Settings of the router\./);
  await run('neighbour', 'wget -qO - 192.168.8.20', /The printer is ready\./);
  await press(/Packets to the router itself meet one list/, 'step 5: both doors are open');
  await run('router', 'nft add rule ip guard incoming iifname eth1 drop');
  await press(/the router gets no answer when it asks the provider's server/, 'step 5: no rule for replies');
  await run('router', 'nft flush chain ip guard incoming');
  await run('router', 'nft add rule ip guard incoming iifname eth1 ct state established,related accept');
  await run('router', 'nft add rule ip guard incoming iifname eth1 drop');
  await press(/The router itself is closed\. But the neighbour still gets something from the printer/, 'step 5: one door is closed');
  await page.click('.lesson-try summary');
  await fits('the answer of step 5');
  await shot('5-answer');
  await run('router', 'nft add rule ip guard passing iifname eth1 ct state established,related accept');
  await run('router', 'nft add rule ip guard passing iifname eth1 drop');
  await run('neighbour', 'wget -qO - 192.168.8.20', /timed out/);
  await run('laptop', 'wget -qO - www.news.test', /News of the day\./);
  await pass(5);
  check(/OpenWrt/.test(await text('[data-donebar]')) && await page.locator('[data-donebar]').isVisible(), 'the page says that the project is done, and what a real box does besides');
  await fits('the end');
  await page.locator('[data-donebar]').scrollIntoViewIfNeeded();
  await shot('end');

  // Later visits: the project's row on the home page, and Start again.
  await page.goto(BASE);
  const row = page.locator('[data-project="rebuild-1-project"]');
  check(await row.locator('[data-state]').textContent() === 'Done' && await row.evaluate(node => node.classList.contains('is-done')), 'the home page shows the project as done');
  check(await page.locator('[data-next-label]').textContent() === 'Start', 'the project alone does not count as progress of the course');
  await page.locator('#contents').scrollIntoViewIfNeeded();
  await shot('home');
  await page.goto(PAGE);
  check(await page.locator('[data-donebar]').isVisible() && await page.locator('.step.is-done').count() === 5, 'after a reload the project is still done');
  await page.click('[data-start-again]');
  await page.waitForFunction(() => document.querySelector('.project-steps button') && document.querySelectorAll('.step.is-done').length === 0 && document.querySelector('[data-donebar]')?.hidden);
  check(await page.evaluate(key => localStorage.getItem(key), KEY) === null, 'Start this project again clears its marks');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await context.close();
}

// The home page never leads to the project: after the chapters that it uses, the course goes on with chapter 11.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  const check = (condition, message) => { if (!condition) throw new Error(message); log.push(`  ok ${message}`); };
  await page.goto(BASE);
  const state = () => page.locator('[data-project="rebuild-1-project"] [data-state]').textContent();
  check(await state() === 'Optional', 'the row of the project says that it is optional');
  await page.evaluate(key => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent).slice(0, 10)) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    localStorage.setItem(key, JSON.stringify({stage: 2, tries: 0, done: false}));
  }, KEY);
  await page.reload();
  check(await state() === '2 steps done', 'the row says how many steps are done');
  check(/^Lesson 11\.1/.test(await page.locator('[data-next-title]').textContent()), 'after chapter 10 the course goes on with 11.1, not with the project');
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  await Promise.all([...runs.map(label => [label, project]), ['home', (browser, label, log) => onward(browser, log)]].map(async ([label, job]) => {
    const log = [label];
    await job(browser, label, log).catch(error => { failed++; log.push('  FAILED ' + error.message); });
    console.log(log.join('\n'));
  }));
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
