/* Deterministic access checks. Captured identifiers are evidence for a leader to
 * verify, not proof of physical possession or a replacement for Google identity. */
var CartAccess = (function () {
  function imei(value) { var text = String(value || '').replace(/\D/g, ''); return /^\d{14,17}$/.test(text) ? text : ''; }
  function email(value) { return String(value || '').trim().toLowerCase(); }
  function inspect(record, devices, now) {
    var captured = record.aparelho || {}, identifier = imei(captured.imei);
    if (!record.id || record.integrityIssue || !identifier || !email(record.mecanico) || !record.base) return { status: 'unverifiable' };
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
  return { imei: imei, inspect: inspect };
})();

function agentScanCartAccess_(source, actor, selectedBase) {
  var now = Date.now(), recent = agentScopedRecords_(source, actor, selectedBase).filter(function (record) {
    return !record.integrityIssue && CartAccess.imei(record.aparelho && record.aparelho.imei);
  });
  if (!recent.length) return;
  // Read-only preflight avoids an MDM request when every record is already checked.
  var known = agentStore_().all('Agente_Acessos');
  if (recent.every(function (record) { return !!known[record.id]; })) return;
  var services = phonesServices_(), bindings = services.repository.records();
  var devices = services.gateway.list().map(function (raw) { return PhonesDomain.view(raw, bindings[String(raw.id)]); });
  return agentWithLock_(function () {
    var store = agentStore_(), checked = store.all('Agente_Acessos'), saved = store.all('Agente_Alertas'), evaluations = {}, alerts = {};
    recent.forEach(function (record) {
      if (checked[record.id]) return;
      var existing = saved['cart-access:' + record.id], result = existing ? { status: 'flagged', alert: existing } : CartAccess.inspect(record, devices, now);
      if (result.alert && !existing) alerts[result.alert.id] = Object.assign({}, result.alert, { firstSeen: new Date(now).toISOString(), lastSeen: new Date(now).toISOString(), active: true, version: 1, reviewStatus: 'open' });
      evaluations[record.id] = { base: record.base, recordId: record.id, status: result.status, checkedAt: new Date(now).toISOString() };
    });
    // Flags first: a partial write can be retried without losing or reopening a review.
    if (Object.keys(alerts).length) store.putMany('Agente_Alertas', alerts);
    if (Object.keys(evaluations).length) store.putMany('Agente_Acessos', evaluations);
  });
}
