// The project "Count unwanted traffic, then drop it" end to end in a real browser, with the real hosts:
//
//   node tests/count-and-drop-browser.cjs .work/web [390-light 1200-dark ...]
//
// All four steps on one network, with bpftool and the compiler that this page puts into the machine. The learner completes the files in the
// fields of the page: at the start of each step its Check fails, wrong programs get their own hints, the verifier refuses one, and the right one passes. On the
// way: closed hints, the answer after three wrong Checks, a file that is not saved, a reload in the middle of a step, Reset network, the manual page that step 4 asks
// for, and the row on the home page. Screenshots go to $SHOTS (default .work/shots). SLOW=3 slows the browser's processor to a third.
// Needs what lesson-browser.cjs needs. The widths run side by side, each with a machine of its own.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8216, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const PAGE = BASE + 'projects/count-and-drop/', KEY = 'network-lab:lesson:part-7-project', TERM = '#term-project';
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
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-count-and-drop-${part}.png`), fullPage: true});
  const running = step => page.waitForFunction(step => document.querySelector('[data-machine-text]').textContent === `The hosts are running: the network at step ${step}.`, step, {timeout: 4 * MINUTE});
  const fits = async part => {
    const cut = await page.evaluate(() => [...document.querySelectorAll('main .code-block, main .table-box, main textarea')].filter(box => box.offsetParent && box.scrollWidth > box.clientWidth + 1).map(box => (box.value ?? box.textContent).slice(0, 80)));
    check(!cut.length && !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${part}: every command, table and file shows whole, and the page does not scroll sideways${cut.length ? ': ' + cut.join(' | ') : ''}`);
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
    const began = Date.now();
    await page.click('[data-check]');
    await page.waitForFunction(() => /^(Step|The check|The Check|You have)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 5 * MINUTE});
    const said = (await text('[data-fix-feedback]')).replace(/\s+/g, ' ');
    check(want.test(said), `${message}, after ${Math.round((Date.now() - began) / 1000)} s: ${said.slice(0, 170)}`);
  }
  // Changes the file of a step in its field: from is a part of the file as it is at first, or of what the learner wrote. Then Save.
  const first = {};
  async function write(step, changes, save = true) {
    const field = page.locator(`[data-step="${step}"] textarea`);
    first[step] ??= await field.evaluate(area => area.defaultValue);
    let file = first[step];
    for (const [from, to] of changes) {
      if (!file.includes(from)) throw new Error(`the file of step ${step} has no ${from}`);
      file = file.replace(from, () => to);
    }
    await field.fill(file);
    if (!save) return;
    await page.click(`[data-step="${step}"] [data-save]`);
    await page.waitForFunction(step => /^Saved on server\./.test(document.querySelector(`[data-step="${step}"] [data-said]`).textContent), step, {timeout: 2 * MINUTE});
  }
  const OFF = 'ip link set dev eth0 xdp off', load = name => `ip link set dev eth0 xdp obj /srv/${name}.o sec xdp`;
  // Compiles the file, and puts its program in place of the one before, as a learner types it. Nothing is printed when all goes well.
  async function use(step, name, changes) {
    await write(step, changes);
    await run('server', `bpf-cc -o /srv/${name}.o /srv/${name}.c`, /\.c\n$/);
    await run('server', OFF);
    await run('server', load(name), /sec xdp\n$/);
  }
  // The field of a step shows the file as the server has it.
  async function same(step) {
    const field = page.locator(`[data-step="${step}"] textarea`), file = await page.locator(`[data-step="${step}"] [data-file]`).getAttribute('data-file');
    check(await run('server', `cat ${file}`) === `server# cat ${file}\n${await field.inputValue()}`, `the field of step ${step} shows ${file} as it is on the server`);
  }
  async function next(step) {
    check(await page.locator(`[data-step="${step}"].is-done`).count() === 1, `step ${step} has a tick`);
    check(JSON.parse(await page.evaluate(key => localStorage.getItem(key), KEY)).stage === step, `the browser keeps that step ${step} is done`);
    await shot(`${step}-done`);
    if (step === 4) return;
    await page.click('[data-next]');
    check(await page.locator(`[data-step="${step + 1}"] ${TERM}`).isVisible() && await page.locator(`[data-step="${step + 1}"] textarea`).isVisible(), `the terminal and the file stand in step ${step + 1}`);
    await running(step + 1);
    await fits(`step ${step + 1}`);
    await same(step + 1);
    await shot(`${step + 1}-start`);
  }

  await page.goto(PAGE);
  await page.waitForTimeout(1000);
  check(!errors.length, `the page starts without script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await running(1);
  await fits('step 1');
  await same(1);
  await shot('1-start');
  const told = await page.evaluate(() => {
    const hidden = [...document.querySelectorAll('main [data-file]')].filter(box => !box.offsetParent).length, copy = document.querySelector('main').cloneNode(true);
    copy.querySelectorAll('[data-file]').forEach((box, n) => n && box.remove());
    return {hidden, text: copy.textContent + document.querySelector('[data-lesson-manuals]').textContent};
  });
  check(told.hidden === 3, 'the files of the later steps are out of sight');
  check(!/161|\b69\b|SNMP|TFTP|noexist|bpf_ntohs\(udp/.test(told.text), 'the page does not give the ports, the line or the word of the manual away');
  check(await page.locator('.step-more[open]').count() === 0, 'every hint is closed at first');
  await page.evaluate(() => { for (const part of document.querySelectorAll('[data-step="1"] .step-more')) part.open = true; });
  await fits('the closed parts of step 1');
  await page.evaluate(() => { for (const part of document.querySelectorAll('.step-more')) part.open = false; });

  // Step 1: no program, the file as it is, two wrong lines, and the right one.
  const LINE = '/* Your line: port = ... */';
  await run('visitors', 'sh /srv/visit.sh', /The time: 5 of 5 got an answer\.\nThe page: 5 of 5 got an answer\.\n$/);
  await press(/No XDP program is at eth0 of the server/, 'step 1: no program');
  await run('server', 'bpf-cc -o /srv/count.o /srv/count.c');
  await run('server', load('count'), /sec xdp\n$/);
  await run('server', 'bpftool map dump name ports', /"key": 0,\s+"value": \d+\s+\}\s+\]/);
  await press(/Everything is in the entry 0/, 'step 1: the file as it is');
  await write(1, [[LINE, 'port = udp->dest;']], false);
  await press(/You have changed the file \/srv\/count\.c, and not saved it yet/, 'step 1: a file that is not saved');
  check(await page.locator('.lesson-try').count() === 0, 'no answer after two wrong Checks');
  await write(1, [[LINE, 'port = udp->dest']]);
  await run('server', 'bpf-cc -o /srv/count.o /srv/count.c', /\/srv\/count\.c:\d+: error: ';' expected at the end of this line/);
  await use(1, 'count', [[LINE, 'port = udp->dest;']]);
  await press(/the two bytes of the number are in the wrong order/, 'step 1: back to front');
  check(await page.locator('.lesson-try').count() === 1, 'the answer is there after three wrong Checks');
  await page.click('.lesson-try summary');
  await fits('the answer of step 1');
  await shot('1-answer');
  await use(1, 'count', [[LINE, 'port = bpf_ntohs(udp->dest);']]);
  await press(/The Check has passed/, 'step 1: the right line');
  await run('server', 'bpftool map dump name ports', /"key": 161,/);
  await run('server', 'ss -lun', /10\.7\.1\.80:123 /);
  const answer = async (value, want) => {
    await page.fill('#answer-1', value);
    await page.click('[data-step="1"] .project-question button[type=submit]');
    const said = (await text('[data-step="1"] [data-question-feedback]')).replace(/\s+/g, ' ');
    check(want.test(said), `the answer ${value}: ${said.slice(0, 100)}`);
  };
  await answer('123', /it tells the time/);
  await answer('2000', /Check sent a few packets there/);
  await answer('Port 161', /Right\..*Step 1 is done\./);
  await next(1);
  check(await page.locator('[data-step="1"] textarea').getAttribute('readonly') !== null, 'the file of step 1 can only be read now');

  // Step 2: the verifier, too much, and the right program.
  const GAP2 = '/* Your lines: which packets\n     are dropped? */', SHORT = ['(ip + 1) > end', '(udp + 1) > end'], DROP = 'if (ip->protocol == IPPROTO_UDP &&\n      udp->dest == bpf_htons(161))\n    return XDP_DROP;';
  await press(/The program at eth0 is not the one that your file makes/, 'step 2: count is still there');
  await write(2, [[GAP2, DROP]]);
  await run('server', 'bpf-cc -o /srv/drop.o /srv/drop.c', /\.c\n$/);
  await run('server', OFF);
  await run('server', load('drop'), /Permission denied[^]*invalid access to packet, off=36 size=2, R0\(id=0,off=36,r=34\)\nR0 offset is outside of the packet/);
  await press(/the verifier refuses the program/, 'step 2: the verifier says no');
  await page.evaluate(() => { for (const part of document.querySelectorAll('[data-step="2"] .step-more')) part.open = true; });
  await fits('the closed parts of step 2');
  await shot('2-verifier');
  await use(2, 'drop', [[GAP2, 'if (ip->protocol == IPPROTO_UDP)\n    return XDP_DROP;']]);
  await press(/Not every visitor gets the time/, 'step 2: every UDP packet');
  // A reload builds the start of step 2 again. The field still has the learner's text, and it is not saved on the new host.
  await page.reload();
  await running(2);
  check(await page.locator('[data-step="1"].is-done').count() === 1 && await page.locator(`[data-step="2"] ${TERM}`).isVisible(), 'after a reload the learner is at step 2');
  check((await page.locator('[data-step="2"] textarea').inputValue()).includes('IPPROTO_UDP)\n    return XDP_DROP;'), 'after a reload the field has the learner’s text');
  await press(/You have changed the file \/srv\/drop\.c, and not saved it yet/, 'after a reload the text has to be saved again');
  await use(2, 'drop', [SHORT, [GAP2, DROP]]);
  await run('visitors', 'sh /srv/visit.sh', /The time: 5 of 5 got an answer\.\nThe page: 5 of 5 got an answer\.\n$/);
  await press(/^Step 2 is done\./, 'step 2: the Check passes');
  await next(2);

  // Step 3: the map.
  const GAP3 = '/* Your lines: count the packet\n     and drop it, or not? */', LIST = 'if (n) {\n    *n += 1;\n    return XDP_DROP;\n  }', close = port => `bpftool map update name closed key ${port} 0 0 0 value 0 0 0 0`;
  await write(3, [[GAP3, '*n += 1;\n  return XDP_DROP;']]);
  await run('server', 'bpf-cc -o /srv/list.o /srv/list.c');
  await run('server', OFF);
  await run('server', load('list'), /R0 invalid mem access 'map_value_or_null'/);
  await use(3, 'list', [[GAP3, LIST]]);
  await press(/port 161 is not in the map/, 'step 3: the map is empty');
  await run('server', close(161), /value 0 0 0 0\n$/);
  await run('server', 'tcpdump -n -c 4 udp and not port 123', /10\.7\.1\.80\.69: /);
  await press(/The other port is not in the map yet/, 'step 3: one port of two');
  await page.click('[data-reset-network]');
  await page.waitForFunction(() => document.querySelector('#term-project .term-out').textContent === 'The network was built again as it was at the start of step 3.', null, {timeout: 4 * MINUTE});
  check((await page.locator('[data-step="3"] textarea').inputValue()).includes(GAP3), 'Reset network brings the first text of the file back');
  await use(3, 'list', [[GAP3, LIST]]);
  await run('server', close(161));
  await run('server', close(69));
  await run('server', 'bpftool map dump name closed', /"key": (69|161),/);
  await press(/^Step 3 is done\./, 'step 3: the Check passes');
  await next(3);

  // Step 4: the script and the manual.
  await press(/The file still writes the whole entry each time/, 'step 4: the numbers begin again');
  await run('server', 'man bpftool-map');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="bpftool-map"]'));
  check(/noexist update only if entry doesn.t exist/.test((await page.locator('#manuals-dialog article[data-page^="bpftool-map"]').textContent()).replace(/\s+/g, ' ')), 'the manual page of bpftool map has the word that step 4 asks for');
  await page.keyboard.press('Escape');
  await write(4, [['value 0 0 0 0', 'value 0 0 0 0 exist']]);
  check(/^Saved on server\. The server runs it every five seconds\.$/.test(await text('[data-step="4"] [data-said]')), 'the page does not speak of a compiler for the script');
  await press(/one of them was still missing/, 'step 4: the other word');
  await write(4, [['value 0 0 0 0', 'value 0 0 0 0 noexist']]);
  await run('server', 'sh /srv/rules.sh', /File exists/);
  await press(/^Step 4 is done\./, 'step 4: the Check passes');
  await next(4);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that the project is done');
  await fits('the end');

  // Later visits: the project's row on the home page, and Start again.
  await page.goto(BASE);
  check(await page.locator('[data-project="part-7-project"] [data-state]').textContent() === 'Done', 'the home page shows the project as done');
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
