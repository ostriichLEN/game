import http from 'node:http';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('./index.html', import.meta.url));
http.createServer((request, response) => {
  if (request.url !== '/' && request.url !== '/index.html') { response.writeHead(404); response.end(); return; }
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); response.end(html);
}).listen(4176, '127.0.0.1', () => console.log('http://127.0.0.1:4176'));
