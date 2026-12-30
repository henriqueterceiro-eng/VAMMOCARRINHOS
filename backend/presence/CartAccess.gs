/* Deterministic access checks. Captured identifiers are evidence for a leader to
 * verify, not proof of physical possession or a replacement for Google identity. */
var CartAccess = (function () {
  function imei(value) { var text = String(value || '').replace(/\D/g, ''); return /^\d{14,17}$/.test(text) ? text : ''; }
  function email(value) { return String(value || '').trim().toLowerCase(); }
  // Sem IMEI no registro (30/12/2026, pedido do Terceiro): pelo celular cadastrado em nome de quem RETIROU o
  // carrinho. Só retirada (a devolução repetiria a mesma flag) e só das últimas PERSON_HOURS (a central lê 90 dias:
  // sem o corte, a primeira consulta acenderia meses de casos velhos). Pessoa sem celular, com celular também na
  // base do carrinho ou com vínculo posterior ao registro não gera flag.
  var PERSON_HOURS = 48;
  function personCandidate(record, now) {
    var at = Date.parse(record && record.ts);
    return !!record && String(record.tipo || '').toLowerCase() === 'checkin' && at > now - PERSON_HOURS * 3600e3 && at <= now + 3600e3;
  }
  function inspectPerson(record, devices, now) {
    if (!personCandidate(record, now)) return { status: 'unverifiable' };
    var login = email(record.mecanico), at = Date.parse(record.ts);
    var owned = devices.filter(function (device) { return email(device.ownerEmail) === login && device.syncStatus === 'confirmed' && device.base; });
    if (!owned.length) return { status: 'unverifiable' };
    if (owned.some(function (device) { return device.base === record.base; })) return { status: 'matched' };
    if (owned.some(function (device) { return Date.parse(device.assignedAt) > at; })) return { status: 'assignment_after_record' };
    var phone = owned.slice().sort(function (a, b) { return (Number(b.lastUpdate) || 0) - (Number(a.lastUpdate) || 0); })[0];
    return { status: 'flagged', alert: {
      id: 'cart-access:' + record.id, category: 'access', code: 'access_person_other_base', base: record.base, entityId: record.carrinho,
      recordId: record.id, severity: 'warning', title: 'Celular de ' + phone.base + ' em carrinho de ' + record.base,
      detail: 'Quem retirou este carrinho tem o celular cadastrado em ' + phone.base + '; o carrinho é de ' + record.base + '.',
      action: 'Se a pessoa passou a trabalhar nesta base, peça ao líder de ' + phone.base + ' que transfira o celular (botão Pedir transferência, no card do celular). Se foi só um apoio, registre a conferência.',
      evidenceKey: [record.id, record.ts, login, 'person'].join('|'),
      evidence: { recordId: record.id, recordAt: record.ts, kind: record.tipo, loginEmail: login, imei: '', byPerson: true,
        number: String(phone.number || '').slice(0, 80), deviceId: String(phone.deviceId || phone.id || ''), phoneBase: phone.base,
        ownerEmail: login, otherBase: true, checkedAt: new Date(now).toISOString() }
    } };
  }
  function inspect(record, devices, now) {
    var captured = record.aparelho || {}, identifier = imei(captured.imei);
    if (!record.id || record.integrityIssue || !email(record.mecanico) || !record.base) return { status: 'unverifiable' };
    if (!identifier) return inspectPerson(record, devices, now);
    var matches = devices.filter(function (device) { return imei(device.imei) === identifier; });
    var device = matches.length === 1 ? matches[0] : null;
    if (device && Date.parse(device.assignedAt) > Date.parse(record.ts)) return { status: 'assignment_after_record' };
    var code = !matches.length ? 'access_unregistered_device' : matches.length > 1 ? 'access_ambiguous_device' : device.syncStatus !== 'confirmed' ? 'access_device_conflict' : !device.ownerEmail ? 'access_unassigned_device' : email(device.ownerEmail) !== email(record.mecanico) ? 'access_owner_mismatch' : device.base !== record.base ? 'access_base_mismatch' : '';
    if (!code) return { status: 'matched' };
    var sameBase = device && device.base === record.base;
    var descriptions = {
      access_unregistered_device: ['Aparelho não localizado no cadastro', 'O IMEI informado neste registro não foi localizado no cadastro Vammo consultado.'],
      access_ambiguous_device: ['IMEI com mais de um cadastro', 'O IMEI informado aparece em mais de um aparelho. Confira os cadastros.'],
      access_device_conflict: ['Vínculo do aparelho requer conferência', 'O cadastro e o Headwind apresentam uma divergência neste aparelho.'],
      access_unassigned_device: ['Acesso com aparelho sem responsável', 'O aparelho informado está sem responsável no cadastro consultado.'],
      access_owner_mismatch: ['Login e responsável do celular divergem', 'O login do registro difere do responsável do aparelho informado.'],
      access_base_mismatch: ['Aparelho vinculado a outra base', 'O aparelho informado está vinculado a uma base diferente da do carrinho.']
    }, description = descriptions[code];
    return { status: 'flagged', alert: {
      id: 'cart-access:' + record.id, category: 'access', code: code, base: record.base, entityId: record.carrinho,
      recordId: record.id, severity: 'warning', title: description[0], detail: description[1],
      action: 'Confira o aparelho com o colaborador e registre a orientação ou a regularização.',
      evidenceKey: [record.id, record.ts, email(record.mecanico), identifier].join('|'),
      evidence: { recordId: record.id, recordAt: record.ts, kind: record.tipo, loginEmail: email(record.mecanico), imei: identifier,
        number: String(captured.numero || '').slice(0, 80), deviceId: sameBase ? String(device.id || device.deviceId || '') : '',
        ownerEmail: sameBase ? email(device.ownerEmail) : '', otherBase: !!device && !sameBase, checkedAt: new Date(now).toISOString() }
    } };
  }
  return { imei: imei, inspect: inspect, personCandidate: personCandidate, PERSON_HOURS: PERSON_HOURS };
})();

