// The lessons and the task of chapter 26 end to end in a real browser, with the real hosts:
//
//   node tests/chapter26-browser.cjs .work/web [26-1 26-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. Programs are changed in their
// field and saved, as a learner does. The task also has its word. Then the manual pages that the chapter names, and the home and chapter pages. Screenshots
// go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8186, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show]. A step {file, from, to} changes a program in its field and saves it.
const NONE = /# [^\n]*\n$/, esc = text => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const quiet = (host, command) => [host, command, NONE], tcc = (host, name) => quiet(host, `tcc -o /srv/${name} /srv/${name}.c`);
const edit = (name, from, to) => ({file: `/srv/${name}.c`, from, to});
const listens = (at, program) => new RegExp(`LISTEN +0 +\\d+ +${esc(at)} +0\\.0\\.0\\.0:\\* +users:\\(\\("${program}",`);
const socket = '\\nsocket\\(AF_INET, SOCK_STREAM, IPPROTO_IP\\) = \\d+\\n', connect = (address, port, back) => `connect\\(\\d+, \\{sa_family=AF_INET, sin_port=htons\\(${port}\\), sin_addr=inet_addr\\("${esc(address)}"\\)\\}, 16\\) = ${back}\\n`;
const REFUSED = '-1 ECONNREFUSED \\(Connection refused\\)', NODELAY = 'int c = accept(s, NULL, NULL), n;';
const RECORDED = /seq 8:13, ack 4[^\n]*\n[^\n]*\[\.\], ack 13[^\n]*\n[^\n]*seq 13:15, ack 4/;
// The task's two programs, from the answer that the page offers.
const SERVER = '  int s = socket(AF_INET, SOCK_STREAM, 0);\n  struct sockaddr_in me = {0};\n  me.sin_family = AF_INET;\n  me.sin_port = htons(6001);\n  me.sin_addr.s_addr = htonl(INADDR_ANY);\n  if (bind(s, (struct sockaddr *)&me, sizeof me) < 0) {\n    perror("bind");\n    return 1;\n  }\n  listen(s, 5);\n';
const LOOP = '  for (;;) {\n    int c = accept(s, NULL, NULL);\n    char line[100];\n    read(c, line, sizeof line);\n    write(c, "Good morning.\\n", 14);\n    close(c);\n  }\n', ONCE = LOOP.replace('for (;;) ', '');
// With a letter that has two bytes.
const CLIENT = '  int s = socket(AF_INET, SOCK_STREAM, 0);\n  struct sockaddr_in to = {0};\n  to.sin_family = AF_INET;\n  to.sin_port = htons(6001);\n  to.sin_addr.s_addr = inet_addr("10.7.1.80");\n  if (connect(s, (struct sockaddr *)&to, sizeof to) < 0) {\n    perror("connect");\n    return 1;\n  }\n  write(s, "Olé!\\n", 6);\n  char line[100];\n  int n = read(s, line, sizeof line);\n  write(1, line, n);\n';
const LESSONS = {
  '26-1': {id: 'sockets-c-1', wrongGuess: 'A', right: 'C', run: /\nsendto gave back 5\n$/, again: true,
    tryIt: [quiet('pc', 'sed -i s/5001/5002/ /srv/order.c'), tcc('pc', 'order'), ['pc', '/srv/order', /\nsendto gave back 5\n$/], ['cafe', 'sleep 1', NONE], ['cafe', 'cat /srv/bar.txt', /\n[\d:]{8} 10\.0\.1\.10: soup\n$/]],
    look: [['station', 'tcpdump -n -c 2 udp', /10\.7\.1\.10\.\d+ > 10\.7\.1\.80\.28951: UDP, length 11/], ['station', 'ss -lunp', /0\.0\.0\.0:6001 +0\.0\.0\.0:\* +users:\(\("log",/], tcc('sensor', 'report'), ['station', 'cat /srv/log.txt', NONE]],
    untouched: /Compare two ports/, wrong: [edit('report', 'to.sin_port = 6001', 'to.sin_port = htonl(6001)'), tcc('sensor', 'report')], wrongHint: /htonl is for numbers of four bytes/,
    fix: [edit('report', 'htonl', 'htons')], unbuilt: /still made from an older one/, then: [tcc('sensor', 'report')]},
  '26-2': {id: 'sockets-c-2', wrongGuess: 'A', right: 'B', run: /\nnc: connect to 10\.0\.1\.80 port 5001 \(tcp\) failed: Connection refused\n$/, again: true,
    tryIt: [['pc', 'echo tea | nc -N 10.0.1.80 5002', /\nTea is ready\.\n$/], ['pc', 'echo tea | nc -N 10.0.1.80 5002', /\nTea is ready\.\n$/], ['cafe', 'ss -ltnp', listens('0.0.0.0:5002', 'bar')], ['cafe', 'cat -n /srv/bar.c', /\n +\d+\s+for \(;;\) \{\n/]],
    look: [['server', '/srv/tickets', /\nbind: Cannot assign requested address\n$/], ['desk', 'echo hello | nc -v -N 10.7.1.80 6001', /Connection refused\n$/], tcc('server', 'tickets')],
    untouched: /Nobody listens at port 6001/, wrong: [edit('tickets', '10.7.1.8', '127.0.0.1'), tcc('server', 'tickets'), ['server', 'sleep 2', NONE]], wrongHint: /There only programs on the server itself reach it/,
    fix: [edit('tickets', '127.0.0.1', '0.0.0.0'), tcc('server', 'tickets')], unbuilt: /the old one still runs/, then: [quiet('server', 'pkill tickets'), ['server', 'sleep 2', NONE], ['desk', 'echo hello | nc -v -N 10.7.1.80 6001', /succeeded!\n12 tickets left\.\n$/]]},
  '26-3': {id: 'sockets-c-3', wrongGuess: 'C', right: 'B', run: new RegExp(`${socket}${connect('10.0.1.80', 5001, REFUSED)}No order today\\.\\n\\+\\+\\+ exited with 1 \\+\\+\\+\\n$`), again: true,
    tryIt: [['pc', 'strace -e trace=network /srv/tea', new RegExp(`${connect('10.0.1.80', 5002, '0')}send\\(3, "tea\\\\n", 4, 0\\) += 4\\nrecv\\(3, "Tea is ready\\.\\\\n", 100, 0\\) += 14\\nTea is ready\\.\\n\\+\\+\\+ exited with 0`)], ['pc', 'cat -n /srv/tea.c', /\n +\d+\s+if \(connect\(s,\n/]],
    look: [['till', '/srv/till', /\nSorry\.\n$/], ['till', 'strace -e trace=network /srv/till', new RegExp(`${connect('10.7.1.80', 6001, '0')}[^]*${connect('10.7.1.80', 6012, REFUSED)}[^]*${connect('10.7.1.80', 6003, '0')}`)], ['server', 'ss -ltnp', listens('0.0.0.0:6002', 'stock')], ['till', 'cat /etc/till/till.conf', /\nprices=6001\nstock=6012\ncards=6003\n$/]],
    untouched: /One of them gives back -1/, wrong: [quiet('till', 'sed -i s/6012/6021/ /etc/till/till.conf')], wrongHint: /this is not the one where stock listens/,
    fix: [quiet('till', 'sed -i s/6021/6002/ /etc/till/till.conf'), ['till', '/srv/till', /\nThe till is ready\.\n$/]]},
  '26-4': {id: 'sockets-c-4', wrongGuess: 'B', right: 'C', run: /\n50 orders took (?:1[5-9]|[2-9]\d|\d{3})\d\d ms\n$/, again: true,
    tryIt: [['pc', '/srv/whole', /\n50 orders took \d+ ms\n$/], ['cafe', 'tcpdump -n -r /srv/orders.pcap', RECORDED]],
    look: [['scanner', '/srv/scan', /\n30 books took \d{4,} ms\n$/], ['server', 'tcpdump -n -c 14 tcp', /10\.7\.1\.80\.6001 > [^\n]*length 6\n/], tcc('server', 'books'), quiet('server', 'pkill books'), ['server', 'sleep 2', NONE]],
    untouched: /two packets of the server belong to one answer/, wrong: [edit('books', NODELAY, NODELAY + '\n    int on = 0;\n    setsockopt(c, IPPROTO_TCP, TCP_NODELAY,\n               &on, sizeof on);'), tcc('server', 'books'), quiet('server', 'pkill books'), ['server', 'sleep 2', NONE]], wrongHint: /It has to be set to 1/,
    fix: [edit('books', 'on = 0', 'on = 1'), tcc('server', 'books')], unbuilt: /the old one still runs/, then: [quiet('server', 'pkill books'), ['server', 'sleep 2', NONE], ['scanner', '/srv/scan', /\n30 books took \d+ ms\n$/]]},
  '26-task': {id: 'sockets-c-task', task: true, look: [tcc('server', 'answer'), ['pc', '/srv/ask', /not found\n$/]], untouched: /Begin with the server/,
    wrong: [edit('answer', /  \/\* 1\.[^]*?(?=\n  return 0|\n\}\n)/, SERVER + ONCE), tcc('server', 'answer'), ['server', 'sleep 2', NONE], ['pc', 'echo hello | nc -v -N 10.7.1.80 6001', /succeeded!\nGood morning\.\n$/]], wrongHint: /answers one client/,
    fix: [edit('answer', ONCE, LOOP), tcc('server', 'answer'), quiet('server', 'pkill answer || true')], unbuilt: /The server is right\. Now write the client/,
    then: [edit('ask', /  \/\* 1\.[^]*?(?=\n  return 0)/, CLIENT), tcc('pc', 'ask'), ['pc', '/srv/ask', /\nGood morning\.\n$/]], after: [['pc', 'strace -e trace=network /srv/ask', /connect\(3, /]]},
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
  // Changes a program in its field, as a learner does, and saves it.
  async function change({file, from, to}) {
    const box = page.locator(`[data-file="${file}"]`), area = box.locator('textarea'), old = await area.inputValue(), now = old.replace(from, () => to);
    check(now !== old, `the field of ${file} has the line that the lesson speaks of`);
    await area.fill(now);
    check(/Not saved yet/.test(await box.locator('[data-said]').textContent()), `the page says that ${file} is not saved yet`);
    await page.click('[data-check]');
    check(/not saved it yet/.test(await text('[data-fix-feedback]')), 'Check asks to save first');
    await box.locator('[data-save]').click();
    await page.waitForFunction(file => /^Saved on/.test(document.querySelector(`[data-file="${file}"] [data-said]`).textContent), file, {timeout: 2 * MINUTE});
    const lines = await box.evaluate(box => [box.querySelector('.numbers').textContent.split('\n').length, box.querySelector('textarea').value.trimEnd().split('\n').length]);
    check(lines[0] === lines[1], `the field of ${file} has a number for each line`);
    // The field reads the file again when the learner comes back to it.
    await area.focus();
    await page.waitForTimeout(1500);
    check((await box.locator('textarea').inputValue()) === now, `${file} keeps what was typed`);
    // The host has what the field shows.
    const host = await box.getAttribute('data-host'), shown = await run('#term-fix', [host, `cat ${file}`]);
    // The terminal shows each byte as a sign of its own.
    check(shown === `${host}# cat ${file}\n${Buffer.from(now).toString('latin1')}`, `${file} on ${host} has what the field shows`);
  }
  const act = step => Array.isArray(step) ? run('#term-fix', step) : change(step);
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
    await page.waitForFunction(() => /running: the network for your programs/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  // Commands that only look, and commands of the example, on the network to fix, do not mend it.
  // The field shows the file that the host has before anybody changes it.
  for (const box of await page.locator('[data-file]').all()) {
    const file = await box.getAttribute('data-file'), host = await box.getAttribute('data-host'), shown = await run('#term-fix', [host, `cat ${file}`]);
    check(shown === `${host}# cat ${file}\n${await box.locator('textarea').inputValue()}`, `the field shows ${file} as it is on ${host}`);
  }
  for (const step of L.look) await run('#term-fix', step);
  await press(L.untouched, L.task ? 'before anything is written, Check fails, with a hint that is true' : 'after commands of the example, the first Check fails, with a hint that is true');
  for (const step of L.wrong) await act(step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  if (L.reset) await reset();
  for (const step of L.fix) await act(step);
  if (L.unbuilt) {
    await press(L.unbuilt, L.task ? 'the server alone gets the hint about the client' : 'a file that is right is not enough: the program has to be made and started');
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
  if (L.task) check(/^Right: INADDR_ANY/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong name gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: INADDR_ANY\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['INADDR_LOOPBACK', /^Not this one.*127\.0\.0\.1/], ['inaddr_broadcast', /^Not this one.*255\.255\.255\.255/], ['INADDR ANY', /^Almost.*one word/], ['INADDR-ANY', /^Almost/], ['INADDRANY', /^Almost/], ['INADDR', /^Almost/], ['AF_INET', /a part of the form/], ['sockaddr_in', /a part of the form/], ['0.0.0.0', /That is the address itself/], ['in6addr_any', /the name for IPv6/], ['INADDR_ANY or INADDR_LOOPBACK', /search for 0\.0\.0\.0/], ['any', /search for 0\.0\.0\.0/], ['_'.repeat(80), /search for/],
    ['inaddr_any', RIGHT], ['Inaddr_Any', RIGHT], ['"INADDR_ANY"', RIGHT], ['\u201cINADDR_ANY\u201d', RIGHT], ['INADDR_ANY.', RIGHT], ['INADDR_ANY (0.0.0.0)', RIGHT], ['the name is INADDR_ANY', RIGHT], ['htonl(INADDR_ANY)', RIGHT], ['me.sin_addr.s_addr = htonl(INADDR_ANY);', RIGHT], ['me.sin_addr.s_addr=INADDR_ANY;', RIGHT], ['INADDR_ANY', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === 'inaddr_broadcast') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'INADDR ANY') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the name, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the name shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/26-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/INADDR/i.test(shown)) throw new Error('the task shows the name that the learner has to find');
  for (const [name, want] of [['7 ip', /INADDR_ANY \(0\.0\.0\.0\) means any address for binding/], ['7 socket', /SO_REUSEADDR/]]) {
    await page.fill('#term-fix input', `man ${name}`);
    await page.press('#term-fix input', 'Enter');
    await page.waitForFunction(name => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector(`#manuals-dialog article[data-page="${name.split(' ').reverse().join('.')}"]`), name);
    const entry = await page.evaluate(name => document.querySelector(`#manuals-dialog article[data-page="${name.split(' ').reverse().join('.')}"]`).textContent.replace(/\s+/g, ' '), name);
    if (!want.test(entry)) throw new Error(`the manual page of ${name} does not have what the chapter needs`);
    log.push(`  ok man ${name} opens the page that the chapter needs`);
    await page.keyboard.press('Escape');
  }
  await context.close();
}

// When something is in the gap of the memory, the compiler comes over the serial line, and the lesson works the same.
async function otherWay(browser, log) {
  const context = await browser.newContext({serviceWorkers: 'block'}), page = await context.newPage();
  let changed = false;
  await page.route('**/programs.mjs*', async route => {
    const answer = await route.fetch(), text = await answer.text(), other = text.replace("trim() !== '0') return false", "trim() !== 'never') return false");
    changed = other !== text;
    await route.fulfill({response: answer, body: other});
  });
  await page.goto(BASE + 'lessons/26-1/');
  await page.waitForFunction(() => /Loading the C compiler/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 2 * MINUTE});
  await page.waitForFunction(() => /are running: the network of the example/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 4 * MINUTE});
  await page.click('[data-go-run]');
  await page.waitForFunction(() => /sendto gave back 5/.test(document.querySelector('[data-output]').textContent), null, {timeout: MINUTE});
  if (!changed) throw new Error('the compiler did not have to take the other way');
  log.push('  ok the compiler also comes over the serial line');
  await context.close();
}

// Reset network right after Save, with a file of several pieces: both the host and the field have the first file.
async function saveAndReset(browser, log) {
  const context = await browser.newContext(), page = await context.newPage(), box = page.locator('[data-file="/srv/ask.c"]'), area = box.locator('textarea');
  page.on('dialog', dialog => dialog.accept());
  await page.goto(BASE + 'lessons/26-task/');
  await page.waitForFunction(() => /running: the network for your programs/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 4 * MINUTE});
  const first = await area.inputValue();
  await area.fill(first + '/* ' + 'more '.repeat(1500) + '*/\n');
  await page.evaluate(() => { document.querySelector('[data-file="/srv/ask.c"] [data-save]').click(); document.querySelector('[data-reset-network]').click(); });
  if (!await box.locator('[data-save]').isDisabled()) throw new Error('Save can begin again while the network is built');
  await page.waitForFunction(() => /The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: 2 * MINUTE});
  await page.click('#term-fix .term-tabs button[data-host=pc]');
  await page.fill('#term-fix input', 'cat /srv/ask.c');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => /\n\}\n$/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: MINUTE});
  const shown = await page.textContent('#term-fix .term-out');
  if (!shown.endsWith(`pc# cat /srv/ask.c\n${first}`) || await area.inputValue() !== first) throw new Error('after Save and Reset network, the host or the field has another file than the first');
  if (await box.locator('[data-save]').isDisabled()) throw new Error('Save stays off after Reset network');
  log.push('  ok Reset network waits for a Save that runs, and the first file is back whole');
  await context.close();
}

