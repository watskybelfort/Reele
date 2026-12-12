// Temporal: exports CJS que nadie referencia (se borra tras la revision).
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const files = [];
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) files.push(p);
  }
}
walk(path.join(root, 'src'));
walk(path.join(root, 'test'));
walk(path.join(root, 'tools'));
files.push(path.join(root, 'package.json'));

const texts = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));

for (const [f, s] of texts) {
  if (f.includes('_scan-')) continue;
  const m = s.match(/module\.exports\s*=\s*\{([^}]*)\}/);
  if (!m) continue;
  const names = m[1].split(',').map((x) => x.trim().split(':')[0].trim()).filter(Boolean);
  for (const name of names) {
    let count = 0;
    const re = new RegExp('\\b' + name + '\\b', 'g');
    for (const [g, t] of texts) {
      if (g.includes('_scan-')) continue;
      const hits = (t.match(re) || []).length;
      count += g === f ? hits - 1 : hits;
    }
    if (count === 0) console.log(path.relative(root, f) + ': ' + name);
  }
}
