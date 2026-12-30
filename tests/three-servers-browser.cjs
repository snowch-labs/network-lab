// The project "One address, three servers" end to end in a real browser, with the real hosts:
//
//   node tests/three-servers-browser.cjs .work/web [390-light 1200-dark ...]
//
// All five steps on one network: at the start of each step its Check fails, wrong answers get their own hints, and the fix passes.
// On the way: the announcement that is missing, a reload in the middle of a step, the question of step 4 and its Check in both orders,
// the server that stops, the setting from the manual, Reset network, and the home page's row. Screenshots go to $SHOTS (default
// .work/shots). SLOW=3 slows the browser's processor down to a third. Needs what lesson-browser.cjs needs. The widths run side by side, each with a
// machine of its own.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', SLOW = +process.env.SLOW || 1, PORT = 8202, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const PAGE = BASE + 'projects/three-servers/', KEY = 'network-lab:lesson:rebuild-4-project', TERM = '#term-project';
const runs = wanted.length ? wanted : ['390-light', '1200-dark'], WEB = ['web1', 'web2', 'web3'];
// A visitor that gets no page: curl could not connect, refused (7) or with no answer within connect-timeout (28).
// curl words a timeout "Failed to connect ... Timeout was reached" or "Connection timeout after N ms".
const NO_CONNECTION = /curl: \((?:7|28)\) (?:Failed to connect|Connection timed? ?out after)/g;

