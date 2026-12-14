// =====================================================================
// FROTA HEADWIND → planilha "Frota Headwind" (relatório automático dos celulares)
//
// Abas:
//   Resumo    — contagem por configuração (online / 24h / 1–7 dias / parado)
//   Frota     — 1 linha por celular; reescrita de hora em hora
//   Alertas   — serial trocado ou repetido, parado >7 dias, nunca conectou
//   Histórico — 1 foto por dia (1 linha por celular por dia); só acrescenta
//
// Gatilhos (instalados por setupFrota):
//   atualizarFrota — de hora em hora: Resumo, Frota e Alertas
//   fotoDiaria     — todo dia entre 23h e 24h: o mesmo + foto do dia no Histórico
//
// Primeira vez: rode  setupFrota  no editor. Autoriza os escopos novos (planilha +
// gatilhos), cria a planilha se a Script Property FROTA_SHEET_ID não existir,
// instala os gatilhos e já grava a 1ª foto do Histórico.
// Usa login_ / cfg_ / fetchLocations_ do Code.gs.
// =====================================================================

var FROTA_TZ = 'America/Sao_Paulo';
var FROTA_NOME = 'Frota Headwind';
// GAS dos carrinhos (gas-mecanicos): registrosRange = check-in/out por período, sem auth.
// Script Property CARRINHOS_URL sobrepõe, se um dia mudar.
var FROTA_CARRINHOS_URL = 'https://script.google.com/macros/s/AKfycbx9npOLbFbx0rqiimfhMO35MHf9GMp7sgQX5D4SpDf_wm4jl88vi1CsI_7q0ZXNujeBBg/exec';
var FROTA_CHECKIN_DIAS = 30;
var FROTA_PARADO_DIAS = 7;
// Prefixo do carrinho → base (mesma tabela BASE_PREFIX do gestor)
var FROTA_PREFIXO_BASE = { MC: 'Mooca', OC: 'Osasco', SC: 'SBC', SM: 'São Mateus' };
// Formato de célula do Sheets (mm depois de hh = minuto). O Utilities.formatDate é Java: dd/MM/yyyy HH:mm.
var FROTA_FMT_DATAHORA = 'dd/mm/yyyy hh:mm';
var FROTA_FMT_DATA = 'dd/mm/yyyy';
var FROTA_ABAS = ['Resumo', 'Frota', 'Alertas', 'Histórico'];

var FROTA_COLS = [
  'Aparelho', 'Descrição', 'Configuração', 'Grupo', 'Status', 'Último sync', 'Dias sem sync',
  'Bateria %', 'Modelo', 'Android', 'Launcher', 'Serial', 'IMEI', 'IP público', 'Cadastrado em',
  'Nº anterior', 'Mecânico (check-in)', 'Último check-in', 'Carrinho', 'Base do check-in',
  'Bases (30 dias)', 'Lat', 'Lon', 'Posição em', 'Fonte posição', 'Mapa'
];
var FROTA_HIST_COLS = [
  'Data', 'Aparelho', 'Descrição', 'Configuração', 'Status', 'Último sync', 'Dias sem sync',
  'Bateria %', 'Modelo', 'Android', 'Serial', 'IMEI', 'IP público', 'Mecânico (check-in)',
  'Último check-in', 'Carrinho', 'Base do check-in', 'Lat', 'Lon', 'Posição em'
];
var FROTA_ALERTA_COLS = ['Alerta', 'Aparelho', 'Descrição', 'Configuração', 'Detalhe', 'Último sync'];
// Gravadas como texto puro: senão "0123" vira 123 e o IMEI vira notação científica
var FROTA_COLS_TEXTO = ['Aparelho', 'Descrição', 'Android', 'Launcher', 'Serial', 'IMEI', 'IP público', 'Nº anterior', 'Carrinho'];
var FROTA_COLS_DATA = ['Último sync', 'Cadastrado em', 'Último check-in', 'Posição em'];
var FROTA_STATUS = ['Online', 'Últimas 24h', '1–7 dias', 'Parado >7 dias', 'Nunca conectou'];

function atualizarFrota() { frotaRodar_(false); }
function fotoDiaria()     { frotaRodar_(true); }

