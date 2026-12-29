// The project of Part 5 end to end in a real browser, with the real hosts:
//
//   node tests/container-network-browser.cjs .work/web [390-light 1200-dark ...]
//
// All five steps on one network, with the learner's own names and addresses on the way to step 5: at the start of each step its
// Check fails, wrong answers get their own hints, and the fix passes. On the way: closed hints, the answer after three wrong
// Checks, Reset network, a reload in the middle, a published port from outside and from box itself, the manual page that step 2 asks for, and
// the project's row on the home page. Screenshots go to $SHOTS (default .work/shots). SLOW=3 slows the page's processor to a third.
// Needs what lesson-browser.cjs needs. The widths run side by side, each with a machine of its own.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8197, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000, SLOW = +(process.env.SLOW || 1);
const PAGE = BASE + 'projects/container-network/', KEY = 'network-lab:lesson:part-5-project', TERM = '#term-project';
const runs = wanted.length ? wanted : ['390-light', '1200-dark'];
const RULE = (list, to, first = 'ip daddr 192.0.2.10 ') => `nft add rule ip nat ${list} ${first}tcp dport 8080 dnat to ${to}`;

async function project(browser, label, log) {
  const [width, theme] = label.split('-');
  const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme}), page = await context.newPage(), errors = [];
  if (SLOW > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: SLOW});
  const check = (condition, message) => { if (!condition) throw new Error(message); log.push(`  ok ${message}`); };
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('dialog', dialog => dialog.accept());
  const text = selector => page.locator(selector).first().textContent();
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-containers-${part}.png`), fullPage: true});
  const running = step => page.waitForFunction(step => document.querySelector('[data-machine-text]').textContent === `The hosts are running: the network at step ${step}.`, step, {timeout: 6 * MINUTE});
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
      check(right, `on ${host}, ${command} prints what the project says${right ? '' : ', and not this: ' + JSON.stringify(last.slice(-900))}`);
    }
    return last;
  }
  const box = async (...commands) => { for (const command of commands) await run('box', command); };
  async function press(want, message) {
    await page.click('[data-check]');
    await page.waitForFunction(() => /^(Step|The check)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 6 * MINUTE});
    const said = (await text('[data-fix-feedback]')).replace(/\s+/g, ' ');
    check(want.test(said), `${message}: ${said.slice(0, 150)}`);
  }
  async function pass(step) {
    await press(new RegExp(`^Step ${step} is done\\.`), `step ${step}: the Check passes`);
    check(JSON.parse(await page.evaluate(key => localStorage.getItem(key), KEY)).stage === step, `the browser keeps that step ${step} is done`);
    await fits(`the end of step ${step}`);
    await shot(`${step}-done`);
    if (step === 5) return;
    await page.click('[data-next]');
    check(await page.locator(`[data-step="${step + 1}"] ${TERM}`).isVisible(), `the terminal stands in step ${step + 1}`);
    await running(step + 1);
    for (const hint of await page.locator(`[data-step="${step + 1}"] .step-more summary`).all()) await hint.click();
    await fits(`step ${step + 1} with its hints open`);
    await shot(`${step + 1}-start`);
  }
  async function reset(step) {
    await page.click('[data-reset-network]');
    await page.waitForFunction(step => document.querySelector('#term-project .term-out').textContent === `The network was built again as it was at the start of step ${step}.`, step, {timeout: 6 * MINUTE});
  }

  await page.goto(PAGE);
  await running(1);
  check(!errors.length, `the page starts without script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await fits('step 1');
  await shot('1-start');
  check(await page.locator('.step-more[open]').count() === 0, 'every hint is closed at first');
  const words = (await page.locator('main .step-body').evaluateAll(bodies => bodies.map(body => { const copy = body.cloneNode(true); copy.querySelectorAll('details').forEach(part => part.remove()); return copy.textContent; }))).join(' ');
  check(!/etc\/netns|masquerade|ip_forward|dnat|type (veth|bridge)|each other's address/.test(words), 'outside of the hints, no step gives an answer away');

  // Step 1, with names and an address that no answer has. Three wrong Checks earn the answer.
  await press(/Nothing is there yet/, 'step 1: nothing is there');
  await box('ip link add home type bridge', 'ip link set home up', 'ip netns add web', 'ip link add out-web type veth peer name in-web netns web', 'ip link set out-web up', 'ip -n web addr add 172.18.0.80/24 dev in-web', 'ip -n web link set in-web up', 'ip -n web link set lo up');
  await press(/box is not on the network of the containers/, 'step 1: the switch has no address');
  check(await page.locator('.lesson-try').count() === 0, 'no answer after two wrong Checks');
  await box('ip addr add 172.18.0.1/24 dev home');
  await press(/the other end is not in a switch on box/, 'step 1: the cable is not plugged in');
  await page.click('.lesson-try summary');
  await fits('the answer of step 1');
  await shot('1-answer');
  await box('ip link set out-web master home');
  await run('box', 'ip netns exec web ping -c 1 172.18.0.1', /1 received/);
  await pass(1);

  // Step 2, on the learner's network
  await press(/There is no namespace with the name db yet/, 'step 2: db is missing');
  await run('box', 'cat /lab/run.sh', /ip link set v-\$1 master \$3 up/);
  await box('sh /lab/run.sh db 172.18.0.53 home', 'sh /lab/run.sh mail 172.18.0.25 home', 'echo 172.18.0.53 db >> /etc/hosts');
  await press(/box itself knows the name db now/, 'step 2: the name in the list of box');
  await box('echo 127.0.0.1 localhost > /etc/hosts');
  await run('box', 'man ip-netns');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-netns"]'));
  check(/\/etc\/netns\/myvpn\/resolv\.conf/.test(await page.locator('#manuals-dialog article[data-page^="ip-netns"]').textContent()), 'the manual page of ip netns has the place of the files');
  await page.keyboard.press('Escape');
  await press(/web does not know the name db yet/, 'step 2: web has no list');
  await box('mkdir /etc/netns/web', 'echo 172.18.0.53 db > /etc/netns/web/hosts');
  await run('box', 'ip netns exec web ping -c 1 db', /PING db \(172\.18\.0\.53\)[^]*1 received/);
  await run('box', 'ip netns exec mail ping -c 1 db', /ping: db: /);
  await pass(2);

  // Step 3
  await run('box', 'ip netns exec web ping -c 1 192.0.2.50', /Network is unreachable/);
  await press(/web does not know the way to the laptop/, 'step 3: no route');
  await box('ip -n web route add default via 172.18.0.1', 'ip -n db route add default via 172.18.0.1', 'ip -n mail route add default via 172.18.0.1');
  await press(/box drops what is not for itself/, 'step 3: box does not forward');
  await box('sysctl -w net.ipv4.ip_forward=1', 'ip netns exec web ping -c 30 192.0.2.50 > /dev/null &');
  await run('laptop', 'tcpdump -n -c 2 icmp', /IP 172\.18\.0\.80 > 192\.0\.2\.50: ICMP echo request/);
  await press(/they carry the address of a container/, 'step 3: no translation');
  await box('nft add rule ip nat postrouting masquerade');
  await press(/web does not see who sent it/, 'step 3: a rule that translates everything');
  await box('nft flush chain ip nat postrouting', 'nft add rule ip nat postrouting oifname eth1 masquerade');
  await run('box', 'ip netns exec mail wget -qO - 192.0.2.50', /Hello from the laptop\./);
  await pass(3);

  // Step 4. A reload builds its start again, with the page's own names.
  await box('httpd -h /srv/web');
  await press(/A web server runs in the wrong place/, 'step 4: the web server on box');
  await page.reload();
  await running(4);
  check(await page.locator('.step.is-done').count() === 3 && await page.locator(`[data-step="4"] ${TERM}`).isVisible(), 'after a reload the learner is at step 4');
  await run('box', 'ip netns exec web ping -c 1 db', /PING db \(172\.18\.0\.3\)[^]*1 received/);
  await run('laptop', 'wget -qO - 192.0.2.10:8080', /Connection refused/);
  await box('ip netns exec web httpd -h /srv/web', RULE('prerouting', '172.18.0.2:80'));
  await run('laptop', 'wget -qO - 192.0.2.10:8080', /Welcome to the container web\./);
  await run('box', 'wget -qO - 192.0.2.10:8080', /Connection refused/);
  await press(/box itself does not yet/, 'step 4: only the laptop gets in');
  await box(RULE('output', '172.18.0.2:80', ''));
  await press(/your rule in output catches these packets too/, 'step 4: a rule that catches the port of the laptop');
  await box('nft flush chain ip nat output', RULE('output', '172.18.0.2:80'));
  await run('box', 'wget -qO - 192.0.2.10:8080', /Welcome to the container web\./);
  await run('box', 'wget -qO - 192.0.2.50:8080', /The laptop has a second page\./);
  await pass(4);

  // Step 5
  await run('laptop', 'wget -qO - 192.0.2.10:8080', /Connection refused/);
  await run('box', 'ip -n web addr show dev eth0', /inet 172\.18\.0\.3\/24/);
  await press(/Which container has this address now/, 'step 5: the old rules');
  await box(RULE('prerouting', '172.18.0.3:80'));
  await press(/the old one still stands above it/, 'step 5: the new rule below the old one');
  // Reset network builds the start of step 5 again: the old rules alone.
  await reset(5);
  await run('box', 'nft list ruleset', /^(?![^]*dnat to 172\.18\.0\.3:80)[^]*dnat to 172\.18\.0\.2:80/);
  await box('nft flush chain ip nat prerouting', 'nft flush chain ip nat output', RULE('prerouting', '172.18.0.3:80'), RULE('output', '172.18.0.3:80'));
  await press(/the name db leads to web itself/, 'step 5: the name is left');
  await box('echo 172.18.0.2 db > /etc/netns/web/hosts');
  await pass(5);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that the project is done');

  // The home page, and Start again.
  await page.goto(BASE);
  const row = page.locator('[data-project="part-5-project"]');
  check(await row.locator('[data-state]').textContent() === 'Done', 'the home page shows the project as done');
  await page.goto(PAGE);
  check(await page.locator('[data-donebar]').isVisible() && await page.locator('.step.is-done').count() === 5, 'on a later visit the project is still done');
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
    const log = [label], began = Date.now();
    await project(browser, label, log).catch(error => { failed++; log.push('  FAILED ' + error.message); });
    console.log(log.join('\n') + `\n  ${Math.round((Date.now() - began) / 1000)} s`);
  }));
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
