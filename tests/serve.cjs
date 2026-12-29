// Serves a built site over HTTP, with Range requests, as GitHub Pages does:
//   node tests/serve.cjs .work/web [PORT]   then open http://127.0.0.1:8157/network-lab/
// A folder's address without its slash moves to the address with it. With state.online
// false the server ends every connection without an answer, as a lost connection does.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm',
  '.css': 'text/css', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml'};

function serve(root, port = 8157, state = {online: true}) {
  root = path.resolve(root);
  const server = http.createServer((request, response) => {
    if (!state.online) return request.socket.destroy();
    const url = decodeURIComponent(request.url.split('?')[0]);
    let file = path.join(root, url);
    if (!file.startsWith(root + path.sep) && file !== root) { response.writeHead(403); return response.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
      if (!url.endsWith('/')) { response.writeHead(301, {Location: url + '/'}); return response.end(); }
      file = path.join(file, 'index.html');
    }
    if (!fs.existsSync(file)) { response.writeHead(404); return response.end('Not found'); }
    const size = fs.statSync(file).size, type = TYPES[path.extname(file)] || 'application/octet-stream';
    const range = /bytes=(\d+)-(\d*)/.exec(request.headers.range || '');
    if (range) {
      const start = +range[1], end = range[2] ? +range[2] : size - 1;
      response.writeHead(206, {'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes'});
      fs.createReadStream(file, {start, end}).pipe(response);
    } else {
      response.writeHead(200, {'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes'});
      fs.createReadStream(file).pipe(response);
    }
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve(server)));
}
module.exports = {serve};

if (require.main === module) {
  const [root = '.work/web', port = '8157'] = process.argv.slice(2);
  serve(root, +port).then(() => console.log(`http://127.0.0.1:${port}/network-lab/`));
}
