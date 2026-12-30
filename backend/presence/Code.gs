// =====================================================================
// VAMMO Presence — status online dos celulares (Headwind MDM)
// Web app consumido pelo dashboard do gestor (VAMMOCARRINHOS) via JSONP.
//
// CONFIGURAÇÃO (Script Properties — engrenagem → Configurações do projeto):
//   HMDM_URL       = https://77-42-123-143.nip.io
//   HMDM_LOGIN     = admin
//   HMDM_PASSWORD  = <senha do admin do Headwind>      (NUNCA no código)
//   ONLINE_MIN     = 8   (opcional; minutos s/ sync p/ considerar offline)
//
// Depois de configurar: rode a função  setup  uma vez (autoriza o escopo
// de requisição externa) e confira os logs.
// =====================================================================

function P_() { return PropertiesService.getScriptProperties(); }

function cfg_() {
  var p = P_();
  return {
    url:      (p.getProperty('HMDM_URL') || '').trim().replace(/\/+$/, ''),
    login:    (p.getProperty('HMDM_LOGIN') || '').trim(),
    password: (p.getProperty('HMDM_PASSWORD') || '').trim(),
    onlineMs: (Number(p.getProperty('ONLINE_MIN')) || 15) * 60000
  };
}

// MD5 hex MAIÚSCULO — este Headwind rejeita minúsculo (401)
function md5Up_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('').toUpperCase();
}

function login_() {
  var c = cfg_();
  if (!c.url || !c.login || !c.password) {
    throw new Error('Faltam Script Properties: HMDM_URL / HMDM_LOGIN / HMDM_PASSWORD');
  }
  var r = UrlFetchApp.fetch(c.url + '/rest/public/jwt/login', {
    method: 'post', contentType: 'application/json',
    payload: JSON.stringify({ login: c.login, password: md5Up_(c.password) }),
    muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) throw new Error('Login Headwind HTTP ' + r.getResponseCode());
  var b = JSON.parse(r.getContentText());
  var t = b.id_token || b.token || (b.data && (b.data.id_token || b.data.token));
  if (!t) throw new Error('Login sem id_token');
  return t;
}

// Busca devices do Headwind (com cache de 30s para não martelar o servidor)
function fetchDevices_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('devices');
  if (hit) return JSON.parse(hit);

  var c = cfg_(), token = login_();
  var r = UrlFetchApp.fetch(c.url + '/rest/private/devices/search', {
    method: 'post', contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ pageNum: 1, pageSize: 1000, value: '' }),
    muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) throw new Error('Busca devices HTTP ' + r.getResponseCode());

  var j = JSON.parse(r.getContentText());
  var items = (((j.data || {}).devices || {}).items) || [];
  var now = Date.now();
  var out = items.map(function (d) {
    var last = d.lastUpdate || 0;
    return {
      number: String(d.number),
      // "online" = conectou recentemente (lastUpdate). O statusCode green do
      // Headwind é GRUDENTO (fica verde ~40min+ depois do celular cair), então
      // não serve. A última conexão (lastUpdate) congela quando o celular desliga.
      online: (now - last) < c.onlineMs,
      statusCode: d.statusCode || '',
      lastUpdate: last,
      battery: (d.info && typeof d.info.batteryLevel === 'number') ? d.info.batteryLevel : null,
      email: (d.description && String(d.description).indexOf('@') >= 0) ? String(d.description).trim().toLowerCase() : '',
      imei: (d.info && d.info.imei) ? String(d.info.imei) : '',
      serial: d.serial || '',
      oldNumber: d.oldNumber || '',
      // `info.location` existe no modelo do Headwind mas vem SEMPRE nulo nesta instalação —
      // o agente não preenche. A posição real vem do log (fetchLocations_), casada abaixo.
      lat: null, lon: null, locTs: 0, locFonte: '',
      configId: (d.configurationId != null) ? d.configurationId : null
    };
  });

  // Casa a última posição lida do log do devicelog (chave = número do aparelho).
  // Reaproveita o MESMO token: antes cada refresh fazia DOIS logins no Headwind.
  var locs = fetchLocations_(token);
  out.forEach(function (o) {
    var L = locs[o.number];
    if (L) { o.lat = L.lat; o.lon = L.lon; o.locTs = L.ts; o.locFonte = L.gps ? 'GPS' : 'Rede'; }
  });

  cache.put('devices', JSON.stringify(out), 15);
  return out;
}

