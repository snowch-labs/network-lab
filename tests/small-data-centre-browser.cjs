// The project "Keep a small data centre running" end to end in a real browser, with the real hosts:
//
//   node tests/small-data-centre-browser.cjs .work/web [390-light 1200-dark ...]
//
// All five steps on one network: at the start of each step its Check fails, wrong answers get their own hints, and the fix passes.
// On the way: the number of another leaf, a reload in the middle of a step, a tunnel at the wrong address, the page of the manual, equal shares,
// a spine that forgets its routes, Reset network, the question of step 5, and the home page's row. Screenshots go to $SHOTS (default
// .work/shots). SLOW=3 slows the browser's processor down to a third. Needs what lesson-browser.cjs needs. The widths run side by side, each with a
// machine of its own.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', SLOW = +process.env.SLOW || 1, PORT = 8215, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const PAGE = BASE + 'projects/small-data-centre/', KEY = 'network-lab:lesson:part-6-project', TERM = '#term-project';
const runs = wanted.length ? wanted : ['390-light', '1200-dark'];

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
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-data-centre-${part}.png`), fullPage: true});
  const running = step => page.waitForFunction(step => document.querySelector('[data-machine-text]').textContent === `The hosts are running: the data centre at step ${step}.`, step, {timeout: 6 * MINUTE});
  const fits = async part => {
    const cut = await page.evaluate(() => [...document.querySelectorAll('main .code-block, main .table-box, main .net-figure')].filter(box => box.offsetParent && box.scrollWidth > box.clientWidth + 1).map(box => box.textContent));
    check(!cut.length && !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${part}: every command shows whole, and the page does not scroll sideways${cut.length ? ': ' + cut.join(' | ') : ''}`);
    // A text in a picture is whole when it is inside the picture and no box covers a part of it.
    const hidden = await page.evaluate(() => [...document.querySelectorAll('main .net-picture')].filter(svg => svg.getBoundingClientRect().width).flatMap(svg => {
      const {width, height} = svg.viewBox.baseVal, boxes = [...svg.querySelectorAll('.net-box')].map(box => box.getBBox());
      return [...svg.querySelectorAll('.net-addr, .net-label')].filter(text => {
        const t = text.getBBox();
        return t.x < 0 || t.x + t.width > width || t.y + t.height > height || boxes.some(b => t.x < b.x + b.width && b.x < t.x + t.width && t.y < b.y + b.height && b.y < t.y + t.height);
      }).map(text => text.textContent);
    }));
    check(!hidden.length, `${part}: every text in the picture is whole${hidden.length ? ': ' + hidden.join(' | ') : ''}`);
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
    await page.waitForFunction(step => document.querySelector('#term-project .term-out').textContent === `The data centre was built again as it was at the start of step ${step}.`, step, {timeout: 6 * MINUTE});
  }
  // The visitors ask: how many get a page, how many get none, and which servers send the pages.
  async function ask() {
    const out = await run('visitors', 'curl -K /etc/visitors'), pages = [...out.matchAll(/This is (web[12])/g)].map(match => match[1]);
    return {pages: pages.length, none: (out.match(/Failed to connect/g) ?? []).length, servers: [...new Set(pages)].sort(), out};
  }
  // Looks again until the output is right, for what BIRD does in its own time.
  async function until(host, command, want, message) {
    for (const end = Date.now() + 3 * MINUTE; ;) {
      const out = await run(host, command);
      if (want.test(out)) return check(true, message);
      if (Date.now() > end) throw new Error(`${message}: ${out.slice(-600)}`);
      await page.waitForTimeout(2000);
    }
  }
  const two = spines => new RegExp(spines.map(n => `via 10\\.6\\.${n}\\d\\.1 `).join('[^]*'));

  await page.goto(PAGE);
  await page.waitForTimeout(1000);
  check(!errors.length, `the page starts without script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  check(await page.evaluate(() => scrollY) === 0, 'a first visit begins with the introduction');
  await running(1);
  await fits('step 1');
  await shot('1-start');
  check(!/nexthop|weight|65002|10\.255\.6\.2 dstport|export|s\/all/.test(await page.locator('main').textContent()), 'the page does not give the words of the route, a free number or the line for the spine away');
  check(!/nexthop|weight/.test(await text('[data-lesson-manuals]')), 'the notes in Manuals do not name the words of the route');
  check(await page.locator('.step-more[open]').count() === 0, 'every hint is closed at first');
  await page.click('#step-5');
  check(await page.locator('[data-step="5"] [data-later]').isVisible() && await page.locator('[data-question]').isHidden(), 'step 5 can be read before, without its question');
  await page.click('#step-1');

  // Step 1, with a number that leaf1 has
  await press(/In a file on leaf2, a word in capitals still stands/, 'step 1: nothing is filled in');
  await run('leaf2', 'bird', /syntax error/);
  await run('leaf2', 'sed -i s/MY-AS/65001/ /etc/bird/spine*.conf');
  await run('leaf2', 'sed -i s/THEIR-AS/65100/ /etc/bird/spine*.conf');
  await press(/Another switch has the number/, 'step 1: the number of leaf1');
  await run('leaf2', 'sed -i s/65001/65020/ /etc/bird/spine*.conf');
  await press(/On spine1, the file about leaf2 still has a word in capitals/, 'step 1: only leaf2 is ready');
  check(await page.locator('.lesson-try').count() === 1, 'the answer is there after three wrong Checks');
  await page.click('.lesson-try summary');
  await fits('the answer of step 1');
  for (const spine of ['spine1', 'spine2']) {
    await run(spine, 'sed -i s/THEIR-AS/65020/ /etc/bird/leaf2.conf');
    await run(spine, 'birdc configure', /Reconfigur/);
  }
  await run('leaf2', 'bird');
  await pass(1);
  await run('leaf1', 'ip route', two([1, 2]));

  // Step 2, on the network that the learner set up
  await run('web1', 'ping -c 1 -W 1 10.6.5.12', /0 received/);
  await run('leaf2', 'sh /etc/rack/tunnel 30 10.6.12.2');
  await press(/The tunnel on leaf2 does not begin at the right address/, 'step 2: the address of a cable');
  // A reload builds the start of step 2 again.
  await page.reload();
  await running(2);
  check(await page.locator('[data-step="1"].is-done').count() === 1 && await page.locator(`[data-step="2"] ${TERM}`).isVisible(), 'after a reload the learner is at step 2');
  await press(/leaf2 has no tunnel yet/, 'step 2: the tunnel is gone after the reload');
  await run('leaf1', 'cat /etc/bird/shop.conf', /vni 30;\s+route target \(rt, 65000, 30\);/);
  await run('leaf2', 'sh /etc/rack/tunnel 30 10.255.6.2');
  await run('leaf2', 'sed -i s/VNI/30/ /etc/bird/shop.conf');
  await press(/still has a word in capitals/, 'step 2: half of the file');
  await run('leaf2', 'sed -i s/TARGET/30/ /etc/bird/shop.conf');
  await run('leaf2', 'birdc configure', /Reconfigur/);
  await until('leaf1', 'bridge fdb show dev vxlan0', /00:00:00:00:00:00 dst 10\.255\.6\.2/, 'leaf1 has heard of leaf2');
  await pass(2);
  await run('web1', 'ping -c 2 10.6.5.12', /2 received/);

  // Step 3
  let seen = await ask();
  check(seen.pages === 16 && seen.servers.join() === 'web1', `all sixteen visitors get web1${seen.pages === 16 ? '' : ': ' + seen.out}`);
  await run('leaf1', 'man ip-route');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-route"]'));
  check(/nexthop of a multipath route[^]*weight NUMBER - is a weight/.test((await page.locator('#manuals-dialog article[data-page^="ip-route"]').textContent()).replace(/\s+/g, ' ')), 'the manual page has the words of the route');
  await page.keyboard.press('Escape');
  await press(/leads to one server only/, 'step 3: nothing is changed');
  await run('leaf1', 'ip route replace 10.6.50.1 nexthop via 10.6.5.11 nexthop via 10.6.5.12');
  await press(/web2 does not get three times as much/, 'step 3: equal shares');
  await run('leaf1', 'ip route replace 10.6.50.1 nexthop via 10.6.5.11 weight 1 nexthop via 10.6.5.12 weight 3');
  seen = await ask();
  check(seen.pages === 16 && seen.servers.length === 2, 'the visitors get pages from both servers');
  await pass(3);

  // Step 4
  await press(/Both leaves still have a way through spine1/, 'step 4: nothing is changed');
  await run('spine1', 'pkill bird');
  await press(/BIRD does not run on spine1 any more, and its routes went with it/, 'step 4: BIRD is stopped');
  await reset(4);
  await run('spine1', 'cat -n /etc/bird/leaf1.conf', /5\s+export all;/);
  await run('spine1', 'sed -i 5s/all/none/ /etc/bird/leaf*.conf');
  await run('spine1', 'birdc configure', /Reconfigur/);
  await until('leaf1', 'ip route', /10\.255\.6\.2 via 10\.6\.21\.1 /, 'leaf1 uses only spine2');
  await run('spine1', 'ip route', /10\.255\.6\.1 via 10\.6\.11\.2[^]*10\.255\.6\.2 via 10\.6\.12\.2/);
  await pass(4);

  // Step 5. The question first, with a wrong answer; then Check.
  seen = await ask();
  check(seen.pages > 0 && seen.none > 0 && seen.pages + seen.none === 16 && seen.servers.join() === 'web1', `${seen.none} of 16 visitors get no page, and the others get web1`);
  await press(/Look at the sessions of spine1/, 'step 5: nothing is changed');
  await page.click('[data-question] input[value=A]');
  await page.click('[data-question] button[type=submit]');
  check(/leaf1 did not notice that web2 was gone/.test(await text('[data-question-feedback]')), 'a wrong choice gets its reply');
  await page.click('[data-question] input[value=B]');
  await page.click('[data-question] button[type=submit]');
  check(/The other part of this step is the network/.test(await text('[data-question-feedback]')), 'the question is one part of the step');
  const protocols = await run('spine1', 'birdc show protocols');
  check(/leaf1 .*Established/.test(protocols) && !/leaf2/.test(protocols), 'spine1 has a session with leaf1 only');
  const number = (await run('leaf2', 'cat /etc/bird/spine1.conf')).match(/local as (\d+)/)[1];
  await run('spine1', `sed -i s/THEIR-AS/${number}/ /etc/bird/leaf2.conf`);
  await run('spine1', 'birdc configure', /Reconfigur/);
  await page.click('[data-check]');
  await page.waitForFunction(() => /Step 5 is done/.test(document.querySelector('[data-question-feedback]').textContent), null, {timeout: 6 * MINUTE});
  check(true, 'step 5: the Check passes');
  seen = await ask();
  check(seen.pages === 16 && seen.servers.length === 2, 'every visitor gets a page, from both servers');
  await done(5);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that the project is done');

  // Later visits: the row on the home page, and Start again.
  await page.goto(BASE);
  const row = page.locator('[data-project="part-6-project"]');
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
