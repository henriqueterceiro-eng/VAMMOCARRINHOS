async (page) => {
  const devices = [
    { deviceId: '101', id: '101', number: 'Joao-cadastro-antigo', serial: 'QA-SERIAL-101', imei: '000000000000101', ownerEmail: 'joao.teste@vammo.com', base: 'Mooca', version: 0, responsibilityStatus: 'assigned', syncStatus: 'confirmed', battery: 62, online: false, lastUpdate: Date.now() - 3600000, lat: -23.55, lon: -46.63, locTs: Date.now() - 3600000, locFonte: 'Rede' },
    { deviceId: '102', id: '102', number: 'Sem-checkin', serial: 'QA-SERIAL-102', imei: '000000000000102', ownerEmail: '', base: 'Mooca', version: 0, responsibilityStatus: 'unassigned', syncStatus: 'confirmed', battery: 93, online: true, lastUpdate: Date.now() - 60000, lat: null, lon: null, locTs: null },
    { deviceId: '201', id: '201', number: 'Aparelho-Osasco', serial: 'QA-SERIAL-201', imei: '000000000000201', ownerEmail: 'pessoa.osasco@vammo.com', base: 'Osasco', version: 0, responsibilityStatus: 'assigned', syncStatus: 'confirmed', battery: 33, online: true, lastUpdate: Date.now() - 120000, lat: null, lon: null, locTs: null }
  ];
  const people = [
    { email: 'joao.teste@vammo.com', name: 'João (teste)', base: 'Mooca', active: true },
    { email: 'pedro.teste@vammo.com', name: 'Pedro (teste)', base: 'Mooca', active: true },
    { email: 'pessoa.osasco@vammo.com', name: 'Pessoa de Osasco (teste)', base: 'Osasco', active: true }
  ];
  let mode = 'normal', writes = 0;
  const operations = new Map();
  page.__qaPhonesSetMode = value => { mode = value; };
  page.__qaPhonesGetStats = () => ({ writes, operations: [...operations.values()].map(op => ({ id: op.id, state: op.state, kind: op.kind })) });
  try { await page.exposeFunction('__qaPhonesMode', value => page.__qaPhonesSetMode(value)); } catch (error) { if (!error.message.includes('already registered')) throw error; }
  try { await page.exposeFunction('__qaPhonesStats', () => page.__qaPhonesGetStats()); } catch (error) { if (!error.message.includes('already registered')) throw error; }
  await page.route('https://www.openstreetmap.org/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Mapa simulado</p>' }));
  await page.route('https://script.google.com/**', async route => {
    const request = route.request();
    if (request.method() !== 'POST') return route.fallback();
    const input = JSON.parse(request.postData());
    if (!String(input._action).startsWith('phones.')) return route.fallback();
    const respond = data => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(data) });
    const error = (code, message) => respond({ ok: false, error: { code, message } });
    if (mode === 'forbidden') return error('FORBIDDEN', 'Este aparelho não pertence à sua equipe.');
    const selectedBase = input.base || '';
    if (input._action === 'phones.list') {
      const scoped = devices.filter(device => !selectedBase || device.base === selectedBase);
      return respond({ ok: true, devices: scoped, people: people.filter(person => !selectedBase || person.base === selectedBase), actor: { sub: 'qa-actor', email: 'henrique.terceiro@vammo.com', central: !selectedBase, bases: selectedBase ? [selectedBase] : ['Mooca', 'Osasco'] }, bases: selectedBase ? [selectedBase] : ['Mooca', 'Osasco'], locationCacheSeconds: 300, serverTime: new Date().toISOString() });
    }
    if (input._action === 'phones.history') return respond({ ok: true, history: [...operations.values()].filter(op => op.deviceId === input.deviceId) });
    if (input._action === 'phones.location') { const device=devices.find(d=>d.deviceId===input.deviceId);return device?respond({ok:true,device:{...device,lat:-23.54,lon:-46.62,locTs:Date.now()-120000,locFonte:'GPS'}}):error('NOT_FOUND','Aparelho não encontrado.'); }
    function commit(operation) {
      const device = devices.find(item => item.deviceId === operation.deviceId);
      device.ownerEmail = operation.toEmail; device.base = operation.toBase; device.version++;
      device.responsibilityStatus = operation.kind === 'return' ? 'awaiting_return' : operation.kind === 'release' ? 'available' : 'assigned';
      delete device.pending;
      operation.state = 'confirmed'; operation.confirmedAt = new Date().toISOString();
      return respond({ ok: true, confirmed: true, device, operation });
    }
    if (input._action === 'phones.reconcile') {
      const operation = operations.get(input.operationId);
      return operation ? commit(operation) : error('NOT_FOUND', 'Alteração não encontrada.');
    }
    if (input._action === 'phones.transfer') {
      const device = devices.find(item => item.deviceId === input.deviceId);
      if (!device || device.version !== input.expectedVersion) return error('STALE_DEVICE', 'O responsável mudou. Atualize a lista.');
      if (!input.receiptConfirmed && input.kind !== 'return') return error('RECEIPT_REQUIRED', 'Confirme a entrega física.');
      const operation = { id: input.operationId, deviceId: input.deviceId, kind: input.kind, fromEmail: device.ownerEmail, fromBase: device.base,
        toEmail: input.kind === 'return' ? device.ownerEmail : input.kind === 'release' ? '' : input.toEmail, toBase: input.toBase,
        reason: input.reason, actorEmail: 'henrique.terceiro@vammo.com', state: 'pending', createdAt: new Date().toISOString() };
      operations.set(input.operationId, operation);
      if (input.kind !== 'return') writes++;
      if (mode === 'timeout_after_write') {
        device.pending = { id: input.operationId, actorEmail: operation.actorEmail, canReconcile: true };
        return error('PENDING_CONFIRMATION', 'A alteração está guardada, mas o Headwind ainda não confirmou.');
      }
      return commit(operation);
    }
    return error('INVALID_ACTION', 'Ação desconhecida.');
  });
  return { mock: 'Phone reads and updates are isolated; no production device is changed.' };
}
