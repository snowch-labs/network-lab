// The lessons and the task of chapter 16 end to end in a real browser, with the real hosts:
//
//   node tests/chapter16-browser.cjs .work/web [16-1 16-task ...] [390-light 1200-dark ...]
//
// For each lesson: a wrong guess and its marks, the run, the explanation, the commands of Try it in the
// example's terminal, then on the network to fix some of these and a Check that still fails, a wrong answer
// with its own hint, the fix, a Check that passes, and a reload that keeps it all. The task also has its
// word. Then the manual pages that the chapter names, and the home and chapter pages. Screenshots
// go to $SHOTS (default .work/shots). SLOW=3 slows the browser's processor to a third. Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = +(process.env.PORT || 8176), SLOW = +(process.env.SLOW || 1), BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
// Steps in a terminal: [host, command, what its output must show].
// The old workers of nginx can answer for a moment after a reload, so reload waits a second.
const NONE = /# [^\n]*\n$/, esc = text => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const quiet = (host, command) => [host, command, NONE], last = (host, command, text) => [host, command, new RegExp(`\\n${esc(text)}\\n$`)];
const has = (host, command, text) => [host, command, new RegExp(esc(text))], reload = host => [host, 'nginx -s reload; sleep 1', /signal process started\n$/];
const sed = (host, from, to, file) => quiet(host, `sed -i s/${from}/${to}/ ${file}`);
const SELF = 'curl: (60) SSL certificate problem: self-signed certificate', NAME = name => `curl: (60) SSL: no alternative certificate subject name matches target host name '${name}'`;
const REFUSED = (at, port) => new RegExp(`curl: \\(7\\) Failed to connect to ${esc(at)} port ${port} after \\d+ ms: Couldn't connect to server\\n$`);
const TLS = '/etc/nginx/tls', CONF = '/etc/nginx/conf.d', WEB = 'dst port 80 and greater 60';
const request = (host, key, names, out) => quiet(host, `openssl req -new -key ${TLS}/${key}.key -subj /CN=${names[0]} -addext subjectAltName=${names.map(name => 'DNS:' + name).join(',')} -out ${out}`);
const signs = (host, from, to) => has(host, `openssl x509 -req -in ${from} -CA /ca/ca.crt -CAkey /ca/ca.key -copy_extensions copy -days 90 -out ${to}`, 'Certificate request self-signature ok');
const LESSONS = {
  '16-1': {id: 'http-tls-1', wrongGuess: 'A', right: 'B', run: /> Host: www\.books\.test\n[^]*< HTTP\/1\.1 200 OK\n[^]*\nWelcome to the bookshop\.\n\* Connection #0/, again: true,
    tryIt: [last('pc', 'curl http://www.cafe.test', 'Welcome to the cafe.'), last('pc', 'curl http://10.0.1.80', 'Welcome to the cafe.'), last('pc', 'curl -H Host:www.books.test http://10.0.1.80', 'Welcome to the bookshop.'), has('pc', 'curl -v http://www.books.test/prices.html', '< HTTP/1.1 404 Not Found')],
    look: [last('board', 'cat /srv/screen.txt', 'Today in the canteen: pea soup.'), has('board', 'cat /etc/board/board.conf', 'url=http://www.station.test/'), has('web', `cat ${CONF}/sites.conf`, 'server_name trains.station.test;'), has('board', 'curl -H Host:trains.station.test http://10.7.1.80', 'Aberdeen')],
    untouched: /Is the name in the settings of board one of them/, wrong: [sed('board', 'www.station', 'lost.station', '/etc/board/board.conf')], wrongHint: /they do not name the site with the trains/,
    fix: [sed('board', 'lost.station', 'trains.station', '/etc/board/board.conf')]},
  '16-2': {id: 'http-tls-2', wrongGuess: 'A', right: 'C', run: /length 131: 10\.0\.1\.10\.\d+ > 10\.0\.2\.80\.80: [^\n]*, length 77: HTTP: GET \/ HTTP\/1\.1\n/, again: true,
    tryIt: [has('web', `tcpdump -n -A -c 1 ${WEB}`, 'GET / HTTP/1.1\r\nHost: www.shop.test'.replace('\r', '')), has('r1', `tcpdump -n -e -i eth0 -c 1 ${WEB}`, 'length 131: 10.0.1.10.'), has('r1', `tcpdump -n -e -i eth1 -c 1 ${WEB}`, 'length 131: 10.0.1.10.'), ['pc', 'ip neigh', /10\.0\.1\.1 dev eth0 lladdr/]],
    look: [has('pc', 'ping -c 1 www.school.test', '1 received'), ['pc', 'curl http://www.school.test', REFUSED('www.school.test', 80)], ['web', 'ss -ltn', /LISTEN +0 +\d+ +0\.0\.0\.0:8080 /], has('web', `cat ${CONF}/school.conf`, 'listen 8080;')],
    untouched: /Next is layer 4/, wrong: [sed('web', 8080, 80, `${CONF}/school.conf`)], wrongHint: /nginx still has the old ones/,
    fix: [reload('web'), last('pc', 'curl http://www.school.test', 'Welcome to the school.')]},
  '16-3': {id: 'http-tls-3', wrongGuess: 'A', right: 'B', run: new RegExp(`^pc# [^\\n]*\\n${esc(SELF)}\\n`),
    tryIt: [last('pc', 'curl -k https://www.bank.test', 'Welcome to the bank. Please send us your password.'), quiet('pc', 'echo nameserver 10.0.1.53 > /etc/resolv.conf'), last('pc', 'curl https://www.bank.test', 'Welcome to the bank.'), has('pc', 'echo | openssl s_client -connect www.bank.test:443', 'Certificate chain\n 0 s:CN = www.bank.test\n   i:CN = Harbour Issuing\n')],
    look: [has('pc', 'curl https://www.shop.test', SELF), quiet('pc', 'echo nameserver 10.0.1.53 > /etc/resolv.conf'), has('web', `cat ${CONF}/shop.conf`, 'ssl_certificate /etc/nginx/tls/test.crt;'), ['web', `ls ${TLS}`, /mail\.crt\s+shop\.key\s+test\.crt\s+www\.crt\n$/], last('web', `openssl x509 -noout -subject -issuer -in ${TLS}/test.crt`, 'subject=CN = www.shop.test\nissuer=CN = www.shop.test')],
    untouched: /compare its subject with its issuer/, wrong: [sed('web', 'test.crt', 'mail.crt', `${CONF}/shop.conf`), reload('web')], wrongHint: /it is for the name mail\.shop\.test/,
    fix: [sed('web', 'mail.crt', 'www.crt', `${CONF}/shop.conf`), reload('web'), last('pc', 'curl https://www.shop.test', 'Welcome to the shop.')]},
  '16-4': {id: 'http-tls-4', wrongGuess: 'B', right: 'C', run: new RegExp(`^pc# [^\\n]*\\n${esc(NAME('museum.test'))}\\n`),
    tryIt: [request('web', 'web', ['museum.test', 'www.museum.test'], `${TLS}/web.csr`), signs('web', `${TLS}/web.csr`, `${TLS}/web.crt`), reload('web'), last('pc', 'curl https://museum.test', 'Welcome to the museum.'), last('pc', 'curl https://www.museum.test', 'Welcome to the museum.')],
    look: [has('pc', 'curl https://tickets.zoo.test', 'curl: (60) SSL certificate problem: certificate has expired'), has('web', `openssl x509 -noout -subject -issuer -dates -in ${TLS}/tickets.crt`, 'notAfter=Apr  1 00:00:00 2025 GMT'), ['web', 'date', / UTC 20\d\d\n$/], reload('web')],
    untouched: /The error on the pc says which test failed/, wrong: [signs('web', `${TLS}/tickets.csr`, `${TLS}/tickets.crt`)], wrongHint: /nginx has read the old one/,
    fix: [reload('web'), last('pc', 'curl https://tickets.zoo.test', 'Two tickets for the zoo?')]},
  '16-5': {id: 'http-tls-5', wrongGuess: 'A', right: 'B', run: /^visitor# [^\n]*\nHello, 10\.0\.1\.1\. This is web-[12]\.\n$/, again: true,
    tryIt: [['visitor', 'curl http://www.shop.test', /\nHello, 10\.0\.1\.1\. This is web-2\.\n$/], ['visitor', 'curl http://www.shop.test', /\nHello, 10\.0\.1\.1\. This is web-1\.\n$/], ['web-1', 'cat /var/log/nginx/access.log', /\n10\.0\.1\.1 "GET \/ HTTP\/1\.0" 200\n/], has('proxy', 'cat /var/log/nginx/access.log', '203.0.113.50 "GET / HTTP/1.1" 200')],
    look: [last('visitor', 'curl http://www.tickets.test', 'Tickets for tonight, from web-1.'), has('visitor', 'curl http://www.tickets.test', '<title>502 Bad Gateway</title>'), has('proxy', `cat ${CONF}/proxy.conf`, 'server 10.7.1.82 max_fails=0;'), ['proxy', 'curl http://10.7.1.82', REFUSED('10.7.1.82', 80)], ['web-2', 'ss -ltn', /^(?![^]*LISTEN)/]],
    untouched: /Ask both servers from the proxy/, wrong: [quiet('proxy', `sed -i /10.7.1.82/d ${CONF}/proxy.conf`), reload('proxy')], wrongHint: /do not name both servers any more/, reset: true,
    fix: [quiet('web-2', 'nginx')]},
  '16-6': {id: 'http-tls-6', wrongGuess: 'A', right: 'B', run: /^pc# [^\n]*\nping: connect: Network is unreachable\n$/, again: true,
    tryIt: [last('pc', 'curl http://www.news.test', 'News: the bridge is open again.'), has('pc', 'curl -v http://www.news.test', '> GET http://www.news.test/ HTTP/1.1'), ['pc', 'ip route', /\n10\.0\.1\.0\/24 dev eth0 [^\n]*\n$/], has('web', 'cat /var/log/nginx/access.log', '203.0.113.3 "GET / HTTP/1.1" 200'), last('pc', 'curl https://www.news.test', 'News: the bridge is open again.')],
    look: [has('pc', 'curl http://files.office.test', 'This answer is from tinyproxy, and not from a web server.'), has('pc', 'curl -v http://files.office.test', 'Connected to 10.7.1.3 (10.7.1.3) port 8080'), last('pc', 'curl http://www.weather.test', 'Tomorrow: rain.'), last('pc', 'cat /root/.curlrc', 'proxy = http://10.7.1.3:8080'), has('pc', 'ping -c 1 files.office.test', '1 received')],
    untouched: /curl shows to which address it connects/, wrong: [quiet('pc', 'echo noproxy = files.office.test > /root/.curlrc')], wrongHint: /do not name the proxy any more/, reset: true,
    fix: [quiet('pc', 'echo noproxy = files.office.test >> /root/.curlrc'), last('pc', 'curl http://files.office.test', 'The files of the office.')]},
  '16-7': {id: 'http-tls-7', wrongGuess: 'A', right: 'B', run: /^visitor# [^\n]*\ncurl: \(7\) Failed to connect to 10\.0\.1\.80 port 80 after \d+ ms: Couldn't connect to server\n$/, again: true,
    tryIt: [has('visitor', 'curl -v http://203.0.113.2:8080', '< Location: http://10.0.1.80/flowers/'), last('visitor', 'curl http://203.0.113.2:8080/flowers/', 'Today: tulips.'), has('r1', 'nft list ruleset', 'tcp dport 8080 dnat to 10.0.1.80:80')],
    look: [has('visitor', 'curl -v http://203.0.113.7:8080', '< Location: http://10.7.1.80/tickets/'), has('web', `cat ${CONF}/museum.conf`, 'return 301 http://10.7.1.80/tickets/;')],
    untouched: /In which network is this address/, wrong: [sed('web', '10.7.1.80', '203.0.113.7', `${CONF}/museum.conf`), reload('web')], wrongHint: /The address is right now, and the port is not/,
    fix: [sed('web', '203.0.113.7', '203.0.113.7:8080', `${CONF}/museum.conf`), reload('web'), last('visitor', 'curl -L http://203.0.113.7:8080', 'Tickets for the museum: 6 euros.')]},
  '16-8': {id: 'http-tls-8', wrongGuess: 'A', right: 'B', run: /> Upgrade: websocket\n[^]*< HTTP\/1\.1 101 Switching Protocols\n[^]*\n +\d+ s  Kick-off\. 0:0\n +\d+ s  Goal! 1:0\n +\d+ s  Goal! 1:1\n\* 3 messages: lab-ws says goodbye\n$/, again: true,
    tryIt: [last('pc', 'curl http://www.match.test', 'Aberdeen against Dundee. The score is at /live.'), has('pc', 'curl -v http://www.match.test/live', '< HTTP/1.1 426 Upgrade Required'), ['pc', 'lab-ws -v -s Hello -c 4 ws://www.match.test/live', /\n +\d+ s  A visitor says: Hello\n\* 4 messages/], last('web', 'cat /srv/site/live.txt', 'A visitor says: Hello')],
    look: [last('visitor', 'curl http://www.ferry.test', 'Ferries to the islands. The next ones are at /live.'), has('visitor', 'lab-ws -v ws://www.ferry.test/live', 'lab-ws: no WebSocket. The answer is not 101, but 426 Upgrade Required'), ['web', 'cat /srv/site/request.txt', /\nGET \/live HTTP\/1\.0\nHost: www\.ferry\.test\nConnection: close\n(?![^]*Upgrade:)/], has('proxy', `cat ${CONF}/proxy.conf`, '#proxy_set_header Upgrade $http_upgrade;')],
    untouched: /Is this line in the request that arrived on web/, wrong: [sed('proxy', '#proxy_set', 'proxy_set', `${CONF}/proxy.conf`), reload('proxy')], wrongHint: /still asks web in version 1\.0 of HTTP/,
    fix: [sed('proxy', '#proxy_http', 'proxy_http', `${CONF}/proxy.conf`), reload('proxy'), ['visitor', 'lab-ws -c 2 ws://www.ferry.test/live', /\n +\d+ s  09:10 to Skye, on time\n +\d+ s  09:25 to Mull, 5 minutes late\n$/]]},
  '16-9': {id: 'http-tls-9', wrongGuess: 'A', right: 'B', run: /^pc# [^\n]*\n +\d+ s  Half-time\. 1:1\nlab-ws: the connection was cut after \d+ s, without a goodbye\n$/, again: true,
    tryIt: [last('pc', 'curl http://www.match.test', 'Aberdeen against Dundee. The score is at /live.'), last('pc', 'curl https://www.match.test', 'Aberdeen against Dundee. The score is at /live.'), last('pc', 'lab-ws -v ws://www.match.test/live', 'lab-ws: the proxy opens no tunnel to port 80: 403 Access violation'), ['pc', 'lab-ws -v -p 4 -c 2 wss://www.match.test/live', /< pong, after \d+ s\n[^]*The second half begins\./]],
    look: [['pc', 'lab-ws wss://www.auction.test/live', /\n +\d+ s  The old clock\. Who bids 40\?\nlab-ws: the connection was cut after \d+ s, without a goodbye\n$/], has('gate', 'cat /etc/tinyproxy/tinyproxy.conf', 'Timeout 10'), has('proxy', `cat ${CONF}/proxy.conf`, 'proxy_read_timeout 10s;'), last('web', 'cat /etc/live/live.conf', 'ping=0')],
    untouched: /What is the limit of each\? And which of the two can you change/, wrong: [sed('proxy', '10s', '1h', `${CONF}/proxy.conf`), reload('proxy')], wrongHint: /there is a second proxy on the way, gate/,
    fix: [sed('web', 'ping=0', 'ping=3', '/etc/live/live.conf'), ['pc', 'lab-ws -c 2 wss://www.auction.test/live', /\n +\d+ s  The old clock\. Who bids 40\?\n +\d+ s  40 from the lady in red\.\n$/]]},
  '16-task': {id: 'http-tls-task', task: true, look: [['pc', 'curl https://www.club.test', REFUSED('www.club.test', 443)], has('web', 'nginx', 'cannot load certificate "/etc/nginx/tls/www.crt"')], untouched: /A CA begins with its key/,
    wrong: [quiet('pc', 'openssl ecparam -name prime256v1 -genkey -noout -out /ca/ca.key'), quiet('pc', 'openssl req -x509 -key /ca/ca.key -subj /CN=Club-CA -days 365 -out /ca/ca.crt'), request('web', 'www', ['www.club.test'], '/stick/www.csr')], wrongHint: /The request is on the stick/,
    fix: [signs('pc', '/stick/www.csr', '/stick/www.crt'), quiet('web', 'cp /stick/www.crt /etc/nginx/tls/www.crt'), quiet('web', 'nginx'), has('pc', 'curl https://www.club.test', 'unable to get local issuer certificate'), quiet('pc', 'cat /ca/ca.crt >> /etc/ssl/certs/ca-certificates.crt'), last('pc', 'curl https://www.club.test', 'Welcome to the chess club.')],
    after: [last('web', 'openssl x509 -noout -checkend 604800 -in /etc/nginx/tls/www.crt', 'Certificate will not expire')]},
};
const names = wanted.filter(name => LESSONS[name]), only = names.length ? names : Object.keys(LESSONS);
const runs = wanted.filter(name => /^\d+-(light|dark)$/.test(name));

