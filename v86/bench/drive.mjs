// Spike benchmark: cold boot, save a snapshot, run the BGP lab, then restore from the snapshot and run it again.
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const mem = process.argv[2] || 128, img = process.argv[3] || "min", base = "http://localhost:8086/";
// renderer RSS for Chromium processes descended from this node process only
const rss = () => {
  const rows = execSync("ps -eo pid,ppid,rss,args").toString().trim().split("\n").slice(1).map(l => { const [pid, ppid, r, ...a] = l.trim().split(/\s+/); return { pid: +pid, ppid: +ppid, rss: +r, args: a.join(" ") }; });
  const mine = new Set([process.pid]); let grew = true;
  while (grew) { grew = false; for (const r of rows) if (mine.has(r.ppid) && !mine.has(r.pid)) { mine.add(r.pid); grew = true; } }
  return Math.max(0, ...rows.filter(r => mine.has(r.pid) && r.args.includes("--type=renderer")).map(r => Math.round(r.rss / 1024)));
};
const bytes = async () => +(await (await fetch(base + "__bytes")).text());
const T = Date.now(), log = (...a) => console.log(`[${((Date.now() - T) / 1000).toFixed(1)}s]`, ...a);
const result = { mem: +mem, img };

async function session(page, label) {
  const wait = async (re, from = 0, ms = 300000) => {
    await page.waitForFunction(([r, f]) => new RegExp(r).test(window.lab.serial.slice(f)), [re.source, from], { timeout: ms, polling: 200 });
    return page.evaluate(([r, f]) => window.lab.serial.slice(f).match(new RegExp(r)), [re.source, from]);
  };
  const run = async (cmd, re) => { const n = await page.evaluate(() => window.lab.serial.length); await page.evaluate(c => window.lab.send(c), cmd); return wait(re, n); };
  const ring = await run("/root/lab/bgp-ring.sh 6", /SETUP_MS=(\d+)[\s\S]*CONVERGE_MS=(\d+)[\s\S]*PING_(OK|FAIL)/);
  const m = await run("/root/lab/mem.sh", /Mem:\s+(\d+)\s+(\d+)[\s\S]*BIRD_RSS_KB=(\d+) over (\d+)/);
  const f = await run("/root/lab/fail-link.sh 6", /AFTER:\s+([^\n]+)[\s\S]*RECONVERGE_MS=(\d+)/);
  const r = { setupMs: +ring[1], convergeMs: +ring[2], ping: ring[3], guestTotalMB: +m[1], guestUsedMB: +m[2], birdKB: +m[3], birdProcs: +m[4], reconvergeMs: +f[2], rerouted: f[1].trim(), rendererMB: rss() };
  log(label, JSON.stringify(r)); return r;
}

const browser = await chromium.launch();
// 1. cold boot
let page = await browser.newPage(); let b0 = await bytes();
await page.goto(`${base}?mem=${mem}&img=${img}`);
await page.waitForFunction(() => window.lab.marks.ready, null, { timeout: 600000, polling: 200 });
await page.waitForTimeout(1500);
result.cold = { bootMs: await page.evaluate(() => window.lab.marks.ready), downloadMB: +((await bytes() - b0) / 1048576).toFixed(1), rendererMB: rss(),
  wasmMB: await page.evaluate(() => { try { return Math.round(window.emulator.v86.cpu.wasm_memory.buffer.byteLength / 1048576); } catch { return null; } }) };
log("cold boot", JSON.stringify(result.cold));
// snapshot of the freshly booted guest
const snap = await page.evaluate(async () => {
  const buf = await window.emulator.save_state();
  const gz = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  let s = ""; for (let i = 0; i < gz.length; i += 0x8000) s += String.fromCharCode.apply(null, gz.subarray(i, i + 0x8000));
  return { raw: buf.byteLength, b64: btoa(s) };
});
const stateFile = `state-${img}-${mem}.bin.gz`;
fs.writeFileSync("web/" + stateFile, Buffer.from(snap.b64, "base64"));
result.snapshot = { rawMB: +(snap.raw / 1048576).toFixed(1), gzipMB: +(fs.statSync("web/" + stateFile).size / 1048576).toFixed(1) };
log("snapshot", JSON.stringify(result.snapshot));
result.coldLab = await session(page, "lab after cold boot");
await page.close();
// 2. restore from snapshot in a fresh page
page = await browser.newPage(); b0 = await bytes();
await page.goto(`${base}?mem=${mem}&img=${img}&state=${stateFile}`);
await page.waitForFunction(() => window.lab.marks.ready, null, { timeout: 600000, polling: 100 });
result.restore = { readyMs: await page.evaluate(() => window.lab.marks.ready), downloadMB: +((await bytes() - b0) / 1048576).toFixed(1), rendererMB: rss() };
log("restore", JSON.stringify(result.restore));
result.restoreLab = await session(page, "lab after restore");
await browser.close();
fs.writeFileSync(`result-${img}-${mem}.json`, JSON.stringify(result, null, 1));
