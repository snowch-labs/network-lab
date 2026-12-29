// Check the example network of lesson 5.4 in the full-disk guest.
import { putNetworks } from "./networks.mjs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch(); const page = await browser.newPage();
await page.goto("http://localhost:8086/?mem=256&img=disk");
await page.waitForFunction(() => window.lab.serial.includes("LAB-READY"), null, { timeout: 300000, polling: 250 });
let k = 0;
async function sh(cmd) {
  const tag = `__END${k++}__`, n = await page.evaluate(() => window.lab.serial.length);
  await page.evaluate(c => window.lab.send(c), `${cmd}; echo ${tag}`);
  await page.waitForFunction(([n, t]) => window.lab.serial.slice(n).split(t).length > 2, [n, tag], { timeout: 300000, polling: 200 });
  const out = await page.evaluate(n => window.lab.serial.slice(n), n);
  console.log(`$ ${cmd}\n${out.slice(out.indexOf("\n") + 1, out.lastIndexOf(tag)).replace(/\r/g, "").trimEnd()}\n`);
}
await putNetworks(page, ["r2-not-forwarding"]);
await sh("dmesg -n 1; export LAB_TIMEOUT_SCALE=10; cd /root/scn/r2-not-forwarding && sh up.sh 2>&1 | tail -1");
await sh("for c in checks/*.sh; do printf '%-26s' $(basename $c .sh); if sh $c >/dev/null 2>&1; then echo pass; else echo FAIL; fi; done");
await sh("ip netns exec r1 ping -c 3 10.0.23.2");
await sh("ip netns exec r1 ping -c 3 -W 1 10.0.23.3");
await sh("ip netns exec r1 traceroute -n -q 1 -w 1 -m 4 10.0.23.3");
await browser.close();