// Rode 1x no editor. Pode rodar de novo: reinstala os gatilhos sem duplicar.
function setupFrota() {
  var ss = frotaPlanilha_(true);
  frotaCores_(ss);
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var f = t.getHandlerFunction();
    if (f === 'atualizarFrota' || f === 'fotoDiaria') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('atualizarFrota').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('fotoDiaria').timeBased().atHour(23).everyDays(1).inTimezone(FROTA_TZ).create();
  fotoDiaria();
  Logger.log('Planilha: ' + ss.getUrl());
}

function frotaRodar_(comFoto) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(120000)) throw new Error('Outra atualização da frota ainda está rodando');
  var ss = frotaPlanilha_(false);
  try {
    var shFrota = ss.getSheetByName('Frota');
    var col = frotaColetar_(frotaLerAnterior_(shFrota));
    var alertas = frotaAlertas_(col.linhas, frotaLerFotoAnterior_(ss.getSheetByName('Histórico')));
    frotaEscrever_(shFrota, FROTA_COLS, col.linhas);
    frotaEscrever_(ss.getSheetByName('Alertas'), FROTA_ALERTA_COLS, alertas);
    frotaResumo_(ss.getSheetByName('Resumo'), col.linhas, alertas, col.avisos);
    if (comFoto) frotaFoto_(ss.getSheetByName('Histórico'), col.linhas);
  } catch (err) {
    // Os dados da última rodada boa ficam; o aviso em vermelho diz que esta falhou.
    try {
      ss.getSheetByName('Resumo').getRange('A2')
        .setValue('⚠ Falhou em ' + Utilities.formatDate(new Date(), FROTA_TZ, 'dd/MM/yyyy HH:mm') + ': ' + err)
        .setFontColor('#C62828').setFontWeight('bold');
    } catch (e) {}
    throw err;
  } finally {
    lock.releaseLock();
  }
}

// Só o setup cria. No gatilho, sem planilha = erro visível (nunca recria uma planilha nova
// por causa de uma falha passageira do Drive).
function frotaPlanilha_(podeCriar) {
  var id = P_().getProperty('FROTA_SHEET_ID'), ss;
  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else if (podeCriar) {
    ss = SpreadsheetApp.create(FROTA_NOME);
    ss.setSpreadsheetTimeZone(FROTA_TZ);
    ss.setSpreadsheetLocale('pt_BR');
    var padrao = ss.getSheets()[0];
    FROTA_ABAS.forEach(function (n, i) { ss.insertSheet(n, i); });
    ss.deleteSheet(padrao);
    P_().setProperty('FROTA_SHEET_ID', ss.getId());
  } else {
    throw new Error('FROTA_SHEET_ID ausente — rode setupFrota no editor');
  }
  FROTA_ABAS.forEach(function (n) { if (!ss.getSheetByName(n)) ss.insertSheet(n); });
  return ss;
}

