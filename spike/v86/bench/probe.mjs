// Boot the page, run shell commands given as arguments, print their output.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const [q, ...cmds] = process.argv.slice(2);
const browser = await chromium.launch(); const page = await browser.newPage();
await page.goto("http://localhost:8086/?" + q);
await page.waitForFunction(() => window.lab.serial.includes("LAB-READY"), null, { timeout: 300000, polling: 250 });
for (const c of cmds) {
  const n = await page.evaluate(() => window.lab.serial.length);
  await page.evaluate(c => window.lab.send(c + "; echo __DONE__"), c);
  await page.waitForFunction(n => window.lab.serial.slice(n).split("__DONE__").length > 2, n, { timeout: 120000, polling: 200 });
  console.log((await page.evaluate(n => window.lab.serial.slice(n), n)).replace(/\r/g, ""));
}
await browser.close();
