// Temporal: exports CJS sin consumo fuera de su archivo (se borra tras la revision).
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

for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  const m = s.match(/module\.exports\s*=\s*\{([^}]*)\}/);
  if (!m) continue;
  const names = m[1].split(',').map((x) => x.trim().split(':')[0].trim()).filter(Boolean);
  for (const name of names) {
    let fuera = 0;
    for (const g of files) {
      if (g === f) continue;
      const t = fs.readFileSync(g, 'utf8')
        .split('\n').filter((l) => !/^\s*(\*|\/\/)/.test(l)).join('\n');
      fuera += (t.match(new RegExp('\\b' + name + '\\b', 'g')) || []).length;
    }
    if (!fuera) console.log(path.relative(root, f) + ': ' + name);
  }
}
