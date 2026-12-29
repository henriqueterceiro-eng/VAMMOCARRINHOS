// Offboarding and enrolment adapters: pure rules, the Metabase register read and the Headwind QR.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const copy = value => JSON.parse(JSON.stringify(value));
function load() {
  const errors = [], memory = new Map(), calls = [];
  const ctx = vm.createContext({ console: { log() {}, error: text => errors.push(String(text)) }, Date, Math, Number, JSON, Object, Array, String, RegExp });
  for (const name of ['PhonesDomain', 'PhonesAdapters', 'PhonesOffboarding']) vm.runInContext(fs.readFileSync('backend/presence/' + name + '.gs', 'utf8'), ctx, { filename: name + '.gs' });
  const properties = { METABASE_API_KEY: 'test-key-not-real' };
  ctx.P_ = () => ({ getProperty: key => properties[key] || null });
  ctx.MB_URL = 'https://metabase.invalid'; ctx.MB_DB_ID = 137;
  ctx.cfg_ = () => ({ url: 'https://mdm.invalid' });
  ctx.CacheService = { getScriptCache: () => ({ get: key => memory.has(key) ? memory.get(key) : null, put: (key, value) => memory.set(key, value), remove: key => memory.delete(key) }) };
  ctx.Utilities = { formatDate: () => '2026-12-22', base64Encode: bytes => Buffer.from(bytes).toString('base64') };
  let reply = { code: 202, body: { status: 'completed', data: { rows: [['Pessoa.Demo@vammo.com', '2026-12-18']] } } };
  ctx.UrlFetchApp = { fetch: (url, options) => {
    calls.push({ url, options });
    if (url.indexOf('/rest/public/qr/') >= 0) return { getResponseCode: () => reply.qrCode || 200, getBlob: () => ({ getContentType: () => reply.qrType || 'image/png', getBytes: () => [1, 2, 3] }) };
    if (reply.throws) throw new Error(reply.throws);
    return { getResponseCode: () => reply.code, getContentText: () => typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body) };
  } };
  return { ctx, errors, memory, calls, properties, setReply: value => reply = value };
}
let count = 0;
function test(name, work) { work(load()); count++; console.log('PASS', name); }

