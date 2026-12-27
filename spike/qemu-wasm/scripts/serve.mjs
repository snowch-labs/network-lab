import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(process.argv[2]); const port = +process.argv[3] || 8090;
const types = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.css':'text/css'};
let bytes = 0;
http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/__bytes') { res.end(String(bytes)); return; }
  if (u === '/__reset') { bytes = 0; res.end('0'); return; }
  const p = path.join(root, path.normalize(u));
  if (!p.startsWith(root)) { res.writeHead(403); res.end(); return; }
  let st; try { st = fs.statSync(p); } catch { res.writeHead(404); res.end(); return; }
  if (st.isDirectory()) { res.writeHead(404); res.end(); return; }
  const h = {'Content-Type': types[path.extname(p)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy':'same-origin',
    'Cross-Origin-Embedder-Policy':'require-corp', 'Cross-Origin-Resource-Policy':'same-origin', 'Accept-Ranges':'bytes', 'Cache-Control':'no-store'};
  const r = req.headers.range && /bytes=(\d+)-(\d*)/.exec(req.headers.range);
  if (r) { const s = +r[1], e = r[2] ? Math.min(+r[2], st.size-1) : st.size-1;
    res.writeHead(206, {...h, 'Content-Range':`bytes ${s}-${e}/${st.size}`, 'Content-Length': e-s+1}); bytes += e-s+1;
    fs.createReadStream(p, {start:s, end:e}).pipe(res); return; }
  res.writeHead(200, {...h, 'Content-Length': st.size}); bytes += st.size;
  if (req.method === 'HEAD') { res.end(); return; } fs.createReadStream(p).pipe(res);
}).listen(port, '127.0.0.1', () => console.log('serving', root, port));
