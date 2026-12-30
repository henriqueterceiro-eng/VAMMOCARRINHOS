// "IAgo, me ajuda" no cartão do celular (29/12/2026).
// Responde a pergunta do líder: quem está usando este celular? Não muda nada: a troca de responsável
// continua sendo do líder, pelo fluxo de sempre, com a confirmação física.
// 1) Pelo aparelho: os check-ins de carrinho trazem o IMEI do celular que os fez (ícone do Headwind).
//    O IMEI não muda; nome do aparelho e e-mail do responsável mudam.
// 2) Sem IMEI nos check-ins (celular ainda sem o ícone novo), só pistas, ditas como pistas:
//    quem usou os carrinhos do responsável depois do último check-in dele, e quem fez check-in na base
//    nas últimas 48 h sem celular no nome ou com o próprio celular parado.

var PHONES_INVESTIGATE_DAYS = 30;

var PhonesInvestigate = (function () {
  // O Wi-Fi de cada base (IP público que o Headwind vê) vem de fora, da Script Property PHONES_BASE_IPS:
  // o repositório é público e não guarda endereço de rede das bases.
  var CART_PREFIX = { MC: 'Mooca', OC: 'Osasco', SC: 'SBC', SM: 'São Mateus', CP: 'Campinas' };
  var DAY = 864e5, CANDIDATE_HOURS = 48, STALE_PHONE_DAYS = 7;

  function lower(value) { return String(value || '').trim().toLowerCase(); }
  function digits(value) { return String(value || '').replace(/\D/g, ''); }
  function nameFromEmail(email) {
    return String(email || '').split('@')[0].split(/[._]+/).filter(Boolean).map(function (part) { return part.charAt(0).toUpperCase() + part.slice(1); }).join(' ');
  }
  function cartKey(cart) {
    var raw = String(cart || '').toUpperCase().replace(/[\s\-_]+/g, '');
    return /^0C\d+$/.test(raw) ? 'OC' + raw.slice(2) : raw; // QR impresso com zero no lugar do O
  }
  function cartBase(cart) { return CART_PREFIX[cartKey(cart).slice(0, 2)] || ''; }
  function ipBase(ip, ipBases) {
    var map = ipBases && typeof ipBases === 'object' ? ipBases : {};
    var base = map[String(ip || '').trim()];
    return typeof base === 'string' ? base : '';
  }

  // Agrupa check-ins por pessoa: quantos, o último e em qual carrinho.
  function byPerson(regs, person) {
    var map = {};
    regs.forEach(function (reg) {
      var entry = map[reg.email] || (map[reg.email] = Object.assign(person(reg.email), { count: 0, last: '', cart: '', carts: [] }));
      entry.count++;
      if (reg.ts > entry.last) { entry.last = reg.ts; entry.cart = reg.cart; }
      if (entry.carts.indexOf(reg.cart) < 0) entry.carts.push(reg.cart);
    });
    return Object.keys(map).map(function (key) { return map[key]; });
  }
  var recentFirst = function (a, b) { return a.last < b.last ? 1 : a.last > b.last ? -1 : 0; };

  function analyze(input) {
    var device = input.device || {}, now = Number(input.now) || Date.now(), days = Number(input.days) || PHONES_INVESTIGATE_DAYS;
    var canSee = typeof input.canSee === 'function' ? input.canSee : function () { return true; };
    var people = {};
    (input.people || []).forEach(function (p) { people[lower(p.email)] = p; });
    function person(email) {
      email = lower(email); var known = people[email];
      return { email: email, name: known && known.name && lower(known.name) !== email ? known.name : nameFromEmail(email) };
    }
    var regs = Array.isArray(input.regs) ? input.regs.map(function (r) {
      var ts = String(r && r.ts || '');
      return { ts: ts, ms: Date.parse(ts), tipo: lower(r && r.tipo), cart: String(r && r.carrinho || ''), key: cartKey(r && r.carrinho), email: lower(r && r.mecanico),
        imei: digits(r && r.imei), numero: lower(r && r.aparelho), base: cartBase(r && r.carrinho) };
    }).filter(function (r) { return r.email && r.ms && r.ms >= now - days * DAY && r.ms <= now + 3600e3; })
      .sort(function (a, b) { return a.ms - b.ms; }) : null;

    var owner = lower(device.ownerEmail), imei = digits(device.imei), number = lower(device.number);
    var wifiBase = ipBase(input.publicIp, input.ipBases), base = wifiBase || device.base || '';
    var result = {
      device: { deviceId: String(device.deviceId || ''), number: String(device.number || ''), imei: imei, ownerEmail: owner, ownerName: owner ? person(owner).name : '',
        base: device.base || '', wifiBase: wifiBase, lastSeen: Number(device.lastUpdate) || 0 },
      window: { days: days, records: regs ? regs.length : 0, from: regs && regs.length ? regs[0].ts : '', to: regs && regs.length ? regs[regs.length - 1].ts : '' },
      checkinsError: regs ? '' : String(input.regsError || 'Os check-ins dos carrinhos não responderam.'),
      byDevice: { hasImei: !!imei, collecting: false, uses: [], people: [], suggestion: null, lastIsOwner: false },
      clues: { owner: null, heirs: [], noPhone: [], stalePhone: [], base: base }
    };
    if (!regs) return result;

    // 1) Pelo aparelho. Sem IMEI no cadastro (tablet sem chip), o número do aparelho no Headwind.
    result.byDevice.collecting = regs.some(function (r) { return r.imei || r.numero; });
    var mine = regs.filter(function (r) { return imei ? r.imei === imei : !!number && r.numero === number; });
    var checkins = mine.filter(function (r) { return r.tipo === 'checkin'; });
    result.byDevice.uses = mine.slice(-10).reverse().map(function (r) { return Object.assign(person(r.email), { ts: r.ts, cart: r.cart, tipo: r.tipo }); });
    result.byDevice.people = byPerson(checkins, person).sort(recentFirst);
    var last = checkins[checkins.length - 1];
    if (last && last.email !== owner) result.byDevice.suggestion = Object.assign(person(last.email), { ts: last.ts, cart: last.cart, base: last.base, active: !people[last.email] || people[last.email].active !== false, phones: 0 });
    result.byDevice.lastIsOwner = !!last && last.email === owner;

    // 2) Pistas.
    var phonesOf = {};
    (input.devices || []).forEach(function (d) {
      var email = lower(d.ownerEmail); if (!email || String(d.deviceId) === result.device.deviceId) return;
      (phonesOf[email] = phonesOf[email] || []).push({ deviceId: String(d.deviceId || ''), number: String(d.number || ''), lastSeen: Number(d.lastUpdate) || 0 });
    });
    if (result.byDevice.suggestion) result.byDevice.suggestion.phones = (phonesOf[result.byDevice.suggestion.email] || []).length;

    if (owner) {
      var ownerRegs = regs.filter(function (r) { return r.email === owner && r.tipo === 'checkin'; });
      var ownerLast = ownerRegs[ownerRegs.length - 1] || null, carts = [], keys = [];
      for (var i = ownerRegs.length - 1; i >= 0 && keys.length < 3; i--) if (keys.indexOf(ownerRegs[i].key) < 0) { keys.push(ownerRegs[i].key); carts.push(ownerRegs[i].cart); }
      var ownerPerson = person(owner);
      result.clues.owner = Object.assign(ownerPerson, { active: !people[owner] || people[owner].active !== false,
        lastCheckin: ownerLast ? { ts: ownerLast.ts, cart: ownerLast.cart, base: ownerLast.base } : null, carts: carts });
      // Quem passou a usar os carrinhos do responsável depois do último check-in dele.
      if (ownerLast) {
        var after = regs.filter(function (r) { return r.tipo === 'checkin' && r.ms > ownerLast.ms && r.email !== owner && keys.indexOf(r.key) >= 0 && canSee(r.base); });
        result.clues.heirs = byPerson(after, person).sort(function (a, b) { return b.count - a.count || recentFirst(a, b); }).slice(0, 5);
      }
    }

    // Check-in na base do celular nas últimas 48 h: sem celular no nome, ou com o próprio celular parado.
    if (base && canSee(base)) {
      var since = now - CANDIDATE_HOURS * 3600e3;
      var here = byPerson(regs.filter(function (r) { return r.tipo === 'checkin' && r.ms >= since && r.base === base && r.email !== owner; }), person).sort(recentFirst);
      here.forEach(function (entry) {
        var phones = phonesOf[entry.email] || [];
        delete entry.carts;
        if (!phones.length) { result.clues.noPhone.push(entry); return; }
        var newest = phones.reduce(function (a, b) { return b.lastSeen > a.lastSeen ? b : a; });
        if (now - newest.lastSeen >= STALE_PHONE_DAYS * DAY) result.clues.stalePhone.push(Object.assign(entry, { phone: newest.number, phoneLastSeen: newest.lastSeen }));
      });
      result.clues.noPhone = result.clues.noPhone.slice(0, 10);
      result.clues.stalePhone = result.clues.stalePhone.slice(0, 10);
    }
    return result;
  }

  return { analyze: analyze, cartBase: cartBase, ipBase: ipBase };
})();

