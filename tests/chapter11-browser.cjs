// The lessons and the task of chapter 11 end to end in a real browser, with the real hosts:
//
//   node tests/chapter11-browser.cjs .work/web [11-1 11-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// setting. Then the manual page that the task asks for, and the home and chapter pages. Screenshots
// go to $SHOTS (default .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8171, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
const NONE = /# [^\n]*\n$/, SILENT = / 56 data bytes\n\n--- [^\n]*\n1 packets transmitted, 0 received, 100% packet loss/;
const text = want => new RegExp(want.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
const TIMED_OUT = /\nwget: can't connect to remote host: Connection timed out\n/, NO_TABLE = /No such file or directory/;
const ping = (host, address, want) => [host, `ping -c 1 ${address}`, typeof want === 'string' ? text(want) : want];
const reply = (address, ttl) => `64 bytes from ${address}: icmp_seq=1 ttl=${ttl} time=`, gone = (from, why = 'Address unreachable') => `From ${from} icmp_seq=1 Destination unreachable: ${why}`;
const get = (host, address, want) => [host, `wget -qO - ${address}`, typeof want === 'string' ? text(`\n${want}\n`) : want];
const addrs = (host, want) => [host, 'ip -6 addr', typeof want === 'string' ? text(want) : want];
const add = (host, address, dev = 'eth0') => [host, `ip addr add ${address} dev ${dev}`, NONE], del = (host, address, dev = 'eth0') => [host, `ip addr del ${address} dev ${dev}`, NONE];
const route = (host, network, via) => [host, `ip route add ${network} via ${via}`, NONE], forward = host => [host, 'sysctl -w net.ipv6.conf.all.forwarding=1', /forwarding = 1\n/];
// Takes a rule away with the handle that the last list in the terminal shows, as the learner does.
const list = (host, want) => [host, 'nft -a list ruleset', want];
const take = (host, chain, rule) => [host, shown => `nft delete rule inet ${chain} handle ${shown.split(`\t\t${rule} # handle `).pop().match(/^\d+/)[0]}`, NONE];
const TARGET = '/etc/backup/target', STORE = 'fe80::aff:fe07:280', CONF = '/etc/dnsmasq.d/office.conf', OUTSIDE = 'nft add rule inet guard passing iifname eth1 ct state new drop', PINGS = 'nft add rule inet door entry icmpv6 type echo-request drop';
const A = '2001:db8:70:a:', L = '2001:db8:70:c:', B = '2001:db8:70:b:';
const LESSONS = {
  '11-1': {id: 'ipv6-1', wrongGuess: 'A', right: 'C', run: /\n    inet6 2001:db8:0:1::5:20\/64 scope global/, again: true,
    tryIt: [ping('pc', '2001:0db8:0000:0001:0000:0000:0005:0020', reply('2001:db8:0:1::5:20', 64)), add('pc', '2001:0db8:0000:0001:0000:0000:0000:0033/64'), addrs('pc', 'inet6 2001:db8:0:1::33/64 scope global'), ping('pc', '2001:db8::1::5:20', /Name or service not known/)],
    look: [addrs('server', 'inet6 2001:db8:7:1:3::80/64 scope global'), ping('pc', '2001:0db8:0007:0001:0000:0000:0003:0080', gone('2001:db8:7:1::10'))],
    untouched: /before the group with the 3, or after it/, wrong: [add('server', '2001:db8:7:1::3:80/64')], wrongHint: /and the wrong one too/,
    fix: [del('server', '2001:db8:7:1:3::80/64'), ping('pc', '2001:db8:7:1::3:80', reply('2001:db8:7:1::3:80', 64))]},
  '11-2': {id: 'ipv6-2', wrongGuess: 'A', right: 'B', run: /From fe80::aff:fe00:110%eth0 icmp_seq=1 Destination unreachable: Address unreachable\n/, again: true,
    tryIt: [ping('pc', 'fe80::aff:fe00:280%eth1', reply('fe80::aff:fe00:280%eth1', 64)), addrs('pc', /fe80::aff:fe00:110\/64[^]*fe80::aff:fe00:210\/64/), ping('pc', 'fe80::aff:fe00:120%eth0', reply('fe80::aff:fe00:120%eth0', 64))],
    look: [['pc', `cat ${TARGET}`, text(`\n${STORE}%eth0\n`)], ping('pc', `${STORE}%eth0`, gone('fe80::aff:fe07:110%eth0')), ping('pc', `${STORE}%eth1`, reply(`${STORE}%eth1`, 64)), ping('pc', 'fe80::aff:fe00:280%eth1', /Address unreachable/)],
    untouched: /Which one gets a reply/, wrong: [['pc', `echo ${STORE} > ${TARGET}`, NONE]], wrongHint: /an interface of the pc have to follow/,
    fix: [['pc', `echo ${STORE}%eth1 > ${TARGET}`, NONE]]},
  '11-3': {id: 'ipv6-3', wrongGuess: 'A', right: 'B', run: /ff02::1:ff00:20: ICMP6, neighbor solicitation[^]*ICMP6, neighbor advertisement[^]*echo request[^]*echo reply/, again: true,
    tryIt: [['pc', 'ip -6 neigh', null], ['pc', 'tcpdump -n -e -c 1', /ethertype IPv6/], ping('server', '2001:db8:0:1::77', gone('2001:db8:0:1::20')), ['server', 'ip -6 neigh', /2001:db8:0:1::77 dev eth0 +FAILED/]],
    look: [ping('pc', '2001:db8:7:1::20', gone('2001:db8:7:1::10')), ['pc', 'ip -6 neigh', /2001:db8:7:1::20 dev eth0 +FAILED/], ['switch', 'bridge -d link', /eth2@if\d+[^\n]*\n[^\n]*mcast_flood off/]],
    untouched: /Which setting of a port is for groups/, wrong: ['pc', 'laptop'].map(host => [host, 'ip neigh replace 2001:db8:7:1::20 lladdr 02:00:0a:07:01:20 dev eth0', NONE]), wrongHint: /written by hand/, reset: true,
    fix: [['switch', 'bridge link set dev eth2 mcast_flood on', NONE], ping('pc', '2001:db8:7:1::20', reply('2001:db8:7:1::20', 64))]},
  '11-4': {id: 'ipv6-4', wrongGuess: 'A', right: 'C', run: /\nping: connect: Network is unreachable\n/, putBack: true,
    tryIt: [route('pc', 'default', '2001:db8:0:1::1'), ping('pc', '2001:db8:0:2::80', reply('2001:db8:0:2::80', 63)), ['pc', 'ip route', /default via 10\.0\.1\.1/], ['pc', 'ip -6 route', /default via 2001:db8:0:1::1/], ['pc', 'traceroute -n 2001:db8:0:2::80', /\n 1  2001:db8:0:1::1 [^\n]*\n 2  2001:db8:0:2::80 /]],
    look: [['r2', 'ip route', /10\.7\.1\.0\/24 via 10\.7\.2\.1/], ['r2', 'ip -6 route', /2001:db8:7:2::\/64[^]*2001:db8:7:3::\/64/], ping('pc', '2001:db8:7:3::80', SILENT)],
    untouched: /Which router does not know the way back/, wrong: [route('r2', '2001:db8:7:1::10', '2001:db8:7:2::1')], wrongHint: /for the whole network/,
    fix: [route('r2', '2001:db8:7:1::/64', '2001:db8:7:2::1'), ping('pc', '2001:db8:7:3::80', reply('2001:db8:7:3::80', 62))]},
  '11-5': {id: 'ipv6-5', wrongGuess: 'B', right: 'C', run: /inet6 2001:db8:0:1:0:aff:fe00:110\/64 scope global dynamic mngtmpaddr/, again: true,
    tryIt: [['pc', 'tcpdump -n -c 1 ip6 multicast', /fe80::aff:fe00:101 > ff02::1: ICMP6, router advertisement/], ['pc', 'ip -6 route', /default via fe80::aff:fe00:101 dev eth0 proto ra/], ping('pc', '2001:db8:0:2::80', reply('2001:db8:0:2::80', 63)), del('pc', '2001:db8:0:1:0:aff:fe00:110/64'), ['pc', 'sleep 5', null], addrs('pc', 'inet6 2001:db8:0:1:0:aff:fe00:110/64')],
    look: [addrs('pc', 'inet6 2001:db8:7:9:0:aff:fe07:110/64'), ping('pc', '2001:db8:7:2::80', SILENT), addrs('r1', 'inet6 2001:db8:7:9::1/64')],
    untouched: /Which host sends it/, wrong: [add('r1', '2001:db8:7:1::1/64')], wrongHint: /It announces the networks of both/,
    fix: [del('r1', '2001:db8:7:9::1/64'), ['pc', 'sleep 4', null], addrs('pc', 'inet6 2001:db8:7:1:0:aff:fe07:110/64'), ping('pc', '2001:db8:7:2::80', reply('2001:db8:7:2::80', 63))]},
  '11-6': {id: 'ipv6-6', wrongGuess: 'A', right: 'B', run: /\n64 bytes from www\.shop\.test \(2001:db8:0:2::80\)/, putBack: true,
    tryIt: [['pc', 'dig www.shop.test AAAA', /AAAA\s+2001:db8:0:2::80\n/], ['pc', 'dig www.shop.test', /IN\s+A\s+10\.0\.2\.80\n/], ['pc', 'ip -6 route del default', NONE], ping('pc', 'www.shop.test', reply('www.shop.test (10.0.2.80)', 63))],
    look: [ping('pc', 'www.shop.test', gone('2001:db8:7:1::1', 'No route')), ['pc', 'dig www.shop.test AAAA', /AAAA\s+2001:db8:7:9::80\n/], ['server', `cat ${CONF}`, /host-record=www\.shop\.test,10\.7\.2\.80,2001:db8:7:9::80,300/]],
    untouched: /Who told the pc this address/, wrong: [['server', `sed -i s/7:9::80/7:2::80/ ${CONF}`, NONE]], wrongHint: /the program read it before you changed it/,
    fix: [['server', 'pkill dnsmasq; sleep 1', NONE], ['server', 'dnsmasq', NONE], ping('pc', 'www.shop.test', reply('www.shop.test (2001:db8:7:2::80)', 63))]},
  '11-7': {id: 'ipv6-7', wrongGuess: 'A', right: 'C', run: /^visitor# [^\n]*\nLunch list, for the office only\.\n/, putBack: true,
    tryIt: [['r1', OUTSIDE, NONE], get('visitor', '[2001:db8:0:1::10]', TIMED_OUT), get('pc', '[2001:db8:0:9::50]', 'News from outside.'), ['r1', 'nft list ruleset', /table ip nat \{[^]*table inet guard \{[^]*iifname "eth1" ct state new drop/]],
    look: [get('pc', '[2001:db8:7:1::80]', TIMED_OUT), ['pc', 'ip -6 neigh', /2001:db8:7:1::80 dev eth0 +(FAILED|INCOMPLETE)/], list('server', /icmp type echo-request drop # handle \d+\n\t\tmeta l4proto ipv6-icmp drop # handle \d+\n/), ['server', OUTSIDE, NO_TABLE]],
    untouched: /which rule of the server drops it/, wrong: [take('server', 'door entry', 'meta l4proto ipv6-icmp drop')], wrongHint: /the server answers pings with IPv6 too/,
    fix: [['server', PINGS, NONE], get('visitor', '[2001:db8:7:1::80]', 'Welcome to the bakery.'), ping('pc', '2001:db8:7:1::80', SILENT)]},
  '11-task': {id: 'ipv6-task', task: true, look: [addrs('pc-a', /inet6 fe80::aff:fe07:110\/64 scope link[^\n]*\n[^\n]*\n$/), addrs('r1', /eth0@[^]*fe80::[^]*eth1@[^]*fe80::/)], untouched: /Not both routers have their address in their own office yet/,
    wrong: [add('r1', `${A}:1/64`), add('r1', `${L}:1/64`, 'eth1'), add('r2', `${L}:2/64`), add('r2', `${B}:1/64`, 'eth1'), route('r1', `${B}:/64`, `${L}:2`), route('r2', `${A}:/64`, `${L}:1`)], wrongHint: /This setting is not the one for IPv4/,
    fix: [forward('r1'), forward('r2'), addrs('pc-b', `inet6 ${B}0:aff:fe07:310/64`), ping('pc-a', `${B}0:aff:fe07:310`, reply(`${B}0:aff:fe07:310`, 62))],
    after: [['pc-a', 'sysctl -w net.ipv6.conf.eth0.use_tempaddr=2', /use_tempaddr = 2/], ['pc-a', 'sleep 5', null], addrs('pc-a', /2001:db8:70:a:[^ ]+\/64 scope global temporary dynamic/)]},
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
  for (const step of L.after ?? []) await run('#term-fix', step);
  check(await page.locator('[data-donebar]').isVisible(), 'the page says that it is done');
  await shot('5-fixed');
  await fits('the last step');
  await page.reload();
  await page.waitForSelector('[data-donebar]:not([hidden])');
  check((L.task ? /^Right\. Part 1/ : /^Fixed\./).test(await text('[data-fix-feedback]')), 'after a reload the result still shows');
  if (L.task) check(/^Right: use_tempaddr/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: use_tempaddr\./, OTHER = /search for Privacy Extensions/;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['privacy', OTHER], ['forwarding', OTHER], ['addr_gen_mode', /and keeps it/], ['idgen_delay', /stay as they are/], ['net.ipv6.conf.eth0.stable_secret', /and keeps it/], ['temp_prefered_lft', /^Almost.*how long such an address lasts/], ['accept_ra', /from an announcement at all/], ['autoconf', /from an announcement at all/],
    ['use tempaddr', /^Almost.*letter by letter/], ['use_temp_addr', /^Almost.*letter by letter/], ['use-tempaddr', /^Almost.*letter by letter/], ['x'.repeat(60), OTHER],
    ['USE_TEMPADDR', RIGHT], ['"use_tempaddr"', RIGHT], ['\u201cuse_tempaddr\u201d', RIGHT], ['use_tempaddr.', RIGHT], ['use_tempaddr=2', RIGHT], ['use_tempaddr = 1', RIGHT], ['net.ipv6.conf.eth0.use_tempaddr', RIGHT], ['net.ipv6.conf.all.use_tempaddr=2', RIGHT], ['sysctl net.ipv6.conf.eth0.use_tempaddr', RIGHT],
    ['sysctl -w net.ipv6.conf.eth0.use_tempaddr=2', RIGHT], ['pc-a# sysctl -w net.ipv6.conf.eth0.use_tempaddr=2', RIGHT], ['/proc/sys/net/ipv6/conf/eth0/use_tempaddr', RIGHT], ['the setting is called use_tempaddr', RIGHT], ['it is use_tempaddr', RIGHT], ['eth0.use_tempaddr', RIGHT], ['.use_tempaddr', RIGHT], ['conf.eth0.use_tempaddr', RIGHT], ['echo 2 > /proc/sys/net/ipv6/conf/eth0/use_tempaddr', RIGHT], ['sysctl -n net.ipv6.conf.eth0.use_tempaddr', RIGHT], ['use_tempaddr 2', RIGHT], ['the word is use_tempaddr', RIGHT], ['user_tempaddr', OTHER], ['use_tempaddr - INTEGER', RIGHT], ['use_tempaddr', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the setting ${typed} gets its own reply`);
    if (typed === 'forwarding') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === 'addr_gen_mode') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the setting, and the task's page does not give it away.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the setting shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/11-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/tempaddr|temporary/i.test(shown)) throw new Error('the task shows the setting that the learner has to find');
  await page.fill('#term-fix input', 'man ip-sysctl');
  await page.press('#term-fix input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page^="ip-sysctl"]'));
  const entry = await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page^="ip-sysctl"]').textContent.replace(/\s+/g, ' '));
  if (!/use_tempaddr - INTEGER ?Preference for Privacy Extensions/.test(entry)) throw new Error('the manual page does not have the answer');
  log.push('  ok man ip-sysctl opens the page with the setting of the task');
  await context.close();
}

// After chapter 10 the course goes on with 11.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 10) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 11\.1/.test(next)) throw new Error(`after chapter 10 the home page goes on with "${next}"`);
  log.push(`  ok after chapter 10 the home page goes on with ${next}`);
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
      const state = await page.locator('[data-chapter="ipv6"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 11`); } else log.push('  ok the home page shows chapter 11 as done');
      await page.goto(BASE + 'chapters/ipv6/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter11.png`), fullPage: true});
      if (done !== 8) { failed++; log.push(`  FAILED the chapter page shows ${done} of 8 done`); } else log.push('  ok the chapter page shows all eight done');
    }
    await context.close();
    console.log(log.join('\n'));
  }
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
