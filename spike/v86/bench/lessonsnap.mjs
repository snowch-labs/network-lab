// Boot the phone guest, test the lesson's commands, and save one snapshot per network:
// lesson-example (r2-not-forwarding) and lesson-fix (r1-to-r4 with fault r3-not-forwarding).
import { createRequire } from "node:module";
import fs from "node:fs";
import { putNetworks } from "./networks.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }); const page = await browser.newPage();
await page.goto("http://localhost:8086/dev-index.html?mem=128");
await page.waitForFunction(() => window.lab && window.lab.serial.includes("LAB-READY"), null, { timeout: 300000, polling: 250 });
let k = 0;
async function sh(cmd, quiet) {
  const tag = `__END${k++}__`, n = await page.evaluate(() => window.lab.serial.length);
  await page.evaluate(c => window.lab.send(c), `${cmd}; echo ${tag}`);
  await page.waitForFunction(([n, t]) => window.lab.serial.slice(n).split(t).length > 2, [n, tag], { timeout: 300000, polling: 200 });
  const out = await page.evaluate(n => window.lab.serial.slice(n), n);
  const body = out.slice(out.indexOf("\n") + 1, out.lastIndexOf(tag)).replace(/\r/g, "").trimEnd();
  if (!quiet) console.log(`$ ${cmd}\n${body}\n`);
  return body;
}
async function save(file) {
  await sh("stty -echo; clear", true);
  await page.waitForTimeout(1000);
  const b64 = await page.evaluate(async () => {
    const u = new Uint8Array(await window.emulator.save_state());
    let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  });
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
  console.log("saved", file, fs.statSync(file).size);
  await page.evaluate(() => window.lab.send("stty echo")); await page.waitForTimeout(1500);
}
await putNetworks(page, ["r2-not-forwarding", "r1-to-r4"]);
await sh("dmesg -n 1; t0=$(date +%s%N); lab-up r2-not-forwarding; echo ms=$(( ($(date +%s%N) - t0) / 1000000 ))");
await sh("on r1 ping -c 3 10.0.23.2");
await sh("on r2 sysctl net.ipv4.ip_forward");
await sh("lab-check r1-reaches-r2-far-side r1-cannot-reach-r3 r2-does-not-forward");
await save("out/lesson-example.bin");
await sh("t0=$(date +%s%N); lab-up r1-to-r4 r3-not-forwarding; echo ms=$(( ($(date +%s%N) - t0) / 1000000 ))");
await sh("on r1 traceroute -n -q 1 -w 1 -m 4 10.0.34.4");
await sh("lab-check reaches-r4 r1-route-unchanged r3-forwards r2-forwards");
await save("out/lesson-fix.bin");
await sh("on r3 sysctl -w net.ipv4.ip_forward=1; lab-check reaches-r4 r1-route-unchanged r3-forwards r2-forwards");
await sh("free -m | head -2");
await browser.close();