// Check-ins dos carrinhos no período (GAS dos carrinhos, registrosRange, sem login). Falha = motivo, nunca lista vazia.
function phonesInvestigateRegs_(days) {
  var url = (P_().getProperty('CARRINHOS_URL') || FROTA_CARRINHOS_URL).trim(), now = new Date();
  var ini = Utilities.formatDate(new Date(now.getTime() - days * 864e5), FROTA_TZ, 'yyyy-MM-dd'), fim = Utilities.formatDate(now, FROTA_TZ, 'yyyy-MM-dd');
  try {
    var response = UrlFetchApp.fetch(url + '?action=registrosRange&ini=' + ini + '&fim=' + fim, { muteHttpExceptions: true });
    if (response.getResponseCode() !== 200) return { regs: null, error: 'Os check-ins dos carrinhos não responderam (HTTP ' + response.getResponseCode() + ').' };
    var body = JSON.parse(response.getContentText());
    if (!Array.isArray(body.regs) || body.error) return { regs: null, error: 'Os check-ins dos carrinhos não vieram: ' + String(body.error || 'resposta sem registros').split('\n')[0].slice(0, 120) };
    return { regs: body.regs, error: '' };
  } catch (error) {
    return { regs: null, error: 'Os check-ins dos carrinhos não vieram: ' + String(error && error.message || error).split('\n')[0].slice(0, 120) };
  }
}

