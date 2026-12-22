/* Google identity is verified with Google's rotating public keys, never by
 * trusting a decoded payload or a client-provided role/base. */
var PHONES_BASES = ['Mooca', 'Osasco', 'SBC', 'São Mateus', 'Campinas'];
var PHONES_CLIENT_ID = '662702497307-qom2jv0sboe0n4686jsaisftov6bqrep.apps.googleusercontent.com';
var PHONES_CARRINHOS_SHEET = '14c4TbMQhHTFjhJbR5xz_FsFuivqyCVLAXsNbpHKqhpk';

function phonesHash_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function phonesPublicKeys_(refresh) {
  var cache = CacheService.getScriptCache(), cached = !refresh && cache.get('phones_google_certs_v1');
  if (cached) return JSON.parse(cached);
  var response = UrlFetchApp.fetch('https://www.googleapis.com/oauth2/v1/certs', { muteHttpExceptions: true });
  if (response.getResponseCode() !== 200) PhonesDomain.fail('AUTH_UNAVAILABLE', 'Não foi possível confirmar o login com o Google. Tente novamente.');
  var certs = JSON.parse(response.getContentText());
  var headers = response.getAllHeaders(), cacheControl = String(headers['Cache-Control'] || headers['cache-control'] || '');
  var age = cacheControl.match(/max-age=(\d+)/);
  cache.put('phones_google_certs_v1', JSON.stringify(certs), Math.max(60, Math.min(21600, age ? Number(age[1]) : 3600)));
  return certs;
}
function phonesVerifyGoogle_(credential) {
  if (typeof credential !== 'string' || credential.length < 100 || credential.length > 16000) PhonesDomain.fail('AUTH_REQUIRED', 'Confirme sua conta Google para acessar a gestão de celulares.');
  var cache = CacheService.getScriptCache(), key = 'phone_auth_' + phonesHash_(credential);
  var cached = cache.get(key), now = Math.floor(Date.now() / 1000), claims;
  if (cached) {
    claims = JSON.parse(cached);
    if (claims.exp > now) return claims;
  }
  try {
    var parts = credential.split('.');
    if (parts.length !== 3) throw new Error('jwt');
    var decode = function (value) { return Utilities.newBlob(Utilities.base64DecodeWebSafe(value)).getDataAsString('UTF-8'); };
    var header = JSON.parse(decode(parts[0])); claims = JSON.parse(decode(parts[1]));
    if (header.alg !== 'RS256' || !/^[A-Za-z0-9_-]{1,128}$/.test(String(header.kid || ''))) throw new Error('algorithm');
    if (claims.aud !== PHONES_CLIENT_ID || ['accounts.google.com', 'https://accounts.google.com'].indexOf(claims.iss) < 0 ||
        !Number.isFinite(claims.exp) || claims.exp <= now || !Number.isFinite(claims.iat) || claims.iat > now + 60 ||
        claims.nbf && claims.nbf > now + 60 || claims.hd !== 'vammo.com' || claims.email_verified !== true ||
        !/^[^\s@]+@vammo\.com$/.test(String(claims.email || '').toLowerCase()) || !claims.sub) throw new Error('claims');
    var certs = phonesPublicKeys_(false);
    if (!certs[header.kid]) certs = phonesPublicKeys_(true);
    if (!certs[header.kid]) throw new Error('key');
    var publicKey = forge.pki.certificateFromPem(certs[header.kid]).publicKey;
    var digest = forge.md.sha256.create(); digest.update(parts[0] + '.' + parts[1], 'utf8');
    var signature = Utilities.base64DecodeWebSafe(parts[2]).map(function (b) { return String.fromCharCode(b & 255); }).join('');
    if (!publicKey.verify(digest.digest().bytes(), signature)) throw new Error('signature');
  } catch (error) {
    if (error.code === 'AUTH_UNAVAILABLE') throw error;
    PhonesDomain.fail('AUTH_REQUIRED', 'Seu login precisa ser confirmado novamente pelo Google.');
  }
  var verified = { sub: String(claims.sub), email: String(claims.email).toLowerCase(), exp: claims.exp };
  cache.put(key, JSON.stringify(verified), Math.min(300, claims.exp - now));
  return verified;
}

var PHONES_DIRECTORY_CACHE = 'phones_directory_v2';
/* Coordinators (one base) and management (every base) approve damage reports.
 * Rows edited by hand in the sheet are normalised; invalid rows grant nothing. */
