// The lessons and the task of chapter 27 end to end in a real browser, with the real hosts:
//
//   node tests/chapter27-browser.cjs .work/web [27-1 27-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// word. Then the manual page that the task asks for, and the home and chapter pages. Screenshots
// go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8187, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/;
// Lets a session come up, or a way settle: the same command again until its output is right.
const until = (host, command, want) => [host, command, want, true];
const REPLY = / 0% packet loss/;
const change = (host, name, from, to) => [host, `sed -i s/${from}/${to}/ /etc/bird/${name}.conf`, NONE], restart = host => [host, 'birdc configure', /\nReconfiguration in progress\n/];
const cat = (host, name, want) => [host, `cat /etc/bird/${name}.conf`, want], dots = address => address.replace(/\./g, '\\.');
const add = (host, address) => [host, `ip addr add ${address}/24 dev eth2`, NONE], del = (host, address) => [host, `ip addr del ${address}/24 dev eth2`, NONE];
// One trace between racks: leaf1, one of the spines, and the other leaf when the trace goes on to a host.
const trace = (address, leaf) => until('pc', `traceroute -n -q 1 -w 1 ${address}`, new RegExp(`\\n 1  10\\.0\\.1\\.1  [\\d.]+ ms *\\n 2  10\\.0\\.([12])1\\.1  [\\d.]+ ms *\\n${leaf ? ` 3  10\\.0\\.(?:\\1)${leaf}\\.2  [\\d.]+ ms *\\n 4` : ' 3'}  ${dots(address)}  [\\d.]+ ms *\\n$`));
// The spines that a leaf has for a network: both, or the one with this number.
const both = (host, net, p, l) => until(host, 'ip route', new RegExp(`\\n${dots(net)}/24 proto bird metric 32 *\\n\\tnexthop via ${p}\\.1${l}\\.1 dev eth1 weight 1 *\\n\\tnexthop via ${p}\\.2${l}\\.1 dev eth2 weight 1 *\\n`));
const one = (host, net, p, l, s) => until(host, 'ip route', new RegExp(`\\n${dots(net)}/24 via ${p}\\.${s}${l}\\.1 dev eth${s} proto bird metric 32 *\\n`));
// The sessions of a switch: yes when it is up.
const sessions = (host, want) => until(host, 'birdc show protocols', new RegExp(Object.entries(want).map(([name, yes]) => `\\n${name} +BGP +--- +${yes ? 'up' : 'start'} [^\\n]*`).join('')));
const X = '10\\.0', S = '10\\.7';
const LESSONS = {
  '27-1': {id: 'spine-leaf-1', wrongGuess: 'C', right: 'B', run: /\n 1  10\.0\.1\.1  [^\n]*\n 2  10\.0\.([12])1\.1  [^\n]*\n 3  10\.0\.(?:\1)3\.2  [^\n]*\n 4  10\.0\.3\.10  /, again: true,
    tryIt: [sessions('spine1', {leaf1: 1, leaf2: 1, leaf3: 1}), trace('10.0.2.1'), sessions('leaf1', {spine1: 1, spine2: 1}), ['leaf1', 'birdc show route for 10.0.3.10 all', /as_path: 65100 65003\n[^]*as_path: 65100 65003\n/]],
    look: [sessions('spine1', {leaf1: 1, leaf2: 1, leaf3: 1}), sessions('spine2', {leaf1: 1, leaf2: 0, leaf3: 1}), ['leaf2', 'ip addr', /inet 10\.7\.23\.2\/24 scope global eth2/]],
    untouched: /and spine2 with only two/, wrong: [add('leaf2', '10.7.22.2')], wrongHint: /it still has another one too/, third: /At the start, eth2 had 10\.7\.23\.2/,
    fix: [del('leaf2', '10.7.23.2'), add('leaf2', '10.7.22.2')], after: [sessions('spine2', {leaf1: 1, leaf2: 1, leaf3: 1})]},
  '27-2': {id: 'spine-leaf-2', wrongGuess: 'A', right: 'C', run: /\n 1  10\.0\.1\.1  [^\n]*\n 2  10\.0\.([12])1\.1(?:  [\d.]+ ms){3} *\n 3  10\.0\.(?:\1)2\.2  [^\n]*\n 4  10\.0\.2\.11  /, again: true,
    tryIt: [both('leaf1', '10.0.2.0', X, 1), cat('leaf1', 'ways', /\nmerge paths on;\n$/), trace('10.0.2.12', 2), trace('10.0.2.13', 2), ['spine1', 'ip route', /\n10\.0\.2\.0\/24 via 10\.0\.12\.2 dev eth1 proto bird/]],
    look: [both('leaf1', '10.7.3.0', S, 1), one('leaf3', '10.7.1.0', S, 3, 1), cat('leaf3', 'ways', /\nmerge paths off;\n$/), cat('leaf2', 'ways', /\nmerge paths on;\n$/)],
    untouched: /does BIRD get told to use all equally good ways/, wrong: [change('leaf3', 'ways', 'off', 'on')], wrongHint: /BIRD reads a file only when you tell it to/, third: /The leaf is leaf3\. At the start, its file said merge paths off/,
    fix: [change('leaf3', 'ways', 'off', 'on'), restart('leaf3'), both('leaf3', '10.7.1.0', S, 3)]},
  '27-3': {id: 'spine-leaf-3', wrongGuess: 'A', right: 'B', run: /\n10\.0\.2\.0\/24 proto bird metric 32 *\n\tnexthop via 10\.0\.11\.1 dev eth1 weight 1 *\n\tnexthop via 10\.0\.21\.1 dev eth2 weight 1 *\n10\.0\.3\.0\/24 via 10\.0\.21\.1 dev eth2 proto bird metric 32 *\n/, again: true,
    tryIt: [['spine1', 'ip route', /^(?![^]*10\.0\.3\.0)[^]*10\.0\.2\.0\/24 via/], ['leaf2', 'birdc show route export spine1', /\n10\.0\.3\.0\/24 +unicast \[spine2/], ['spine2', 'pkill bird', NONE], until('leaf1', 'ip route', /^(?![^]*10\.0\.3\.0)[^]*10\.0\.2\.0\/24 via 10\.0\.11\.1/), ['spine2', 'bird', NONE], one('leaf1', '10.0.3.0', X, 1, 2), both('leaf1', '10.0.2.0', X, 1)],
    look: [['pc', 'ping -c 1 10.7.3.1', /From 10\.7\.11\.1 icmp_seq=1 Destination Net Unreachable/], ['leaf1', 'ip route', /\n10\.7\.3\.0\/24 via 10\.7\.11\.1 dev eth1 *\n10\.7\.3\.0\/24 via 10\.7\.21\.1 dev eth2 proto bird metric 32 *\n/]],
    untouched: /the lowest metric wins\. Which one is used/, wrong: [['leaf1', 'ip route replace 10.7.3.0/24 via 10.7.21.1', NONE], ['pc', 'ping -c 1 10.7.3.1', REPLY]], wrongHint: /such a route stays as it is when the next cable breaks/, third: /Somebody typed a route for rack 3 on leaf1, via 10\.7\.11\.1/,
    fix: [['leaf1', 'ip route del 10.7.3.0/24 via 10.7.11.1', NONE], ['pc', 'ping -c 1 10.7.3.1', REPLY], one('leaf1', '10.7.3.0', S, 1, 2)]},
  '27-task': {id: 'spine-leaf-task', task: true, look: [sessions('spine2', {leaf1: 0, leaf2: 1, leaf3: 0}), sessions('spine1', {leaf1: 1, leaf2: 1, leaf3: 1}), one('leaf1', '10.7.3.0', S, 1, 1)], untouched: /leaf1 and spine2 do not agree about a number/,
    wrong: [change('leaf1', 'spine2', 65201, 65200), restart('leaf1'), del('leaf3', '10.7.32.2'), add('leaf3', '10.7.23.2'), sessions('spine2', {leaf1: 1, leaf2: 1, leaf3: 1})], wrongHint: /does its file let it use more than one way/,
    fix: [change('leaf2', 'ways', 'off', 'on'), restart('leaf2'), ['leaf3', 'ip route del 10.7.1.0/24 via 10.7.13.1', NONE], both('leaf3', '10.7.1.0', S, 3)],
    after: [['leaf1', 'ip route get 10.7.3.1', /\n10\.7\.3\.1 via 10\.7\.[12]1\.1 /], ['leaf1', 'ip route get fibmatch 10.7.3.1', /\n10\.7\.3\.0\/24 proto bird metric 32 *\n\tnexthop via 10\.7\.11\.1 [^\n]*\n\tnexthop via 10\.7\.21\.1 /]]},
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
  async function run(term, [host, command, want, again], tries = 15) {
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
    if (again && !want.test(last) && tries) { await page.waitForTimeout(1000); return run(term, [host, command, want, again], tries - 1); }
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
    check(!/[`]|\*\*/.test(said), 'the hint has no marks of the document in it');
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
    const marks = await page.evaluate(() => { const copy = document.querySelector('main').cloneNode(true); copy.querySelectorAll('pre, code, .term').forEach(part => part.remove()); return copy.textContent.match(/.{0,30}[*`].{0,30}/)?.[0]; });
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
    await page.waitForFunction(() => /running: the network with a second spine/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  // Commands that only look, and commands of the example, on the network to fix, do not mend it.
  for (const step of L.look) await run('#term-fix', step);
  await press(L.untouched, L.task ? 'before anything is set, Check fails, with a hint that is true' : 'after commands of the example, the first Check fails, with a hint that is true');
  for (const step of L.wrong) await run('#term-fix', step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  // The third wrong Check has a hint of its own, and offers the answer.
  if (L.third) {
    await reset();
    await press(L.third, 'the third wrong Check says more');
    check(await page.locator('[data-fix-feedback] details').count() === 1, 'the third wrong Check offers the answer');
  }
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
  if (L.task) check(/^Right: fibmatch/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: fibmatch\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['show', /command of its own beside get/], ['nexthop', /words under get/], ['from', /still one way/], ['ip route get oif', /still one way/], ['cached', /shows the list/], ['ip -d route get 10.7.3.1', /options stand before route/], ['-details', /options stand before route/], ['whole', /get a single route/],
    ['Fibmatch', RIGHT], ['"fibmatch"', RIGHT], ['fibmatch.', RIGHT], ['the word fibmatch', RIGHT], ['ip route get fibmatch', RIGHT], ['ip r get fibmatch 10.7.3.1', RIGHT], ['leaf1# ip route get fibmatch 10.7.3.1', RIGHT], ['ip route get 10.7.3.1 fibmatch', RIGHT], ['get fibmatch', RIGHT], ['ip -4 route get fibmatch 10.7.3.1', RIGHT], ['the word is fibmatch', RIGHT], ['ip route get to 10.7.3.1 fibmatch', RIGHT], ['fibmatch', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === 'nexthop') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'from') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the word, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the word shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/27-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/fibmatch/.test(shown)) throw new Error('the task shows the word that the learner has to find');
  await page.fill('#term-fix input', 'man ip-route');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-route"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="ip-route"]').textContent.replace(/\s+/g, ' '));
  if (!/fibmatch ?Return full fib lookup matched route/.test(entry)) throw new Error('the manual page of ip route does not have the answer');
  log.push('  ok man ip-route opens the page with the word of the task');
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  for (const label of runs.length ? runs : ['390-light', '1200-dark']) {
    const [width, theme] = label.split('-'), log = [label];
    const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme});
    const jobs = [...only.map(name => () => lesson(context, name, label, log)), ...(names.length ? [] : [() => manual(browser, log)])];
    // Each page is a whole machine: two at a time.
    await Promise.all([0, 1].map(async () => {
      for (let job; (job = jobs.shift());) await job().catch(error => { failed++; log.push('  FAILED ' + error.message); });
    }));
    if (!names.length && !failed) {
      const page = await context.newPage();
      await page.goto(BASE);
      const state = await page.locator('[data-chapter="spine-leaf"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 27`); } else log.push('  ok the home page shows chapter 27 as done');
      await page.goto(BASE + 'chapters/spine-leaf/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter27.png`), fullPage: true});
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
