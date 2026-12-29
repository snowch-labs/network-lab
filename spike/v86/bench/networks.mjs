// The networks for a bench's guest. The guest has none of its own, except the one that is up in the site's saved state,
// so each script puts in what it needs, compiled from scenarios/ as it is now:
//   await putNetworks(page, ["two-lans"]);            names
//   await putNetworks(page, namesIn(text));           every scenario that a text names
// page shows web/dev-index.html, with the shell at its prompt.
import { gzipSync } from "node:zlib";
import { compileAll } from "../../../networks.mjs";
const networks = await compileAll();
let count = 0;
export const namesIn = text => { const words = new Set(text.match(/[a-z0-9-]+/g)); return [...networks.keys()].filter(name => words.has(name)); };
export async function putNetworks(page, names) {
  for (const name of names) {
    const file = gzipSync(networks.get(name)).toString("base64").replace(/.{1,1000}/g, "$&\n") + "\x04", id = ++count;
    const from = await page.evaluate(() => window.lab.serial.length);
    const seen = mark => page.waitForFunction(([from, mark]) => window.lab.serial.slice(from).includes(mark), [from, mark], { timeout: 60000, polling: 50 });
    await page.evaluate(line => window.lab.send(line), `stty -echo; printf '\\036P%s\\n' ${id}; mkdir -p /root/scn; base64 -d | tar xz -C /root/scn; printf '\\036Q%s %s\\n' ${id} $?; stty echo`);
    await seen(`\x1eP${id}\r`);
    await page.evaluate(text => window.emulator.serial0_send(text), file);
    await seen(`\x1eQ${id} `);
    if (!await page.evaluate(([from, mark]) => window.lab.serial.slice(from).includes(mark), [from, `\x1eQ${id} 0\r`])) throw new Error(`The guest did not take the network ${name}`);
  }
}
