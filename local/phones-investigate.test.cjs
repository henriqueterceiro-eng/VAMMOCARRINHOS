// "IAgo, me ajuda" (PhonesInvestigate.gs): quem está usando este celular, pelo IMEI dos check-ins ou por pistas.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const copy = value => JSON.parse(JSON.stringify(value));
function load() {
  const errors = [];
  const ctx = vm.createContext({ console: { log() {}, error: text => errors.push(String(text)) }, Date, Math, Number, JSON, Object, Array, String, RegExp });
  vm.runInContext(fs.readFileSync('backend/presence/PhonesInvestigate.gs', 'utf8'), ctx, { filename: 'PhonesInvestigate.gs' });
  return { ctx, errors };
}
let count = 0;
function test(name, work) { work(load()); count++; console.log('PASS', name); }

const NOW = Date.parse('2026-12-29T19:00:00.000Z');
const H = 3600e3, D = 24 * H;
const at = ms => new Date(NOW - ms).toISOString();
const reg = (ago, tipo, carrinho, mecanico, extra = {}) => Object.assign({ ts: at(ago), tipo, carrinho, mecanico, turno: '' }, extra);
const people = [
  { email: 'joao.dono@vammo.com', name: 'João Dono Exemplo', base: 'Osasco', active: true },
  { email: 'pedro.demo@vammo.com', name: 'Pedro Demo', base: 'Osasco', active: true },
  { email: 'bia.demo@vammo.com', name: 'Bia Demo', base: 'Osasco', active: true },
  { email: 'caio.demo@vammo.com', name: 'Caio Demo', base: 'Osasco', active: true }
];
const phone12 = { deviceId: '12', number: 'Celular 12', imei: '490154203237518', ownerEmail: 'joao.dono@vammo.com', base: 'Osasco', lastUpdate: NOW - 14 * 60e3 };
const devices = [phone12,
  { deviceId: '40', number: 'Caio Demo', ownerEmail: 'caio.demo@vammo.com', lastUpdate: NOW - 10 * D },
  { deviceId: '41', number: 'Bia Demo', ownerEmail: 'bia.demo@vammo.com', lastUpdate: NOW - 2 * H }];

test('with the IMEI in the check-ins, the latest user other than the owner is the suggestion', ({ ctx }) => {
  const regs = [
    reg(3 * D, 'checkin', 'OC 03', 'joao.dono@vammo.com', { imei: '490154203237518', aparelho: 'Celular 12' }),
    reg(2 * D, 'checkin', 'OC 03', 'pedro.demo@vammo.com', { imei: '490154203237518', aparelho: 'Celular 12' }),
    reg(2 * D - H, 'checkout', 'OC 03', 'pedro.demo@vammo.com', { imei: '490154203237518', aparelho: 'Celular 12' }),
    reg(5 * H, 'checkin', 'OC 07', 'pedro.demo@vammo.com', { imei: '490154203237518', aparelho: 'Celular 12' }),
    reg(4 * H, 'checkin', 'OC 05', 'caio.demo@vammo.com', { imei: '999999999999999', aparelho: 'Caio Demo' })
  ];
  const r = copy(ctx.PhonesInvestigate.analyze({ device: phone12, regs, devices, people, now: NOW, days: 30 }));
  assert.equal(r.byDevice.collecting, true);
  assert.equal(r.byDevice.uses.length, 4, 'only this IMEI, check-in and checkout');
  assert.deepEqual(r.byDevice.uses[0], { email: 'pedro.demo@vammo.com', name: 'Pedro Demo', ts: at(5 * H), cart: 'OC 07', tipo: 'checkin' });
  assert.equal(r.byDevice.suggestion.email, 'pedro.demo@vammo.com');
  assert.equal(r.byDevice.suggestion.name, 'Pedro Demo');
  assert.equal(r.byDevice.suggestion.base, 'Osasco');
  assert.equal(r.byDevice.suggestion.phones, 0, 'the suggested person has no other phone');
  assert.deepEqual(r.byDevice.people.map(p => [p.email, p.count]), [['pedro.demo@vammo.com', 2], ['joao.dono@vammo.com', 1]]);
  assert.equal(r.byDevice.lastIsOwner, false);
});

test('when the last user is the owner there is nothing to change', ({ ctx }) => {
  const regs = [reg(3 * D, 'checkin', 'OC 03', 'pedro.demo@vammo.com', { imei: '490154203237518' }), reg(H, 'checkin', 'OC 03', 'joao.dono@vammo.com', { imei: '490154203237518' })];
  const r = copy(ctx.PhonesInvestigate.analyze({ device: phone12, regs, devices, people, now: NOW }));
  assert.equal(r.byDevice.suggestion, null);
  assert.equal(r.byDevice.lastIsOwner, true);
});

