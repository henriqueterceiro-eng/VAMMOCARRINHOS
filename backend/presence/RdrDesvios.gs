/* Read-only summary for the coordinator's daily RDR (rdr-manutencao, Vammo Apps), 29/12/2026.
 * Counts per base only: no names, no e-mails, no device or cart ids leave this route.
 * The caller proves itself with the RDR_DESVIOS_KEY script property, set in the editor and
 * never written in code. Without the property the route answers NOT_CONFIGURED.
 *   NCs: open carrinho NCs, the same reading as the IAgo (agentReadOpenNCs_ / agentBaseNCs_).
 *   Celulares: phones still in the name of a dismissed employee (the red part of the board of
 *   the phones screen) and how many of them passed the 48-hour deadline.
 *   Cadastro: phones with a registration divergence, by the IAgo rule (see below).
 *   Movimento (ncs.movimento, celulares.movimento): per São Paulo day of the last 8 days, NCs opened
 *   and resolved, phones of employees dismissed and phones collected. Each fails apart ({erro}). */
var RDR_DESVIOS_PROPERTY = 'RDR_DESVIOS_KEY';

function rdrDesviosKeyOk_(given) {
  var expected = String(P_().getProperty(RDR_DESVIOS_PROPERTY) || '');
  if (expected.length < 32) PhonesDomain.fail('NOT_CONFIGURED', 'O resumo da RDR ainda não foi liberado neste conector.');
  given = String(given || '');
  if (given.length !== expected.length) return false;
  var diff = 0;
  for (var i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

// Central reading of every base. It only reads: no approval role, no write.
function rdrDesviosActor_() {
  return { sub: 'rdr-desvios', email: '', central: true, bases: PHONES_BASES.slice(), approverBases: [], manager: false };
}

// The same counting as the board of the phones screen (assets/js/phones.js, renderBoard and
// lifeStage): "a recolher" and "atrasados". local/rdr-desvios.test.cjs runs both on one fixture.
function rdrDesviosPhones_(devices, bases) {
  var out = {};
  bases.forEach(function (base) {
    var here = devices.filter(function (item) { return !item.registrationCandidateFor && item.base === base; });
    var collect = here.filter(function (item) { return item.offboarding && (!item.lifecycle || item.lifecycle.status === 'normal'); });
    out[base] = { recolher: collect.length, atrasados: collect.filter(function (item) { return !!item.offboarding.overdue; }).length };
  });
  return out;
}

// Open NCs per base: carts with at least one open NC and the number of open NCs (one per
// cart and tool, as the carrinhos app counts them). NCs whose cart has no base stay visible.
function rdrDesviosNcs_(all, scoped, bases) {
  var out = {};
  bases.forEach(function (base) { out[base] = { carrinhos: 0, ncs: 0 }; });
  var carts = {};
  scoped.forEach(function (nc) {
    if (!out[nc.base]) return;
    out[nc.base].ncs++;
    if (!carts[nc.base + '|' + nc.carrinho]) { carts[nc.base + '|' + nc.carrinho] = true; out[nc.base].carrinhos++; }
  });
  var counted = bases.reduce(function (sum, base) { return sum + out[base].ncs; }, 0);
  return { porBase: out, total: all.length, semBase: all.length - counted };
}

// Registration divergences of the phones, from the IAgo rule (AgentDomain.phoneAlerts), counted
// now: the Agente_Alertas sheet only changes when someone opens the IAgo, so it would be old.
// Only the registration codes (OK do Terceiro 29/12/2026). Out on purpose: multiple_devices
// (informative) and the operational ones (offline, inactive, never_seen, battery,
// battery_before_offline, clock_invalid). local/rdr-desvios.test.cjs fails on a new code.
var RDR_DESVIOS_CADASTRO = ['owner_conflict', 'owner_directory', 'owner_missing', 'team_missing', 'team_conflict', 'duplicate_hardware', 'hardware_changed'];
function rdrDesviosCadastro_(alerts, bases) {
  function empty() { return { celulares: 0, avisos: 0, porCodigo: {} }; }
  var out = {}, semBase = empty(), seen = {};
  bases.forEach(function (base) { out[base] = empty(); });
  alerts.forEach(function (alert) {
    if (RDR_DESVIOS_CADASTRO.indexOf(alert.code) < 0) return;
    var known = !!out[alert.base], slot = known ? out[alert.base] : semBase, key = (known ? alert.base : '') + '|' + alert.entityId;
    slot.avisos++;
    slot.porCodigo[alert.code] = (slot.porCodigo[alert.code] || 0) + 1;
    if (!seen[key]) { seen[key] = true; slot.celulares++; }
  });
  return { porBase: out, semBase: semBase, codigos: RDR_DESVIOS_CADASTRO.slice() };
}

// ---- Day-by-day movement (pedido do Terceiro 29/12/2026: "+2 NCs abertas, 10 resolvidas", to know whether
// the bases are solving every day). Days of São Paulo (UTC-3 all year since 2019), the last RDR_DESVIOS_DIAS
// days up to today. Counts only, as everything else here.
var RDR_DESVIOS_DIAS = 8;
function rdrDesviosMs_(value) {
  if (value instanceof Date) return value.getTime();
  var text = String(value || '').trim();
  return text ? Date.parse(text) : NaN;
}
function rdrDesviosDia_(ms) {
  return Number.isFinite(ms) ? new Date(ms - 3 * 3600000).toISOString().slice(0, 10) : '';
}
function rdrDesviosDias_(nowMs) {
  var today = rdrDesviosDia_(nowMs), out = [];
  for (var i = RDR_DESVIOS_DIAS - 1; i >= 0; i--) out.push(new Date(Date.parse(today + 'T12:00:00Z') - i * 86400000).toISOString().slice(0, 10));
  return out;
}
function rdrDesviosSerie_(bases, dias, fields) {
  var out = {};
  bases.forEach(function (base) { out[base] = dias.map(function (dia) { var d = { dia: dia }; fields.forEach(function (f) { d[f] = 0; }); return d; }); });
  return out;
}

// NCs of carts: one NC = one cart + tool between two resolutions — the reporNC of the carrinhos app stamps the
// same Reposta_TS on every open row of the pair, so the pair + Reposta_TS is one NC. Opened = its earliest row
// (column G), resolved = Reposta_TS (column H). Same filter as agentReadOpenNCs_ (tool and cart filled), same
// base as agentBaseNCs_ (agentCartBaseOf_). A date that does not parse never lands on a day: the NC is counted
// apart (semData) and only its valid side is counted. semBase = NCs whose cart has no base.
function rdrDesviosMovNcs_(rows, baseOf, bases, dias) {
  var nc = {}, idx = {}, semData = 0, semBase = 0;
  dias.forEach(function (dia, i) { idx[dia] = i; });
  rows.forEach(function (row) {
    if (!row[1] || !row[3]) return;
    var cart = AgentDomain.cart(row[3]), done = rdrDesviosMs_(row[7]), raw = row[7] ? (Number.isFinite(done) ? String(done) : 'x' + String(row[7])) : '';
    var key = cart + '|' + String(row[1]) + '|' + raw, at = rdrDesviosMs_(row[6]);
    var e = nc[key] || (nc[key] = { cart: cart, opened: NaN, resolved: done, badOpen: false, badDone: !!row[7] && !Number.isFinite(done) });
    if (!Number.isFinite(at)) e.badOpen = true;
    else if (!(e.opened <= at)) e.opened = at;
  });
  var out = rdrDesviosSerie_(bases, dias, ['abertas', 'resolvidas']);
  Object.keys(nc).forEach(function (key) {
    var e = nc[key], serie = out[baseOf(e.cart)], i;
    if (!serie) { semBase++; return; }
    if (e.badOpen || e.badDone) semData++;
    if (!e.badOpen && (i = idx[rdrDesviosDia_(e.opened)]) !== undefined) serie[i].abertas++;
    if ((i = idx[rdrDesviosDia_(e.resolved)]) !== undefined) serie[i].resolvidas++;
  });
  return { dias: dias, porBase: out, semData: semData, semBase: semBase };
}

// Phones of dismissed employees: "desligados" = phones whose owner was dismissed that day (the day they enter
// the red part of the board: still to collect, or already collected by an offboarding case that knows the
// date); "recolhidos" = offboarding cases registered that day. A canceled case puts the phone back in the
// list, so it never counts. Same predicate as rdrDesviosPhones_ for the ones still to collect.
function rdrDesviosMovPhones_(devices, cases, bases, dias) {
  var idx = {}, out = rdrDesviosSerie_(bases, dias, ['desligados', 'recolhidos']);
  dias.forEach(function (dia, i) { idx[dia] = i; });
  devices.forEach(function (item) {
    if (item.registrationCandidateFor || !item.offboarding || item.lifecycle && item.lifecycle.status !== 'normal' || !out[item.base]) return;
    var i = idx[String(item.offboarding.terminatedAt || '').slice(0, 10)];
    if (i !== undefined) out[item.base][i].desligados++;
  });
  cases.forEach(function (c) {
    if (!c || c.type !== 'offboarding' || c.status === 'canceled' || !out[c.base]) return;
    var t = idx[String(c.terminatedAt || '').slice(0, 10)], r = idx[rdrDesviosDia_(rdrDesviosMs_(c.reportedAt))];
    if (t !== undefined) out[c.base][t].desligados++;
    if (r !== undefined) out[c.base][r].recolhidos++;
  });
  return { dias: dias, porBase: out };
}

// Every case of the phones journal (Celulares_Patrimonio), closed ones included: a collected phone leaves the
// device list but its case keeps the day it was collected.
function rdrDesviosCases_() {
  var state = phonesLifecycleRepository_().load();
  return Object.keys(state.cases || {}).map(function (id) { return state.cases[id]; });
}

function rdrDesviosError_(error, what) {
  if (error && error.code) return { code: error.code, message: error.message };
  var reason = String(error && error.message || error).split('\n')[0].slice(0, 240);
  console.error('Resumo da RDR (' + what + '): ' + reason);
  return { code: 'SERVICE_UNAVAILABLE', message: 'Não foi possível ler ' + what + ' agora.' };
}

function rdrDesviosDispatch_(request) {
  try {
    if (!rdrDesviosKeyOk_(request.key)) PhonesDomain.fail('AUTH_REQUIRED', 'Chave do resumo da RDR inválida.');
    var actor = rdrDesviosActor_(), bases = PHONES_BASES.slice(), dias = rdrDesviosDias_(Date.now());
    var out = { ok: true, generatedAt: new Date().toISOString(), bases: bases };
    // Each part fails alone and says so: a failure never becomes a zero. The movement fails apart from the count.
    try {
      out.ncs = rdrDesviosNcs_(agentReadOpenNCs_(), agentBaseNCs_(actor, ''), bases);
      out.ncs.lidoEm = new Date().toISOString();
      try {
        var book = SpreadsheetApp.openById(P_().getProperty('CARRINHOS_SHEET_ID') || PHONES_CARRINHOS_SHEET), sheet = book.getSheetByName('Nao_Conformidades');
        if (!sheet) PhonesDomain.fail('NC_SOURCE_UNAVAILABLE', 'O cadastro de NCs não pôde ser consultado.');
        out.ncs.movimento = rdrDesviosMovNcs_(sheet.getLastRow() < 2 ? [] : sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getValues(), agentCartBaseOf_(book), bases, dias);
      } catch (error) { out.ncs.movimento = { erro: rdrDesviosError_(error, 'o movimento das NCs') }; }
    } catch (error) { out.ncs = { erro: rdrDesviosError_(error, 'as NCs dos carrinhos') }; }
    var services = null, servicesError = null;
    try { services = phonesServices_(); } catch (error) { servicesError = error; }
    try {
      if (servicesError) throw servicesError;
      var current = agentPhoneAlertsNow_(services);
      out.cadastro = rdrDesviosCadastro_(current.alerts, bases);
      out.cadastro.calculadoEm = new Date().toISOString();
      out.cadastro.colaboradores = current.register ? { checkedAt: current.register.checkedAt || '', stale: !!current.register.stale, error: current.register.error || '' } : null;
    } catch (error) { out.cadastro = { erro: rdrDesviosError_(error, 'o cadastro dos celulares') }; }
    try {
      if (servicesError) throw servicesError;
      if (!services.lifecycle) PhonesDomain.fail('NOT_CONFIGURED', 'O fluxo de desligamento dos celulares não está disponível.');
      var devices = services.lifecycle.decorate(actor, services.app.list({ central: true, bases: PHONES_BASES }));
      var register = phonesFlagOffboarding_(devices);
      out.celulares = { porBase: rdrDesviosPhones_(devices, bases), lidoEm: new Date().toISOString(),
        desligamentos: { checkedAt: register.checkedAt || '', stale: !!register.stale, error: register.error || '', incomplete: !!register.incomplete } };
      try {
        out.celulares.movimento = rdrDesviosMovPhones_(devices, rdrDesviosCases_(), bases, dias);
      } catch (error) { out.celulares.movimento = { erro: rdrDesviosError_(error, 'o movimento dos celulares') }; }
    } catch (error) { out.celulares = { erro: rdrDesviosError_(error, 'os celulares') }; }
    return out;
  } catch (error) {
    return { ok: false, error: rdrDesviosError_(error, 'o resumo') };
  }
}