async function project(browser, label, log) {
  const [width, theme] = label.split('-');
  const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme}), page = await context.newPage(), errors = [];
  if (SLOW > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: SLOW});
  page.setDefaultTimeout(MINUTE);
  const started = Date.now(), check = (condition, message) => { if (!condition) throw new Error(message); log.push(`  ok ${message} (${Math.round((Date.now() - started) / 1000)} s)`); };
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('dialog', dialog => dialog.accept());
  const text = selector => page.locator(selector).first().textContent();
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-servers-${part}.png`), fullPage: true});
  const running = step => page.waitForFunction(step => document.querySelector('[data-machine-text]').textContent === `The hosts are running: the network at step ${step}.`, step, {timeout: 6 * MINUTE});
  const fits = async part => {
    const cut = await page.evaluate(() => [...document.querySelectorAll('main .code-block, main .table-box, main .net-figure')].filter(box => box.offsetParent && box.scrollWidth > box.clientWidth + 1).map(box => box.textContent));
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
    await page.waitForFunction(() => /^(Step|The [Cc]heck)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 6 * MINUTE});
    const said = (await text('[data-fix-feedback]')).replace(/\s+/g, ' ');
    check(want.test(said), `${message}: ${said.slice(0, 220)}`);
  }
  async function done(step) {
    check(await page.locator(`[data-step="${step}"].is-done`).count() === 1 && JSON.parse(await page.evaluate(key => localStorage.getItem(key), KEY)).stage === step, `step ${step} has a tick, and the browser keeps it`);
    await fits(`step ${step}, done`);
    await shot(`${step}-done`);
    if (step === 5) return;
    await page.click('[data-next]');
    check(await page.locator(`[data-step="${step + 1}"] ${TERM}`).isVisible(), `the terminal stands in step ${step + 1}`);
    await running(step + 1);
    await fits(`step ${step + 1}`);
    await shot(`${step + 1}-start`);
  }
  async function pass(step) {
    await press(new RegExp(`^Step ${step} is done\\.`), `step ${step}: the Check passes`);
    await done(step);
  }
  async function reset(step) {
    await page.click('[data-reset-network]');
    await page.waitForFunction(step => document.querySelector('#term-project .term-out').textContent === `The network was built again as it was at the start of step ${step}.`, step, {timeout: 6 * MINUTE});
  }
  // The visitors ask: how many get a page, how many get none, and which servers send the pages.
  async function ask(file = 'visitors') {
    const out = await run('visitors', `curl -K /etc/${file}`), pages = [...out.matchAll(/This is (web[123])/g)].map(match => match[1]);
    return {pages: pages.length, none: (out.match(NO_CONNECTION) ?? []).length, servers: [...new Set(pages)].sort(), out};
  }

  await page.goto(PAGE);
  await page.waitForTimeout(1000);
  check(!errors.length, `the page starts without script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  check(await page.evaluate(() => scrollY) === 0, 'a first visit begins with the introduction');
  await running(1);
  await fits('step 1');
  await shot('1-start');
  check(!/hash_policy|merge paths|ip addr add|dev lo\b/.test(await page.locator('main').textContent()), 'the page does not give the setting, the line for the ways or a command of the answers away');
  check(!/hash_policy|multipath|merge/.test(await text('[data-lesson-manuals]')), 'the notes in Manuals do not name the setting');
  check(await page.locator('.step-more[open]').count() === 0, 'every hint is closed at first');
  await page.click('#step-4');
  check(await page.locator('[data-step="4"] [data-later]').isVisible() && await page.locator('[data-question]').isHidden(), 'step 4 can be read before, without its question');
  await page.click('#step-1');

  // Step 1
  let seen = await ask();
  check(seen.none === 12 && !seen.pages, `nobody gets a page at the start${seen.none === 12 ? '' : ': ' + seen.out}`);
  await press(/web1 does not have 10\.9\.1\.100 yet/, 'step 1: nobody has the address');
  await run('web2', 'ip addr add 10.9.1.100/24 dev eth0');
  await press(/web2 has the address of the service\. In this step only web1 may have it/, 'step 1: the wrong server has it');
  await run('web2', 'ip addr del 10.9.1.100/24 dev eth0');
  await run('web1', 'ip addr add 10.9.1.100/24 dev lo');
  await press(/web1 has an address on lo with a whole network behind it/, 'step 1: a whole network on lo');
  check(await page.locator('.lesson-try').count() === 1, 'the answer is there after three wrong Checks');
  await page.click('.lesson-try summary');
  await fits('the answer of step 1');
  await run('web1', 'ip addr del 10.9.1.100/24 dev lo');
  await run('web1', 'ip addr add 10.9.1.100/24 dev eth0');
  await pass(1);

  // Step 2, on the network that the learner set up
  seen = await ask();
  check(seen.none === 12 && !seen.pages, 'all twelve visitors get no page when web1 has no power');
  await press(/web2 does not have 10\.9\.1\.100 yet/, 'step 2: web2 does not have the address');
  await run('web2', 'arping -U -c 1 -I eth0 10.9.1.100', /Cannot assign requested address/);
  await run('web2', 'ip addr add 10.9.1.100/24 dev eth0');
  const old = (await run('router', 'ip neigh show dev eth0')).match(/10\.9\.1\.100 lladdr (\S+)/)[1], own = (await run('web2', 'ip link')).match(/eth0@[^]*?link\/ether ([0-9a-f:]{17})/)[1];
  check(old !== own, 'the router does not have web2\'s hardware address');
  await press(/Which hardware address does the router have/, 'step 2: the address without the announcement');
  // A reload builds the start of step 2 again.
  await page.reload();
  await running(2);
  check(await page.locator('[data-step="1"].is-done').count() === 1 && await page.locator(`[data-step="2"] ${TERM}`).isVisible(), 'after a reload the learner is at step 2');
  await run('web2', 'ip addr add 10.9.1.100/24 dev eth0');
  await run('router', 'ip neigh del 10.9.1.100 dev eth0');
  await press(/the router did not learn it from web2/, 'step 2: the entry taken away on the router');
  await run('web2', 'arping -U -c 3 -I eth0 10.9.1.100', /Received 0 response\(s\)/);
  // The network is a new one since the reload, with new hardware addresses.
  const now = (await run('web2', 'ip link')).match(/eth0@[^]*?link\/ether ([0-9a-f:]{17})/)[1];
  check((await run('router', 'ip neigh show dev eth0')).includes(`10.9.1.100 lladdr ${now}`), 'the router has web2\'s hardware address now');
  await pass(2);

  // Step 3
  await press(/web1 does not have 10\.9\.1\.100\/32 on lo yet/, 'step 3: the address is not on lo');
  for (const web of WEB) await run(web, 'ip addr add 10.9.1.100/32 dev lo');
  await press(/BIRD does not run on web1 yet/, 'step 3: BIRD does not run');
  for (const web of WEB) await run(web, 'bird');
  // Until the router has heard from all three.
  for (const end = Date.now() + 3 * MINUTE; ;) {
    const heard = await run('router', 'birdc show route for 10.9.1.100');
    if (WEB.every((web, n) => heard.includes(`via 10.9.1.1${n + 1} `))) break;
    if (Date.now() > end) throw new Error('the router has not heard from all three servers: ' + heard);
    await page.waitForTimeout(2000);
  }
  // This is the third wrong Check, so the hint names the file.
  await press(/The word has to be on, in small letters/, 'step 3: one way only');
  await run('router', 'sed -i s/off/on/ /etc/bird/ways.conf');
  await press(/BIRD reads a file only when you tell it to/, 'step 3: the file is changed, and BIRD does not know');
  await run('router', 'birdc configure', /Reconfigur/);
  await pass(3);

  // Step 4. The question first, with a wrong answer; then Check.
  await press(/All three servers are on/, 'step 4: no server is off');
  seen = await ask();
  check(seen.pages === 12 && seen.servers.length > 1, `${seen.servers.length} servers send the pages`);
  const [stopped] = seen.servers;
  await run(stopped, 'ip link set eth0 down');
  seen = await ask();
  // On a slow computer the 30 seconds can be over.
  check(seen.none > 0 && seen.none < 12 && seen.pages === 12 - seen.none || SLOW > 1 && seen.pages === 12, `${stopped} stops, and ${seen.none} of 12 visitors get no page`);
  await page.click('[data-question] input[value=A]');
  await page.click('[data-question] button[type=submit]');
  check(/two of these still work/.test(await text('[data-question-feedback]')), 'a wrong choice gets its reply');
  await page.click('[data-question] input[value=B]');
  await page.click('[data-question] button[type=submit]');
  check(/The other part of this step is the network/.test(await text('[data-question-feedback]')), 'the question is one part of the step');
  await page.click('[data-check]');
  await page.waitForFunction(() => /Step 4 is done/.test(document.querySelector('[data-question-feedback]').textContent), null, {timeout: 6 * MINUTE});
  check(true, 'step 4: the Check passes, when the router has taken the server out');
  seen = await ask();
  check(seen.pages === 12 && !seen.servers.includes(stopped), 'every visitor gets a page from one of the two others');
  await done(4);

  // Step 5: the server is back.
  await run('router', 'ip route', /10\.9\.1\.100 proto bird[^\n]*\n(\s+nexthop via 10\.9\.1\.1[123][^\n]*\n){3}/);
  seen = await ask('company');
  check(seen.pages === 16 && seen.servers.length === 1, 'the company gets all its pages from one server');
  await press(/The router still chooses by the addresses only/, 'step 5: nothing is changed');
  await run('router', 'sysctl -w net.ipv4.fib_multipath_hash_policy=2');
  await press(/You found the setting, and it is not 0 any more/, 'step 5: a value that does not look at the ports');
  await run('router', 'man ip-sysctl');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-sysctl"]'));
  check(/fib_multipath_hash_policy[^]{0,300}1 - Layer 4/.test((await page.locator('#manuals-dialog article[data-page^="ip-sysctl"]').textContent()).replace(/\s+/g, ' ')), 'the manual page has the setting and its values');
  await page.keyboard.press('Escape');
  await reset(5);
  await press(/The router still chooses by the addresses only|The setting is/, 'after Reset network the setting is as it was');
  await run('router', 'sysctl -w net.ipv4.fib_multipath_hash_policy=1');
  seen = await ask('company');
  check(seen.pages === 16 && seen.servers.length > 1, `the company gets its pages from ${seen.servers.length} servers`);
  await pass(5);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that the project is done');

  // Later visits: the row on the home page, and Start again.
  await page.goto(BASE);
  const row = page.locator('[data-project="rebuild-4-project"]');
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
