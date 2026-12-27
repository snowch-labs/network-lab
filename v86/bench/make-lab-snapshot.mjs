// Restore the booted-machine snapshot, build the 6-router BGP ring, wait until it has converged
// and pinged end to end, then save a snapshot of the running lab (written gzip -9 by the caller).
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "state-min-128.bin.gz", outFile = "lab-state.bin"] = process.argv.slice(2);
const browser = await chromium.launch(); const page = await browser.newPage();
await page.goto(`http://localhost:8086/?mem=128&state=${base}`);
await page.waitForFunction(() => window.lab.marks.ready, null, { timeout: 120000, polling: 100 });
await page.evaluate(() => window.lab.send("/root/lab/bgp-ring.sh 6"));
await page.waitForFunction(() => /PING_(OK|FAIL)/.test(window.lab.serial), null, { timeout: 180000, polling: 200 });
const tail = await page.evaluate(() => window.lab.serial.slice(-300));
if (!tail.includes("PING_OK")) { console.log(tail); process.exit(1); }
// let every router settle, clear the screen output, and leave a clean prompt
await page.waitForTimeout(5000);
await page.evaluate(() => window.lab.send("clear; echo LAB-PREBUILT"));
await page.waitForFunction(() => window.lab.serial.split("LAB-PREBUILT").length > 2, null, { timeout: 30000 });
await page.waitForTimeout(500);
const b64 = await page.evaluate(async () => {
  const u = new Uint8Array(await window.emulator.save_state());
  let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
});
fs.writeFileSync(outFile, Buffer.from(b64, "base64"));
console.log("saved", outFile, fs.statSync(outFile).size);
await browser.close();
