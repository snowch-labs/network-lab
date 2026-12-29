// The compiled networks that the lessons put into the machine: site/networks/NAME.tar.gz, one small file for each
// scenario in scenarios/, made by the shared scenario compiler at the commit that build.py pins.
//
//   node networks.mjs            write the files again (build.py seal does this)
//   node networks.mjs --check    fail if a file is not what its scenario compiles to (CI does this)
//
// lab.mjs loads the files of a page's networks and unpacks each into the guest's /root/scn, where lab-up and lab-check
// look. The files are compared by what is in them and not by their bytes, so another gzip changes nothing.
// Needs `npm ci` once in .work/shared/platform/scenario; this script runs it when it was not done.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const ROOT = dirname(fileURLToPath(import.meta.url));
const COMPILER = join(ROOT, '.work/shared/platform/scenario');
const OUT = join(ROOT, 'site/networks');

// One file of a tar archive (ustar), the same bytes on every computer: no time, no owner.
function entry(name, content, mode) {
  const data = Buffer.from(content), header = Buffer.alloc(512);
  if (Buffer.byteLength(name) > 100) throw new Error('The name is too long for the archive: ' + name);
  const octal = (value, at, length) => header.write(value.toString(8).padStart(length - 1, '0') + '\0', at, 'latin1');
  header.write(name);
  octal(mode, 100, 8);
  octal(0, 108, 8);
  octal(0, 116, 8);
  octal(data.length, 124, 12);
  octal(0, 136, 12);
  header.write('        0', 148, 'latin1');
  header.write('ustar\x0000', 257, 'latin1');
  header.write([...header].reduce((sum, byte) => sum + byte, 0).toString(8).padStart(6, '0') + '\0 ', 148, 'latin1');
  return Buffer.concat([header, data, Buffer.alloc(-data.length & 511)]);
}

export async function compileAll() {
  if (!existsSync(join(COMPILER, 'node_modules'))) {
    const done = spawnSync('npm', ['ci', '--prefix', COMPILER, '--ignore-scripts', '--no-audit', '--no-fund'], {stdio: ['ignore', 'ignore', 'inherit']});
    if (done.status !== 0) throw new Error('npm ci failed in ' + COMPILER);
  }
  const { compileFile } = await import(pathToFileURL(join(COMPILER, 'src/index.js')));
  const networks = new Map();
  for (const name of readdirSync(join(ROOT, 'scenarios')).sort()) {
    const { files } = compileFile(join(ROOT, 'scenarios', name, 'scenario.yaml'), {});
    // manifest.json is for tools outside the guest.
    const parts = [...files].filter(([path]) => path !== 'manifest.json').sort(([a], [b]) => a < b ? -1 : 1)
      .map(([path, { content, mode }]) => entry(`${name}/${path}`, content, mode));
    networks.set(name, Buffer.concat([...parts, Buffer.alloc(1024)]));
  }
  return networks;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), check = args[0] === '--check';
  if (args.length > 1 || args.length && !check) throw new Error('Use networks.mjs [--check]');
  const networks = await compileAll(), wrong = [];
  mkdirSync(OUT, { recursive: true });
  for (const file of readdirSync(OUT)) if (!networks.has(file.replace(/\.tar\.gz$/, ''))) wrong.push([file, null]);
  for (const [name, tar] of networks) {
    let same = false;
    try { same = gunzipSync(readFileSync(join(OUT, name + '.tar.gz'))).equals(tar); } catch { /* missing or damaged: written again */ }
    if (!same) wrong.push([name + '.tar.gz', tar]);
  }
  for (const [file, tar] of wrong) {
    if (check) console.error(`site/networks/${file} ${tar ? 'is not what its scenario compiles to' : 'has no scenario'}`);
    else if (tar) writeFileSync(join(OUT, file), gzipSync(tar, { level: 9 }));
    else rmSync(join(OUT, file));
  }
  console.log(`${networks.size} networks, ${wrong.length} ${check ? 'wrong' : 'changed'}`);
  if (check && wrong.length) {
    console.error('Run python3 -B build.py seal');
    process.exitCode = 1;
  }
}