// ── ÚLTIMA POSIÇÃO, LIDA DO LOG DO PLUGIN devicelog ───────────────────────────
// O agente NÃO envia a coordenada dentro do deviceInfo — por isso `info.location` vem
// sempre vazio, mesmo com "Rastreamento de localização = GPS" ligado. O que ele faz é
// registrar "GPS location update: lat=..., lon=..." via RemoteLogger, que cai no plugin
// devicelog (instalado aqui). É a única fonte de posição nesta instalação.
// Endpoint: POST /rest/plugins/devicelog/log/private/search
//   body  {deviceNumber, messageFilter, applicationFilter, dateFrom, dateTo, pageNum, pageSize}
//   linha {deviceNumber, createTime, message, severity, applicationPkg}
var LOC_RX = /lat=(-?\d+(?:\.\d+)?),\s*lon=(-?\d+(?:\.\d+)?)/i;

// ⚠ CARGA NO SERVIDOR DE VOCÊS: esta busca varre a tabela de log do Headwind, que cresce
// ~290 linhas/min (146 aparelhos reportando posição ~2x/min). Em 12/08 o painel do Headwind
// ficou lento pra logar e eu reduzi meu peso por precaução: cache de 5min em vez de 1min, e
// token reaproveitado (antes eram 2 logins por refresh). Se precisar aliviar mais, suba
// LOC_CACHE_S ou pare de chamar fetchLocations_ — o resto do devices continua funcionando.
var LOC_CACHE_S = 300;

function fetchLocations_(tokenExistente) {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('locs');
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }

  var out = {};
  try {
    var c = cfg_(), token = tokenExistente || login_();
    var r = UrlFetchApp.fetch(c.url + '/rest/plugins/devicelog/log/private/search', {
      method: 'post', contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + token },
      payload: JSON.stringify({
        deviceNumber: null, messageFilter: 'location update', applicationFilter: null,
        dateFrom: null, dateTo: null, pageNum: 1, pageSize: 1000
      }),
      muteHttpExceptions: true
    });
    if (r.getResponseCode() !== 200) return out;
    var j = JSON.parse(r.getContentText());
    var d = j.data || j;
    var items = d.items || d.logs || (Array.isArray(d) ? d : []);
    items.forEach(function (it) {
      var num = String(it.deviceNumber || '');
      var m = LOC_RX.exec(String(it.message || ''));
      if (!num || !m) return;
      var ts = Number(it.createTime) || 0;
      // GPS ganha do Network quando os dois chegam no mesmo instante (é mais preciso)
      var gps = /^GPS/i.test(String(it.message || ''));
      var prev = out[num];
      if (!prev || ts > prev.ts || (ts === prev.ts && gps && !prev.gps)) {
        out[num] = { lat: parseFloat(m[1]), lon: parseFloat(m[2]), ts: ts, gps: gps };
      }
    });
  } catch (e) { return out; }
  cache.put('locs', JSON.stringify(out), LOC_CACHE_S);
  return out;
}

function getMap_() { try { return JSON.parse(P_().getProperty('CART_DEVICE_MAP') || '{}'); } catch (e) { return {}; } }
function setMap_(m) { P_().setProperty('CART_DEVICE_MAP', JSON.stringify(m)); }

function out_(obj, cb) {
  var body = cb ? cb + '(' + JSON.stringify(obj) + ')' : JSON.stringify(obj);
  return ContentService.createTextOutput(body)
    .setMimeType(cb ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON);
}

