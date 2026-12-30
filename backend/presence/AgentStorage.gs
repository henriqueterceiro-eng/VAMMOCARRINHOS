function agentWithLock_(work) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) PhonesDomain.fail('BUSY', 'Outra conferência está sendo salva. Tente novamente em instantes.');
  try { return work(); } finally { lock.releaseLock(); }
}
function agentStore_() {
  var cache = {}, tabs = {};
  function sheet(name, create) {
    if (tabs[name]) return tabs[name];
    var properties = P_(), id = properties.getProperty('CELULARES_SHEET_ID') || properties.getProperty('FROTA_SHEET_ID');
    if (!id && !create) return null;
    if (!id) { id = SpreadsheetApp.create('Gestão de celulares Vammo').getId(); properties.setProperty('CELULARES_SHEET_ID', id); }
    var book = SpreadsheetApp.openById(id), tab = book.getSheetByName(name);
    if (!tab && create) { tab = book.insertSheet(name); tab.appendRow(['Chave', 'Base', 'AtualizadoEm', 'Conteudo_JSON']); tab.setFrozenRows(1); }
    if (tab) tabs[name] = tab;
    return tab;
  }
  function all(name) {
    if (cache[name]) return cache[name];
    var tab = sheet(name, false), values = tab && tab.getLastRow() > 1 ? tab.getRange(2, 1, tab.getLastRow() - 1, 4).getValues() : [];
    var out = {};
    values.forEach(function (row, index) {
      try { out[String(row[0])] = { row: index + 2, value: JSON.parse(row[3]) }; }
      catch (_) { PhonesDomain.fail('AGENT_STATE_INVALID', 'Um registro do agente precisa de revisão. A leitura não foi apresentada como completa.'); }
    });
    return cache[name] = out;
  }
  return {
    all: function (name) { var data = all(name), out = {}; Object.keys(data).forEach(function (key) { out[key] = data[key].value; }); return out; },
    get: function (name, key) { return all(name)[key]?.value || null; },
    put: function (name, key, value) {
      var encoded = JSON.stringify(value);
      if (encoded.length > 45000) PhonesDomain.fail('AGENT_RESULT_TOO_LARGE', 'Esta análise excedeu o tamanho permitido. Reduza o catálogo deste carrinho.');
      var existing = all(name)[key], tab = sheet(name, true);
      var row = existing ? existing.row : tab.getLastRow() + 1;
      tab.getRange(row, 1, 1, 4).setValues([[key, value.base || '', new Date().toISOString(), encoded]]);
      SpreadsheetApp.flush(); cache[name][key] = { row: row, value: value };
    },
    appendMany: function (name, updates) {
      var data = all(name), keys = Object.keys(updates);
      if (keys.some(function (key) { return !!data[key]; })) PhonesDomain.fail('AGENT_CONFLICT', 'A fila mudou durante a gravação. Atualize a consulta.');
      var now = new Date().toISOString(), values = keys.map(function (key) { var value = updates[key], encoded = JSON.stringify(value); if (encoded.length > 45000) PhonesDomain.fail('AGENT_RESULT_TOO_LARGE', 'Uma análise excedeu o tamanho permitido.'); return [key, value.base || '', now, encoded]; });
      if (values.length) { var tab = sheet(name, true); tab.getRange(tab.getLastRow() + 1, 1, values.length, 4).setValues(values); SpreadsheetApp.flush(); }
      delete cache[name];
    },
    putMany: function (name, updates) {
      var data = all(name), now = new Date().toISOString();
      Object.keys(updates).forEach(function (key) { data[key] = { value: updates[key] }; });
      var values = Object.keys(data).map(function (key) { var value = data[key].value, encoded = JSON.stringify(value); if (encoded.length > 45000) PhonesDomain.fail('AGENT_RESULT_TOO_LARGE', 'Um alerta excedeu o tamanho permitido.'); return [key, value.base || '', now, encoded]; });
      if (values.length) { sheet(name, true).getRange(2, 1, values.length, 4).setValues(values); SpreadsheetApp.flush(); }
      delete cache[name];
    }
  };
}
function agentConfig_() {
  var properties = P_(), raw = properties.getProperty('AGENT_ALERT_SETTINGS');
  var limits = AgentDomain.settings(raw ? JSON.parse(raw) : {});
  return { mode:'manual', enabled:false, visionEnabled:false,
    keyReady: !!properties.getProperty('OPENAI_API_KEY'), model: properties.getProperty('AGENT_OPENAI_MODEL') || 'gpt-6.3-astra',
    dailyLimit: Math.max(1, Math.min(100, Number(properties.getProperty('AGENT_MANUAL_DAILY_LIMIT')) || 10)),
    lookbackDays: Math.max(7, Math.min(365, Number(properties.getProperty('AGENT_LOOKBACK_DAYS')) || 90)), limits: limits };
}
function agentPhotoId_(url) {
  if (typeof url !== 'string') return '';
  var match = url.match(/^https:\/\/drive\.google\.com\/(?:uc\?[^#]*\bid=|file\/d\/)([A-Za-z0-9_-]{20,120})(?:[&#/?]|$)/);
  return match ? match[1] : '';
}
function agentSource_() {
  var cfg = agentConfig_(), book = SpreadsheetApp.openById(P_().getProperty('CARRINHOS_SHEET_ID') || PHONES_CARRINHOS_SHEET);
  var tab = book.getSheetByName('Registros'), jsonTab = book.getSheetByName('JSON_Completo'), carts = book.getSheetByName('Carrinhos');
  if (!tab || !jsonTab) PhonesDomain.fail('RECORDS_UNAVAILABLE', 'O histórico completo de carrinhos não está disponível.');
  var cartBases = {}, records = [], byId = {}, malformed = 0, timestampConflicts = 0, now = Date.now(), start = now - cfg.lookbackDays * 86400000;
  if (carts) carts.getDataRange().getValues().slice(1).forEach(function (row) { cartBases[AgentDomain.cart(row[0])] = String(row[1] || ''); });
  var recordColumns = typeof tab.getLastColumn === 'function' && tab.getLastColumn() >= 12 ? 12 : 10;
  if (tab.getLastRow() > 1) tab.getRange(2, 1, tab.getLastRow() - 1, recordColumns).getValues().forEach(function (row) {
    var ts = row[6] instanceof Date ? row[6].toISOString() : String(row[6] || ''), time = Date.parse(ts), name = AgentDomain.cart(row[2]);
    if (!Number.isFinite(time) || time > now + 300000) { malformed++; return; }
    if (time < start || !row[0] || ['checkin', 'checkout'].indexOf(String(row[1])) < 0) return;
    var base = cartBases[name] || AgentDomain.base(name);
    byId[String(row[0])] = { id: String(row[0]), ts: ts, tipo: String(row[1]), carrinho: name, base: base, mecanico: String(row[4] || ''), nc_count: Number(row[5]) || 0,
      fotos: { sup: String(row[7] || ''), inf: String(row[8] || ''), elv: String(row[9] || '') }, ferramentas: {} };
    var imei = String(row[10] || '').replace(/\D/g, '');
    if (/^\d{14,17}$/.test(imei)) byId[String(row[0])].aparelho = { imei: imei, numero: String(row[11] || '').slice(0, 80) };
  });
  if (jsonTab.getLastRow() > 1) jsonTab.getRange(2, 1, jsonTab.getLastRow() - 1, 2).getValues().forEach(function (row) {
    var record = byId[String(row[0])]; if (!record) return;
    try {
      var data = JSON.parse(row[1]);
      if (String(data.id) !== record.id || AgentDomain.cart(data.carrinho) !== record.carrinho || data.tipo !== record.tipo) { record.integrityIssue = true; malformed++; return; }
      if (Date.parse(data.ts) !== Date.parse(record.ts)) { record.integrityIssue = true; timestampConflicts++; }
      record.ferramentas = data.ferramentas && typeof data.ferramentas === 'object' && !Array.isArray(data.ferramentas) ? data.ferramentas : {};
      ['sup', 'inf', 'elv'].forEach(function (slot) { if (!agentPhotoId_(record.fotos[slot]) && agentPhotoId_(data.fotos?.[slot])) record.fotos[slot] = data.fotos[slot]; });
      record.forced = data.forced === true;
      var imei = String(data.aparelho && data.aparelho.imei || '').replace(/\D/g, '');
      if (/^\d{14,17}$/.test(imei)) {
        if (record.aparelho && record.aparelho.imei !== imei) { record.integrityIssue = true; malformed++; }
        else if (!record.aparelho) record.aparelho = { imei: imei, numero: String(data.aparelho.numero || '').slice(0, 80) };
      }
    } catch (_) { malformed++; record.integrityIssue = true; }
  });
  Object.keys(byId).forEach(function (id) {
    var record = byId[id];
    ['sup', 'inf', 'elv'].forEach(function (slot) { if (!agentPhotoId_(record.fotos[slot])) record.fotos[slot] = ''; });
    var visualRecord = Object.assign({}, record); delete visualRecord.aparelho;
    record.sourceHash = phonesHash_(JSON.stringify(visualRecord)); records.push(record);
  });
  records.sort(function (a, b) { return Date.parse(a.ts) - Date.parse(b.ts) || a.id.localeCompare(b.id); });
  return { records: records, cartBases: cartBases, lookbackDays: cfg.lookbackDays, malformed: malformed, timestampConflicts: timestampConflicts };
}
function agentReadOpenNCs_(book) {
  book=book||SpreadsheetApp.openById(P_().getProperty('CARRINHOS_SHEET_ID') || PHONES_CARRINHOS_SHEET);
  var sheet = book.getSheetByName('Nao_Conformidades'), groups = Object.create(null);
  if(!sheet)PhonesDomain.fail('NC_SOURCE_UNAVAILABLE','O cadastro de NCs não pôde ser consultado. Tente atualizar novamente.');
  if(sheet.getLastRow()<2)return [];
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getValues().forEach(function (row) {
    if(row[7]||!row[1]||!row[3])return;
    var cart=AgentDomain.cart(row[3]),tool=String(row[1]),key=cart+'|'+tool,raw=row[6] instanceof Date?row[6].toISOString():String(row[6]||''),at=Date.parse(raw);
    var entry={carrinho:cart,ferramenta:tool,motivo:String(row[2]||''),recId:String(row[0]||''),ts:Number.isFinite(at)?new Date(at).toISOString():'',integrityIssue:!Number.isFinite(at)},old=groups[key];
    if(!old){groups[key]=entry;return;}
    var inconsistent=old.integrityIssue||entry.integrityIssue||old.motivo!==entry.motivo;
    if(Number.isFinite(at)&&(!old.ts||at<Date.parse(old.ts)))groups[key]=entry;
    groups[key].integrityIssue=inconsistent;
  });
  return Object.keys(groups).map(function(key){return groups[key];}).sort(function(a,b){return (Date.parse(a.ts)||0)-(Date.parse(b.ts)||0)||a.carrinho.localeCompare(b.carrinho)||a.ferramenta.localeCompare(b.ferramenta);});
}
function agentOpenCartNCs_(cart) { return agentReadOpenNCs_().filter(function(nc){return nc.carrinho===AgentDomain.cart(cart);}); }
// The base of a cart: the Carrinhos sheet, else the cart prefix. One rule for the open NCs and the
// day-by-day movement of the RDR (RdrDesvios.gs).
function agentCartBaseOf_(book) {
  var sheet=book.getSheetByName('Carrinhos'),bases={};
  if(!sheet)PhonesDomain.fail('NC_SOURCE_UNAVAILABLE','O cadastro de bases dos carrinhos não pôde ser consultado.');
  if(sheet.getLastRow()>1)sheet.getRange(2,1,sheet.getLastRow()-1,2).getValues().forEach(function(row){bases[AgentDomain.cart(row[0])]=String(row[1]||'');});
  return function(cart){return bases[cart]||AgentDomain.base(cart);};
}
function agentBaseNCs_(actor,selectedBase) {
  if(selectedBase&&!PhonesDomain.canSee(actor,selectedBase))PhonesDomain.fail('FORBIDDEN','Esta base não está no seu acesso.');
  var book=SpreadsheetApp.openById(P_().getProperty('CARRINHOS_SHEET_ID')||PHONES_CARRINHOS_SHEET),baseOf=agentCartBaseOf_(book);
  return agentReadOpenNCs_(book).map(function(nc){return Object.assign({},nc,{base:baseOf(nc.carrinho)});}).filter(function(nc){return nc.base&&PhonesDomain.canSee(actor,nc.base)&&(!selectedBase||nc.base===selectedBase);});
}
function agentFacts_(records, store, cfg) {
  var saved = store.all('Agente_Analises'), out = {};
  records.forEach(function (record) {
    var key = agentAnalysisKey_(record, cfg), value = saved[key];
    if (value?.state === 'complete' && value.sourceHash === record.sourceHash) out[record.id] = value;
  });
  return out;
}
function agentAnalysisKey_(record, cfg) { return phonesHash_('vision-v1|' + cfg.model + '|' + record.sourceHash); }
function agentSyncAlerts_(category, incoming, canSee) {
  return agentWithLock_(function () {
    var store = agentStore_(), before = store.all('Agente_Alertas'), now = new Date().toISOString();
    var merged = AgentDomain.mergeAlerts(before, incoming, now, category, canSee);
    var updates = {};
    Object.keys(merged).forEach(function (id) { if (JSON.stringify(merged[id]) !== JSON.stringify(before[id])) updates[id] = merged[id]; });
    if (Object.keys(updates).length) store.putMany('Agente_Alertas', updates);
    return merged;
  });
}
