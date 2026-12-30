// Card da Gestão de celulares (30/12/2026): phones.list leva, por aparelho, os MESMOS alertas do IAgo
// (AgentDomain.phoneAlerts com os limites do agentConfig_). O card escolhe o texto; a regra fica no servidor.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const { fixture } = require('./phones-lifecycle-api.test.cjs');
const copy = value => JSON.parse(JSON.stringify(value));
const DAY = 86400000;

function setup(options = {}) {
  const f = fixture(), ctx = f.ctx, errors = [];
  // Aparelho 1 (Mooca) sumiu há 10 dias; o 3 (SBC) tem o MESMO serial: duplicado entre bases.
  f.raw[0].lastUpdate = Date.now() - 10 * DAY; f.raw[0].battery = 60;
  f.raw.push({ id: '3', number: 'Outro SBC', serial: 'SERIAL-1', description: '', base: 'SBC', lastUpdate: Date.now() - 60000 });
  if (options.agent !== false) for (const name of ['AgentDomain', 'AgentStorage', 'AgentApi']) vm.runInContext(fs.readFileSync('backend/presence/' + name + '.gs', 'utf8'), ctx, { filename: name + '.gs' });
  const properties = { ...(options.properties || {}) };
  ctx.P_ = () => ({ getProperty: key => Object.prototype.hasOwnProperty.call(properties, key) ? properties[key] : null });
  ctx.console = { log() {}, error: text => errors.push(String(text)) };
  const codes = (list, id) => (list.devices.find(d => d.deviceId === id).alerts || []).map(a => a.code).sort();
  // Respostas copiadas para este contexto: arrays do vm têm outro protótipo e o deepStrictEqual recusa.
  return { ...f, ctx, errors, codes, list: token => copy(f.list(token)) };
}
let count = 0;
function test(name, work) { work(); count++; console.log('PASS', name); }

test('without the IAgo module the list still works and carries no alerts (the card does not invent them)', () => {
  const f = setup({ agent: false });
  const list = f.list();
  assert.ok(list.devices.length > 0);
  assert.ok(list.devices.every(d => !('alerts' in d)), 'no alerts key when the rules are not loaded');
});

test('every visible phone carries its IAgo alerts, without evidence or other people data', () => {
  const f = setup();
  const list = f.list();
  assert.deepEqual(f.codes(list, '1'), ['duplicate_hardware', 'inactive']);
  assert.ok(list.devices.every(d => Array.isArray(d.alerts)), 'a phone without problems gets an empty list, not undefined');
  assert.deepEqual(f.codes(list, '3'), ['duplicate_hardware', 'owner_missing']);
  for (const d of list.devices) for (const a of d.alerts) assert.deepEqual(Object.keys(a).sort(), ['action', 'code', 'detail', 'severity']);
});

// 30/12/2026: o celular da outra base vem só leitura (sem posição); o alerta do celular do líder segue igual.
test('a leader sees the duplicate found in another base, and the other base phone only read-only', () => {
  const f = setup();
  const list = f.list('leader');
  assert.deepEqual(list.devices.map(d => d.deviceId + ':' + !!d.readOnly), ['1:false', '3:true']);
  assert.equal(list.devices[1].lat, undefined);
  assert.deepEqual(f.codes(list, '1'), ['duplicate_hardware', 'inactive']);
  assert.ok(!JSON.stringify(list.devices[0].alerts).includes('SBC'), 'the alert text does not reveal the other base');
});

test('the card alerts are exactly what the IAgo raises for the same phones', () => {
  const f = setup();
  const list = f.list(), iago = copy(f.ctx.agentPhoneAlertsNow_(f.ctx.phonesServices_()));
  const fromList = list.devices.flatMap(d => d.alerts.map(a => d.deviceId + ':' + a.code + ':' + a.severity)).sort();
  const fromIago = iago.alerts.map(a => a.entityId + ':' + a.code + ':' + a.severity).sort();
  assert.deepEqual(fromList, fromIago);
});

test('the IAgo alert settings change the card too (one rule, one place)', () => {
  const f = setup({ properties: { AGENT_ALERT_SETTINGS: JSON.stringify({ inactiveDays: 20, longInactiveDays: 40 }) } });
  assert.deepEqual(f.codes(f.list(), '1'), ['duplicate_hardware', 'offline'], '10 days is only "offline" when inactive starts at 20');
});

test('unreadable settings are logged and the default limits are used', () => {
  const f = setup({ properties: { AGENT_ALERT_SETTINGS: '{quebrado' } });
  assert.deepEqual(f.codes(f.list(), '1'), ['duplicate_hardware', 'inactive']);
  assert.match(f.errors.join('\n'), /limites do IAgo ilegíveis/);
});

console.log(count + ' cenários dos alertas no card passaram.');
