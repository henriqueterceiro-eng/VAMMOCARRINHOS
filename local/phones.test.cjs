const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const context = vm.createContext({ console });
vm.runInContext(fs.readFileSync('backend/presence/PhonesDomain.gs', 'utf8'), context);
const domain = context.PhonesDomain;
const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
const admin = { sub: 'admin-1', email: 'gestor@vammo.com', central: true, bases: ['Mooca', 'Osasco'] };
const supervisor = { sub: 'supervisor-1', email: 'supervisor@vammo.com', central: false, bases: ['Mooca'] };
let assertions = 0;
function check(name, fn) { fn(); assertions++; console.log('PASS', name); }
function fixture() {
  const raw = new Map([
    ['1', { id: '1', number: 'nome-antigo-joao', serial: 'SERIAL-01', base: 'Mooca', description: 'joao@vammo.com\nPatrimônio 001' }],
    ['2', { id: '2', number: 'aparelho-sem-checkin', serial: 'SERIAL-02', base: 'Mooca', description: '' }],
    ['3', { id: '3', number: 'outra-base', serial: 'SERIAL-03', base: 'Osasco', description: 'outra.pessoa@vammo.com' }]
  ]);
  const records = new Map(), operations = new Map();
  let writes = 0, timeoutAfterWrite = false, serialAfterWrite = '';
  const repository = {
    records: () => Object.fromEntries(records), record: id => clone(records.get(id)),
    operation: id => clone(operations.get(id)),
    pendingForDevice: id => clone([...operations.values()].find(item => item.deviceId === id && item.state === 'pending')),
    history: id => clone([...operations.values()].filter(item => item.deviceId === id)),
    saveRecord: item => records.set(item.deviceId, clone(item)), saveOperation: item => operations.set(item.id, clone(item)), lock: fn => fn()
  };
  const gateway = { list: () => clone([...raw.values()]), get: id => clone(raw.get(id)), invalidate() {},
    setDescription: (id, value) => { writes++; raw.get(id).description = value; if (serialAfterWrite) raw.get(id).serial = serialAfterWrite; if (timeoutAfterWrite) throw new Error('Network timed out after commit'); } };
  const app = domain.create({ repository, gateway, directory: () => [
    { email: 'pedro@vammo.com', base: 'Mooca', active: true }, { email: 'outra.pessoa@vammo.com', base: 'Osasco', active: true },
    { email: 'inativo@vammo.com', base: 'Mooca', active: false }
  ], bases: ['Mooca', 'Osasco'], now: () => new Date().toISOString(), hash: value => crypto.createHash('sha256').update(value).digest('hex') });
  const input = () => ({ operationId: crypto.randomUUID(), deviceId: '1', expectedVersion: 0, expectedOwnerEmail: 'joao@vammo.com', expectedSerial: 'SERIAL-01', kind: 'assign', toEmail: 'pedro@vammo.com', toBase: 'Mooca', receiptConfirmed: true, reason: 'Entrega física confirmada' });
  return { app, input, raw, records, operations, writes: () => writes, failAfterWrite: () => timeoutAfterWrite = true, changeSerialDuringWrite: () => serialAfterWrite = 'REPLACED-HARDWARE' };
}
function rejects(work, code) { assert.throws(work, error => error.code === code); }