function agentScanCartAccess_(source, actor, selectedBase) {
  var now = Date.now(), byImei = function (record) { return !!CartAccess.imei(record.aparelho && record.aparelho.imei); };
  // Com IMEI: todo registro, avaliado uma vez e guardado. Sem IMEI (pelo responsável): só a retirada recente, e
  // só o que vira flag é guardado — o que bate com a base é refeito na próxima consulta até sair da janela.
  var recent = agentScopedRecords_(source, actor, selectedBase).filter(function (record) {
    return !record.integrityIssue && (byImei(record) || CartAccess.personCandidate(record, now));
  });
  if (!recent.length) return;
  // Read-only preflight avoids an MDM request when every record is already checked.
  var known = agentStore_().all('Agente_Acessos');
  var open = recent.filter(function (record) { return !known[record.id]; });
  if (!open.length) return;
  var services = phonesServices_(), bindings = services.repository.records();
  var devices = services.gateway.list().map(function (raw) { return PhonesDomain.view(raw, bindings[String(raw.id)]); });
  var results = {};
  open.forEach(function (record) { results[record.id] = CartAccess.inspect(record, devices, now); });
  // Nada a gravar (só retiradas sem IMEI que batem com a base): nem pega o lock.
  if (!open.some(function (record) { return byImei(record) || results[record.id].alert; })) return;
  return agentWithLock_(function () {
    var store = agentStore_(), checked = store.all('Agente_Acessos'), saved = store.all('Agente_Alertas'), evaluations = {}, alerts = {};
    open.forEach(function (record) {
      if (checked[record.id]) return;
      var existing = saved['cart-access:' + record.id], result = existing ? { status: 'flagged', alert: existing } : results[record.id];
      if (!byImei(record) && !result.alert) return;
      if (result.alert && !existing) alerts[result.alert.id] = Object.assign({}, result.alert, { firstSeen: new Date(now).toISOString(), lastSeen: new Date(now).toISOString(), active: true, version: 1, reviewStatus: 'open' });
      evaluations[record.id] = { base: record.base, recordId: record.id, status: result.status, checkedAt: new Date(now).toISOString() };
    });
    // Flags first: a partial write can be retried without losing or reopening a review.
    if (Object.keys(alerts).length) store.putMany('Agente_Alertas', alerts);
    if (Object.keys(evaluations).length) store.putMany('Agente_Acessos', evaluations);
  });
}