// ── COLETA ────────────────────────────────────────────────────────────────────
function frotaColetar_(anterior) {
  var c = cfg_(), token = login_(), auth = { Authorization: 'Bearer ' + token };
  var avisos = [];

  var cfgNome = {};
  var rc = UrlFetchApp.fetch(c.url + '/rest/private/configurations/list', { headers: auth, muteHttpExceptions: true });
  if (rc.getResponseCode() === 200) {
    frotaLista_(JSON.parse(rc.getContentText())).forEach(function (x) { cfgNome[x.id] = x.name; });
  } else {
    avisos.push('nomes das configurações indisponíveis (HTTP ' + rc.getResponseCode() + ')');
  }

  var items = frotaDevices_(c, auth);
  var locs = fetchLocations_(token);
  if (!Object.keys(locs).length) avisos.push('nenhuma posição nova no log do Headwind (mantida a última conhecida)');
  var checkins = frotaCheckins_();
  if (!checkins) avisos.push('check-ins dos carrinhos indisponíveis nesta rodada');
  var tok = frotaTokensDoMapa_(checkins);

  var agora = Date.now();
  var linhas = items.map(function (d) {
    var info = d.info || {};
    var num = String(d.number || '');
    var desc = String(d.description || '').trim();
    var email = desc.indexOf('@') >= 0 ? desc.toLowerCase() : '';
    var last = Number(d.lastUpdate) || 0;
    var dias = last ? (agora - last) / 864e5 : null;
    // Online = janela no lastUpdate, igual ao fetchDevices_ (o statusCode green é grudento)
    var status = !last ? 'Nunca conectou'
      : (agora - last) < c.onlineMs ? 'Online'
      : dias < 1 ? 'Últimas 24h'
      : dias <= FROTA_PARADO_DIAS ? '1–7 dias' : 'Parado >7 dias';

    // Posição: a do log desta rodada; sem ela, a última conhecida (lida da aba Frota antes de regravar)
    var L = locs[num], ant = anterior[num];
    var pos = L ? { lat: Math.round(L.lat * 1e6) / 1e6, lon: Math.round(L.lon * 1e6) / 1e6, em: L.ts ? new Date(L.ts) : '', fonte: L.gps ? 'GPS' : 'Rede' }
      : (ant && ant.lat !== '' ? ant : null);

    var chave = frotaChaveMecanico_(email, num, checkins, tok);
    var ck = chave ? checkins[chave] : null;
    var bases = ck ? Object.keys(ck.bases).sort(function (a, b) { return ck.bases[b].localeCompare(ck.bases[a]); }) : [];

    return {
      'Aparelho': num,
      'Descrição': desc,
      'Configuração': cfgNome[d.configurationId] || (d.configurationId != null ? 'config ' + d.configurationId : ''),
      'Grupo': (d.groups || []).map(function (g) { return g.name; }).join(', '),
      'Status': status,
      'Último sync': last ? new Date(last) : '',
      'Dias sem sync': dias === null ? '' : Math.round(dias * 10) / 10,
      'Bateria %': typeof info.batteryLevel === 'number' ? info.batteryLevel : '',
      'Modelo': info.model || '',
      'Android': d.androidVersion || info.androidVersion || '',
      'Launcher': d.launcherVersion || '',
      'Serial': d.serial || info.serial || '',
      'IMEI': info.imei || '',
      'IP público': d.publicIp || '',
      'Cadastrado em': d.enrollTime ? new Date(d.enrollTime) : '',
      'Nº anterior': d.oldNumber || '',
      'Mecânico (check-in)': chave,
      'Último check-in': ck ? new Date(ck.ts) : '',
      'Carrinho': ck ? ck.carrinho : '',
      'Base do check-in': ck ? ck.base : '',
      'Bases (30 dias)': bases.join(', '),
      'Lat': pos ? pos.lat : '',
      'Lon': pos ? pos.lon : '',
      'Posição em': pos ? pos.em : '',
      'Fonte posição': pos ? pos.fonte : '',
      'Mapa': pos ? 'https://maps.google.com/?q=' + pos.lat + ',' + pos.lon : '',
      _dias: dias
    };
  });
  linhas.sort(function (a, b) {
    return String(a['Configuração']).localeCompare(String(b['Configuração'])) || a['Aparelho'].localeCompare(b['Aparelho']);
  });
  return { linhas: linhas, avisos: avisos };
}

function frotaLista_(j) {
  return Array.isArray(j) ? j : (j && Array.isArray(j.data) ? j.data : []);
}

// Busca paginada. Para quando a página vem incompleta ou não traz id novo (se o servidor
// ignorar pageNum, não fica em loop repetindo a 1ª página).
function frotaDevices_(c, auth) {
  var vistos = {}, out = [], PS = 500;
  for (var pg = 1; pg <= 20; pg++) {
    var r = UrlFetchApp.fetch(c.url + '/rest/private/devices/search', {
      method: 'post', contentType: 'application/json', headers: auth,
      payload: JSON.stringify({ pageNum: pg, pageSize: PS, value: '' }),
      muteHttpExceptions: true
    });
    if (r.getResponseCode() !== 200) throw new Error('Busca devices HTTP ' + r.getResponseCode());
    var lote = (((JSON.parse(r.getContentText()).data || {}).devices || {}).items) || [];
    var novos = 0;
    lote.forEach(function (d) { if (!vistos[d.id]) { vistos[d.id] = 1; out.push(d); novos++; } });
    if (lote.length < PS || !novos) break;
  }
  // 0 aparelhos = Headwind com problema; não apaga a aba Frota com uma lista vazia
  if (!out.length) throw new Error('Headwind devolveu 0 aparelhos');
  return out;
}