check('team scope is server-side, including a phone with no cart history', () => {
  const f = fixture(); assert.deepEqual(Array.from(f.app.list(supervisor), item => item.deviceId), ['1', '2']);
  assert.equal(f.app.list(admin).length, 3);
});
check('a supervisor cannot read another team history', () => rejects(() => fixture().app.history(supervisor, '3'), 'FORBIDDEN'));
check('physical receipt is required before transfer', () => { const f = fixture(), input = f.input(); input.receiptConfirmed = false; rejects(() => f.app.transfer(supervisor, input), 'RECEIPT_REQUIRED'); assert.equal(f.writes(), 0); });
// 30/12/2026: o líder DONO manda o celular da equipe dele para outra base (pedido via Slack); o da outra base ele não mexe.
check('a supervisor sends their own team phone to another team', () => { const f = fixture(), input = f.input(); input.toBase = 'Osasco'; input.toEmail = 'outra.pessoa@vammo.com'; const result = f.app.transfer(supervisor, input); assert.equal(result.confirmed, true); assert.equal(result.device.base, 'Osasco'); assert.equal(f.records.get('1').base, 'Osasco'); });
check('a supervisor cannot transfer another team phone, even to their own team', () => { const f = fixture(); rejects(() => f.app.transfer(supervisor, { operationId: crypto.randomUUID(), deviceId: '3', expectedVersion: 0, expectedOwnerEmail: 'outra.pessoa@vammo.com', expectedSerial: 'SERIAL-03', kind: 'assign', toEmail: 'pedro@vammo.com', toBase: 'Mooca', receiptConfirmed: true, reason: 'Pegar para mim' }), 'FORBIDDEN'); assert.equal(f.writes(), 0); });
check('the target team must exist', () => { const f = fixture(), input = f.input(); input.toBase = 'Marte'; rejects(() => f.app.transfer(supervisor, input), 'FORBIDDEN'); });
check('a supervisor views another team phone read-only: never its history or a write scope', () => { const f = fixture(); assert.equal(f.app.viewDevice(supervisor, '3').device.deviceId, '3'); rejects(() => f.app.scopeDevice(supervisor, '3'), 'FORBIDDEN'); assert.equal(domain.canView(supervisor, 'Osasco'), true); assert.equal(domain.canSee(supervisor, 'Osasco'), false); assert.equal(domain.canView({ central: false, bases: [] }, 'Osasco'), false, 'no team = no view'); });
check('recipient must belong to the target team', () => { const f = fixture(), input = f.input(); input.toEmail = 'outra.pessoa@vammo.com'; rejects(() => f.app.transfer(admin, input), 'RECIPIENT_TEAM_MISMATCH'); });
check('inactive recipients cannot receive devices', () => { const f = fixture(), input = f.input(); input.toEmail = 'inativo@vammo.com'; rejects(() => f.app.transfer(admin, input), 'INVALID_RECIPIENT'); });
check('old versions cannot overwrite another transfer', () => { const f = fixture(), input = f.input(); input.expectedVersion = 2; rejects(() => f.app.transfer(admin, input), 'STALE_DEVICE'); assert.equal(f.operations.size, 0); });
check('serial mismatch blocks a transfer', () => { const f = fixture(), input = f.input(); input.expectedSerial = 'OUTRO'; rejects(() => f.app.transfer(admin, input), 'HARDWARE_CHANGED'); });
check('a serial change during confirmation cannot commit the responsibility record', () => { const f = fixture(); f.changeSerialDuringWrite(); rejects(() => f.app.transfer(admin, f.input()), 'HARDWARE_CHANGED'); assert.equal(f.records.size, 0); assert.equal([...f.operations.values()][0].state, 'failed'); });
check('Joao to Pedro keeps the immutable device ID, serial and notes', () => {
  const f = fixture(), result = f.app.transfer(supervisor, f.input());
  assert.equal(result.confirmed, true); assert.equal(result.device.ownerEmail, 'pedro@vammo.com');
  assert.equal(result.device.deviceId, '1'); assert.equal(result.device.serial, 'SERIAL-01');
  assert.equal(f.raw.get('1').description, 'pedro@vammo.com\nPatrimônio 001');
  assert.equal(f.app.history(supervisor, '1')[0].fromEmail, 'joao@vammo.com');
});
check('repeated confirmation is idempotent', () => { const f = fixture(), input = f.input(); f.app.transfer(admin, input); f.app.transfer(admin, input); assert.equal(f.writes(), 1); assert.equal(f.operations.size, 1); assert.equal(f.records.get('1').version, 1); });
check('the same operation ID cannot be reused for another request', () => { const f = fixture(), input = f.input(); f.app.transfer(admin, input); input.reason = 'Outro motivo'; rejects(() => f.app.transfer(admin, input), 'OPERATION_CONFLICT'); });
check('a timeout after Headwind accepted the write does not report success', () => { const f = fixture(); f.failAfterWrite(); rejects(() => f.app.transfer(admin, f.input()), 'PENDING_CONFIRMATION'); assert.equal(f.records.size, 0); assert.equal([...f.operations.values()][0].state, 'pending'); });
check('reconciliation confirms the earlier write without another device write', () => { const f = fixture(), input = f.input(); f.failAfterWrite(); rejects(() => f.app.transfer(supervisor, input), 'PENDING_CONFIRMATION'); const result = f.app.reconcile(supervisor, input.operationId); assert.equal(result.confirmed, true); assert.equal(f.writes(), 1); assert.equal(f.operations.size, 1); });
check('another operation cannot pass an outstanding transfer', () => { const f = fixture(); f.failAfterWrite(); rejects(() => f.app.transfer(admin, f.input()), 'PENDING_CONFIRMATION'); rejects(() => f.app.transfer(admin, f.input()), 'TRANSFER_PENDING'); });
check('central management can reconcile an interrupted supervisor transfer', () => { const f = fixture(), input = f.input(); f.failAfterWrite(); rejects(() => f.app.transfer(supervisor, input), 'PENDING_CONFIRMATION'); const result = f.app.reconcile(admin, input.operationId); assert.equal(result.operation.confirmedBy, admin.email); assert.equal(result.operation.actorEmail, supervisor.email); });
check('requesting return keeps the previous responsible person and does not write Headwind', () => { const f = fixture(), input = f.input(); Object.assign(input, { kind: 'return', toEmail: '', receiptConfirmed: false }); const result = f.app.transfer(supervisor, input); assert.equal(result.device.responsibilityStatus, 'awaiting_return'); assert.equal(result.device.ownerEmail, 'joao@vammo.com'); assert.equal(f.writes(), 0); });
check('receiving a returned device clears only the owner email and preserves notes', () => { const f = fixture(), input = f.input(); input.kind = 'release'; const result = f.app.transfer(supervisor, input); assert.equal(result.device.ownerEmail, ''); assert.equal(result.device.responsibilityStatus, 'available'); assert.equal(f.raw.get('1').description, 'Patrimônio 001'); });
check('a device without an owner can be assigned without renaming the MDM registration', () => { const f = fixture(), input = f.input(); Object.assign(input, { deviceId: '2', expectedSerial: 'SERIAL-02', expectedOwnerEmail: '' }); const result = f.app.transfer(supervisor, input); assert.equal(result.device.number, 'aparelho-sem-checkin'); assert.equal(result.device.ownerEmail, 'pedro@vammo.com'); });
check('changing physical serial after an assignment requires review', () => { const f = fixture(); f.app.transfer(supervisor, f.input()); f.raw.get('1').serial = 'NEW-PHONE'; const input = f.input(); Object.assign(input, { expectedVersion: 1, expectedOwnerEmail: 'pedro@vammo.com', expectedSerial: 'NEW-PHONE', kind: 'release' }); rejects(() => f.app.transfer(supervisor, input), 'HARDWARE_CHANGED'); });
check('reused hardware and divergent ownership cannot leak another team position', () => {
  for (const changed of [{ serial: 'NEW-PHONE' }, { description: 'outra.pessoa@vammo.com' }]) {
    const raw = { id: '1', serial: 'OLD-PHONE', description: 'pedro@vammo.com', lat: -23.5, lon: -46.6, locTs: Date.now(), ...changed };
    const value = domain.view(raw, { ownerEmail: 'pedro@vammo.com', serial: 'OLD-PHONE', version: 1, base: 'Mooca', status: 'assigned' });
    assert.equal(value.lat, null); assert.equal(value.lon, null);
  }
});

