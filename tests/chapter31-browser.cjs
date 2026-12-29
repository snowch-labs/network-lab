// The lessons and the task of chapter 31 end to end in a real browser, with the real hosts:
//
//   node tests/chapter31-browser.cjs .work/web [31-1 31-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8191, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, quiet = (host, command) => [host, command, NONE], wait = (host, seconds) => quiet(host, `sleep ${seconds}`);
const esc = text => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'), four = address => address.replaceAll('.', ' '), got = (sent, received) => new RegExp(`${sent} packets transmitted, ${received} received`), ping = (count, address) => `ping -c ${count} -W 1 ${address}`;
const MAP = 'bpftool map dump name blocked', update = address => `bpftool map update name blocked key ${four(address)} value 0 0 0 0`, remove = address => `bpftool map delete name blocked key ${four(address)}`, load = (dev, file) => `ip link set dev ${dev} xdp obj /srv/${file}.o sec xdp`, off = dev => `ip link set dev ${dev} xdp off`;
const entry = (address, dropped) => new RegExp(`"address": \\[${address.split('.').join(',')}\\s+\\]\\s+\\},\\s+"value": \\{\\s+"dropped": ${dropped}\\s`), NUMBER = '[1-9]\\d*', at = (dev, name) => new RegExp(`${dev}@if\\d+: <[A-Z_,]+> mtu 1500 xdp qdisc[^]*prog/xdp id \\d+ name ${name} tag [0-9a-f]{16}`);
const request = (from, to) => `IP ${esc(from)} > ${esc(to)}: ICMP echo request`;
const LESSONS = {
  '31-1': {id: 'xdp-1', wrongGuess: 'A', right: 'B', run: got(3, 0), again: true,
    tryIt: [['cafe', 'ip link show dev eth0', at('eth0', 'no_icmp')], quiet('cafe', off('eth0')), ['cafe', ping(3, '10.0.1.10'), got(3, 3)], quiet('cafe', load('eth0', 'no-icmp')), ['pc', ping(3, '10.0.1.80'), got(3, 0)], quiet('cafe', off('eth0'))],
    look: [['desk', ping(2, '10.7.2.1'), got(2, 0)], ['passer', ping(2, '10.7.1.1'), got(2, 2)], ['library', 'ip link show', at('eth1', 'no_icmp')]],
    untouched: /Is that the side of the street, or the side of the staff/, wrong: [quiet('library', load('eth0', 'no-icmp'))], wrongHint: /still on the side of the staff too/, fix: [quiet('library', off('eth1'))], after: [['desk', ping(2, '10.7.2.1'), got(2, 2)]]},
  '31-2': {id: 'xdp-2', wrongGuess: 'A', right: 'B', run: entry('10.0.1.66', 3), again: true,
    tryIt: [['guest', ping(2, '10.0.1.80'), got(2, 0)], ['cafe', MAP, entry('10.0.1.66', 5)], ['pc', ping(2, '10.0.1.80'), got(2, 2)], quiet('cafe', remove('10.0.1.66')), ['guest', ping(2, '10.0.1.80'), got(2, 2)], quiet('cafe', off('eth0'))],
    look: [['shop', 'tcpdump -n -c 6 icmp', new RegExp(request('10.7.1.66', '10.7.1.80'))], ['shop', MAP, entry('66.1.7.10', 0)]],
    untouched: /number by number/, wrong: [quiet('shop', update('10.7.1.66'))], wrongHint: /the wrong entry is still there/, fix: [quiet('shop', remove('66.1.7.10'))], after: [['shop', MAP, entry('10.7.1.66', NUMBER)]]},
  '31-3': {id: 'xdp-3', wrongGuess: 'C', right: 'B', run: {test: text => new RegExp(`(?:${request('10.0.1.12', '10.0.1.80')}[^\\n]*\\n[^]*){4}4 packets captured`).test(text) && !text.includes('10.0.1.11')}, again: true,
    tryIt: [['cafe', MAP, entry('10.0.1.11', NUMBER)], ['cafe', 'nft list ruleset', /ip saddr 10\.0\.1\.12 counter packets [1-9]\d* bytes \d+ drop/], quiet('cafe', remove('10.0.1.11')), wait('cafe', 1), ['cafe', 'tcpdump -n -c 6 icmp', new RegExp(`(?=[^]*${request('10.0.1.11', '10.0.1.80')})(?=[^]*${request('10.0.1.12', '10.0.1.80')})`)]],
    look: [['customer', 'tcpdump -n -c 2 icmp', /(?:10\.7\.1\.20 > 10\.7\.1\.80: ICMP echo request[^]*){2}/], ['shop', 'nft list ruleset', /ip saddr 10\.7\.1\.20 counter packets 0 bytes 0 accept/]], stops: ['shop', 'tcpdump -n -c 2 icmp', /0 packets captured/],
    untouched: /comes before tcpdump and nft\. Is there one at eth0/, wrong: [['shop', 'ip link show dev eth0', at('eth0', 'drop_blocked')], ['shop', MAP, entry('10.7.1.20', NUMBER)], quiet('shop', remove('10.7.1.66'))], wrongHint: /Now noisy gets answers/,
    fix: [quiet('shop', update('10.7.1.66')), quiet('shop', remove('10.7.1.20'))], after: [['customer', ping(2, '10.7.1.80'), got(2, 2)]]},
  '31-task': {id: 'xdp-task', task: true, look: [['shop', 'tcpdump -n -i any -c 30 icmp', /(?:eth1  In  IP 10\.7\.2\.32 > 10\.7\.2\.80: ICMP echo request[^]*){8}/]], untouched: /has no XDP program yet/,
    wrong: [quiet('shop', load('eth0', 'blocked'))], wrongHint: /sees only the packets from the office/, fix: [quiet('shop', off('eth0')), quiet('shop', load('eth1', 'blocked'))], unbuilt: /its map does not have the address/, unbuiltSays: 'the program alone gets the hint about the address',
    then: [wait('shop', 1), quiet('shop', update('10.7.2.32'))], after: [['shop', MAP, entry('10.7.2.32', NUMBER)], quiet('shop', load('eth1', 'blocked').replace('ip ', 'ip -force ')), wait('shop', 1), ['shop', MAP, /\n\[\]\n$/]]},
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
  // tcpdump finds nothing to show, and Stop ends it.
  if (L.stops) {
    const [host, command, want] = L.stops, line = `${host}# ${command}`;
    await page.click(`#term-fix .term-tabs button[data-host=${host}]`);
    await page.fill('#term-fix input', command);
    await page.press('#term-fix input', 'Enter');
    await page.waitForTimeout(6000);
    check(!/ICMP/.test((await text('#term-fix .term-out')).split(line).at(-1)), `on ${host}, ${command} shows no packet`);
    await page.click('#term-fix [data-term-stop]');
    await page.waitForFunction(() => document.querySelector('#term-fix [data-term-stop]').hidden, null, {timeout: MINUTE});
    check(want.test((await text('#term-fix .term-out')).split(line).at(-1)), 'Stop ends it');
  }
  await press(L.untouched, L.task ? 'before anything is done, Check fails, with a hint that is true' : 'after commands of the example, the first Check fails, with a hint that is true');
  for (const step of L.wrong) await act(step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  for (const step of L.fix) await act(step);
  if (L.unbuilt) {
    await press(L.unbuilt, L.unbuiltSays);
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
  if (L.task) check(/^Right: -force/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong option gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -force\./, OTHER = /^Not this one.*search for overridden/;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['-f', /^Not this one.*-family/], ['xdp off', /^Not this one.*leaves the place empty/], ['xdpdrv', /^Not this one.*who runs the program/], ['override', /^Not this one.*what the option does/], ['link', OTHER], ['-', OTHER], ['ip link set dev eth1 xdp obj', OTHER], ['x'.repeat(80), OTHER],
    ['-force', RIGHT], ['--force', RIGHT], ['-Force', RIGHT], ['force', RIGHT], ['"-force"', RIGHT], ['\u201c-force\u201d', RIGHT], ['\u2014force', RIGHT], ['\u2013force', RIGHT], ['-force.', RIGHT], ['the option is -force', RIGHT], ['ip -force', RIGHT],
    ['ip -force link set dev eth1 xdp obj /srv/blocked.o sec xdp', RIGHT], [' -force ', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed.slice(0, 60)} gets its own reply`);
    if (typed === 'xdp off') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'xdpdrv') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the option, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/31-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  if (/-force/i.test(await page.locator('main').innerText())) throw new Error('the task shows the option that the learner has to find');
  for (const [name, want] of [['ip-link', /-force is passed to ip[^]{0,120}overridden/], ['bpftool-map', /update/], ['tcpdump', /-c count/], ['nft', /counter/]]) {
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

// After the chapters before it the course goes on with 31.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 30) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 31\.1/.test(next)) throw new Error(`after chapter 30 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 30 the home page goes on with ${next}`);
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
      const state = await page.locator('[data-chapter="xdp"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 31`); } else log.push('  ok the home page shows chapter 31 as done');
      await page.goto(BASE + 'chapters/xdp/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter31.png`), fullPage: true});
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
