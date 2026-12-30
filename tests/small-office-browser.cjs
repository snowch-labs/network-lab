// The project of Part 1 end to end in a real browser, with the real hosts:
//
//   node tests/small-office-browser.cjs .work/web [390-light 1200-dark ...]
//
// All five steps on one network: at the start of each step its Check fails, a wrong answer gets its own hint, and
// the fix passes. On the way: closed hints and outlines, the answer after three wrong Checks, the spare cable that takes
// over, a reload in the middle of a step, Reset network before and after a step has passed, and "Start this project again". Then the manual page
// that step 5 asks for, and the home page: the project's row, and that Continue never leads to it. Screenshots go to $SHOTS
// (default .work/shots). Needs what lesson-browser.cjs needs. The widths run side by side, each with a machine of its own.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8164, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const PAGE = BASE + 'projects/small-office/', KEY = 'network-lab:lesson:part-1-project', TERM = '#term-project';
const runs = wanted.length ? wanted : ['390-light', '1200-dark'];

async function project(browser, label, log) {
  const [width, theme] = label.split('-');
  const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme}), page = await context.newPage(), errors = [];
  const check = (condition, message) => { if (!condition) throw new Error(message); log.push(`  ok ${message}`); };
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('dialog', dialog => dialog.accept());
  const text = selector => page.locator(selector).first().textContent();
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-office-${part}.png`), fullPage: true});
  const running = step => page.waitForFunction(step => document.querySelector('[data-machine-text]').textContent === `The hosts are running: the office at step ${step}.`, step, {timeout: 4 * MINUTE});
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
    await page.waitForFunction(step => document.querySelector('#term-project .term-out').textContent === `The office was built again as it was at the start of step ${step}.`, step, {timeout: 4 * MINUTE});
  }

  await page.goto(PAGE);
  await page.waitForTimeout(1000);
  check(!errors.length, `the page starts without script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  check(await page.evaluate(() => scrollY) === 0, 'a first visit begins with the introduction');
  await running(1);
  await fits('step 1');
  await shot('1-start');
  check(!/\balias\b|\/27|\/28/.test(await page.locator('main').innerText()), 'the page does not give the prefixes or the word for the note away');
  check(await page.locator('.step-more[open]').count() === 0, 'every hint is closed at first');
  // A later step can be read, and says where the hosts are.
  await page.click('#step-4');
  check(await page.locator('[data-step="4"] [data-later]').isVisible() && await page.locator(TERM).isHidden(), 'step 4 can be read before, without the terminal');
  await page.click('#step-1');
  await page.click('[data-step="1"] .step-more:last-of-type summary');
  check(await page.locator('[data-step="1"] .step-more ol').isVisible(), 'the outline opens when the learner asks for it');

  // A tab that has not come as far as another one does not take its marks away.
  await page.evaluate(key => localStorage.setItem(key, JSON.stringify({stage: 5, tries: 0, done: true})), KEY);
  await press(/Desk has no address on eth0 yet/, 'a wrong Check in an older tab');
  const other = JSON.parse(await page.evaluate(key => localStorage.getItem(key), KEY));
  check(other.stage === 5 && other.done === true, 'the marks of the other tab stay');
  await page.evaluate(key => localStorage.removeItem(key), KEY);
  await page.reload();
  await running(1);

  // Step 1
  await press(/not done yet\. ?Desk has no address on eth0 yet/, 'step 1: nothing is set up');
  await run('desk', 'ip addr add 192.168.30.65/26 dev eth0');
  await press(/Desk does not have the right prefix yet/, 'step 1: a prefix that is too big gets its hint');
  check(await page.locator('.lesson-try').count() === 0, 'no answer after two wrong Checks');
  await run('desk', 'ip addr add 192.168.30.65/27 dev eth0');
  await press(/Desk has the right address, and another one as well/, 'step 1: two addresses on one host');
  check(await page.locator('.lesson-try').count() === 1, 'the answer is there after three wrong Checks');
  await page.click('.lesson-try summary');
  await fits('the answer of step 1');
  await shot('1-answer');
  await run('desk', 'ip addr del 192.168.30.65/26 dev eth0');
  for (const [host, n] of [['laptop', 66], ['printer', 93], ['server', 94]]) await run(host, `ip addr add 192.168.30.${n}/27 dev eth0`);
  await pass(1);

  // Step 2, on the network that the learner set up
  check(/192\.168\.30\.93\/27/.test(await run('printer', 'ip addr')), 'the addresses of step 1 are still there');
  await press(/The port of desk does not work for office yet/, 'step 2: no port is in the switch');
  for (const n of [0, 1, 2, 3]) await run('switch-1', `ip link set eth${n} master office`);
  await press(/the printer reaches nobody/, 'step 2: the printer is off');
  await run('printer', 'ip link set eth0 up');
  await press(/Desk and the server still get no reply from each other/, 'step 2: the old entry is left');
  await run('desk', 'ip neigh', /192\.168\.30\.94 dev eth0 lladdr 5a:10:c4:3e:07:b1 PERMANENT/);
  // A reload builds the start of step 2 again: the addresses are there, and the ports are not in the switch.
  await page.reload();
  await running(2);
  check(await page.locator('[data-step="1"].is-done').count() === 1 && await page.locator(`[data-step="2"] ${TERM}`).isVisible(), 'after a reload the learner is at step 2');
  check(await page.locator('.lesson-try').count() === 1, 'after a reload the answer is still offered');
  await press(/The port of desk does not work for office yet/, 'after a reload the network is that of the start of step 2');
  for (const n of [0, 1, 2, 3]) await run('switch-1', `ip link set eth${n} master office`);
  await run('printer', 'ip link set eth0 up');
  await run('desk', 'ip neigh del 192.168.30.94 dev eth0');
  await pass(2);

  // Step 3
  await run('laptop', 'ping -c 1 192.168.30.65', /1 received/);
  await run('laptop', 'ping -c 1 192.168.30.94', /Network is unreachable/);
  await press(/One host reaches only some of the others/, 'step 3: the prefix is still wrong');
  await run('laptop', 'ip addr add 192.168.30.66/27 dev eth0');
  await press(/the other one is still beside it/, 'step 3: both prefixes at once');
  await press(/the other one is still beside it/, 'step 3: the third wrong Check');
  // Reset network takes the hint away, and leaves the answer that three wrong Checks earned.
  await reset(3);
  check(!/still beside it/.test(await text('[data-fix-feedback]')) && await page.locator('.lesson-try').isVisible(), 'after Reset network the old hint is gone, and the answer is there');
  await press(/The laptop has \/28, and the others have \/27/, 'step 3: a later wrong Check says more');
  await run('laptop', 'ip addr del 192.168.30.66/28 dev eth0');
  await run('laptop', 'ip addr add 192.168.30.66/27 dev eth0');
  // Reset network after the step has passed: the next step still begins with the learner's work done.
  await pass(3, async () => {
    await reset(3);
    check(/^Step 3 is done/.test(await text('[data-fix-feedback]')), 'after Reset network the step is still done');
  });
  check(/192\.168\.30\.66\/27/.test(await run('laptop', 'ip addr')), 'step 4 begins with step 3 done, also after Reset network');

  // Step 4
  await press(/The meeting room is not connected yet/, 'step 4: no cable is connected');
  await run('switch-1', 'ip link set eth4 master office');
  await press(/Only one cable is connected on switch-1\. The port eth5/, 'step 4: one cable is not enough');
  await run('switch-1', 'ip link set eth5 master office');
  await press(/now they make a circle/, 'step 4: two cables without STP');
  await run('switch-2', 'ip link set eth1 down');
  await press(/The office needs both cables connected at both ends/, 'step 4: a port turned off is not the way here');
  await run('switch-2', 'ip link set eth1 up');
  await run('switch-1', 'ip link set office type bridge stp_state 1');
  await run('switch-2', 'ip link set meeting type bridge stp_state 1');
  // The cable in use breaks, as the page suggests.
  await pass(4, async () => {
    const [one, two] = [await run('switch-1', 'bridge link'), await run('switch-2', 'bridge link')];
    const used = [['eth4', 'eth0'], ['eth5', 'eth1']].find(([a, b]) => new RegExp(`${a}@[^\\n]*forwarding`).test(one) && new RegExp(`${b}@[^\\n]*forwarding`).test(two))[0];
    await run('switch-1', `ip link set ${used} down`);
    await page.waitForTimeout(15_000);
    await run('desk', 'ping -c 3 192.168.30.90', /[1-3] received/);
    log.push(`  ok the spare cable takes over from ${used}`);
    await run('switch-1', `ip link set ${used} up`);
  });

  // Step 5. The learner went straight on, after a Check that let the screen know the real server.
  const screen = await run('screen', 'ping -c 1 192.168.30.94', /1 received/) && await run('screen', 'ip neigh');
  const seen = await run('desk', 'tcpdump -n -c 6 arp', /is-at/), server = (await run('server', 'ip link')).match(/eth0@[^]*?link\/ether ([0-9a-f:]{17})/)[1];
  const stranger = [...seen.matchAll(/is-at ([0-9a-f:]{17})/g)].map(match => match[1]).find(mac => mac !== server);
  check(stranger, 'two hardware addresses answer for the server');
  check(screen.includes(stranger), 'the screen has the stranger');
  check(new RegExp(`${stranger} dev eth[45] master office`).test(await run('switch-1', 'bridge fdb show dynamic')), 'switch-1 has the stranger at a cable to switch-2');
  check((await run('switch-2', 'bridge fdb show dynamic')).includes(`${stranger} dev eth3 master meeting`), 'switch-2 has the stranger at eth3');
  await press(/The stranger still gets answers/, 'step 5: the stranger is still there');
  await run('switch-2', 'ip link set eth3 down');
  await press(/The stranger is cut off\. The note is not there yet/, 'step 5: the note is missing');
  await run('switch-2', 'ip link set eth3 name stranger');
  await press(/The port itself is called stranger now/, 'step 5: a new name is not a note');
  await run('switch-2', 'man ip-link');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-link"]'));
  check(/alias NAME give the device a symbolic name for easy reference/.test((await page.locator('#manuals-dialog article[data-page^="ip-link"]').textContent()).replace(/\s+/g, ' ')), 'the manual page of ip link has the word for the note');
  check(/tools in this project/.test(await page.locator('#manuals-dialog').textContent()), 'Manuals lists the pages of this project');
  await page.keyboard.press('Escape');
  // Reset network builds the start of step 5, from nothing.
  await reset(5);
  await run('switch-2', 'ip link', /eth3@/);
  await run('switch-2', 'ip link set eth3 down');
  await run('switch-2', 'ip link set eth3 alias stranger');
  await pass(5);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that the project is done');
  await fits('the end');

  // Later visits: the project's row on the home page, and Start again.
  await page.goto(BASE);
  const row = page.locator('[data-project="part-1-project"]');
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

// The home page never leads to the project: after chapter 4 the course goes on with chapter 5.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  const check = (condition, message) => { if (!condition) throw new Error(message); log.push(`  ok ${message}`); };
  await page.goto(BASE);
  const state = () => page.locator('[data-project="part-1-project"] [data-state]').textContent();
  check(await state() === 'Optional', 'the row of the project says that it is optional');
  await page.evaluate(key => {
    const part = ['first-network', 'ethernet-arp', 'subnets', 'switches'];
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) if (part.includes(chapter.folder)) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    localStorage.setItem(key, JSON.stringify({stage: 2, tries: 0, done: false}));
  }, KEY);
  await page.reload();
  check(await state() === '2 steps done', 'the row says how many steps are done');
  check(/^Lesson 5\.1/.test(await page.locator('[data-next-title]').textContent()), 'after chapter 4 the course goes on with 5.1, not with the project');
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
