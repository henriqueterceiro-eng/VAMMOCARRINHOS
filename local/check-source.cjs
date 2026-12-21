const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

for (const name of fs.readdirSync('assets/js')) {
  if (name.endsWith('.js')) new vm.Script(fs.readFileSync(path.join('assets/js', name), 'utf8'), { filename: name });
}
new vm.Script(fs.readFileSync('sw.js', 'utf8'), { filename: 'sw.js' });
for (const directory of ['backend/presence','backend/carrinhos']) for (const name of fs.readdirSync(directory)) {
  if (name.endsWith('.gs')) new vm.Script(fs.readFileSync(path.join(directory, name), 'utf8'), { filename: name });
}
JSON.parse(fs.readFileSync('backend/presence/appsscript.json', 'utf8'));
for (const role of ['checkin', 'gestor', 'encarregado']) {
  const html = fs.readFileSync('vammo_cart_' + role + '.html', 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'Duplicate IDs in ' + role);
  for (const match of html.matchAll(/(?:href|src)="((?:assets\/|[a-z]+\.webmanifest)[^"]*)"/g)) {
    assert.ok(fs.existsSync(match[1].split(/[?#]/)[0]), 'Missing asset: ' + match[1]);
  }
  for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(script[1]);
  assert.ok(!html.includes('user-scalable=no'), 'Zoom must be available');
}
for (const role of ['gestor', 'checkin']) JSON.parse(fs.readFileSync(role + '.webmanifest', 'utf8'));
assert.ok(!fs.readFileSync('assets/js/gestor.js', 'utf8').includes('VMO-A1B2C'), 'Production must not seed fake records');
require('node:child_process').execFileSync(process.execPath,['local/version-assets.mjs'],{stdio:'pipe'});
console.log('JavaScript syntax, HTML IDs, local dependencies, manifests and production seed checks passed.');
