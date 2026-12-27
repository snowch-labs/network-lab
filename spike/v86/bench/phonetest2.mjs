// Phone-emulated test of the pre-built lab page: open, wait for the health check, run the benchmark.
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch();
const page = await (await browser.newContext({ ...devices["Galaxy S9+"] })).newPage();
page.on("pageerror", e => console.log("PAGEERROR", e.message));
await page.goto("http://localhost:8088/");
await page.click("#fast");
await page.waitForFunction(() => /Lab ready|Lab restored, but/.test(document.getElementById("status").textContent), null, { timeout: 200000 });
console.log("status:", await page.textContent("#status"));
await page.click("#bench");
await page.waitForFunction(() => document.getElementById("results").style.display === "block", null, { timeout: 200000 });
console.log(await page.evaluate(() => [...document.querySelectorAll("#rt tr")].map(r => r.innerText.replace(/\t/, ": ")).join("\n")));
await page.screenshot({ path: process.argv[2] || "/tmp/claude-0/s/767534468110/scratchpad/lab2.png" });
await browser.close();
