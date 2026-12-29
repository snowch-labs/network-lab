// The project of Part 4 end to end in a real browser, with the real hosts:
//
//   node tests/three-networks-browser.cjs .work/web [390-light 1200-dark ...]
//
// All five steps on one network: at the start of each step its Check fails, wrong answers get their own hints, and
// the fix passes. On the way: the answer after three wrong Checks, a reload in the middle of a step, Reset network, the link that falls
// silent, and the manual page that step 5 asks for. Then the home page's row. Screenshots go to $SHOTS (default .work/shots). SLOW=3 slows the
// browser's processor to a third. Needs what lesson-browser.cjs needs. The widths run side by side, each with a machine of its own.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8196, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000, SLOW = +process.env.SLOW || 1;
const PAGE = BASE + 'projects/three-networks/', KEY = 'network-lab:lesson:part-4-project', TERM = '#term-project', LAST = 5;
const runs = wanted.length ? wanted : ['390-light', '1200-dark'];

async function project(browser, label, log) {
  const [width, theme] = label.split('-');
  const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme}), page = await context.newPage(), errors = [];
  const check = (condition, message) => { if (!condition) throw new Error(message); log.push(`  ok ${message}`); };
  if (SLOW > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: SLOW});
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('dialog', dialog => dialog.accept());
  const text = selector => page.locator(selector).first().textContent();
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-three-networks-${part}.png`), fullPage: true});
  const running = step => page.waitForFunction(step => document.querySelector('[data-machine-text]').textContent === `The hosts are running: the network at step ${step}.`, step, {timeout: 10 * MINUTE});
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
    }, [TERM, line, before], {timeout: 5 * MINUTE});
    const out = await text(`${TERM} .term-out`), last = out.slice(out.lastIndexOf(line));
    if (want) {
      const right = want.test(last);
      check(right, `on ${host}, ${command} prints what the project says${right ? '' : ', and not this: ' + JSON.stringify(last.length > 1200 ? last.slice(0, 600) + ' … ' + last.slice(-600) : last)}`);
    }
    return last;
  }
  async function press(want, message) {
    await page.click('[data-check]');
    await page.waitForFunction(() => /^(Step|The check)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 10 * MINUTE});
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
    if (step === LAST) return;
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
    await page.waitForFunction(step => document.querySelector('#term-project .term-out').textContent === `The network was built again as it was at the start of step ${step}.`, step, {timeout: 10 * MINUTE});
  }

  const configure = async (...hosts) => { for (const host of hosts) await run(host, 'birdc configure', /Reconfigured|Reconfiguration in progress/); };
  const LONG = /10\.7\.12\.2[^]*10\.7\.24\.4[^]*10\.7\.45\.5[^]*10\.7\.5\.10/, SATELLITE = /10\.7\.12\.2[^]*10\.7\.23\.3[^]*10\.7\.35\.5[^]*10\.7\.5\.10/, TRACE = 'traceroute -n -q 1 -w 1 10.7.5.10';
  // One reply that is late gives a star, so the trace is tried again, as the checks of the scenario do.
  const trace = async want => {
    let seen = '';
    for (let more = 4; more && !want.test(seen); more--) seen = await run('pc', TRACE);
    check(want.test(seen), `the trace from the pc shows the way that the project says${want.test(seen) ? '' : ', and not this: ' + JSON.stringify(seen)}`);
  };

  await page.goto(PAGE);
  await page.waitForTimeout(1000);
  check(!errors.length, `the page starts without script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await running(1);
  await fits('step 1');
  await shot('1-start');
  check(!/prohibit|blackhole|ip rule add|10\.7\.1\.0\/25/.test(await page.locator('main').innerText()), 'the page does not give the rule or the false route away');
  check(await page.locator('.step-more[open]').count() === 0, 'every hint is closed at first');
  for (const step of [2, 3, 4, 5]) {
    await page.click(`#step-${step}`);
    await fits(`step ${step}, read before its time`);
  }
  await shot('5-read');
  await page.click('#step-1');

  // Step 1
  await press(/BIRD cannot read its files on r1/, 'step 1: the costs are missing');
  for (const host of ['r1', 'r2', 'r3']) {
    await run(host, 'sed -i s/COST/10/ /etc/bird/ospf.conf');
    if (host === 'r1') await run(host, 'cat -n /etc/bird/ospf.conf', /4\tinterface "eth2" \{ type ptp; cost 10; hello 1; dead 4; \};/);
    await run(host, 'bird');
  }
  await press(/r1 and r3 still send over the old line/, 'step 1: one cost for all lines');
  await run('r1', 'sed -i 4s/10/100/ /etc/bird/ospf.conf');
  await configure('r1');
  await press(/r3 still sends over the old line, and the router at the other end does not/, 'step 1: one end only');
  check(await page.locator('.lesson-try').count() === 1, 'the answer is there after three wrong Checks');
  await page.click('.lesson-try summary');
  await fits('the answer of step 1');
  await shot('1-answer');
  await run('r3', 'sed -i 2s/10/100/ /etc/bird/ospf.conf');
  await configure('r3');
  await pass(1);

  // Step 2, on the network that the learner set up
  await press(/BIRD cannot read its files on r1/, 'step 2: the forms are empty');
  await run('r1', 'sed -i s/NUMBER/65010/ /etc/bird/r*.conf');
  await configure('r1');
  await run('r2', 'sed -i s/ADDRESS/10.7.24.4/ /etc/bird/r4.conf');
  await run('r2', 'sed -i s/NUMBER/65020/ /etc/bird/r*.conf');
  await configure('r2');
  await run('r3', 'sed -i s/ADDRESS/10.7.35.5/ /etc/bird/r5.conf');
  await run('r3', 'sed -i s/NUMBER/65030/ /etc/bird/r5.conf');
  await run('r3', 'sed -i s/NUMBER/65010/ /etc/bird/r*.conf');
  await configure('r3');
  await press(/On r2, look at the files about the other routers of North\. Which AS/, 'step 2: another number for the neighbours inside');
  await run('r2', 'sed -i s/65020/65010/ /etc/bird/r1.conf');
  await run('r2', 'sed -i s/65020/65010/ /etc/bird/r3.conf');
  await configure('r2');
  await pass(2, () => run('r4', 'ip route', /10\.7\.13\.0\/24 via 10\.7\.24\.2/));

  // Step 3
  await trace(SATELLITE);
  await run('r2', 'cat -n /etc/bird/r4.conf', /8\t  if net = OTHER\/24 then accept;/);
  await run('r2', 'sed -i s/OTHER/10.7.5.0/ /etc/bird/r4.conf');
  await run('r3', 'sed -i s/OTHER/10.7.5.0/ /etc/bird/r5.conf');
  await run('r5', 'sed -i s/OWN/10.7.5.0/ /etc/bird/r*.conf');
  await configure('r2', 'r3', 'r5');
  await press(/On r3, look at the filter for what goes out to r5/, 'step 3: the neighbour\'s own network in the filter');
  await run('r3', 'sed -i s/7.5.0/7.4.0/ /etc/bird/r5.conf');
  await configure('r3');
  await press(/What North sends to South should take the way through East/, 'step 3: no number has changed');
  await run('r2', 'sed -i s/100/200/ /etc/bird/r4.conf');
  await configure('r2');
  await press(/the replies come back over the satellite/, 'step 3: North alone');
  // A reload builds the start of step 3 again.
  await page.reload();
  await running(3);
  check(await page.locator('[data-step="2"].is-done').count() === 1 && await page.locator(`[data-step="3"] ${TERM}`).isVisible() && await page.locator('.lesson-try').count() === 1, 'after a reload the learner is at step 3, and the answer is still offered');
  await run('r2', 'cat /etc/bird/r4.conf', /OTHER/);
  await run('r2', 'sed -i s/OTHER/10.7.5.0/ /etc/bird/r4.conf');
  await run('r3', 'sed -i s/OTHER/10.7.4.0/ /etc/bird/r5.conf');
  await run('r3', 'sed -i s/100/50/ /etc/bird/r5.conf');
  await run('r5', 'sed -i s/OWN/10.7.5.0/ /etc/bird/r*.conf');
  await run('r5', 'sed -i s/100/50/ /etc/bird/r3.conf');
  await configure('r2', 'r3', 'r5');
  await pass(3, () => trace(LONG));

  // Step 4
  await run('pc', 'ping -c 1 -W 1 10.7.1.1', /0 received/);
  await press(/The pc does not reach r1, although they are on one network/, 'step 4: the pc is cut off');
  await run('r1', 'ip route', /10\.7\.1\.0\/25 via 10\.7\.12\.2/);
  await run('r1', 'birdc show route for 10.7.1.10', /AS65020i/);
  await run('r2', 'sed -i s/OWN/10.7.1.0/ /etc/bird/r4.conf');
  await configure('r2');
  await press(/BIRD cannot read its files on r3/, 'step 4: one door is not enough');
  await run('r3', 'sed -i s/OWN/10.7.5.0/ /etc/bird/r5.conf');
  await run('r4', 'sed -i s/OWN/10.7.4.0/ /etc/bird/r*.conf');
  await run('r5', 'sed -i s/OWN/10.7.5.0/ /etc/bird/r*.conf');
  await configure('r3', 'r4', 'r5');
  await press(/On r3, a filter for what comes in refuses a network that is not North's own/, 'step 4: the wrong network at a door');
  await run('r3', 'sed -i 5s/7.5.0/7.1.0/ /etc/bird/r5.conf');
  await configure('r3');
  await pass(4);

  // Step 5
  await press(/BIRD cannot read its files on r4/, 'step 5: the times are missing');
  for (const host of ['r4', 'r5']) {
    await run(host, 'sed -i s/TIME/300/ /etc/bird/bfd.conf');
    await run(host, 'sed -i s/COUNT/3/ /etc/bird/bfd.conf');
  }
  await run('r4', 'sed -i s/off/on/ /etc/bird/r5.conf');
  await configure('r4', 'r5');
  await press(/On r5, the session with r4 does not ask for BFD/, 'step 5: BFD at one end');
  await run('r5', 'sed -i s/off/on/ /etc/bird/r4.conf');
  await configure('r5');
  await run('r3', 'man ip-rule');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-rule"]'));
  check(/select the source prefix to match/.test((await page.locator('#manuals-dialog article[data-page^="ip-rule"]').textContent()).replace(/\s+/g, ' ')), 'the manual page of ip rule has the words for the rule');
  await page.keyboard.press('Escape');
  await press(/r3 would still send the copies over the satellite/, 'step 5: the copies would go over the satellite');
  await run('r3', 'ip rule add from 10.7.4.0/24 prohibit');
  await press(/r3 now refuses packets that may use the satellite/, 'step 5: a rule that is too wide');
  await run('r3', 'ip rule del from 10.7.4.0/24');
  await run('r3', 'ip rule add from 10.7.4.20 prohibit');
  await pass(5);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that the project is done');
  await fits('the end');
  // The emergency, as the page suggests. On a very slow computer BFD can give the link up before, and then no ping is lost. The link works again 25 seconds after it fell silent, whatever the speed of the browser.
  const lost = await run('pc', 'ping -q -i 0.1 -c 70 10.7.5.10', /70 packets transmitted, [4-7]\d received/);
  log.push(/70 received/.test(lost) ? '  no ping was lost, so this run did not see the link fall silent' : `  ok ${lost.match(/\d+ received/)[0]} of 70 while the link fell silent`);
  await run('server', 'ping -c 1 -I 10.7.4.20 10.7.5.10', /Packet filtered|1 received/);
  await run('server', 'ping -c 1 10.7.5.10', /1 received/);

  // Later visits: the project's row on the home page, and Start again.
  await page.goto(BASE);
  const row = page.locator('[data-project="part-4-project"]');
  check(await row.locator('[data-state]').textContent() === 'Done' && await row.evaluate(node => node.classList.contains('is-done')), 'the home page shows the project as done');
  check(await page.locator('[data-next-label]').textContent() === 'Start', 'the project alone does not count as progress of the course');
  await page.goto(PAGE);
  check(await page.locator('[data-donebar]').isVisible() && await page.locator('.step.is-done').count() === LAST, 'after a reload the project is still done');
  // Reset network builds the start of the last step, from nothing.
  await running(5);
  await reset(5);
  await run('r3', 'ip rule', /32766:/);
  await page.click('[data-start-again]');
  await page.waitForFunction(() => document.querySelector('.project-steps button') && document.querySelectorAll('.step.is-done').length === 0 && document.querySelector('[data-donebar]')?.hidden);
  check(await page.evaluate(key => localStorage.getItem(key), KEY) === null, 'Start this project again clears its marks');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  await Promise.all(runs.map(async label => {
    const log = [label];
    await project(browser, label, log).catch(error => { failed++; log.push('  FAILED ' + error.message); });
    console.log(log.join('\n'));
  }));
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
