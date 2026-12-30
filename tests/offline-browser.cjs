// The course without a connection, in a real browser, with the real worker (site/sw.js, the
// shared course-worker.js), the real hosts and a server that ends every connection:
//
//   node tests/offline-browser.cjs .work/web
//
// First a learner who has saved nothing: the lessons read before open again without a
// connection, and one never opened says that it is not on this device. Then a learner
// saves the course in Settings on one lesson. Every connection ends. Every page of the
// course opens, each as a new load; a lesson's hosts start from the saved copy and run a
// command; Manuals opens a page; and Settings says that the course is saved.
// It follows C Foundry's tests/offline-browser.cjs. Screenshots go to $SHOTS (default
// .work/shots). Needs what lesson-browser.cjs needs.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {chromium} = require('playwright');
const {serve} = require('./serve.cjs');

const [root = '.work/web'] = process.argv.slice(2);
const SHOTS = process.env.SHOTS || '.work/shots', PORT = 8170, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const STATUS = '#network-lab-offline-status';
const says = (page, pattern, timeout = MINUTE) => page.waitForFunction(([selector, source]) =>
  new RegExp(source).test(document.querySelector(selector)?.textContent ?? ''), [STATUS, pattern.source], {timeout});
const ok = message => console.log('  ok', message);

async function main() {
  fs.mkdirSync(SHOTS, {recursive: true});
  const state = {online: true};
  const server = await serve(root, PORT, state);
  const cut = () => { state.online = false; server.closeAllConnections(); };
  const browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  const report = {};
  const errors = [];
  const watch = context => context.on('page', page => page.on('pageerror', error => errors.push(`${page.url()}: ${error}`)));
  try {
    // Keep as you go: nothing saved, the connection ends, and the lessons read before still open.
    const reader = await browser.newContext({viewport: {width: 390, height: 844}});
    watch(reader);
    const read = await reader.newPage();
    for (const lesson of ['1-2', '1-1']) {
      await read.goto(BASE + `lessons/${lesson}/`);
      await read.waitForFunction(() => window.networkLabOfflineReady, null, {timeout: MINUTE});
    }
    cut();
    await read.goto(BASE + 'lessons/1-2/');
    assert.match(await read.textContent('main h1'), /^1\.2 /);
    ok('without a connection, a lesson read before opens again');
    await read.goto(BASE + 'lessons/2-1/');
    assert.equal(await read.textContent('h1'), 'This page is not on this device');
    assert.match(await read.textContent('body'), /save the course in Settings/);
    ok('a lesson never opened says that it is not on this device, and how to save the course');
    state.online = true;
    await reader.close();

    // Save the course in Settings.
    const context = await browser.newContext({viewport: {width: 390, height: 844}});
    watch(context);
    const page = await context.newPage();
    await page.goto(BASE + 'lessons/1-1/');
    await page.locator('#app-status-open:enabled').click();
    await says(page, /^This course is not saved on this device\.$/);
    report.size = await page.textContent('#network-lab-offline-size');
    assert.match(report.size, /^About \d+ MB to download\.$/);
    await page.screenshot({path: path.join(SHOTS, 'offline-1-settings.png')});
    const began = Date.now();
    await page.click('#course-offline [data-part=save]');
    await says(page, /^Every lesson, its hosts and the manual pages are saved on this device, and every file was checked\.$/, 10 * MINUTE);
    report.savedMs = Date.now() - began;
    assert.equal(await page.getAttribute('#app-status-open', 'data-offline-state'), 'saved');
    await page.screenshot({path: path.join(SHOTS, 'offline-2-saved.png')});
    ok(`Settings saves the course (${report.size.replace(/^About | to download\.$/g, '')}) and checks every file`);
    await page.close();

    // No connection at all from here on.
    cut();
    const other = await context.newPage();
    await other.goto(BASE);
    const pages = await other.evaluate(async () => {
      const names = (await caches.keys()).filter(name => name.includes(':lessons-'));
      const cache = await caches.open(names[0]);
      return (await cache.keys()).map(request => request.url).filter(url => url.endsWith('/index.html'));
    });
    const expected = fs.readdirSync(path.join(root, 'network-lab'), {recursive: true}).filter(name => name.endsWith('index.html')).length;
    assert.equal(pages.length, expected, `${pages.length} of ${expected} pages saved`);
    for (const url of pages) {
      const address = url.replace(/index\.html$/, '');
      const answer = await other.goto(address);
      assert.equal(answer.status(), 200, address);
      await other.locator('main h1').first().waitFor({state: 'attached', timeout: 10_000});
    }
    report.pages = pages.length;
    ok(`every page of the course opens without a connection, ${pages.length} of them`);

    // A lesson's hosts start from the saved copy, and a command runs in them.
    const began2 = Date.now();
    await other.goto(BASE + 'lessons/1-1/');
    await other.waitForFunction(() => /running/.test(document.querySelector('[data-machine-text]').textContent), null, {timeout: 4 * MINUTE});
    report.startMs = Date.now() - began2;
    await other.locator('.lesson-choice', {has: other.locator('input[value=B]')}).click();
    await other.click('[data-go-run]');
    await other.waitForSelector('[data-verdict]:not([hidden])', {timeout: 2 * MINUTE});
    assert.match(await other.textContent('[data-output]'), /127\.0\.0\.1\/8[^]*10\.0\.1\.10\/24/);
    await other.click('[data-go-why]');
    const term = '#term-example';
    await other.click(`${term} .term-tabs button[data-host=pc-b]`);
    await other.fill(`${term} input`, 'ip addr');
    await other.press(`${term} input`, 'Enter');
    await other.waitForFunction(selector => /10\.0\.1\.20\/24/.test(document.querySelector(selector).textContent), `${term} .term-out`, {timeout: MINUTE});
    await other.screenshot({path: path.join(SHOTS, 'offline-3-lesson.png')});
    ok('lesson 1.1 starts its hosts from the saved copy, runs its example, and ip addr runs on pc-b');

    // Manuals, and Settings.
    await other.goto(BASE + 'manuals/?page=ping.8#c');
    await other.waitForFunction(() => document.querySelector('[data-manual-reader] .is-target')?.id === 'c', null, {timeout: 20_000});
    ok('the manual reader opens ping(8) at -c');
    await other.locator('#app-status-open:enabled').click();
    await says(other, /^Every lesson, its hosts and the manual pages are saved on this device\. You can use this course without a connection\.$/);
    await other.screenshot({path: path.join(SHOTS, 'offline-4-settings.png')});
    ok('Settings says that the course is saved, without a connection');
    assert.deepEqual(errors, []);
    ok('no script errors');
    console.log('PASS offline', JSON.stringify(report));
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
