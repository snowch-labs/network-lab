// What the tests of the practice pages share, such as find-the-fault-browser.cjs.
//
//   node tests/find-the-fault-browser.cjs .work/web [390-light 1200-dark ...]
//
// Each width goes through half of the faults on the page, so that every fault is found once: what the page says, the mend of the
// page's own data typed on its hosts, Check, and Another fault. On the way: a Check before the mend, a wrong mend and its hint,
// the hints layer by layer, Reset network, a reload, the answer after giving up, that the page never names the fault before it is
// mended, and the list of what was found. SLOW=3 gives the browser a third of the processor. Screenshots go to $SHOTS (default
// .work/shots). Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2), runs = wanted.length ? wanted : ['390-light', '1200-dark'];
const SHOTS = process.env.SHOTS || '.work/shots', SLOW = +process.env.SLOW || 1;

// walk: the fault after whose mend the test asks for every hint.
// The page's place, layers and number of faults come from its data. At least four faults, so that each width has two.
// slower: how many times longer the waits may be, for a network that needs long to settle.
// wrong: {FAULT: {run: [[host, command]...], says}}: a wrong mend for some faults. number: which line has the handle in the place of NUMBER.
exports.testPractice = async ({folder, port, wrong, number, walk, slower = 1}) => {
  const MINUTE = 60_000 * Math.max(1, SLOW) * slower;
  const data = (await import(pathToFileURL(path.resolve(__dirname, `../site/practice/${folder}/practice-faults.mjs`)))).default, {place = 'the network of the firm'} = data;
  const BASE = `http://127.0.0.1:${port}/network-lab/`, PAGE = `${BASE}practice/${folder}/`, KEY = `network-lab:lesson:${data.id}`, TERM = '#term-practice', total = data.faults.length;

  async function practice(browser, label, log) {
    const [width, theme] = label.split('-'), mine = data.faults.filter((fault, n) => n % 2 === (theme === 'light' ? 0 : 1));
    const context = await browser.newContext({viewport: {width: +width, height: +width < 600 ? 844 : 900}, colorScheme: theme}), page = await context.newPage(), errors = [];
    if (SLOW > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: SLOW});
    const check = (condition, message) => { if (!condition) throw new Error(message); log.push(`  ok ${message}`); };
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('dialog', dialog => dialog.accept());
    const text = selector => page.locator(selector).first().textContent(), record = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
    const shot = part => page.screenshot({path: path.join(SHOTS, `${label}-${folder}-${part}.png`), fullPage: true});
    // The network is up, and the page waits for the learner.
    const running = () => page.waitForFunction(place => document.querySelector('[data-machine-text]').textContent === `The hosts are running: ${place}.` && !document.querySelector('[data-check]').disabled, place, {timeout: 6 * MINUTE});
    async function run(host, command) {
      await page.click(`${TERM} .term-tabs button[data-host=${host}]`);
      const line = `${host}# ${command}\n`, before = (await text(`${TERM} .term-out`)).split(line).length;
      await page.fill(`${TERM} input`, command);
      await page.press(`${TERM} input`, 'Enter');
      await page.waitForFunction(([selector, line, before]) => {
        const box = document.querySelector(selector);
        return box.querySelector('[data-term-stop]').hidden && box.querySelector('.term-out').textContent.split(line).length > before;
      }, [TERM, line, before], {timeout: 3 * MINUTE});
      const out = await text(`${TERM} .term-out`);
      return out.slice(out.lastIndexOf(line));
    }
    async function mend({key, mend: commands}) {
      let last = '';
      for (const [host, command] of commands) last = await run(host, command.includes('NUMBER') ? command.replace('NUMBER', last.match(number[key])[1]) : command);
    }
    const said = async () => (await text('[data-fix-feedback]')).replace(/\s+/g, ' ');
    async function press(want, message) {
      await page.click('[data-check]');
      await page.waitForFunction(() => /^(It |The check)/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 5 * MINUTE});
      const words = await said();
      check(want.test(words), `${message}: ${words.slice(0, 160)}`);
    }
    async function hint() {
      const before = await page.locator('[data-hints] li').count();
      await page.click('[data-hint]');
      await page.waitForFunction(before => document.querySelectorAll('[data-hints] li').length > before && !document.querySelector('[data-hint]').disabled, before, {timeout: 3 * MINUTE});
      return (await page.locator('[data-hints] li').last().textContent()).trim();
    }
    // Nothing on the page, and nothing that the terminal has said by itself, names the fault.
    const secret = async fault => {
      const seen = await page.evaluate(() => document.querySelector('main').innerHTML);
      check(!seen.includes(fault.name) && !seen.includes(fault.key) && !seen.includes(fault.clue) && await page.evaluate(() => !document.querySelector('[data-found-list]').textContent), `${fault.key}: the page does not name the fault`);
    };

    // A first visit chooses a fault, and a reload keeps it.
    await page.goto(PAGE);
    const first = (await record()).fault;
    check(data.faults.some(({key, say}) => key === first && say), 'a first visit chooses a fault');
    check(await text('[data-say]') === data.faults.find(({key}) => key === first).say, 'the page says what does not work');
    await page.reload();
    check((await record()).fault === first, 'a reload keeps the fault');
    await page.evaluate(key => localStorage.removeItem(key), KEY);

    await page.goto(`${PAGE}?practice-fault=${mine.map(({key}) => key).join(',')}`);
    await running();
    await secret(mine[0]);
    const whole = async part => {
      const cut = await page.evaluate(() => [...document.querySelectorAll('main .code-block')].filter(box => box.scrollWidth > box.clientWidth + 1).map(box => box.textContent));
      check(!cut.length && !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${part}: every command shows whole, and the page does not scroll sideways ${cut.join(' | ')}`);
    };
    await whole('the page');
    await shot('start');
    const found = [];
    for (const [n, fault] of mine.entries()) {
      const {key, say, name, layer, clue} = fault;
      check((await record()).fault === key && await text('[data-say]') === say, `${key}: the page says "${say.slice(0, 60)}…"`);
      if (n === 0) {
        await press(/^It does not work yet\./, `${key}: a Check before the mend`);
        await secret(fault);
        // The layers in turn: good until the one with the fault.
        const at = data.layers.findIndex(one => one.key === layer);
        for (const one of data.layers.slice(0, at)) check(await hint() === `${one.name}: ${one.good}`, `the hint says that the ${one.key} is good`);
        const own = data.layers[at];
        check(await hint() === `${own.name}: ${own.bad}`, `then that the ${own.key} is not`);
        const second = await hint();
        check(second.startsWith(`${own.name}: Look at `) && /: Look at [\w -]+\.$/.test(second), `then where: ${second}`);
        await hint();
        check((await page.locator('[data-hints] li').last().innerHTML()).includes(clue), 'then what is wrong there');
        check(await page.locator('[data-note]:checked').count() === at, 'the layers that are good have a tick');
        await shot('hints');
        await page.click('[data-reset-network]');
        await page.waitForFunction(() => document.querySelector('#term-practice .term-out').textContent === 'The network was built again, with the same fault.', null, {timeout: 6 * MINUTE});
        check(await page.locator('[data-hints] li').count() === 0 && await page.locator('[data-note]:checked').count() === 0, 'and the hints about the network that is gone are gone too');
        await press(/^It does not work yet\./, `${key}: Reset network brings the same fault back`);
      }
      if (n === 1) {
        await page.click('[data-answer]');
        check((await said()).includes(name), `${key}: the answer names the fault`);
        await whole('the answer');
        await shot('answer');
      }
      if (wrong[key]) {
        for (const [host, command] of wrong[key].run) await run(host, command);
        await press(wrong[key].says, `${key}: a wrong mend gets its hint`);
        if (wrong[key].hint) {
          let words = '';
          for (let press = 0; press < data.layers.length + 2 && !wrong[key].hint.test(words); press++) words = await hint();
          check(wrong[key].hint.test(words), `${key}: Hint speaks about the wrong mend too: ${words.slice(0, 120)}`);
        }
        await page.click('[data-reset-network]');
        await page.waitForFunction(() => document.querySelector('#term-practice .term-out').textContent === 'The network was built again, with the same fault.', null, {timeout: 6 * MINUTE});
      }
      await mend(fault);
      // The rules are in another order now, or one too many is left. They do the same, so no hint may say that they are wrong.
      if (key === walk) for (const [at, one] of data.layers.entries()) {
        const words = await hint();
        check(words === `${one.name}: ${one.good}${at === data.layers.length - 1 ? ' Everything is as the plan says now: choose Check.' : ''}`, `${key}: after the mend, the hint says that the ${one.key} is good`);
      }
      await press(/^It works again, and the page finds nothing else that is broken\./, `${key}: the mend passes`);
      check((await said()).includes(name), `${key}: the page names the fault`);
      if (n !== 1) found.push(key);
      check(JSON.stringify((await record()).found) === JSON.stringify(found), `${key}: ${n === 1 ? 'does not count, because the answer was shown' : 'counts as found'}`);
      if (n === 0) {
        await shot('mended');
        await page.reload();
        await running();
        check(/^You have mended this fault already\. The network was built again, and it has the fault again\./.test(await said()) && (await text('[data-count]')) === `1 of ${total} faults found.`, 'after a reload the fault still counts, and the page says that it is back');
        check(await page.locator('[data-hint]').isVisible(), 'and Hint is there again');
      }
      if (n < mine.length - 1) {
        await page.click('[data-another]');
        check((await record()).fault === mine[n + 1].key && !(await page.locator('[data-note]:checked').count()), 'another fault, and the ticks are gone');
        await running();
      }
    }
    // With all others found, the last one ends the practice.
    await page.evaluate(([key, keys]) => localStorage.setItem(key, JSON.stringify({...JSON.parse(localStorage.getItem(key)), fault: keys[0], found: keys.slice(1), met: keys, mended: false, shown: false, tries: 0})), [KEY, [mine[0].key, ...data.faults.map(({key}) => key).filter(key => key !== mine[0].key)]]);
    await page.goto(PAGE);
    await running();
    check(await page.locator('[data-donebar]').isHidden(), 'one is left');
    await mend(mine[0]);
    await press(/^It works again/, 'the last one');
    check(await page.locator('[data-donebar]').isVisible() && (await record()).done && await text('[data-count]') === `You have found all ${total} faults.`, 'the page says that all were found');
    await page.click('[data-found] summary');
    check(await page.locator('[data-found-list] li').count() === total, 'the list has every fault');
    await shot('done');
    await page.click('[data-start-again]');
    await page.waitForFunction(total => document.querySelector('[data-count]')?.textContent === `0 of ${total} faults found.`, total);
    check(!(await record()).done, 'Start this practice again clears the list');
    check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    await context.close();
  }

  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, port), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  await Promise.all(runs.map(async label => {
    const log = [label];
    await practice(browser, label, log).catch(error => { failed++; log.push('  FAILED ' + error.message); });
    console.log(log.join('\n'));
  }));
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'All passed');
  process.exitCode = failed ? 1 : 0;
};
