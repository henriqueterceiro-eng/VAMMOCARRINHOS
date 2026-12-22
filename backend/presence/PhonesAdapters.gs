function phonesStateSheet_(name, create) {
  var properties = P_(), id = properties.getProperty('CELULARES_SHEET_ID') || properties.getProperty('FROTA_SHEET_ID');
  if (!id && !create) return null;
  if (!id) {
    var created = SpreadsheetApp.create('Gestão de celulares Vammo');
    id = created.getId(); properties.setProperty('CELULARES_SHEET_ID', id);
  }
  var book = SpreadsheetApp.openById(id), sheet = book.getSheetByName(name);
  if (!sheet && create) {
    sheet = book.insertSheet(name);
    sheet.appendRow(name === 'Celulares_Vinculos' ? ['DeviceId', 'Registro_JSON'] : name === 'Celulares_Patrimonio' ? ['Operacao', 'Patrimonio', 'Estado', 'Autor', 'RegistradoEm', 'Conteudo_JSON'] : name === 'Celulares_Aprovadores' ? ['Papel', 'Base', 'Email', 'CadastradoPor', 'CadastradoEm'] : ['OperationId', 'DeviceId', 'Estado', 'Actor', 'CriadoEm', 'Conteudo_JSON']);
    sheet.setFrozenRows(1);
  }
  return sheet;
}
function phonesRepository_() {
  var snapshots = {}, lockDepth = 0;
  function rows(name) {
    if (snapshots[name]) return snapshots[name];
    var sheet = phonesStateSheet_(name, false);
    if (!sheet || sheet.getLastRow() < 2) return snapshots[name] = [];
    return snapshots[name] = sheet.getRange(2, 1, sheet.getLastRow() - 1, name === 'Celulares_Vinculos' ? 2 : 6).getValues();
  }
  function parse(row) {
    try { return JSON.parse(row[row.length - 1]); }
    catch (_) { PhonesDomain.fail('STATE_UNAVAILABLE', 'Um registro de celulares precisa de revisão pela gestão central. Nenhuma alteração foi enviada.'); }
  }
  function operation(id) {
    var found = rows('Celulares_Historico').find(function (row) { return String(row[0]) === String(id); });
    return found ? parse(found) : null;
  }
  return {
    refresh: function () { snapshots = {}; },
    records: function () { var out = {}; rows('Celulares_Vinculos').forEach(function (row) { out[String(row[0])] = parse(row); }); return out; },
    record: function (id) { var found = rows('Celulares_Vinculos').find(function (row) { return String(row[0]) === String(id); }); return found ? parse(found) : null; },
    operation: operation,
    pendingForDevice: function (id) {
      var found = rows('Celulares_Historico').find(function (row) { return String(row[1]) === String(id) && row[2] === 'pending'; });
      return found ? parse(found) : null;
    },
    history: function (id) {
      return rows('Celulares_Historico').filter(function (row) { return String(row[1]) === String(id); }).map(parse)
        .sort(function (a, b) { return b.createdAt.localeCompare(a.createdAt); }).slice(0, 100).map(phonesPublicOperation_);
    },
    saveRecord: function (record) {
      var sheet = phonesStateSheet_('Celulares_Vinculos', true), values = rows('Celulares_Vinculos');
      var index = values.findIndex(function (row) { return String(row[0]) === record.deviceId; });
      sheet.getRange(index < 0 ? sheet.getLastRow() + 1 : index + 2, 1, 1, 2).setValues([[record.deviceId, JSON.stringify(record)]]);
      SpreadsheetApp.flush();
      delete snapshots.Celulares_Vinculos;
    },
    saveOperation: function (item) {
      var sheet = phonesStateSheet_('Celulares_Historico', true), values = rows('Celulares_Historico');
      var index = values.findIndex(function (row) { return String(row[0]) === item.id; });
      var cells = [[item.id, item.deviceId, item.state, item.actorEmail, item.createdAt, JSON.stringify(item)]];
      sheet.getRange(index < 0 ? sheet.getLastRow() + 1 : index + 2, 1, 1, 6).setValues(cells);
      SpreadsheetApp.flush();
      delete snapshots.Celulares_Historico;
    },
    lock: function (work) {
      if (lockDepth) return work();
      var lock = LockService.getScriptLock();
      if (!lock.tryLock(10000)) PhonesDomain.fail('BUSY', 'Outra alteração está sendo conferida. Aguarde alguns segundos e tente novamente.');
      try { lockDepth++; snapshots = {}; return work(); } finally { lockDepth--; lock.releaseLock(); }
    }
  };
}
function phonesPublicOperation_(operation) {
  return {
    id: operation.id, deviceId: operation.deviceId, deviceNumber: operation.deviceNumber, serial: operation.serial || '',
    fromEmail: operation.fromEmail, toEmail: operation.toEmail, fromBase: operation.fromBase, toBase: operation.toBase,
    kind: operation.kind, status: operation.status, reason: operation.reason,
    numberBefore:operation.numberBefore||operation.deviceNumber||'',numberAfter:operation.numberAfter||operation.deviceNumber||'',
    state: operation.state, actorEmail: operation.actorEmail, createdAt: operation.createdAt,
    confirmedAt: operation.confirmedAt || null, confirmedBy: operation.confirmedBy || null,
    errorCode: operation.errorCode || null
  };
}
function phonesHeadwindRequest_(path, method, payload) {
  var config = cfg_(), cache = CacheService.getScriptCache(), token = cache.get('phones_mdm_token_v1');
  if (!token) { token = login_(); cache.put('phones_mdm_token_v1', token, 900); }
  var options = { method: method || 'get', headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
  if (payload !== undefined) {
    options.contentType = typeof payload === 'string' ? 'text/plain;charset=utf-8' : 'application/json';
    options.payload = typeof payload === 'string' ? payload : JSON.stringify(payload);
  }
  var response = UrlFetchApp.fetch(config.url + path, options), status = response.getResponseCode();
  if (status === 401) {
    cache.remove('phones_mdm_token_v1'); token = login_(); cache.put('phones_mdm_token_v1', token, 900);
    options.headers.Authorization = 'Bearer ' + token;
    response = UrlFetchApp.fetch(config.url + path, options); status = response.getResponseCode();
  }
  if (status === 401 || status === 403) PhonesDomain.fail('MDM_PERMISSION_DENIED', 'O Headwind não autorizou esta operação. Avise a gestão central.');
  if (status === 404 || status === 405) PhonesDomain.fail('MDM_UNSUPPORTED', 'Esta operação não está disponível na versão do Headwind instalada.');
  if (status < 200 || status >= 300) PhonesDomain.fail('MDM_UNAVAILABLE', 'O Headwind não respondeu à consulta. Tente novamente.');
  var data;
  try { data = JSON.parse(response.getContentText()); } catch (_) { PhonesDomain.fail('MDM_UNAVAILABLE', 'O Headwind enviou uma resposta incompleta.'); }
  if (data.status === 'ERROR' || data.status === 'FAILURE' || data.ok === false) {
    if (String(data.message || '') === 'error.duplicate.device') PhonesDomain.fail('MDM_NAME_CONFLICT', 'Já existe um celular com este nome no Headwind. Confira os cadastros.');
    var permission = /permission|denied|unauthoriz|forbidden/i.test(String(data.message || data.error || ''));
    PhonesDomain.fail(permission ? 'MDM_PERMISSION_DENIED' : 'MDM_UNAVAILABLE', permission ? 'O Headwind não autorizou a atualização do responsável.' : 'O Headwind não confirmou a operação.');
  }
  return data;
}
function phonesRawDevices_(fresh) {
  var cache = CacheService.getScriptCache(), hit = !fresh && cache.get('phones_raw_devices_v1');
  if (hit) return JSON.parse(hit);
  var devices = [], seen = {};
  for (var page = 1; page <= 30; page++) {
    var data = phonesHeadwindRequest_('/rest/private/devices/search', 'post', { pageNum: page, pageSize: 200, value: '' });
    var pageData = data.data && data.data.devices, items = pageData && pageData.items;
    if (!Array.isArray(items)) PhonesDomain.fail('MDM_UNAVAILABLE', 'A lista de celulares chegou incompleta.');
    var added = 0;
    items.forEach(function (device) {
      var id = String(device.id);
      if (!/^\d+$/.test(id)) PhonesDomain.fail('MDM_UNAVAILABLE', 'Um aparelho chegou sem identificação fixa.');
      if (!seen[id]) {
        var configurations = data.data.configurations || {};
        var configuration = configurations[device.configurationId];
        if (Array.isArray(configurations)) configuration = configurations.find(function (entry) { return entry.id === device.configurationId; });
        device.configName = device.configName || configuration && configuration.name || '';
        seen[id] = true; devices.push(device); added++;
      }
    });
    if (items.length < 200) break;
    var total = Number(pageData.totalItemsCount || pageData.totalItems || 0);
    if (total && devices.length >= total) break;
    if (!added || page === 30) PhonesDomain.fail('MDM_UNAVAILABLE', 'Não foi possível carregar a lista completa de celulares.');
  }
  // Cache only light metadata; raw device objects can exceed Apps Script's item quota.
  var light = devices.map(phonesLightRaw_);
  var text = JSON.stringify(light);
  if (text.length < 90000) cache.put('phones_raw_devices_v1', text, 30);
  return light;
}
function phonesLightRaw_(device) {
  var info = device.info || {};
  return {
    id: String(device.id), number: String(device.number || ''), oldNumber:String(device.oldNumber||''), description: String(device.description || ''),
    serial: String(device.serial || info.serial || ''), imei: String(info.imei || device.imei || ''),
    configName: String(device.configName || ''), configId: device.configurationId,
    groups: (device.groups || []).map(function (group) { return String(group.name || ''); }),
    lastUpdate: Number(device.lastUpdate) || 0,
    battery: typeof info.batteryLevel === 'number' ? info.batteryLevel : null,
    model: String(info.model || ''), androidVersion: String(info.androidVersion || '')
  };
}
function phonesBase_(raw, people) {
  var email = PhonesDomain.owner(raw.description), person = people.find(function (p) { return p.email === email; });
  if (person && PHONES_BASES.indexOf(person.base) >= 0) return person.base;
  var names = [raw.configName].concat(raw.groups || []).map(function (name) {
    return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  });
  return PHONES_BASES.find(function (base) {
    var canonical = base.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return names.some(function (name) { return name.indexOf(canonical) >= 0 || base === 'SBC' && name === 'mecanicos - sao bernardo'; });
  }) || '';
}
function phonesGateway_(people) {
  var onlineMs = cfg_().onlineMs;
  function normalize(raw, locations) {
    var location = locations && locations[raw.number];
    var lat = location && Number(location.lat), lon = location && Number(location.lon), ts = location && Number(location.ts);
    var hasLocation = Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lon) && Math.abs(lon) <= 180 && ts > 0;
    return Object.assign({}, raw, {
      base: phonesBase_(raw, people), online: raw.lastUpdate > 0 && Date.now() - raw.lastUpdate < onlineMs,
      lat: hasLocation ? lat : null, lon: hasLocation ? lon : null,
      locTs: hasLocation ? ts : null, locFonte: hasLocation ? location.gps ? 'GPS' : 'Rede' : ''
    });
  }
  function invalidate(){var cache=CacheService.getScriptCache();cache.remove('phones_raw_devices_v1');cache.remove('devices');}
  function fullDevice(id){
    var known=phonesRawDevices_(false).find(function(raw){return raw.id===id;});if(!known)known=phonesRawDevices_(true).find(function(raw){return raw.id===id;});if(!known)return null;
    var response;
    try{response=phonesHeadwindRequest_('/rest/private/devices/number/'+encodeURIComponent(known.number),'get');}
    catch(error){if(error.code!=='MDM_UNAVAILABLE')throw error;invalidate();known=phonesRawDevices_(true).find(function(raw){return raw.id===id;});if(!known)return null;response=phonesHeadwindRequest_('/rest/private/devices/number/'+encodeURIComponent(known.number),'get');}
    var raw=response.data&&(response.data.device||response.data);if(!raw||String(raw.id)!==id)PhonesDomain.fail('HARDWARE_CHANGED','A identificação deste aparelho mudou no Headwind. Atualize a lista.');return {raw:raw,known:known};
  }
  return {
    list: function () {
      var devices = phonesRawDevices_(false);
      var locations = {}, cached = CacheService.getScriptCache().get('locs');
      if (cached) { try { locations = JSON.parse(cached); } catch (_) {} }
      return devices.map(function (raw) { return normalize(raw, locations); });
    },
    get: function (id) {
      var found=fullDevice(id);if(!found)return null;var raw=found.raw,known=found.known,light = phonesLightRaw_(raw);
      if (!light.configName && light.configId === known.configId) light.configName = known.configName;
      return normalize(light, null);
    },
    location: phonesLocation_,
    setDescription: function (id, description) { phonesHeadwindRequest_('/rest/private/devices/' + id + '/description', 'post', description); },
    rename: function(id,number,expected){
      var found=fullDevice(id);if(!found)PhonesDomain.fail('NOT_FOUND','Aparelho não encontrado para atualizar o nome.');var raw=found.raw,light=phonesLightRaw_(raw);
      if(raw.number===number)return;
      if(raw.number!==expected.numberBefore||expected.serial&&light.serial!==expected.serial||String(raw.description||'')!==expected.description)PhonesDomain.fail('MDM_CONFLICT','O cadastro mudou antes da renomeação. Atualize e confira o aparelho.');
      if(raw.oldNumber)PhonesDomain.fail('NAME_SYNC_PENDING','O aparelho ainda precisa sincronizar a troca de nome anterior.');
      if(!Number.isInteger(raw.configurationId)||raw.configurationId<1||raw.groups!=null&&!Array.isArray(raw.groups))PhonesDomain.fail('MDM_UNSUPPORTED','O Headwind não forneceu a configuração e os grupos para preservar o cadastro ao renomear.');
      if(typeof number!=='string'||!number.trim()||number.length>100||/[\/?&\r\n]/.test(number))PhonesDomain.fail('INVALID_DEVICE_NAME','O nome gerado não é válido para o Headwind.');
      var peers=phonesRawDevices_(true);if(peers.some(function(device){return device.id!==id&&[device.number,device.oldNumber].some(function(name){return String(name||'').toLowerCase()===number.toLowerCase();});}))PhonesDomain.fail('MDM_NAME_CONFLICT','O nome já está associado a outro aparelho. Confira os cadastros.');
      var payload={id:Number(id),number:number,description:String(raw.description||''),configurationId:raw.configurationId,groups:raw.groups||[],oldNumber:raw.number};
      ['imei','phone','custom1','custom2','custom3'].forEach(function(field){payload[field]=raw[field]==null?null:raw[field];});
      try{phonesHeadwindRequest_('/rest/private/devices','put',payload);}finally{invalidate();}
    },
    confirmNumber:function(before,after){
      if(before===after||typeof getMap_!=='function'||typeof setMap_!=='function')return;
      var map=getMap_(),changed=false;Object.keys(map).forEach(function(cart){if(map[cart]===before){map[cart]=after;changed=true;}});if(changed)setMap_(map);
    },
    invalidate: invalidate
  };
}
function phonesLocation_(raw) {
  var cache = CacheService.getScriptCache(), key = 'phones_loc_v1_' + phonesHash_([raw.id,raw.serial,raw.number].join('|')), cached = cache.get(key);
  if (cached) return JSON.parse(cached);
  var data = phonesHeadwindRequest_('/rest/plugins/devicelog/log/private/search','post',{deviceNumber:raw.number,messageFilter:'location update',applicationFilter:null,dateFrom:null,dateTo:null,pageNum:1,pageSize:50});
  var body = data.data || data, items = body.items || body.logs || (Array.isArray(body) ? body : null);
  if (!Array.isArray(items)) PhonesDomain.fail('LOCATION_UNAVAILABLE','O Headwind não confirmou a consulta de localização. A lista de celulares continua disponível.');
  var latest = null;
  items.forEach(function (row) {
    if (String(row.deviceNumber || '') !== raw.number) return;
    var match = LOC_RX.exec(String(row.message || '')), ts = Number(row.createTime) || Date.parse(row.createTime);
    if (!match || !Number.isFinite(ts) || ts <= 0 || ts > Date.now()+300000) return;
    var lat = Number(match[1]), lon = Number(match[2]), gps = /^GPS/i.test(String(row.message || ''));
    if (Math.abs(lat)>90 || Math.abs(lon)>180) return;
    if (!latest || ts>latest.locTs || ts===latest.locTs && gps) latest = {lat:lat,lon:lon,locTs:ts,locFonte:gps?'GPS':'Rede'};
  });
  var result = latest || {lat:null,lon:null,locTs:null,locFonte:''};cache.put(key,JSON.stringify(result),60);return result;
}
