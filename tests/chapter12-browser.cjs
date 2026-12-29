// The lessons and the task of chapter 12 end to end in a real browser, with the real hosts:
//
//   node tests/chapter12-browser.cjs .work/web [12-1 12-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// word. Then the manual pages that the chapter names, and the home and chapter pages. Screenshots
// go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8172, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, esc = text => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const send = (host, text, address, port, want) => [host, `echo ${text} | nc -u -w 1 ${address} ${port}`, want ? new RegExp(`\\n${esc(want)}\\n$`) : NONE];
const quiet = (host, command) => [host, command, NONE];
const packets = (...lines) => new RegExp(lines.map(line => `${esc(line).replace(/PORT/g, '\\d+')}[^\\n]*\\n`).join('[^\\n]* '));
const listens = (at, program) => new RegExp(`UNCONN +0 +0 +${esc(at)} +0\\.0\\.0\\.0:\\* +users:\\(\\("${program}",`);
const REFUSED = address => new RegExp(`(?:;; communications error to ${esc(address)}#53: connection refused\\n){3}`);
const NO_TABLE = /No such file or directory/, THERMO = '/etc/sensor/thermometer.conf', NS = '/etc/dnsmasq.d/office.conf', GATE = '/etc/gate/gate.conf';
const LILIES = 'IP 10.7.1.30.PORT > 10.7.1.80.6014: UDP, length 12', READING = 'IP 10.7.1.20.PORT > 10.7.3.80.6001: UDP, length 9';
const LESSONS = {
  '12-1': {id: 'ports-udp-1', wrongGuess: 'A', right: 'B', run: /^pc# [^\n]*\nBar: I have it\.\n$/, again: true,
    tryIt: [['cafe', 'cat /srv/bar.txt', /\d\d:\d\d:\d\d 10\.0\.1\.10: soup for the kitchen\n/], send('pc', 'soup', '10.0.1.80', 5001, 'Kitchen: I have it.'), ['pc', 'wget -qO - 10.0.1.80:5002', /\(10\.0\.1\.80\): Connection refused\n/]],
    look: [['server', 'tcpdump -n -c 4 udp', /10\.7\.1\.20\.\d+ > 10\.7\.1\.80\.6002: UDP, length 15/], ['server', 'cat /srv/doors.txt', /10\.7\.1\.20: temperature 21/], send('thermometer', 'temperature 21', '10.7.1.80', 6001)],
    untouched: /Which program waits there/, wrong: [quiet('thermometer', `sed -i s/6002/6003/ ${THERMO}`)], wrongHint: /names neither of the two ports/,
    fix: [quiet('thermometer', `sed -i s/6003/6001/ ${THERMO}`), ['thermometer', `cat ${THERMO}`, /\nport=6001\n/]]},
  '12-2': {id: 'ports-udp-2', wrongGuess: 'A', right: 'C', run: /^ns# [^\n]*\n(?:;; communications error to 127\.0\.0\.1#53: connection refused\n){3}/, again: true,
    tryIt: [['pc', 'dig +short @10.0.1.53 www.shop.test', /\n10\.0\.1\.80\n$/], ['ns', 'ss -lunp', listens('10.0.1.53:53', 'dnsmasq')], ['ns', 'ss -ltn', /LISTEN +0 +0 +\*:80 +\*:\*/], ['ns', 'wget -qO - 127.0.0.1', /\nThis is ns\.\n$/]],
    look: [['pc', 'dig +short @10.7.1.53 www.office.test', REFUSED('10.7.1.53')], ['ns', 'ss -lunp', listens('127.0.0.1:53', 'dnsmasq')], ['ns', `cat ${NS}`, /\nlisten-address=127\.0\.0\.1\n/]],
    untouched: /Does anybody listen there/, wrong: [quiet('ns', `sed -i s/127.0.0.1/10.7.1.53/ ${NS}`), quiet('ns', 'pkill dnsmasq'), quiet('ns', 'dnsmasq')], wrongHint: /The pc gets the address now, and ns itself does not/,
    fix: [quiet('ns', `sed -i s/10.7.1.53/127.0.0.1,10.7.1.53/ ${NS}`), quiet('ns', 'pkill dnsmasq'), quiet('ns', 'dnsmasq'), ['pc', 'dig +short @10.7.1.53 www.office.test', /\n10\.7\.1\.80\n$/], ['ns', 'dig +short @127.0.0.1 www.office.test', /\n10\.7\.1\.80\n$/]]},
  '12-3': {id: 'ports-udp-3', wrongGuess: 'A', right: 'C', run: /^shop# [^\n]*\n$/, again: true,
    tryIt: [quiet('guard', 'cat /srv/alarm.txt'), quiet('r1', 'nft flush chain ip guard passing'), send('shop', 'fire', '10.0.2.80', 5001), ['guard', 'cat /srv/alarm.txt', /10\.0\.1\.10: fire\n$/], quiet('guard', 'pkill alarm'), send('shop', 'fire', '10.0.2.80', 5001)],
    look: [['r1', 'tcpdump -n -i any -c 2 udp', packets(`eth0  In  ${READING}`, `eth1  Out ${READING}`)], ['r2', 'tcpdump -n -i any -c 2 udp', packets(`eth0  In  ${READING}`, `eth0  In  ${READING}`)], ['r2', 'nft list ruleset', /tcp dport 6001 accept/], ['r2', 'nft flush chain ip guard passing', NO_TABLE]],
    untouched: /Compare the lists of the two routers/, wrong: [quiet('r2', 'nft add rule ip shield transit ip protocol udp accept')], wrongHint: /A rule on a router lets in more than the readings/, reset: true,
    fix: [quiet('r2', 'nft add rule ip shield transit udp dport 6001 accept')]},
  '12-4': {id: 'ports-udp-4', wrongGuess: 'A', right: 'C', run: /(?=[^]* 10\.0\.1\.10\.\d+ > 10\.0\.1\.80\.5001: )[^]* 10\.0\.1\.80\.5001 > 10\.0\.1\.10\.\d+: /, again: true,
    tryIt: [['server', 'tcpdump -n -c 3 dst port 5001', /(?:IP 10\.0\.1\.[12]0\.\d+ > 10\.0\.1\.80\.5001: UDP[^]*){3}/], ['server', 'tcpdump -n -c 4 not port 5001', /ICMP echo re/], ['server', 'tcpdump -n -c 2 src host 10.0.1.20 and udp', packets(...Array(2).fill('IP 10.0.1.20.PORT > 10.0.1.80.5001: UDP, length 10'))]],
    look: [['server', 'tcpdump -n -q -c 20', /20 packets captured/], ['server', 'tcpdump -n -q -c 2 src host 10.7.1.30 and udp', packets(LILIES, LILIES)], ['server', 'tcpdump -n -q -c 3 udp and not port 6001 and not port 53', packets(LILIES, LILIES, LILIES)]],
    untouched: /Which filter shows only packets that come from this address/, wrong: [quiet('server', 'echo 6041 > /etc/sales/second-port')], wrongHint: /till-3 does not send to it/,
    fix: [quiet('server', 'echo 6014 > /etc/sales/second-port')]},
  '12-task': {id: 'ports-udp-task', task: true, look: [send('desk', 'open', '10.7.2.80', 6077), ['depot', 'ss -lunp', listens('127.0.0.1:6077', 'gate')], ['r1', 'nft list ruleset', /echo-request accept\n\t\tudp dport 6021 accept\n\t\}/]], untouched: /Can another host send something to this address/,
    wrong: [quiet('depot', `sed -i s/127.0.0.1/10.7.2.80/ ${GATE}`), quiet('depot', 'pkill gate')], wrongHint: /r1 has no rule for the port of gate yet/,
    fix: [quiet('r1', 'nft add rule ip shield transit udp dport 6077 accept'), send('desk', 'open', '10.7.2.80', 6077, 'The gate is open.')],
    after: [['depot', 'tcpdump -n -c 2 portrange 6000-6099', /10\.7\.2\.80\.6021/]]},
};
const names = wanted.filter(name => LESSONS[name]), only = names.length ? names : Object.keys(LESSONS);
const runs = wanted.filter(name => /^\d+-(light|dark)$/.test(name));

