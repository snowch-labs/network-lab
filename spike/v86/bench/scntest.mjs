// Run the r1-to-r4 scenario in the full-disk guest: build it, run every check, apply the fault,
// run the checks again, show what a learner would see, fix it the learner's way, check again.
import { putNetworks } from "./networks.mjs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch(); const page = await browser.newPage();
await page.goto("http://localhost:8086/?mem=256&img=disk");
await page.waitForFunction(() => window.lab.serial.includes("LAB-READY"), null, { timeout: 300000, polling: 250 });
let k = 0;
async function sh(cmd, ms = 120000) {
  const tag = `__END${k++}__`, n = await page.evaluate(() => window.lab.serial.length);
  await page.evaluate(c => window.lab.send(c), `${cmd}; echo ${tag}`);
  await page.waitForFunction(([n, t]) => window.lab.serial.slice(n).split(t).length > 2, [n, tag], { timeout: 300000, polling: 200 });
  const out = await page.evaluate(n => window.lab.serial.slice(n), n);
  const body = out.slice(out.indexOf("\n") + 1, out.lastIndexOf(tag)).replace(/\r/g, "").trimEnd();
  console.log(`$ ${cmd}\n${body}\n`);
}
await putNetworks(page, ["r1-to-r4"]);
const C = "export LAB_TIMEOUT_SCALE=10; cd /root/scn/r1-to-r4; for c in checks/*.sh; do printf '%-28s' $(basename $c .sh); if sh $c >/dev/null 2>&1; then echo pass; else echo FAIL; fi; done";
await sh("cd /root/scn/r1-to-r4 && t0=$(date +%s%N); dmesg -n 1; export LAB_TIMEOUT_SCALE=10; sh up.sh >/tmp/up.log 2>&1; echo up=$? ms=$(( ($(date +%s%N) - t0) / 1000000 )); tail -5 /tmp/up.log");
await sh(C);
await sh("sh /root/scn/r1-to-r4/faults/r3-not-forwarding.apply.sh; echo fault=$?");
await sh(C);
await sh("ip netns exec r1 ping -c2 -W2 10.0.34.4");
await sh("ip netns exec r1 traceroute -n -q 1 -w 2 10.0.34.4");
await sh("ip netns exec r1 ping -c1 -W2 10.0.34.3 | tail -2");
await sh("ip netns exec r3 sysctl net.ipv4.ip_forward");
await sh("ip netns exec r3 sysctl -w net.ipv4.ip_forward=1");
await sh(C);
await browser.close();