// e-mail do mecânico → { ts, carrinho, base, bases: {base: ts} } do último CHECK-IN em 30 dias.
// null = GAS dos carrinhos não respondeu (as colunas de check-in ficam vazias nesta rodada).
function frotaCheckins_() {
  var url = (P_().getProperty('CARRINHOS_URL') || FROTA_CARRINHOS_URL).trim();
  var agora = new Date();
  var ini = Utilities.formatDate(new Date(agora.getTime() - FROTA_CHECKIN_DIAS * 864e5), FROTA_TZ, 'yyyy-MM-dd');
  var fim = Utilities.formatDate(agora, FROTA_TZ, 'yyyy-MM-dd');
  var regs;
  try {
    var r = UrlFetchApp.fetch(url + '?action=registrosRange&ini=' + ini + '&fim=' + fim, { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return null;
    regs = JSON.parse(r.getContentText()).regs;
  } catch (e) { return null; }
  if (!Array.isArray(regs)) return null;
  var mapa = {};
  regs.forEach(function (x) {
    if (x.tipo !== 'checkin' || !x.carrinho) return;
    var m = String(x.mecanico || '').toLowerCase().trim();
    if (!m) return;
    var ts = String(x.ts || ''), base = frotaBaseDoCarrinho_(x.carrinho);
    var e = mapa[m] || (mapa[m] = { ts: '', carrinho: '', base: '', bases: {} });
    if (ts > e.ts) { e.ts = ts; e.carrinho = String(x.carrinho); e.base = base; }
    if (base && (!e.bases[base] || ts > e.bases[base])) e.bases[base] = ts;
  });
  return mapa;
}

function frotaBaseDoCarrinho_(nome) {
  var raw = String(nome || '').toUpperCase().replace(/[\s\-_]+/g, '');
  if (/^0C\d+$/.test(raw)) raw = 'OC' + raw.slice(2);   // QR impresso com zero no lugar do O
  return FROTA_PREFIXO_BASE[raw.slice(0, 2)] || '';
}

// ── DONO DO APARELHO (mesma regra do gestor: mecDevice / deviceUltimoCarrinho) ──
// "nome.sobrenome@vammo.com" ou nome livre → ['nome','sobrenome',...]
function frotaTokens_(s) {
  var v = String(s || '');
  if (v.indexOf('@') >= 0) v = v.split('@')[0].replace(/[._]+/g, ' ');
  return v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
}

// true se a e b diferem em no máx. 1 letra (typo) — exige token >= 3 letras
function frotaPerto_(a, b) {
  if (a === b) return true;
  var la = a.length, lb = b.length;
  if (la < 3 || lb < 3 || Math.abs(la - lb) > 1) return false;
  var i = 0, j = 0, ed = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++ed > 1) return false;
    if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
  }
  if (i < la || j < lb) ed++;
  return ed <= 1;
}

function frotaTokensDoMapa_(mapa) {
  var out = {};
  Object.keys(mapa || {}).forEach(function (em) { out[em] = frotaTokens_(em); });
  return out;
}

// 1º e-mail do Headwind (exato, ou só a parte antes do @ p/ typo de domínio);
// 2º NOME do aparelho contra o e-mail (1º e último nome); 3º o mesmo tolerando 1 letra.
function frotaChaveMecanico_(email, numero, mapa, tok) {
  if (!mapa) return '';
  if (email && mapa[email]) return email;
  var em;
  if (email) {
    var lp = email.split('@')[0];
    for (em in mapa) if (em.split('@')[0] === lp) return em;
  }
  var dt = frotaTokens_(numero);
  if (dt.length < 2) return '';
  var f = dt[0], l = dt[dt.length - 1];
  for (em in tok) { var t = tok[em]; if (t.length >= 2 && t[0] === f && t[t.length - 1] === l) return em; }
  for (em in tok) { var u = tok[em]; if (u.length >= 2 && frotaPerto_(u[0], f) && frotaPerto_(u[u.length - 1], l)) return em; }
  return '';
}

