// Temporal: clases CSS definidas que no aparecen en HTML/JS.
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const cssDir = path.join(root, 'src', 'renderer', 'styles');
const css = fs.readdirSync(cssDir).filter((f) => f.endsWith('.css'))
  .map((f) => fs.readFileSync(path.join(cssDir, f), 'utf8')).join('\n');

const usos = [];
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|html)$/.test(e.name)) usos.push(fs.readFileSync(p, 'utf8'));
  }
}
walk(path.join(root, 'src'));
const usado = usos.join('\n');

const clases = new Set();
for (const m of css.matchAll(/\.([a-zA-Z_][\w-]*)/g)) clases.add(m[1]);

const muertas = [...clases].filter((c) => !new RegExp('\\b' + c + '\\b').test(usado));
console.log(muertas.join('\n'));
console.log('total:', muertas.length);