// Both programs saved at the same moment: each host has the text of its own field. And a Save or a Reset network that
// breaks off leaves the page usable.
async function saveBoth(browser, log) {
  const context = await browser.newContext({serviceWorkers: 'block'}), page = await context.newPage();
  page.on('dialog', dialog => dialog.accept());
  await page.route('**/lab.mjs*', async route => {
    const answer = await route.fetch(), text = await answer.text(), start = 'async function build(network) {';
    if (!text.includes(start)) throw new Error('lab.mjs has no build() to break off');
    await route.fulfill({response: answer, body: text.replace(start, start + " if (window.breakOff) throw new Error('timeout');")});
  });
  await page.goto(BASE + 'lessons/26-task/');
  await page.waitForFunction(() => /running: the network for your programs/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 4 * MINUTE});
  const files = {server: '/srv/answer.c', pc: '/srv/ask.c'}, texts = {}, box = host => page.locator(`[data-file="${files[host]}"]`);
  for (const host in files) {
    // Of several pieces, and not of the same number.
    texts[host] = `/* ${`the program of ${host} `.repeat(host === 'pc' ? 150 : 250)}*/\n` + await box(host).locator('textarea').inputValue();
    await box(host).locator('textarea').fill(texts[host]);
  }
  await page.evaluate(() => { for (const button of document.querySelectorAll('[data-save]')) button.click(); });
  await page.waitForFunction(() => [...document.querySelectorAll('[data-said]')].every(said => /^Saved on/.test(said.textContent)), null, {timeout: 2 * MINUTE});
  for (const host in files) {
    await page.click(`#term-fix .term-tabs button[data-host=${host}]`);
    await page.fill('#term-fix input', `cat ${files[host]}`);
    await page.press('#term-fix input', 'Enter');
    // The end of the file shows a moment before the command has ended, and until then the terminal takes no other.
    await page.waitForFunction(() => /\n\}\n$/.test(document.querySelector('#term-fix .term-out').textContent) && document.querySelector('#term-fix [data-term-stop]').hidden, null, {timeout: MINUTE});
    if (await page.textContent('#term-fix .term-out') !== `${host}# cat ${files[host]}\n${texts[host]}`) throw new Error(`with both programs saved at once, ${files[host]} on ${host} is not what its field shows`);
  }
  log.push('  ok both programs saved at once: each host has its own');
  const rebuilt = () => page.waitForFunction(() => /^The network (was rebuilt|could not be built)/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: 2 * MINUTE});
  await page.evaluate(() => { window.breakOff = true; });
  await box('pc').locator('textarea').fill(texts.pc + '\n');
  await box('pc').locator('[data-save]').click();
  await page.waitForFunction(() => /could not be saved/.test(document.querySelector('[data-file="/srv/ask.c"] [data-said]').textContent), null, {timeout: MINUTE});
  await page.click('[data-reset-network]');
  await rebuilt();
  if (await box('pc').locator('textarea').inputValue() !== texts.pc + '\n') throw new Error('a Reset network that broke off took the text away');
  await page.evaluate(() => { window.breakOff = false; });
  await page.click('[data-reset-network]');
  await page.waitForFunction(() => /^The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: 2 * MINUTE});
  if (await box('pc').locator('[data-save]').isDisabled()) throw new Error('Save stays off');
  log.push('  ok after a Save and a Reset network that broke off, the text is still there, and both work again');
  await context.close();
}

// After the chapters before it the course goes on with 26.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 25) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 26\.1/.test(next)) throw new Error(`after chapter 25 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 25 the home page goes on with ${next}`);
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  for (const label of runs.length ? runs : ['390-light', '1200-dark']) {
    const [width, theme] = label.split('-'), log = [label];
    const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme});
    const jobs = [...only.map(name => () => lesson(context, name, label, log)), ...(names.length ? [] : [() => manual(browser, log), () => onward(browser, log), () => otherWay(browser, log), () => saveAndReset(browser, log), () => saveBoth(browser, log)])];
    // Each page is a whole machine: two at a time.
    await Promise.all([0, 1].map(async () => {
      for (let job; (job = jobs.shift());) await job().catch(error => { failed++; log.push('  FAILED ' + error.message); });
    }));
    if (!names.length && !failed) {
      const page = await context.newPage();
      await page.goto(BASE);
      const state = await page.locator('[data-chapter="sockets-c"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 26`); } else log.push('  ok the home page shows chapter 26 as done');
      await page.goto(BASE + 'chapters/sockets-c/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter26.png`), fullPage: true});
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