test('the register keeps only company e-mails with a real past termination date', ({ ctx }) => {
  const map = ctx.PhonesOffboarding.parse([['A@Vammo.com ', '2026-12-18'], ['b@gmail.com', '2026-12-18'], ['c@vammo.com', '1970-01-01'], ['d@vammo.com', '2027-01-02'], ['e@vammo.com', 'sem data'], ['a@vammo.com', '2026-11-01'], ['f@vammo.com', '2026-12-22 00:00:00']], '2026-12-22');
  assert.deepEqual(copy(map), { 'a@vammo.com': '2026-12-18', 'f@vammo.com': '2026-12-22' });
});
test('the collection deadline is 48 hours, across months, with whole days late', ({ ctx }) => {
  const flag = ctx.PhonesOffboarding.flag;
  assert.deepEqual(copy(flag('2026-12-22', '2026-12-22')), { terminatedAt: '2026-12-22', deadline: '2026-12-24', overdue: false, daysLate: 0 });
  assert.deepEqual(copy(flag('2026-11-29', '2026-12-02')), { terminatedAt: '2026-11-29', deadline: '2026-12-01', overdue: true, daysLate: 1 });
  assert.equal(flag('2026-12-20', '2026-12-22').overdue, false, 'the deadline day itself is still on time');
});
test('new stock names never repeat a current or previous name, in any capitalisation', ({ ctx }) => {
  const next = ctx.PhonesOffboarding.nextNumber;
  assert.equal(next('Mooca', []), 'Reserva Mooca 1');
  assert.equal(next('Mooca', [{ number: 'reserva mooca 3' }, { number: 'João', oldNumber: 'Reserva Mooca 7' }, { number: 'Reserva SBC 9' }]), 'Reserva Mooca 8');
  assert.equal(next('SBC', [{ number: 'Reserva SBC 1' }, { number: 'Reserva SBC x' }]), 'Reserva SBC 2');
});
test('the Headwind configuration name maps to its base, including the São Bernardo alias', ({ ctx }) => {
  const bases = ['Mooca', 'SBC', 'Campinas'];
  assert.equal(ctx.PhonesOffboarding.baseOfConfig('Mecânicos - Mooca', bases), 'Mooca');
  assert.equal(ctx.PhonesOffboarding.baseOfConfig('  MECANICOS - SÃO BERNARDO ', bases), 'SBC');
  assert.equal(ctx.PhonesOffboarding.baseOfConfig('Padrão', bases), '');
});
test('the register is read once with the key from the script properties and cached for two hours', ({ ctx, calls }) => {
  const first = ctx.phonesTerminated_();
  assert.deepEqual(copy(first.map), { 'pessoa.demo@vammo.com': '2026-12-18' }); assert.equal(first.stale, undefined); assert.equal(first.incomplete, false);
  const sent = calls[0]; assert.equal(sent.url, 'https://metabase.invalid/api/dataset'); assert.equal(sent.options.headers['x-api-key'], 'test-key-not-real');
  const payload = JSON.parse(sent.options.payload); assert.equal(payload.database, 137); assert.match(payload.native.query, /argMax\(terminated_at, _peerdb_version\)/); assert.match(payload.native.query, /HAVING min\(term\) > toDate32\('2000-01-01'\)/);
  ctx.phonesTerminated_(); assert.equal(calls.length, 1, 'second call within two hours uses the cache');
});
test('without the key nothing is fetched and the list says the register is unavailable', ({ ctx, calls, properties, errors }) => {
  delete properties.METABASE_API_KEY; const r = ctx.phonesTerminated_();
  assert.equal(calls.length, 0); assert.equal(r.stale, true); assert.equal(r.checkedAt, ''); assert.match(r.error, /chave do Metabase/); assert.equal(errors.length, 1);
  assert.equal(ctx.phonesHealthTerminated_(), 'unavailable');
});
test('a provider failure keeps the last answer marked stale, logs the raw reason and waits before retrying', ({ ctx, calls, memory, errors, setReply }) => {
  ctx.phonesTerminated_(); const saved = JSON.parse(memory.get('phones_terminated_v1')); saved.checkedAt = new Date(Date.now() - 3 * 3600000).toISOString(); memory.set('phones_terminated_v1', JSON.stringify(saved));
  setReply({ code: 500, body: 'Internal error\nstack line' }); const r = ctx.phonesTerminated_();
  assert.equal(r.stale, true); assert.match(r.error, /HTTP 500: Internal error/); assert.equal(r.map['pessoa.demo@vammo.com'], '2026-12-18'); assert.match(errors[0], /^Desligamentos pelo Metabase: /); assert.doesNotMatch(errors[0], /stack line/);
  const before = calls.length; assert.equal(ctx.phonesTerminated_().stale, true); assert.equal(calls.length, before, 'no new request during the ten-minute wait');
  assert.equal(ctx.phonesHealthTerminated_(), 'stale');
});
test('a failure with nothing saved also waits ten minutes and keeps the raw reason', ({ ctx, calls, setReply }) => {
  setReply({ code: 503, body: 'Service unavailable\nstack line' }); const first = ctx.phonesTerminated_();
  assert.equal(first.checkedAt, ''); assert.match(first.error, /HTTP 503: Service unavailable/); assert.equal(calls.length, 1);
  const again = ctx.phonesTerminated_();
  assert.equal(calls.length, 1, 'no new request during the ten-minute wait'); assert.equal(again.checkedAt, ''); assert.equal(again.stale, true); assert.match(again.error, /HTTP 503: Service unavailable/);
  assert.equal(ctx.phonesHealthTerminated_(), 'unavailable'); assert.equal(calls.length, 1);
});
test('a failed query and a broken body are errors, never an empty register', ({ ctx, setReply }) => {
  setReply({ code: 202, body: { status: 'failed', error: 'Code: 47. Unknown identifier\nmore' } }); let r = ctx.phonesTerminated_();
  assert.equal(r.checkedAt, ''); assert.match(r.error, /Unknown identifier/); assert.doesNotMatch(r.error, /more/);
  const again = load(); again.setReply({ code: 200, body: 'not json' }); assert.match(again.ctx.phonesTerminated_().error, /resposta incompleta/);
  const third = load(); third.setReply({ throws: 'DNS error' }); assert.match(third.ctx.phonesTerminated_().error, /DNS error/);
});
test('near the 2,000-row cap the register is flagged incomplete and logged', ({ ctx, errors, setReply }) => {
  setReply({ code: 202, body: { status: 'completed', data: { rows: Array.from({ length: 1995 }, (_, i) => ['p' + i + '@vammo.com', '2026-12-01']) } } });
  const r = ctx.phonesTerminated_(); assert.equal(r.incomplete, true); assert.equal(r.rows, 1995); assert.match(errors[0], /teto de 2\.000/);
});
test('the activation QR is fetched by the server and returned as an image, never as a link with the key', ({ ctx, calls, setReply }) => {
  const qr = ctx.phonesMdmQr_('abcKEY123', 'Reserva Mooca 1');
  assert.equal(qr, 'data:image/png;base64,' + Buffer.from([1, 2, 3]).toString('base64'));
  assert.equal(calls[0].url, 'https://mdm.invalid/rest/public/qr/abcKEY123?size=320&deviceId=Reserva%20Mooca%201');
  assert.throws(() => ctx.phonesMdmQr_('bad key/../', 'x'), e => e.code === 'INVALID_CONFIGURATION');
  setReply({ qrType: 'text/html' }); assert.throws(() => ctx.phonesMdmQr_('abcKEY123', 'x'), e => e.code === 'MDM_UNAVAILABLE');
});
test('new registrations reject names Headwind cannot route', ({ ctx }) => {
  for (const bad of ['', 'a/b', 'a?b', 'x'.repeat(101)]) assert.throws(() => ctx.phonesMdmCreate_({ number: bad, configurationId: 7 }), e => e.code === 'INVALID_DEVICE_NAME');
});
// Recipients hired in the maintenance register (29/12/2026: a new hire was in mechanics and Maestro but not in the cart sheet).
const sheetDirectory = people => () => ({ people: people.map(p => Object.assign({}, p)), access: { 'lider.teste@vammo.com': ['Mooca'] }, admins: [], approvers: [] });
test('the register list keeps company e-mails once, with the name or the e-mail', ({ ctx }) => {
  const list = ctx.PhonesOffboarding.active([[' Novo.Mecanico@Vammo.com ', '  Novo   Mecanico '], ['novo.mecanico@vammo.com', 'Outro'], ['fora@gmail.com', 'Fora'], ['sem.nome@vammo.com', ''], [null, 'x']]);
  assert.deepEqual(copy(list), [{ email: 'novo.mecanico@vammo.com', name: 'Novo Mecanico' }, { email: 'sem.nome@vammo.com', name: 'sem.nome@vammo.com' }]);
});
test('the cart sheet keeps priority; the register fills a missing name and adds who is missing', ({ ctx }) => {
  const sheet = [{ email: 'a.teste@vammo.com', name: 'a.teste@vammo.com', base: '', active: true }, { email: 'b.teste@vammo.com', name: 'Nome Digitado', base: 'Mooca', active: true }, { email: 'c.teste@vammo.com', name: 'c.teste@vammo.com', base: '', active: false }];
  const merged = ctx.PhonesOffboarding.mergePeople(sheet, [{ email: 'a.teste@vammo.com', name: 'A Teste' }, { email: 'b.teste@vammo.com', name: 'B Mechanics' }, { email: 'c.teste@vammo.com', name: 'C Teste' }, { email: 'novo.mecanico@vammo.com', name: 'Novo Mecanico' }]);
  assert.deepEqual(copy(merged), [{ email: 'a.teste@vammo.com', name: 'A Teste', base: '', active: true }, { email: 'b.teste@vammo.com', name: 'Nome Digitado', base: 'Mooca', active: true },
    { email: 'c.teste@vammo.com', name: 'C Teste', base: '', active: false }, { email: 'novo.mecanico@vammo.com', name: 'Novo Mecanico', base: '', active: true, source: 'mechanics' }]);
  assert.equal(sheet[0].name, 'a.teste@vammo.com', 'the cached sheet directory is not changed');
});
test('the active query is the exact complement of the terminated one', ({ ctx }) => {
  assert.match(ctx.PHONES_ACTIVE_SQL, /HAVING min\(term\) <= toDate32\('2000-01-01'\) OR max\(term\) > today\(\)/);
  assert.match(ctx.PHONES_TERMINATED_SQL, /HAVING min\(term\) > toDate32\('2000-01-01'\) AND max\(term\) <= today\(\)/);
  for (const sql of [ctx.PHONES_ACTIVE_SQL, ctx.PHONES_TERMINATED_SQL]) assert.match(sql, /WHERE del = 0 AND endsWith\(email, '@vammo\.com'\)/);
});
test('a new hire in the register reaches the phones directory, read once an hour', ({ ctx, calls, memory, setReply }) => {
  ctx.phonesDirectory_ = sheetDirectory([{ email: 'a.teste@vammo.com', name: 'a.teste@vammo.com', base: '', active: true }]);
  setReply({ code: 202, body: { status: 'completed', data: { rows: [['novo.mecanico@vammo.com', 'Novo Mecanico'], ['a.teste@vammo.com', 'A Teste']] } } });
  const directory = ctx.phonesPeopleDirectory_();
  assert.deepEqual(Array.from(directory.people, p => p.email + '|' + p.name), ['a.teste@vammo.com|A Teste', 'novo.mecanico@vammo.com|Novo Mecanico']);
  assert.deepEqual(copy(directory.access), { 'lider.teste@vammo.com': ['Mooca'] }, 'access still comes only from the cart sheet');
  assert.match(JSON.parse(calls[0].options.payload).native.query, /argMax\(full_name, _peerdb_version\)/);
  ctx.phonesPeopleDirectory_(); assert.equal(calls.length, 1, 'second call within the hour uses the cache');
  const saved = JSON.parse(memory.get('phones_active_v1')); saved.checkedAt = new Date(Date.now() - 61 * 60000).toISOString(); memory.set('phones_active_v1', JSON.stringify(saved));
  ctx.phonesPeopleDirectory_(); assert.equal(calls.length, 2, 'after one hour the register is read again');
  assert.equal(ctx.phonesHealthActive_(), 'ok');
});
test('a register failure keeps the cart sheet working, logs the raw reason and waits ten minutes', ({ ctx, calls, errors, setReply }) => {
  ctx.phonesDirectory_ = sheetDirectory([{ email: 'a.teste@vammo.com', name: 'a.teste@vammo.com', base: '', active: true }]);
  setReply({ code: 500, body: 'Internal error\nstack line' });
  const directory = ctx.phonesPeopleDirectory_();
  assert.deepEqual(Array.from(directory.people, p => p.email), ['a.teste@vammo.com']); assert.equal(directory.register.stale, true); assert.match(directory.register.error, /HTTP 500: Internal error/);
  assert.match(errors[0], /^Ativos do mechanics pelo Metabase: O Metabase respondeu HTTP 500/);
  ctx.phonesPeopleDirectory_(); assert.equal(calls.length, 1, 'no new request during the ten-minute wait');
  assert.equal(ctx.phonesHealthActive_(), 'unavailable');
});
console.log(count + ' offboarding register, deadline, naming and activation scenarios passed.');
