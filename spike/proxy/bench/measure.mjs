// Boot or restore a test guest in headless Chromium, run measuring scripts in it, and keep their results.
//   node ../v86/bench/server.mjs web 8087 &
//   node bench/measure.mjs --image test --up proxy-lab --run setup --save running --out results/setup.txt
//   node bench/measure.mjs --state running --run commands --throttle 3 --out results/commands-slow.txt
// --image NAME     boot web/initrd-NAME.img      --state NAME  restore web/state-NAME.gz
// --mem MB         guest memory (128)             --throttle N  make the page's processor N times slower
// --up SCENARIO    build this network first       --run A,B     run guest/bench/A.sh, then B.sh
// --patch NAME     put the latest network NAME into the guest first (after a change that needs no new image)
// --clean 1        leave nothing of the measuring in the guest, for a state that a lesson uses
// --sh LINE        run one shell line and print it --save NAME  save web/state-NAME.gz at the end
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import fs from "node:fs";
import zlib from "node:zlib";
const { chromium } = createRequire(import.meta.url)("playwright");
const opt = {}, argv = process.argv.slice(2), here = new URL("..", import.meta.url).pathname;
for (let i = 0; i < argv.length; i += 2) opt[argv[i].slice(2)] = argv[i + 1];
const mem = +(opt.mem || 128), lines = [];
const note = text => { lines.push(text); console.log(text); if (opt.out) fs.writeFileSync(here + opt.out, lines.join("\n") + "\n"); };
// Resident memory of this browser's largest renderer process, in MB
const tab = () => {
  const rows = execSync("ps -eo pid,ppid,rss,args").toString().trim().split("\n").slice(1).map(l => l.trim().split(/\s+/));
  const mine = new Set([String(process.pid)]);
  for (let grew = true; grew;) { grew = false; for (const [pid, ppid] of rows) if (mine.has(ppid) && !mine.has(pid)) { mine.add(pid); grew = true; } }
  return Math.max(0, ...rows.filter(r => mine.has(r[0]) && r.join(" ").includes("--type=renderer")).map(r => Math.round(r[2] / 1024)));
};
const browser = await chromium.launch(), page = await browser.newPage();
const slow = +(opt.throttle || 1);
await page.route(url => url.pathname.endsWith("/initrd-min.img"), route => route.continue({ url: `http://localhost:8087/initrd-${opt.image}.img` }));
// The spike's page. --cmdline WORDS adds to the kernel's command line. The larger images need rootfstype=ramfs:
// by default the root file system in memory may use only half of the guest's memory, and unpacking fails.
const html = fs.readFileSync(here + "../v86/web/dev-index.html", "utf8").replace("rdinit=/init ", `rdinit=/init ${opt.cmdline ?? "rootfstype=ramfs"} `);
await page.route(url => url.pathname.endsWith("/dev-index.html"), route => route.fulfill({ body: html, contentType: "text/html" }));
if (slow > 1) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slow });
await page.goto(`http://localhost:8087/dev-index.html?mem=${mem}` + (opt.state ? `&state=state-${opt.state}.gz` : ""));
await page.waitForFunction(() => window.lab?.marks.ready || /Kernel panic/.test(window.lab?.serial), null, { timeout: 300000, polling: 50 });
if (!await page.evaluate(() => window.lab.marks.ready)) { note(await page.evaluate(() => window.lab.serial.slice(-1500))); await browser.close(); process.exit(1); }
note(`# ${opt.state ? "state " + opt.state : "image " + opt.image}, ${mem} MB guest, processor slowed ${slow}x, ${new Date().toISOString()}`);
note(`page to ${opt.state ? "restored" : "booted"}: ${JSON.stringify(await page.evaluate(() => window.lab.marks))} ms, tab ${tab()} MB`);
await page.waitForTimeout(500);
if (opt.state) await page.evaluate(() => window.lab.send(""));
let k = 0;
async function sh(cmd, ms = 900000) {
  const id = `${process.pid}-${++k}`, n = await page.evaluate(() => window.lab.serial.length);
  await page.evaluate(c => window.lab.send(c), `${cmd}\nprintf '\\036E%s %s\\n' ${id} $?`);
  await page.waitForFunction(([n, id]) => window.lab.serial.slice(n).includes(`\x1eE${id} `), [n, id], { timeout: ms, polling: 20 });
  const out = (await page.evaluate(n => window.lab.serial.slice(n), n)).replace(/\r/g, "");
  return out.slice(0, out.indexOf("\x1eE" + id)).replace(/lab:~# /g, "");
}
// The first request through the proxies after a restore, timed from here
if (opt.first) { const t = Date.now(); const out = await sh(opt.first); note(`first: ${Date.now() - t} ms\n${out.trim()}`); }
await sh(opt.clean ? "dmesg -n 1; stty -echo" : "dmesg -n 1; stty -echo cols 400; mkdir -p /root/pbench");
async function put(file, to) {
  await sh(`: > /tmp/b64`);
  for (const part of fs.readFileSync(file).toString("base64").match(/.{1,700}/g)) await sh(`echo ${part} >> /tmp/b64`);
  await sh(`base64 -d < /tmp/b64 > ${to}; rm /tmp/b64`);
}
if (!opt.clean) for (const f of fs.readdirSync(here + "guest/bench")) await put(here + "guest/bench/" + f, `/root/pbench/${f}`);
if (opt.patch) for (const f of fs.globSync("**/*", { cwd: here + `out/scn/${opt.patch}` })) {
  const from = here + `out/scn/${opt.patch}/` + f, to = `/root/scn/${opt.patch}/` + f;
  if (fs.statSync(from).isDirectory()) await sh(`mkdir -p ${to}`); else if (/assets|up.sh/.test(f)) await put(from, to);
}
// A throwaway RSA certificate for the handshake test, made here because the guest needs too long for its key
if (!opt.clean) execSync(`openssl req -x509 -newkey rsa:2048 -nodes -subj /CN=shop.example -days 30 -keyout /tmp/rsa-${process.pid}.pem -out /tmp/rsa-${process.pid}.crt 2>/dev/null; cat /tmp/rsa-${process.pid}.crt >> /tmp/rsa-${process.pid}.pem`);
if (!opt.clean) await sh(`mkdir -p /etc/lab-tls; echo ${execSync("openssl rand -hex 32").toString().trim()} > /tmp/seed`);
if (/setup/.test(opt.run)) await put(`/tmp/rsa-${process.pid}.pem`, "/etc/lab-tls/rsa.pem");
execSync(`rm -f /tmp/rsa-${process.pid}.*`);
const timed = async (what, cmd) => { const t = Date.now(), out = await sh(cmd); note(`${what}: ${((Date.now() - t) / 1000).toFixed(1)} s`); return out; };
if (opt.up) { const out = await timed(`lab-up ${opt.up}`, `lab-up ${opt.up}`); if (!/LAB-UP /.test(out)) note(out); }
if (opt.ring) note((await timed("six-router ring", "/root/lab/bgp-ring.sh 6")).trim());
for (const name of (opt.run || "").split(",").filter(Boolean)) {
  // Each result line is written as it comes, so a run that is stopped still shows how far it came.
  let from = await page.evaluate(() => window.lab.serial.length);
  const live = async () => {
    const text = await page.evaluate(n => window.lab.serial.slice(n), from), end = text.lastIndexOf("\n") + 1;
    from += end;
    for (const line of text.slice(0, end).replace(/\r|\x1e.*|lab:~# /g, "").split("\n")) if (line.startsWith("#> ")) note(line.slice(3)); else if (line.trim()) note("  ! " + line);
  };
  const timer = setInterval(live, 1000);
  await timed(`script ${name}`, `nsenter --net=/run/netns/visitor bash /root/pbench/${name}.sh`);
  clearInterval(timer); await live();
}
if (opt.sh) note((await timed("sh", opt.sh)).trimEnd());
note(`tab ${tab()} MB at the end`);
if (opt.save) {
  await sh("rm -f /tmp/*; sync; echo 3 > /proc/sys/vm/drop_caches; clear");
  await page.waitForTimeout(1500);
  const b64 = await page.evaluate(async () => {
    const u = new Uint8Array(await window.emulator.save_state()); let s = "";
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  });
  const file = here + `web/state-${opt.save}.gz`;
  fs.writeFileSync(file, zlib.gzipSync(Buffer.from(b64, "base64"), { level: 9 }));
  note(`saved state-${opt.save}.gz: ${Buffer.byteLength(b64, "base64")} bytes, ${fs.statSync(file).size} gzipped`);
}
await browser.close();
