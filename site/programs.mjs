// Puts more programs into the running machine, for the pages of one chapter, so that the machine that every lesson loads stays
// as it is. The programs are one file of the site, FOLDER/FOLDER.tar.gz, with paths from the guest's root:
//   machine: {...machine, tools: programs('c-tools', 'the C compiler')}
// Its NOTICE.txt and LICENCES.txt are beside it. lab.mjs calls put before it builds the first network, so a service of a
// scenario can use the programs from the start.
//
// The serial line, which carries the small networks, would need most of a minute for a file of 1 MB on a slow phone. So the page
// writes the file into the machine's memory, piece by piece, and the guest reads each piece from /dev/mem. The pieces go
// into a gap of 64 KB below the BIOS, which Linux never uses. The page looks first whether the gap is empty, and
// empties it again. When this way does not work, the file goes over the serial line after all.
const GAP = 0xd0000, SIZE = 0x10000;

async function load(path) {
  // As lab.mjs loads a network: ask whether the file changed, and end a request that is never answered.
  const response = await fetch(new URL(path, import.meta.url), {cache: 'no-cache', signal: AbortSignal.timeout(120000)});
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

// Through the gap: false when something else is in it.
async function throughGap(bytes, file, {shell, write}) {
  const gap = `dd if=/dev/mem bs=${SIZE} skip=${GAP / SIZE} count=1 2>/dev/null`;
  if ((await shell(`${gap} | tr -d '\\000' | wc -c`)).text.trim() !== '0') return false;
  await shell(`: > ${file}`);
  for (let at = 0; at < bytes.length; at += SIZE) {
    const piece = bytes.subarray(at, at + SIZE);
    await write(piece, GAP);
    await shell(`${gap} | head -c ${piece.length} >> ${file}`);
  }
  await write(new Uint8Array(SIZE), GAP);
  return true;
}

// Over the serial line, in pieces, because the emulator gets slow when much text waits in the line. Each piece goes in lines,
// because a terminal takes no line of more than 4095 signs, and the last sign ends it.
async function overSerial(bytes, file, {shell, send}) {
  await shell(`: > ${file}`);
  for (let at = 0; at < bytes.length; at += 30000) {
    const piece = bytes.subarray(at, at + 30000);
    let text = '';
    for (let line = 0; line < piece.length; line += 750) text += btoa(String.fromCharCode(...piece.subarray(line, line + 750))) + '\n';
    await shell(`base64 -d >> ${file}`, null, () => send(text + '\x04'));
  }
}

export function programs(folder, name) {
  const path = `${folder}/${folder}.tar.gz`, file = `/tmp/${folder}.tar.gz`;
  let loaded = load(path);
  loaded.catch(() => {});
  return {
    name,
    // machine is {shell, write(bytes, address), send(text)}. True when the guest has the programs.
    async put(machine) {
      try {
        const bytes = await loaded;
        for (const way of [throughGap, overSerial]) {
          if (await way(bytes, file, machine) === false) continue;
          // gzip keeps a checksum in the file, so this also tells whether every byte arrived.
          const {code} = await machine.shell(`gunzip -t ${file} && tar xz -C / < ${file}; code=$?; rm -f ${file}; (exit $code)`);
          if (code === 0) return true;
        }
      } catch { /* the file did not load */ }
      // The next network tries again.
      loaded = load(path);
      loaded.catch(() => {});
      return false;
    },
  };
}
