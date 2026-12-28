function ncFlowDate_(value) { return value instanceof Date ? value.toISOString() : String(value || ''); }
function ncFlowCovered_(rows, cartKey, tool, timestamp, inherited) {
  if(inherited?._persistent===true&&!inherited._reportedAt&&inherited._origTs){
    var origin=Date.parse(ncFlowDate_(inherited._origTs));
    if(Number.isFinite(origin)&&rows.some(function(row){return !!row[7]&&normCart_(row[3])===cartKey&&String(row[1])===tool&&String(row[2]||'')===String(inherited.motivo||'')&&Date.parse(ncFlowDate_(row[6]))===origin;}))return true;
  }
  var at=Date.parse(ncFlowDate_(timestamp)); if (!Number.isFinite(at)) return false;
  return rows.some(function (row) { var closed=Date.parse(ncFlowDate_(row[7])); return row[7] && normCart_(row[3])===cartKey && String(row[1])===tool && Number.isFinite(closed) && at<=closed; });
}
function ncFlowInherited_(data,tool) {
  if(data.ferramentas&&typeof data.ferramentas==='object'&&data.ferramentas[tool])return data.ferramentas[tool];
  try{var raw=String(data.nc_origins||'');if(raw.length>16000)return null;var origins=JSON.parse(raw||'{}'),value=origins[tool];return value&&typeof value==='object'?value:null;}catch(_){return null;}
}
function ncFlowCustody_(book,fresh) {
  var cache = CacheService.getScriptCache(), key = 'nc_flow_custody_v1', cached = cache.get(key);
  if (cached&&!fresh) return JSON.parse(cached);
  var latest = {}, sheet = book.getSheetByName('Registros');
  if (sheet && sheet.getLastRow() > 1) sheet.getRange(2,1,sheet.getLastRow()-1,7).getValues().forEach(function (row) {
    var cart = cartLabel_(row[2]), at = Date.parse(ncFlowDate_(row[6]));
    if (!cart || !Number.isFinite(at) || at > Date.now() + 300000) return;
    if (!latest[cart] || at >= latest[cart].at) latest[cart] = { id:String(row[0]||''), at:at, type:String(row[1]), email:String(row[4] || '').trim().toLowerCase() };
  });
  cache.put(key, JSON.stringify(latest), 15); return latest;
}
function ncFlowScope_(actor, store, fresh) {
  if (actor.role !== 'mechanic' || !actor.unassigned) return actor;
  var custody = ncFlowCustody_(store.book,fresh), cartBases = {}, bases = [], carts = [];
  store.custody=custody;
  ncFlowRows_(store.book, 'Carrinhos').rows.slice(1).forEach(function (row) { cartBases[cartLabel_(row[0])] = String(row[1] || ''); });
  function baseOf(cart) { return cartBases[cart] || {MC:'Mooca',OC:'Osasco',SC:'SBC',SM:'São Mateus',CP:'Campinas'}[cart.slice(0,2)] || ''; }
  function include(cart, base, allowNew) { if (NC_AUTH_BASES.indexOf(base) < 0) return; if (bases.indexOf(base) < 0) bases.push(base); if (allowNew && carts.indexOf(cart) < 0) carts.push(cart); }
  Object.keys(custody).forEach(function (cart) { var last = custody[cart]; if (last.type === 'checkin' && last.email === actor.email && Date.now()-last.at <= 36*3600000) include(cart,baseOf(cart),true); });
  Object.keys(store.state.orders).forEach(function (id) { var order = store.state.orders[id]; if (order.requesterEmail === actor.email) include(order.cart,order.base,['requested','reserved','delivered','disputed'].indexOf(order.status)>=0); });
  return Object.assign({},actor,{bases:bases,carts:carts});
}
function ncFlowFoundActor_(actor,store,command) {
  if(actor.role!=='mechanic')return actor;
  var nc=store.state.ncs.find(function(n){return NcStockDomain.ncKey(n)===command.ncKey;});
  if(!nc)return Object.assign({},actor,{foundCarts:[]});
  var latest=(store.custody||ncFlowCustody_(store.book,true))[nc.carrinho],owned=latest?.type==='checkin'&&latest.email===actor.email&&Date.now()-latest.at<=36*3600000;
  var free=!latest||latest.type==='checkout';
  return Object.assign({},actor,{foundCarts:owned||!actor.unassigned&&free?[nc.carrinho]:[]});
}
function ncFlowRows_(book, name) { var sheet = book.getSheetByName(name); return { sheet: sheet, rows: sheet ? sheet.getDataRange().getValues() : [] }; }
function ncFlowLoad_() {
  var book = getSheet(), stock = ncFlowRows_(book, 'Estoque'), incidents = ncFlowRows_(book, 'Nao_Conformidades'), journal = ncFlowRows_(book, 'NC_Fluxo');
  var inventory = {}, positions = {}, groups = {}, cartBases = {}, warnings = [];
  NC_AUTH_BASES.forEach(function (base) { inventory[base] = {}; });
  ncFlowRows_(book, 'Carrinhos').rows.slice(1).forEach(function (row) { cartBases[cartLabel_(row[0])] = String(row[1] || ''); });
  stock.rows.slice(1).forEach(function (row, index) {
    var base = String(row[0] || ''), tool = String(row[1] || ''), qty = Number(row[2]);
    if (!base && !tool) return;
    if (!base || !tool || !Number.isSafeInteger(qty)) ncFlowFail_('INVALID_STOCK', 'Existe um saldo sem base, ferramenta ou quantidade inteira. A gestão central deve revisar o cadastro.');
    if (!inventory[base]) inventory[base] = {};
    inventory[base][tool] = (inventory[base][tool] || 0) + qty;
    if (!Number.isSafeInteger(inventory[base][tool])) ncFlowFail_('INVALID_STOCK', 'A soma deste saldo excede o limite seguro. A gestão central deve revisar o cadastro.');
    var key = base + '|' + tool; if (!positions[key]) positions[key] = [];
    positions[key].push({ row: index + 1, qty: qty });
  });
  if (Object.keys(positions).some(function (key) { return positions[key].length > 1; })) warnings.push('Há linhas duplicadas no estoque. O saldo apresentado é a soma; cada movimentação preserva o total e registra a consolidação.');
  incidents.rows.slice(1).forEach(function (row, index) {
    if (row[7] || !row[1] || !row[3]) return;
    var cart = cartLabel_(row[3]), base = cartBases[cart] || { MC:'Mooca', OC:'Osasco', SC:'SBC', SM:'São Mateus', CP:'Campinas' }[cart.slice(0,2)] || '';
    if (!base) { warnings.push('Uma ocorrência possui carrinho sem base cadastrada. Corrija o cadastro para solicitar a reposição.'); return; }
    var key = cart + '|' + String(row[1]); if (!groups[key]) groups[key] = { base:base, carrinho:cart, ferramenta:String(row[1]), motivo:String(row[2] || ''), mecanico:String(row[4] || ''), ts:ncFlowDate_(row[6]), origins:[], rows:[] };
    groups[key].foundAllowed=(groups[key].foundAllowed!==false)&&String(row[2])==='faltando';
    var observed=ncFlowDate_(row[6]);if(!groups[key].latestTs||observed>groups[key].latestTs)groups[key].latestTs=observed;
    groups[key].origins.push([String(row[0]), String(row[1]), String(row[3]), ncFlowDate_(row[6])]); groups[key].rows.push(index + 1);
    if (!inventory[base]) inventory[base] = {};
    if (!Object.prototype.hasOwnProperty.call(inventory[base], String(row[1]))) inventory[base][String(row[1])] = 0;
  });
  var episodeRows = {}, ncs = Object.keys(groups).map(function (key) {
    var nc = groups[key]; nc.recId = 'episode:' + ncAuthHash_(JSON.stringify(nc.origins.sort()));
    delete nc.origins; episodeRows[NcStockDomain.ncKey(nc)] = nc.rows; delete nc.rows; return nc;
  });
  var state = NcStockDomain.create(inventory, ncs);
  journal.rows.slice(1).forEach(function (row) {
    if (!row[0] && !row[2]) return;
    var entry; try { entry = JSON.parse(row[2]); } catch (_) { ncFlowFail_('INVALID_JOURNAL', 'O histórico de movimentações precisa de revisão. Nenhuma nova baixa foi realizada.'); }
    if (!entry || entry.version !== 1 || entry.key !== row[0] || !entry.receipt || !entry.event || state.operations[entry.key]) ncFlowFail_('INVALID_JOURNAL', 'O histórico de movimentações está inconsistente. Nenhuma nova baixa foi realizada.');
    state.operations[entry.key] = entry.receipt; state.events.push(entry.event);
    if (entry.order) state.orders[entry.order.id] = entry.order;
    if (entry.adjustment) state.adjustments[entry.adjustment.id] = entry.adjustment;
    Object.assign(state.stockVersions, entry.stockVersions || {}); Object.assign(state.quarantine, entry.quarantine || {});
  });
  state.events.forEach(function(event){if(event.kind==='damage'&&event.photo){var nc=state.ncs.find(function(n){return NcStockDomain.ncKey(n)===event.ncKey;});if(nc)nc.photo=event.photo;}});
  return { book:book, state:state, stock:stock, incidents:incidents, journal:journal, positions:positions, episodeRows:episodeRows, warnings:warnings };
}
// First line of a Google API failure: HTTP code, status, reason and message, without the request.
function ncFlowGoogleReason_(response) {
  var code = 0, text = '';
  try { code = response.getResponseCode(); } catch (_) {}
  try { text = String(response.getContentText() || ''); } catch (_) {}
  var parts = ['HTTP ' + code];
  try {
    var error = JSON.parse(text).error || {};
    if (error.status) parts.push(String(error.status));
    (error.details || []).forEach(function (detail) { if (detail && detail.reason && parts.indexOf(String(detail.reason)) < 0) parts.push(String(detail.reason)); });
    if (error.message) parts.push(String(error.message));
  } catch (_) { if (text) parts.push(text); }
  return parts.join(' ').split('\n')[0].slice(0, 240);
}
// Read-only check that this project may call the Sheets API, as the NC writes do. Cached for one minute.
function ncFlowSheetsApi_() {
  var cache = CacheService.getScriptCache(), cached = cache.get('nc_flow_sheets_api_v1');
  if (cached) return cached;
  var response = UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/' + getSheet().getId() + '?fields=spreadsheetId', { headers:{Authorization:'Bearer ' + ScriptApp.getOAuthToken()}, muteHttpExceptions:true });
  var result = response.getResponseCode() === 200 ? 'ok' : ncFlowGoogleReason_(response).split(' ').slice(0, 4).join(' ');
  // A failure is kept only briefly, so a publication that just enabled the API sees the change.
  cache.put('nc_flow_sheets_api_v1', result, result === 'ok' ? 60 : 5);
  return result;
}
function ncFlowCell_(value) { return { userEnteredValue: typeof value === 'number' ? { numberValue:value } : { stringValue:String(value == null ? '' : value) } }; }
function ncFlowInbox_(actor){
  if(actor.role!=='mechanic')ncFlowFail_('FORBIDDEN','A caixa de recebimentos pertence ao colaborador.');
  var cache=CacheService.getScriptCache(),key='nc_flow_inbox_orders_v1',cached=cache.get(key),orders;
  if(cached){try{orders=JSON.parse(cached);}catch(_){orders=null;}}
  if(!orders){
    orders={};var rows=ncFlowRows_(getSheet(),'NC_Fluxo').rows;
    rows.slice(1).forEach(function(row){if(!row[0]&&!row[2])return;var entry;try{entry=JSON.parse(row[2]);}catch(_){ncFlowFail_('INVALID_JOURNAL','Não foi possível conferir os recebimentos. Tente atualizar novamente.');}
      if(!entry||entry.version!==1||entry.key!==row[0])ncFlowFail_('INVALID_JOURNAL','O histórico precisa de conferência antes de atualizar os recebimentos.');
      if(entry.order)orders[entry.order.id]=entry.order;
    });
    var delivered={};Object.keys(orders).forEach(function(id){var order=orders[id];if(order.status==='delivered')delivered[id]={id:order.id,cart:order.cart,tool:order.tool,qty:order.qty,requesterEmail:order.requesterEmail,status:order.status,deliveredAt:order.deliveredAt};});orders=delivered;
    var encoded=JSON.stringify(orders);if(encoded.length<90000)cache.put(key,encoded,15);
  }
  var pending=Object.keys(orders).map(function(id){return orders[id];}).filter(function(order){return order.requesterEmail===actor.email&&order.status==='delivered';}).map(function(order){return {id:order.id,cart:order.cart,tool:order.tool,qty:order.qty,deliveredAt:order.deliveredAt};});
  return out({ok:true,email:actor.email,deliveries:pending,count:pending.length,serverTime:new Date().toISOString()});
}
function ncFlowCommit_(store, execution, actor, command) {
  var before = store.state, after = execution.state, key = actor.email + '|' + command.operationId, requests = [], used = {};
  store.book.getSheets().forEach(function (s) { used[s.getSheetId()] = true; });
  function sheetId(tab, title, columns) {
    if (tab.sheet) return tab.sheet.getSheetId();
    var id; do { id = Math.floor(Math.random() * 2000000000) + 1; } while (used[id]); used[id] = true;
    requests.push({ addSheet: { properties: { sheetId:id, title:title, gridProperties:{rowCount:1000,columnCount:Math.max(10,columns.length)} } } });
    requests.push({ updateCells:{start:{sheetId:id,rowIndex:0,columnIndex:0},rows:[{values:columns.map(ncFlowCell_)}],fields:'userEnteredValue'} }); return id;
  }
  function update(id, row, column, values) { requests.push({ updateCells:{start:{sheetId:id,rowIndex:row,columnIndex:column},rows:[{values:values.map(ncFlowCell_)}],fields:'userEnteredValue'} }); }
  var entry = { version:1, key:key, receipt:after.operations[key], event:after.events[after.events.length-1], stockVersions:{}, quarantine:{}, stockRowsBefore:{} };
  Object.keys(after.orders).forEach(function (id) { if (JSON.stringify(after.orders[id]) !== JSON.stringify(before.orders[id])) entry.order = after.orders[id]; });
  Object.keys(after.adjustments).forEach(function (id) { if (JSON.stringify(after.adjustments[id]) !== JSON.stringify(before.adjustments[id])) entry.adjustment = after.adjustments[id]; });
  Object.keys(after.stockVersions).forEach(function (k) { if (before.stockVersions[k] !== after.stockVersions[k]) entry.stockVersions[k] = after.stockVersions[k]; });
  Object.keys(after.quarantine).forEach(function (k) { if (before.quarantine[k] !== after.quarantine[k]) entry.quarantine[k] = after.quarantine[k]; });
  var stockId;
  Object.keys(after.inventory).forEach(function (base) { Object.keys(after.inventory[base]).forEach(function (tool) {
    if (after.inventory[base][tool] === before.inventory[base]?.[tool]) return;
    if (stockId === undefined) stockId = sheetId(store.stock, 'Estoque', ['Base','Ferramenta','Quantidade','Atualizado_TS']);
    var k = base + '|' + tool, rows = store.positions[k] || [];
    entry.stockRowsBefore[k] = rows;
    if (rows.length) rows.forEach(function (item, i) { update(stockId, item.row, 2, [i === 0 ? after.inventory[base][tool] : 0, entry.event.at]); });
    else requests.push({ appendCells:{sheetId:stockId,rows:[{values:[base,tool,after.inventory[base][tool],entry.event.at].map(ncFlowCell_)}],fields:'userEnteredValue'} });
  }); });
  before.ncs.forEach(function (nc) {
    var remaining=after.ncs.find(function(item){return NcStockDomain.ncKey(item)===NcStockDomain.ncKey(nc);});
    if(remaining){if(remaining.motivo!==nc.motivo)(store.episodeRows[NcStockDomain.ncKey(nc)]||[]).forEach(function(row){update(store.incidents.sheet.getSheetId(),row,2,[remaining.motivo]);});return;}
    var rows = store.episodeRows[NcStockDomain.ncKey(nc)];
    if (!rows || !store.incidents.sheet) ncFlowFail_('NC_CHANGED', 'A ocorrência mudou. Confira a entrega antes de continuar.');
    rows.forEach(function (row) { update(store.incidents.sheet.getSheetId(), row, 7, [entry.event.at, actor.email]); });
  });
  var encoded = JSON.stringify(entry); if (encoded.length > 45000) ncFlowFail_('JOURNAL_TOO_LARGE', 'Esta operação precisa de revisão do histórico antes de continuar.');
  var journalId = sheetId(store.journal, 'NC_Fluxo', ['Operacao','Registrado_Em','Conteudo_JSON']);
  requests.push({ appendCells:{sheetId:journalId,rows:[{values:[key,entry.event.at,encoded].map(ncFlowCell_)}],fields:'userEnteredValue'} });
  var response = UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/' + store.book.getId() + ':batchUpdate', { method:'post', contentType:'application/json', headers:{Authorization:'Bearer ' + ScriptApp.getOAuthToken()}, payload:JSON.stringify({requests:requests}), muteHttpExceptions:true });
  if (response.getResponseCode() !== 200) {
    // Keep Google's own reason: a bare "not confirmed" hid for days that no NC operation was being written.
    var reason = ncFlowGoogleReason_(response);
    console.error('NC_Fluxo: gravação recusada pelo Google Sheets: ' + reason);
    ncFlowFail_('COMMIT_UNCONFIRMED', 'Não foi possível confirmar a gravação. Atualize a consulta; repetir a mesma etapa preserva o registro original. Motivo informado pelo Google: ' + reason);
  }
  var inboxCache=CacheService.getScriptCache();if(inboxCache.remove)inboxCache.remove('nc_flow_inbox_orders_v1');
}
