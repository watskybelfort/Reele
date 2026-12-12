// Temporal: detecta imports y requires sin usar (se borra tras la revision).
const fs = require('node:fs');
const path = require('node:path');

function names(spec) {
  spec = spec.trim();
  if (spec.startsWith('{')) {
    return spec.slice(1, -1).split(',').map((n) => n.trim().split(/\s+as\s+/).pop()).filter(Boolean);
  }
  return [spec.split(',')[0].trim()];
}

function check(file, src, isModule) {
  const body = src.split('\n')
    .filter((l) => !/^\s*(import\s|const\s+.*=\s*require\()/.test(l))
    .join('\n');
  const unused = [];
  const re = isModule
    ? /^import\s+(.+?)\s+from\s+'([^']+)';/gm
    : /^const\s+(.+?)\s+=\s+require\('([^']+)'\);/gm;
  let m;
  while ((m = re.exec(src))) {
    for (const n of names(m[1])) {
      const re2 = /^\w+$/.test(n) ? new RegExp('\\b' + n + '\\b') : new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      if (!re2.test(body)) unused.push(n + ' <- ' + m[2]);
    }
  }
  if (unused.length) console.log(path.relative(path.join(__dirname, '..'), file) + ': ' + unused.join(', '));
}

const rdir = path.join(__dirname, '..', 'src', 'renderer', 'js');
for (const f of fs.readdirSync(rdir).filter((x) => x.endsWith('.js'))) {
  check(path.join(rdir, f), fs.readFileSync(path.join(rdir, f), 'utf8'), true);
}
const mdir = path.join(__dirname, '..', 'src', 'main');
for (const f of fs.readdirSync(mdir).filter((x) => x.endsWith('.js'))) {
  check(path.join(mdir, f), fs.readFileSync(path.join(mdir, f), 'utf8'), false);
}
