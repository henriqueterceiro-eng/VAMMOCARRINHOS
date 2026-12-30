// Situação do card na Gestão de celulares (assets/js/phones-status.js, 30/12/2026).
// O card só traduz os alertas que o servidor manda (os mesmos do IAgo); nenhum limite mora no front.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const FILE = 'assets/js/phones-status.js', source = fs.readFileSync(FILE, 'utf8');
function load(code) { const ctx = vm.createContext({}); vm.runInContext(code, ctx, { filename: FILE }); return ctx.VammoPhoneStatus; }
const S = load(source), NOW = Date.UTC(2026, 11, 30, 15, 0, 0), DAY = 86400000;
const alert = (code, severity, action) => ({ code, severity: severity || 'warning', detail: 'detalhe', action: action || '' });
const phone = extra => Object.assign({ deviceId: '12', ownerEmail: 'pessoa.demo@vammo.com', base: 'Mooca', online: true, lastUpdate: NOW - 60000, battery: 70, syncStatus: 'confirmed', responsibilityStatus: 'assigned', alerts: [] }, extra);
const st = (item, ctx) => JSON.parse(JSON.stringify(S.status(item, Object.assign({ now: NOW }, ctx))));
let count = 0;
function test(name, work) { work(); count++; console.log('PASS', name); }

test('the front carries no time or battery limit of its own (one rule, in the server)', () => {
  assert.doesNotMatch(source, /offlineHours|inactiveDays|longInactiveDays|batteryLow|batteryCritical|86400000|3600000|864e5|36e5/);
  assert.doesNotMatch(source, /battery\s*[<>]=?\s*\d/, 'no battery threshold');
  assert.doesNotMatch(source, /lastUpdate\s*[<>]/, 'no comparison of the last connection with a limit');
  // A rule copied into the front fails here, in both directions:
  assert.throws(() => assert.doesNotMatch(source + "\nif (now - item.lastUpdate > 7 * 86400000) lost();", /86400000/));
});

test('a phone silent past the IAgo "inactive" limit reads as possibly lost, with Localizar first', () => {
  const r = st(phone({ online: false, lastUpdate: NOW - 12 * DAY, alerts: [alert('inactive')] }));
  assert.equal(r.key, 'lost'); assert.equal(r.tone, 'danger'); assert.equal(r.label, 'Pode estar perdido');
  assert.equal(r.note, 'Sem sinal há 12 dias.'); assert.equal(r.primary, 'map'); assert.ok(r.signalInNote);
});

test('offline only (the 24 h alert) is a warning, not a loss', () => {
  const r = st(phone({ online: false, lastUpdate: NOW - 2 * DAY, alerts: [alert('offline')] }));
  assert.equal(r.key, 'offline'); assert.equal(r.tone, 'warning'); assert.equal(r.note, 'Última conexão há 2 dias.');
});

test('never connected is a loss risk and asks the IAgo first', () => {
  const r = st(phone({ online: false, lastUpdate: 0, ownerEmail: '', alerts: [alert('never_seen'), alert('owner_missing')] }));
  assert.equal(r.label, 'Nunca conectou'); assert.equal(r.primary, 'help');
  assert.deepEqual(r.extras, [], '"Sem responsável" is already the owner line, no extra chip');
});

test('a dismissed owner to collect comes before the loss alarm and drops the owner chip', () => {
  const r = st(phone({ offboarding: { overdue: true }, alerts: [alert('owner_directory'), alert('inactive')] }), { stage: 'collect' });
  assert.equal(r.key, 'collect'); assert.equal(r.label, 'Recolher: prazo vencido');
  assert.deepEqual(r.extras, []);
});

test('a phone in repair is not called lost even when silent for days', () => {
  const r = st(phone({ online: false, lastUpdate: NOW - 12 * DAY, ownerEmail: '', lifecycle: { status: 'repair', custody: 'repair' }, alerts: [alert('inactive'), alert('owner_missing')] }));
  assert.equal(r.key, 'away'); assert.equal(r.label, 'Em conserto'); assert.equal(r.note, 'Aparelho na assistência.'); assert.deepEqual(r.extras, []);
});