// Verify the real production signature code with independent Node RSA signing.
const cryptoContext = vm.createContext({ console });
vm.runInContext(fs.readFileSync('backend/presence/Forge.gs', 'utf8'), cryptoContext);
vm.runInContext(fs.readFileSync('backend/presence/PhonesDomain.gs', 'utf8'), cryptoContext);
vm.runInContext(fs.readFileSync('backend/presence/PhonesAuth.gs', 'utf8'), cryptoContext);
const pair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const privatePem = pair.privateKey.export({ type: 'pkcs1', format: 'pem' });
const publicPem = pair.publicKey.export({ type: 'spki', format: 'pem' });
const forge = cryptoContext.forge;
const certificate = forge.pki.createCertificate(); certificate.publicKey = forge.pki.publicKeyFromPem(publicPem);
certificate.serialNumber = '01'; certificate.validity.notBefore = new Date(Date.now() - 60000); certificate.validity.notAfter = new Date(Date.now() + 3600000);
certificate.setSubject([{ name: 'commonName', value: 'Test only' }]); certificate.setIssuer([{ name: 'commonName', value: 'Test only' }]);
certificate.sign(forge.pki.privateKeyFromPem(privatePem), forge.md.sha256.create());
const cache = new Map();
cryptoContext.CacheService = { getScriptCache: () => ({ get: key => cache.get(key), put: (key, value) => cache.set(key, value) }) };
cryptoContext.Utilities = {
  DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'utf8' },
  computeDigest: (_, value) => [...crypto.createHash('sha256').update(value).digest()],
  base64DecodeWebSafe: value => [...Buffer.from(value, 'base64url')],
  newBlob: value => ({ getDataAsString: () => Buffer.from(value).toString('utf8') })
};
cryptoContext.phonesPublicKeys_ = () => ({ test_key: forge.pki.certificateToPem(certificate) });
const baseClaims = { sub: 'verified-user', email: 'gestor@vammo.com', email_verified: true, hd: 'vammo.com', aud: cryptoContext.PHONES_CLIENT_ID, iss: 'https://accounts.google.com', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 };
function token(claims = baseClaims, header = { alg: 'RS256', kid: 'test_key' }) {
  const value = Buffer.from(JSON.stringify(header)).toString('base64url') + '.' + Buffer.from(JSON.stringify(claims)).toString('base64url');
  return value + '.' + crypto.sign('RSA-SHA256', Buffer.from(value), pair.privateKey).toString('base64url');
}
check('a Google-shaped token signed with the trusted certificate is verified', () => assert.equal(cryptoContext.phonesVerifyGoogle_(token()).email, 'gestor@vammo.com'));
check('a forged signature is rejected', () => { const valid = token(); rejects(() => cryptoContext.phonesVerifyGoogle_(valid.slice(0, -10) + 'AAAAAAAAAA'), 'AUTH_REQUIRED'); });
for (const [name, change] of [['wrong audience', { aud: 'another-app' }], ['expired token', { exp: 1 }], ['missing Workspace domain', { hd: '' }], ['unverified email', { email_verified: false }], ['wrong issuer', { iss: 'attacker.example' }]]) {
  check(name + ' is rejected', () => rejects(() => cryptoContext.phonesVerifyGoogle_(token({ ...baseClaims, ...change })), 'AUTH_REQUIRED'));
}
check('an unsigned algorithm is rejected', () => rejects(() => cryptoContext.phonesVerifyGoogle_(token(baseClaims, { alg: 'none', kid: 'test_key' })), 'AUTH_REQUIRED'));
console.log(assertions + ' phone workflow and real RSA identity checks passed.');
