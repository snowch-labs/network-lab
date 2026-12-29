// The project Containers on two machines end to end in a real browser, with the real hosts:
//
//   node tests/two-machines-browser.cjs .work/web [390-light 1200-dark ...]
//
// All five steps on one network: wrong ways and their hints, the commands of the answers of steps 1 and 4, both questions, a
// reload, Reset network, the manual page of step 4, what the link carries each time, and the row on the home page. Screenshots go
// to $SHOTS (default .work/shots). SLOW=3 gives the browser's processor a third of its speed. Needs what lesson-browser.cjs
// needs. The widths run side by side, each with a machine of its own.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8201, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const PAGE = BASE + 'projects/two-machines/', KEY = 'network-lab:lesson:rebuild-3-project', TERM = '#term-project';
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
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-machines-${part}.png`), fullPage: true});
  const running = step => page.waitForFunction(step => document.querySelector('[data-machine-text]').textContent === `The hosts are running: the two machines at step ${step}.`, step, {timeout: 8 * MINUTE});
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
    await page.waitForFunction(() => /^(Step|The [cC]heck)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 8 * MINUTE});
    const said = (await text('[data-fix-feedback]')).replace(/\s+/g, ' ');
    check(want.test(said), `${message}: ${said.slice(0, 150)}`);
  }
  // A choice in the question of a step: its letter, and what the page has to say.
  async function choose(step, letter, want, message) {
    await page.check(`[data-step="${step}"] [data-question] input[value=${letter}]`);
    await page.click(`[data-step="${step}"] [data-question] button[type=submit]`);
    const said = (await text(`[data-step="${step}"] [data-question-feedback]`)).replace(/\s+/g, ' ');
    check(want.test(said), `${message}: ${said.slice(0, 150)}`);
  }
  // The step has passed: its mark and the record say so, and the next step opens on the same network.
  async function goOn(step) {
    check(await page.locator(`[data-step="${step}"].is-done`).count() === 1, `step ${step} has a tick`);
    check(JSON.parse(await page.evaluate(key => localStorage.getItem(key), KEY)).stage === step, `the browser keeps that step ${step} is done`);
    await fits(`the end of step ${step}`);
    await shot(`${step}-done`);
    if (step === 5) return;
    await page.click('[data-next]');
    check(await page.locator(`[data-step="${step + 1}"] ${TERM}`).isVisible(), `the terminal stands in step ${step + 1}`);
    await running(step + 1);
    await fits(`step ${step + 1}`);
    await shot(`${step + 1}-start`);
  }
  // Each answer that the page shows after three wrong tries: its commands, run as a learner runs them.
  async function answer() {
    await page.click('.lesson-try summary');
    await fits('the answer');
    const parts = await page.locator('.lesson-try pre').evaluateAll(blocks => blocks.map(block => [block.previousElementSibling.textContent.match(/node[12]/)?.[0], block.textContent.split('\n')]));
    for (const [node, lines] of parts.filter(([node]) => node)) for (const line of lines) await run(node, line);
  }

  async function reset(step) {
    await page.click('[data-reset-network]');
    await page.waitForFunction(step => document.querySelector('#term-project .term-out').textContent === `The two machines were built again as they were at the start of step ${step}.`, step, {timeout: 8 * MINUTE});
  }

  await page.goto(PAGE);
  await page.waitForTimeout(1000);
  check(!errors.length, `the page starts without script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  check(await page.evaluate(() => scrollY) === 0, 'a first visit begins with the introduction');
  await running(1);
  await fits('step 1');
  await shot('1-start');
  check(!/\bdst\b/.test((await page.locator('main').textContent()) + (await page.locator('script[data-lesson-manuals]').textContent())), 'the page does not give the word of the manual away');
  check(await page.locator('.step-more[open]').count() === 0, 'every hint is closed at first');
  await page.click('#step-4');
  await fits('step 4, read before');
  await page.click('#step-1');

  // Step 1
  await press(/On node1, db has no cable yet/, 'step 1: nothing is joined');
  await run('node1', 'ip link add to-db type veth peer name eth0 netns db');
  await press(/is not a port of br0 on node1/, 'step 1: the other end is in no bridge');
  await run('node1', 'ip link set to-db master br0 up');
  await run('node1', 'ip -n db addr add 10.244.1.20/24 dev eth0');
  check(await page.locator('.lesson-try').count() === 0, 'no answer after two wrong Checks');
  await press(/db has its address\. But its interface is off/, 'step 1: the end in db is off');
  check(await page.locator('.lesson-try').count() === 1, 'the answer is there after three wrong Checks');
  await reset(1);
  await answer();
  await press(/^Step 1 is done/, 'step 1: the commands of the answer pass');
  await goOn(1);

  // Step 2, a question alone
  check(await page.locator('[data-check]').isHidden(), 'step 2 has a question, and no Check for the network');
  await run('node1', 'ip netns exec web ping -c 1 10.244.2.10', /From 10\.244\.1\.1 icmp_seq=1 Destination Net Unreachable/);
  await choose(2, 'A', /Not this one\. Two containers need no common switch/, 'step 2: A gets its reply');
  await choose(2, 'B', /Not this one\. web has a default route/, 'step 2: B gets its reply');
  await choose(2, 'D', /Not this one\. It is true that node2 has no way back/, 'step 2: D gets its reply');
  await fits('the replies of step 2');
  await page.reload();
  await running(2);
  await choose(2, 'C', /Right\. web sends its packet to node1/, 'step 2: C is right, also after a reload');
  await goOn(2);

  // Step 3
  await press(/Neither machine knows a way/, 'step 3: no route');
  await run('node1', 'ip route add 10.244.2.0/24 via 192.168.10.2');
  await press(/node1 knows a way to the containers of node2 now/, 'step 3: no way back');
  await run('node2', 'ip route add 10.244.1.0/24 via 192.168.10.1');
  await press(/^Step 3 is done/, 'step 3: a route on each machine');
  await run('node2', 'tcpdump -n -c 4 icmp', /IP 10\.244\.1\.10 > 10\.244\.2\.10: ICMP echo request/);
  await goOn(3);

  // Step 4: the routes of step 3 are gone
  await run('node1', 'ip route show 10.244.2.0/24', /10\.244\.2\.0\/24\n$/);
  await press(/node1 has no route to 10\.244\.2\.0\/24 now/, 'step 4: no route');
  await run('node1', 'ip route add 10.244.2.0/24 via 10.244.0.2');
  await run('node2', 'ip route add 10.244.1.0/24 via 10.244.0.1');
  await press(/node1 has no fixed entry with the hardware address of 10\.244\.0\.2/, 'step 4: no neighbour');
  await run('node1', 'ip neigh replace 10.244.0.2 lladdr 02:00:00:00:00:02 dev vxlan1');
  await run('node2', 'ip neigh replace 10.244.0.1 lladdr 02:00:00:00:00:01 dev vxlan1');
  await press(/node1 knows its neighbour now/, 'step 4: no entry in the table');
  await fits('a hint of step 4');
  await run('node2', 'man bridge');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="bridge"]'));
  check(/dst IPADDR the IP address of the destination VXLAN tunnel endpoint/.test((await page.locator('#manuals-dialog article[data-page^="bridge"]').textContent()).replace(/\s+/g, ' ')), 'the manual page of bridge has the word');
  await page.keyboard.press('Escape');
  await reset(4);
  await answer();
  await press(/^Step 4 is done/, 'step 4: the commands of the answer pass');
  await run('node2', 'tcpdump -n -c 2 udp', /192\.168\.10\.\d\.4789: VXLAN, flags \[I\] \(0x08\), vni 1\nIP 10\.244/);
  await run('node1', 'ip netns exec web ping -c 1 -M do -s 1472 10.244.2.10', /Frag needed and DF set \(mtu = 1450\)/);
  await goOn(4);

  // Step 5: the Check and the question
  await press(/The file on node1 does not name the other machine yet/, 'step 5: the form is empty');
  await choose(5, 'A', /Not this one\. This is what the link carried in step 4/, 'step 5: A gets its reply');
  await choose(5, 'C', /Not this one\. BGP carries only news/, 'step 5: C gets its reply');
  for (const [node, n] of [['node1', 2], ['node2', 1]]) {
    await run(node, `sed -i s/THEIR-ADDRESS/192.168.10.${n}/ /etc/bird/bgp.conf`);
    await run(node, 'bird');
  }
  await press(/What does the last line of the file on node2 let BIRD tell/, 'step 5: a session, and no news');
  for (const node of ['node1', 'node2']) {
    await run(node, 'sed -i s/none/all/ /etc/bird/bgp.conf');
    await run(node, 'birdc configure', /Reconfigured/);
  }
  await press(/^The Check has passed\. The question below/, 'step 5: the network is right, and the question is left');
  check(await page.locator('[data-donebar]').isHidden(), 'the project is not done without the question');
  await run('node2', 'tcpdump -n -c 4 icmp', /IP 10\.244\.1\.10 > 10\.244\.2\.10: ICMP echo request/);
  await run('node1', 'ip netns exec web ping -c 1 -M do -s 1472 10.244.2.10', /1 received/);
  await choose(5, 'D', /Not this one\. The addresses are those of the containers/, 'step 5: D gets its reply');
  await choose(5, 'B', /Right\. The link carries the packets as the containers sent them/, 'step 5: B is right');
  await goOn(5);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that the project is done');

  // Later visits
  await page.goto(BASE);
  check(await page.locator('[data-project="rebuild-3-project"] [data-state]').textContent() === 'Done', 'the home page shows the project as done');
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
