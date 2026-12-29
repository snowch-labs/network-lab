// The lessons and the task of chapter 9 end to end in a real browser, with the real hosts:
//
//   node tests/chapter9-browser.cjs .work/web [9-1 9-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8169, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, SILENT = /bytes of data\.\n\n--- [^\n]*\n1 packets transmitted, 0 received/;
const REFUSED = /^visitor# [^\n]*\nwget: can't connect to remote host \([\d.]+\): Connection refused\n/;
const flush = (host, chain) => [host, `nft flush chain ip ${chain}`, NONE], add = (host, rule) => [host, `nft add rule ip ${rule}`, NONE];
const POST = 'nat postrouting', PRE = 'nat prerouting';
const LESSONS = {
  '9-1': {id: 'nat-1', wrongGuess: 'B', right: 'C', run: SILENT, again: true,
    tryIt: [add('r1', `${POST} oifname eth1 masquerade`), ['pc', 'ping -c 1 198.51.100.80', /from 198\.51\.100\.80: icmp_seq=1 ttl=62 /], ['r1', 'nft list ruleset', /\toifname "eth1" masquerade\n/], flush('r1', POST)],
    look: [['pc', 'ping -c 1 198.51.100.80', SILENT], ['r1', 'ip route', /default via 192\.0\.2\.1 dev eth0/], ['r1', 'nft list ruleset', /\toifname "eth1" masquerade\n/], add('r1', `${POST} oifname eth1 masquerade`)],
    untouched: /Does the rule name the same one/, wrong: [add('r1', `${POST} oifname eth0 masquerade`)], wrongHint: /a rule still changes packets that go into the office/,
    fix: [flush('r1', POST), add('r1', `${POST} oifname eth0 masquerade`), ['pc', 'ping -c 1 198.51.100.80', /ttl=62 /]]},
  '9-2': {id: 'nat-2', wrongGuess: 'A', right: 'B', run: SILENT, putBack: true,
    tryIt: [['web', 'nft list ruleset', /policy accept;\n\t\tip saddr 203\.0\.113\.2 drop\n/], ['web', 'nft delete table ip guard', NONE], ['pc-2', 'ping -c 1 203.0.113.80', /ttl=63 /],
      ['r1', 'tcpdump -n -i any -c 4 icmp', /eth0 +In +IP 10\.0\.1\.10 > 203\.0\.113\.80: ICMP echo request[^]*eth1 +Out IP 203\.0\.113\.2 > 203\.0\.113\.80: ICMP echo request[^]*203\.0\.113\.80 > 203\.0\.113\.2: ICMP echo reply/]],
    look: [['web', 'tcpdump -n -c 2 icmp', /(IP 203\.0\.113\.7 > 203\.0\.113\.80: ICMP echo request[^]*){2}/], ['web', 'nft list ruleset', /policy drop;\n\t\tip saddr 10\.7\.1\.10 accept\n/], ['web', 'nft delete table ip guard', /No such file or directory/]],
    untouched: /never sees the address that the pc has at home/, wrong: [add('web', 'guests incoming ip saddr 100.64.0.2 accept')], wrongHint: /web does not see that one either/,
    fix: [add('web', 'guests incoming ip saddr 203.0.113.7 accept'), ['pc', 'ping -c 1 203.0.113.80', /ttl=62 /], ['stranger', 'ping -c 1 203.0.113.80', SILENT]]},
  '9-3': {id: 'nat-3', wrongGuess: 'B', right: 'A', run: REFUSED, putBack: true,
    tryIt: [add('r1', `${PRE} iifname eth1 tcp dport 80 dnat to 10.0.1.80`), ['visitor', 'wget -qO - 203.0.113.2', /\nWelcome to the bakery\.\n/], ['r1', 'tcpdump -n -q -i any -c 4 tcp', /IP 203\.0\.113\.50\.\d+ > 203\.0\.113\.2\.80: tcp \d+\n[^]*> 10\.0\.1\.80\.80: tcp/]],
    look: [['visitor', 'wget -qO - 203.0.113.7:8080', /\nPrinter: 3 jobs are waiting\.\n/], ['r1', 'nft list ruleset', /\tiifname "eth1" tcp dport 8080 dnat to 10\.7\.1\.30:80\n/], add('r1', `${PRE} iifname eth1 tcp dport 80 dnat to 10.0.1.80`)],
    untouched: /Which host in the picture has it/, wrong: [add('r1', `${PRE} iifname eth1 tcp dport 8080 dnat to 10.7.1.80:80`)], wrongHint: /r1 takes the first rule that fits/,
    fix: [flush('r1', PRE), ['visitor', 'wget -qO - 203.0.113.7:8080', REFUSED], add('r1', `${PRE} iifname eth1 tcp dport 8080 dnat to 10.7.1.80:80`), ['visitor', 'wget -qO - 203.0.113.7:8080', /\nWelcome to the flower shop\.\n/]]},
  '9-task': {id: 'nat-task', task: true, look: [['r1', 'nft list ruleset', /hook postrouting priority srcnat; policy accept;\n\t\}/], ['pc', 'ping -c 1 198.51.100.50', /Destination Net Unreachable/], ['visitor', 'wget -qO - 203.0.113.2', /Connection timed out/]], untouched: /no default route through isp/,
    wrong: [['r1', 'ip route add default via 203.0.113.1', NONE], add('r1', `${POST} oifname eth1 masquerade`), ['pc', 'ping -c 1 198.51.100.50', /ttl=62 /], add('r1', `${PRE} iifname eth1 tcp dport 80 dnat to 10.7.1.80:8080`)], wrongHint: /web has no route to it/,
    fix: [['web', 'ip route add default via 10.7.1.1', NONE], ['pc', 'wget -qO - 198.51.100.50', /\nGreetings from far away\.\n/], ['visitor', 'wget -qO - 203.0.113.2', /\nWelcome to the bookshop\.\n/]],
    after: [add('r1', `${PRE} iifname eth1 tcp dport 81 redirect to :8000`), ['visitor', 'wget -qO - 203.0.113.2:81', /\nRouter r1: all is well\.\n/]]},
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
    // The line that the guess is about shows without a scroll inside the output.
    if (L.shows) check(await page.evaluate(want => {
      const box = document.querySelector('[data-output]'), text = box.lastChild, at = text.data.indexOf(want), range = document.createRange();
      range.setStart(text, 0);
      range.setEnd(text, at + 1);
      return at > 0 && range.getBoundingClientRect().bottom <= box.getBoundingClientRect().bottom;
    }, L.shows), `the output shows down to "${L.shows.replace(/\s+/g, ' ')}" without a scroll`);
    await fits('step 2');
    await page.click('[data-go-why]');
    check(await page.locator('[data-explain] .takeaway').isVisible(), 'step 3 explains what happened');
    for (const step of L.tryIt) await run('#term-example', step);
    await shot('3-why');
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
    await page.waitForFunction(() => /running: the network to set up/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  for (const step of L.after ?? []) await (step === 'reset' ? reset() : run('#term-fix', step));
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that it is done');
  await shot('5-fixed');
  await fits('the last step');
  await page.reload();
  await page.waitForSelector('[data-donebar]:not([hidden])');
  check((L.task ? /^Right\. Part 1/ : /^Fixed\./).test(await text('[data-fix-feedback]')), 'after a reload the result still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: redirect\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['dnat', /the word of a port forward/], ['dnat to :8000', /the word of a port forward/], ['snat', /where a packet comes from/], ['Masquerade', /where a packet comes from/], ['tproxy', /hands a packet to a program/], ['fwd', /another interface/], ['the word redirect', /^Almost.*Type it alone/], ['forward', /four words/], ['redirected', /four words/],
    ['REDIRECT', RIGHT], ['"redirect"', RIGHT], ['\u201credirect\u201d', RIGHT], ['redirect.', RIGHT], ['redirect to', RIGHT], ['`redirect`', RIGHT], ['redirect [to :PORT_SPEC]', RIGHT], ['iifname eth1 tcp dport 81 redirect to :8000', RIGHT], ['redirect to :8000', RIGHT], ['redirect to :PORT_SPEC', RIGHT], ['tcp dport 81 redirect to :8000', RIGHT], ['nft add rule ip nat prerouting iifname eth1 tcp dport 81 redirect to :8000', RIGHT], ['redirect', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
  }
}

// The manual page that the task names has the option, and the task's page does not give away either answer.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/9-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/redirect/i.test(shown)) throw new Error('the task shows the word that the learner has to find');
  await page.fill('#term-fix input', 'man nft');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="nft"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="nft"]').textContent.replace(/\s+/g, ' '));
  if (!/The redirect statement is a special form of dnat which always translates the destination address to the local host.s one\./.test(entry)) throw new Error('the manual page of nft does not have the answer');
  log.push('  ok man nft opens the page with the word of the task');
  await context.close();
}

// After chapter 8 the course goes on with 9.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 8) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 9\.1/.test(next)) throw new Error(`after chapter 8 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 8 the home page goes on with ${next}`);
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
      const state = await page.locator('[data-chapter="nat"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 9`); } else log.push('  ok the home page shows chapter 9 as done');
      await page.goto(BASE + 'chapters/nat/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter9.png`), fullPage: true});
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
