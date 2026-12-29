// The project of Part 3 end to end in a real browser, with the real hosts:
//
//   node tests/slow-download-browser.cjs .work/web [390-light 1200-dark ...]
//
// All five steps on one network: at the start of each step its Check fails, wrong answers get their own hints, and the fix
// passes. On the way: the answer after three wrong Checks, the questions of steps 2, 4 and 5, the two parts of a step in either order, a reload
// between them, Reset network, the learner's prediction against what the download then has, and the manual page that step 5 asks for.
// Screenshots go to $SHOTS (default .work/shots). SLOW=3 slows the browser's processor to a third. Needs what lesson-browser.cjs
// needs. The widths run side by side, each with a machine of its own.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8203, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const PAGE = BASE + 'projects/slow-download/', KEY = 'network-lab:lesson:part-3-project', TERM = '#term-project';
const runs = wanted.length ? wanted : ['390-light', '1200-dark'];

async function project(browser, label, log) {
  const [width, theme] = label.split('-');
  const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme}), page = await context.newPage(), errors = [];
  if (process.env.SLOW) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: +process.env.SLOW});
  const check = (condition, message) => { if (!condition) throw new Error(message); log.push(`  ok ${message}`); };
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('dialog', dialog => dialog.accept());
  const text = selector => page.locator(selector).first().textContent();
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-slow-${part}.png`), fullPage: true});
  const running = step => page.waitForFunction(step => document.querySelector('[data-machine-text]').textContent === `The hosts are running: the network at step ${step}.`, step, {timeout: 5 * MINUTE});
  const fits = async part => {
    const cut = await page.evaluate(() => [...document.querySelectorAll('main .code-block, main .table-box')].filter(box => box.offsetParent && box.scrollWidth > box.clientWidth + 1).map(box => box.textContent));
    check(!cut.length && !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${part}: every command and table shows whole, and the page does not scroll sideways${cut.length ? ': ' + cut.join(' | ') : ''}`);
  };
  // Runs a command on a host, and waits for its end. It counts the whole command line, because an earlier command can have printed a part of it.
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
    if (want) check(want.test(last), `on ${host}, ${command} prints what the project says: ${JSON.stringify(last.slice(-160))}`);
    return last;
  }
  // The speed or the time that a program of the scenario writes: asked for again until it is what the text says.
  async function until(file, want, message) {
    let last;
    for (const end = Date.now() + 3 * MINUTE; Date.now() < end; await page.waitForTimeout(3000)) if (want.test(last = await run('pc', `cat ${file}`))) return check(true, `${message}: ${last.split('\n')[1]}`);
    check(false, `${message}, and not ${JSON.stringify(last)}`);
  }
  async function press(want, message) {
    await page.click('[data-check]');
    await page.waitForFunction(() => /^(Step|The [Cc]heck)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 4 * MINUTE});
    const said = (await text('[data-fix-feedback]')).replace(/\s+/g, ' ');
    check(want.test(said), `${message}: ${said.slice(0, 150)}`);
  }
  async function answer(step, letter, want, message) {
    const box = page.locator(`[data-step="${step}"] [data-question]`);
    await box.locator(`input[value=${letter}]`).check();
    await box.locator('button[type=submit]').click();
    const said = (await box.locator('[data-question-feedback]').textContent()).replace(/\s+/g, ' ');
    check(want.test(said), `${message}: ${said.slice(0, 120)}`);
  }
  const record = async () => JSON.parse(await page.evaluate(key => localStorage.getItem(key), KEY));
  async function onward(step) {
    check(await page.locator(`[data-step="${step}"].is-done`).count() === 1 && (await record()).stage === step, `step ${step} has a tick, and the browser keeps it`);
    await shot(`${step}-done`);
    await page.click('[data-next]');
    check(await page.locator(`[data-step="${step + 1}"] ${TERM}`).isVisible(), `the terminal stands in step ${step + 1}`);
    await running(step + 1);
    await fits(`step ${step + 1}`);
    await shot(`${step + 1}-start`);
  }
  async function reset(step) {
    await page.click('[data-reset-network]');
    await page.waitForFunction(step => document.querySelector('#term-project .term-out').textContent === `The network was built again as it was at the start of step ${step}.`, step, {timeout: 5 * MINUTE});
  }

  await page.goto(PAGE);
  await page.waitForTimeout(1000);
  check(!errors.length, `the page starts without script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await running(1);
  await fits('step 1');
  await shot('1-start');
  check(!/time_starttransfer|75 ?000|0\.8\b/.test(await page.locator('main').innerText()), 'the page gives no window, speed or word away');
  check(await page.locator('.step-more[open]').count() === 0 && await page.locator('[data-question]:visible').count() === 0, 'every hint is closed at first, and no question shows before its step');

  // Step 1
  await press(/Neither file is right yet/, 'step 1: no report yet');
  await run('pc', 'ping -q -c 200 -i 0.02 10.7.1.1', / 0% packet loss/);
  await run('pc', 'ping -q -c 200 -i 0.02 10.7.2.2', / (3|3\.5|4|4\.5)% packet loss/);
  await run('pc', 'ping -q -c 200 -i 0.02 10.7.3.80', / (3|3\.5|4|4\.5)% packet loss/);
  await run('pc', 'echo link-3 > /etc/report/loss');
  await run('pc', 'echo link-3 > /etc/report/delay');
  await press(/The long link is right\. The other file names the same link/, 'step 1: the server shows both');
  check(await page.locator('.lesson-try').count() === 0, 'no answer after two wrong Checks');
  await press(/The long link is right/, 'step 1: the third wrong Check');
  await page.click('.lesson-try summary');
  await fits('the answer of step 1');
  await shot('1-answer');
  await run('pc', 'echo link-2 > /etc/report/loss');
  await press(/^Step 1 is done\./, 'step 1: the Check passes');
  await onward(1);

  // Step 2: the Check first, then a reload, then the question.
  await until('/srv/speed.txt', /\n0\.\d Mbit/, 'the film comes slowly at first');
  await press(/still comes from the server itself/, 'step 2: nothing changed');
  await run('pc', 'echo 10.7.1.1 > /etc/load/from');
  await press(/comes over the relay on r1 now/, 'step 2: the relay on r1');
  await run('pc', 'echo 10.7.2.2 > /etc/load/from');
  await press(/^The Check has passed\. The question below/, 'step 2: the relay on r2');
  await until('/srv/speed.txt', /\n([1-3]\.\d|0\.9) Mbit/, 'the film comes faster');
  await page.reload();
  await running(2);
  check(await page.locator('[data-check]').isHidden() && /^The Check has passed/.test(await text('[data-fix-feedback]')), 'after a reload the Check of step 2 still counts');
  await answer(2, 'B', /A relay does not mend a link/, 'step 2: a wrong reason');
  await answer(2, 'C', /^Right\..*Step 2 is done\./, 'step 2: the right reason');
  await onward(2);

  // Step 3 begins with the relay on r2, also after the reload.
  await run('pc', 'cat /etc/load/from', /10\.7\.2\.2/);
  await press(/The file needs one number/, 'step 3: no number');
  for (const [number, want] of [['2', /is the speed of today/], ['4', /can carry 4 Mbit\/s/], ['0.1', /megabytes per second/]]) {
    await run('pc', `echo ${number} > /etc/report/speed`);
    await press(want, `step 3: ${number}`);
  }
  await run('pc', 'echo 0.8 > /etc/report/speed');
  await press(/^Step 3 is done\./, 'step 3: the Check passes');
  await onward(3);

  // Step 4: the download has the speed that the learner worked out.
  await until('/srv/speed.txt', /\n0\.[3-9] Mbit/, 'the number of step 3 comes true');
  await press(/The window that holds the film back is as it was/, 'step 4: nothing changed');
  await run('pc', 'echo 75000 > /etc/load/window');
  await press(/The pc has more room now/, 'step 4: the window of the pc');
  await reset(4);
  await run('r1', 'echo 75000 > /etc/relay/window');
  await press(/r1 has more room now/, 'step 4: the window of r1');
  await run('r2', 'echo 40000 > /etc/relay/window');
  await press(/r2 is the right host, but its window is not large enough/, 'step 4: too small');
  await run('r2', 'echo 75000 > /etc/relay/window');
  await press(/^The Check has passed\. The question below/, 'step 4: the Check passes');
  await answer(4, 'C', /how much room a receiver has/, 'step 4: a wrong reason');
  await answer(4, 'B', /^Right\..*Step 4 is done\./, 'step 4: the right reason');
  await until('/srv/speed.txt', /\n([1-3]\.\d) Mbit/, 'the film comes much faster');
  await onward(4);

  // Step 5: the question first, then the Check.
  await until('/srv/watch.txt', /\n\d+\.\d+/, 'the whole time of the list');
  await answer(5, 'B', /only two of them are needed|takes 0\.2 seconds/, 'step 5: the long link is not to blame');
  await answer(5, 'C', /^Right\..*The other part of this step is the network/, 'step 5: the server is');
  await press(/The program still writes the whole time/, 'step 5: the old word');
  await run('pc', 'echo %{time_connect} > /etc/watch/format');
  await press(/ends before the first byte/, 'step 5: another time');
  await run('pc', 'man curl');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="curl"]'));
  check(/time_starttransfer The time, in seconds, it took from the start until the first byte/.test((await page.locator('#manuals-dialog article[data-page^="curl"]').textContent()).replace(/\s+/g, ' ')), 'the manual page of curl has the word');
  check(/tools in this project/.test(await page.locator('#manuals-dialog').textContent()), 'Manuals lists the pages of this project');
  await page.keyboard.press('Escape');
  await run('pc', 'echo time_starttransfer > /etc/watch/format');
  await press(/only with the signs around it/, 'step 5: the word alone');
  await run('pc', 'echo %{time_starttransfer} > /etc/watch/format');
  // The word without its signs gave no number, so the first number that comes is the new time. It is longer than 3 seconds, and more on a slow computer.
  await until('/srv/watch.txt', /\n([3-9]|\d\d)\.\d+/, 'the time until the first byte');
  await page.click('[data-check]');
  await page.waitForFunction(() => !document.querySelector('[data-donebar]').hidden, null, {timeout: 4 * MINUTE});
  check(/Step 5 is done\./.test(await text('[data-step="5"] [data-question-feedback]')), 'step 5: the Check passes, and the page says that the project is done');
  await fits('the end');
  await shot('5-done');

  // Later visits: the project's row on the home page, and Start again.
  await page.goto(BASE);
  const row = page.locator('[data-project="part-3-project"]');
  check(await row.locator('[data-state]').textContent() === 'Done', 'the home page shows the project as done');
  await page.goto(PAGE);
  check(await page.locator('[data-donebar]').isVisible() && await page.locator('.step.is-done').count() === 5, 'after a reload the project is still done');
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
