const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({ console });
for (const name of ['PhonesDomain.gs', 'PhonesAuth.gs', 'PhonesAdapters.gs', 'PhonesApi.gs']) vm.runInContext(fs.readFileSync('backend/presence/' + name, 'utf8'), context, { filename: name });
const memory = new Map(), calls = [];
const raw = { id: 101, number: 'Nome antigo', configurationId: 10, description: 'joao@vammo.com', serial: 'S-1', lastUpdate: Date.now(), info: { batteryLevel: 60, imei: '00000000000101' } };
let status = 200, bodyError = false, loginCount = 0;
context.cfg_ = () => ({ url: 'https://mdm.invalid', onlineMs: 15 * 60000 });
context.login_ = () => { loginCount++; return 'test-token'; };
context.CacheService = { getScriptCache: () => ({ get: key => memory.get(key), put: (key, value) => memory.set(key, value), remove: key => memory.delete(key) }) };
context.UrlFetchApp = { fetch: (url, options) => {
  calls.push({ url, options });
  const data = bodyError ? { status: 'ERROR', message: 'permission.denied' } : url.endsWith('/search')
    ? { status: 'OK', data: { configurations: { '10': { id: 10, name: 'Mecânicos Mooca' } }, devices: { items: [raw], totalItemsCount: 1 } } }
    : url.includes('/number/') ? { status: 'OK', data: raw } : { status: 'OK' };
  return { getResponseCode: () => status, getContentText: () => JSON.stringify(data) };
} };
context.fetchLocations_ = () => ({ 'Nome antigo': { lat: -23.5, lon: -46.6, ts: Date.now() - 600000, gps: true } });
memory.set('locs',JSON.stringify(context.fetchLocations_()));
let assertions = 0;
function check(name, work) { work(); assertions++; console.log('PASS', name); }
check('Headwind configuration lookup is preserved even when DeviceView has no configName', () => assert.equal(context.phonesRawDevices_(false)[0].configName, 'Mecânicos Mooca'));
check('team comes from authoritative configuration, without cart history', () => assert.equal(context.phonesBase_(context.phonesRawDevices_(false)[0], []), 'Mooca'));
check('employee team takes precedence over a device policy name', () => assert.equal(context.phonesBase_(context.phonesRawDevices_(false)[0], [{ email: 'joao@vammo.com', base: 'Osasco' }]), 'Osasco'));
check('São Bernardo Headwind configuration belongs to SBC without an employee team', () => assert.equal(context.phonesBase_({ configName: 'Mecânicos - São Bernardo', groups: [] }, []), 'SBC'));
check('São Bernardo Headwind group belongs to SBC through the device adapter', () => assert.equal(context.phonesBase_(context.phonesLightRaw_({ id: 102, groups: [{ name: 'Mecânicos - São Bernardo' }] }), []), 'SBC'));
check('São Bernardo alias tolerates capitalization, accents and repeated whitespace', () => assert.equal(context.phonesBase_({ configName: '  MECANICOS   -   SÃO BERNARDO  ', groups: [] }, []), 'SBC'));
check('an unrecognized Headwind group is not granted SBC access', () => assert.equal(context.phonesBase_({ configName: 'Mecânicos - São Bernardo Reserva', groups: [] }, []), ''));
check('the registered employee team still takes precedence over the São Bernardo alias', () => assert.equal(context.phonesBase_({ description: 'joao@vammo.com', configName: 'Mecânicos - São Bernardo', groups: [] }, [{ email: 'joao@vammo.com', base: 'Osasco' }]), 'Osasco'));
const gateway = context.phonesGateway_([]);
check('location retains the source timestamp rather than polling time', () => { const item = gateway.list()[0]; assert.ok(Date.now() - item.locTs >= 600000); assert.equal(item.locFonte, 'GPS'); });
check('fresh detail is retrieved by known immutable ID and checked against the response', () => { assert.equal(gateway.get('101').id, '101'); assert.ok(calls.some(call => call.url.includes('/number/Nome%20antigo'))); });
check('responsibility updates only the description endpoint', () => { gateway.setDescription('101', 'pedro@vammo.com'); const call = calls.at(-1); assert.ok(call.url.endsWith('/devices/101/description')); assert.equal(call.options.method, 'post'); assert.equal(call.options.payload, 'pedro@vammo.com'); assert.ok(!calls.some(call => call.options.method === 'put')); });
check('the MDM JWT is reused across reads and confirmations', () => assert.equal(loginCount, 1));
check('an HTTP permission failure is not reported as success', () => { status = 403; assert.throws(() => gateway.setDescription('101', 'pedro@vammo.com'), error => error.code === 'MDM_PERMISSION_DENIED'); status = 200; });
check('an HTTP 200 business permission failure is not reported as success', () => { bodyError = true; assert.throws(() => gateway.setDescription('101', 'pedro@vammo.com'), error => error.code === 'MDM_PERMISSION_DENIED'); bodyError = false; });
check('a changed identity in the MDM detail cannot be edited', () => { raw.id = 999; assert.throws(() => gateway.get('101'), error => error.code === 'HARDWARE_CHANGED'); raw.id = 101; });
check('public history excludes saved raw metadata and authentication internals', () => { const value = context.phonesPublicOperation_({ id: 'op', deviceId: '101', actorSub: 'private-id', hash: 'private-hash', descriptionBefore: 'private note', originalRequest: { credential: 'secret' } }); assert.ok(!JSON.stringify(value).includes('private')); assert.ok(!JSON.stringify(value).includes('secret')); });

