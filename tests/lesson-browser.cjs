// Lesson 5.4 end to end in a real browser, over HTTP, with the real routers:
//
//   node tests/lesson-browser.cjs .work/web [390-light 1200-dark ...]
//
// For each width and theme: the home and chapter pages, the guess, the run and
// its marks, the terminal's router tabs and Stop, a first Check that fails with the
// traceroute hint, the fix on r3, a Check that passes and marks the lesson done, and a
// reload that keeps it all. Then the home and chapter pages show the done mark.
// Then Manuals: the lesson's entries in the shell's Manuals panel, a page whole with its
// licence notice, a link to one option and to a section, a search of every page, `man` in
// the terminal, the reader's own page, and the pages a lesson names without a connection.
// Screenshots go to $SHOTS (default .work/shots). Needs playwright (NODE_PATH) and,
// where Playwright has no browser of its own, CHROMIUM.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const {serve} = require('./serve.cjs');

const [root = '.work/web', ...wanted] = process.argv.slice(2);
const RUNS = (wanted.length ? wanted : ['390-light', '1200-dark', '390-dark', '1200-light']).map(name => {
  const [width, theme] = name.split('-');
  return {name, width: +width, theme};
});
const SHOTS = process.env.SHOTS || '.work/shots';
const PORT = 8157;
const BASE = `http://127.0.0.1:${PORT}/network-lab/`;
const MINUTE = 60_000;

function check(condition, message) {
  if (!condition) throw new Error(message);
  console.log('  ok', message);
}

