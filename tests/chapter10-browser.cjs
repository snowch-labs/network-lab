// The lessons and the task of chapter 10 end to end in a real browser, with the real hosts:
//
//   node tests/chapter10-browser.cjs .work/web [10-1 10-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// option. Then the manual page that the task asks for, and the home and chapter pages. Screenshots
// go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8170, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, SILENT = /bytes of data\.\n\n--- [^\n]*\n1 packets transmitted, 0 received/;
const TIMED_OUT = /^[\w-]+# [^\n]*\nwget: can't connect to remote host \([\d.]+\): Connection timed out\n/, NO_TABLE = /No such file or directory/;
const get = (host, address, want) => [host, `wget -qO - ${address}`, typeof want === 'string' ? new RegExp(`\\n${want.replace(/\./g, '\\.')}\\n`) : want];
const add = (host, rule) => [host, `nft add rule ip ${rule}`, NONE], insert = (host, rule) => [host, `nft insert rule ip ${rule}`, NONE], list = (host, want) => [host, 'nft -a list ruleset', want];
// Takes a rule away with the handle that the last list in the terminal shows, as the learner does.
const take = (host, chain, rule) => [host, shown => `nft delete rule ip ${chain} handle ${shown.split(`\t\t${rule} # handle `).pop().match(/^\d+/)[0]}`, NONE];
const PASS = 'guard passing', IN = 'guard incoming', ANSWERS = 'ct state established,related accept', ECHO = 'icmp type echo-request accept', CLOSED = 'tcp dport 8080 drop';
const LESSONS = {
  '10-1': {id: 'firewalls-1', wrongGuess: 'A', right: 'C', run: /^visitor# [^\n]*\nWelcome to the library\.\n/, again: true,
    tryIt: [get('visitor', '10.0.1.1', TIMED_OUT), add('r1', `${PASS} tcp dport 80 drop`), get('visitor', '10.0.2.80', TIMED_OUT), list('r1', /hook forward [^\n]*\n\t\ttcp dport 80 drop # handle 4\n/), take('r1', PASS, 'tcp dport 80 drop')],
    look: [list('r1', /ip saddr 10\.7\.1\.66 drop # handle \d+\n\t\ttcp dport 80 drop # handle \d+\n/), get('visitor', '10.7.2.80', TIMED_OUT), ['r1', `nft add rule ip ${PASS} tcp dport 80 drop`, NO_TABLE]],
    untouched: /Which rule names the port of the page for everybody/, wrong: [take('r1', 'shield transit', 'tcp dport 80 drop')], wrongHint: /No rule drops port 8080 yet/,
    fix: [add('r1', `shield transit ${CLOSED}`), get('visitor', '10.7.2.80', 'Welcome to the theatre.'), get('visitor', '10.7.2.80:8080', TIMED_OUT)]},
  '10-2': {id: 'firewalls-2', wrongGuess: 'A', right: 'B', run: /^kiosk# [^\n]*\nWelcome to the museum\.\n/, putBack: true,
    tryIt: [['kiosk', 'ping -c 1 10.0.1.80', SILENT], insert('web', `${IN} ip saddr 10.0.1.66 drop`), get('kiosk', '10.0.1.80', TIMED_OUT), list('web', /10\.0\.1\.66 drop # handle 4\n\t\ttcp dport 80 accept # handle 2\n\t\tip saddr 10\.0\.1\.66 drop # handle 3\n/)],
    look: [list('web', /10\.7\.1\.66 drop # handle \d+\n\t\ttcp dport 8080 drop # handle \d+\n\t\tip saddr 10\.7\.1\.0\/24 tcp dport 8080 accept/), get('pc', '10.7.2.80:8080', TIMED_OUT), ['web', `nft insert rule ip ${IN} ip saddr 10.0.1.66 drop`, NO_TABLE]],
    untouched: /Which rule fits it first/, wrong: [insert('web', 'door entry ip saddr 10.7.1.0/24 tcp dport 8080 accept')], wrongHint: /A rule that accepts its packets stands above/, reset: true,
    fix: [list('web', /tcp dport 8080 drop/), take('web', 'door entry', CLOSED), add('web', `door entry ${CLOSED}`), get('pc', '10.7.2.80:8080', 'For the office only.'), get('laptop', '10.7.2.80:8080', TIMED_OUT)]},
  '10-3': {id: 'firewalls-3', wrongGuess: 'A', right: 'C', run: TIMED_OUT, putBack: true,
    tryIt: [['r1', 'tcpdump -n -i any -c 3 icmp', /eth0 +In +IP 10\.0\.1\.10 > 10\.0\.2\.80: ICMP echo request[^]*eth1 +Out IP 10\.0\.1\.10 > 10\.0\.2\.80: ICMP echo request[^]*eth1 +In +IP 10\.0\.2\.80 > 10\.0\.1\.10: ICMP echo reply/], add('r1', `${PASS} ${ANSWERS}`), get('pc', '10.0.2.80', 'Welcome to the printing house.'), ['web', 'ping -c 1 10.0.1.10', SILENT]],
    look: [['shop', 'tcpdump -n -c 2 icmp', /10\.7\.1\.80 > 10\.7\.1\.20: ICMP echo request[^]*10\.7\.1\.20 > 10\.7\.1\.80: ICMP echo reply/], ['shop', 'nft list ruleset', /policy drop;\n\t\ttcp dport 80 accept\n\t\}/], get('shop', '10.7.1.20', TIMED_OUT), ['shop', `nft add rule ip ${PASS} ${ANSWERS}`, NO_TABLE]],
    untouched: /What do all answers have in common/, wrong: [add('shop', 'door entry tcp sport 80 accept')], wrongHint: /so does everybody who sends from port 80/,
    fix: [['shop', 'nft flush chain ip door entry', NONE], add('shop', 'door entry tcp dport 80 accept'), add('shop', `door entry ${ANSWERS}`), get('shop', '10.7.1.20', 'Prices: tyre 12, bell 3, lamp 9.')]},
  '10-4': {id: 'firewalls-4', wrongGuess: 'A', right: 'B', run: TIMED_OUT, putBack: true,
    tryIt: [add('web', `${IN} iifname lo accept`), get('web', '127.0.0.1:8080', 'All programs run.'), get('visitor', '10.0.1.80:8080', TIMED_OUT), ['visitor', 'ping -c 1 10.0.1.80', SILENT], add('web', `${IN} ${ECHO}`), ['visitor', 'ping -c 1 10.0.1.80', /ttl=64 /]],
    look: [['r1', 'tcpdump -n -i any -c 2 icmp', /(eth0 +In +IP 10\.7\.1\.10 > 10\.7\.2\.80: ICMP echo request[^]*){2}/], ['r1', 'nft list ruleset', /policy drop;\n\t\tct state established,related accept\n\t\ttcp dport 80 accept\n\t\}/], ['r1', `nft add rule ip ${IN} ${ECHO}`, NO_TABLE]],
    untouched: /Which host drops it/, wrong: [add('r1', 'shield transit ip saddr 10.7.1.10 accept')], wrongHint: /A rule on r1 lets in more than pings/, reset: true,
    fix: [add('r1', `shield transit ${ECHO}`), ['monitor', 'ping -c 1 10.7.2.80', /ttl=63 /]]},
  '10-task': {id: 'firewalls-task', task: true, look: [['server', 'nft list ruleset', /policy drop;\n\t\tiifname "lo" accept\n\t\}/], get('visitor', '10.7.1.80', TIMED_OUT)], untouched: /Not everybody gets the page at port 80 yet/,
    wrong: ['ct state established accept', 'ip saddr 10.7.3.66 drop', ECHO, 'tcp dport 80 accept', 'ip saddr 10.7.1.10 tcp dport 8080 accept'].map(rule => add('server', `${IN} ${rule}`)), wrongHint: /The short page arrives, and the long one stops/,
    fix: [insert('server', `${IN} ${ANSWERS}`), get('visitor', '10.7.1.80/times.txt', 'This is the last line.'), get('server', '10.7.3.50', 'News of the day.'), get('admin', '10.7.1.80:8080', 'For the admin only.')],
    after: [['server', 'nft -c -f /etc/nftables.d/new.conf', /new\.conf:8:[^\n]* Error: syntax error[^\n]*\n\t\ttcp dport 80 acept\n/], ['server', 'sed -i s/acept/accept/ /etc/nftables.d/new.conf', NONE], ['server', 'nft -c -f /etc/nftables.d/new.conf', NONE]]},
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
    const marks = await page.evaluate(() => { const copy = document.querySelector('main').cloneNode(true); copy.querySelectorAll('pre, .term').forEach(part => part.remove()); return copy.textContent.match(/.{0,30}[*`].{0,30}/)?.[0]; });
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
    await page.waitForFunction(() => /running: the network to protect/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  if (L.task) check(/^Right: -c/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -c, or --check\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['c', /^Almost.*begins with a dash/], ['-check', /^Almost/], ['check', /^Almost/], ['-f', /puts the rules in place/], ['nft -f /etc/nftables.d/new.conf', /puts the rules in place/], ['--optimize', /just above it/], ['-a', /how nft prints/], ['--handle', /how nft prints/], ['-i', /applies nothing/], ['test', /applies nothing/], ['-echo', /applies nothing/], ['-ch', /applies nothing/], ['ping -c 1 10.7.1.80', /applies nothing/], ['/'.repeat(30) + ' x', /applies nothing/], ['nft -check', /^Almost.*begins with a dash/], ['nft -f -c', /^Almost.*Type it alone/], ['I think it is -c', /^Almost.*Type it alone/], ['\u2014file', /puts the rules in place/],
    ['-C', RIGHT], ['--check', RIGHT], ['\u2014check', RIGHT], ['"-c"', RIGHT], ['\u201c-c\u201d', RIGHT], ['-c.', RIGHT], ['-c, --check', RIGHT], ['-c or --check', RIGHT], ['nft -c', RIGHT], ['-c -f', RIGHT], ['nft -cf /etc/nftables.d/new.conf', RIGHT], ['nft -f /etc/nftables.d/new.conf -c', RIGHT], ['nft --check --file /etc/nftables.d/new.conf', RIGHT], ['nft -c -f /etc/nftables.d/new.conf', RIGHT], ['server# nft -c -f /etc/nftables.d/new.conf', RIGHT], ['sudo nft -c -f /etc/nftables.d/new.conf', RIGHT], ['nft -c -f/etc/nftables.d/new.conf', RIGHT], ['nft "-c" -f /etc/nftables.d/new.conf', RIGHT], ['"-c" or "--check"', RIGHT], ['-c/--check', RIGHT], ['-c (--check)', RIGHT], ['the option -c', RIGHT], ['-c|--check', RIGHT], ['\\u2011\\u2011check', RIGHT], ['\u2014c', RIGHT], ['-c', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the option ${typed} gets its own reply`);
    if (typed === '-check') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'check') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the option, and the task's page does not give away either answer.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the option shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/10-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/--check|\bnft -c\b|(^|\s)-c\s(?!1)/.test(shown)) throw new Error('the task shows the option that the learner has to find');
  await page.fill('#term-fix input', 'man nft');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="nft"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="nft"]').textContent.replace(/\s+/g, ' '));
  if (!/-c, --check ?Check commands validity without actually applying the changes\./.test(entry)) throw new Error('the manual page of nft does not have the answer');
  log.push('  ok man nft opens the page with the option of the task');
  await context.close();
}

// After chapter 9 the course goes on with 10.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 9) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 10\.1/.test(next)) throw new Error(`after chapter 9 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 9 the home page goes on with ${next}`);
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
      const state = await page.locator('[data-chapter="firewalls"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 10`); } else log.push('  ok the home page shows chapter 10 as done');
      await page.goto(BASE + 'chapters/firewalls/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter10.png`), fullPage: true});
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
