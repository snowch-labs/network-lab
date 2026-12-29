// The lessons and the task of chapter 13 end to end in a real browser, with the real hosts:
//
//   node tests/chapter13-browser.cjs .work/web [13-1 13-task ...] [390-light 1200-dark ...]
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
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8173, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, esc = text => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const quiet = (host, command) => [host, command, NONE];
const nc = (host, text, options, address, port, want) => [host, `echo ${text} | nc ${options} ${address} ${port}`, new RegExp(`\\n${esc(want)}\\n$`)];
const OPENED = (address, port) => `Connection to ${address} ${port} port [tcp/*] succeeded!`, REFUSED = (address, port) => `nc: connect to ${address} port ${port} (tcp) failed: Connection refused`;
const listens = (at, program) => new RegExp(`LISTEN +0 +\\d+ +${esc(at)} +0\\.0\\.0\\.0:\\* +users:\\(\\("${program}",`);
const NO_TABLE = /No such file or directory/, STOCK = '/etc/stock/stock.conf', APP = '/etc/app/app.conf', RESULTS = '/etc/results/results.conf';
const LESSONS = {
  '13-1': {id: 'tcp-connections-1', wrongGuess: 'A', right: 'C', run: /Flags \[S\],[^\n]*\n[^\n]*Flags \[S\.\],[^\n]*\n[^\n]*Flags \[\.\],[^\n]*\n[^\n]*Flags \[P\.\], seq 1:6, ack 1, win 64240, length 5\n/, again: true,
    tryIt: [['cafe', 'tcpdump -n -c 8 tcp', /(?:Flags \[F\.\][^]*){2}8 packets captured/], nc('pc', 'soup', '-v -N', '10.0.1.80', 5001, OPENED('10.0.1.80', 5001)), nc('pc', 'soup', '-v -N', '10.0.1.80', 5002, REFUSED('10.0.1.80', 5002))],
    look: [['server', 'tcpdump -n -c 24 tcp', /10\.7\.1\.80\.6002 > 10\.7\.1\.[12]0\.\d+: Flags \[R\.\]/], ['server', 'ss -ltnp', listens('0.0.0.0:6020', 'stock')], ['server', `cat ${STOCK}`, /\nport=6020\n/]],
    untouched: /What comes back, and from which port of the server/, wrong: [quiet('server', `sed -i s/6020/6001/ ${STOCK}`), quiet('server', 'pkill stock')], wrongHint: /port 6001 belongs to prices/,
    fix: [quiet('server', `sed -i s/6001/6002/ ${STOCK}`), quiet('server', 'pkill stock')]},
  '13-2': {id: 'tcp-connections-2', wrongGuess: 'A', right: 'B', run: /seq 1:22, ack 1, win 64240, length 21\n[^\n]*\[\.\], ack 22, win 64219, length 0\n[^\n]*seq 22:26, ack 1, win 64240, length 4\n[^\n]*\[\.\], ack 26, win 64215, length 0\n$/, again: true,
    tryIt: [['cafe', 'tcpdump -n -r /srv/bar.pcap', /seq 1:17, ack 5[^\n]*\n[^\n]*\[\.\], ack 17/], ['cafe', 'cat /srv/kitchen.txt', /\nsoup for the kitchen\ntea\n$/]],
    look: [['station', 'cat /srv/weather.txt', /\nwind 12 from the west\nwaves 2 metres\n$/], ['buoy', 'tcpdump -n -r /srv/buoy.pcap', /\[\.\], ack 38[^\n]*\n(?:[^\n]*seq 38:126, ack 1[^\n]*\n){3}/], ['station', 'tcpdump -n -r /srv/bar.pcap', NO_TABLE]],
    untouched: /What does the number after ack say/, wrong: [quiet('buoy', 'echo 37 > /etc/buoy/from')], wrongHint: /The station has byte 37 already/,
    fix: [quiet('buoy', 'echo 38 > /etc/buoy/from')]},
  '13-3': {id: 'tcp-connections-3', wrongGuess: 'A', right: 'C', run: /\nTIME-WAIT +0 +0 +10\.0\.1\.10:\d+ +10\.0\.1\.80:5002/, again: true,
    tryIt: [['cafe', 'ss -tan', /ESTAB +0 +0 +10\.0\.1\.80:\d+ +10\.0\.1\.90:5003/], ['cafe', 'ss -tanp', /\("player",/], nc('pc', 'tea', '-N', '10.0.1.80', 5002, 'Bar: I have it.'), ['pc', 'ss -tan', /(?:\nTIME-WAIT [^\n]*){2}/]],
    look: [['server', 'ss -tanp', /(?:CLOSE-WAIT [^\n]*\("seats",[^]*){3}/], ['server', 'ss -tan', /TIME-WAIT +0 +0 +10\.7\.1\.80:6002/]],
    untouched: /Which lines have it, and which program stands at their end/, wrong: [quiet('server', 'pkill snacks')], wrongHint: /The screen in the kitchen has lost its connection/, reset: true,
    fix: [quiet('server', 'pkill seats')]},
  '13-4': {id: 'tcp-connections-4', wrongGuess: 'A', right: 'B', run: /\(10\.0\.2\.80\): Connection refused\n$/,
    tryIt: [quiet('r1', 'nft flush chain ip guard passing'), quiet('r1', 'nft add rule ip guard passing tcp dport 80 drop'), ['pc', 'wget -qO - 10.0.2.80', /Connection timed out\n$/], quiet('r1', 'nft flush chain ip guard passing'), quiet('web', 'pkill httpd'), ['pc', 'wget -qO - 10.0.2.80', /Connection refused\n$/]],
    look: [['reader', 'tcpdump -n -c 4 tcp or icmp', /IP 10\.7\.2\.2 > 10\.7\.1\.10: ICMP 10\.7\.3\.80 tcp port 80 unreachable, length 52/], ['r2', 'nft list ruleset', /echo-request accept\n\t\treject\n/], ['r2', 'nft flush chain ip guard passing', NO_TABLE]],
    untouched: /From which address does it come/, wrong: [quiet('r2', 'nft add rule ip shield transit tcp dport 80 accept')], wrongHint: /it stands below reject/,
    fix: [quiet('r2', 'nft insert rule ip shield transit tcp dport 80 accept')]},
  '13-5': {id: 'tcp-connections-5', wrongGuess: 'C', right: 'A', run: /\nESTAB +0 +0 +10\.0\.1\.10:\d+ +10\.0\.1\.80:5001/, putBack: true,
    tryIt: [['server', 'ss -tan', /^[^\n]*\n[^\n]*\nLISTEN [^\n]*\n$/], quiet('phone', 'echo hello > /srv/say.txt'), ['phone', 'sleep 3', NONE], ['phone', 'ss -tan', /^[^\n]*\n[^\n]*\n$/]],
    look: [['r1', 'sysctl net.netfilter.nf_conntrack_tcp_timeout_established', / = 5\n$/], ['phone', `cat ${APP}`, /\nkeepalive=no\nidle=60\n$/], ['phone', 'ss -tno', /^(?!.*keepalive,).*ESTAB/s]],
    untouched: /Which setting of the app makes the kernel ask/, wrong: [quiet('phone', `sed -i s/keepalive=no/keepalive=yes/ ${APP}`), quiet('phone', `sed -i s/idle=60/idle=8/ ${APP}`), quiet('phone', 'pkill app')], wrongHint: /the number after idle= does not fit/,
    fix: [quiet('phone', `sed -i s/idle=8/idle=3/ ${APP}`), quiet('phone', 'pkill app'), ['phone', 'sleep 3', NONE], ['phone', 'ss -tno', /timer:\(keepalive,/]]},
  '13-task': {id: 'tcp-connections-task', task: true, look: [nc('desk', 'blood', '-v -N -w 2', '10.7.2.80', 6077, 'nc: connect to 10.7.2.80 port 6077 (tcp) timed out: Operation now in progress'), ['lab', 'ss -ltnp', listens('0.0.0.0:6070', 'results')], ['r1', 'nft -a list ruleset', /tcp dport 6077 drop # handle \d+\n/]], untouched: /On r1, read the list from the top/,
    // The rule's number stands in the list on the same tab.
    wrong: [['r1', out => `nft delete rule ip shield transit handle ${out.match(/6077 drop # handle (\d+)/)[1]}`, NONE], nc('desk', 'blood', '-v -N -w 2', '10.7.2.80', 6077, REFUSED('10.7.2.80', 6077))], wrongHint: /This time it is lab itself/,
    fix: [quiet('lab', `sed -i s/6070/6077/ ${RESULTS}`), quiet('lab', 'pkill results'), ['lab', 'sleep 2', NONE], nc('desk', 'blood', '-v -N -w 2', '10.7.2.80', 6077, `${OPENED('10.7.2.80', 6077)}\nBlood: all is well.`)],
    after: [['lab', 'tcpdump -n -r /srv/desk.pcap', /\[S\.\][^]*seq 1:7, ack 1[^]*seq 1:21, ack [78][^]*\[\.\], ack 22/], ['lab', 'sysctl net.ipv4.tcp_keepalive_time', / = 7200\n$/]]},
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
    await page.waitForFunction(() => /running: the network with the ward/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  if (L.task) check(/^Right: tcp_keepalive_time/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong name gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: tcp_keepalive_time\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['tcp_keepalive_intvl', /^Not this one.*between two questions/], ['tcp_keepalive_probes', /^Not this one.*how many questions/], ['tcp keepalive time', /^Almost.*one word/], ['keepalive_time', /^Almost.*one word/], ['tcp-keepalive-time', /^Almost/], ['tcp_keepalive_time or tcp_keepalive_intvl', /look for the word keepalive/],
    ['SO_KEEPALIVE', /for one connection/], ['tcp_keepidle', /for one connection/], ['keepalive', /^Not quite.*Three settings/], ['tcp_keepalive', /^Not quite/], ['net.netfilter.nf_conntrack_tcp_timeout_established', /a firewall that forgets/], ['net.ipv4.tcp_keepalive_intvl', /between two questions/], ['7200', /look for the word keepalive/], ['tcp_fin_timeout', /look for the word keepalive/], ['_'.repeat(80), /look for the word/],
    ['Tcp_keepalive_time', RIGHT], ['TCP_KEEPALIVE_TIME', RIGHT], ['"tcp_keepalive_time"', RIGHT], ['\u201ctcp_keepalive_time\u201d', RIGHT], ['tcp_keepalive_time.', RIGHT], ['the setting tcp_keepalive_time', RIGHT], ['net.ipv4.tcp_keepalive_time', RIGHT], ['net.ipv4.tcp_keepalive_time = 7200', RIGHT], ['tcp_keepalive_time=60', RIGHT], ['tcp_keepalive_time 7200', RIGHT], ['net.ipv4.tcp_keepalive_time: 7200', RIGHT], ['sysctl -n net.ipv4.tcp_keepalive_time', RIGHT], ['tcp_keepalive_time (integer; default: 7200; since Linux 2.2)', RIGHT], ['it is tcp_keepalive_time?', RIGHT],
    ['sysctl net.ipv4.tcp_keepalive_time', RIGHT], ['sysctl -w net.ipv4.tcp_keepalive_time=60', RIGHT], ['lab# sysctl net.ipv4.tcp_keepalive_time', RIGHT], ['/proc/sys/net/ipv4/tcp_keepalive_time', RIGHT], ['tcp_keepalive_time', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === 'tcp_keepalive_probes') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'tcp keepalive time') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the setting, and the task's page gives away neither the setting nor the faults.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the name shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/13-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/tcp_keepalive|6070|\bdrops?\b/.test(shown.replace(/Reject in place of drop/g, ''))) throw new Error('the task shows the setting or a fault that the learner has to find');
  for (const [name, want] of [['tcp', /tcp_keepalive_time.*The number of seconds a connection needs to be idle before TCP begins/], ['nc', /-N ?shutdown/i]]) {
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

// After the chapters before it the course goes on with 13.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 12) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 13\.1/.test(next)) throw new Error(`after chapter 12 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 12 the home page goes on with ${next}`);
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
      const state = await page.locator('[data-chapter="tcp-connections"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 13`); } else log.push('  ok the home page shows chapter 13 as done');
      await page.goto(BASE + 'chapters/tcp-connections/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter13.png`), fullPage: true});
      if (done !== 6) { failed++; log.push(`  FAILED the chapter page shows ${done} of 6 done`); } else log.push('  ok the chapter page shows all six done');
    }
    await context.close();
    console.log(log.join('\n'));
  }
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
