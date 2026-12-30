// Run every command that a chapter quotes, and prove its checks: --steps ./FOLDER-steps.mjs for the chapter in
// docs/chapters/FOLDER.md, or ./small-office-steps.mjs for the project of Part 1. Without --steps, chapter 1.
// A steps file may also export before: steps that run once, after which every section starts. With tools = true, the guest
// has the C compiler and strace, as on the pages of chapter 26 (site/programs.mjs); with tools = "bird-evpn", chapter 28's BIRD. tools
// can also be a list of such folders.
// Usage: node bench/first-network.mjs [--steps FILE] [SECTION...]   (default: every section, one guest each, in parallel)
// Needs bench/server.mjs on port 8086. The networks come from scenarios/ as they are now. The guest is the one that
// was built into web/ (../README.md) or, without web/initrd-min.img, the site's own machine, so that a chapter that
// needs no new program needs no build.
import fs from "node:fs";
import { createRequire } from "node:module";
import { namesIn, putNetworks } from "./networks.mjs";
import { putTools } from "./c-tools.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const want = process.argv.slice(2), file = want[0] === "--steps" ? want.splice(0, 2)[1] : "./first-network-steps.mjs";
const { sections, before, tools } = await import(new URL(file, import.meta.url));
const names = want.length ? want : Object.keys(sections);
const browser = await chromium.launch();
let bad = 0;
// Boot once and keep the state, so that each section starts from it in about a second.
const state = "web/state-boot.gz";
async function save(page, file) {
  const b64 = await page.evaluate(async () => {
    const z = new Blob([await window.emulator.save_state()]).stream().pipeThrough(new CompressionStream("gzip"));
    const u = new Uint8Array(await new Response(z).arrayBuffer());
    let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  });
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
}
if (!fs.existsSync("web/initrd-min.img")) {
  const machine = new URL("../../../site/lessons/machine/", import.meta.url);
  for (const name of ["libv86.js", "v86.wasm", "seabios.bin", "vgabios.bin"]) fs.copyFileSync(new URL(name, machine), "web/" + name);
  fs.copyFileSync(new URL("lab.bin.gz", machine), state);
} else if (!fs.existsSync(state) || fs.statSync(state).mtimeMs < fs.statSync("web/initrd-min.img").mtimeMs) {
  const page = await browser.newPage();
  await page.goto("http://localhost:8086/dev-index.html?mem=128");
  await page.waitForFunction(() => window.lab && window.lab.serial.includes("LAB-READY"), null, { timeout: 120000, polling: 250 });
  await page.waitForTimeout(2000);
  await save(page, state);
  await page.close();
}
let from = "state-boot.gz";
async function run(name) {
  const page = await browser.newPage(), log = [];
  try { await steps(name, page, log); }
  catch (e) { bad++; log.push(`FAILED: ${e.message}\n`); }
  console.log(`===== ${name} =====\n${log.join("\n")}`);
  await page.close();
}
async function steps(name, page, log, list = sections[name]) {
  await page.goto("http://localhost:8086/dev-index.html?mem=128&state=" + from);
  // The line that the page types right after a restore waits in the serial port until the next key, so press Enter.
  await page.waitForFunction(() => window.lab && window.lab.marks.ready, null, { timeout: 30000, polling: 100 });
  await page.waitForTimeout(500);
  await page.evaluate(() => window.lab.send(""));
  await page.waitForFunction(() => /(^|\n)LAB-READY\r\n[^]*lab:~# $/.test(window.lab.serial), null, { timeout: 30000, polling: 100 });
  await page.waitForTimeout(500);
  let k = 0;
  // Print a mark before and after the command, so the echo of the typed line is never taken for output.
  async function sh(cmd, stopAfter) {
    const id = ++k, n = await page.evaluate(() => window.lab.serial.length);
    await page.evaluate(c => window.lab.send(c), `printf '\\036S%s\\n' ${id}; ${cmd}; printf '\\036E%s\\n' ${id}`);
    if (cmd.startsWith("on") && stopAfter) {                 // press Ctrl+C, as the page's Stop does; the shell then drops the end mark
      await page.waitForTimeout(stopAfter); await page.evaluate(() => window.emulator.serial0_send("\x03")); await page.waitForTimeout(500);
      await page.evaluate(c => window.lab.send(c), `printf '\\036E%s\\n' ${id}`);
    }
    await page.waitForFunction(([n, id]) => window.lab.serial.slice(n).includes(`\x1eE${id}\r`), [n, id], { timeout: 150000, polling: 100 });
    const out = await page.evaluate(n => window.lab.serial.slice(n), n);
    return out.slice(out.indexOf(`\x1eS${id}`) + `\x1eS${id}`.length, out.indexOf(`\x1eE${id}\r`)).replace(/\r/g, "").replace(/^\n/, "").trimEnd();
  }
  await sh("dmesg -n 1; stty cols 200");
  for (const folder of tools ? [tools].flat() : []) await putTools(page, sh, folder === true ? undefined : folder);
  await putNetworks(page, namesIn(list.map(([cmd]) => cmd).join("\n")));
  for (const [cmd, expect, stopAfter] of list) {
    const out = await sh(cmd, stopAfter).catch(e => { throw new Error(`${cmd}: ${e.message}`); });
    let mark = "";
    if (expect) { const ok = expect instanceof RegExp ? expect.test(out) : out.includes(expect); if (!ok) bad++; mark = ok ? "   [as expected]" : `   [NOT AS EXPECTED: ${expect}]`; }
    log.push(`$ ${cmd}${mark}\n${out}\n`);
  }
}
if (before) {
  const page = await browser.newPage(), log = [];
  await steps("before", page, log, before);
  console.log(`===== before =====\n${log.join("\n")}`);
  await save(page, "web/state-before.gz");
  await page.close();
  from = "state-before.gz";
}
const queue = [...names];
await Promise.all([0, 1, 2, 3].map(async () => { for (let s; (s = queue.shift());) await run(s); }));
await browser.close();
console.log(bad ? `${bad} step(s) not as expected` : "every step as expected");
process.exit(bad ? 1 : 0);
