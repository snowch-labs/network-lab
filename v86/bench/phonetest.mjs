// Open the publish page with phone emulation, start it, run the benchmark, print the results and a screenshot.
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const [url, mode, shot] = process.argv.slice(2);
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["Galaxy S9+"] });
const page = await ctx.newPage();
page.on("pageerror", e => console.log("PAGEERROR", e.message));
page.on("console", m => m.type() === "error" && console.log("CONSOLE", m.text()));
await page.goto(url);
await page.click(mode === "cold" ? "#cold" : "#fast");
await page.waitForFunction(() => !document.getElementById("bench").disabled, null, { timeout: 300000 });
console.log("status:", await page.textContent("#status"));
await page.click("#bench");
await page.waitForFunction(() => document.getElementById("results").style.display === "block", null, { timeout: 300000 });
console.log(await page.evaluate(() => [...document.querySelectorAll("#rt tr")].map(r => r.innerText.replace(/\t/, ": ")).join("\n")));
await page.click("#chips button:nth-child(3)"); await page.waitForTimeout(3000);
if (shot) await page.screenshot({ path: shot });
await browser.close();
