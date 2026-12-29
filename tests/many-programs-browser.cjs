// The project "One address, many programs" end to end in a real browser, with the real hosts:
//
//   node tests/many-programs-browser.cjs .work/web [390-light 1200-dark ...]
//
// All four steps on one network, with the two modules of nftables that this page alone puts into the machine: at the start of each
// step its Check fails, wrong rules get their own hints, and the right one passes. Rules are typed as the page shows them. On the way:
// closed hints, the answer after three wrong Checks, a reload in the middle of a step, Reset network, the manual page that step 4 asks for,
// and the row on the home page. Screenshots go to $SHOTS (default .work/shots). SLOW=3 slows the browser's processor to a third.
// Needs what lesson-browser.cjs needs. The widths run side by side, each with a machine of its own.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8209, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const PAGE = BASE + 'projects/many-programs/', KEY = 'network-lab:lesson:rebuild-2-project', TERM = '#term-project';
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
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-many-programs-${part}.png`), fullPage: true});
  const running = step => page.waitForFunction(step => document.querySelector('[data-machine-text]').textContent === `The hosts are running: the network at step ${step}.`, step, {timeout: 4 * MINUTE});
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
    if (step === 4) return;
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
    await page.waitForFunction(step => document.querySelector('#term-project .term-out').textContent === `The network was built again as it was at the start of step ${step}.`, step, {timeout: 4 * MINUTE});
  }

  await page.goto(PAGE);
  await page.waitForTimeout(1000);
  check(!errors.length, `the page starts without script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await running(1);
  await fits('step 1');
  await shot('1-start');
  check(!/jhash|symhash|web-2 listens|owner of web-2|10\.96\.0\.10 dnat/.test(await page.locator('main').textContent()), 'the page does not give the rules, the program or the word of the manual away');
  check(await page.locator('.step-more[open]').count() === 0, 'every hint is closed at first');
  await page.click('[data-step="1"] .step-more:last-of-type summary');
  check(await page.locator('[data-step="1"] .step-more ol').isVisible(), 'the outline opens when the learner asks for it');

  const FLUSH = 'nft flush chain ip nat prerouting', RULE = 'nft add rule ip nat prerouting ip daddr 10.96.0.10 dnat to ';
  const M3 = '{ 0 : 10.7.2.11, 1 : 10.7.2.12, 2 : 10.7.2.13 }', M2 = '{ 0 : 10.7.2.11, 1 : 10.7.2.13 }';
  const hello = web => `Hello, 10\\.7\\.1\\.11\\. This is web-${web}\\.\\n`;
  // Empties the list and adds one rule, as a learner types it. nft says nothing when it takes a rule.
  const rule = async (...rules) => { await run('node', FLUSH); for (const text of rules) await run('node', text, /prerouting [^\n]*\n$/); };

  // Step 1
  await run('clients', 'wget -qO - 10.96.0.10', /Network is unreachable/);
  await press(/No rule on node sends the packets for 10\.96\.0\.10 to a program yet/, 'step 1: no rule');
  await rule('nft add rule ip nat prerouting iifname eth0 dnat to 10.7.2.11');
  await press(/do not reach web-2 at its own address any more\. A rule on node catches more/, 'step 1: a rule that catches too much');
  check(await page.locator('.lesson-try').count() === 0, 'no answer after two wrong Checks');
  await rule(`${RULE}10.7.2.12`);
  await press(/not always that of web-1/, 'step 1: another program');
  check(await page.locator('.lesson-try').count() === 1, 'the answer is there after three wrong Checks');
  await page.click('.lesson-try summary');
  await fits('the answer of step 1');
  await shot('1-answer');
  await rule(`${RULE}10.7.2.11`);
  await run('clients', 'wget -qO - 10.96.0.10', /This is web-1\./);
  await pass(1);

  // Step 2, on the rule of step 1
  await run('clients', 'sh /srv/nine.sh', new RegExp(`(${hello(1)}){9}`));
  await run('node', `${RULE}numgen inc mod 3 map ${M3}`);
  await press(/There is more than one rule in the list/, 'step 2: the new rule below the old one');
  await rule(`${RULE}numgen inc mod 4 map ${M3}`);
  await press(/Some connections get no page/, 'step 2: a number without a program');
  await rule(`${RULE}numgen inc mod 2 map ${M3}`);
  await press(/web-3 gave none of them/, 'step 2: a program without a number');
  // A reload builds the start of step 2 again: the rule of step 1 is there, and nothing else.
  await page.reload();
  await running(2);
  check(await page.locator('[data-step="1"].is-done').count() === 1 && await page.locator(`[data-step="2"] ${TERM}`).isVisible(), 'after a reload the learner is at step 2');
  await press(/sends every connection to one program/, 'after a reload the network is that of the start of step 2');
  await rule(`${RULE}numgen inc mod 3 map ${M3}`);
  await run('clients', 'sh /srv/nine.sh', new RegExp(`(${hello(1)}${hello(2)}${hello(3)}|${hello(2)}${hello(3)}${hello(1)}|${hello(3)}${hello(1)}${hello(2)}){3}`));
  await pass(2);

  // Step 3
  await run('clients', 'sh /srv/nine.sh', /curl: \(7\) Failed to connect to 10\.96\.0\.10 port 80/);
  await press(/Your rule still sends connections to a program that does not listen/, 'step 3: the rule still has all three');
  await fits('a hint of step 3');
  await run('clients', 'wget -qO - 10.7.2.12', /Connection refused/);
  await run('web-2', 'ss -ltn', /127\.0\.0\.1:80/);
  await rule(`${RULE}numgen inc mod 3 map ${M2}`);
  await press(/Two programs need two numbers/, 'step 3: the numbers have a gap');
  await reset(3);
  await run('node', 'nft list ruleset', /numgen inc mod 3 map \{ 0 : 10\.7\.2\.11, 1 : 10\.7\.2\.12, 2 : 10\.7\.2\.13 \}/);
  await rule(`${RULE}numgen inc mod 2 map ${M2}`);
  await pass(3);

  // Step 4
  await run('clients', 'wget -qO - 10.7.2.12', /This is web-2\./);
  await press(/does not look at who asks/, 'step 4: the counter');
  await run('node', 'man nft');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="nft"]'));
  check(/A typical use-case for jhash and symhash is load-balancing/.test((await page.locator('#manuals-dialog article[data-page^="nft"]').textContent()).replace(/\s+/g, ' ')), 'the manual page of nft has what step 4 asks for');
  await page.keyboard.press('Escape');
  await rule(`${RULE}symhash mod 3 map ${M3}`);
  await press(/symhash also looks at the ports/, 'step 4: the other function');
  await rule(`${RULE}jhash ip saddr mod 2 map ${M2}`);
  await press(/web-2 is not in the rule yet/, 'step 4: web-2 is still left out');
  await rule(`${RULE}jhash ip saddr mod 3 map ${M3}`);
  await run('clients', 'sh /srv/clients.sh', /(Hello, (10\.7\.1\.1[1-6])\. This is (web-[123])\.\nHello, \2\. This is \3\.\n){6}/);
  await pass(4);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that the project is done');
  await fits('the end');

  // Later visits: the project's row on the home page, and Start again.
  await page.goto(BASE);
  const row = page.locator('[data-project="rebuild-2-project"]');
  check(await row.locator('[data-state]').textContent() === 'Done', 'the home page shows the project as done');
  check(await page.locator('[data-next-label]').textContent() === 'Start', 'the project alone does not count as progress of the course');
  await page.goto(PAGE);
  check(await page.locator('[data-donebar]').isVisible() && await page.locator('.step.is-done').count() === 4, 'after a reload the project is still done');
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
