// Save the machine that every lesson shares (site/lessons/machine/): the phone guest with the network
// first-loopback up and no fault. The examples of 1.1 to 1.4 all have this network (pc-a and
// pc-b on net1); every other network is built in the running guest with lab-up.
// Usage: node bench/server.mjs web 8086 &   node bench/coursesnap.mjs FILE.gz [STATE]
// It prints the command that writes files.sha256, which also pins that network: the page never sends it, because the
// state has it.
// STATE, a saved state in web/ (such as a copy of an earlier site/lessons/machine/lab.bin.gz), starts from that
// machine in place of booting the image, so that both states hold the same build of the guest.
import { createRequire } from "node:module";
import fs from "node:fs";
import zlib from "node:zlib";
import { putNetworks } from "./networks.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const file = process.argv[2] || "out/lab.bin.gz", from = process.argv[3];
const browser = await chromium.launch(), page = await browser.newPage();
await page.goto("http://localhost:8086/dev-index.html?mem=128" + (from ? "&state=" + from : ""));
if (from) {
  await page.waitForFunction(() => window.lab?.marks.ready, null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => window.lab.send(""));     // the line that the page types after a restore waits for a key
}
await page.waitForFunction(() => window.lab && /LAB-READY[^]*lab:~# $/.test(window.lab.serial), null, { timeout: 120000, polling: 250 });
let k = 0;
async function sh(cmd) {
  const id = ++k, n = await page.evaluate(() => window.lab.serial.length);
  await page.evaluate(c => window.lab.send(c), `${cmd}; printf '\\036E%s\\n' ${id}`);
  await page.waitForFunction(([n, id]) => window.lab.serial.slice(n).includes(`\x1eE${id}\r`), [n, id], { timeout: 60000, polling: 100 });
  const out = (await page.evaluate(n => window.lab.serial.slice(n), n)).replace(/\r/g, "");
  console.log(out.slice(0, out.indexOf("\x1eE" + id)));
  return out;
}
await putNetworks(page, ["first-loopback"]);
const up = await sh("dmesg -n 1; t0=$(date +%s%N); lab-up first-loopback; echo ms=$(( ($(date +%s%N) - t0) / 1000000 ))");
const check = await sh("on pc-a ping -c 1 10.0.1.20; lab-check pc-a-reaches-itself; free -m | head -2");
if (!/LAB-UP first-loopback/.test(up) || !/1 received/.test(check)) throw new Error("the network is not up");
// The page starts from here: no ARP entry left by the ping above, no echo, an empty line.
await sh("on pc-a ip neigh flush all; on pc-b ip neigh flush all; rm -f /tmp/lab-up.log; sync; echo 3 > /proc/sys/vm/drop_caches; stty -echo; clear");
await page.waitForTimeout(1500);
const b64 = await page.evaluate(async () => {
  const u = new Uint8Array(await window.emulator.save_state());
  let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
});
const state = Buffer.from(b64, "base64");
fs.writeFileSync(file, zlib.gzipSync(state, { level: 9 }));
console.log("saved", file, state.length, "bytes,", fs.statSync(file).size, "gzipped");
console.log("In site/lessons/machine: sha256sum lab.bin.gz libv86.js v86.wasm seabios.bin vgabios.bin ../../networks/first-loopback.tar.gz > files.sha256");
await browser.close();
