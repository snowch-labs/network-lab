// The networks that a page puts into the machine (site/networks/, lab.mjs), in a real browser with the real guest:
//
//   node tests/networks-browser.cjs .work/web
//
// Every network of the site arrives in the guest as it was compiled. A page whose network does not load, or is damaged,
// says so, and Reset network tries again. Needs what lesson-browser.cjs needs.
const {chromium} = require('playwright');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {gunzipSync} = require('node:zlib');
const {serve} = require('./serve.cjs');

const root = process.argv[2] ?? '.work/web', PORT = 8150, BASE = `http://127.0.0.1:${PORT}/network-lab/`, MINUTE = 60_000;
const NETWORKS = path.join(root, 'network-lab/networks');

// {path: SHA-256} of the files in a tar archive.
function filesOf(tar) {
  const found = {};
  for (let at = 0; tar[at];) {
    const text = (from, length) => tar.toString('latin1', at + from, at + from + length).replace(/\0.*/s, '');
    const size = parseInt(text(124, 12), 8);
    found[text(0, 100)] = createHash('sha256').update(tar.subarray(at + 512, at + 512 + size)).digest('hex');
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return found;
}

async function every(browser) {
  const page = await browser.newPage();
  await page.goto(BASE + 'how-it-works/');
  await page.addScriptTag({url: BASE + 'lessons/machine/libv86.js'});
  const started = await page.evaluate(async base => {
    const [{createLab}, {machine}] = await Promise.all([import(base + 'lab.mjs'), import(base + 'lessons/machine/machine.mjs')]);
    window.lab = createLab({...machine, status() {}});
    lab.boot();
    return lab.ready();
  }, BASE);
  if (!started) throw new Error('the machine did not start');
  // An older machine has networks of its own. Without them, only what was sent can be there.
  await page.evaluate(() => lab.shell('cd /root/scn; for n in *; do [ $n = $(cat /run/lab-current) ] || rm -rf $n; done; cd'));
  const names = fs.readdirSync(NETWORKS).map(name => name.replace(/\.tar\.gz$/, ''));
  for (const name of names) {
    const want = filesOf(gunzipSync(fs.readFileSync(path.join(NETWORKS, name + '.tar.gz'))));
    // The network of the saved state is never sent, so this also shows that the state has the one of the site.
    const {placed, text} = await page.evaluate(async name => ({placed: await lab.place(name),
      ...await lab.shell(`cd /root/scn; find ${name} -type f ! -name manifest.json -exec sha256sum {} +; cd`)}), name);
    const got = Object.fromEntries(text.trim().split('\n').map(line => line.trim().split(/\s+/).reverse()));
    const wrong = Object.keys({...want, ...got}).filter(file => got[file] !== want[file]);
    if (!placed || wrong.length) throw new Error(`${name} did not arrive whole: ${wrong.join(', ') || 'the guest refused it'}`);
    // No page has them all at once, and together they would fill the memory of the guest. The one that is up stays.
    await page.evaluate(name => lab.shell(`[ ${name} = $(cat /run/lab-current) ] || rm -rf /root/scn/${name}`), name);
  }
  console.log(`  ok all ${names.length} networks arrive in the guest as they were compiled`);
  await page.close();
}

async function broken(browser, kind, answer) {
  const context = await browser.newContext({serviceWorkers: 'block'}), page = await context.newPage();
  const says = re => page.waitForFunction(re => new RegExp(re).test(document.querySelector('[data-machine-text]').textContent), re.source, {timeout: 2 * MINUTE});
  await page.route('**/networks/*.tar.gz', route => route.fulfill(answer));
  await page.goto(BASE + 'lessons/5-1/');
  await says(/^The network did not load\. Check your connection/);
  const reset = () => page.evaluate(() => document.querySelector('[data-reset-network]').click());
  await reset();
  await page.waitForFunction(() => /The network could not be built/.test(document.querySelector('#term-fix .term-out').textContent), null, {timeout: MINUTE});
  await page.unroute('**/networks/*.tar.gz');
  await page.waitForFunction(() => !document.querySelector('[data-reset-network]').disabled);
  await reset();
  await says(/are running: the network to fix/);
  console.log(`  ok a network file that is ${kind} is told, and Reset network gets the network once it is there`);
  await context.close();
}

(async () => {
  const server = await serve(root, PORT), browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  const results = await Promise.allSettled([every(browser), broken(browser, 'missing', {status: 404, body: ''}),
    broken(browser, 'another page', {status: 200, contentType: 'text/html', body: '<!doctype html><title>Sign in</title>'})]);
  await browser.close();
  server.close();
  const failed = results.filter(result => result.status === 'rejected');
  for (const {reason} of failed) console.log('  FAILED ' + reason.message);
  console.log(failed.length ? `${failed.length} failed` : 'All passed');
  process.exitCode = failed.length ? 1 : 0;
})();
