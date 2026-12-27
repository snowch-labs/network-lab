// Boot the page and print new serial output every 10 s, for debugging boot hangs.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const secs = +(process.argv[2] || 120), q = process.argv[3] || "";
const browser = await chromium.launch(); const page = await browser.newPage();
page.on("console", m => { if (m.type() === "error") console.log("CONSOLE:", m.text()); });
page.on("pageerror", e => console.log("PAGEERROR:", e.message));
await page.goto("http://localhost:8086/?" + q);
let seen = 0;
for (let t = 10; t <= secs; t += 10) {
  await page.waitForTimeout(10000);
  const s = await page.evaluate(() => window.lab.serial);
  console.log(`--- ${t}s (+${s.length - seen} chars)`); console.log(s.slice(seen).slice(-2500)); seen = s.length;
  if (s.includes("LAB-READY")) break;
}
await browser.close();
