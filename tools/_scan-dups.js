// Temporal: bloques de lineas repetidos entre archivos (se borra tras la revision).
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const files = [];
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js') && !e.name.startsWith('_scan')) files.push(p);
  }
}
walk(path.join(root, 'src'));

const N = 4;
const map = new Map();
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  for (let i = 0; i + N <= lines.length; i++) {
    const block = lines.slice(i, i + N).join('\n').trim();
    if (block.length < 60) continue;
    if (/^[{}()\s]*$/.test(block)) continue;
    const clave = block;
    if (!map.has(clave)) map.set(clave, []);
    map.get(clave).push(path.relative(root, f) + ':' + (i + 1));
  }
}
for (const [block, where] of map) {
  const archivos = new Set(where.map((w) => w.split(':')[0]));
  if (archivos.size > 1) {
    console.log('--- ' + where.join(' | '));
    console.log(block.split('\n').slice(0, 4).join('\n'));
  }
}
