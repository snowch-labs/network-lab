// Shared's header check (platform/shell/tests/header-controls.cjs at the pinned commit), unchanged, on one page of
// each kind that the course has, over HTTP:
//
//   node tests/header-browser.cjs .work/web
//
// It is the check of HC-34 in CONFORMANCE.json, and the evidence of the header rules that rest on it. That check
// imports playwright/test for its expect(). CI has only the shared locked harness, playwright-core, so this file
// gives it the few matchers that it uses, with the same polling, as C Foundry's tests/header-check.cjs does. Needs
// playwright (NODE_PATH) and, where Playwright has no browser of its own, CHROMIUM.
const Module = require('node:module');
const path = require('node:path');
const {chromium} = require('playwright');
const {serve} = require('./serve.cjs');

const [root = '.work/web'] = process.argv.slice(2);
const PORT = 8230;
const BASE = `http://127.0.0.1:${PORT}/network-lab/`;
// The home page, a lesson, a lesson with a file of C, a chapter task, a chapter page, a project, a practice page,
// the page that answers a new learner's question and the manual reader's own page.
const PAGES = ['', 'lessons/1-1/', 'lessons/26-1/', 'lessons/5-task/', 'chapters/first-network/', 'projects/count-and-drop/',
  'practice/find-the-fault/', 'how-it-works/', 'manuals/'];

const TIMEOUT = 5000;
async function poll(check, message, timeout = TIMEOUT) {
  const end = Date.now() + timeout;
  let last;
  for (;;) {
    try {
      if (await check()) return;
    } catch (error) {
      last = error;
    }
    if (Date.now() > end) throw Error(message + (last ? ': ' + last.message : ''));
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}
const matches = (actual, expected) => expected instanceof RegExp ? expected.test(actual) : actual === expected;

function expect(locator) {
  const describe = String(locator);
  return {
    toHaveCount: (count, {timeout} = {}) => poll(async () => (await locator.count()) === count, `${describe} count ${count}`, timeout),
    toHaveAttribute: (name, value) => poll(async () => matches(await locator.getAttribute(name), value), `${describe} ${name}=${value}`),
    toHaveText: value => poll(async () => matches((await locator.textContent()).trim(), value), `${describe} text ${value}`),
    toBeChecked: () => poll(() => locator.isChecked(), `${describe} checked`),
    toBeVisible: () => poll(() => locator.isVisible(), `${describe} visible`),
    toBeHidden: () => poll(() => locator.isHidden(), `${describe} hidden`),
    toBeFocused: () => poll(() => locator.evaluate(node => node === document.activeElement), `${describe} focused`),
  };
}

const shim = path.join(__dirname, 'playwright-test-shim.cjs');
require.cache[shim] = Object.assign(new Module(shim), {id: shim, filename: shim, loaded: true, exports: {chromium, expect}});
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return request === 'playwright/test' ? shim : resolve.call(this, request, ...rest);
};

// The server must not keep the process alive once the check has ended: the check sets the exit code itself.
serve(root, PORT).then(server => {
  server.unref();
  process.argv.splice(2, process.argv.length, ...PAGES.map(page => BASE + page));
  require(path.resolve(__dirname, '../.work/shared/platform/shell/tests/header-controls.cjs'));
});