// IP público da última sincronização: diz em qual Wi-Fi de base o celular está. Opcional.
// Só a busca do Headwind traz publicIp: /devices/number/{n} não tem o campo (30/12, sempre voltava vazio).
function phonesInvestigateIp_(raw) {
  try {
    var response = phonesHeadwindRequest_('/rest/private/devices/search', 'post', { pageNum: 1, pageSize: 200, value: String(raw.number || '') });
    var items = response.data && response.data.devices && response.data.devices.items || [];
    var hit = items.filter(function (item) { return String(item.id) === String(raw.id); })[0];
    if (!hit) console.error('phonesInvestigateIp_: aparelho ' + raw.id + ' não veio na busca do Headwind por "' + raw.number + '"');
    return hit ? String(hit.publicIp || '') : '';
  } catch (error) {
    console.error('phonesInvestigateIp_: ' + String(error && error.message || error).split('\n')[0]);
    return '';
  }
}

// Script Property PHONES_BASE_IPS = {"<ip>":"<base>",...}. Sem ela (ou inválida), as pistas usam a base do cadastro do celular.
function phonesInvestigateIpBases_() {
  var raw = String(P_().getProperty('PHONES_BASE_IPS') || '').trim();
  if (!raw) return {};
  try {
    var parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    console.error('phonesInvestigateIpBases_: PHONES_BASE_IPS inválida: ' + String(error && error.message || error).split('\n')[0]);
    return {};
  }
}

function phonesInvestigate_(actor, services, deviceId) {
  // Só leitura: o líder também investiga celular de outra base (30/12/2026); alterar segue restrito.
  var scoped = services.app.viewDevice(actor, deviceId);
  var checkins = phonesInvestigateRegs_(PHONES_INVESTIGATE_DAYS);
  return PhonesInvestigate.analyze({
    device: scoped.device, publicIp: phonesInvestigateIp_(scoped.raw), ipBases: phonesInvestigateIpBases_(), regs: checkins.regs, regsError: checkins.error,
    devices: services.app.list({ central: true, bases: PHONES_BASES }), people: services.directory.people,
    canSee: function (base) { return PhonesDomain.canView(actor, base); }, now: Date.now(), days: PHONES_INVESTIGATE_DAYS
  });
}