// ── ALERTAS ───────────────────────────────────────────────────────────────────
// fotoAnterior = { aparelho: serial } da última foto diária ANTERIOR a hoje.
function frotaAlertas_(linhas, fotoAnterior) {
  var out = [];
  function al(tipo, o, det) {
    return { 'Alerta': tipo, 'Aparelho': o['Aparelho'], 'Descrição': o['Descrição'],
      'Configuração': o['Configuração'], 'Detalhe': det, 'Último sync': o['Último sync'] };
  }
  // 1) mesmo cadastro, serial diferente da foto anterior = QR reaproveitado (caso m5555) ou celular trocado
  linhas.forEach(function (o) {
    var s0 = fotoAnterior[o['Aparelho']];
    if (s0 && o['Serial'] && s0 !== o['Serial']) {
      out.push(al('Serial mudou', o, 'foto anterior: ' + s0 + ' → agora: ' + o['Serial'] + ' (QR reaproveitado ou celular trocado)'));
    }
  });
  // 2) mesmo serial em 2+ cadastros = celular resetado e recadastrado (o registro velho ficou),
  //    ou dois cadastros sincronizando do mesmo aparelho
  var porSerial = {};
  linhas.forEach(function (o) { if (o['Serial']) (porSerial[o['Serial']] = porSerial[o['Serial']] || []).push(o); });
  Object.keys(porSerial).forEach(function (s) {
    var g = porSerial[s];
    if (g.length < 2) return;
    g.forEach(function (o) {
      var outros = g.filter(function (x) { return x !== o; }).map(function (x) { return x['Aparelho'] + ' (' + x['Status'] + ')'; });
      out.push(al('Serial em 2+ cadastros', o, 'serial ' + s + ' também em: ' + outros.join(', ')));
    });
  });
  // 3) sem sync
  linhas.forEach(function (o) {
    if (o['Status'] !== 'Nunca conectou') return;
    out.push(al('Nunca conectou', o, o['Cadastrado em']
      ? 'cadastrado em ' + Utilities.formatDate(o['Cadastrado em'], FROTA_TZ, 'dd/MM/yyyy')
      : 'cadastro criado no painel, nenhum celular entrou nele'));
  });
  linhas.filter(function (o) { return o['Status'] === 'Parado >7 dias'; })
    .sort(function (a, b) { return b._dias - a._dias; })
    .forEach(function (o) { out.push(al('Parado >7 dias', o, 'sem sync há ' + Math.floor(o._dias) + ' dias')); });
  return out;
}

// ── LEITURA DO QUE JÁ ESTÁ NA PLANILHA ────────────────────────────────────────
// Última posição conhecida por aparelho (a aba Frota antes de ser regravada).
function frotaLerAnterior_(sh) {
  var out = {}, lr = sh.getLastRow(), lc = sh.getLastColumn();
  if (lr < 2 || lc < 1) return out;
  var v = sh.getRange(1, 1, lr, lc).getValues(), h = v[0];
  var iA = h.indexOf('Aparelho'), iLa = h.indexOf('Lat'), iLo = h.indexOf('Lon'),
      iP = h.indexOf('Posição em'), iF = h.indexOf('Fonte posição');
  if (iA < 0 || iLa < 0 || iLo < 0) return out;
  for (var i = 1; i < v.length; i++) {
    var a = String(v[i][iA]);
    if (!a || v[i][iLa] === '') continue;
    out[a] = { lat: v[i][iLa], lon: v[i][iLo], em: iP >= 0 ? v[i][iP] : '', fonte: iF >= 0 ? v[i][iF] : '' };
  }
  return out;
}

// { aparelho: serial } da foto diária mais recente que NÃO seja a de hoje.
function frotaLerFotoAnterior_(sh) {
  var out = {}, lr = sh.getLastRow(), lc = sh.getLastColumn();
  if (lr < 2) return out;
  var h = sh.getRange(1, 1, 1, lc).getValues()[0];
  var iA = h.indexOf('Aparelho'), iS = h.indexOf('Serial');
  if (iA < 0 || iS < 0) return out;
  var hoje = Utilities.formatDate(new Date(), FROTA_TZ, 'yyyy-MM-dd');
  var n = Math.min(lr - 1, 3000);
  var v = sh.getRange(lr - n + 1, 1, n, lc).getValues(), alvo = '';
  for (var i = v.length - 1; i >= 0; i--) {
    var d = frotaDia_(v[i][0]);
    if (!d || d === hoje) continue;
    if (!alvo) alvo = d;
    if (d !== alvo) break;
    out[String(v[i][iA])] = String(v[i][iS]);
  }
  return out;
}

function frotaDia_(v) {
  return v && typeof v.getTime === 'function' ? Utilities.formatDate(v, FROTA_TZ, 'yyyy-MM-dd') : '';
}

