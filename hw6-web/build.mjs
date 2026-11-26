import fs from 'node:fs';
const root = new URL('./', import.meta.url);
const read = name => fs.readFileSync(new URL(name, root), 'utf8');
const js = ['engine.mjs', 'controller.mjs', 'app.mjs'].map(name => read(name)
  .replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '')).join('\n');
const html = read('index.template.html').replace('%%STYLE%%', read('styles.css')).replace('%%SCRIPT%%', js);
fs.writeFileSync(new URL('index.html', root), html);
console.log('Built standalone index.html');
