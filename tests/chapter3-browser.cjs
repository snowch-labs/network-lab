// The lessons and the task of chapter 3 end to end in a real browser, with the real hosts:
//
//   node tests/chapter3-browser.cjs .work/web [3-1 3-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// sign. Then the search in the manual that the task asks for, and the home and chapter pages. Screenshots
// go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8161, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const MAC = '([0-9a-f]{2}:){5}[0-9a-f]{2}', re = (text, flags) => new RegExp(text.replace(/MAC/g, MAC), flags);
// Steps in a terminal: [host, command, what its output must show].
const LESSONS = {
  '3-1': {id: 'subnets-1', wrongGuess: 'A', right: 'C', run: /# ping -c 1 10\.0\.2\.20\nping: connect: Network is unreachable/,
    tryIt: [['pc-b', 'ping -c 1 10.0.1.10', /Network is unreachable/], ['pc-a', 'ip addr add 10.0.2.10/24 dev eth0'], ['pc-a', 'ping -c 1 10.0.2.20', /1 received/]],
    look: [['laptop', 'ping -c 1 10.2.9.30', /1 packets transmitted, 0 received/], ['camera', 'ping -c 1 10.0.1.10', /Network is unreachable/], ['camera', 'ip addr', /10\.2\.9\.30\/24/]],
    untouched: /Which host has another number after the slash/, wrong: [['camera', 'ip addr del 10.2.9.30/24 dev eth0'], ['camera', 'ip addr add 10.2.9.30 dev eth0']], wrongHint: /does not have it with \/16 on eth0 yet/,
    fix: [['camera', 'ip addr add 10.2.9.30/16 dev eth0'], ['laptop', 'ping -c 1 10.2.9.30', /1 received/]]},
  '3-2': {id: 'subnets-2', wrongGuess: 'C', right: 'B', run: /ping -c 1 10\.0\.1\.60\nping -c 1 10\.0\.1\.70\n[^]*64 bytes from 10\.0\.1\.60: [^]*\nping: connect: Network is unreachable/,
    tryIt: [['pc-c', 'ping -c 1 10.0.1.10', /Network is unreachable/], ['pc-c', 'ip addr add 10.0.1.50/26 dev eth0'], ['pc-a', 'ping -c 1 10.0.1.50', /1 received/]],
    look: [['laptop', 'ping -c 1 10.0.12.130', /Network is unreachable/], ['printer', 'ip addr add 10.0.1.50/26 dev eth0']],
    untouched: /leaves 7 bits for hosts, and that makes 128 addresses/, wrong: [['printer', 'ip addr del 10.0.12.130/25 dev eth0'], ['printer', 'ip addr add 10.0.12.120/25 dev eth0']], wrongHint: /that the laptop or the camera has too/, reset: true,
    fix: [['printer', 'ip addr del 10.0.12.130/25 dev eth0'], ['printer', 'ip addr add 10.0.12.77/25 dev eth0'], ['laptop', 'ping -c 1 10.0.12.77', /1 received/]]},
  '3-3': {id: 'subnets-3', wrongGuess: 'A', right: 'B', run: /# ping -c 1 10\.0\.1\.63\nping: Do you want to ping broadcast\? Then -b\./,
    tryIt: [['pc-a', 'ping -c 1 10.0.1.62', /Destination Host Unreachable/], ['pc-a', 'ping -c 1 10.0.1.64', /Network is unreachable/]],
    look: [['laptop', 'ping -c 1 10.0.13.95', /Do you want to ping broadcast/], ['printer', 'ping -c 1 10.0.13.70', /1 received/]],
    untouched: /so what is the last\? One host has it/, wrong: [['printer', 'ip addr add 10.0.13.90/27 dev eth0']], wrongHint: /it still has 10\.0\.13\.95 too/,
    fix: [['printer', 'ip addr del 10.0.13.95/27 dev eth0'], ['laptop', 'ping -c 1 10.0.13.90', /1 received/]]},
  '3-4': {id: 'subnets-4', wrongGuess: 'A', right: 'B', run: /ARP, Request who-has 10\.0\.1\.1 tell 10\.0\.1\.10/,
    tryIt: [['pc-a', 'tcpdump -e -n -c 2 icmp', re('MAC > MAC[^\\n]* 10\\.0\\.1\\.10 > 10\\.0\\.2\\.10: ICMP echo request')], ['router', 'ip link', /eth0[^]*eth1/], ['pc-a', 'ping -c 1 10.0.2.10', /ttl=63/]],
    // The frame of the request goes to the hardware address of the router's eth0.
    proof: ([frames, links]) => { const to = frames.match(re('MAC > (MAC)[^\\n]*ICMP echo request'))?.[2]; return Boolean(to) && links.match(re('eth0@[^\\n]*\\n\\s*link/ether (MAC)'))?.[1] === to; },
    proves: 'the request to pc-b goes to the hardware address of the router',
    look: [['laptop', 'ping -c 1 10.3.2.30', /Destination Host Unreachable/], ['printer', 'ping -c 1 10.3.2.30', /1 received/], ['laptop', 'ip addr', /10\.3\.1\.10\/16/]],
    untouched: /That shows that it treats the server as local/, wrong: [['laptop', 'ip addr del 10.3.1.10/16 dev eth0'], ['laptop', 'ip addr add 10.3.1.10/24 dev eth0']], wrongHint: /The laptop has forgotten the router/, reset: true,
    fix: [['laptop', 'ip addr add 10.3.1.10/24 dev eth0'], ['laptop', 'ip addr del 10.3.1.10/16 dev eth0'], ['laptop', 'ping -c 1 10.3.2.30', /1 received/]]},
  '3-task': {id: 'subnets-task', task: true, look: [['desk', 'ip addr', /eth0/]], untouched: /desk has no address yet\. Its network has to hold 100 hosts/,
    wrong: [['desk', 'ip addr add 192.168.20.126/25 dev eth0'], ['till', 'ip addr add 192.168.20.190/25 dev eth0']], wrongHint: /till does not have the right prefix yet\. Its network needs 52 addresses/,
    fix: [['till', 'ip addr del 192.168.20.190/25 dev eth0'], ['till', 'ip addr add 192.168.20.190/26 dev eth0'], ['provider', 'ip addr add 192.168.20.194/30 dev eth0'], ['desk', 'ping -c 1 192.168.20.1', /1 received/]]},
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
    check(await page.evaluate(() => { const box = document.querySelector('[data-output]'); return box.scrollHeight <= box.clientHeight + 1; }), 'the whole output shows');
    await fits('step 2');
    await page.click('[data-go-why]');
    check(await page.locator('[data-explain] .takeaway').isVisible(), 'step 3 explains what happened');
    const seen = [];
    for (const step of L.tryIt) seen.push(await run('#term-example', step));
    if (L.proof) check(L.proof(seen), L.proves);
    await shot('3-why');
    await fits('step 3');
    await page.click('[data-go-fix]');
    check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows its network');
  } else {
    await page.waitForFunction(() => /running: the network to set up/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
    await shot('1-task');
  }
  // The example's commands, on the network to fix, do not mend it.
  for (const step of L.look) await run('#term-fix', step);
  await press(L.untouched, 'the first Check fails with the hint for an untouched network');
  for (const step of L.wrong) await run('#term-fix', step);
  await press(L.wrongHint, 'a wrong answer gets its own hint');
  await fits('the hint');
  await shot('4-hint');
  if (L.reset) {
    await page.click('[data-reset-network]');
    await page.waitForFunction(() => /The network was rebuilt/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: 2 * MINUTE});
  }
  for (const step of L.fix) await run('#term-fix', step);
  await press(L.task ? /^Right\. Part 1 is done/ : /^Fixed\./, 'the Check passes after the fix');
  if (L.task) await sign(page, check);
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