// ── ESCRITA ───────────────────────────────────────────────────────────────────
function frotaEscrever_(sh, cols, objs) {
  var vals = [cols].concat(objs.map(function (o) {
    return cols.map(function (k) { var v = o[k]; return v == null ? '' : v; });
  }));
  frotaGarantirTamanho_(sh, vals.length, cols.length);
  sh.clearContents();
  frotaFormatos_(sh, cols, 2, vals.length - 1);   // texto/data ANTES de gravar
  sh.getRange(1, 1, vals.length, cols.length).setValues(vals);
  frotaCabecalho_(sh, cols.length);
  frotaFiltro_(sh, vals.length, cols.length);
}

// Foto do dia no Histórico. Se a data de hoje já está gravada (ex.: o setup rodou à tarde),
// a foto das 23h substitui a anterior — fica 1 foto por dia.
function frotaFoto_(sh, linhas) {
  var cols = FROTA_HIST_COLS, nc = cols.length;
  var hoje = Utilities.formatDate(new Date(), FROTA_TZ, 'yyyy-MM-dd');
  var dataHoje = Utilities.parseDate(hoje, FROTA_TZ, 'yyyy-MM-dd');
  if (sh.getLastRow() === 0) {
    frotaGarantirTamanho_(sh, 1, nc);
    sh.getRange(1, 1, 1, nc).setValues([cols]);
    frotaCabecalho_(sh, nc);
  }
  var lr = sh.getLastRow(), k = 0;
  if (lr > 1) {
    var n = Math.min(lr - 1, 3000);
    var a = sh.getRange(lr - n + 1, 1, n, 1).getValues();
    for (var i = a.length - 1; i >= 0 && frotaDia_(a[i][0]) === hoje; i--) k++;
    if (k) sh.getRange(lr - k + 1, 1, k, nc).clearContent();
  }
  var vals = linhas.map(function (o) {
    return cols.map(function (c) { if (c === 'Data') return dataHoje; var v = o[c]; return v == null ? '' : v; });
  });
  var r0 = lr - k + 1;
  frotaGarantirTamanho_(sh, r0 + vals.length - 1, nc);
  frotaFormatos_(sh, cols, r0, vals.length);
  sh.getRange(r0, 1, vals.length, nc).setValues(vals);
}

function frotaResumo_(sh, linhas, alertas, avisos) {
  function zerado(nome) {
    var o = { nome: nome, total: 0, comPos: 0, comDono: 0 };
    FROTA_STATUS.forEach(function (s) { o[s] = 0; });
    return o;
  }
  var porCfg = {}, tot = zerado('TOTAL');
  linhas.forEach(function (o) {
    var k = o['Configuração'] || '(sem configuração)';
    var g = porCfg[k] || (porCfg[k] = zerado(k));
    [g, tot].forEach(function (x) {
      x.total++;
      x[o['Status']]++;
      if (o['Lat'] !== '') x.comPos++;
      if (o['Mecânico (check-in)']) x.comDono++;
    });
  });
  var cab = ['Configuração', 'Total'].concat(FROTA_STATUS).concat(['Com posição', 'Com check-in (30 dias)']);
  var nc = cab.length;
  var tabela = Object.keys(porCfg).map(function (k) { return porCfg[k]; })
    .sort(function (a, b) { return b.total - a.total; })
    .concat([tot])
    .map(function (x) {
      return [x.nome, x.total].concat(FROTA_STATUS.map(function (s) { return x[s]; })).concat([x.comPos, x.comDono]);
    });
  var porAlerta = {};
  alertas.forEach(function (a) { porAlerta[a['Alerta']] = (porAlerta[a['Alerta']] || 0) + 1; });

  var vals = [];
  function lin(arr) { arr = arr.slice(); while (arr.length < nc) arr.push(''); vals.push(arr); }
  lin(['Atualizado em', new Date()]);
  lin([avisos.length ? '⚠ ' + avisos.join(' · ') : '']);
  lin([]);
  lin(cab);
  tabela.forEach(lin);
  lin([]);
  lin(['Alertas', 'Qtde']);
  Object.keys(porAlerta).forEach(function (k) { lin([k, porAlerta[k]]); });
  if (!alertas.length) lin(['(nenhum)', 0]);
  lin([]);
  lin(['Online = sincronizou nos últimos ' + Math.round(cfg_().onlineMs / 60000) + ' min · Últimas 24h = não está online, mas sincronizou no último dia.']);
  lin(['Resumo, Frota e Alertas: de hora em hora. Histórico: 1 foto por dia (~23h). Check-in = app dos carrinhos, últimos ' + FROTA_CHECKIN_DIAS + ' dias.']);

  sh.clear();   // formato também: o layout muda conforme o nº de configurações
  frotaGarantirTamanho_(sh, vals.length, nc);
  sh.getRange(1, 1, vals.length, nc).setValues(vals);
  sh.getRange(1, 1).setFontWeight('bold');
  sh.getRange(1, 2).setNumberFormat(FROTA_FMT_DATAHORA).setHorizontalAlignment('left');
  if (avisos.length) sh.getRange(2, 1).setFontColor('#C62828').setFontWeight('bold');
  sh.getRange(4, 1, 1, nc).setFontWeight('bold').setBackground('#00B4E5');
  sh.getRange(4 + tabela.length, 1, 1, nc).setFontWeight('bold');                 // TOTAL
  sh.getRange(4 + tabela.length + 2, 1, 1, 2).setFontWeight('bold').setBackground('#00B4E5');
  sh.setFrozenRows(0);
}

