// Temporal: busca exports que nadie usa (se borra tras la revision).
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const files = [];
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js') || e.name.endsWith('.html')) files.push(p);
  }
}
walk(path.join(root, 'src'));
walk(path.join(root, 'test'));
walk(path.join(root, 'tools'));

const texts = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));
const exported = [];
for (const [f, s] of texts) {
  if (f.includes('_scan-unused')) continue;
  const re = /export\s+(?:async\s+)?(?:function|const|let)\s+(\w+)/g;
  let m;
  while ((m = re.exec(s))) exported.push([f, m[1]]);
  const re2 = /^(?:async\s+)?function\s+(\w+)/gm;
  // solo funciones exportadas arriba cubren lo nuestro
}

for (const [f, name] of exported) {
  let count = 0;
  const re = new RegExp('\\b' + name + '\\b', 'g');
  for (const [g, s] of texts) {
    if (g.includes('_scan-unused')) continue;
    const hits = (s.match(re) || []).length;
    count += g === f ? hits - 1 : hits;
  }
  if (count === 0) console.log(path.relative(root, f) + ': ' + name);
}
