import fs from 'node:fs';
const root = new URL('./', import.meta.url), read = name => fs.readFileSync(new URL(name, root), 'utf8');
const strip = text => text.replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
const worker = ['engine.mjs','ai.mjs'].map(name => strip(read(name))).join('\n') + '\nself.onmessage = event => self.postMessage({ cell: chooseMove(event.data.board, WHITE, event.data.level) });';
const script = ['engine.mjs','ai.mjs','controller.mjs','audio.mjs','app.mjs'].map(name => strip(read(name))).join('\n');
const html = read('index.template.html').replace('%%STYLE%%', read('styles.css')).replace('%%WORKER%%', worker).replace('%%SCRIPT%%', script);
fs.writeFileSync(new URL('index.html', root), html); console.log('Built standalone index.html');
