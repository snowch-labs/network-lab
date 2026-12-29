// The lessons and the task of chapter 22 end to end in a real browser, with the real hosts:
//
//   node tests/chapter22-browser.cjs .work/web [22-1 22-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// word, and Reset network takes away what the learner made. Then the manual page that the task asks for, and
// the home and chapter pages. Screenshots go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8182, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show]. Every command of this chapter runs on box.
const NONE = /# [^\n]*\n$/, NOT_THERE = /Cannot find device|No such file or directory/;
const NO_WAY = /\nping: connect: Network is unreachable\n/, NOBODY = /Destination Host Unreachable/, REPLY = /\n64 bytes from [^\n]* ttl=64 /;
const box = (command, want) => ['box', command, want], quiet = (...commands) => commands.map(command => box(command, NONE));
const inside = (name, command, want) => box(`ip netns exec ${name} ${command}`, want);
const HOST = (name, address) => quiet(`ip netns add ${name}`, `ip link add v-${name} type veth peer name eth0 netns ${name}`, `ip link set v-${name} master home up`, `ip -n ${name} addr add ${address}/24 dev eth0`, `ip -n ${name} link set eth0 up`);
const LESSONS = {
  '22-1': {id: 'namespaces-1', wrongGuess: 'A', right: 'C', run: /^box# [^\n]*\n1: lo: <LOOPBACK> [^\n]* state DOWN [^\n]*\n[^\n]*\n$/, again: true,
    tryIt: [inside('web', 'ping -c 1 127.0.0.1', NO_WAY), box('ping -c 1 127.0.0.1', REPLY), ...quiet('ip netns add db'), box('ip netns', /\ndb\nweb\n$/), ...quiet('ip netns del db')],
    look: [inside('shop', 'wget -qO - 127.0.0.1', /Network is unreachable/), inside('library', 'wget -qO - 127.0.0.1', /\nClosed on Mondays\.\n/), inside('shop', 'ip link', /lo: <LOOPBACK> /), inside('library', 'ip link', /lo: <LOOPBACK,UP,LOWER_UP> /)],
    untouched: /Which word stands between/, wrong: quiet('ip link set lo up'), wrongHint: /Which word stands between/,
    fix: [...quiet('ip netns exec shop ip link set lo up'), inside('shop', 'wget -qO - 127.0.0.1', /\nOpen from 8 to 6\.\n/)]},
  '22-2': {id: 'namespaces-2', wrongGuess: 'A', right: 'B', run: /^box# [^\n]*\n1: lo: [^]*\n2: eth0@if\d+: [^\n]*\n[^\n]* link-netnsid 0\n10: red@if11: [^\n]*\n[^\n]* link-netns web\n$/,
    tryIt: [inside('web', 'ip link', /\n11: blue@if10: /), ...quiet('ip addr add 10.0.5.1/24 dev red', 'ip link set red up', 'ip netns exec web ip addr add 10.0.5.2/24 dev blue', 'ip netns exec web ip link set blue up'), box('ping -c 1 10.0.5.2', REPLY), ...quiet('ip link add green type veth peer name yellow'), box('ip link', /yellow@green: <BROADCAST,MULTICAST,M-DOWN>[^]*green@yellow: /)],
    ranAgain: /\n10: red@if11: /,
    look: [inside('shop', 'ip link', /to-store@if11: <NO-CARRIER,/), inside('guests', 'ip link', /to-shop@if10: /), inside('shop', 'ping -c 1 10.7.2.20', NOBODY), box('ip link set to-shop netns store', NOT_THERE)],
    untouched: /Which one has an interface that the picture does not show/, wrong: quiet('ip netns exec guests ip link set to-shop netns store'), wrongHint: /it lost what it had/,
    fix: [...quiet('ip netns exec store ip addr add 10.7.2.20/24 dev to-shop', 'ip netns exec store ip link set to-shop up'), inside('shop', 'ping -c 1 10.7.2.20', REPLY)]},
  '22-3': {id: 'namespaces-3', wrongGuess: 'A', right: 'C', run: NO_WAY, putBack: true,
    tryIt: [...quiet('ip addr add 10.0.3.1/24 dev sw'), box('ping -c 1 10.0.3.10', REPLY), ...quiet('ip link set sw down'), box('bridge link', /v-web@if2: [^\n]* state disabled [^]*v-mail@if2: [^\n]* state disabled /), inside('mail', 'ping -c 1 10.0.3.10', /0 received/), ...quiet('ip link set sw up')],
    look: [box('bridge link', /v-laptop@if2: [^\n]* master home state forwarding [^\n]*\n\d+: v-printer@if2: [^\n]*\n$/), inside('laptop', 'ping -c 1 10.7.3.30', NOBODY), box('ip link show dev v-camera', /v-camera@if2: <BROADCAST,MULTICAST> /), box('ip addr add 10.0.3.1/24 dev sw', NOT_THERE)],
    untouched: /Which end from the picture has no such line/, wrong: quiet('ip link set v-camera master home'), wrongHint: /But it is off/,
    fix: [...quiet('ip link set v-camera up'), inside('laptop', 'ping -c 1 10.7.3.30', REPLY)]},
  '22-4': {id: 'namespaces-4', wrongGuess: 'A', right: 'B', run: /^box# [^\n]*\n1: lo: (?![^]*eth0)[^]*\n\d+: br-net1: [^]*\n\d+: v-pc-a-0@if2: [^\n]*\n[^\n]* link-netns pc-a\n\d+: v-pc-b-0@if2: [^\n]*\n[^\n]* link-netns pc-b\n$/, again: true,
    tryIt: [box('cat -n /lab/up.sh', /\n +17\tip -n pc-b link set eth0 up\n$/), box('ip -n pc-a link', /\n2: eth0@if\d+: /), ...quiet('sh /lab/down.sh'), box('ip link', /^[^\n]*\n1: lo: [^\n]*\n[^\n]*\n$/), ...quiet('sh /lab/up.sh')],
    look: [box('cat -n /lab/up.sh', /\n +24\tip -n till-1 link set eth0 up\n$/), inside('server', 'ping -c 1 10.7.4.30', NOBODY), ...quiet('sh /lab/down.sh', 'sh /lab/up.sh')],
    untouched: /Compare the lines of till-1/, wrong: quiet('ip -n till-2 link set eth0 up'), wrongHint: /But the file still has its mistake/,
    fix: [...quiet('sed -i 24s/till-1/till-2/ /lab/up.sh', 'sh /lab/down.sh', 'sh /lab/up.sh'), inside('server', 'ping -c 1 10.7.4.30', REPLY)]},
  '22-task': {id: 'namespaces-task', task: true, look: [box('ip netns', NONE), box('ip link', /^[^\n]*\n1: lo: [^\n]*\n[^\n]*\n$/)], untouched: /Begin with a host/,
    wrong: [...HOST('studio', '192.168.7.10'), ...HOST('office', '192.168.7.20')].filter(([, command]) => !/master/.test(command)), wrongHint: /There is no switch with the name home/, reset: true,
    begun: [box('ip netns', NONE), box('ip link', /^[^\n]*\n1: lo: [^\n]*\n[^\n]*\n$/)],
    fix: [...quiet('ip link add home type bridge', 'ip link set home up'), ...HOST('studio', '192.168.7.10'), ...HOST('office', '192.168.7.20'), inside('studio', 'ping -c 1 192.168.7.20', REPLY)],
    late: /studio does not reach itself/, lateFix: quiet('ip -n studio link set lo up', 'ip -n office link set lo up'),
    after: [...quiet('ip netns exec studio sleep 600 &'), box('ip netns pids studio', /\n\d+\n$/), ...quiet('pkill sleep')]},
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
    const cut = await page.evaluate(() => [...document.querySelectorAll('main .code-block, main .table-box, main .intro pre')].filter(box => box.offsetParent && box.scrollWidth > box.clientWidth + 1).map(box => box.textContent));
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
    const marks = await page.evaluate(() => { const copy = document.querySelector('main').cloneNode(true); copy.querySelectorAll('pre, .term').forEach(part => part.remove()); return copy.textContent.match(/.{0,30}[*`].{0,30}/)?.[0]; });
    check(!marks, `the text has no marks of the document in it${marks ? ': ' + marks : ''}`);
    await fits('step 3');
    if (L.again || L.ranAgain) {
      await page.click('#step-2');
      await page.click('[data-run]');
      await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, {timeout: MINUTE});
      check((L.ranAgain ?? L.run).test(await text('[data-output]')) && await page.locator('[data-verdict]').isVisible(), L.ranAgain ? 'a second run after Try it still answers the question' : 'a second run after Try it prints the same');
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
    await page.waitForFunction(() => /running: the network to build/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  for (const step of L.begun ?? []) await run('#term-fix', step);
  for (const step of L.fix) await run('#term-fix', step);
  if (L.late) {
    await press(L.late, 'the last part that is missing gets its hint');
    for (const step of L.lateFix) await run('#term-fix', step);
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
  if (L.task) check(/^Right: pids/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: pids\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['pid', /^Almost.*more than one program/], ['identify', /goes the other way/], ['list', /lists namespaces/], ['list-id', /lists namespaces/], ['ip netns exec studio', /runs a program in the namespace/], ['delete', /about the namespace/], ['ps', /called a process/], ['pgrep -a', /called a process/], ['I think it is pids', /^Almost.*Type it alone/],
    ['PIDS', RIGHT], ['"pids"', RIGHT], ['\u201cpids\u201d', RIGHT], ['pids.', RIGHT], ['pids NAME', RIGHT], ['ip netns pids', RIGHT], ['ip netns pids studio', RIGHT], ['box# ip netns pids studio', RIGHT], ['sudo ip netns pids office', RIGHT], ['the word is pids', RIGHT], ['pids', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === 'identify') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'list') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the word, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the word shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/22-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  if (/\bpids?\b/i.test(await page.locator('main').innerText() + await page.locator('script[data-lesson-manuals]').textContent())) throw new Error('the task shows the word that the learner has to find');
  await page.fill('#term-fix input', 'man ip-netns');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-netns"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="ip-netns"]').textContent.replace(/\s+/g, ' '));
  if (!/ip netns pids NAME - Report processes in the named network namespace/.test(entry)) throw new Error('the manual page of ip netns does not have the answer');
  log.push('  ok man ip-netns opens the page with the word of the task');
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
      const state = await page.locator('[data-chapter="namespaces"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 22`); } else log.push('  ok the home page shows chapter 22 as done');
      await page.goto(BASE + 'chapters/namespaces/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter22.png`), fullPage: true});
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