test('without IMEI data the clues name who took over the owner carts and who works at the base without a phone', ({ ctx }) => {
  const regs = [
    reg(56 * D + 9 * H, 'checkin', 'OC 01', 'joao.dono@vammo.com'),
    reg(26 * D, 'checkin', 'OC 03', 'joao.dono@vammo.com'),
    reg(25 * D, 'checkin', 'OC 03', 'pedro.demo@vammo.com'),
    reg(10 * D, 'checkin', '0C 03', 'pedro.demo@vammo.com'),
    reg(5 * D, 'checkin', 'OC 03', 'pedro.demo@vammo.com'),
    reg(4 * D, 'checkin', 'OC 03', 'bia.demo@vammo.com'),
    reg(20 * H, 'checkin', 'OC 09', 'pedro.demo@vammo.com'),
    reg(10 * H, 'checkin', 'OC 05', 'caio.demo@vammo.com'),
    reg(3 * H, 'checkin', 'OC 02', 'bia.demo@vammo.com'),
    reg(2 * H, 'checkin', 'MC 10', 'pessoa.mooca@vammo.com')
  ];
  const r = copy(ctx.PhonesInvestigate.analyze({ device: phone12, publicIp: '198.51.100.20', ipBases: { '198.51.100.20': 'Osasco' }, regs, devices, people, now: NOW, days: 30 }));
  assert.equal(r.byDevice.collecting, false, 'no check-in carries a device yet');
  assert.equal(r.byDevice.uses.length, 0);
  assert.equal(r.device.wifiBase, 'Osasco');
  assert.equal(r.clues.owner.lastCheckin.cart, 'OC 03', 'the 56-day-old check-in is outside the 30-day window');
  assert.deepEqual(r.clues.owner.carts, ['OC 03']);
  assert.deepEqual(r.clues.heirs.map(h => [h.email, h.count]), [['pedro.demo@vammo.com', 3], ['bia.demo@vammo.com', 1]], '0C 03 is the same cart printed with a zero');
  assert.deepEqual(r.clues.noPhone.map(p => p.email), ['pedro.demo@vammo.com'], 'Bia has a live phone, Mooca is another base');
  assert.deepEqual(r.clues.stalePhone.map(p => [p.email, p.phone]), [['caio.demo@vammo.com', 'Caio Demo']]);
  assert.equal(r.clues.base, 'Osasco');
  const noMap = copy(ctx.PhonesInvestigate.analyze({ device: Object.assign({}, phone12, { base: 'Mooca' }), publicIp: '198.51.100.20', regs, devices, people, now: NOW, days: 30 }));
  assert.equal(noMap.device.wifiBase, '', 'without the Wi-Fi map nothing is guessed from the address');
  assert.equal(noMap.clues.base, 'Mooca', 'the clues fall back to the base in the phone record');
});

test('clues stay inside the bases the leader sees', ({ ctx }) => {
  const regs = [reg(5 * D, 'checkin', 'OC 03', 'joao.dono@vammo.com'), reg(4 * D, 'checkin', 'OC 03', 'pedro.demo@vammo.com'), reg(H, 'checkin', 'OC 03', 'pedro.demo@vammo.com')];
  const r = copy(ctx.PhonesInvestigate.analyze({ device: phone12, regs, devices, people, now: NOW, canSee: base => base === 'Mooca' }));
  assert.deepEqual(r.clues.heirs, []);
  assert.deepEqual(r.clues.noPhone, []);
  const open = copy(ctx.PhonesInvestigate.analyze({ device: phone12, regs, devices, people, now: NOW, canSee: () => true }));
  assert.equal(open.clues.heirs.length, 1, 'the same data with access shows the clue');
});

test('a phone without IMEI is matched by its Headwind number', ({ ctx }) => {
  const tablet = { deviceId: '90', number: 'Tablet Mooca 2', imei: '', ownerEmail: '', base: 'Mooca', lastUpdate: NOW };
  const regs = [reg(H, 'checkin', 'MC 04', 'pessoa.mooca@vammo.com', { aparelho: 'Tablet Mooca 2' }), reg(H, 'checkin', 'MC 05', 'outra@vammo.com', { aparelho: 'Tablet Mooca 3' })];
  const r = copy(ctx.PhonesInvestigate.analyze({ device: tablet, regs, devices: [], people: [], now: NOW }));
  assert.deepEqual(r.byDevice.uses.map(u => u.email), ['pessoa.mooca@vammo.com']);
  assert.equal(r.byDevice.suggestion.name, 'Pessoa Mooca', 'unknown people get a name from the e-mail');
  assert.equal(r.clues.owner, null);
});

test('a failed check-in read is said, never shown as nobody used the phone', ({ ctx }) => {
  const r = copy(ctx.PhonesInvestigate.analyze({ device: phone12, regs: null, regsError: 'Os check-ins dos carrinhos não responderam (HTTP 500).', devices, people, now: NOW }));
  assert.equal(r.checkinsError, 'Os check-ins dos carrinhos não responderam (HTTP 500).');
  assert.equal(r.byDevice.collecting, false);
  assert.equal(r.window.records, 0);
});

