// Read-only RDR summary (backend/presence/RdrDesvios.gs, 29/12/2026).
// The numbers of the coordinator's RDR must be the numbers people see on the screens:
//  - phones "a recolher" / "atrasados": the board code of assets/js/phones.js runs on the same
//    phones.list answer the route counts (same fixture, real dispatcher);
//  - open NCs: the allOpenNCs code of the deployed carrinhos app (local/carrinhos-remote) runs on
//    the same rows;
//  - registration divergences: every code AgentDomain.phoneAlerts can emit is classified.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const { fixture } = require('./phones-lifecycle-api.test.cjs');
const copy = value => JSON.parse(JSON.stringify(value));
const KEY = 'chave-de-teste-nao-real-0123456789abcdef';

// Text between two anchors; a missing anchor fails loudly instead of testing nothing.
function between(text, start, end, label) {
  const a = text.indexOf(start); assert.ok(a >= 0, label + ': início não encontrado');
  const b = text.indexOf(end, a + start.length); assert.ok(b > a, label + ': fim não encontrado');
  return text.slice(a, b);
}
// The phones screen board (lifeStage + tile counting), as it is in phones.js.
const phonesJs = fs.readFileSync('assets/js/phones.js', 'utf8');
const lifeStageSrc = between(phonesJs, 'function lifeStage(item) {', 'const canApprove', 'phones.js lifeStage');
const tilesSrc = between(phonesJs, 'const tiles = bases.map(base => {', '\n    const nobody', 'phones.js tiles');
const boardOf = vm.runInNewContext('(function(state, bases){' + lifeStageSrc + tilesSrc + 'return tiles;})');
function screenBoard(list) {
  const out = {};
  boardOf(copy(list), list.bases).forEach(tile => { out[tile.base] = { recolher: tile.collect, atrasados: tile.late }; });
  return out;
}
// The carrinhos app NC count, as deployed (snapshot pulled by local/pull-carrinhos.mjs).
const carrinhos = JSON.parse(fs.readFileSync('local/carrinhos-remote/content.json', 'utf8')).files.find(file => file.name === 'Código').source;
const normCartSrc = between(carrinhos, 'function normCart_(nome) {', '// Forma canônica pra GRAVAR', 'carrinhos normCart_');
const allOpenSrc = between(carrinhos, "if (action === 'allOpenNCs') {", '// Lista NCs abertas pra um carrinho', 'carrinhos allOpenNCs');
const allOpenNCs = vm.runInNewContext('(function(action, getSheet, ensureNCColumns, out, callback){' + normCartSrc + allOpenSrc + '})');

function setup(options = {}) {
  const f = fixture(options), ctx = f.ctx;
  for (const name of ['AgentDomain', 'AgentStorage', 'AgentApi', 'RdrDesvios']) vm.runInContext(fs.readFileSync('backend/presence/' + name + '.gs', 'utf8'), ctx, { filename: name + '.gs' });
  const properties = { RDR_DESVIOS_KEY: KEY, ...(options.properties || {}) };
  ctx.P_ = () => ({ getProperty: key => Object.prototype.hasOwnProperty.call(properties, key) ? properties[key] : null });
  const sheets = { Nao_Conformidades: copy(options.ncs || []), Carrinhos: copy(options.carts || []) };
  const sheet = name => sheets[name] && { getLastRow: () => sheets[name].length + 1, getRange: (row, col, count, width) => ({ getValues: () => copy(sheets[name].slice(row - 2, row - 2 + count)).map(r => r.slice(col - 1, col - 1 + width)) }) };
  ctx.SpreadsheetApp = { flush() {}, openById: () => ({ getSheetByName: sheet }) };
  const errors = []; ctx.console = { log() {}, error: text => errors.push(String(text)) };
  const route = (...given) => copy(ctx.rdrDesviosDispatch_({ _action: 'rdr.desvios', key: given.length ? given[0] : KEY }));
  return { ...f, ctx, sheets, sheet, errors, properties, route };
}
let count = 0;
function test(name, work) { work(); count++; console.log('PASS', name); }
const dismissed = { 'pessoa.demo@vammo.com': '2026-12-18' };

