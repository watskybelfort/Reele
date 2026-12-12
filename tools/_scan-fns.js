// Temporal: funciones locales que nadie llama (se borra tras la revision).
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
  const s = fs.readFileSync(f, 'utf8');
  if (f.includes('_scan-')) continue;
  const re = /^(?:export\s+)?(?:async\s+)?function\s+(\w+)/gm;
  let m;
  const seen = new Set();
  while ((m = re.exec(s))) {
    const name = m[1];
    if (seen.has(name)) continue;
    seen.add(name);
    const re2 = new RegExp('\\b' + name + '\\b', 'g');
    const hits = (s.match(re2) || []).length;
    const exported = new RegExp('export\\s+(?:async\\s+)?function\\s+' + name + '\\b').test(s);
    if (hits === 1 && !exported) console.log(path.relative(root, f) + ': ' + name);
  }
}