async function lesson(context, name, label, log) {
  const L = LESSONS[name], page = await context.newPage(), errors = [];
  const check = (condition, message) => { if (!condition) throw new Error(`${name}: ${message}`); log.push(`  ok ${name} ${message}`); };
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const text = selector => page.locator(selector).first().textContent();
  const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-${name}-${part}.png`), fullPage: true});
  // The page does not scroll sideways, and no command or table that shows is cut off.
  const fits = async part => {
    const cut = await page.evaluate(() => [...document.querySelectorAll('main .code-block, main .table-box')].filter(box => box.offsetParent && box.scrollWidth > box.clientWidth + 1).map(box => box.textContent));
    check(!cut.length, `${part}: every command and table shows whole${cut.length ? ': ' + cut.join(' | ') : ''}`);
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${part}: no sideways scroll of the page`);
  };
  // Runs a command in a terminal and waits for its end.
  async function run(term, [host, command, want]) {
    await page.click(`${term} .term-tabs button[data-host=${host}]`);
    check((await text(`${term} .term-prompt span`)) === host, `the prompt names ${host}`);
    // The same command can stand there from an earlier step: wait for one more of it.
    if (typeof command === 'function') command = command(await text(`${term} .term-out`));
    const line = `${host}# ${command}\n`, before = (await text(`${term} .term-out`)).split(line).length;
    await page.fill(`${term} input`, command);
    await page.press(`${term} input`, 'Enter');
    await page.waitForFunction(([selector, line, before]) => {
      const box = document.querySelector(selector);
      return box.querySelector('[data-term-stop]').hidden && box.querySelector('.term-out').textContent.split(line).length > before;
    }, [term, line, before], {timeout: 2 * MINUTE});
    const out = await text(`${term} .term-out`), last = out.slice(out.lastIndexOf(`${host}# ${command}`));
    if (want) {
      const right = want.test(last);
      check(right, `on ${host}, ${command} prints what the lesson says${right ? '' : ', and not this: ' + JSON.stringify(last.length > 1200 ? last.slice(0, 600) + ' … ' + last.slice(-600) : last)}`);
    }
    return last;
  }
  async function press(want, message) {
    await page.click('[data-check]');
    await page.waitForFunction(() => /^(Not|Fixed|Right|The check)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 3 * MINUTE});
    const said = (await text('[data-fix-feedback]')).replace(/\s+/g, ' ');
    check(want.test(said), `${message}: ${said.slice(0, 130)}`);
  }

  async function reset() {
    await page.click('[data-reset-network]');
    await page.waitForFunction(() => /The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: MINUTE});
  }

  await page.goto(`${BASE}lessons/${name}/`);
  if (!L.task) {
    await shot('1-read');
    await fits('step 1');
    check(await page.evaluate(() => { const box = document.querySelector('.net-command'); return box.scrollWidth <= box.clientWidth + 1; }), 'the whole command shows');
    await page.locator('.lesson-choice', {has: page.locator(`input[value=${L.wrongGuess}]`)}).click();
    await page.click('[data-go-run]');
    await page.waitForSelector('[data-verdict]:not([hidden])', {timeout: 3 * MINUTE});
    check(L.run.test(await text('[data-output]')), 'the run prints what the lesson says');
    check(/Your guess was not right/.test(await text('[data-verdict]')), 'the verdict says the guess was not right');
    check(await page.locator(`.lesson-choice.is-answer input[value=${L.right}]`).count() === 1, `${L.right} is marked as the answer`);
    check(await page.locator('[data-step=read].is-missed').count() === 1, 'step 1 has a cross');
    await shot('2-run');
    await fits('step 2');
    await page.click('[data-go-why]');
    check(await page.locator('[data-explain] .takeaway').isVisible(), 'step 3 explains what happened');
    for (const step of L.tryIt) await run('#term-example', step);
    await shot('3-why');
    // ss has a star of its own, in *:80 and 0.0.0.0:*.
    const marks = await page.evaluate(() => { const copy = document.querySelector('main').cloneNode(true); copy.querySelectorAll('pre, .term').forEach(part => part.remove()); return copy.textContent.match(/.{0,30}(?:(?<!:)\*(?!:)|`).{0,30}/)?.[0]; });
    check(!marks, `the text has no marks of the document in it${marks ? ': ' + marks : ''}`);
    await fits('step 3');
    if (L.again) {
      await page.click('#step-2');
      await page.click('[data-run]');
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, {timeout: MINUTE});
      check(L.run.test(await text('[data-output]')) && await page.locator('[data-verdict]').isVisible(), 'a second run after Try it prints the same');
      await page.click('#step-3');
    }
    if (L.putBack) {
      // Try it mended the network. The next run says so, and the page offers the network as the lesson gave it.
      await page.click('#step-2');
      await page.click('[data-run]');
      const back = page.getByRole('button', {name: 'Put the network back, and run again'});
      await back.waitFor({timeout: MINUTE});
      check(!await page.locator('[data-verdict]').isVisible(), 'a run after Try it says that the network has changed');
      await back.click();
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled && !document.querySelector('[data-verdict]').hidden, null, {timeout: 2 * MINUTE});
      check(L.run.test(await text('[data-output]')), 'with the network put back, the run prints the same again');
      await page.click('#step-3');
    }
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network with the gate/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  // Commands that only look, and commands of the example, on the network to fix, do not mend it.
  for (const step of L.look) await run('#term-fix', step);
  await press(L.untouched, L.task ? 'before anything is set, Check fails, with a hint that is true' : 'after commands of the example, the first Check fails, with a hint that is true');
  for (const step of L.wrong) await run('#term-fix', step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  if (L.reset) await reset();
  for (const step of L.fix) await run('#term-fix', step);
  await press(L.task ? /^Right\. Part 1 is done/ : /^Fixed\./, 'the Check passes after the fix');
  if (L.task) await word(page, check);
  for (const step of L.after ?? []) await run('#term-fix', step);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that it is done');
  await shot('5-fixed');
  await fits('the last step');
  await page.reload();
  await page.waitForSelector('[data-donebar]:not([hidden])');
  check((L.task ? /^Right\. Part 1/ : /^Fixed\./).test(await text('[data-fix-feedback]')), 'after a reload the result still shows');
  if (L.task) check(/^Right: portrange/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: portrange\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['port', /^Not this one.*takes one port/], ['port range', /^Almost.*one word/], ['port-range', /^Almost.*one word/], ['portranges', /^Almost/], ['port 6000-6099', /takes one port/], ['net', /all addresses of a network/], ['range', /begins like/], ['less', /size of a packet/], ['host', /a few entries below/], ['not', /a few entries below/], ['I think it is portrange', /^Almost.*Type it alone/], ['- '.repeat(40) + 'x', /a few entries below/],
    ['Portrange', RIGHT], ['PORTRANGE', RIGHT], ['"portrange"', RIGHT], ['\u201cportrange\u201d', RIGHT], ['portrange.', RIGHT], ['the word portrange', RIGHT], ['portrange 6000-6099', RIGHT], ['portrange 6000\u20136099', RIGHT], ['portrange 6000 - 6099', RIGHT], ['dst portrange 6000-6099', RIGHT], ['udp portrange 6000-6099', RIGHT], ['udp dst portrange', RIGHT], ['src or dst portrange', RIGHT],
    ['tcpdump portrange 6000-6099', RIGHT], ['tcpdump -n -c 2 portrange 6000-6099', RIGHT], ['depot# tcpdump -n -i any -c2 portrange 6000-6099', RIGHT], ['sudo tcpdump -n portrange 6000-6099', RIGHT], ['portrange', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === 'port range') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'port-range') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the word, man nc opens the page of the nc that the guest has, and the
// task's page gives away neither the word nor the port.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the word shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/12-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/portrange|6077/.test(shown)) throw new Error('the task shows the word or the port that the learner has to find');
  for (const [name, want] of [['nc', /-u ?Use UDP instead of TCP\./], ['pcap-filter', /portrange.*True if either the source or destination port of the packet is between/]]) {
    await page.fill('#term-fix input', `man ${name}`);
    await page.press('#term-fix input', 'Enter');
    await page.waitForFunction(name => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector(`#manuals-dialog article[data-page^="${name}."]`), name);
    const entry = await page.evaluate(name => document.querySelector(`#manuals-dialog article[data-page^="${name}."]`).textContent.replace(/\s+/g, ' '), name);
    if (!want.test(entry)) throw new Error(`the manual page of ${name} does not have what the chapter needs`);
    log.push(`  ok man ${name} opens the page that the chapter needs`);
    await page.keyboard.press('Escape');
  }
  await context.close();
}

// After the chapters before it the course goes on with 12.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 11) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 12\.1/.test(next)) throw new Error(`after chapter 11 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 11 the home page goes on with ${next}`);
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  for (const label of runs.length ? runs : ['390-light', '1200-dark']) {
    const [width, theme] = label.split('-'), log = [label];
    const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme});
    const jobs = [...only.map(name => () => lesson(context, name, label, log)), ...(names.length ? [] : [() => manual(browser, log), () => onward(browser, log)])];
    // Each page is a whole machine: two at a time.
    await Promise.all([0, 1].map(async () => {
      for (let job; (job = jobs.shift());) await job().catch(error => { failed++; log.push('  FAILED ' + error.message); });
    }));
    if (!names.length && !failed) {
      const page = await context.newPage();
      await page.goto(BASE);
      const state = await page.locator('[data-chapter="ports-udp"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 12`); } else log.push('  ok the home page shows chapter 12 as done');
      await page.goto(BASE + 'chapters/ports-udp/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter12.png`), fullPage: true});
      if (done !== 5) { failed++; log.push(`  FAILED the chapter page shows ${done} of 5 done`); } else log.push('  ok the chapter page shows all five done');
    }
    await context.close();
    console.log(log.join('\n'));
  }
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
