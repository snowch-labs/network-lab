// The saved state and the BIOS files as JSON: node pack.mjs STATE.gz BIOS-FOLDER OUT-FOLDER (see machine.js).
import fs from 'node:fs';
const [state, bios, out] = process.argv.slice(2), data = fs.readFileSync(state), size = 3 * 1024 * 1024;
for (const name of fs.readdirSync(out)) if (/^lab-\d+\.json$/.test(name)) fs.rmSync(`${out}/${name}`);
const parts = Math.ceil(data.length / size);
for (let i = 0; i < parts; i++) fs.writeFileSync(`${out}/lab-${i}.json`, JSON.stringify(data.subarray(i * size, (i + 1) * size).toString('base64')));
fs.writeFileSync(`${out}/machine.json`, JSON.stringify({parts, bytes: data.length}));
fs.writeFileSync(`${out}/bios.json`, JSON.stringify(Object.fromEntries(['seabios.bin', 'vgabios.bin'].map(name => [name, fs.readFileSync(`${bios}/${name}`).toString('base64')]))));
console.log(parts, 'parts,', data.length, 'bytes');