test('damage waiting for approval: the approver gets the button, others get the wait', () => {
  const damaged = phone({ lifecycle: { status: 'damaged', custody: 'employee', incident: { approval: 'pending' } } });
  assert.equal(st(damaged, { stage: 'approval', canApprove: true }).primary, 'lifecycle');
  const other = st(damaged, { stage: 'approval', canApprove: false });
  assert.equal(other.primary, ''); assert.match(other.next, /Aguardando o coordenador/);
});

test('a registration divergence asks the IAgo and shows the server action as the next step', () => {
  const r = st(phone({ alerts: [alert('owner_directory', 'warning', 'Conferir cadastro, entrega ou necessidade de devolução.'), alert('team_conflict')] }));
  assert.equal(r.key, 'check'); assert.equal(r.label, 'Conferir responsável'); assert.equal(r.primary, 'help');
  assert.equal(r.next, 'Conferir cadastro, entrega ou necessidade de devolução.');
  assert.deepEqual(r.extras.map(e => e.text), ['Conferir equipe']);
});

test('the most serious divergence is the title', () => {
  assert.equal(st(phone({ alerts: [alert('team_missing'), alert('owner_conflict', 'critical')] })).label, 'Conferir responsável');
  assert.equal(st(phone({ alerts: [alert('team_missing'), alert('duplicate_hardware', 'critical')] })).label, 'Cadastro duplicado');
});

test('a healthy phone is "Em uso"; low battery colors the battery, it does not take the title', () => {
  const ok = st(phone());
  assert.equal(ok.key, 'ok'); assert.equal(ok.label, 'Em uso'); assert.equal(ok.note, 'Conectado agora'); assert.equal(ok.primary, '');
  const low = st(phone({ battery: 3, alerts: [alert('battery', 'critical')] }));
  assert.equal(low.key, 'ok'); assert.equal(low.batteryTone, 'danger'); assert.equal(low.batteryWord, 'acabando');
  const lowish = st(phone({ battery: 15, alerts: [alert('battery', 'warning')] }));
  assert.equal(lowish.batteryTone, 'warning'); assert.equal(lowish.batteryWord, 'baixa');
  assert.equal(ok.batteryWord, '', 'bateria sem aviso não ganha palavra');
});

test('silent after low battery says it may only be discharged', () => {
  const r = st(phone({ online: false, lastUpdate: NOW - 9 * DAY, battery: 4, alerts: [alert('inactive'), alert('battery_before_offline'), alert('multiple_devices', 'info')] }));
  assert.deepEqual(r.extras.map(e => e.text), ['Sumiu com 4% de bateria: pode só ter descarregado', 'O responsável tem outro celular']);
});

test('without alerts from the server (old answer) nothing is called lost', () => {
  const r = st(phone({ online: false, lastUpdate: NOW - 40 * DAY, alerts: undefined }));
  assert.equal(r.key, 'offline'); assert.equal(r.tone, 'neutral'); assert.equal(r.label, 'Sem conexão recente');
  assert.equal(st(phone({ alerts: undefined, syncStatus: 'conflict' })).label, 'Conferir responsável');
});

test('pending transfer, waiting return and available stock have their own words', () => {
  assert.equal(st(phone(), { pending: true }).label, 'Troca em conferência');
  assert.equal(st(phone({ responsibilityStatus: 'awaiting_return' })).label, 'Aguardando devolução');
  assert.equal(st(phone({ ownerEmail: '', responsibilityStatus: 'available', online: false, lastUpdate: NOW - 3 * 3600 * 1000 })).label, 'Disponível na base');
});

test('every status the card can show has a quick filter, and danger sorts first', () => {
  const keys = S.GROUPS.map(g => g.key);
  for (const key of ['lost', 'collect', 'offline', 'check', 'damage', 'away', 'ok']) assert.ok(keys.includes(key), key);
  assert.ok(S.RANK.danger < S.RANK.warning && S.RANK.warning < S.RANK.info && S.RANK.info < S.RANK.neutral && S.RANK.neutral < S.RANK.ok);
});

console.log(count + ' cenários da situação do card passaram.');
