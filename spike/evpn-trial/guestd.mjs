// node guestd.mjs [STATE] : boots the guest from web/STATE and serves it: POST /sh (body = command), POST /put?PATH (body = file), POST /save?NAME
import http from "node:http"; import fs from "node:fs"; import { createRequire } from "node:module"; import { gzipSync } from "node:zlib";
const { chromium } = createRequire(import.meta.url)("playwright");
const WEB = "http://localhost:8186", PORT = +(process.env.CTL || 8187), state = process.argv[2] || "state-boot.gz";
const browser = await chromium.launch(), page = await browser.newPage();
await page.goto(`${WEB}/dev-index.html?mem=128` + (state === "none" ? "" : `&state=${state}` + (process.env.FS === "0" ? "&fs=0" : "")));
await page.waitForFunction(() => window.lab && window.lab.marks.ready, null, { timeout: 180000 });
await page.waitForTimeout(1500); await page.evaluate(() => window.lab.send("")); await page.waitForTimeout(800);
let k = 0;
async function sh(cmd, timeout = 300000) {
  const id = ++k, n = await page.evaluate(() => window.lab.serial.length), t = Date.now();
  await page.evaluate(c => window.lab.send(c), `printf '\\036S%s\\n' ${id}; ${cmd}; printf '\\036E%s\\n' ${id}`);
  await page.waitForFunction(([n, id]) => window.lab.serial.slice(n).includes(`\x1eE${id}\r`), [n, id], { timeout, polling: 50 });
  const out = await page.evaluate(n => window.lab.serial.slice(n), n);
  return out.slice(out.indexOf(`\x1eS${id}\r`) + `\x1eS${id}\r\n`.length, out.indexOf(`\x1eE${id}\r`)).replace(/\r/g, "") + `[${((Date.now() - t) / 1000).toFixed(1)} s wall]\n`;
}
async function put(path, buf) {   // through v86's 9p file system: the guest mounts it at /mnt/page
  const t = Date.now(), name = path.split("/").pop();
  await page.evaluate(async ([n, b]) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); await window.emulator.create_file("/" + n, u); }, [name, buf.toString("base64")]);
  return `put /mnt/page/${name} ${buf.length} bytes in ${((Date.now() - t) / 1000).toFixed(1)} s\n`;
}
async function puts(path, buf) {   // base64 over the serial port, in pieces: the input queue of v86 is an array, and slow when it is long
  const id = ++k, file = buf.toString("base64").replace(/.{1,1000}/g, "$&\n") + "\x04", t = Date.now(), from = await page.evaluate(() => window.lab.serial.length);
  await page.evaluate(l => window.lab.send(l), `stty -echo; printf '\\036P%s\\n' ${id}; base64 -d > ${path}; printf '\\036Q%s\\n' ${id}; stty echo`);
  const seen = m => page.waitForFunction(([f, m]) => window.lab.serial.slice(f).includes(m), [from, m], { timeout: 90000, polling: 50 });
  await seen(`\x1eP${id}\r`);
  const info = await page.evaluate(async x => {
    const u = window.emulator.v86.cpu.devices.uart0, q = u.input;
    if (!q) return "no queue found: " + Object.keys(u).map(k => k + ":" + (u[k] && u[k].constructor && u[k].constructor.name)).join(" ");
    for (let i = 0; i < x.length; i += 2000) { while (q.length > 1500) await new Promise(r => setTimeout(r, 0)); window.emulator.serial0_send(x.slice(i, i + 2000)); }
    return "ok"; }, file);
  if (info !== "ok") return info + "\n";
  await seen(`\x1eQ${id}\r`); return `puts ${path} ${buf.length} bytes in ${((Date.now() - t) / 1000).toFixed(1)} s\n`;
}
async function save(name) {
  const r = await page.evaluate(async () => { const raw = await window.emulator.save_state();
    const z = new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip")); const u = new Uint8Array(await new Response(z).arrayBuffer());
    let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); });
  const b = Buffer.from(r, "base64"); fs.writeFileSync(new URL("../v86/web/" + name, import.meta.url), b); return `${name} ${b.length} bytes\n`;
}
await sh("dmesg -n 1; stty cols 200");
http.createServer(async (q, s) => {
  const c = []; for await (const x of q) c.push(x); const b = Buffer.concat(c), [p, a] = q.url.split("?");
  try { s.end(p === "/sh" ? await sh(b.toString()) : p === "/put" ? await put(a, b) : p === "/puts" ? await puts(a, b) : p === "/save" ? await save(a) : "?"); }
  catch (e) { s.end("ERROR " + e.message + "\n" + (await page.evaluate(() => window.lab.serial.slice(-2000)))); }
}).listen(PORT, () => console.log("guest up"));