async function lesson(browser, {name, width, theme}) {
  const context = await browser.newContext({viewport: {width, height: width < 600 ? 844 : 900}, colorScheme: theme});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const shot = async label => page.screenshot({path: path.join(SHOTS, `${name}-${label}.png`), fullPage: true});
  const started = Date.now();
  const text = selector => page.locator(selector).first().textContent();

  // The home page starts the course at the one lesson that is online.
  await page.goto(BASE);
  check(await page.locator('[data-next-link]').getAttribute('href') === 'lessons/1-1/', 'the home page starts at lesson 1.1');
  check((await text('[data-chapter="routers"] [data-state]')) === '', 'chapter 5 has every lesson online, so its row says nothing more');
  // Every chapter, project and practice page of the plan without a page.
  const has = (kind, {folder}) => fs.existsSync(path.join(__dirname, '../site', kind, folder, 'index.html'));
  const rows = require('../plan.json').parts.flatMap(({chapters = [], projects = [], project, practice}) => [...chapters.map(chapter => ['chapters', chapter]), ...projects.map(project => ['projects', project]),
    ...(practice ? [['practice', practice]] : []), ...(project ? [['projects', project]] : [])]), online = rows.filter(([kind, row]) => has(kind, row));
  check(await page.locator('.home-planned').count() === rows.length - online.length, `the rows without a page, ${rows.length - online.length} of them, say Planned`);
  // Each row that has a page leads to it, in the order of the plan. A part has its chapters or projects, then its practice page and its project.
  check(JSON.stringify(await page.locator('.home-rows a').evaluateAll(links => links.map(link => link.getAttribute('href')))) === JSON.stringify(online.map(([kind, {folder}]) => `${kind}/${folder}/`)), `the other ${online.length} rows lead to their pages, in the plan's order`);
  // A new learner sees Optional on the rows of projects and practice pages, and nothing where the whole part of chapters is optional.
  const marks = await page.locator('[data-project] [data-state], [data-practice] [data-state]').evaluateAll(states => states.map(state => state.textContent === (state.hasAttribute('data-plain') ? '' : 'Optional')));
  check(marks.length && marks.every(Boolean), 'the projects and practice pages are marked as optional, once');
  // With every part open, long names of projects fit, on a phone too.
  await page.evaluate(() => { for (const part of document.querySelectorAll('.home-part')) part.open = true; });
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'the whole list fits the screen');
  // The footer's Source and licences block links the private route of shared's licence policy (LCR-1).
  await page.locator('footer summary').first().click();
  const report = page.locator('footer a', {hasText: 'Report a licence concern'});
  const reportBox = await report.boundingBox();
  check(await report.isVisible() && reportBox.height >= 44 && (await report.getAttribute('href')).endsWith('/docs/licence-compliance-and-remediation.md#report-a-concern'),
    'the open footer links the route to report a licence concern, at least 44 px high');
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'the open footer fits the screen');
  await shot('1-home');
  await page.goto(BASE + 'chapters/routers/');
  await page.click('li[data-lesson="routers-4"] a');
  await page.waitForURL(/lessons\/5-4\/$/);
  await shot('2-lesson-start');

  // Step 1: guess A, then run it.
  await page.waitForFunction(() => /running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 4 * MINUTE});
  console.log(`  the routers ran after ${((Date.now() - started) / 1000).toFixed(1)} s`);
  await page.locator('.lesson-choice', {has: page.locator('input[value=A]')}).click();
  check((await text('[data-go-run]')) === 'Run it', 'with a guess the button says Run it');
  await page.click('[data-go-run]');
  await page.waitForSelector('[data-verdict]:not([hidden])', {timeout: 2 * MINUTE});
  check(/3 received/.test(await text('[data-output]')), 'the run prints 3 received');
  check(/Your guess was not right/.test(await text('[data-verdict]')), 'the verdict says the guess was not right');
  check(await page.locator('.lesson-choice.is-answer input[value=C]').count() === 1, 'C is marked as the answer');
  check(await page.locator('.lesson-choice.is-guess input[value=A]').count() === 1, 'A is marked as the guess');
  check(await page.locator('[data-step=read].is-missed').count() === 1, 'step 1 has a cross');
  check(await page.locator('[data-step=run].is-done').count() === 1, 'step 2 has a tick');
  await shot('3-run');

  // Step 3: the explanation, the terminal's tabs and Stop.
  await page.click('[data-go-why]');
  check(await page.locator('[data-explain] .takeaway').isVisible(), 'step 3 explains what happened');
  const term = '#term-example';
  await page.click(`${term} .term-tabs button[data-host=r2]`);
  check(await page.locator(`${term} .term-tabs button[data-host=r2]`).getAttribute('aria-pressed') === 'true', 'the r2 tab is pressed');
  check((await text(`${term} .term-prompt span`)) === 'r2', 'the prompt names r2');
  const tabBox = await page.locator(`${term} .term-tabs button`).first().boundingBox();
  check(tabBox.height >= 44 && tabBox.width >= 44, 'a tab is at least 44 px');
  await page.locator(`${term} .term-chips button`, {hasText: /^sysctl net.ipv4.ip_forward$/}).click();
  await page.waitForFunction(selector => document.querySelector(selector).textContent.includes('ip_forward = 0'), `${term} .term-out`, {timeout: MINUTE});
  check(true, 'sysctl on r2 says forwarding is off');
  await page.click(`${term} .term-tabs button[data-host=r1]`);
  await page.fill(`${term} input`, 'ping 10.0.12.2');
  await page.press(`${term} input`, 'Enter');
  await page.waitForSelector(`${term} [data-term-stop]:not([hidden])`);
  await page.waitForTimeout(3000);
  await page.click(`${term} [data-term-stop]`);
  await page.waitForSelector(`${term} [data-term-stop][hidden]`, {state: 'attached', timeout: 20000});
  await page.fill(`${term} input`, 'hostname');
  await page.press(`${term} input`, 'Enter');
  await page.waitForFunction(selector => /r1# hostname\s*\nr1/.test(document.querySelector(selector).textContent), `${term} .term-out`, {timeout: 20000});
  check(true, 'Stop ends a ping, and the next command runs on r1');
  await shot('4-why');

  // Step 4: a Check that fails, the hint, the fix on r3, a Check that passes.
  await page.click('[data-go-fix]');
  check(await page.locator('[data-net=fix]').isVisible(), 'the fix step shows the network to fix');
  await page.click('[data-check]');
  await page.waitForFunction(() => /Not fixed|Fixed/.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 3 * MINUTE});
  const first = await text('[data-fix-feedback]');
  check(/Not fixed yet/.test(first) && /traceroute -n -q 1 -w 1 -m 4 10\.0\.34\.4/.test(first), 'the first Check fails with the traceroute hint');
  const fix = '#term-fix';
  await page.locator(`${fix} .term-chips button`, {hasText: /^traceroute/}).click();
  await page.waitForFunction(selector => /traceroute to[\s\S]*\*/.test(document.querySelector(selector).textContent), `${fix} .term-out`, {timeout: MINUTE});
  await page.waitForSelector(`${fix} [data-term-stop][hidden]`, {state: 'attached', timeout: MINUTE});
  await page.click(`${fix} .term-tabs button[data-host=r3]`);
  await page.fill(`${fix} input`, 'sysctl -w net.ipv4.ip_forward=1');
  await page.press(`${fix} input`, 'Enter');
  await page.waitForFunction(selector => document.querySelector(selector).textContent.includes('ip_forward = 1'), `${fix} .term-out`, {timeout: MINUTE});
  await page.click('[data-check]');
  await page.waitForFunction(() => /Fixed\./.test(document.querySelector('[data-fix-feedback]').textContent), null, {timeout: 3 * MINUTE});
  check(true, 'the Check passes after the fix on r3');
  check(await page.locator('[data-step=fix].is-done').count() === 1, 'step 4 has a tick');
  check(await page.locator('[data-donebar]').isVisible(), 'the lesson says it is done');
  check(await page.locator('.lesson-form.is-onward').count() === 1, 'the way on is the main button');
  await shot('5-fixed');

  // A reload keeps the step, the guess and the done mark.
  await page.reload();
  await page.waitForSelector('[data-donebar]:not([hidden])');
  check(await page.locator('#step-4').getAttribute('aria-expanded') === 'true', 'after a reload the fix step is open');
  check(/Fixed\. Lesson 5\.4 is done/.test(await text('[data-fix-feedback]')), 'after a reload the result still says Fixed');
  check(await page.locator('[data-step=read].is-missed').count() === 1, 'after a reload the guess keeps its mark');
  check((await text('[data-output]')) === '', 'after a reload no earlier output shows');
  await shot('6-reload');

  // The home page and the chapter page show the done mark.
  await page.goto(BASE);
  check((await text('[data-chapter="routers"] [data-state]')) === '1 of 6 done', 'the home page says 1 of 6 done for chapter 5');
  check((await text('[data-next-title]')) === 'Lesson 1.1 A host and its addresses', 'the card goes on with lesson 1.1, the first that is not done');
  await shot('7-home-done');
  await page.goto(BASE + 'chapters/routers/');
  check(await page.locator('li[data-lesson="routers-4"].is-done').count() === 1, 'the chapter page marks 5.4 done');
  await shot('8-chapter');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  check(!overflow, 'no page-wide horizontal scrolling');
  // The end: every lesson that is online done, first with lessons still planned and then without any. Projects and practice pages do not count, planned or online.
  await page.goto(BASE);
  const end = await page.evaluate(async ([base, ids]) => {
    const {mount} = await import(base + 'home.mjs'), main = document.querySelector('main'), kept = {...localStorage}, data = main.querySelector('[data-course]');
    const says = () => { mount(main).unmount(); return main.querySelector('.home-next').innerText.replace(/\s+/g, ' '); };
    for (const chapter of JSON.parse(data.textContent)) for (const {id} of chapter.lessons) localStorage.setItem(`network-lab:lesson:${id}`, '{"done":true}');
    for (const row of main.querySelectorAll('.home-planned')) if (row.querySelector('.n').textContent.trim()) row.closest('li').remove();
    const whole = says();
    data.textContent = JSON.stringify(JSON.parse(data.textContent).map((chapter, n) => n ? chapter : {...chapter, total: chapter.total + 1}));
    const part = says();
    // The rows of projects and practice pages, done or begun, change nothing in the card. Their marks are read from the plan's ids.
    for (const id of ids) localStorage.setItem(`network-lab:lesson:${id}`, '{"done":true}');
    const extra = says();
    localStorage.clear();
    for (const key in kept) localStorage.setItem(key, kept[key]);
    return {whole, part, extra};
  }, [BASE, rows.map(([, row]) => row.id).filter(Boolean)]);
  check(end.extra === end.part, 'done projects and practice pages change nothing in the counts');
  check(/Every lesson is done You have finished the course/.test(end.whole), 'with every chapter whole and done, the home page says that the course is finished');
  check(/Every lesson so far is done More lessons are planned/.test(end.part), 'with a lesson still planned, it does not');
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await context.close();
}