test('cart prefixes and base Wi-Fi addresses map to bases', ({ ctx }) => {
  const P = ctx.PhonesInvestigate;
  assert.deepEqual(['OC 03', '0C 03', 'mc-10', 'SM 12', 'SC 01', 'CP 02', 'XX 1', ''].map(P.cartBase), ['Osasco', 'Osasco', 'Mooca', 'São Mateus', 'SBC', 'Campinas', '', '']);
  const map = { '203.0.113.7': 'São Mateus', '203.0.113.8': 5 };
  assert.equal(P.ipBase(' 203.0.113.7 ', map), 'São Mateus');
  assert.equal(P.ipBase('8.8.8.8', map), '');
  assert.equal(P.ipBase('203.0.113.8', map), '', 'a non-text base is ignored');
  assert.equal(P.ipBase('203.0.113.7'), '', 'no map, no base');
});

test('the base Wi-Fi map comes from PHONES_BASE_IPS and the public source carries no network address', ({ ctx, errors }) => {
  const source = fs.readFileSync('backend/presence/PhonesInvestigate.gs', 'utf8');
  assert.equal((source.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) || []).length, 0, 'the repository is public: base addresses live in the Script Property');
  let value = null;
  ctx.P_ = () => ({ getProperty: key => key === 'PHONES_BASE_IPS' ? value : null });
  assert.deepEqual(copy(ctx.phonesInvestigateIpBases_()), {}, 'property missing');
  value = '{"203.0.113.7":"Mooca"}';
  assert.deepEqual(copy(ctx.phonesInvestigateIpBases_()), { '203.0.113.7': 'Mooca' });
  value = '["203.0.113.7"]';
  assert.deepEqual(copy(ctx.phonesInvestigateIpBases_()), {}, 'a list is not a map');
  value = '{quebrado';
  assert.deepEqual(copy(ctx.phonesInvestigateIpBases_()), {});
  assert.match(errors.join('\n'), /PHONES_BASE_IPS inválida/, 'a broken property is logged, not swallowed');
});

test('the check-in reader reports the provider reason on every failure', ({ ctx, errors }) => {
  let reply;
  ctx.P_ = () => ({ getProperty: () => null });
  ctx.FROTA_CARRINHOS_URL = 'https://carts.invalid/exec'; ctx.FROTA_TZ = 'America/Sao_Paulo';
  ctx.Utilities = { formatDate: date => date.toISOString().slice(0, 10) };
  const calls = [];
  ctx.UrlFetchApp = { fetch: url => { calls.push(url); if (reply.throws) throw new Error(reply.throws); return { getResponseCode: () => reply.code, getContentText: () => JSON.stringify(reply.body) }; } };
  reply = { code: 200, body: { regs: [{ ts: '2026-12-29T10:00:00Z' }] } };
  assert.equal(ctx.phonesInvestigateRegs_(30).regs.length, 1);
  assert.match(calls[0], /action=registrosRange&ini=\d{4}-\d{2}-\d{2}&fim=\d{4}-\d{2}-\d{2}$/);
  reply = { code: 500, body: {} };
  assert.deepEqual(copy(ctx.phonesInvestigateRegs_(30)), { regs: null, error: 'Os check-ins dos carrinhos não responderam (HTTP 500).' });
  reply = { code: 200, body: { regs: [], error: 'Exception: Service Spreadsheets timed out' } };
  assert.match(ctx.phonesInvestigateRegs_(30).error, /timed out/);
  reply = { throws: 'DNS error: carts.invalid' };
  assert.match(ctx.phonesInvestigateRegs_(30).error, /DNS error/);
  // Respostas com o formato real do Headwind: /devices/number/{n} não traz publicIp; só a busca traz.
  const mdmCalls = [];
  ctx.phonesHeadwindRequest_ = (path, method, payload) => {
    mdmCalls.push({ path, method, payload });
    if (path.indexOf('/rest/private/devices/number/') === 0) return { status: 'OK', data: { id: 12, number: 'Celular 12', configurationId: 2, lastUpdate: 1, info: { imei: '490154203237518' } } };
    if (path === '/rest/private/devices/search') return { status: 'OK', data: { devices: { items: [
      { id: 120, number: 'Celular 120', publicIp: '203.0.113.8' },
      { id: 12, number: 'Celular 12', publicIp: '198.51.100.20' }
    ] } } };
    throw new Error('unexpected Headwind path ' + path);
  };
  assert.equal(ctx.phonesInvestigateIp_({ id: '12', number: 'Celular 12' }), '198.51.100.20', 'the IP comes from the search, matched by id, not by a similar number');
  assert.deepEqual(copy(mdmCalls.pop()), { path: '/rest/private/devices/search', method: 'post', payload: { pageNum: 1, pageSize: 200, value: 'Celular 12' } });
  assert.equal(ctx.phonesInvestigateIp_({ id: '99', number: 'Celular 99' }), '');
  assert.match(errors.join('\n'), /aparelho 99 não veio na busca/, 'a phone missing from the search is logged, not swallowed');
  ctx.phonesHeadwindRequest_ = () => { throw new Error('MDM_UNAVAILABLE: 502'); };
  assert.equal(ctx.phonesInvestigateIp_({ id: '12', number: 'Celular 12' }), '');
  assert.match(errors.join('\n'), /MDM_UNAVAILABLE: 502/, 'the IP lookup failure is logged, not swallowed');
});

console.log(count + ' cenários de investigação de celular passaram.');
