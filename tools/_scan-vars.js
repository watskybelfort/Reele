// Temporal: variables locales que solo aparecen en su declaracion.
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

for (const f of files) {
  if (f.includes('_scan-')) continue;
  const s = fs.readFileSync(f, 'utf8');
  const re = /^\s*(?:const|let|var)\s+(\w+)\s*=/gm;
  let m;
  while ((m = re.exec(s))) {
    const name = m[1];
    const hits = (s.match(new RegExp('\\b' + name + '\\b', 'g')) || []).length;
    if (hits === 1) console.log(path.relative(root, f) + ': ' + name);
  }
}