// The manual reader, in a fresh browser profile, so that the offline part starts with
// nothing saved.
async function manuals(browser, {name, width, theme}) {
  const context = await browser.newContext({viewport: {width, height: width < 600 ? 844 : 900}, colorScheme: theme});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error' && !/favicon|ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(message.text() + (message.location()?.url ?? ''))) errors.push(message.text()); });
  const shot = async label => page.screenshot({path: path.join(SHOTS, `${name}-manuals-${label}.png`)});
  const panel = '#manuals-dialog';
  const wide = async selector => page.evaluate(sel => {
    const box = document.querySelector(sel);
    return document.documentElement.scrollWidth > innerWidth + 1 || (box && box.scrollWidth > box.clientWidth + 1);
  }, selector);
  const target = () => page.evaluate(() => {
    const node = document.querySelector('#manuals-dialog [id].is-target, [data-manual-reader] [id].is-target');
    if (!node) return null;
    const box = node.getBoundingClientRect();
    return {id: node.id, page: node.closest('[data-page]')?.dataset.page, inView: box.top >= 0 && box.top < innerHeight};
  });

  // The control is in the header, before Settings, and lists the lesson's pages.
  await page.goto(BASE + 'lessons/5-4/');
  const control = page.locator('header #manuals-open');
  check(await control.getAttribute('aria-label') === 'Manuals', 'the header has the Manuals control');
  check(await page.evaluate(() => document.querySelector('#manuals-open').nextElementSibling?.id === 'app-status-open'), 'Manuals stands before Settings');
  const size = await control.boundingBox();
  check(size.height >= 44 && size.width >= 44, 'the control is at least 44 px');
  await control.click();
  await page.waitForSelector(`${panel} .manuals-list li [data-read-page]`);
  check(await page.evaluate(() => document.activeElement?.matches('[data-manuals-close]')), 'opening the panel moves the focus to Close');
  const listed = await page.locator(`${panel} .manuals-list h3`).allTextContents();
  check(listed.join(' ').includes('sysctl(8)') && listed.join(' ').includes('ip-route(8)') && listed.length === 6, 'the panel lists the 6 pages the lesson uses');
  check(/Checked against Debian 12, iproute2 /.test(await page.locator(`${panel} .manuals-list li[data-tool="ip-route(8)"]`).textContent()), 'an entry says which package its page is from');
  check(/via names the router/.test(await page.locator(`${panel} li[data-tool="ip-route(8)"] .manuals-note`).textContent()), 'an entry has the lesson\'s note');
  check(await page.locator(`${panel} button[data-read-page="ip-route.8"]`).textContent() === 'Read ip-route(8) at via [ FAMILY ] ADDRESS'
    && await page.locator(`${panel} button[data-read-page="ip-route.8"] code`).textContent() === 'via [ FAMILY ] ADDRESS', 'its button names the option it opens at, in code');
  await shot('1-panel');

  // A whole page: ip-route(8), opened at via, which is marked and in view.
  await page.click(`${panel} button[data-read-page="ip-route.8"]`);
  await page.waitForSelector(`${panel} [data-manual-body] article[data-page="ip-route.8"]`);
  await page.waitForFunction(() => document.querySelector('#manuals-dialog [id="via"].is-target'));
  const via = await page.evaluate(() => { const node = document.querySelector('#manuals-dialog [id="via"]'), box = node.getBoundingClientRect(); return box.top >= 0 && box.top < innerHeight; });
  check(via, 'the entry opens ip-route(8) at via, which is marked and in view');
  check(await page.evaluate(() => document.activeElement?.id === 'via'), 'the focus moves to via');
  await shot('2-via');
  check(!(await wide(panel)), 'the panel and the page do not scroll sideways');
  // A section of the page, from its list of sections.
  await page.click(`${panel} .manual-contents summary`);
  await page.click(`${panel} .manual-contents-list a[data-manual-anchor="examples"]`);
  await page.waitForFunction(() => document.querySelector('#manuals-dialog [id="examples"].is-target'));
  check(true, 'the list of sections leads to EXAMPLES');

  // The licence notice is shown whole at the end of the page.
  const notice = page.locator(`${panel} article[data-page="ip-route.8"] footer.man-notice#licence-notice`);
  await notice.scrollIntoViewIfNeeded();
  check(await notice.isVisible() && /GNU General Public License/.test(await notice.textContent()), 'the licence notice is visible at the end of the page');
  check(await page.evaluate(() => document.querySelector('#manuals-dialog article[data-page="ip-route.8"]').lastElementChild.matches('footer.man-notice')), 'the notice is the last part of the page');
  await shot('3-notice');

  // Find in this page.
  await page.fill(`${panel} [data-manual-find] input`, 'nexthop');
  await page.press(`${panel} [data-manual-find] input`, 'Enter');
  await page.waitForFunction(() => /^1 of \d+$/.test(document.querySelector('#manuals-dialog [data-manual-found]').textContent));
  check(await page.locator(`${panel} mark.manual-hit.is-current`).count() === 1, 'find in this page marks the first match');

  // Search every page, and land on ip-sysctl at ip_forward.
  await page.fill(`${panel} [data-manual-search] input`, 'ip_forward');
  await page.press(`${panel} [data-manual-search] input`, 'Enter');
  await page.waitForSelector(`${panel} .manual-results-list a[data-manual-page]`);
  const firstHit = page.locator(`${panel} .manual-results-list a[data-manual-page]:not(.manual-result-licence)`).first();
  check(await firstHit.getAttribute('data-manual-page') === 'ip-sysctl', 'the first result for ip_forward is in ip-sysctl');
  await shot('4-search');
  await firstHit.click();
  await page.waitForFunction(() => document.querySelector('#manuals-dialog [id="ip_forward"].is-target'));
  check(await page.evaluate(() => Boolean(document.querySelector('#manuals-dialog article[data-page="ip-sysctl"] [id="ip_forward"]'))), 'the result opens ip-sysctl at ip_forward');
  await shot('5-ip-sysctl');
  // Back to the list brings the lesson's entries again.
  await page.click(`${panel} [data-manuals-back]`);
  check(await page.locator(`${panel} .manuals-list li`).first().isVisible(), 'Back to the list shows the lesson\'s entries');

  // Escape closes the panel and gives the focus back to the control.
  await page.keyboard.press('Escape');
  check(!(await page.locator(panel).evaluate(node => node.matches(':popover-open'))), 'Escape closes the panel');
  check(await page.evaluate(() => document.activeElement?.id === 'manuals-open'), 'the focus is back on the control');

  // man in the terminal opens the reader; a page that does not exist gets a clear line.
  await page.click('#step-3');
  const term = '#term-example';
  await page.fill(`${term} input`, 'man sysctl');
  await page.press(`${term} input`, 'Enter');
  await page.waitForFunction(() => document.querySelector('#manuals-dialog')?.matches(':popover-open') && document.querySelector('#manuals-dialog article[data-page="sysctl.8"]'));
  check(/sysctl\(8\) is open in Manuals/.test(await page.locator(`${term} .term-out`).textContent()), 'man sysctl opens sysctl(8) in the reader, and the terminal says so');
  await shot('6-man-sysctl');
  await page.keyboard.press('Escape');
  check(await page.evaluate(() => document.activeElement?.matches('#term-example input')), 'after man, Escape returns to the terminal');
  await page.fill(`${term} input`, 'man nosuchpage');
  await page.press(`${term} input`, 'Enter');
  await page.waitForFunction(selector => /No manual page for nosuchpage/.test(document.querySelector(selector).textContent), `${term} .term-out`);
  await page.fill(`${term} input`, 'man ip-route | grep get');
  await page.press(`${term} input`, 'Enter');
  await page.waitForFunction(selector => /cannot go through a pipe/.test(document.querySelector(selector).textContent), `${term} .term-out`);
  check(true, 'man nosuchpage and a pipe each print a clear line');
  await page.keyboard.press('Escape');
  await shot('7-terminal');

  // The reader's own page, at an address that names a page and a part of it.
  await page.goto(BASE + 'manuals/?page=ping.8#c');
  await page.waitForFunction(() => document.querySelector('[data-manual-reader] [id="c"].is-target'));
  check((await target()).inView, 'manuals/?page=ping.8#c opens ping(8) at -c');
  check(!(await wide('[data-manual-reader]')), 'the reader\'s page does not scroll sideways');
  check(await page.title() === 'ping(8) · Manuals · Network Lab', 'the page\'s title names the manual page');
  await shot('8-page');
  // The course's worker keeps what a visit reads: the lesson's pages (OU-20) and this one.
  await page.waitForFunction(async () => Boolean(await caches.match(new URL('../manuals/pages/ping.8.html', location.href).href)), null, {timeout: MINUTE});
  check(true, 'the worker keeps the page that was read');

  // Without a connection, the reader's page and a page the lesson named still open.
  await context.setOffline(true);
  await page.goto(BASE + 'manuals/?page=traceroute.1#q');
  await page.waitForFunction(() => document.querySelector('[data-manual-reader] [id="q"].is-target'));
  check(await page.locator('[data-manual-reader] article[data-page="traceroute.1"] footer.man-notice').count() === 1, 'offline, the reader opens traceroute(1), a page lesson 5.4 names, at -q, with its notice');
  await page.reload();
  await page.waitForSelector('[data-manual-reader] article[data-page="traceroute.1"]');
  check(true, 'offline, a reload of the reader works');
  await shot('9-offline');
  await page.click('#app-status-open');
  await page.waitForFunction(() => /^Manuals: \d+ of \d+ manual pages are saved in this browser\. Save the course below to keep the rest\.$/.test(document.querySelector('[data-manuals-offline]').textContent));
  await page.waitForFunction(() => /^There is no connection, so the course cannot be saved now\.$/.test(document.querySelector('#network-lab-offline-status').textContent));
  check(true, 'Settings says how many manual pages are saved, and that the course cannot be saved without a connection');
  await context.setOffline(false);
  check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await context.close();
}

(async () => {
  fs.mkdirSync(SHOTS, {recursive: true});
  const server = await serve(root, PORT);
  const browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  let failed = 0;
  for (const run of RUNS) {
    console.log(run.name);
    try {
      if (!process.env.ONLY_MANUALS) await lesson(browser, run);
      await manuals(browser, run);
    } catch (error) {
      failed++;
      console.log('  FAILED', error.message);
    }
  }
  await browser.close();
  server.close();
  console.log(failed ? `${failed} of ${RUNS.length} runs failed` : `All ${RUNS.length} runs passed`);
  process.exitCode = failed ? 1 : 0;
})();