const tables = new Map(), sheetReads = new Map();
context.phonesStateSheet_ = name => ({
  getLastRow: () => (tables.get(name) || []).length + 1,
  getRange: (start, column, count) => ({
    getValues: () => { sheetReads.set(name, (sheetReads.get(name) || 0) + 1); return (tables.get(name) || []).slice(start - 2, start - 2 + count).map(row => [...row]); },
    setValues: values => { const rows = tables.get(name) || []; values.forEach((row, i) => { rows[start - 2 + i] = [...row]; }); tables.set(name, rows); }
  })
});
context.SpreadsheetApp = { flush() {} };
context.LockService = { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) };
const operation = { id: 'saved-operation', deviceId: '101', state: 'pending', actorEmail: 'gestor@vammo.com', createdAt: new Date().toISOString() };
const repository = context.phonesRepository_();
repository.saveOperation(operation);
sheetReads.clear();
check('listing pending work for 200 phones reads the history sheet only once', () => { for (let i = 0; i < 200; i++) repository.pendingForDevice(String(i)); assert.equal(sheetReads.get('Celulares_Historico'), 1); });
check('a saved operation invalidates the request snapshot immediately', () => { repository.saveOperation({ ...operation, state: 'confirmed' }); assert.equal(repository.pendingForDevice('101'), null); assert.equal(repository.operation(operation.id).state, 'confirmed'); });
check('entering the mutation lock reloads a potentially stale snapshot', () => { const row = tables.get('Celulares_Historico')[0]; row[2] = 'pending'; row[5] = JSON.stringify(operation); assert.equal(repository.operation(operation.id).state, 'confirmed'); assert.equal(repository.lock(() => repository.operation(operation.id).state), 'pending'); });

