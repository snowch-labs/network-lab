import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(); const p = await b.newPage();
console.log(b.version(), await p.evaluate(() => [navigator.hardwareConcurrency, navigator.userAgent]));
await b.close();