test('without the script property the route answers NOT_CONFIGURED and reads nothing', () => {
  const f = setup({ properties: { RDR_DESVIOS_KEY: null } });
  f.ctx.phonesServices_ = () => { throw new Error('must not read phones'); };
  const r = f.route(); assert.equal(r.ok, false); assert.equal(r.error.code, 'NOT_CONFIGURED');
});
test('a short key in the property is treated as not configured', () => {
  const f = setup({ properties: { RDR_DESVIOS_KEY: 'curta' } });
  assert.equal(f.route('curta').error.code, 'NOT_CONFIGURED');
});
test('a wrong or empty key is refused before any reading', () => {
  const f = setup();
  f.ctx.phonesServices_ = () => { throw new Error('must not read phones'); };
  f.ctx.agentReadOpenNCs_ = () => { throw new Error('must not read NCs'); };
  for (const key of ['', KEY.slice(0, -1) + 'x', KEY + 'x', undefined]) assert.equal(f.route(key).error.code, 'AUTH_REQUIRED');
});
test('a dismissed owner counts on the route exactly as on the phones board (late)', () => {
  const f = setup({ terminated: dismissed });
  const r = f.route(); assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.celulares.porBase, screenBoard(f.list()));
  assert.deepEqual(r.celulares.porBase.Mooca, { recolher: 1, atrasados: 1 });
  assert.deepEqual(r.celulares.desligamentos, { checkedAt: '2026-12-22T09:00:00.000Z', stale: false, error: '', incomplete: false });
});
test('within the 48 hours the phone is to collect but not late, on both', () => {
  const f = setup({ terminated: { 'pessoa.demo@vammo.com': '2026-12-21' } });
  const r = f.route(); assert.deepEqual(r.celulares.porBase, screenBoard(f.list()));
  assert.deepEqual(r.celulares.porBase.Mooca, { recolher: 1, atrasados: 0 });
});
test('a phone already collected or reported damaged leaves "a recolher" on both', () => {
  const collected = setup({ terminated: dismissed });
  const done = collected.execute({ kind: 'collect', deviceId: '1', expectedDeviceVersion: 0, expectedSerial: 'SERIAL-1', expectedOwnerEmail: 'pessoa.demo@vammo.com', physicalConfirmed: true });
  assert.equal(done.ok, true, JSON.stringify(done));
  assert.deepEqual(collected.route().celulares.porBase, screenBoard(collected.list()));
  assert.equal(collected.route().celulares.porBase.Mooca.recolher, 0);
  const damaged = setup({ terminated: dismissed }); damaged.report();
  assert.deepEqual(damaged.route().celulares.porBase, screenBoard(damaged.list()));
  assert.equal(damaged.route().celulares.porBase.Mooca.recolher, 0);
});
test('a failed dismissal register is reported with its age, never as a clean zero', () => {
  const f = setup({ terminated: dismissed }); f.setRegister({ stale: true, error: 'HTTP 500' });
  const r = f.route(); assert.equal(r.celulares.desligamentos.stale, true); assert.equal(r.celulares.desligamentos.error, 'HTTP 500');
});
test('the board counting itself matches on a mixed device list', () => {
  const f = setup(), bases = ['Mooca', 'SBC'];
  const late = { terminatedAt: '2026-12-18', deadline: '2026-12-20', overdue: true, daysLate: 2 }, onTime = { ...late, overdue: false, daysLate: 0 };
  const devices = [
    { deviceId: 'a', base: 'Mooca', offboarding: late, lifecycle: null },
    { deviceId: 'b', base: 'Mooca', offboarding: onTime, lifecycle: { status: 'normal' } },
    { deviceId: 'c', base: 'Mooca', offboarding: late, lifecycle: { status: 'damaged', incident: { approval: 'pending' } } },
    { deviceId: 'd', base: 'Mooca', offboarding: late, registrationCandidateFor: 'x' },
    { deviceId: 'e', base: 'SBC', offboarding: late },
    { deviceId: 'f', base: 'SBC', lifecycle: { status: 'offboarding' } },
    { deviceId: 'g', base: 'Osasco', offboarding: late }];
  const mine = copy(f.ctx.rdrDesviosPhones_(devices, bases));
  assert.deepEqual(mine, screenBoard({ devices, bases }));
  assert.deepEqual(mine, { Mooca: { recolher: 2, atrasados: 1 }, SBC: { recolher: 1, atrasados: 1 } });
});
// NC rows: A recId, B ferramenta, C motivo, D carrinho, E mecânico, F -, G ts, H reposta_ts, I -.
const ts = new Date('2026-12-20T12:00:00Z');
const ncs = [
  ['r1', 'Soquete 10mm', 'faltando', 'MC 01', 'Mecânico A', '', ts, '', ''],
  ['r2', 'Soquete 10mm', 'faltando', 'mc01', 'Mecânico B', '', ts, '', ''],
  ['r3', 'Chave Philips', 'quebrado', 'MC 01', 'Mecânico A', '', ts, '', ''],
  ['r4', 'Marreta 1kg', 'faltando', 'MC 02', 'Mecânico C', '', ts, ts, ''],
  ['r5', 'Marreta 1kg', 'faltando', '0C 3', 'Mecânico D', '', ts, '', ''],
  ['r6', 'Catraca', 'faltando', 'MC 05', 'Mecânico E', '', ts, '', ''],
  ['r7', 'Catraca', 'faltando', 'R22', 'Mecânico F', '', ts, '', ''],
  ['r8', '', 'faltando', 'MC 03', 'Mecânico G', '', ts, '', '']];
