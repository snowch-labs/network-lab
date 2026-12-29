// Run shell lines in the minimal guest and print what each one prints. Used to check the commands
// and outputs that docs/chapters quotes.
//   node bench/run-lesson.mjs boot               boot the guest once and save out/booted.state.gz
//   node bench/run-lesson.mjs FILE...            run each file's lines, each file in its own guest; writes FILE.out
// Needs: node bench/server.mjs web 8086 &, and the guest and v86 files in web/ (see ../README.md).
import { createRequire } from "node:module";
import { namesIn, putNetworks } from "./networks.mjs";
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib";
const { chromium } = createRequire(import.meta.url)("playwright");
const STATE = "web/state-booted.gz", args = process.argv.slice(2);
const browser = await chromium.launch();
async function guest(query) {
  const page = await browser.newPage();
  await page.goto("http://localhost:8086/dev-index.html?mem=128" + query);
  // A guest restored from a snapshot can wait for one more line of input before it wakes.
  if (query) { await page.waitForTimeout(4000); await page.evaluate(() => window.lab.send("")); }
  await page.waitForFunction(() => window.lab && window.lab.serial.includes("LAB-READY"), null, { timeout: 100000, polling: 250 });
  await page.waitForTimeout(1500);
  let k = 0;
  const sh = async cmd => {
    const tag = `__END${k++}__`, n = await page.evaluate(() => window.lab.serial.length);
    await page.evaluate(c => window.lab.send(c), `${cmd}; echo ${tag}$?`);
    await page.waitForFunction(([n, t]) => window.lab.serial.slice(n).split(t).length > 2, [n, tag], { timeout: 60000, polling: 100 });
    await page.waitForTimeout(80);
    const out = await page.evaluate(n => window.lab.serial.slice(n), n), end = out.lastIndexOf(tag);
    const code = /^\d+/.exec(out.slice(end + tag.length))?.[0];
    return { text: out.slice(out.indexOf("\n") + 1, end).replace(/\r/g, "").trimEnd(), code };
  };
  return { page, sh };
}
if (args[0] === "boot") {
  const { page, sh } = await guest("");
  await sh("dmesg -n 1; stty cols 400");
  const b64 = await page.evaluate(async () => {
    const u = new Uint8Array(await window.emulator.save_state()); let s = "";
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  });
  fs.writeFileSync(STATE, zlib.gzipSync(Buffer.from(b64, "base64"), { level: 1 }));
  console.log("saved", STATE, fs.statSync(STATE).size);
} else {
  await Promise.all(args.map(async file => {
    const { page, sh } = await guest("&state=state-booted.gz");
    await putNetworks(page, namesIn(fs.readFileSync(file, "utf8")));
    // Written line by line, so a run that is stopped still shows how far it came.
    const outFile = file + ".out"; fs.writeFileSync(outFile, "");
    const say = t => fs.appendFileSync(outFile, t);
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      if (!line.trim() || line.startsWith("//")) { if (line) say(`\n${line}\n`); continue; }
      const { text, code } = await sh(line);
      say(`$ ${line}\n${text}${text ? "\n" : ""}${code === "0" ? "" : `[exit ${code}]\n`}`);
    }
    console.log("done", outFile);
  }));
}
await browser.close();
