// The lessons and the task of chapter 30 end to end in a real browser, with the real hosts:
//
//   node tests/chapter30-browser.cjs .work/web [30-1 30-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix the commands that look and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its option. Then the
// manual pages that the chapter names, and the home and chapter pages. Screenshots
// go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8190, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, quiet = (host, command) => [host, command, NONE], wait = (host, seconds) => quiet(host, `sleep ${seconds}`);
const MAP = 'bpftool map dump name ', one = (key, value) => new RegExp(`\\n\\[\\{\\s+"key": ${key},\\s+"value": ${value}\\s+\\}\\n\\]\\n$`);
const pair = (address, port, fields) => new RegExp(`"address": \\[${address.split('.').join(',')}\\s+\\],\\s+"port": ${port}\\s+\\},\\s+"value": \\{\\s+${Object.entries(fields).map(([name, value]) => `"${name}": ${value}`).join(',\\s+')}\\s`);
const FILTER = /handle 0x1 count\.o:\[classifier\] direct-action not_in_hw id \d+ name count tag [0-9a-f]{16}/, NUMBER = '[1-9]\\d*';
const LOAD = 'bpftool prog load /srv/connects.o /sys/fs/bpf/connects', ATTACH = 'bpftool cgroup attach /sys/fs/cgroup sock_ops pinned /sys/fs/bpf/connects', CONF = '/etc/shop/shop.conf';
const SHOWN = /\nID +AttachType +AttachFlags +Name *\nlibbpf: failed to find valid kernel BTF\n\d+ +cgroup_sock_ops +see_connects/, PROGRAM = /\n\d+: sock_ops  name see_connects  tag [0-9a-f]{16}  gpl\n/;
const LESSONS = {
  '30-1': {id: 'ebpf-observe-1', wrongGuess: 'C', right: 'B', run: one(1, 3), again: true,
    tryIt: [['pc', 'ping -c 2 10.0.1.80', /2 received/], ['cafe', MAP + 'packets', one(1, 5)], ['cafe', 'tc filter show dev eth0 ingress', FILTER], quiet('cafe', 'tc filter add dev eth0 egress bpf da obj /srv/count.o'), ['pc', 'ping -c 2 10.0.1.80', /2 received/],
      ['cafe', MAP + 'packets', /"elements": \[\{\s+"key": 1,\s+"value": 7\s[^]*"elements": \[\{\s+"key": 1,\s+"value": 2\s/], quiet('cafe', 'tc filter del dev eth0 egress')],
    look: [['shop', MAP + 'packets', one(1, NUMBER)], ['shop', 'tcpdump -n -c 4 udp or icmp', /10\.7\.1\.10\.\d+ > 10\.7\.1\.80\.6001: UDP[^]*udp port 6001 unreachable/], quiet('shop', 'tc filter show dev eth0 ingress'), ['shop', 'tc filter show dev eth0 egress', FILTER]],
    untouched: /who sends ICMP here/, wrong: [quiet('shop', 'tc filter add dev eth0 ingress bpf da obj /srv/count.o')], wrongHint: /still attached for the packets that go out too/,
    fix: [quiet('shop', 'tc filter del dev eth0 egress')], after: [['shop', MAP + 'packets', one(17, NUMBER)]]},
  '30-2': {id: 'ebpf-observe-2', wrongGuess: 'A', right: 'B', run: {test: text => pair('10.0.1.80', 5001, {tried: 1, opened: 1}).test(text) && pair('10.0.1.80', 5002, {tried: 1, opened: 0}).test(text)}, again: true,
    tryIt: [quiet('pc', '/srv/order 5001'), ['pc', MAP + 'connects', pair('10.0.1.80', 5001, {tried: 2, opened: 2})], ['pc', 'bpftool cgroup show /sys/fs/cgroup', SHOWN], ['pc', 'bpftool prog show name see_connects', PROGRAM]],
    look: [['till', MAP + 'connects', /\n\[\]\n$/], ['till', 'bpftool prog show name see_connects', PROGRAM], quiet('till', 'bpftool cgroup show /sys/fs/cgroup')],
    untouched: /for the group it prints nothing/, wrong: [quiet('till', 'rm /sys/fs/bpf/connects'), wait('till', 1)], wrongHint: /does not have the program any more/,
    fix: [quiet('till', LOAD), quiet('till', ATTACH)], after: [['till', MAP + 'connects', pair('10.7.1.80', 6001, {tried: NUMBER, opened: NUMBER})]]},
  '30-3': {id: 'ebpf-observe-3', wrongGuess: 'A', right: 'C', run: pair('10.0.2.80', 0, {asked: 3, answered: 3, last_us: '\\d{1,4}'}), again: true,
    tryIt: [['pc', 'ping -c 3 10.0.2.80', /time=1\d\d(?:\.\d)? ms/], ['cafe', 'ping -c 3 10.0.1.10', /3 received/], ['cafe', MAP + 'waits', pair('10.0.1.10', 0, {asked: 3, answered: 3, last_us: '1\\d{5}'})]],
    look: [['shop', 'ping -c 1 stock.shop.test', /1 received/], ['shop', MAP + 'waits', pair('10.7.1.53', 53, {asked: NUMBER, answered: 0, last_us: 0})], ['shop', 'cat /etc/resolv.conf', /\nnameserver 10\.7\.1\.53\nnameserver 10\.7\.1\.54\n$/]],
    untouched: /One of the two name servers has 0 there/, wrong: [quiet('shop', 'echo nameserver 10.7.1.45 > /etc/resolv.conf')], wrongHint: /neither ns-1 nor ns-2/,
    fix: [quiet('shop', 'echo nameserver 10.7.1.54 > /etc/resolv.conf')], after: [['shop', 'ping -c 1 stock.shop.test', /1 received/]]},
  '30-task': {id: 'ebpf-observe-task', task: true, look: [quiet('shop', MAP + 'connects'), ['shop', `cat ${CONF}`, /\ncopies=10\.7\.1\.81:6003\n$/]], untouched: /does not have the program see_connects yet/,
    wrong: [quiet('shop', LOAD)], wrongHint: /loaded, but it is not attached/, fix: [quiet('shop', ATTACH), wait('shop', 8)], unbuilt: /which entry has tried above 0, and opened 0/,
    then: [['shop', MAP + 'connects', pair('10.7.1.81', 6003, {tried: NUMBER, opened: 0})], quiet('shop', `sed -i s/10.7.1.81/10.7.1.82/ ${CONF}`)], after: [['shop', 'bpftool --debug prog load /srv/connects.o /sys/fs/bpf/again; rm /sys/fs/bpf/again', /BEGIN PROG LOAD LOG/]]},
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
  const act = step => run('#term-fix', step);
  async function press(want, message) {
    await page.click('[data-check]');
    await page.waitForFunction(() => /^(Not|Fixed|Right|The check)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 3 * MINUTE});
    const said = (await text('[data-fix-feedback]')).replace(/\s+/g, ' ');
    check(want.test(said), `${message}: ${said.slice(0, 130)}`);
  }

  await page.goto(`${BASE}lessons/${name}/`);
  const dead = await page.evaluate(async () => { const links = [...document.querySelectorAll('main a[href^=".."]')].map(a => a.href); const found = await Promise.all(links.map(async link => (await fetch(link)).ok)); return links.filter((_, i) => !found[i]); });
  check(!dead.length, `every link of the page leads somewhere${dead.length ? ', but not ' + dead.join(' ') : ''}`);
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
    const marks = await page.evaluate(() => { const copy = document.querySelector('main').cloneNode(true); copy.querySelectorAll('pre, .term, textarea').forEach(part => part.remove()); return copy.textContent.match(/.{0,30}(?:(?<!:)\*(?!:)|`).{0,30}/)?.[0]; });
    check(!await page.evaluate(() => [...document.querySelectorAll('main pre.code-block')].some(box => !box.textContent.trim())), 'no program or command is empty');
    check(!marks, `the text has no marks of the document in it${marks ? ': ' + marks : ''}`);
    await fits('step 3');
    if (L.again) {
      await page.click('#step-2');
      await page.click('[data-run]');
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, {timeout: MINUTE});
      check(L.run.test(await text('[data-output]')) && await page.locator('[data-verdict]').isVisible(), 'a second run after Try it prints the same');
      await page.click('#step-3');
    }
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network of the shop/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  // Commands that only look, and commands of the example, on the network to fix, do not mend it.
  for (const step of L.look) await run('#term-fix', step);
  await press(L.untouched, L.task ? 'before anything is done, Check fails, with a hint that is true' : 'after commands of the example, the first Check fails, with a hint that is true');
  for (const step of L.wrong) await act(step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  for (const step of L.fix) await act(step);
  if (L.unbuilt) {
    await press(L.unbuilt, 'the program alone gets the hint about the map');
    for (const step of L.then) await act(step);
  }
  await press(L.task ? /^Right\. Part 1 is done/ : /^Fixed\./, 'the Check passes after the fix');
  if (L.task) await word(page, check);
  for (const step of L.after ?? []) await run('#term-fix', step);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that it is done');
  await shot('5-fixed');
  await fits('the last step');
  await page.reload();
  await page.waitForSelector('[data-donebar]:not([hidden])');
  check((L.task ? /^Right\. Part 1/ : /^Fixed\./).test(await text('[data-fix-feedback]')), 'after a reload the result still shows');
  if (L.task) check(/^Right: --debug/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong option gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: --debug\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['--pretty', /^Not this one.*form of the output/], ['--legacy', /^Not this one.*how bpftool works/], ['--verbose', /^Not this one.*Other programs/], ['verifier', /^Not this one.*Other programs/], ['load', /The option stands in the line above/], ['-', /The option stands in the line above/], ['bpftool prog load', /The option stands/], ['x'.repeat(80), /The option stands/],
    ['--debug', RIGHT], ['--Debug', RIGHT], ['debug', RIGHT], ['-d', RIGHT], ['-D', RIGHT], ['"--debug"', RIGHT], ['\u201c--debug\u201d', RIGHT], ['\u2014debug', RIGHT], ['\u2013debug', RIGHT], ['--debug.', RIGHT], ['-d, --debug', RIGHT], ['-d or --debug', RIGHT], ['the option is --debug', RIGHT],
    ['bpftool --debug prog load /srv/connects.o /sys/fs/bpf/again', RIGHT], ['bpftool -d prog load', RIGHT], ['bpftool prog load --debug', RIGHT], [' --debug ', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed.slice(0, 60)} gets its own reply`);
    if (typed === '--legacy') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === '--verbose') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the option, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/30-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  if (/debug/i.test(await page.locator('main').innerText())) throw new Error('the task shows the option that the learner has to find');
  for (const [name, want] of [['bpftool-prog', /-d, --debug Print all logs available[^]{0,120}from the verifier/], ['bpftool-map', /dump/], ['bpftool-cgroup', /sock_ops/], ['tc-bpf', /direct-action/]]) {
    await page.fill('#term-fix input', `man ${name}`);
    await page.press('#term-fix input', 'Enter');
    await page.waitForFunction(name => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector(`#manuals-dialog article[data-page="${name}.8"]`), name);
    const entry = await page.evaluate(name => document.querySelector(`#manuals-dialog article[data-page="${name}.8"]`).textContent.replace(/\s+/g, ' '), name);
    if (!want.test(entry)) throw new Error(`the manual page of ${name} does not have what the chapter needs`);
    log.push(`  ok man ${name} opens the page that the chapter needs`);
    await page.keyboard.press('Escape');
  }
  await context.close();
}

// After the chapters before it the course goes on with 30.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 29) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 30\.1/.test(next)) throw new Error(`after chapter 29 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 29 the home page goes on with ${next}`);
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
      const state = await page.locator('[data-chapter="ebpf-observe"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 30`); } else log.push('  ok the home page shows chapter 30 as done');
      await page.goto(BASE + 'chapters/ebpf-observe/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter30.png`), fullPage: true});
      if (done !== 4) { failed++; log.push(`  FAILED the chapter page shows ${done} of 4 done`); } else log.push('  ok the chapter page shows all four done');
    }
    await context.close();
    console.log(log.join('\n'));
  }
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
