/* Offboarding and enrolment.
 * A phone whose owner left the company is flagged from the maintenance register
 * (mechanics employee.terminated_at, read through Metabase) and then collected,
 * wiped and configured again through the physical lifecycle. Central management
 * creates Headwind registrations and their activation QR from the app. */
var PhonesOffboarding = (function () {
  var DAY = 86400000;
  function fail(code, text) { PhonesDomain.fail(code, text); }
  function isoDate(value) { value = String(value || '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''; }
  function addDays(day, days) { return new Date(Date.parse(day + 'T12:00:00Z') + days * DAY).toISOString().slice(0, 10); }
  /* Rows come as [email, 'YYYY-MM-DD'], already limited in SQL to people whose
   * every register row is terminated (a rehire keeps an open row and stays out). */
  function parse(rows, today) {
    var map = {};
    (rows || []).forEach(function (row) {
      var email = String(row && row[0] || '').trim().toLowerCase(), day = isoDate(row && row[1]);
      if (!/^[^\s@]+@vammo\.com$/.test(email) || !day || day < '2000-01-01' || day > today) return;
      if (!map[email] || map[email] < day) map[email] = day;
    });
    return map;
  }
  // The leader has 48 hours to collect the phone (rule of 28/10/2026).
  function flag(terminatedAt, today) {
    var deadline = addDays(terminatedAt, 2), late = today > deadline;
    return { terminatedAt: terminatedAt, deadline: deadline, overdue: late, daysLate: late ? Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(deadline + 'T12:00:00Z')) / DAY) : 0 };
  }
  function canonical(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function baseOfConfig(name, bases) {
    var text = canonical(name);
    return bases.find(function (base) { return text.indexOf(canonical(base)) >= 0 || base === 'SBC' && text === 'mecanicos - sao bernardo'; }) || '';
  }
  /* Active people of the register, rows [email, name]. The SQL is the exact
   * complement of the terminated list, so nobody is in both. */
  function active(rows) {
    var seen = {}, list = [];
    (rows || []).forEach(function (row) {
      var email = String(row && row[0] || '').trim().toLowerCase(), name = String(row && row[1] || '').replace(/\s+/g, ' ').trim();
      if (!/^[^\s@]+@vammo\.com$/.test(email) || seen[email]) return;
      seen[email] = true; list.push({ email: email, name: name || email });
    });
    return list;
  }
  /* The cart sheet keeps priority: its Ativo column and any name typed there.
   * The register only fills a missing name and adds who the sheet does not have
   * (no base: the register has none, so every base sees the person, like the
   * e-mails typed in the cart manager). */
  function mergePeople(sheet, register) {
    var byEmail = {}, out = (sheet || []).map(function (person) { var copy = Object.assign({}, person); byEmail[copy.email] = copy; return copy; });
    (register || []).forEach(function (person) {
      var known = byEmail[person.email];
      if (known) { if ((!known.name || known.name === known.email) && person.name && person.name !== person.email) known.name = person.name; return; }
      byEmail[person.email] = { email: person.email, name: person.name || person.email, base: '', active: true, source: 'mechanics' };
      out.push(byEmail[person.email]);
    });
    return out;
  }
  // New registrations use the same stock name as a received return; delivery renames them to the person.
  function nextNumber(base, devices) { return PhonesDomain.reserveName(base, devices); }
  function options(actor, ports) {
    if (!actor.central) fail('FORBIDDEN', 'Somente a gestão central cadastra celulares no Headwind.');
    return ports.configurations().map(function (config) { return { id: config.id, name: config.name, base: baseOfConfig(config.name, ports.bases), activation: !!config.qrKey }; });
  }
  function enroll(actor, request, ports) {
    if (!actor.central) fail('FORBIDDEN', 'Somente a gestão central cadastra celulares no Headwind.');
    var id = String(request.operationId || ''), mode = request.mode === 'reenroll' ? 'reenroll' : 'new', kind = mode === 'new' ? 'enroll' : 'reenroll';
    if (!/^[A-Za-z0-9_-]{16,80}$/.test(id)) fail('INVALID_OPERATION', 'Atualize a tela e tente novamente.');
    return ports.lock(function () {
      var configs = ports.configurations(), existing = ports.repository.operation(id), config, number, base, deviceId;
      if (existing && (existing.kind !== kind || existing.actorSub !== actor.sub)) fail('OPERATION_CONFLICT', 'Esta confirmação já foi usada para outra operação. Atualize a tela.');
      if (mode === 'new') {
        base = String(request.base || '');
        if (ports.bases.indexOf(base) < 0) fail('INVALID_BASE', 'Escolha a base do celular.');
        config = configs.find(function (entry) { return String(entry.id) === String(request.configurationId); });
        if (!config) fail('INVALID_CONFIGURATION', 'Escolha a configuração do Headwind.');
        if (!config.qrKey) fail('INVALID_CONFIGURATION', 'Esta configuração do Headwind não tem QR de ativação. Escolha outra.');
        if (existing && (existing.toBase !== base || String(existing.configurationId) !== String(config.id))) fail('OPERATION_CONFLICT', 'Esta confirmação já foi usada com outra base ou configuração. Atualize a tela.');
        number = existing ? existing.numberAfter : nextNumber(base, ports.devices(true));
        if (!existing) {
          existing = { id: id, kind: kind, actorSub: actor.sub, actorEmail: actor.email, deviceId: '', deviceNumber: number, serial: '',
            fromEmail: '', fromBase: '', toEmail: '', toBase: base, previousVersion: 0, status: 'available',
            reason: 'Cadastro de celular novo pelo app · configuração ' + config.name, numberBefore: '', numberAfter: number,
            configurationId: config.id, configName: config.name, createdAt: ports.now(), state: 'pending' };
          // Journal precedes the Headwind write; retrying the same ID confirms instead of duplicating.
          ports.repository.saveOperation(existing);
        }
        var found = ports.findByNumber(number);
        if (!found) { ports.create({ number: number, configurationId: config.id }); found = ports.findByNumber(number); }
        if (!found) fail('PENDING_CONFIRMATION', 'O Headwind ainda não confirmou o cadastro. Toque em Gerar QR novamente: o mesmo cadastro será conferido, sem duplicar.');
        if (String(found.configId) !== String(config.id) || String(found.description || '').trim()) fail('MDM_CONFLICT', 'Já existe outro cadastro com o nome ' + number + ' no Headwind. Confira os cadastros.');
        deviceId = String(found.id);
        if (existing.state !== 'confirmed') {
          ports.repository.saveRecord({ deviceId: deviceId, serial: '', ownerEmail: '', base: base, status: 'available', version: 1, updatedAt: ports.now(), updatedBy: actor.email, operationId: id });
          existing.deviceId = deviceId; existing.state = 'confirmed'; existing.confirmedAt = ports.now(); existing.confirmedBy = actor.email;
          ports.repository.saveOperation(existing);
        }
      } else {
        deviceId = String(request.deviceId || '');
        var item = ports.lifecycleItem(actor, deviceId);
        if (!item || !item.lifecycle || item.lifecycle.status !== 'configuring' || item.missingRegistration) fail('INVALID_STATE', 'O QR de reativação fica disponível depois do reset, na etapa de configuração e testes.');
        config = configs.find(function (entry) { return String(entry.id) === String(item.configId); });
        if (!config) fail('INVALID_CONFIGURATION', 'Este cadastro está sem configuração no Headwind. Confira no painel do Headwind.');
        if (!config.qrKey) fail('INVALID_CONFIGURATION', 'A configuração deste cadastro não tem QR de ativação.');
        number = item.number; base = item.lifecycle.base;
        if (!existing) {
          ports.repository.saveOperation({ id: id, kind: kind, actorSub: actor.sub, actorEmail: actor.email, deviceId: deviceId, deviceNumber: number, serial: item.serial || '',
            fromEmail: '', fromBase: base, toEmail: '', toBase: base, previousVersion: item.version, status: item.responsibilityStatus,
            reason: 'QR de reativação gerado após o reset · configuração ' + config.name, numberBefore: number, numberAfter: number,
            configurationId: config.id, configName: config.name, createdAt: ports.now(), state: 'confirmed', confirmedAt: ports.now(), confirmedBy: actor.email });
        }
      }
      return { mode: mode, deviceId: deviceId, number: number, base: base, configName: config.name, qr: ports.qr(config.qrKey, number) };
    });
  }
  return { parse: parse, flag: flag, active: active, mergePeople: mergePeople, nextNumber: nextNumber, baseOfConfig: baseOfConfig, options: options, enroll: enroll };
})();

/* Terminated owners: one Metabase query every two hours, kept for six. A failure
 * keeps the last good answer marked as stale and is logged, never silently empty. */
var PHONES_TERMINATED_SQL = "WITH e AS (SELECT id, argMax(lower(trim(email)), _peerdb_version) AS email, argMax(terminated_at, _peerdb_version) AS term, argMax(_peerdb_is_deleted, _peerdb_version) AS del FROM mechanics_r.employee GROUP BY id) SELECT email, toString(max(term)) AS terminated_at FROM e WHERE del = 0 AND endsWith(email, '@vammo.com') GROUP BY email HAVING min(term) > toDate32('2000-01-01') AND max(term) <= today() ORDER BY email";
// Public health check: only the state of the source, never names or error text.
function phonesHealthTerminated_() {
  try { var r = phonesTerminated_(); return r.checkedAt && !r.stale ? 'ok' : r.checkedAt ? 'stale' : 'unavailable'; } catch (_) { return 'unavailable'; }
}
function phonesToday_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function phonesTerminated_() {
  var cache = CacheService.getScriptCache(), saved = null, hit = cache.get('phones_terminated_v1');
  if (hit) { try { saved = JSON.parse(hit); } catch (_) { saved = null; } }
  if (saved && Date.now() - Date.parse(saved.checkedAt) < 2 * 3600000) return saved;
  // After a failure, wait ten minutes before asking again, with or without a saved answer.
  var waiting = cache.get('phones_terminated_wait');
  if (waiting) return saved ? Object.assign({}, saved, { stale: true, error: waiting }) : { checkedAt: '', map: {}, stale: true, error: waiting };
  try {
    var fresh = phonesTerminatedFetch_();
    cache.put('phones_terminated_v1', JSON.stringify(fresh), 21600); cache.remove('phones_terminated_wait');
    return fresh;
  } catch (error) {
    var reason = String(error && error.message || error).split('\n')[0].slice(0, 240);
    console.error('Desligamentos pelo Metabase: ' + reason);
    cache.put('phones_terminated_wait', reason || 'Falha sem mensagem do Metabase.', 600);
    return saved ? Object.assign({}, saved, { stale: true, error: reason }) : { checkedAt: '', map: {}, stale: true, error: reason };
  }
}
function phonesTerminatedFetch_() {
  var rows = phonesRegisterRows_(PHONES_TERMINATED_SQL, 'TERMINATED_UNAVAILABLE', 'desligamentos', 'Desligamentos');
  return { checkedAt: new Date().toISOString(), map: PhonesOffboarding.parse(rows, phonesToday_()), rows: rows.length, incomplete: rows.length >= 1990 };
}
// One native query on the maintenance register (mechanics_r) through Metabase.
function phonesRegisterRows_(sql, code, what, label) {
  var key = String(P_().getProperty('METABASE_API_KEY') || '').trim();
  if (!key) PhonesDomain.fail(code, 'A chave do Metabase não está configurada no servidor de celulares.');
  var response = UrlFetchApp.fetch(MB_URL + '/api/dataset', { method: 'post', contentType: 'application/json', headers: { 'x-api-key': key },
    payload: JSON.stringify({ database: MB_DB_ID, type: 'native', native: { query: sql } }), muteHttpExceptions: true });
  var status = response.getResponseCode(), text = response.getContentText(), body;
  if (status !== 200 && status !== 202) PhonesDomain.fail(code, 'O Metabase respondeu HTTP ' + status + ': ' + String(text).slice(0, 160));
  try { body = JSON.parse(text); } catch (_) { PhonesDomain.fail(code, 'O Metabase enviou uma resposta incompleta.'); }
  if (body.status && body.status !== 'completed') PhonesDomain.fail(code, 'A consulta de ' + what + ' falhou no Metabase: ' + String(body.error || body.status).split('\n')[0].slice(0, 160));
  var rows = body.data && body.data.rows;
  if (!Array.isArray(rows)) PhonesDomain.fail(code, 'O Metabase não devolveu a lista de ' + what + '.');
  // The API stops at 2,000 rows without warning; near the cap the list is incomplete.
  if (rows.length >= 1990) console.error(label + ' pelo Metabase: ' + rows.length + ' linhas, perto do teto de 2.000.');
  return rows;
}

/* Recipients hired in the maintenance register: the phones list reaches them
 * without anyone typing the e-mail into the cart sheet. Asked again after one
 * hour, kept for six; a failure keeps the last answer and the sheet still works. */
var PHONES_ACTIVE_SQL = "WITH e AS (SELECT id, argMax(lower(trim(email)), _peerdb_version) AS email, argMax(full_name, _peerdb_version) AS name, argMax(terminated_at, _peerdb_version) AS term, argMax(_peerdb_is_deleted, _peerdb_version) AS del FROM mechanics_r.employee GROUP BY id) SELECT email, argMax(trim(name), id) AS name FROM e WHERE del = 0 AND endsWith(email, '@vammo.com') GROUP BY email HAVING min(term) <= toDate32('2000-01-01') OR max(term) > today() ORDER BY email";
function phonesActivePeople_() {
  var cache = CacheService.getScriptCache(), saved = null, hit = cache.get('phones_active_v1');
  if (hit) { try { saved = JSON.parse(hit); } catch (_) { saved = null; } }
  if (saved && Date.now() - Date.parse(saved.checkedAt) < 3600000) return saved;
  var waiting = cache.get('phones_active_wait');
  if (waiting) return saved ? Object.assign({}, saved, { stale: true, error: waiting }) : { checkedAt: '', people: [], stale: true, error: waiting };
  try {
    var rows = phonesRegisterRows_(PHONES_ACTIVE_SQL, 'ACTIVE_UNAVAILABLE', 'colaboradores ativos', 'Ativos do mechanics');
    var fresh = { checkedAt: new Date().toISOString(), people: PhonesOffboarding.active(rows), rows: rows.length, incomplete: rows.length >= 1990 };
    try { cache.put('phones_active_v1', JSON.stringify(fresh), 21600); } catch (tooBig) { console.error('Ativos do mechanics: a lista não coube no cache (' + String(tooBig && tooBig.message || tooBig).split('\n')[0].slice(0, 120) + ').'); }
    cache.remove('phones_active_wait');
    return fresh;
  } catch (error) {
    var reason = String(error && error.message || error).split('\n')[0].slice(0, 240);
    console.error('Ativos do mechanics pelo Metabase: ' + reason);
    cache.put('phones_active_wait', reason || 'Falha sem mensagem do Metabase.', 600);
    return saved ? Object.assign({}, saved, { stale: true, error: reason }) : { checkedAt: '', people: [], stale: true, error: reason };
  }
}
/* Directory of the phones screens: the cart sheet plus the register. Access
 * (who opens the manager) still comes only from phonesDirectory_. */
function phonesPeopleDirectory_() {
  var directory = phonesDirectory_(), register = phonesActivePeople_();
  return Object.assign({}, directory, { people: PhonesOffboarding.mergePeople(directory.people, register.people || []),
    register: { checkedAt: register.checkedAt || '', stale: !!register.stale, error: register.error || '' } });
}
function phonesHealthActive_() {
  try { var r = phonesActivePeople_(); return r.checkedAt && !r.stale ? 'ok' : r.checkedAt ? 'stale' : 'unavailable'; } catch (_) { return 'unavailable'; }
}

/* Headwind registration and activation QR. The QR image is fetched by the server
 * so the configuration key never reaches the page as a link. */
function phonesMdmConfigurations_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('phones_mdm_configs_v1');
  if (hit) { try { return JSON.parse(hit); } catch (_) {} }
  var data = phonesHeadwindRequest_('/rest/private/configurations/search', 'get');
  var list = Array.isArray(data.data) ? data.data : data.data && Array.isArray(data.data.items) ? data.data.items : null;
  if (!list) PhonesDomain.fail('MDM_UNAVAILABLE', 'O Headwind não devolveu as configurações.');
  var configs = list.filter(function (entry) { return entry && Number.isInteger(entry.id); })
    .map(function (entry) { return { id: entry.id, name: String(entry.name || 'Configuração ' + entry.id), qrKey: String(entry.qrCodeKey || '') }; })
    .sort(function (a, b) { return a.name.localeCompare(b.name); });
  cache.put('phones_mdm_configs_v1', JSON.stringify(configs), 300);
  return configs;
}
function phonesMdmCreate_(input) {
  if (typeof input.number !== 'string' || !input.number.trim() || input.number.length > 100 || /[\/?&\r\n]/.test(input.number)) PhonesDomain.fail('INVALID_DEVICE_NAME', 'O nome gerado não é válido para o Headwind.');
  try { phonesHeadwindRequest_('/rest/private/devices', 'put', { number: input.number, description: '', configurationId: input.configurationId, groups: [] }); }
  finally { CacheService.getScriptCache().remove('phones_raw_devices_v1'); }
}
function phonesMdmFindByNumber_(number) {
  number = String(number || '').toLowerCase();
  return phonesRawDevices_(true).find(function (device) { return device.number.toLowerCase() === number; }) || null;
}
function phonesMdmQr_(qrKey, number) {
  if (!/^[A-Za-z0-9_-]{4,200}$/.test(String(qrKey || ''))) PhonesDomain.fail('INVALID_CONFIGURATION', 'A configuração não tem uma chave de ativação válida.');
  var response = UrlFetchApp.fetch(cfg_().url + '/rest/public/qr/' + encodeURIComponent(qrKey) + '?size=320&deviceId=' + encodeURIComponent(number), { muteHttpExceptions: true });
  var blob = response.getBlob(), type = String(blob.getContentType() || '');
  if (response.getResponseCode() !== 200 || type.indexOf('image/') !== 0) PhonesDomain.fail('MDM_UNAVAILABLE', 'O Headwind não gerou o QR de ativação desta configuração (HTTP ' + response.getResponseCode() + ').');
  return 'data:' + type.split(';')[0] + ';base64,' + Utilities.base64Encode(blob.getBytes());
}
