import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('./index.html', import.meta.url));
const font = await readFile(new URL('./InterVariable.woff2', import.meta.url));
const api = new URL(process.env.INVENTORY_API || 'http://127.0.0.1:8080');
createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/InterVariable.woff2') {
    res.writeHead(200, {'Content-Type':'font/woff2', 'Cache-Control':'public, max-age=86400'}).end(font);
    return;
  }
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(html);
    return;
  }
  if (!/^\/api\/(?:health|items(?:\/[a-f0-9-]{36})?)$/.test(req.url)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = ['POST','PUT'].includes(req.method);
    const upstream = await fetch(new URL(req.url.slice(4),api), {
      method:req.method,
      ...(body ? {body:req,duplex:'half',headers:{'Content-Type':'application/json'}} : {}),
      signal:AbortSignal.timeout(5000),
    });
    const data = upstream.status === 204 ? undefined : await upstream.text();
    res.writeHead(upstream.status, {'Content-Type':'application/json'}).end(data);
  } catch {
    res.writeHead(502, {'Content-Type':'application/json'}).end('{"error":"API tidak tersedia"}');
  }
}).listen(Number(process.env.PORT || 8081), process.env.INVENTORY_TEST_PORT ? '127.0.0.1' : '0.0.0.0', function () {
  if (process.env.INVENTORY_TEST_PORT) console.log(this.address().port);
});
