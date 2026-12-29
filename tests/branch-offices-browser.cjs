// The project of Part 2 end to end in a real browser, with the real hosts:
//
//   node tests/branch-offices-browser.cjs .work/web [390-light 1200-dark ...]
//
// All five steps on one network: at the start of each step its Check fails, wrong answers get their own hints, and the
// right one passes. On the way: closed hints and outlines, the answer after three wrong Checks, a reload in the middle of a step,
// Reset network before and after a step has passed, the manual page that step 4 asks for, and "Start this project again". Then the
// home page: the project's row, and that Continue never leads to it. Screenshots go to $SHOTS (default .work/shots). $SLOW is how many
// times slower the browser's processor is. Needs what lesson-browser.cjs needs. The widths run side by side, each with a machine of its own.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8194, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000 * Math.max(1, process.env.SLOW || 1);
const PAGE = BASE + 'projects/branch-offices/', KEY = 'network-lab:lesson:part-2-project', TERM = '#term-project';
const runs = wanted.length ? wanted : ['390-light', '1200-dark'];

async function project(browser, label, log) {
  const [width, theme] = label.split('-');
  const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme}), page = await context.newPage(), errors = [];
  const check = (condition, message) => { if (!condition) throw new Error(message); log.push(`  ok ${message}`); };
  if (process.env.SLOW) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: +process.env.SLOW});
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('dialog', dialog => dialog.accept());
  const text = selector => page.locator(selector).first().textContent();
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-offices-${part}.png`), fullPage: true});
  const running = step => page.waitForFunction(step => document.querySelector('[data-machine-text]').textContent === `The hosts are running: the network of the firm at step ${step}.`, step, {timeout: 4 * MINUTE});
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
    await page.waitForFunction(step => document.querySelector('#term-project .term-out').textContent === `The network of the firm was built again as it was at the start of step ${step}.`, step, {timeout: 4 * MINUTE});
  }

  await page.goto(PAGE);
  await page.waitForTimeout(1000);
  check(!errors.length, `the page starts without script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  check(await page.evaluate(() => scrollY) === 0, 'a first visit begins with the introduction');
  await running(1);
  await fits('step 1');
  await shot('1-start');
  check(!/\bcounter\b|\/25|\/30|10\.30\.4\.(64|128|129|192)/.test((await page.locator('[data-step="1"], .intro').allInnerTexts()).join(' ') + await page.locator('[data-lesson-manuals]').textContent()), 'step 1 and Manuals do not give the plan or the word of step 4 away');
  check(!/\bcounter\b|10\.30\.4\.192|masquerade/.test(await page.locator('main').textContent()), 'no step gives an answer away');
  check(await page.locator('.step-more[open]').count() === 0, 'every hint is closed at first');
  await page.click('#step-4');
  check(await page.locator('[data-step="4"] [data-later]').isVisible() && await page.locator(TERM).isHidden(), 'step 4 can be read before, without the terminal');
  await fits('step 4, before its time');
  await page.click('#step-1');
  await page.click('[data-step="1"] .step-more:last-of-type summary');
  check(await page.locator('[data-step="1"] .step-more ol').isVisible(), 'the outline opens when the learner asks for it');

  // Step 1
  await press(/not done yet\. ?eth2 of r1 has no address yet/, 'step 1: nothing is set up');
  await run('r1', 'ip addr add 10.30.4.65/26 dev eth2');
  await press(/eth2 of r1 does not have the right prefix yet\. The line joins two routers/, 'step 1: a line that is too big');
  check(await page.locator('.lesson-try').count() === 0, 'no answer after two wrong Checks');
  await run('r1', 'ip addr add 10.30.4.65/30 dev eth2');
  await press(/eth2 of r1 has the right address, and another one as well/, 'step 1: two addresses on one interface');
  check(await page.locator('.lesson-try').count() === 1, 'the answer is there after three wrong Checks');
  await page.click('.lesson-try summary');
  await fits('the answer of step 1');
  await shot('1-answer');
  await run('r1', 'ip addr del 10.30.4.65/26 dev eth2');
  await run('r2', 'ip addr add 10.30.4.129/25 dev eth0');
  await press(/r2 has a right address on the wrong interface/, 'step 1: r2 the other way round');
  await run('r2', 'ip addr del 10.30.4.129/25 dev eth0');
  await run('r2', 'ip addr add 10.30.4.66/30 dev eth0');
  await run('r2', 'ip addr add 10.30.4.129/25 dev eth1');
  await run('desk', 'ip addr add 10.30.4.66/25 dev eth0');
  await press(/eth0 of desk has the right prefix, and not the right address\. A network of this size can begin at only two places/, 'step 1: the depot at the wrong place');
  await run('desk', 'ip addr del 10.30.4.66/25 dev eth0');
  await run('desk', 'ip addr add 10.30.4.130/25 dev eth0');
  await run('stock', 'ip addr add 10.30.4.254/25 dev eth0');
  await pass(1);

  // Step 2, on the network that the learner set up
  check(/10\.30\.4\.254\/25/.test(await run('stock', 'ip addr')), 'the addresses of step 1 are still there');
  await press(/desk does not know the way to every host of the shop yet/, 'step 2: nobody in the depot knows a way');
  await run('desk', 'ip route add default via 10.30.4.129');
  await run('stock', 'ip route add default via 10.30.4.129');
  await press(/r2 does not have the right way for all of them yet/, 'step 2: r2 comes next');
  // A reload builds the start of step 2 again: the addresses are there, and the routes are gone.
  await page.reload();
  await running(2);
  check(await page.locator('[data-step="1"].is-done').count() === 1 && await page.locator(`[data-step="2"] ${TERM}`).isVisible(), 'after a reload the learner is at step 2');
  await run('desk', 'ip route add default via 10.30.4.129');
  await run('stock', 'ip route add default via 10.30.4.129');
  await run('r2', 'ip route add default via 10.30.4.65');
  await press(/r1 does not send packets for the whole network of the depot to r2 yet/, 'step 2: the way back is missing');
  await run('r1', 'ip route add 10.30.4.128/25 via 10.30.4.66');
  await run('till', 'ping -c 1 10.30.4.130', /1 received/);
  await run('till', 'ping -c 1 10.30.4.254', /From 10\.30\.4\.1 icmp_seq=1 Destination Host Unreachable/);
  await press(/The route to 10\.30\.4\.192\/26 is the old one/, 'step 2: the old route wins');
  await run('r1', 'ip route del 10.30.4.192/26');
  await run('till', 'wget -qO - 10.30.4.254', /Parts: 40 chains, 12 saddles, 7 bells\./);
  await run('till', 'wget -qO - 10.30.4.254:8080', /Orders for today: 3 bells, 1 saddle\./);
  await pass(2);

  // Step 3
  await run('till', 'wget -qO - 203.0.113.1', /Hello from the internet\./);
  await press(/On r1, watch four of them/, 'step 3: the rule fits only the shop');
  await run('r1', 'tcpdump -n -i any -c 4 icmp', /eth1 +Out +IP 10\.30\.4\.130 > 203\.0\.113\.1: ICMP echo request/);
  await run('r1', 'nft list ruleset', /ip saddr 10\.30\.4\.0\/26 oifname "eth1" masquerade/);
  await run('r1', 'nft add rule ip nat postrouting ip saddr 10.30.4.0/24 masquerade');
  await press(/also fits packets that go from one office to the other/, 'step 3: a rule without an interface');
  await run('r1', 'nft flush chain ip nat postrouting');
  await press(/The shop had the internet before, and now it does not/, 'step 3: no rule at all');
  await run('r1', 'nft add rule ip nat postrouting oifname eth1 masquerade');
  await run('desk', 'wget -qO - 203.0.113.1', /Hello from the internet\./);
  // Reset network after the step has passed: the next step still begins with the learner's work done.
  await pass(3, async () => {
    await reset(3);
    check(/^Step 3 is done/.test(await text('[data-fix-feedback]')), 'after Reset network the step is still done');
  });

  // Step 4
  await run('stock', 'wget -qO - 203.0.113.1', /Hello from the internet\./);
  await run('tablet', 'wget -qO - 10.30.4.254', /Parts: 40 chains/);
  await press(/The tablet still gets something from desk or stock/, 'step 4: no rule yet');
  await run('r1', 'nft add rule ip guard incoming ip saddr 10.30.4.20 drop');
  await press(/this one is for packets to r1 itself/, 'step 4: a rule in the wrong list');
  await run('r1', 'nft flush chain ip guard incoming');
  await run('r1', 'nft add rule ip guard passing ip saddr 10.30.4.20 oifname eth2 drop');
  await press(/A rule that stops everything from it stops these as well/, 'step 4: the answers are stopped too');
  check(await page.locator('.lesson-try').count() === 1, 'the answer of step 4 is there after three wrong Checks');
  await reset(4);
  check(!/stops these as well/.test(await text('[data-fix-feedback]')) && await page.locator('.lesson-try').isVisible(), 'after Reset network the old hint is gone, and the answer is there');
  await run('r1', 'nft add rule ip guard passing ip saddr 10.30.4.20 oifname eth2 ct state new drop');
  await press(/no rule counts the packets that it stops/, 'step 4: the rule does not count');
  await run('r1', 'man nft');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="nft"]'));
  check(/A counter statement sets the hit count of packets/.test((await page.locator('#manuals-dialog article[data-page^="nft"]').textContent()).replace(/\s+/g, ' ')), 'the manual page of nft has the word that counts');
  await page.keyboard.press('Escape');
  await run('r1', 'nft flush chain ip guard passing');
  await run('r1', 'nft add rule ip guard passing counter ip saddr 10.30.4.20 oifname eth2 ct state new drop');
  await press(/it also counts packets that it does not stop/, 'step 4: the rule counts too early');
  await run('r1', 'nft flush chain ip guard passing');
  await run('r1', 'nft add rule ip guard passing ip saddr 10.30.4.20 oifname eth2 ct state new counter drop');
  await pass(4);

  // Step 5
  await run('till', 'wget -qO - 10.30.4.254', /Parts: 40 chains/);
  await run('till', 'wget -qO - 10.30.4.254:8080', /Connection timed out/);
  await press(/Which address stands before the >\?/, 'step 5: stock does not see the till');
  await run('stock', 'tcpdump -n -c 2 icmp', /IP 10\.30\.4\.129 > 10\.30\.4\.254: ICMP echo request/);
  await run('stock', 'nft insert rule ip guard incoming ip saddr 10.30.4.129 accept');
  await press(/The rules on stock changed, and they were right/, 'step 5: stock lets r2 in');
  await reset(5);
  await press(/This is r2, on its side of the depot/, 'step 5: a later wrong Check says more');
  await run('r2', 'nft list ruleset', /oifname "eth1" masquerade/);
  await run('r2', 'nft flush chain ip nat postrouting');
  await run('till', 'wget -qO - 10.30.4.254:8080', /Orders for today: 3 bells, 1 saddle\./);
  await pass(5);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that the project is done');
  await fits('the end');

  // Later visits: the project's row on the home page, and Start again.
  await page.goto(BASE);
  const row = page.locator('[data-project="part-2-project"]');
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

// The home page never leads to the project: after chapter 11 the course goes on with chapter 12.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  const check = (condition, message) => { if (!condition) throw new Error(message); log.push(`  ok ${message}`); };
  await page.goto(BASE);
  const state = () => page.locator('[data-project="part-2-project"] [data-state]').textContent();
  check(await state() === 'Optional', 'the row of the project says that it is optional');
  await page.evaluate(key => {
    const part = ['first-network', 'ethernet-arp', 'subnets', 'switches', 'routers', 'routing-tables', 'icmp-mtu', 'dhcp-dns', 'nat', 'firewalls', 'ipv6'];
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) if (part.includes(chapter.folder)) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    localStorage.setItem(key, JSON.stringify({stage: 2, tries: 0, done: false}));
  }, KEY);
  await page.reload();
  check(await state() === '2 steps done', 'the row says how many steps are done');
  check(/^Lesson 12\.1/.test(await page.locator('[data-next-title]').textContent()), 'after chapter 11 the course goes on with 12.1, not with the project');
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