function phonesApprovers_() {
  var sheet = phonesStateSheet_('Celulares_Aprovadores', false);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var seen = {};
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getValues().map(function (row) {
    try { var entry = PhonesDomain.approverEntry({ role: row[0], base: row[1], email: row[2] }, PHONES_BASES); }
    catch (_) { return null; }
    entry.updatedBy = String(row[3] || '').toLowerCase();
    entry.updatedAt = row[4] instanceof Date ? row[4].toISOString() : String(row[4] || '');
    return entry;
  }).filter(function (entry) {
    var key = entry && entry.role + '|' + entry.base + '|' + entry.email;
    if (!entry || seen[key]) return false;
    return seen[key] = true;
  });
}
function phonesSaveApprover_(actor, request, lock) {
  if (!actor.central) PhonesDomain.fail('FORBIDDEN', 'Somente a gestão central altera o cadastro de coordenadores e gerência.');
  var entry = PhonesDomain.approverEntry(request, PHONES_BASES), remove = request.remove === true;
  return lock(function () {
    var sheet = phonesStateSheet_('Celulares_Aprovadores', !remove);
    var rows = sheet && sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getValues() : [];
    var index = rows.findIndex(function (row) {
      try { var known = PhonesDomain.approverEntry({ role: row[0], base: row[1], email: row[2] }, PHONES_BASES); }
      catch (_) { return false; }
      return known.role === entry.role && known.base === entry.base && known.email === entry.email;
    });
    if (remove) {
      if (index < 0) PhonesDomain.fail('NOT_FOUND', 'Este cadastro já foi removido. Atualize a lista.');
      sheet.deleteRow(index + 2);
    } else {
      if (index >= 0) PhonesDomain.fail('ALREADY_REGISTERED', 'Esta pessoa já está cadastrada com este papel.');
      sheet.getRange(sheet.getLastRow() + 1, 1, 1, 5).setValues([[entry.role, entry.base, entry.email, actor.email, new Date()]]);
    }
    SpreadsheetApp.flush();
    CacheService.getScriptCache().remove(PHONES_DIRECTORY_CACHE);
    return entry;
  });
}

function phonesDirectory_() {
  var cache = CacheService.getScriptCache(), cached = cache.get(PHONES_DIRECTORY_CACHE);
  if (cached) return JSON.parse(cached);
  var id = P_().getProperty('CARRINHOS_SHEET_ID') || PHONES_CARRINHOS_SHEET;
  var sheet = SpreadsheetApp.openById(id), people = [], access = {};
  var colaboradores = sheet.getSheetByName('Colaboradores'), acessos = sheet.getSheetByName('Acessos');
  if (!colaboradores || !acessos) PhonesDomain.fail('DIRECTORY_UNAVAILABLE', 'O cadastro de colaboradores ou de acessos não está disponível.');
  var rows = colaboradores.getDataRange().getValues();
  var headers = (rows[0] || []).map(function (v) { return String(v || '').trim().toLowerCase(); });
  var activeColumn = headers.indexOf('ativo');
  rows.slice(1).forEach(function (row) {
    var email = String(row[0] || '').toLowerCase().trim();
    if (!/^[^\s@]+@vammo\.com$/.test(email)) return;
    var flag = activeColumn >= 0 ? String(row[activeColumn]).trim().toLowerCase() : '';
    people.push({ email: email, name: String(row[1] || email), base: String(row[2] || ''), active: ['false', '0', 'não', 'nao', 'inativo'].indexOf(flag) < 0 });
  });
  acessos.getDataRange().getValues().slice(1).forEach(function (row) {
    var base = String(row[0] || ''), email = String(row[1] || '').toLowerCase().trim();
    if (PHONES_BASES.indexOf(base) < 0 || !email) return;
    if (!access[email]) access[email] = [];
    if (access[email].indexOf(base) < 0) access[email].push(base);
  });
  var configured = P_().getProperty('CELULARES_ADMIN_EMAILS');
  var admins = configured ? configured.split(',').map(function (e) { return e.trim().toLowerCase(); }) :
    ['henrique.terceiro@vammo.com', 'marcelo@vammo.com', 'joao.chalela@vammo.com', 'isabelle.gomes@vammo.com'];
  var directory = { people: people, access: access, admins: admins, approvers: phonesApprovers_() };
  cache.put(PHONES_DIRECTORY_CACHE, JSON.stringify(directory), 60);
  return directory;
}
function phonesActor_(credential) {
  var identity = phonesVerifyGoogle_(credential), directory = phonesDirectory_();
  var central = directory.admins.indexOf(identity.email) >= 0;
  var approval = PhonesDomain.approvalScope(identity.email, directory.approvers || [], PHONES_BASES);
  var bases = central || approval.manager ? PHONES_BASES.slice() : (directory.access[identity.email] || []).slice();
  approval.bases.forEach(function (base) { if (bases.indexOf(base) < 0) bases.push(base); });
  if (!bases.length) PhonesDomain.fail('FORBIDDEN', 'Sua conta não tem acesso à gestão de celulares.');
  return { sub: identity.sub, email: identity.email, central: central, bases: bases, approverBases: approval.bases, manager: approval.manager };
}
