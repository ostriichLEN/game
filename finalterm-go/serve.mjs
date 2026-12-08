import http from 'node:http';
import fs from 'node:fs';
http.createServer((request, response) => {
  if (request.url === '/favicon.ico') { response.writeHead(204); response.end(); return; }
  if (request.url !== '/' && request.url !== '/index.html') { response.writeHead(404); response.end(); return; }
  response.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store' });
  response.end(fs.readFileSync(new URL('./index.html', import.meta.url)));
}).listen(4177, '127.0.0.1', () => console.log('http://127.0.0.1:4177'));
