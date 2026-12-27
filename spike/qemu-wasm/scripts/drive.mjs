// usage: node drive.mjs URL steps.json logfile
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { execSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const [url, stepsFile, logFile] = process.argv.slice(2);
const steps = JSON.parse(fs.readFileSync(stepsFile, 'utf8'));
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(logFile + '.events', s + '\n'); };
let maxRss = 0;
const rssPoll = setInterval(() => { try {
  const o = execSync("ps -eo rss,args | grep -- '--type=renderer' | grep -v grep || true").toString();
  for (const l of o.trim().split('\n')) { const k = parseInt(l); if (k > maxRss) maxRss = k; } } catch {} }, 500);
const base = new URL(url).origin;
await fetch(base + '/__reset');
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('console', m => fs.appendFileSync(logFile + '.console', m.text() + '\n'));
page.on('pageerror', e => log('PAGEERROR', e.message));
const t0 = Date.now();
await page.goto(url);
log('coi', await page.evaluate(() => self.crossOriginIsolated));
let mark = 0;
const out = () => page.evaluate(() => window.__out());
async function waitFor(re, timeout, from) {
  const r = new RegExp(re); const end = Date.now() + timeout; let lastP = Date.now();
  while (Date.now() < end) { const o = await out(); if (Date.now() - lastP > 10000) { lastP = Date.now(); const ls = o.trimEnd().split('\n'); log('progress t=' + (Date.now() - t0), 'len=' + o.length, JSON.stringify(ls[ls.length-1].slice(0,120))); } const m = r.exec(o.slice(from)); if (m) return from + m.index + m[0].length; await new Promise(r => setTimeout(r, 50)); }
  throw new Error('timeout waiting for ' + re);
}
const results = {};
try {
  for (const s of steps) {
    const ts = Date.now();
    if (s.send !== undefined) { mark = (await out()).length; await page.evaluate(x => window.__send(x), s.send); }
    if (s.wait) { const pos = await waitFor(s.wait, s.timeout || 120000, s.fromStart ? 0 : mark); mark = pos; }
    const dt = Date.now() - ts;
    if (s.name) { results[s.name] = { ms: dt, sinceStart: Date.now() - t0 }; log(s.name, dt, 'ms (t=' + (Date.now() - t0) + ')'); }
  }
} catch (e) { log('ERROR', e.message); }
results.bytes = +(await (await fetch(base + '/__bytes')).text());
results.maxRendererRssKB = maxRss;
log('RESULT', JSON.stringify(results));
fs.writeFileSync(logFile, await out());
clearInterval(rssPoll); await browser.close();