function doGet(e) {
  var p = (e && e.parameter) || {}, a = p.action || '', cb = p.callback || '';
  try {
    if (a === 'ping')    return out_({ ok: true, ts: new Date().toISOString() }, cb);
    if (a === 'phones.health') return out_({ok:true,lifecycle:typeof PhonesLifecycle!=='undefined',physicalInventory:true,repairReturn:true,automaticDeviceNames:typeof PhonesDomain.numberFor==='function',damageApproval:typeof PhonesDomain.canApprove==='function',offboarding:typeof PhonesOffboarding!=='undefined',enrollment:typeof phonesMdmQr_==='function',iagoChat:typeof agentChat_==='function',cartAccessChecks:typeof CartAccess!=='undefined',iagoBackwardNc:typeof AgentDomain.investigateNc==='function',iagoBudget:typeof iagoBillableResponse_==='function',iagoBaseControls:typeof iagoSaveBase_==='function',iagoNcEnabledBaseCount:PHONES_BASES.filter(function(base){return iagoNcEnabled_(base);}).length,iagoMonthlyLimitUSD:IAGO_MONTHLY_LIMIT_MICROS/1000000,offboardingSource:phonesHealthTerminated_(),peopleRegister:typeof phonesPeopleDirectory_==='function',peopleRegisterSource:phonesHealthActive_()},cb);
    if (a === 'devices') return out_({ ok: true, devices: fetchDevices_().map(function(d) { return { number: d.number, email: PhonesDomain.owner(d.email), online: d.online, battery: d.battery, lastUpdate: d.lastUpdate }; }) }, cb);
    if (a === 'map')     return out_({ ok: true, map: getMap_() }, cb);

    if (a === 'setMap') {
      var cart = p.cart || '';
      if (!cart) return out_({ ok: false, error: 'cart ausente' }, cb);
      var m = getMap_();
      if (p.device) m[cart] = String(p.device); else delete m[cart];
      setMap_(m);
      return out_({ ok: true, map: m }, cb);
    }

    if (a === 'status') {
      var devs = fetchDevices_(), byNum = {};
      devs.forEach(function (d) { byNum[d.number] = d; });
      var map = getMap_(), res = {};
      Object.keys(map).forEach(function (cart) {
        var d = byNum[map[cart]];
        res[cart] = d
          ? { device: map[cart], online: d.online, statusCode: d.statusCode, lastUpdate: d.lastUpdate }
          : { device: map[cart], online: false, statusCode: 'unknown', lastUpdate: 0 };
      });
      return out_({ ok: true, status: res, ts: Date.now() }, cb);
    }

    if (a === 'perfisGet') {
      var pj = P_().getProperty('PERFIS_CONFIG');
      var pcfg = null; try { pcfg = pj ? JSON.parse(pj) : null; } catch (e) {}
      return out_({ ok: true, config: pcfg }, cb);
    }

    // 22/12/2026: status de moto por mecânico desligado (o app mostra só carrinho e celular).
    if (a === 'osStatus') {
      return out_({ ok: false, error: 'Desativado: o app mostra só carrinho e celular.' }, cb);
    }

    return out_({ ok: true, service: 'vammo-presence' }, cb);
  } catch (err) {
    return out_({ ok: false, error: String(err) }, cb);
  }
}

// === Metabase: só o cadastro de mecânicos (mechanics_r), lido por PhonesOffboarding.gs ===
// Chave na Script Property METABASE_API_KEY, nunca no código. DB 137 = Vammo Replicated.
// 22/12/2026: o status de moto por mecânico (osStatus) foi desligado; o app mostra só carrinho e celular.
var MB_URL = 'https://metabase.vammo.com';
var MB_DB_ID = 137;

// Salva os perfis de carrinho (POST do gestor — config grande não cabe em GET)
function doPost(e) {
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    // Resumo só de contagens para a RDR do coordenador (rdr-manutencao), com chave própria. 29/12/2026.
    if (data._action === 'rdr.desvios') return out_(rdrDesviosDispatch_(data), '');
    if (String(data._action || '').indexOf('phones.') === 0) return out_(phonesDispatch_(data), '');
    if (String(data._action || '').indexOf('agent.') === 0) return out_(agentDispatch_(data), '');
    if (data._action === 'perfisSet') {
      P_().setProperty('PERFIS_CONFIG', JSON.stringify(data.config || {}));
      return out_({ ok: true });
    }
    return out_({ ok: false, error: 'acao desconhecida' });
  } catch (err) {
    return out_({ ok: false, error: String(err) }, '');
  }
}

// Rode 1x no editor: autoriza o escopo de requisição externa e testa o login.
function setup() {
  var d = fetchDevices_();
  Logger.log('OK — ' + d.length + ' devices. Amostra:');
  Logger.log(JSON.stringify(d.slice(0, 3), null, 2));
}