const actor = { sub: 'supervisor', email: 'supervisor@vammo.com', central: false, bases: ['Mooca'] };
context.phonesActor_ = () => actor;
context.phonesDirectory_ = () => ({ people: [] }); context.phonesPeopleDirectory_ = () => ({ people: [] });
context.phonesRepository_ = () => ({ records: () => ({}), pendingForDevice: () => null });
context.phonesGateway_ = () => ({ list: () => [{ id: '101', base: 'Mooca', description: '', serial: '1' }, { id: '201', base: 'Osasco', description: '', serial: '2', lat: 10, lon: 20 }] });
context.LOC_CACHE_S = 300;
// 30/12/2026: o líder vê o celular de outra base, só leitura e SEM posição (regra do Terceiro).
check('another team device comes read-only and never with its location', () => { const result = context.phonesDispatch_({ _action: 'phones.list', credential: 'test', role: 'gestor', central: true }); assert.equal(result.ok, true); assert.deepEqual(Array.from(result.devices, item => item.deviceId), ['101', '201']); const other = result.devices.find(item => item.deviceId === '201'); assert.equal(other.readOnly, true); assert.equal(other.lat, undefined); assert.equal(other.lon, undefined); assert.ok(!('pending' in other)); assert.equal(result.devices.find(item => item.deviceId === '101').readOnly, undefined); });
check('another requested base is read-only for the list and forbidden for every other action', () => {
  const read = context.phonesDispatch_({ _action: 'phones.list', credential: 'test', base: 'Osasco' });
  assert.equal(read.ok, true); assert.deepEqual(Array.from(read.devices, item => item.deviceId + ':' + item.readOnly), ['201:true']);
  const write = context.phonesDispatch_({ _action: 'phones.history', credential: 'test', base: 'Osasco', deviceId: '201' });
  assert.equal(write.ok, false); assert.equal(write.error.code, 'FORBIDDEN');
  const unknown = context.phonesDispatch_({ _action: 'phones.list', credential: 'test', base: 'Marte' });
  assert.equal(unknown.ok, false); assert.equal(unknown.error.code, 'FORBIDDEN');
});
check('a person hired only in the maintenance register is offered as recipient, an inactive one is not', () => {
  const before = context.phonesPeopleDirectory_;
  context.phonesPeopleDirectory_ = () => ({ people: [{ email: 'novo.mecanico@vammo.com', name: 'Novo Mecanico', base: '', active: true, source: 'mechanics' }, { email: 'inativo.teste@vammo.com', name: 'Inativo', base: '', active: false }] });
  try { const result = context.phonesDispatch_({ _action: 'phones.list', credential: 'test' }); assert.equal(result.ok, true); assert.deepEqual(Array.from(result.people, p => p.email), ['novo.mecanico@vammo.com']); }
  finally { context.phonesPeopleDirectory_ = before; }
});
check('SBC supervisor lists São Bernardo phones while preserving other teams and formal assignments', () => {
  const scoped = vm.createContext({ console });
  for (const name of ['PhonesDomain.gs', 'PhonesAuth.gs', 'PhonesAdapters.gs', 'PhonesApi.gs']) vm.runInContext(fs.readFileSync('backend/presence/' + name, 'utf8'), scoped, { filename: name });
  scoped.cfg_ = () => ({ onlineMs: 15 * 60000 });
  scoped.CacheService = { getScriptCache: () => ({ get: () => null }) };
  scoped.phonesRawDevices_ = () => [
    { id: '101', configName: 'Mecânicos - São Bernardo', groups: [] },
    { id: '102', configName: 'Mecânicos - Osasco', groups: [] },
    { id: '103', configName: 'Mecânicos', groups: [] },
    { id: '104', configName: 'Mecânicos - São Bernardo', groups: [] },
    { id: '105', configName: '', groups: ['Mecânicos - São Bernardo'] }
  ];
  scoped.phonesActor_ = () => ({ ...actor, bases: ['SBC'] });
  scoped.phonesDirectory_ = () => ({ people: [] }); scoped.phonesPeopleDirectory_ = () => ({ people: [] });
  scoped.phonesRepository_ = () => ({ records: () => ({ '104': { base: 'Osasco', ownerEmail: '', serial: '', version: 1 } }), pendingForDevice: () => null });
  scoped.LOC_CACHE_S = 300;
  const result = scoped.phonesDispatch_({ _action: 'phones.list', credential: 'test', base: 'SBC' });
  assert.equal(result.ok, true, JSON.stringify(result.error));
  assert.deepEqual(Array.from(result.devices, item => item.deviceId), ['101', '105']);
  assert.ok(result.devices.every(item => item.base === 'SBC'));
});
console.log(assertions + ' Headwind adapter and API authorization checks passed.');