const carts = [['MC 05', 'SBC'], ['OC 03', 'Osasco']];
const BASES5 = ['Mooca', 'Osasco', 'SBC', 'São Mateus', 'Campinas'];
test('open NCs per base: carts and NCs, deduplicated as the carrinhos app, closed and incomplete rows out', () => {
  const f = setup({ ncs, carts }); f.ctx.PHONES_BASES = BASES5;
  const r = f.route(); assert.equal(r.ok, true);
  assert.deepEqual(r.ncs.porBase, { Mooca: { carrinhos: 1, ncs: 2 }, Osasco: { carrinhos: 1, ncs: 1 }, SBC: { carrinhos: 1, ncs: 1 }, 'São Mateus': { carrinhos: 0, ncs: 0 }, Campinas: { carrinhos: 0, ncs: 0 } });
  assert.equal(r.ncs.semBase, 1, 'R22 has no base and must stay visible');
  const app = allOpenNCs('allOpenNCs', () => ({ getSheetByName: f.sheet }), () => {}, value => value);
  assert.equal(r.ncs.total, app.count, 'the RDR total must be the carrinhos app total');
});
test('a failing NC source is reported alone; the phones part still answers', () => {
  const f = setup({ terminated: dismissed });
  f.ctx.agentReadOpenNCs_ = () => { throw new Error('Exception: Service Spreadsheets failed\nstack'); };
  const r = f.route(); assert.equal(r.ok, true);
  assert.equal(r.ncs.erro.code, 'SERVICE_UNAVAILABLE'); assert.equal(r.ncs.porBase, undefined);
  assert.equal(r.celulares.porBase.Mooca.recolher, 1);
  assert.ok(f.errors.some(line => line.includes('Service Spreadsheets failed') && !line.includes('stack')), 'the provider error is logged, first line only');
});
// Registration divergences: the IAgo rule, counted now, only registration codes.
const agentSrc = fs.readFileSync('backend/presence/AgentDomain.gs', 'utf8');
const emitted = [...new Set([...between(agentSrc, 'function phoneAlerts(', 'function observation(', 'AgentDomain phoneAlerts').matchAll(/add\('([a-z_]+)'/g)].map(m => m[1]))].sort();
const OUT = ['multiple_devices', 'offline', 'inactive', 'never_seen', 'battery', 'battery_before_offline', 'clock_invalid'];
test('every phone alert code is either a registration divergence or deliberately out', () => {
  const f = setup(), inside = copy(f.ctx.RDR_DESVIOS_CADASTRO);
  assert.deepEqual([...inside, ...OUT].sort(), emitted, 'a new IAgo code needs a decision: registration (counts on the RDR) or out');
  assert.deepEqual(inside.filter(code => OUT.includes(code)), []);
});
test('registration counts per base: distinct phones, alerts and codes; no base goes to semBase', () => {
  const f = setup(), alerts = [
    { entityId: '1', base: 'Mooca', code: 'owner_conflict' }, { entityId: '1', base: 'Mooca', code: 'team_conflict' },
    { entityId: '2', base: 'Mooca', code: 'offline' }, { entityId: '3', base: 'Mooca', code: 'multiple_devices' },
    { entityId: '4', base: 'SBC', code: 'duplicate_hardware' }, { entityId: '5', base: '', code: 'team_missing' }];
  const r = copy(f.ctx.rdrDesviosCadastro_(alerts, ['Mooca', 'SBC']));
  assert.deepEqual(r.porBase.Mooca, { celulares: 1, avisos: 2, porCodigo: { owner_conflict: 1, team_conflict: 1 } });
  assert.deepEqual(r.porBase.SBC, { celulares: 1, avisos: 1, porCodigo: { duplicate_hardware: 1 } });
  assert.deepEqual(r.semBase, { celulares: 1, avisos: 1, porCodigo: { team_missing: 1 } });
});
test('the route counts what the IAgo lists for every base, and writes nothing', () => {
  const f = setup(); f.raw[0].description = 'fora.do.cadastro@vammo.com';
  f.ctx.agentSyncAlerts_ = () => { throw new Error('the RDR route must not write Agente_Alertas'); };
  const r = f.route(); assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(r.cadastro.calculadoEm); assert.equal(r.cadastro.erro, undefined);
  // The IAgo investigation of a central actor, on the same fixture (its write is muted here).
  f.ctx.agentSyncAlerts_ = () => {};
  const iago = f.ctx.agentInvestigatePhones_({ sub: 'c', email: 'c@vammo.com', central: true, bases: ['Mooca', 'SBC'] }, '').alerts
    .filter(alert => f.ctx.RDR_DESVIOS_CADASTRO.includes(alert.code));
  const expected = {};
  for (const alert of iago) { const slot = ['Mooca', 'SBC'].includes(alert.base) ? alert.base : ''; expected[slot] = (expected[slot] || 0) + 1; }
  const got = {};
  for (const [base, value] of Object.entries(r.cadastro.porBase)) if (value.avisos) got[base] = value.avisos;
  if (r.cadastro.semBase.avisos) got[''] = r.cadastro.semBase.avisos;
  assert.deepEqual(got, expected); assert.ok(iago.length > 0, 'the fixture must produce a registration divergence');
});
test('the answer carries counts only: no e-mail, name, serial or cart id', () => {
  const f = setup({ terminated: dismissed, ncs, carts }); f.ctx.PHONES_BASES = ['Mooca', 'SBC'];
  const text = JSON.stringify(f.route());
  for (const secret of ['@', 'Pessoa', 'SERIAL', 'Mecânico', 'MC 01', 'Soquete']) assert.ok(!text.includes(secret), 'leaked: ' + secret);
});
// ---- Day-by-day movement (29/12/2026). Fixed days on the unit tests; the dispatch tests take "today" from the
// same clock the route uses (never a fixed date against Date.now()).
const DIAS = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'];
const dayOf = (mov, base, dia) => mov.porBase[base][mov.dias.indexOf(dia)];
const nonZero = (mov, fields) => {
  const out = {};
  for (const [base, serie] of Object.entries(mov.porBase)) for (const d of serie) if (fields.some(k => d[k])) out[base + ' ' + d.dia] = fields.map(k => d[k]).join('/');
  return out;
};
test('the movement days are the last 8 days of São Paulo, 02:30 UTC is still the day before', () => {
  const f = setup();
  assert.deepEqual(copy(f.ctx.rdrDesviosDias_(Date.parse('2026-12-29T02:30:00Z'))), DIAS);
  assert.equal(f.ctx.rdrDesviosDias_(Date.parse('2026-12-29T03:00:00Z')).slice(-1)[0], '2026-12-29');
  assert.equal(f.ctx.rdrDesviosDia_(NaN), '');
});
// NC rows for the movement: one NC = cart + tool between two resolutions.
const mov = [
  ['m1', 'Soquete 10mm', 'faltando', 'MC 01', 'A', '', '2026-12-27T13:00:00.000Z', '', ''],
  ['m2', 'Soquete 10mm', 'faltando', 'mc01', 'B', '', '2026-12-28T13:00:00.000Z', '', ''],
  ['m3', 'Chave Philips', 'quebrado', 'MC 01', 'A', '', '2026-12-26T12:00:00.000Z', '2026-12-28T01:00:00.000Z', 'Sup'],
  ['m4', 'Marreta 1kg', 'faltando', 'MC 02', 'C', '', '2026-12-22T12:00:00.000Z', '2026-12-23T15:00:00.000Z', 'Sup'],
  ['m5', 'Marreta 1kg', 'faltando', 'MC 02', 'D', '', '2026-12-22T18:00:00.000Z', '2026-12-23T15:00:00.000Z', 'Sup'],
  ['m6', 'Marreta 1kg', 'faltando', 'MC 02', 'C', '', '2026-12-24T12:00:00.000Z', '', ''],
  ['m7', 'Catraca', 'faltando', 'MC 05', 'E', '', '2026-12-28T02:59:00.000Z', '', ''],
  ['m8', 'Torquímetro', 'faltando', 'MC 01', 'A', '', '2026-12-10T12:00:00.000Z', '2026-12-25T12:00:00.000Z', 'Sup'],
  ['m9', 'Alicate', 'faltando', 'MC 01', 'A', '', 'ontem', '', ''],
  ['m10', 'Alicate', 'faltando', 'MC 02', 'A', '', '2026-12-25T12:00:00.000Z', 'feito', 'Sup'],
  ['m11', 'Catraca', 'faltando', 'R22', 'F', '', '2026-12-27T12:00:00.000Z', '', ''],
  ['m12', '', 'faltando', 'MC 01', 'G', '', '2026-12-27T12:00:00.000Z', '', '']];
const baseOfCart = cart => ({ 'MC 05': 'SBC', R22: '' })[cart] ?? (cart.startsWith('MC') ? 'Mooca' : '');
test('NC movement: opened on the day of the earliest row, resolved on the Reposta_TS day, by São Paulo day', () => {
  const f = setup(), r = copy(f.ctx.rdrDesviosMovNcs_(copy(mov), baseOfCart, ['Mooca', 'SBC'], DIAS));
  assert.deepEqual(r.dias, DIAS);
  assert.deepEqual(nonZero(r, ['abertas', 'resolvidas']), {
    'Mooca 2026-12-22': '1/0', // Marreta: two rows, one NC
    'Mooca 2026-12-23': '0/1', // ...resolved once (same Reposta_TS on both rows)
    'Mooca 2026-12-24': '1/0', // Marreta opened again: a new NC
    'Mooca 2026-12-25': '1/1', // Alicate MC 02 (resolution date unreadable) / Torquímetro opened before the window
    'Mooca 2026-12-26': '1/0', // Chave
    'Mooca 2026-12-27': '1/1', // Soquete (earliest of its two rows) / Chave resolved 22h of São Paulo
    'SBC 2026-12-27': '1/0' });  // Catraca 23h59 of São Paulo
  assert.equal(r.semData, 2, 'an unreadable date is counted apart, never on a day');
  assert.equal(r.semBase, 1, 'R22 has no base');
});
test('NC movement and open NCs agree: inside the window, opened minus resolved = open NCs of the IAgo', () => {
  const f = setup(), inside = copy(mov).filter(row => !['m8', 'm9', 'm10', 'm11'].includes(row[0]));
  const r = copy(f.ctx.rdrDesviosMovNcs_(inside, baseOfCart, ['Mooca', 'SBC'], DIAS));
  let opened = 0, resolved = 0;
  for (const serie of Object.values(r.porBase)) for (const d of serie) { opened += d.abertas; resolved += d.resolvidas; }
  const book = { getSheetByName: name => name === 'Nao_Conformidades' && { getLastRow: () => inside.length + 1, getRange: () => ({ getValues: () => copy(inside) }) } };
  assert.equal(opened - resolved, f.ctx.agentReadOpenNCs_(book).length);
  assert.equal(opened - resolved, 3);
});
test('the route gives the NC movement with the same base as the open NCs (Carrinhos sheet first)', () => {
  const f = setup({ ncs, carts }); f.ctx.PHONES_BASES = BASES5;
  const dias = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'];
  f.ctx.rdrDesviosDias_ = () => dias;
  const r = f.route(), m = r.ncs.movimento; assert.equal(r.ok, true); assert.equal(m.erro, undefined, JSON.stringify(m));
  assert.deepEqual(nonZero(m, ['abertas', 'resolvidas']), { 'Mooca 2026-12-20': '3/1', 'Osasco 2026-12-20': '1/0', 'SBC 2026-12-20': '1/0' });
  assert.equal(m.semBase, r.ncs.semBase); assert.equal(m.semData, 0);
  for (const base of BASES5) {
    const s = m.porBase[base].reduce((sum, d) => sum + d.abertas - d.resolvidas, 0);
    assert.equal(s, r.ncs.porBase[base].ncs, base + ': opened minus resolved must be the open NCs');
  }
});
test('phones movement: dismissed on the day of the register date, collected on the day of the case; canceled out', () => {
  const f = setup(), off = terminatedAt => ({ terminatedAt, deadline: '', overdue: false, daysLate: 0 });
  const devices = [
    { deviceId: 'a', base: 'Mooca', offboarding: off('2026-12-27'), lifecycle: { status: 'normal' } },
    { deviceId: 'b', base: 'Mooca', offboarding: off('2026-12-27'), registrationCandidateFor: 'x' },
    { deviceId: 'c', base: 'Mooca', offboarding: off('2026-12-27'), lifecycle: { status: 'offboarding' } },
    { deviceId: 'd', base: 'Mooca', offboarding: off('2026-12-01'), lifecycle: null },
    { deviceId: 'e', base: 'Fora', offboarding: off('2026-12-27') }];
  const cases = [
    { id: 'DS-1', type: 'offboarding', base: 'Mooca', terminatedAt: '2026-12-26', reportedAt: '2026-12-28T01:30:00.000Z', status: 'open' },
    { id: 'DS-2', type: 'offboarding', base: 'Mooca', terminatedAt: '2026-12-26', reportedAt: '2026-12-26T15:00:00.000Z', status: 'canceled' },
    { id: 'AV-3', base: 'Mooca', reportedAt: '2026-12-26T15:00:00.000Z', status: 'open' },
    { id: 'DS-4', type: 'offboarding', base: 'Mooca', terminatedAt: '', reportedAt: '2026-12-25T15:00:00.000Z', status: 'closed' },
    { id: 'DS-5', type: 'offboarding', base: 'SBC', terminatedAt: '2026-12-10', reportedAt: '2026-12-22T15:00:00.000Z', status: 'retired' },
    { id: 'DS-6', type: 'offboarding', base: 'Fora', terminatedAt: '2026-12-26', reportedAt: '2026-12-26T15:00:00.000Z', status: 'open' }];
  const r = copy(f.ctx.rdrDesviosMovPhones_(devices, cases, ['Mooca', 'SBC'], DIAS));
  assert.deepEqual(nonZero(r, ['desligados', 'recolhidos']), {
    'Mooca 2026-12-25': '0/1', // collected without a register date (manual)
    'Mooca 2026-12-26': '1/0', // DS-1 dismissed
    'Mooca 2026-12-27': '1/1', // phone a still to collect / DS-1 collected 22h30 of São Paulo
    'SBC 2026-12-22': '0/1' });
});
test('the route gives the phones movement: dismissed today, then collected today, counted once each', () => {
  const f = setup(), today = f.ctx.rdrDesviosDia_(Date.now());
  f.setTerminated({ 'pessoa.demo@vammo.com': today }); f.ctx.phonesToday_ = () => today;
  const before = f.route().celulares.movimento; assert.equal(before.erro, undefined, JSON.stringify(before));
  assert.equal(before.dias.slice(-1)[0], today);
  assert.deepEqual(dayOf(before, 'Mooca', today), { dia: today, desligados: 1, recolhidos: 0 });
  const done = f.execute({ kind: 'collect', deviceId: '1', expectedDeviceVersion: 0, expectedSerial: 'SERIAL-1', expectedOwnerEmail: 'pessoa.demo@vammo.com', physicalConfirmed: true });
  assert.equal(done.ok, true, JSON.stringify(done));
  const after = f.route().celulares;
  assert.equal(after.porBase.Mooca.recolher, 0);
  assert.deepEqual(dayOf(after.movimento, 'Mooca', today), { dia: today, desligados: 1, recolhidos: 1 });
  const text = JSON.stringify(after);
  for (const secret of ['@', 'SERIAL', 'DS-', 'Quebrado']) assert.ok(!text.includes(secret), 'leaked: ' + secret);
});
test('a failing movement is reported alone: the counts of NCs and phones still answer', () => {
  const f = setup({ terminated: dismissed, ncs, carts });
  f.ctx.rdrDesviosMovNcs_ = () => { throw new Error('Exception: Service Spreadsheets failed\nstack'); };
  f.ctx.rdrDesviosCases_ = () => { throw new Error('Exception: journal\nstack'); };
  const r = f.route(); assert.equal(r.ok, true);
  assert.equal(r.ncs.movimento.erro.code, 'SERVICE_UNAVAILABLE'); assert.ok(r.ncs.porBase.Mooca.ncs > 0);
  assert.equal(r.celulares.movimento.erro.code, 'SERVICE_UNAVAILABLE'); assert.equal(r.celulares.porBase.Mooca.recolher, 1);
  assert.ok(f.errors.some(line => line.includes('movimento das NCs') && line.includes('Service Spreadsheets failed') && !line.includes('stack')));
  assert.ok(f.errors.some(line => line.includes('movimento dos celulares') && line.includes('journal')));
});
test('doPost routes rdr.desvios to the summary', () => {
  const code = fs.readFileSync('backend/presence/Code.gs', 'utf8');
  assert.match(between(code, 'function doPost(e) {', "data._action === 'perfisSet'", 'Code.gs doPost'), /_action === 'rdr\.desvios'\) return out_\(rdrDesviosDispatch_\(data\), ''\)/);
});
console.log(count + ' RDR summary checks passed.');