// The task's second part: a wrong sign gets its own reply, and the right one finishes the task.
async function sign(page, check) {
  const RIGHT = /^Right: \+\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['-', /It sets the host bits to 0/], ['10.0.1.63', /That is an address/], ['*', /It names two special symbols/], ["'+'", RIGHT],
    ['brd 10.0.1.63', /That is an address/], ['brd +', RIGHT], ['ip addr add 10.0.1.10/26 brd - dev eth0', /It sets the host bits to 0/], ['ip addr add 10.0.1.10/26 brd + dev eth0', RIGHT],
    ['+ or -', /It names two special symbols/], ['\u2018+\u2019', RIGHT], ['ip addr add 10.0.1.10/26 dev eth0', /It names two special symbols/], ['+', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the sign ${typed} gets its own reply`);
  }
}

// The search that the task asks for finds the sign, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the sign shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/3-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  if (/\+/.test(await page.locator('main').innerText())) throw new Error('the task shows the sign that the learner has to find');
  await page.fill('#term-fix input', 'man ip-address');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-address"]'));
  await page.fill('#manuals-dialog [data-manual-find] input', 'broadcast address');
  await page.press('#manuals-dialog [data-manual-find] input', 'Enter');
  await page.waitForFunction(() => /^1 of \d+$/.test(document.querySelector('#manuals-dialog [data-manual-found]').textContent));
  const around = await page.evaluate(() => [...document.querySelectorAll('#manuals-dialog mark.manual-hit')].map(hit => (hit.closest('dd') ?? hit.parentElement).textContent.replace(/\s+/g, ' ')).join('\n'));
  if (!/special symbols '\+' and '-'/.test(around)) throw new Error(`"broadcast address" does not lead to the sign: ${around.slice(0, 600)}`);
  log.push('  ok man ip-address: "broadcast address" leads to the two signs');
  await context.close();
}

// After chapters 1 and 2 the course goes on with 3.1, and after chapter 3 with chapter 4.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  const finish = async folders => {
    await page.evaluate(folders => {
      for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
        if (folders.includes(chapter.folder)) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
      }
    }, folders);
    await page.reload();
    return page.locator('[data-next-title]').textContent();
  };
  for (const [folders, want] of [[['first-network', 'ethernet-arp'], /^Lesson 3\.1/], [['subnets'], /^Lesson 4\.1/]]) {
    const next = await finish(folders);
    if (!want.test(next)) throw new Error(`after ${folders.join(' and ')} the home page goes on with "${next}"`);
    log.push(`  ok after ${folders.join(' and ')} the home page goes on with ${next}`);
  }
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
      const state = await page.locator('[data-chapter="subnets"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 3`); } else log.push('  ok the home page shows chapter 3 as done');
      await page.goto(BASE + 'chapters/subnets/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter3.png`), fullPage: true});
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