// ── FORMATO ───────────────────────────────────────────────────────────────────
function frotaGarantirTamanho_(sh, nl, nc) {
  if (sh.getMaxRows() < nl) sh.insertRowsAfter(sh.getMaxRows(), nl - sh.getMaxRows());
  if (sh.getMaxColumns() < nc) sh.insertColumnsAfter(sh.getMaxColumns(), nc - sh.getMaxColumns());
}

function frotaFormatos_(sh, cols, r0, n) {
  if (n < 1) return;
  cols.forEach(function (k, j) {
    var f = FROTA_COLS_TEXTO.indexOf(k) >= 0 ? '@'
      : FROTA_COLS_DATA.indexOf(k) >= 0 ? FROTA_FMT_DATAHORA
      : k === 'Data' ? FROTA_FMT_DATA : '';
    if (f) sh.getRange(r0, j + 1, n, 1).setNumberFormat(f);
  });
}

function frotaCabecalho_(sh, nc) {
  sh.getRange(1, 1, 1, nc).setFontWeight('bold').setBackground('#00B4E5').setFontColor('#000000');
  sh.setFrozenRows(1);
}

// Filtro no cabeçalho: cria na 1ª vez; depois reaplica os critérios que a pessoa deixou (o filtro
// do Sheets não se reavalia quando o script regrava os valores) e estica se a frota cresceu.
function frotaFiltro_(sh, nl, nc) {
  var f = sh.getFilter(), crit = {};
  if (f) {
    var r = f.getRange();
    for (var c = r.getColumn(); c <= r.getLastColumn(); c++) {
      var cr = f.getColumnFilterCriteria(c);
      if (cr) crit[c] = cr;
    }
    if (r.getNumRows() >= nl && r.getNumColumns() === nc) {
      Object.keys(crit).forEach(function (k) { f.setColumnFilterCriteria(Number(k), crit[k]); });
      return;
    }
    f.remove();
  }
  f = sh.getRange(1, 1, Math.max(nl, 2), nc).createFilter();   // ao menos 1 linha abaixo do cabeçalho (aba Alertas pode vir vazia)
  Object.keys(crit).forEach(function (k) { f.setColumnFilterCriteria(Number(k), crit[k]); });
}

// Cor por status na aba Frota (coluna inteira: vale para as linhas que entrarem depois).
function frotaCores_(ss) {
  var sh = ss.getSheetByName('Frota');
  var letra = String.fromCharCode(64 + FROTA_COLS.indexOf('Status') + 1);
  var r = sh.getRange(letra + '2:' + letra);
  var cores = { 'Online': '#D9F5E3', 'Últimas 24h': '#E3F6FC', '1–7 dias': '#FFF4D6', 'Parado >7 dias': '#FDE2E1', 'Nunca conectou': '#EEEEEE' };
  sh.setConditionalFormatRules(Object.keys(cores).map(function (t) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(t).setBackground(cores[t]).setRanges([r]).build();
  }));
}
