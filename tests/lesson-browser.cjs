// Lesson 5.4 end to end in a real browser, over HTTP, with the real routers:
//
//   node tests/lesson-browser.cjs .work/web [390-light 1200-dark ...]
//
// For each width and theme: the home page starts the course, the guess, the run and
// its marks, the terminal's router tabs and Stop, a first Check that fails with the
// traceroute hint, the fix on r3, a Check that passes and marks the lesson done, and a
// reload that keeps it all. Then the home and chapter pages show the done mark.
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
  page.on('console', message => { if (message.type() === 'error' && !/favicon/.test(message.location()?.url ?? '')) errors.push(message.text()); });
  const shot = async label => page.screenshot({path: path.join(SHOTS, `${name}-${label}.png`), fullPage: true});
  const started = Date.now();
  const text = selector => page.locator(selector).first().textContent();

  // The home page starts the course at the one lesson that is online.
  await page.goto(BASE);
  check(await page.locator('[data-next-link]').getAttribute('href') === 'lessons/5-4/', 'the home page starts at lesson 5.4');
  check((await text('[data-chapter="routers"] [data-state]')) === '1 of 5 lessons online', 'chapter 5 says 1 of 5 lessons online');
  check(await page.locator('.home-planned').count() > 30, 'the other chapters are Planned rows');
  await shot('1-home');
  await page.click('[data-next-link]');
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

  // Step 3: the note on the output, the terminal's tabs and Stop.
  await page.click('[data-go-why]');
  check(await page.locator('#read-output').isVisible(), 'step 3 explains how to read the output');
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
  check((await text('[data-chapter="routers"] [data-state]')) === '1 of 5 lessons done', 'the home page says 1 of 5 lessons done for chapter 5');
  check((await text('[data-next-label]')) === 'Every lesson so far is done', 'the card says every lesson so far is done');
  await shot('7-home-done');
  await page.goto(BASE + 'chapters/routers/');
  check(await page.locator('li[data-lesson="routers-4"].is-done').count() === 1, 'the chapter page marks 5.4 done');
  await shot('8-chapter');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  check(!overflow, 'no page-wide horizontal scrolling');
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
      await lesson(browser, run);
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
