const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const context = vm.createContext({ window: {}, URL });
vm.runInContext(fs.readFileSync('assets/js/domain.js', 'utf8'), context);
const { normalizeCart, cartFromQR, csvCell } = context.window.VammoDomain;
for (const [raw, expected] of [
  ['mc-1', 'MC 01'], ['MC01', 'MC 01'], ['0C 12', 'OC 12'], ['q 01', 'Q01'], ['R22', 'R22'], ['CP_3', 'CP 03'],
  ['https://example.com/checkin?cart=MC01', 'MC 01'], ['https://example.com/#OC%2002', 'OC 02'],
  ['https://example.com/?carrinho=SC-14', 'SC 14']
]) assert.equal(cartFromQR(raw), expected, raw);
for (const raw of ['', 'qualquer texto', 'javascript:alert(1)', 'https://example.com/index.html', 'https://script.google.com/macros/s/abc/exec', '123', '<img src=x>', 'MC01&reset=1']) {
  assert.equal(cartFromQR(raw), null, raw);
}
assert.equal(normalizeCart('0c_2'), 'OC 02');
assert.equal(csvCell('texto "com aspas"'), '"texto ""com aspas"""');
assert.equal(csvCell('=1+1'), '"\'=1+1"');
console.log('20 assertions passed: cart aliases, QR URLs, invalid payloads and CSV escaping.');
