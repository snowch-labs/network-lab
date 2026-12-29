// The programs that only one chapter's pages have, for a bench's guest, put in as those pages do it, by the page's own module:
//   await putTools(page, sh);                sh runs a line in the guest and gives what it printed. The C compiler and strace of chapter 26
//   await putTools(page, sh, "bpf-tools");   those of another folder of the site
import fs from "node:fs";
import { programs } from "../../../site/programs.mjs";
export async function putTools(page, sh, folder = "c-tools") {
  const file = fs.readFileSync(new URL(`../../../site/${folder}/${folder}.tar.gz`, import.meta.url));
  const web = globalThis.fetch;
  globalThis.fetch = async () => new Response(file);        // the module asks for the file of the site
  const tools = programs(folder, folder);
  globalThis.fetch = web;
  const done = await tools.put({
    shell: async line => { const out = await sh(`${line}; echo "code $?"`); return { text: out.replace(/code \d+$/, ""), code: +out.match(/code (\d+)$/)[1] }; },
    write: (piece, at) => page.evaluate(([b64, at]) => window.emulator.write_memory(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), at), [Buffer.from(piece).toString("base64"), at]),
    send: () => { throw new Error("The gap below the BIOS is not empty"); },
  });
  if (!done) throw new Error("The guest did not take " + folder);
}