async function lesson(context, name, label, log) {
  const L = LESSONS[name], page = await context.newPage(), errors = [];
  if (SLOW > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: SLOW});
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
    // curl's own star is in a code element.
    const marks = await page.evaluate(() => { const copy = document.querySelector('main').cloneNode(true); copy.querySelectorAll('pre, .term, code, dt').forEach(part => part.remove()); return copy.textContent.match(/.{0,30}[*`].{0,30}/)?.[0]; });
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
    await page.waitForFunction(() => /running: the network of the club/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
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
  if (L.task) check(/^Right: -checkend/.test(await text('[data-question-feedback]')), 'after a reload the answer of part 2 still shows');
  if (!L.task) check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.close();
}

// The task's second part: a wrong word gets its own reply, and the right one finishes the task.
async function word(page, check) {
  const RIGHT = /^Right: -checkend\./;
  check(!await page.locator('[data-donebar]').isVisible(), 'part 1 alone does not finish the task');
  for (const [typed, want] of [['-enddate', /^Not this one.*prints a date/], ['-dates', /prints a date/], ['-days', /how long a new certificate is good/], ['-checkhost', /stands right beside it/], ['expires', /The option stands above it/], ['-noout', /The first of them is about time/], ['I think -checkend', /^Almost.*Type it alone/],
    ['-checkend', RIGHT], ['checkend', RIGHT], ['--checkend', RIGHT], ['\u2013checkend', RIGHT], ['-Checkend', RIGHT], ['"-checkend"', RIGHT], ['\u201c-checkend\u201d.', RIGHT], ['-checkend arg', RIGHT], ['-checkend 604800', RIGHT], ['the option is -checkend', RIGHT], ['x509 -checkend', RIGHT], ['openssl x509 -checkend 604800', RIGHT],
    ['openssl x509 -noout -checkend 604800 -in /etc/nginx/tls/www.crt', RIGHT], ['openssl x509 -in www.crt -checkend 604800 -noout', RIGHT], ['web# openssl x509 -checkend 604800 -in a.crt', RIGHT]]) {
    await page.fill('#question-word', typed);
    await page.press('#question-word', 'Enter');
    check(want.test(await page.locator('[data-question-feedback]').textContent()), `the word ${typed} gets its own reply`);
    if (typed === '-dates') check(await page.locator('[data-question-feedback] details').count() === 0, 'two wrong tries do not show the answer yet');
    if (typed === '-days') check(await page.locator('[data-question-feedback] details').count() === 1, 'the third wrong try offers the answer');
  }
}

// The manual page that the task names has the word, man nc opens the page of the nc that the guest has, and the
// task's page gives away neither the word nor the port.
async function manual(browser, log) {
  // A learner of its own: the lesson that runs beside it finishes the task, and then the word shows.
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE + 'lessons/16-task/');
  await page.waitForFunction(() => /are running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 3 * MINUTE});
  const shown = await page.locator('main').innerText();
  if (/checkend/.test(shown)) throw new Error('the task shows the option that the learner has to find');
  for (const [name, want] of [['curl', /-v, --verbose/], ['nginx', /stop, quit, reopen, reload/], ['tinyproxy', /light-weight HTTP proxy/], ['req', /-addext ?ext/], ['x509', /-checkend ?arg ?Checks if the certificate expires within the next/]]) {
    await page.fill('#term-fix input', `man ${name}`);
    await page.press('#term-fix input', 'Enter');
    await page.waitForFunction(name => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector(`#manuals-dialog article[data-page*="${name}."]`), name);
    const entry = await page.evaluate(name => document.querySelector(`#manuals-dialog article[data-page*="${name}."]`).textContent.replace(/\s+/g, ' '), name);
    if (!want.test(entry)) throw new Error(`the manual page of ${name} does not have what the chapter needs`);
    log.push(`  ok man ${name} opens the page that the chapter needs`);
    await page.keyboard.press('Escape');
  }
  await context.close();
}

// A learner who finished the chapter before it had 16.8 and 16.9 keeps every mark, and the course goes on with 16.8.
async function finishedBefore(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      for (const {id} of chapter.lessons) if (!['http-tls-8', 'http-tls-9'].includes(id)) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent(), state = await page.locator('[data-chapter="http-tls"] [data-state]').textContent();
  if (next !== 'Lesson 16.8 A connection that stays open' || state !== '8 of 10 done') throw new Error(`for a learner who had finished, the home page says "${state}", and goes on with "${next}"`);
  await page.goto(BASE + 'chapters/http-tls/');
  const open = await page.locator('.lessons li:not(.is-done) .n').allTextContents();
  if (open.join(' ') !== '16.8 16.9') throw new Error(`for a learner who had finished, the chapter page has these to do: ${open.join(' ')}`);
  log.push('  ok a learner who had finished keeps every mark, and has 16.8 and 16.9 to do');
  await context.close();
}

// After the chapters before it the course goes on with 16.1.
async function onward(browser, log) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => {
    for (const chapter of JSON.parse(document.querySelector('[data-course]').textContent)) {
      if (chapter.number <= 15) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, JSON.stringify({done: true}));
    }
  });
  await page.reload();
  const next = await page.locator('[data-next-title]').textContent();
  if (!/^Lesson 16\.1/.test(next)) throw new Error(`after the chapters before it the home page goes on with "${next}"`);
  log.push(`  ok after the chapters before it the home page goes on with ${next}`);
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  for (const label of runs.length ? runs : ['390-light', '1200-dark']) {
    const [width, theme] = label.split('-'), log = [label];
    const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme});
    const jobs = [...only.map(name => () => lesson(context, name, label, log)), ...(names.length ? [] : [() => manual(browser, log), () => onward(browser, log), () => finishedBefore(browser, log)])];
    // Each page is a whole machine: two at a time.
    await Promise.all([0, 1].map(async () => {
      for (let job; (job = jobs.shift());) await job().catch(error => { failed++; log.push('  FAILED ' + error.message); });
    }));
    if (!names.length && !failed) {
      const page = await context.newPage();
      await page.goto(BASE);
      const state = await page.locator('[data-chapter="http-tls"] [data-state]').textContent();
      if (state !== 'Done') { failed++; log.push(`  FAILED the home page says "${state}" for chapter 16`); } else log.push('  ok the home page shows chapter 16 as done');
      await page.goto(BASE + 'chapters/http-tls/');
      const done = await page.locator('.lessons li.is-done').count();
      await page.screenshot({path: path.join(SHOTS, `${label}-chapter16.png`), fullPage: true});
      if (done !== 10) { failed++; log.push(`  FAILED the chapter page shows ${done} of 10 done`); } else log.push('  ok the chapter page shows all ten done');
    }
    await context.close();
    console.log(log.join('\n'));
  }
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
})();
