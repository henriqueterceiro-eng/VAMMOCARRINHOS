
// ─── STORAGE ──────────────────────────────────────────────────────────────────
// Lista de e-mails autorizados (cadastro flat — sem vínculo a base/turno)
const DEFAULT_EMAILS = [
  "lucilio.rocha@vammo.com","ricardo.barbosa@vammo.com","joao.inacio@vammo.com","keilla.silva@vammo.com",
  "raphael.cruz@vammo.com","eduardo.almeida@vammo.com","tiago.pestana@vammo.com","hamilton.viera@vammo.com",
  "clebert.silva@vammo.com","allecio.carvalho@vammo.com","thiago.santos@vammo.com","hebert.ponte@vammo.com",
  "fernando.oliveira@vammo.com","matheus.silva@vammo.com","luciano.capellari@vammo.com","roni.tomaz@vammo.com",
  "jonas.silva@vammo.com","jorge.sousa@vammo.com","renoir.silva@vammo.com","joao.sampaio@vammo.com",
  "weslen.santos@vammo.com","alefe.meireles@vammo.com","claudio.carvalho@vammo.com","emerson.freitas@vammo.com",
  "samuel.santos@vammo.com","cesar.alves@vammo.com","jefferson.caetano@vammo.com","marcos.rodrigues@vammo.com",
  "hesley.silva@vammo.com","lukas.silva@vammo.com","matheus.santos@vammo.com","ricardo.pereira@vammo.com",
  "raul.rossi@vammo.com","jose.goes@vammo.com","douglas.cabral@vammo.com","daniel.sousa@vammo.com",
  "ian.pereira@vammo.com","adelino.salome@vammo.com","pedro.gobira@vammo.com","donizete.silva@vammo.com",
  "carlos.melo@vammo.com","thiago.almeida@vammo.com","samuel.avila@vammo.com","victor.bilieri@vammo.com",
  "tiago.bonifacio@vammo.com","luis.felipe@vammo.com","thiago.viana@vammo.com","davi.sousa@vammo.com",
  "paulo.oliveira@vammo.com","jhonatan.santana@vammo.com","ricardo.muniz@vammo.com","gabriel.nunes@vammo.com",
  "francisco.neto@vammo.com","wladimir.marchetti@vammo.com","edson.silva@vammo.com","joao.juniel@vammo.com",
  "elder.santos@vammo.com","lucas.gouveia@vammo.com","naelson.santos@vammo.com","felipe.mello@vammo.com",
  "rafael.alcantara@vammo.com","samuel.costa@vammo.com","carlossousa.responsa@vammo.com","caua.santos@vammo.com",
  "leandro.santos@vammo.com","fernando.santos@vammo.com","paulo.silva@vammo.com","danillo.santos@vammo.com",
  "royerth.rojas@vammo.com","edson.balsys@vammo.com","samuel.inacio@vammo.com","marck.grechi@vammo.com",
  "marcio.capetine@vammo.com","ademir.bufalo@vammo.com","jackson.santos@vammo.com","willyam.lima@vammo.com",
  "thiago.lorendo@vammo.com","eli.miranda@vammo.com","daniel.moreira@vammo.com","rafael.pasquini@vammo.com",
  "eduardo.silva@vammo.com","clovis.cesar@vammo.com","elyan.glaser@vammo.com","vinicius.ramos@vammo.com",
  "jose.araujo@vammo.com","matheus.martins@vammo.com","brian.mendes@vammo.com","diego.alencar@vammo.com",
  "matheus.parra@vammo.com","alessandro.felix@vammo.com","victor.edmarley@vammo.com","yuri.santos@vammo.com",
  "rafael.pertanela@vammo.com","claudio.santos@vammo.com","willian.camilo@vammo.com","cleto.jose@vammo.com",
  "marcos.lopes@vammo.com","kairon.diniz@vammo.com","wellington.fuentes@vammo.com","nicolas.rodrigues@vammo.com",
  "michel.silva@vammo.com","guilherme.fernandes@vammo.com","ricardo.freire@vammo.com","dalvan.ferreira@vammo.com",
  "josef.pereira@vammo.com","tiago.castro@vammo.com","danyllo.oliveira@vammo.com","igor.pereira@vammo.com",
  "yane.simoes@vammo.com","ulisses.oliveira@vammo.com","nicollas.siqueira@vammo.com","matheus.chaves@vammo.com",
  "guilherme.oliveira@vammo.com","weverton.sete@vammo.com","gabriel.cayres@vammo.com","michael.souza@vammo.com",
  "emerson.gatti@vammo.com","felipe.nunes@vammo.com","luiz.muller@vammo.com","jacqueline.lima@vammo.com",
  "ariel.santos@vammo.com","hebert.gouveia@vammo.com","tetsu.dobashi@vammo.com","genadson.leite@vammo.com",
  "bryan.moreira@vammo.com","carlos.henrique@vammo.com","gabriela.souza@vammo.com","caio.martins@vammo.com",
  "diogo.sousa@vammo.com","junior.tonet@vammo.com","ryansilva.responsa@vammo.com","rauloliveira.responsa@vammo.com"
];

function getRecords() { try { return JSON.parse(localStorage.getItem('vammo_registros')) || []; } catch { return []; } }
// localStorage tem ~5MB por origem. O histórico cresceu (~2600 registros, ~5MB) e o setItem passou
// a estourar QuotaExceededError SILENCIOSAMENTE → nenhum device conseguia gravar registros novos,
// então carrinho recém-logado não aparecia pra ninguém. Este helper poda os registros mais antigos
// (mantém os mais recentes — status/cards/registros só precisam do recente) até caber. (fix)
function saveRecords(arr) {
  let recs = Array.isArray(arr) ? arr.slice() : [];
  recs.sort((a,b) => new Date(b.ts||0) - new Date(a.ts||0)); // mais novos primeiro
  for (let tent = 0; tent < 10; tent++) {
    try { localStorage.setItem('vammo_registros', JSON.stringify(recs)); return true; }
    catch (e) {
      const keep = Math.floor(recs.length * 0.75);
      if (keep < 200 || keep >= recs.length) { console.warn('[VAMMO] quota localStorage: não deu pra podar mais', e); return false; }
      console.warn('[VAMMO] quota localStorage — podando histórico:', recs.length, '→', keep);
      recs = recs.slice(0, keep);
    }
  }
  return false;
}
// Storage de colaboradores: array flat de e-mails em `vammo_colab_emails`
// (mantém compat com vammo_colab antigo só pra ler nomes legados se preciso)
function getColab() {
  let raw;
  try { raw = JSON.parse(localStorage.getItem('vammo_colab_emails')); } catch { raw = null; }
  if (!Array.isArray(raw)) {
    raw = DEFAULT_EMAILS.slice();
    localStorage.setItem('vammo_colab_emails', JSON.stringify(raw));
  }
  return raw;
}
function saveColab(arr) { localStorage.setItem('vammo_colab_emails', JSON.stringify(arr)); }
function syncColabFromGAS(cb) {
  const cfg = (function(){ try { return JSON.parse(localStorage.getItem('vammo_config')) || {}; } catch { return {}; } })();
  const url = cfg.webhookUrl || 'https://script.google.com/macros/s/AKfycbx9npOLbFbx0rqiimfhMO35MHf9GMp7sgQX5D4SpDf_wm4jl88vi1CsI_7q0ZXNujeBBg/exec';
  gasGet(url, 'action=colabGet', (d, err) => {
    if (err || !d?.ok || !Array.isArray(d.emails)) { if (cb) cb(false); return; }
    if (!d.emails.length) { if (cb) cb(true, 0); return; } // servidor vazio — mantém local
    const fromServer = d.emails.map(e => String(e.email || '').toLowerCase()).filter(Boolean);
    const local = new Set((getColab() || []).map(s => String(s).toLowerCase()));
    fromServer.forEach(e => local.add(e));
    const merged = Array.from(local).sort();
    saveColab(merged);
    if (cb) cb(true, fromServer.length);
  });
}
function sincronizarColabsAgora() {
  const emails = getColab();
  const cfg = getConfig();
  if (!cfg.webhookUrl) { showAlert('colab-alert','rd','❌ Servidor não configurado.'); return; }
  if (!emails.length) { showAlert('colab-alert','yw','⚠ Lista local vazia — nada pra subir.'); return; }
  if (!confirm(`Subir ${emails.length} email(s) locais pro servidor? (já existentes serão ignorados, dedup automático)`)) return;
  showAlert('colab-alert','az',`⏳ Sincronizando ${emails.length} emails...`);
  let ok = 0, err = 0, dup = 0;
  emails.forEach((em, idx) => {
    setTimeout(() => {
      gasGet(cfg.webhookUrl, 'action=colabAdd&email=' + encodeURIComponent(em) + '&por=' + encodeURIComponent((getStoredAuth()||{}).email||'gestor'), (d, e) => {
        if (e || !d?.ok) err++;
        else if (d.dedup) dup++;
        else ok++;
        if (ok + err + dup === emails.length) {
          showAlert('colab-alert','gn', `✅ Sincronização concluída: ${ok} novos · ${dup} já existiam · ${err} falharam`);
          logAcao('colab_bulk_sync', `${ok} novos, ${dup} dup`, '');
        }
      });
    }, idx * 200);
  });
}
// URL padrão do Apps Script — gestor e checkin já abrem configurados.
const DEFAULT_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbx9npOLbFbx0rqiimfhMO35MHf9GMp7sgQX5D4SpDf_wm4jl88vi1CsI_7q0ZXNujeBBg/exec';
// Serviço de presença (celular online no Headwind MDM) — web app separado
const DEFAULT_PRESENCE_URL = 'https://script.google.com/macros/s/AKfycbz-yRCeTwX-zxgUVSTAdaRe6ILlnkYgasqBK_lrTMoDFrRnatFQl7YLSYoHZ774ekmIlA/exec';
function getConfig() {
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem('vammo_config')) || {}; } catch {}
  if (!cfg.webhookUrl) cfg.webhookUrl = DEFAULT_WEBHOOK_URL;
  if (!cfg.presenceUrl) cfg.presenceUrl = DEFAULT_PRESENCE_URL;
  return cfg;
}
function saveConfig(c) { localStorage.setItem('vammo_config', JSON.stringify(c)); }

// ─── BASES ────────────────────────────────────────────────────────────────────
// ─── AUTH (Google Sign-In) ─────────────────────────────────────────────────
const GOOGLE_CLIENT_ID = '662702497307-qom2jv0sboe0n4686jsaisftov6bqrep.apps.googleusercontent.com';
const GESTOR_EMAILS = ['henrique.terceiro@vammo.com','marcelo@vammo.com','joao.chalela@vammo.com','isabelle.gomes@vammo.com'];
function getSupervisorEmails() {
  try { return JSON.parse(localStorage.getItem('vammo_supervisor_emails')) || {}; } catch { return {}; }
}
function setSupervisorEmails(o) { localStorage.setItem('vammo_supervisor_emails', JSON.stringify(o)); }
function syncAcessosFromGAS(cb) {
  const cfg = (function(){ try { return JSON.parse(localStorage.getItem('vammo_config')) || {}; } catch { return {}; } })();
  const url = cfg.webhookUrl || 'https://script.google.com/macros/s/AKfycbx9npOLbFbx0rqiimfhMO35MHf9GMp7sgQX5D4SpDf_wm4jl88vi1CsI_7q0ZXNujeBBg/exec';
  const cbName = '_acessos_cb_' + Date.now();
  const sc = document.createElement('script');
  const timer = setTimeout(() => { cleanup(); if (cb) cb(false); }, 10000);
  function cleanup(){ clearTimeout(timer); delete window[cbName]; if (sc.parentNode) sc.parentNode.removeChild(sc); }
  window[cbName] = (d) => { cleanup(); if (d?.acessos) { setSupervisorEmails(d.acessos); } if (cb) cb(true); };
  sc.onerror = () => { cleanup(); if (cb) cb(false); };
  sc.src = url + '?action=acessosGet&callback=' + cbName;
  document.head.appendChild(sc);
}
// envia log de auditoria pro GAS — best-effort, não bloqueia UI
function logAcao(acao, detalhes, base) {
  try {
    const u = getStoredAuth() || {};
    // getConfig() (com a URL padrão): a leitura crua do localStorage ficava sem URL em quem nunca
    // salvou o ⚙️ — e o log saía em silêncio. Por isso "login", "nc_reposicao" etc. nunca
    // apareciam na aba Logs (0 em 09/10–09/11). (fix 13/11)
    const url = getConfig().webhookUrl;
    if (!url) return;
    const sc = document.createElement('script');
    const cbn = '_log_' + Date.now() + Math.random().toString(36).slice(2,7);
    window[cbn] = () => { delete window[cbn]; if (sc.parentNode) sc.parentNode.removeChild(sc); };
    sc.onerror = window[cbn];
    sc.src = url + '?action=logAdd'
      + '&acao=' + encodeURIComponent(acao)
      + '&email=' + encodeURIComponent(u.email || '')
      + '&nome=' + encodeURIComponent(u.name || '')
      + '&base=' + encodeURIComponent(base || u.base || '')
      + '&detalhes=' + encodeURIComponent(detalhes || '')
      + '&origem=' + encodeURIComponent(u.role || 'gestor')
      + '&callback=' + cbn;
    document.head.appendChild(sc);
  } catch (_) {}
}
function decodeJwt(t) { try { const b = t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'); return JSON.parse(decodeURIComponent(atob(b).split('').map(c => '%'+('00'+c.charCodeAt(0).toString(16)).slice(-2)).join(''))); } catch { return null; } }
function getStoredAuth() { try { return JSON.parse(localStorage.getItem('vammo_auth')) || null; } catch { return null; } }
function saveAuth(o) { localStorage.setItem('vammo_auth', JSON.stringify(o)); }
function clearAuth() { localStorage.removeItem('vammo_auth'); }

const BASES = ['Mooca', 'Osasco', 'SBC', 'São Mateus', 'Campinas'];
// Bases que recebem estoque (inclui overflow do armário Mooca). Carrinhos só usam BASES.
const ESTOQUE_BASES = ['Mooca', 'Osasco', 'SBC', 'São Mateus', 'Campinas', 'Estoque Mooca'];
// Encarregados — não deveriam logar em carrinho de mecânico (destacado no log)
const ENCARREGADOS_EMAILS = [
  'clebert.silva@vammo.com',
  'allecio.carvalho@vammo.com',
  'thiago.santos@vammo.com',
  'adelino.salome@vammo.com'
];

// A Gestão de celulares valida a identidade e aplica as equipes no servidor.
const _URL_PARAMS = new URLSearchParams(window.location.search);
const _ROLE = (_URL_PARAMS.get('role') || 'gestor').toLowerCase();
const _SUPERVISOR_BASE = _URL_PARAMS.get('base') || '';
function isSupervisor() { return _ROLE === 'supervisor' && BASES.includes(_SUPERVISOR_BASE); }
function viewableBases() { return isSupervisor() ? [_SUPERVISOR_BASE] : BASES.slice(); }
function viewableEstoqueBases() {
  if (!isSupervisor()) return ESTOQUE_BASES.slice();
  // supervisor Mooca também vê reserva Estoque Mooca; outros não
  return _SUPERVISOR_BASE === 'Mooca' ? ['Mooca', 'Estoque Mooca'] : [_SUPERVISOR_BASE];
}
function podeVerBase(b) { return viewableBases().includes(b); }
const BASE_PREFIX = { Mooca: 'MC', Osasco: 'OC', SBC: 'SC', 'São Mateus': 'SM', Campinas: 'CP' };
const BASE_COUNT  = { Mooca: 35,   Osasco: 50,   SBC: 6,   'São Mateus': 6,    Campinas: 20 };

function defaultCarts() {
  const arr = [];
  BASES.forEach(b => {
    const pre = BASE_PREFIX[b];
    for (let i = 1; i <= BASE_COUNT[b]; i++) {
      arr.push({ nome: pre + ' ' + String(i).padStart(2,'0'), base: b });
    }
  });
  return arr;
}
function inferBaseFromName(nome) {
  // Usa o nome NORMALIZADO: "0C 12" (zero, de QR impresso errado) tem prefixo "0C", que não
  // bate com nenhum BASE_PREFIX e caía no fallback 'Mooca' — NC de Osasco sumia pro supervisor
  // de Osasco e aparecia fantasma pro de Mooca. normalizeCartName já converte zero → letra O.
  const up = normalizeCartName(nome).replace(/\s+/g,'');
  for (const b of BASES) {
    if (up.startsWith(BASE_PREFIX[b])) return b;
  }
  return 'Mooca';
}
// Normaliza "MC01" / "mc 1" / "OC-3" → "MC 01" (prefixo + espaço + 2 dígitos)
function normalizeCartName(nome) { return VammoDomain.normalizeCart(nome); }
let _cartsCache = null;
let _manualGrants = []; // carrinhos com digitação manual de QR liberada agora (uso único)
const _manualPend = {}; // liberação em andamento (botão "⏳ Liberando…") — fix 13/11
function getCarts() {
  if (_cartsCache) return _cartsCache;
  let raw;
  try { raw = JSON.parse(localStorage.getItem('vammo_carts')); } catch { raw = null; }
  if (!raw || !Array.isArray(raw) || raw.length === 0) {
    const def = defaultCarts();
    localStorage.setItem('vammo_carts', JSON.stringify(def));
    _cartsCache = def;
    return def;
  }
  // migra formato antigo (array de strings) → array de objetos + injeta defaults novos
  if (typeof raw[0] === 'string') {
    const migrados = raw.map(n => ({ nome: n, base: inferBaseFromName(n) }));
    const nomes = new Set(migrados.map(c => c.nome));
    defaultCarts().forEach(d => { if (!nomes.has(d.nome)) migrados.push(d); });
    migrados.sort((a,b) => a.nome.localeCompare(b.nome));
    localStorage.setItem('vammo_carts', JSON.stringify(migrados));
    _cartsCache = migrados;
    return migrados;
  }
  // v4: padroniza nomes para "MC 01" (prefixo + espaço + 2 dígitos)
  if (!localStorage.getItem('vammo_carts_seeded_v4')) {
    const renameMap = {}; // antigoNome -> novoNome
    raw = raw.map(c => {
      const novo = normalizeCartName(c.nome);
      if (novo !== c.nome) renameMap[c.nome] = novo;
      return { ...c, nome: novo, base: c.base || inferBaseFromName(novo) };
    });
    // dedup (caso 2 entradas migrem para o mesmo nome)
    const vistos = new Set();
    raw = raw.filter(c => { if (vistos.has(c.nome)) return false; vistos.add(c.nome); return true; });
    // injeta defaults faltantes
    defaultCarts().forEach(d => { if (!vistos.has(d.nome)) { raw.push(d); vistos.add(d.nome); } });
    raw.sort((a,b) => a.nome.localeCompare(b.nome));
    localStorage.setItem('vammo_carts', JSON.stringify(raw));
    // renomeia carrinho nos registros pra preservar o link
    if (Object.keys(renameMap).length) {
      try {
        const recs = JSON.parse(localStorage.getItem('vammo_registros')) || [];
        let mudou = false;
        recs.forEach(r => { if (r.carrinho && renameMap[r.carrinho]) { r.carrinho = renameMap[r.carrinho]; mudou = true; } });
        if (mudou) localStorage.setItem('vammo_registros', JSON.stringify(recs));
      } catch {}
      // renomeia em baixas tb
      try {
        const baixas = JSON.parse(localStorage.getItem('vammo_baixas')) || [];
        let mudou = false;
        baixas.forEach(b => { if (b.carrinho && renameMap[b.carrinho]) { b.carrinho = renameMap[b.carrinho]; mudou = true; } });
        if (mudou) localStorage.setItem('vammo_baixas', JSON.stringify(baixas));
      } catch {}
    }
    localStorage.setItem('vammo_carts_seeded_v4', '1');
  }
  // v5: injeta os carrinhos padrão de São Mateus (SM 01–06) em cadastros já existentes
  if (!localStorage.getItem('vammo_carts_seeded_v5_sm')) {
    const nomes = new Set(raw.map(c => c.nome));
    let mudou = false;
    defaultCarts().forEach(d => { if (!nomes.has(d.nome)) { raw.push(d); nomes.add(d.nome); mudou = true; } });
    if (mudou) {
      raw.sort((a,b) => a.nome.localeCompare(b.nome));
      localStorage.setItem('vammo_carts', JSON.stringify(raw));
    }
    localStorage.setItem('vammo_carts_seeded_v5_sm', '1');
  }
  // v6: injeta os carrinhos padrão de Campinas (CP 01–20) em cadastros já existentes.
  // Só os de Campinas (diferente do v5, que repõe qualquer default faltante): quem já recebeu o v5
  // e removeu um carrinho de outra base não o recebe de volta. Compara pela chave normalizada.
  if (!localStorage.getItem('vammo_carts_seeded_v6_cp')) {
    const nomes = new Set(raw.map(c => normalizeCartName(c.nome)));
    let mudou = false;
    const injetados = [];
    defaultCarts().filter(d => d.base === 'Campinas').forEach(d => {
      if (!nomes.has(d.nome)) { raw.push(d); nomes.add(d.nome); injetados.push(d.nome); mudou = true; }
    });
    if (mudou) {
      raw.sort((a,b) => a.nome.localeCompare(b.nome));
      localStorage.setItem('vammo_carts', JSON.stringify(raw));
      // Fila pra subir na aba Carrinhos do GAS (consumida no bootApp, só gestor central). Sem isso
      // os CP ficam só neste aparelho: outra aba/aparelho do gestor não os recebe no merge do
      // cartsGet e republica o cartList do servidor SEM Campinas.
      localStorage.setItem('vammo_carts_v6_cp_subir', JSON.stringify(injetados));
    }
    localStorage.setItem('vammo_carts_seeded_v6_cp', '1');
  }
  _cartsCache = raw;
  return raw;
}
function saveCarts(a) { _cartsCache = a; localStorage.setItem('vammo_carts', JSON.stringify(a)); }
function getCartsByBase(base) { return getCarts().filter(c => c.base === base); }

// Sincronização paralela via webhook PRINCIPAL (aba 'Carrinhos' do GAS) —
// independente do servidor de presença, garante que encarregado/supervisor enxergam
// qualquer cadastro extra (MC 37, Q01, etc) feito pelo gestor.
function pushCartToGAS(nome, base) {
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  gasGet(cfg.webhookUrl,
    'action=cartAdd&nome=' + encodeURIComponent(nome) +
    '&base=' + encodeURIComponent(base) +
    '&por=' + encodeURIComponent((getStoredAuth()||{}).email||'gestor'),
    () => {});
}
function removeCartFromGAS(nome) {
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  gasGet(cfg.webhookUrl, 'action=cartRemove&nome=' + encodeURIComponent(nome), () => {});
}
function syncCartsFromGAS(cb) {
  const cfg = getConfig();
  if (!cfg.webhookUrl) { if (cb) cb(false); return; }
  gasGet(cfg.webhookUrl, 'action=cartsGet', (data, err) => {
    if (err || !data?.ok || !Array.isArray(data.carts)) { if (cb) cb(false); return; }
    if (!data.carts.length) { if (cb) cb(true, 0); return; }
    const local = getCarts();
    const byNome = new Map(local.map(c => [c.nome, c]));
    data.carts.forEach(s => {
      if (!s.nome) return;
      const existing = byNome.get(s.nome);
      if (existing) { if (s.base) existing.base = s.base; }
      else { byNome.set(s.nome, { nome: s.nome, base: s.base || inferBaseFromName(s.nome) }); }
    });
    const merged = Array.from(byNome.values()).sort((a,b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
    saveCarts(merged);
    if (cb) cb(true, merged.length);
  });
}
// Seed inicial: sobe TODOS os carrinhos locais pro servidor (idempotente — dedup por nome no GAS)
function seedCartsToGAS() {
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  const carts = getCarts();
  if (!carts.length) return;
  carts.forEach((c, i) => setTimeout(() => pushCartToGAS(c.nome, c.base), i * 150));
}
function getCartBase(nome) {
  const norm = normalizeCartName(nome);
  const c = getCarts().find(x => normalizeCartName(x.nome) === norm);
  return c ? c.base : inferBaseFromName(nome);
}

// Catálogo de ferramentas (espelhado do checkin)
const TOOLS_CATALOG = [
  { cat: "ALICATES", items: ["Alicate de bico","Alicate de corte","Alicate universal","Alicate de pressão"] },
  { cat: "ALLEN LONGA", items: ["Allen longa 4mm","Allen longa 5mm","Allen longa 6mm"] },
  { cat: 'SOQUETES 1/2"', items: ["Soquete 10mm","Soquete 12mm","Soquete 13mm","Soquete 14mm","Soquete 17mm","Soquete 19mm","Soquete 22mm"] },
  { cat: "CHAVE L / BIELA", items: ["Chave L 8mm","Chave L 10mm","Chave L 12mm","Chave L 13mm","Chave L 14mm","Chave L 17mm"] },
  { cat: "CHAVE COMBINADA", items: ["Combinada 8mm","Combinada 10mm","Combinada 12mm","Combinada 13mm","Combinada 14mm","Combinada 17mm","Combinada 19mm","Combinada 32mm"] },
  { cat: "MARTELOS / MARRETAS", items: ["Marreta de borracha","Marreta 1kg"] },
  { cat: "CHAVES DE FENDA", items: ["Chave Philips","Chave de fenda"] },
  { cat: 'CATRACA / EXTENSÃO', items: ['Catraca 1/2" reversível','Extensor longo 1/2"'] }
];
function flatTools() { return TOOLS_CATALOG.flatMap(c => c.items); }

function defaultEstoque() {
  const e = {};
  ESTOQUE_BASES.forEach(b => {
    e[b] = {};
    flatTools().forEach(t => { e[b][t] = 0; });
  });
  return e;
}
function getEstoque() {
  let raw;
  try { raw = JSON.parse(localStorage.getItem('vammo_estoque')); } catch { raw = null; }
  if (!raw || typeof raw !== 'object') {
    const def = defaultEstoque();
    localStorage.setItem('vammo_estoque', JSON.stringify(def));
    return def;
  }
  ESTOQUE_BASES.forEach(b => {
    if (!raw[b]) raw[b] = {};
    flatTools().forEach(t => { if (typeof raw[b][t] !== 'number') raw[b][t] = 0; });
  });
  return raw;
}
function saveEstoque(e) { localStorage.setItem('vammo_estoque', JSON.stringify(e)); }

// ─── PERFIS DE CARRINHO ──────────────────────────────────────────────────────
const PERFIL_NOMES = ['Mecânico', 'Diagnóstico', 'Qualidade'];
const PERFIL_CORES = { 'Mecânico': '#22c55e', 'Diagnóstico': '#3b82f6', 'Qualidade': '#a855f7' };
let _perfisCfg = null; // { perfis: {Diagnóstico:[...], Qualidade:[...]}, carrinhos: {cart: perfil} }
function getPerfisConfig() {
  if (_perfisCfg && _perfisCfg.perfis) return _perfisCfg;
  return { perfis: { 'Diagnóstico': [], 'Qualidade': [] }, carrinhos: {} };
}
function getCartPerfil(nome) {
  const cfg = getPerfisConfig(); const n = normalizeCartName(nome);
  return (cfg.carrinhos && (cfg.carrinhos[n] || cfg.carrinhos[nome])) || 'Mecânico';
}
function getPerfilTools(perfil) {
  if (perfil === 'Mecânico') return flatTools();
  const cfg = getPerfisConfig();
  return (cfg.perfis && cfg.perfis[perfil]) || [];
}
function syncPerfisFromGAS() {
  const cfg = getConfig(); if (!cfg.presenceUrl) return;
  gasGet(cfg.presenceUrl, 'action=perfisGet', (d) => {
    if (d && d.ok && d.config) {
      _perfisCfg = d.config;
      // Lista de carrinhos é compartilhada pelo servidor (entre aparelhos e apps).
      if (isSupervisor()) {
        // supervisor adota a lista do servidor (fonte = gestor)
        if (Array.isArray(d.config.cartList) && d.config.cartList.length) saveCarts(d.config.cartList);
      } else {
        // gestor é a fonte da verdade: publica a lista local em todo sync
        pushCartListToGAS();
      }
      try { renderCarrinhos(); } catch(e){}
      if (document.getElementById('panel-perfis')?.classList.contains('active')) { try { renderPerfis(); } catch(e){} }
    }
  });
}
// Publica a lista de carrinhos local no servidor (dentro do config de perfis).
// Busca o config atual antes de mesclar pra NUNCA sobrescrever os perfis do servidor.
function pushCartListToGAS() {
  const cfg = getConfig(); if (!cfg.presenceUrl) return;
  gasGet(cfg.presenceUrl, 'action=perfisGet', (d) => {
    const base = (d && d.config) ? d.config : (_perfisCfg || {});
    const config = Object.assign({}, base, { cartList: getCarts() });
    _perfisCfg = config;
    fetch(cfg.presenceUrl, { method:'POST', mode:'no-cors', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify({ _action:'perfisSet', config }) }).catch(()=>{});
  });
}
function savePerfisToGAS(config, cb) {
  const cfg = getConfig(); if (!cfg.presenceUrl) { cb && cb(false, 'sem-url'); return; }
  // Perfis ficam no serviço de presença (não no backend dos carrinhos).
  gasGet(cfg.presenceUrl, 'action=perfisGet', (d) => {
    if (!d || !('config' in d)) { cb && cb(false, 'backend-sem-perfis'); return; }
    config.cartList = getCarts(); // preserva a lista de carrinhos ao salvar perfis
    _perfisCfg = config;
    fetch(cfg.presenceUrl, { method:'POST', mode:'no-cors', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify({ _action:'perfisSet', config }) })
      .then(() => { cb && cb(true); }).catch(() => { cb && cb(true); });
  });
}
function _pfExtraHtml(perfil, t){
  return `<label style="display:flex;align-items:center;gap:7px;font-size:13.5px;color:var(--wh);padding:2px 0;cursor:pointer;"><input type="checkbox" class="pf-tool" data-perfil="${perfil}" value="${String(t).replace(/"/g,'&quot;')}" checked> 🔧 ${t}</label>`;
}
function addToolPerfil(perfil){
  const inp = document.getElementById('pf-add-'+perfil); if (!inp) return;
  const v = (inp.value||'').trim(); if (!v) { inp.focus(); return; }
  const dup = Array.from(document.querySelectorAll('.pf-tool[data-perfil="'+perfil+'"]')).some(cb => cb.value.toLowerCase() === v.toLowerCase());
  if (!dup) document.getElementById('pf-extras-'+perfil).insertAdjacentHTML('beforeend', _pfExtraHtml(perfil, v));
  inp.value = ''; inp.focus();
}
function renderPerfis() {
  const body = document.getElementById('perfis-body'); if (!body) return;
  let html = '<div style="margin-bottom:10px;color:var(--w2);font-size:14px;"><b>1) Ferramentas de cada perfil</b> · <span style="color:var(--gr)">Mecânico = catálogo completo. Marque as do Diagnóstico e Qualidade. Ferramenta que não está na lista? Use "Extras" pra adicionar.</span></div>';
  ['Diagnóstico','Qualidade'].forEach(perfil => {
    const list = getPerfilTools(perfil);
    const sel = new Set(list);
    const catalogo = new Set(flatTools());
    const extras = list.filter(t => !catalogo.has(t));
    const cor = PERFIL_CORES[perfil];
    html += `<div style="border:1px solid var(--bd);border-radius:8px;padding:14px;margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
        <span style="width:14px;height:14px;border-radius:4px;background:${cor};display:inline-block;"></span>
        <b style="color:${cor};font-size:17px;">${perfil}</b>
        <span style="color:var(--gr);font-size:12.5px;">(${sel.size} ferramenta(s))</span>
        <button class="btn-sm btn-outline" style="margin-left:auto;font-size:12px;" onclick="marcarTodasPerfil('${perfil}',true)">Todas</button>
        <button class="btn-sm btn-outline" style="font-size:12px;" onclick="marcarTodasPerfil('${perfil}',false)">Nenhuma</button>
      </div>
      <div style="columns:2;column-gap:22px;">`;
    TOOLS_CATALOG.forEach(cat => {
      html += `<div style="break-inside:avoid;margin-bottom:8px;"><div style="color:${cor};font-size:11.5px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;margin:5px 0 2px;">${cat.cat}</div>`;
      cat.items.forEach(t => {
        html += `<label style="display:flex;align-items:center;gap:7px;font-size:13.5px;color:var(--w2);padding:2px 0;cursor:pointer;"><input type="checkbox" class="pf-tool" data-perfil="${perfil}" value="${String(t).replace(/"/g,'&quot;')}" ${sel.has(t)?'checked':''}> ${t}</label>`;
      });
      html += `</div>`;
    });
    html += `</div>
      <div style="border-top:1px dashed var(--bd);margin-top:10px;padding-top:10px;">
        <div style="color:var(--az);font-size:12px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;margin-bottom:4px;">+ Ferramentas extras (fora do catálogo do mecânico)</div>
        <div id="pf-extras-${perfil}">${extras.map(t => _pfExtraHtml(perfil, t)).join('')}</div>
        <div style="display:flex;gap:6px;margin-top:8px;">
          <input id="pf-add-${perfil}" placeholder="Nome da ferramenta + Enter" onkeydown="if(event.key==='Enter'){event.preventDefault();addToolPerfil('${perfil}');}" style="flex:1;padding:8px 10px;background:var(--c1);border:1px solid var(--bd);border-radius:6px;color:var(--wh);font-size:13.5px;">
          <button class="btn-sm btn-az" onclick="addToolPerfil('${perfil}')">+ Adicionar</button>
        </div>
      </div>
    </div>`;
  });
  html += '<div style="margin:16px 0 8px;color:var(--w2);font-size:14px;"><b>2) Perfil de cada carrinho</b></div>';
  BASES.forEach(base => {
    const carts = getCarts().filter(c => c.base === base);
    if (!carts.length) return;
    html += `<div style="margin-bottom:12px;"><div style="color:var(--gr);font-size:12.5px;text-transform:uppercase;letter-spacing:1px;margin-bottom:5px;">${base}</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:7px;">`;
    carts.forEach(c => {
      const p = getCartPerfil(c.nome);
      html += `<div style="display:flex;align-items:center;gap:7px;background:var(--c1);border:1px solid var(--bd);border-radius:6px;padding:7px 10px;">
        <span style="width:10px;height:10px;border-radius:50%;background:${PERFIL_CORES[p]};flex:0 0 auto;"></span>
        <span style="flex:1;color:var(--wh);font-size:13.5px;font-weight:700;">${c.nome}</span>
        <select class="pf-cart" data-cart="${String(c.nome).replace(/"/g,'&quot;')}" onchange="this.previousElementSibling.previousElementSibling.style.background=({'Mecânico':'#22c55e','Diagnóstico':'#3b82f6','Qualidade':'#a855f7'})[this.value]" style="padding:5px 7px;background:var(--c1);border:1px solid var(--bd);border-radius:5px;color:var(--wh);font-size:12.5px;">
          ${PERFIL_NOMES.map(pn=>`<option ${pn===p?'selected':''}>${pn}</option>`).join('')}
        </select></div>`;
    });
    html += `</div></div>`;
  });
  body.innerHTML = html;
}
function marcarTodasPerfil(perfil, val){ document.querySelectorAll('.pf-tool[data-perfil="'+perfil+'"]').forEach(cb => cb.checked = val); }
function salvarPerfis(){
  const perfis = {};
  ['Diagnóstico','Qualidade'].forEach(perfil => {
    perfis[perfil] = Array.from(document.querySelectorAll('.pf-tool[data-perfil="'+perfil+'"]:checked')).map(cb => cb.value);
  });
  const carrinhos = {};
  document.querySelectorAll('.pf-cart').forEach(s => { const p = s.value; if (p && p !== 'Mecânico') carrinhos[normalizeCartName(s.dataset.cart)] = p; });
  savePerfisToGAS({ perfis, carrinhos }, (ok, reason) => {
    if (ok) { try { renderCarrinhos(); } catch(e){} alert('✅ Perfis salvos! O check-in e o painel já passam a usar.'); }
    else if (reason === 'backend-sem-perfis') alert('⚠ NÃO salvei: o backend ainda não tem os perfis.\n\nCole o snippet (perfisGet/perfisSet) no Apps Script dos carrinhos e dê "Nova versão" na implantação. Depois clique em Salvar de novo.\n\n(Bloqueei pra não criar registro vazio no Sheets.)');
    else alert('⚠ Servidor não configurado (sem URL).');
  });
}

// Preço unitário por ferramenta (global, igual em todas bases)
// Cacheado em memória: getPreco é chamado milhares de vezes por render (estoque
// + patrimônio); sem cache, fazia JSON.parse a cada chamada e travava.
let _precosCache = null;
function getPrecos() {
  if (_precosCache) return _precosCache;
  try { _precosCache = JSON.parse(localStorage.getItem('vammo_precos')) || {}; } catch { _precosCache = {}; }
  return _precosCache;
}
function savePrecos(p) { _precosCache = p; localStorage.setItem('vammo_precos', JSON.stringify(p)); }
function getPreco(ferr) { return Number(getPrecos()[ferr]) || 0; }
// Conjunto de carrinhos que JÁ tiveram registro (check-in/out).
function cartsComRegistro() {
  const set = new Set();
  (getRecords() || []).forEach(r => { if (r && r.carrinho) set.add(normalizeCartName(r.carrinho)); });
  return set;
}
// Valor das ferramentas que estão NOS CARRINHOS de uma base (1 jogo por carrinho,
// conforme o perfil). Só conta carrinhos que já tiveram registro — carrinho
// cadastrado pro futuro (sem uso) não entra no patrimônio.
function valorFerramentasEmCarrinho(base, comReg) {
  const reg = comReg || cartsComRegistro();
  return getCartsByBase(base).reduce((s, c) => {
    if (!reg.has(normalizeCartName(c.nome))) return s;
    const tools = getPerfilTools(getCartPerfil(c.nome)) || [];
    return s + tools.reduce((ss, t) => ss + getPreco(t), 0);
  }, 0);
}
function fmtMoney(n) {
  const v = Number(n) || 0;
  return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getBaixas() { try { return JSON.parse(localStorage.getItem('vammo_baixas')) || []; } catch { return []; } }
function saveBaixas(a) { localStorage.setItem('vammo_baixas', JSON.stringify(a)); }

function getNCRepostas() { try { return JSON.parse(localStorage.getItem('vammo_nc_repostas')) || {}; } catch { return {}; } }
// setItem CRU aqui derrubava o callback inteiro do syncNCsComServidor: _serverOpenNCs já
// estava preenchido, mas o renderNC logo abaixo nunca rodava — a tabela ficava vazia dizendo
// "0 NC(s) abertas no servidor", sem erro nenhum na tela. E o cenário é real: esta chave cresce
// sem poda e divide os ~5MB com vammo_registros, que só poda a SI MESMO ao estourar (quem
// quebra é o vizinho). Agora, se estourar, poda as marcas mais antigas até caber. (fix)
function saveNCRepostas(o) {
  try { localStorage.setItem('vammo_nc_repostas', JSON.stringify(o)); return true; }
  catch (e) {
    const chaves = Object.keys(o)
      .sort((a, b) => (Date.parse(o[a]?.ts) || 0) - (Date.parse(o[b]?.ts) || 0)); // + antigas 1º
    let obj = o;
    for (let tent = 0; tent < 10 && chaves.length; tent++) {
      const corta = Math.max(1, Math.floor(chaves.length * 0.25));
      chaves.splice(0, corta).forEach(k => { delete obj[k]; });
      try { localStorage.setItem('vammo_nc_repostas', JSON.stringify(obj)); return true; }
      catch (e2) { /* segue podando */ }
    }
    console.warn('[VAMMO] quota localStorage: nao deu pra gravar vammo_nc_repostas', e);
    return false;
  }
}
function ncKey(recId, ferramenta) { return recId + '|' + ferramenta; }
function isNCReposta(recId, ferramenta) { return !!getNCRepostas()[ncKey(recId, ferramenta)]; }

// ─── SIDEBAR / PANEL ──────────────────────────────────────────────────────────
function showPanel(id) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('panel-' + id).classList.add('active');
  document.querySelector(`[data-panel="${id}"]`)?.classList.add('active');
  const titles = { perfis:'Perfis de carrinho', frota:'Gestão de celulares', dashboard:'Visão geral', registros:'Registros', nc:'Não Conformidades', carrinhos:'Carrinhos', estoque:'Estoque por Base', colab:'Colaboradores', links:'Links de Acesso', logs:'Logs de Auditoria', config:'Configurações' };
  document.getElementById('top-title').textContent = titles[id] || id;
  VammoUI.panelChanged(id);
  closeSidebar();

  if (id === 'dashboard') renderDashboard();
  if (id === 'registros') renderRegistros();
  if (id === 'nc') renderNC();
  if (id === 'carrinhos') { renderCarrinhos(); syncPerfisFromGAS(); refreshOsStatus(); fetchManualGrants(); renderRhidGaps(); }
  if (id === 'perfis') { renderPerfis(); syncPerfisFromGAS(); }
  if (id === 'estoque') { renderEstoque(); syncEstoqueFromGAS(); syncGameStartFromGAS(); }
  if (id === 'frota') { renderFrota(); refreshPresence(); }
  if (id === 'nc') syncNCsComServidor(true); // silent: alinha local com servidor ao abrir
  if (id === 'colab') renderColab();
  if (id === 'links') renderLinks();
  if (id === 'logs') { renderLogs(); syncLogsFromGAS(); }
  if (id === 'config') { renderConfig(); fetchManualQrFlag(); }
}

// ─── LINKS DE ACESSO ──────────────────────────────────────────────────────────
// Novos links (Netlify) — limpos, sem nome pessoal. Antigos (GitHub Pages) continuam ativos pra quem já compartilhou.
const LINKS_NETLIFY = 'https://vammo-carrinhos.netlify.app';
const LINKS_GITHUB  = 'https://henriqueterceiro-eng.github.io/VAMMOCARRINHOS';
function renderLinks() {
  const wrap = document.getElementById('links-list');
  if (!wrap) return;
  const grupos = [
    {
      titulo: '📊 GESTÃO CENTRAL',
      cor: 'var(--az)',
      desc: 'Visão completa de todas as bases. Para você, Marcelo, Billy.',
      links: [
        { rotulo: 'Gestor central', url: `${LINKS_GITHUB}/vammo_cart_gestor.html`, perfil: 'Vê tudo' },
      ]
    },
    {
      titulo: '🧑‍🔧 SUPERVISOR DE BASE',
      cor: 'var(--gn)',
      desc: 'Mesmas ações do gestor mas só vê 1 base. Pode repor, transferir, pedido, inventário. Mande pro Luciano/Wladmir/Ronaldo/Edson.',
      links: [
        { rotulo: 'Supervisor Mooca (Luciano / Wladmir)', url: `${LINKS_GITHUB}/vammo_cart_gestor.html?role=supervisor&base=Mooca`, perfil: 'Repor, transfer, inventário · só Mooca' },
        { rotulo: 'Supervisor Osasco (Ronaldo)', url: `${LINKS_GITHUB}/vammo_cart_gestor.html?role=supervisor&base=Osasco`, perfil: 'Repor, transfer, inventário · só Osasco' },
        { rotulo: 'Supervisor SBC (Edson)', url: `${LINKS_GITHUB}/vammo_cart_gestor.html?role=supervisor&base=SBC`, perfil: 'Repor, transfer, inventário · só SBC' },
        { rotulo: 'Supervisor São Mateus', url: `${LINKS_GITHUB}/vammo_cart_gestor.html?role=supervisor&base=S%C3%A3o%20Mateus`, perfil: 'Repor, transfer, inventário · só São Mateus' },
        { rotulo: 'Supervisor Campinas', url: `${LINKS_GITHUB}/vammo_cart_gestor.html?role=supervisor&base=${encodeURIComponent('Campinas')}`, perfil: 'Repor, transfer, inventário · só Campinas' },
      ]
    },
    {
      titulo: '👁️ ENCARREGADO (read-only · tablet)',
      cor: 'var(--w2)',
      desc: 'Só visualiza os carrinhos da sua base, sem mexer em nada. Otimizado pra tablet (fullscreen + wake-lock).',
      links: [
        { rotulo: 'Encarregado Mooca', url: `${LINKS_GITHUB}/vammo_cart_encarregado.html?base=Mooca`, perfil: 'Só visualiza · Mooca' },
        { rotulo: 'Encarregado Osasco', url: `${LINKS_GITHUB}/vammo_cart_encarregado.html?base=Osasco`, perfil: 'Só visualiza · Osasco' },
        { rotulo: 'Encarregado SBC', url: `${LINKS_GITHUB}/vammo_cart_encarregado.html?base=SBC`, perfil: 'Só visualiza · SBC' },
        { rotulo: 'Encarregado São Mateus', url: `${LINKS_GITHUB}/vammo_cart_encarregado.html?base=S%C3%A3o%20Mateus`, perfil: 'Só visualiza · São Mateus' },
        { rotulo: 'Encarregado Campinas', url: `${LINKS_GITHUB}/vammo_cart_encarregado.html?base=${encodeURIComponent('Campinas')}`, perfil: 'Só visualiza · Campinas' },
      ]
    },
    {
      titulo: '🛠 MECÂNICO',
      cor: 'var(--yw)',
      desc: 'Check-in/check-out via QR code. Login Google obrigatório (deve estar na lista de Colaboradores).',
      links: [
        { rotulo: 'App do Mecânico', url: `${LINKS_GITHUB}/vammo_cart_checkin.html`, perfil: 'Quem opera o carrinho' },
      ]
    },
  ];
  let gruposView = grupos;
  if (isSupervisor()) {
    gruposView = grupos.map(g => ({ titulo: g.titulo, cor: g.cor, desc: g.desc, links: g.links.filter(l => (l.rotulo + ' ' + l.url).includes(_SUPERVISOR_BASE)) })).filter(g => g.links.length);
  }
  wrap.innerHTML = `<div style="background:rgba(46,194,255,.08);border:1px solid rgba(46,194,255,.25);border-radius:8px;padding:12px 14px;margin-bottom:14px;font-size:12px;color:var(--w2);line-height:1.5;">
    💡 Links de acesso${isSupervisor() ? ' · base ' + _SUPERVISOR_BASE : ''}. Copie e compartilhe — abrem direto (GitHub Pages).
  </div>` + gruposView.map(g => `
    <div style="border:1px solid var(--bd);border-radius:8px;padding:14px;background:var(--c1);">
      <div style="font-family:'Barlow Condensed',sans-serif;font-size:15px;font-weight:900;letter-spacing:1.5px;color:${g.cor};margin-bottom:4px;">${g.titulo}</div>
      <div style="font-size:11.5px;color:var(--gr);margin-bottom:12px;">${g.desc}</div>
      ${g.links.map((l, i) => `
        <div style="background:var(--c2);border:1px solid var(--bd);border-radius:6px;padding:10px 12px;margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:6px;flex-wrap:wrap;">
            <div style="font-size:13px;font-weight:700;color:var(--wh);">${l.rotulo}</div>
            <div style="font-size:10.5px;color:var(--gr);font-style:italic;">${l.perfil}</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <input type="text" readonly value="${l.url}" onclick="this.select()" style="flex:1;min-width:220px;padding:7px 9px;font-size:11px;background:var(--c1);border:1px solid var(--bd);border-radius:5px;color:var(--wh);font-family:monospace;font-weight:700;">
            <button class="btn-sm btn-az" onclick="copiarLink('${l.url.replace(/'/g,"\\'")}', this)" style="padding:7px 12px;font-size:11px;font-weight:800;">📋 Copiar</button>
            <a href="${l.url}" target="_blank" class="btn-sm btn-outline" style="padding:7px 12px;font-size:11px;font-weight:800;text-decoration:none;display:inline-block;">↗ Abrir</a>
          </div>
          ${l.alt ? `<details style="margin-top:6px;"><summary style="color:var(--gr);font-size:10.5px;cursor:pointer;user-select:none;">link antigo (ainda funciona)</summary>
            <div style="display:flex;gap:6px;align-items:center;margin-top:6px;">
              <input type="text" readonly value="${l.alt}" onclick="this.select()" style="flex:1;min-width:220px;padding:6px 8px;font-size:10.5px;background:var(--c1);border:1px solid var(--bd);border-radius:4px;color:var(--gr);font-family:monospace;">
              <button class="btn-sm btn-outline" onclick="copiarLink('${l.alt.replace(/'/g,"\\'")}', this)" style="padding:6px 10px;font-size:10px;">📋</button>
            </div>
          </details>` : ''}
        </div>
      `).join('')}
    </div>
  `).join('');
}

// ─── LOGS DE AUDITORIA ─────────────────────────────────────────────────────
let _logsCache = [];
function syncLogsFromGAS() {
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  const wrap = document.getElementById('logs-tbody-wrap');
  if (wrap) wrap.innerHTML = '<div style="padding:40px;text-align:center;color:var(--gr);font-size:13px;">⏳ Carregando logs do servidor...</div>';
  gasGet(cfg.webhookUrl, 'action=logsGet&limit=1000', (d, err) => {
    if (err || !d?.ok) {
      if (wrap) wrap.innerHTML = `<div style="padding:40px;text-align:center;color:var(--rd);font-size:13px;">❌ Erro ao carregar logs: ${err||d?.error||'desconhecido'}</div>`;
      return;
    }
    _logsCache = d.logs || [];
    // popula filtro de ações
    const acoes = [...new Set(_logsCache.map(l => l.acao).filter(Boolean))].sort();
    const sel = document.getElementById('logs-filt-acao');
    if (sel) {
      const v = sel.value;
      sel.innerHTML = '<option value="">Todas as ações</option>' + acoes.map(a => `<option value="${a}"${v===a?' selected':''}>${a}</option>`).join('');
    }
    renderLogs();
  });
}
function renderLogs() {
  const wrap = document.getElementById('logs-tbody-wrap');
  if (!wrap) return;
  const q = (document.getElementById('logs-search')?.value || '').toLowerCase();
  const filtAcao = document.getElementById('logs-filt-acao')?.value || '';
  const filtBase = isSupervisor() ? _SUPERVISOR_BASE : (document.getElementById('logs-filt-base')?.value || '');
  const filtDe = document.getElementById('logs-filt-de')?.value || '';
  const filtAte = document.getElementById('logs-filt-ate')?.value || '';
  const deMs = filtDe ? new Date(filtDe + 'T00:00:00').getTime() : null;
  const ateMs = filtAte ? new Date(filtAte + 'T23:59:59').getTime() : null;
  const filtered = _logsCache.filter(l => {
    if (filtAcao && l.acao !== filtAcao) return false;
    if (filtBase && l.base !== filtBase) return false;
    if (deMs || ateMs) { const t = l.ts ? new Date(l.ts).getTime() : 0; if (deMs && t < deMs) return false; if (ateMs && t > ateMs) return false; }
    if (!q) return true;
    return (l.acao + ' ' + l.email + ' ' + l.nome + ' ' + l.base + ' ' + l.detalhes + ' ' + l.origem).toLowerCase().includes(q);
  });
  if (!filtered.length) {
    wrap.innerHTML = '<div style="padding:40px;text-align:center;color:var(--gr);font-size:13px;">Nenhum log corresponde ao filtro.</div>';
    return;
  }
  wrap.innerHTML = `<table style="width:100%;border-collapse:collapse;font-size:12px;">
    <thead>
      <tr style="background:var(--c2);position:sticky;top:0;z-index:1;">
        <th style="padding:8px 10px;text-align:left;color:var(--gr);font-weight:700;letter-spacing:1px;text-transform:uppercase;font-size:10.5px;">Data/Hora</th>
        <th style="padding:8px 10px;text-align:left;color:var(--gr);font-weight:700;letter-spacing:1px;text-transform:uppercase;font-size:10.5px;">Ação</th>
        <th style="padding:8px 10px;text-align:left;color:var(--gr);font-weight:700;letter-spacing:1px;text-transform:uppercase;font-size:10.5px;">Por</th>
        <th style="padding:8px 10px;text-align:left;color:var(--gr);font-weight:700;letter-spacing:1px;text-transform:uppercase;font-size:10.5px;">Base</th>
        <th style="padding:8px 10px;text-align:left;color:var(--gr);font-weight:700;letter-spacing:1px;text-transform:uppercase;font-size:10.5px;">Detalhes</th>
        <th style="padding:8px 10px;text-align:left;color:var(--gr);font-weight:700;letter-spacing:1px;text-transform:uppercase;font-size:10.5px;">Origem</th>
      </tr>
    </thead>
    <tbody>
      ${filtered.map(l => {
        const enc = (String(l.origem||'').toLowerCase()==='encarregado' || ENCARREGADOS_EMAILS.includes(String(l.email||'').toLowerCase().trim())) && /^cart_/.test(l.acao||'');
        return `
        <tr style="border-top:1px solid ${enc?'rgba(239,68,68,.35)':'rgba(255,255,255,.04)'};${enc?'background:rgba(239,68,68,.10);':''}">
          <td style="padding:8px 10px;color:var(--w2);white-space:nowrap;font-family:monospace;font-size:11px;">${l.ts ? new Date(l.ts).toLocaleString('pt-BR') : '—'}</td>
          <td style="padding:8px 10px;">${enc?'<span title="Encarregado logou em carrinho de mecânico">⚠️ </span>':''}<span style="background:${enc?'rgba(239,68,68,.18)':'rgba(46,194,255,.12)'};color:${enc?'#ef4444':'var(--az)'};padding:3px 7px;border-radius:4px;font-size:10.5px;font-family:monospace;font-weight:700;">${l.acao}</span></td>
          <td style="padding:8px 10px;color:var(--wh);font-size:11.5px;"><div>${l.nome||'—'}</div><div style="color:var(--gr);font-size:10.5px;">${l.email||''}</div></td>
          <td style="padding:8px 10px;color:var(--w2);font-size:11.5px;">${l.base||'—'}</td>
          <td style="padding:8px 10px;color:var(--w2);font-size:11.5px;">${l.detalhes||''}</td>
          <td style="padding:8px 10px;font-size:10.5px;color:${enc?'#ef4444':'var(--gr)'};font-weight:${enc?'800':'400'};">${enc?'ENCARREGADO ⚠':(l.origem||'')}</td>
        </tr>`;
      }).join('')}
    </tbody>
  </table>
  <div style="padding:10px 12px;background:var(--c2);border-top:1px solid var(--bd);color:var(--gr);font-size:11px;text-align:center;">${filtered.length} de ${_logsCache.length} entradas</div>`;
}

// Varre TODOS os registros (inclusive antigos) e lista check-ins feitos por encarregado
function abrirEncarregadosEmCarrinho() {
  const encs = ENCARREGADOS_EMAILS.map(e => e.toLowerCase());
  const recs = (getRecords() || [])
    .filter(r => encs.includes(String(r.mecanico || '').toLowerCase().trim()))
    .sort((a,b) => new Date(b.ts) - new Date(a.ts));
  let body;
  if (!recs.length) {
    body = '<div style="padding:30px;text-align:center;color:var(--gr);font-size:14px;">✅ Nenhum check-in de encarregado nos registros.</div>';
  } else {
    body = `<table style="width:100%;border-collapse:collapse;font-size:12.5px;">
      <thead><tr style="color:var(--gr);text-transform:uppercase;font-size:10px;letter-spacing:1px;">
        <th style="text-align:left;padding:6px 8px;">Data/Hora</th><th style="text-align:left;padding:6px 8px;">Encarregado</th><th style="text-align:left;padding:6px 8px;">Carrinho</th><th style="padding:6px 8px;">Ação</th><th style="padding:6px 8px;">NC</th></tr></thead>
      <tbody>${recs.map(r => `<tr style="border-top:1px solid rgba(239,68,68,.22);background:rgba(239,68,68,.07);">
        <td style="padding:6px 8px;font-family:monospace;font-size:11px;color:var(--w2);white-space:nowrap;">${r.ts ? new Date(r.ts).toLocaleString('pt-BR') : '—'}</td>
        <td style="padding:6px 8px;color:#ef4444;font-weight:700;">${r.mecanico || ''}</td>
        <td style="padding:6px 8px;color:var(--wh);font-weight:800;">${r.carrinho || ''}</td>
        <td style="padding:6px 8px;text-align:center;color:var(--w2);">${r.tipo === 'checkin' ? 'entrou' : 'saiu'}</td>
        <td style="padding:6px 8px;text-align:center;color:var(--yw);font-weight:700;">${r.nc_count || 0}</td></tr>`).join('')}</tbody></table>`;
  }
  const ov = document.createElement('div'); ov.id = 'encarg-overlay';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:100000;display:flex;align-items:center;justify-content:center;padding:18px;';
  ov.innerHTML = `<div style="background:var(--c1);border:1px solid var(--rd);border-radius:12px;max-width:760px;width:100%;max-height:88vh;display:flex;flex-direction:column;">
    <div style="display:flex;align-items:center;gap:8px;padding:14px 18px;border-bottom:1px solid var(--bd);">
      <div style="flex:1;font-family:'Barlow Condensed',sans-serif;font-size:32px;font-weight:900;letter-spacing:1.5px;color:#ef4444;">⚠️ ENCARREGADOS EM CARRINHO <span style="color:var(--gr);font-size:12px;">· ${recs.length} registro(s)</span></div>
      <button class="btn-sm" style="background:var(--bd);" onclick="document.getElementById('encarg-overlay').remove()">✕</button>
    </div>
    <div style="padding:14px 18px;overflow-y:auto;">
      <div style="font-size:11.5px;color:var(--gr);margin-bottom:10px;">Todo check-in/checkout feito por e-mail de <b>encarregado</b> — varre <b>todos os registros</b> (inclusive antigos). Encarregado não deveria operar carrinho de mecânico.</div>
      ${body}</div></div>`;
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
}

function copiarLink(url, btn) {
  navigator.clipboard.writeText(url).then(() => {
    const orig = btn.textContent;
    btn.textContent = '✅ Copiado!';
    btn.style.background = 'var(--gn)';
    setTimeout(() => { btn.textContent = orig; btn.style.background = ''; }, 1500);
  }).catch(() => {
    const ta = document.createElement('textarea');
    ta.value = url; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); btn.textContent = '✅ Copiado!'; } catch { alert('Não consegui copiar — selecione e copie manual.'); }
    document.body.removeChild(ta);
    setTimeout(() => { btn.textContent = '📋 Copiar'; }, 1500);
  });
}

function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('overlay').classList.add('show');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('show');
}

// ─── CARRINHOS ────────────────────────────────────────────────────────────────
let _currentBaseTab = 'Mooca';

function setBaseTab(base) {
  _currentBaseTab = base;
  renderCarrinhos();
  if(typeof renderRhidRows === 'function') renderRhidRows();  // re-filtra o log de gap pela base
}

// ─── RELATÓRIO DE NC POR BASE ───────────────────────────────────────────────
// ─── BUSCAR APARELHO (IMEI / serial / nome / e-mail) ─────────────────────────
function abrirBuscaAparelho(){
  const ov = document.createElement('div'); ov.id='busca-ap-overlay';
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.8);z-index:100001;display:flex;align-items:flex-start;justify-content:center;padding:40px 18px;';
  ov.innerHTML = `<div style="background:var(--c1);border:1px solid var(--bd);border-radius:12px;max-width:620px;width:100%;max-height:82vh;display:flex;flex-direction:column;">
    <div style="display:flex;align-items:center;gap:8px;padding:14px 18px;border-bottom:1px solid var(--bd);">
      <div style="flex:1;font-family:'Barlow Condensed',sans-serif;font-size:32px;font-weight:900;letter-spacing:1.5px;color:var(--wh);">🔎 BUSCAR APARELHO</div>
      <button class="btn-sm" style="background:var(--bd);" onclick="document.getElementById('busca-ap-overlay').remove()">✕</button>
    </div>
    <div style="padding:14px 18px;overflow-y:auto;">
      <input id="busca-ap-inp" oninput="renderBuscaAparelho()" placeholder="IMEI, serial, nome ou e-mail…" style="width:100%;padding:10px 12px;background:var(--c1);border:1px solid var(--bd);border-radius:7px;color:var(--wh);font-size:14px;box-sizing:border-box;">
      <div id="busca-ap-res" style="margin-top:12px;"></div>
    </div></div>`;
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
  setTimeout(() => { const i = document.getElementById('busca-ap-inp'); if (i) i.focus(); }, 50);
}
function renderBuscaAparelho(){
  const res = document.getElementById('busca-ap-res'); if (!res) return;
  const q = (document.getElementById('busca-ap-inp').value||'').trim().toLowerCase();
  if (q.length < 2) { res.innerHTML = '<div style="color:var(--gr);font-size:12.5px;padding:8px;">Digite ao menos 2 caracteres (IMEI, serial, nome ou e-mail).</div>'; return; }
  const qd = q.replace(/\D/g,'');
  const hits = (_presDevices||[]).filter(d => {
    const nome=(d.number||'').toLowerCase(), email=(d.email||'').toLowerCase(), serial=(d.serial||'').toLowerCase(), imei=(d.imei||'');
    return nome.includes(q) || email.includes(q) || serial.includes(q) || (qd.length>=4 && (imei.includes(qd) || serial.replace(/\D/g,'').includes(qd)));
  }).slice(0, 25);
  if (!hits.length) { res.innerHTML = '<div style="color:var(--gr);font-size:12.5px;padding:8px;">Nenhum aparelho encontrado. (A lista carrega junto com o painel — aguarde alguns segundos se acabou de abrir.)</div>'; return; }
  res.innerHTML = hits.map(d => `<div style="border:1px solid var(--bd);border-radius:8px;padding:10px 12px;margin-bottom:8px;background:var(--c2);">
    <div style="display:flex;align-items:center;gap:8px;">
      <span style="width:9px;height:9px;border-radius:50%;background:${d.online?'#22c55e':'#ef4444'};flex:0 0 auto;"></span>
      <b style="color:var(--wh);font-size:14px;">${d.number||'—'}</b>
      <span style="margin-left:auto;color:${d.online?'#22c55e':'#ef4444'};font-size:11px;font-weight:800;">${d.online?'ONLINE':'OFFLINE'}</span>
      ${d.battery!=null?`<span style="color:var(--w2);font-size:11.5px;">🔋 ${d.battery}%</span>`:''}
    </div>
    <div style="color:var(--az);font-size:12.5px;margin-top:3px;">${d.email||'(sem e-mail na descrição)'}</div>
    <div style="color:var(--gr);font-size:10.5px;font-family:monospace;margin-top:3px;">IMEI ${d.imei||'—'} · Serial ${d.serial||'—'}</div>
  </div>`).join('') + `<div style="color:var(--gr);font-size:10.5px;text-align:center;padding:4px;">${hits.length} resultado(s)</div>`;
}

function _aggNCporBase() {
  const map = {}; // base -> ferramenta -> {qtd, carts:Set, motivos:Set}
  (_serverOpenNCs || []).forEach(nc => {
    const base = getCartBase(nc.carrinho) || '—';
    const ferr = nc.ferramenta || '—';
    (map[base] = map[base] || {});
    const m = (map[base][ferr] = map[base][ferr] || { qtd: 0, carts: new Set(), motivos: new Set() });
    m.qtd++; m.carts.add(nc.carrinho); if (nc.motivo) m.motivos.add(nc.motivo);
  });
  return map;
}
// estoque/mínimo helpers p/ relatório e pedido
function _estoqueDe(base, ferr){ const e = getEstoque(); return (e[base] && Number(e[base][ferr])) || 0; }
function getEstoqueMin(){ try { return JSON.parse(localStorage.getItem('vammo_estoque_min')) || {}; } catch { return {}; } }
function saveEstoqueMin(m){ localStorage.setItem('vammo_estoque_min', JSON.stringify(m)); }
function getMin(base, ferr){ const m = getEstoqueMin(); return (m[base] && Number(m[base][ferr])) || 0; }

function abrirRelatorioNC() {
  const map = _aggNCporBase(); window._relncMap = map;
  const bases = Object.keys(map).sort();
  let total = 0, bodyHtml = '';
  if (!bases.length) {
    bodyHtml = '<div style="padding:30px;text-align:center;color:var(--gr);font-size:14px;">🎉 Nenhuma NC aberta — tudo certo!</div>';
  } else {
    bases.forEach(base => {
      const ferrs = Object.entries(map[base]).sort((a,b)=>b[1].qtd-a[1].qtd);
      const sub = ferrs.reduce((s,[,m])=>s+m.qtd,0); total += sub;
      bodyHtml += `<div style="margin-bottom:18px;">
        <div style="font-family:'Barlow Condensed',sans-serif;font-size:17px;font-weight:900;letter-spacing:1.5px;color:var(--az);margin-bottom:6px;">📍 ${base} <span style="color:var(--gr);font-size:13px;">· ${sub} NC</span></div>
        <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
          <thead><tr style="color:var(--gr);text-transform:uppercase;font-size:10px;letter-spacing:1px;">
            <th style="text-align:left;padding:5px 8px;">Ferramenta</th><th style="padding:5px 8px;"># NC</th><th style="padding:5px 8px;">Em estoque</th><th style="padding:5px 8px;">A comprar</th><th style="text-align:left;padding:5px 8px;">Carrinhos</th></tr></thead>
          <tbody>${ferrs.map(([f,m])=>{ const est=_estoqueDe(base,f); const comprar=Math.max(0,m.qtd-est); return `<tr style="border-top:1px solid rgba(255,255,255,.06);">
            <td style="padding:6px 8px;color:var(--wh);font-weight:700;">${f}</td>
            <td style="padding:6px 8px;text-align:center;color:var(--yw);font-weight:900;">${m.qtd}</td>
            <td style="padding:6px 8px;text-align:center;color:var(--w2);">${est}</td>
            <td style="padding:6px 8px;text-align:center;font-weight:900;color:${comprar>0?'#ef4444':'var(--gn)'};">${comprar}</td>
            <td style="padding:6px 8px;color:var(--w2);font-size:11px;">${[...m.carts].sort().join(', ')}</td></tr>`;}).join('')}</tbody>
        </table></div>`;
    });
  }
  const ov = document.createElement('div');
  ov.id = 'relnc-overlay';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:100000;display:flex;align-items:center;justify-content:center;padding:18px;';
  ov.innerHTML = `<div style="background:var(--c1);border:1px solid var(--bd);border-radius:12px;max-width:860px;width:100%;max-height:88vh;display:flex;flex-direction:column;">
    <div style="display:flex;align-items:center;gap:8px;padding:14px 18px;border-bottom:1px solid var(--bd);flex-wrap:wrap;">
      <div style="flex:1;min-width:160px;font-family:'Barlow Condensed',sans-serif;font-size:19px;font-weight:900;letter-spacing:2px;color:var(--wh);">📋 RELATÓRIO DE NC <span style="color:var(--gr);font-size:13px;">· ${total} no total</span></div>
      <button class="btn-sm btn-az" onclick="gerarPedidoCompra()" title="Gera PDF de compra: NCs a repor + estoque mínimo − estoque atual">🛒 Pedido de Compra</button>
      <button class="btn-sm btn-outline" onclick="abrirEstoqueMinimo()" title="Definir estoque mínimo por ferramenta/base">⚙ Estoque mínimo</button>
      <button class="btn-sm btn-outline" onclick="exportRelatorioNCCSV()">⬇ CSV</button>
      <button class="btn-sm btn-outline" onclick="imprimirRelatorioNC()">🖨 Imprimir</button>
      <button class="btn-sm" style="background:var(--bd);" onclick="document.getElementById('relnc-overlay').remove()">✕</button>
    </div>
    <div style="padding:16px 18px;overflow-y:auto;">${bodyHtml}</div></div>`;
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
}
function exportRelatorioNCCSV() {
  const map = window._relncMap || _aggNCporBase();
  let csv = 'Base;Ferramenta;# NC;Em estoque;A comprar;Carrinhos;Motivos\n';
  Object.keys(map).sort().forEach(base => {
    Object.entries(map[base]).sort((a,b)=>b[1].qtd-a[1].qtd).forEach(([f,m]) => {
      const est = _estoqueDe(base, f), comprar = Math.max(0, m.qtd - est);
      csv += [base, f, m.qtd, est, comprar, [...m.carts].sort().join(' | '), [...m.motivos].join(' | ')]
        .map(x => `"${String(x).replace(/"/g,'""')}"`).join(';') + '\n';
    });
  });
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'relatorio_nc_' + new Date().toISOString().slice(0,10) + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
}
// LISTA PADRÃO DE FERRAMENTAS — escolhe o perfil, depois gera o PDF
function imprimirListaFerramentas() {
  const old = document.getElementById('pdf-perfil-ov'); if (old) old.remove();
  const cores = (typeof PERFIL_CORES !== 'undefined') ? PERFIL_CORES : {};
  const btns = PERFIL_NOMES.map(p => {
    const n = getPerfilTools(p).length;
    const c = cores[p] || '#00B4E5';
    return '<button onclick="_gerarPdfFerramentas(\'' + p + '\')" ' +
      'style="display:flex;align-items:center;justify-content:space-between;gap:14px;width:100%;padding:16px 18px;margin-bottom:10px;border:1px solid #2e2e2e;border-left:6px solid ' + c + ';border-radius:12px;background:#1a1a1a;color:#fff;cursor:pointer;font-family:\'Barlow Condensed\',sans-serif;font-size:18px;font-weight:800;letter-spacing:1px;text-transform:uppercase;">' +
      p + '<span style="font-size:12px;font-weight:600;color:#888;letter-spacing:0;text-transform:none;">' + n + ' ferramentas</span></button>';
  }).join('');
  const ov = document.createElement('div');
  ov.id = 'pdf-perfil-ov';
  ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:20px;';
  ov.innerHTML = '<div style="background:#111;border:1px solid #2e2e2e;border-radius:18px;padding:24px;max-width:380px;width:100%;">' +
    '<div style="font-family:\'Barlow Condensed\',sans-serif;font-size:22px;font-weight:900;letter-spacing:1px;color:var(--az);margin-bottom:4px;">🛠 Lista Padrão de Ferramentas</div>' +
    '<div style="font-size:13px;color:#888;margin-bottom:18px;">Escolha o perfil do carrinho que quer conferir</div>' +
    btns +
    '<button onclick="document.getElementById(\'pdf-perfil-ov\').remove()" style="width:100%;padding:11px;margin-top:4px;border:none;border-radius:12px;background:transparent;color:#888;cursor:pointer;font-size:13px;">Cancelar</button>' +
    '</div>';
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
}

function _gerarPdfFerramentas(perfil) {
  const ovEl = document.getElementById('pdf-perfil-ov'); if (ovEl) ovEl.remove();
  const tools = getPerfilTools(perfil) || [];
  if (!tools.length) {
    alert('O perfil "' + perfil + '" ainda não tem ferramentas definidas.\n\nDefina as ferramentas dele na aba "Perfis de Carrinho" e tente de novo.');
    return;
  }
  const toolSet = new Set(tools);
  const hoje = new Date().toLocaleDateString('pt-BR');
  const logoEl = document.querySelector('img[src^="data:image"]');
  const logo = logoEl ? logoEl.src : '';
  const cor = (typeof PERFIL_CORES !== 'undefined' && PERFIL_CORES[perfil]) || '#00B4E5';
  // só as categorias/itens que pertencem ao perfil, mantendo a ordem do catálogo
  let total = 0;
  const cats = TOOLS_CATALOG.map(cat => {
    const itens = cat.items.filter(t => toolSet.has(t));
    if (!itens.length) return '';
    total += itens.length;
    const li = itens.map(t => '<li><span class="bx"></span>' + t + '</li>').join('');
    return '<section class="cat"><h2>' + cat.cat + ' <em>' + itens.length + '</em></h2><ul>' + li + '</ul></section>';
  }).join('');
  const css =
    '@page { size: A4; margin: 12mm; }' +
    '*{box-sizing:border-box;}' +
    'body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;}' +
    '.hd{display:flex;align-items:center;gap:14px;border-bottom:3px solid ' + cor + ';padding-bottom:10px;margin-bottom:6px;}' +
    '.hd img{height:40px;}' +
    '.hd h1{font-size:20px;margin:0;letter-spacing:1px;text-transform:uppercase;}' +
    '.hd .sub{font-size:12px;color:#555;}' +
    '.hd .tag{margin-left:auto;font-size:13px;font-weight:700;color:#fff;background:' + cor + ';padding:5px 14px;border-radius:20px;text-transform:uppercase;letter-spacing:1px;}' +
    '.meta{font-size:11px;color:#666;margin-bottom:14px;display:flex;justify-content:space-between;}' +
    '.grid{column-count:2;column-gap:18px;}' +
    '.cat{break-inside:avoid;margin-bottom:12px;}' +
    '.cat h2{font-size:12.5px;text-transform:uppercase;letter-spacing:.5px;color:#0077a3;margin:0 0 5px;border-bottom:1px solid #ddd;padding-bottom:3px;}' +
    '.cat h2 em{float:right;font-style:normal;color:#999;font-weight:400;}' +
    '.cat ul{list-style:none;margin:0;padding:0;}' +
    '.cat li{font-size:12px;padding:3px 0;display:flex;align-items:center;gap:8px;}' +
    '.bx{width:13px;height:13px;border:1.5px solid #333;border-radius:3px;display:inline-block;flex-shrink:0;}' +
    '.sig{margin-top:34px;display:flex;gap:40px;}' +
    '.sig div{flex:1;border-top:1px solid #333;padding-top:4px;text-align:center;font-size:11px;color:#333;}';
  const html =
    '<div class="hd">' + (logo ? '<img src="' + logo + '">' : '') +
      '<div><h1>Lista Padrão de Ferramentas</h1><div class="sub">Carrinhos de ferramentas · conferência</div></div>' +
      '<span class="tag">' + perfil + '</span></div>' +
    '<div class="meta"><span>Gerado em ' + hoje + '</span><span>Perfil <b>' + perfil + '</b> · <b>' + total + '</b> ferramentas</span></div>' +
    '<div class="grid">' + cats + '</div>' +
    '<div class="sig"><div>Conferido por</div><div>Carrinho / Base</div><div>Data</div></div>';
  const w = window.open('', '_blank');
  w.document.write('<html><head><title>Ferramentas ' + perfil + ' — VAMMO</title><style>' + css + '</style></head><body>' + html + '</body></html>');
  w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch(e){} }, 350);
}

function imprimirRelatorioNC() {
  const map = window._relncMap || _aggNCporBase();
  let html = '<h1>Relatório de NC por Base</h1><p>Gerado em ' + new Date().toLocaleString('pt-BR') + '</p>';
  Object.keys(map).sort().forEach(base => {
    const ferrs = Object.entries(map[base]).sort((a,b)=>b[1].qtd-a[1].qtd);
    const sub = ferrs.reduce((s,[,m])=>s+m.qtd,0);
    html += '<h2>' + base + ' — ' + sub + ' NC</h2><table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:12px;"><tr><th align="left">Ferramenta</th><th># NC</th><th>Em estoque</th><th>A comprar</th><th align="left">Carrinhos</th></tr>';
    ferrs.forEach(([f,m]) => { const est=_estoqueDe(base,f), comprar=Math.max(0,m.qtd-est); html += '<tr><td>' + f + '</td><td align="center">' + m.qtd + '</td><td align="center">' + est + '</td><td align="center"><b>' + comprar + '</b></td><td>' + [...m.carts].sort().join(', ') + '</td></tr>'; });
    html += '</table>';
  });
  const w = window.open('', '_blank');
  w.document.write('<html><head><title>Relatório NC</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#111;}h1{font-size:20px;}h2{font-size:15px;margin-top:18px;color:#0077a3;}th{background:#f0f0f0;}</style></head><body>' + html + '</body></html>');
  w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch(e){} }, 350);
}
// PEDIDO DE COMPRA: comprar = max(0, NCs + estoque mínimo − estoque atual)
function gerarPedidoCompra() {
  const map = _aggNCporBase(), est = getEstoque();
  let grand = 0, secoes = '', any = false;
  BASES.forEach(base => {
    const linhas = [];
    flatTools().forEach(f => {
      const nc = (map[base] && map[base][f]) ? map[base][f].qtd : 0;
      const e = (est[base] && Number(est[base][f])) || 0;
      const min = getMin(base, f);
      const comprar = Math.max(0, nc + min - e);
      if (comprar > 0) {
        const preco = getPreco(f), sub = comprar * preco; grand += sub; any = true;
        linhas.push('<tr><td>'+f+'</td><td align="center">'+nc+'</td><td align="center">'+e+'</td><td align="center">'+min+'</td><td align="center"><b>'+comprar+'</b></td><td align="right">'+fmtMoney(preco)+'</td><td align="right">'+fmtMoney(sub)+'</td></tr>');
      }
    });
    if (linhas.length) {
      const subBase = linhas.length;
      secoes += '<h2>'+base+' <span style="font-size:12px;color:#777;">('+subBase+' item(ns))</span></h2><table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:12px;"><tr><th align="left">Ferramenta</th><th>NC</th><th>Estoque</th><th>Mín</th><th>Comprar</th><th>Preço un.</th><th>Subtotal</th></tr>'+linhas.join('')+'</table>';
    }
  });
  if (!any) { alert('Nada a comprar — o estoque cobre as NCs e o mínimo. 🎉'); return; }
  const cab = '<h1>Pedido de Compra — VAMMO</h1><p>Gerado em '+new Date().toLocaleString('pt-BR')+'</p>'
    + '<p style="font-size:11.5px;color:#555;">Por item: <b>Comprar = NCs a repor + Estoque mínimo − Estoque atual</b>. Preços do cadastro de preços (0 = sem preço cadastrado).</p>';
  const rod = '<h3 style="text-align:right;margin-top:18px;">Total estimado: '+fmtMoney(grand)+'</h3>';
  const w = window.open('', '_blank');
  w.document.write('<html><head><title>Pedido de Compra VAMMO</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#111;}h1{font-size:21px;}h2{font-size:15px;margin-top:20px;color:#0077a3;}th{background:#f0f0f0;}table{margin-top:6px;}</style></head><body>'+cab+secoes+rod+'</body></html>');
  w.document.close(); w.focus(); setTimeout(()=>{ try{w.print();}catch(e){} }, 400);
}
// ESTOQUE MÍNIMO por ferramenta/base
function _estMinBody(base){
  return TOOLS_CATALOG.map(cat =>
    `<div style="margin-bottom:8px;"><div style="color:var(--az);font-size:10.5px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin:6px 0 3px;">${cat.cat}</div>`
    + cat.items.map(f => `<div style="display:flex;align-items:center;gap:8px;padding:2px 0;"><span style="flex:1;color:var(--w2);font-size:12px;">${f}</span><input type="number" min="0" data-ferr="${String(f).replace(/"/g,'&quot;')}" value="${getMin(base,f)}" style="width:62px;padding:4px 6px;background:var(--c1);border:1px solid var(--bd);border-radius:5px;color:var(--wh);font-size:12px;text-align:center;"></div>`).join('')
    + `</div>`).join('');
}
function abrirEstoqueMinimo(){
  const _emBases = isSupervisor() ? viewableBases() : BASES; // supervisor: só a base dele
  const ov = document.createElement('div'); ov.id='estmin-overlay';
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.82);z-index:100002;display:flex;align-items:center;justify-content:center;padding:18px;';
  ov.innerHTML = `<div style="background:var(--c1);border:1px solid var(--bd);border-radius:12px;max-width:560px;width:100%;max-height:88vh;display:flex;flex-direction:column;">
    <div style="display:flex;align-items:center;gap:8px;padding:14px 18px;border-bottom:1px solid var(--bd);flex-wrap:wrap;">
      <div style="flex:1;min-width:140px;font-family:'Barlow Condensed',sans-serif;font-size:17px;font-weight:900;letter-spacing:1.5px;color:var(--wh);">⚙ ESTOQUE MÍNIMO</div>
      <select id="estmin-base" style="padding:7px 9px;background:var(--c1);border:1px solid var(--bd);border-radius:5px;color:var(--wh);font-size:12px;">${_emBases.map(b=>`<option>${b}</option>`).join('')}</select>
      <button class="btn-sm" style="background:var(--bd);" onclick="document.getElementById('estmin-overlay').remove()">✕</button>
    </div>
    <div id="estmin-body" style="padding:14px 18px;overflow-y:auto;">${_estMinBody(_emBases[0])}</div>
    <div style="padding:12px 18px;border-top:1px solid var(--bd);text-align:right;"><button class="btn-sm btn-az" onclick="salvarEstoqueMinModal(false)">💾 Salvar</button></div></div>`;
  document.body.appendChild(ov);
  const sel = document.getElementById('estmin-base'); sel._base = _emBases[0];
  sel.addEventListener('change', () => { salvarEstoqueMinModal(true); sel._base = sel.value; document.getElementById('estmin-body').innerHTML = _estMinBody(sel.value); });
}
function salvarEstoqueMinModal(silent){
  const sel = document.getElementById('estmin-base'); if (!sel) return;
  const base = sel._base || sel.value;
  const m = getEstoqueMin(); m[base] = m[base] || {};
  document.querySelectorAll('#estmin-body input[data-ferr]').forEach(inp => { m[base][inp.dataset.ferr] = Math.max(0, parseInt(inp.value)||0); });
  saveEstoqueMin(m);
  if (!silent) { const o = document.getElementById('estmin-overlay'); if (o) o.remove(); showAlert('cart-alert-box','gn','✅ Estoque mínimo salvo.'); }
}

function ncListFromRec(rec) {
  if (!rec || !rec.ferramentas) return [];
  return Object.entries(rec.ferramentas)
    .filter(([,v]) => v && v.status === 'nao_ok')
    .map(([k,v]) => ({ ferramenta: k, motivo: v.motivo || 'nc' }));
}

// Calcula estado atual de cada carrinho (logado/deslogado/sem-reg) + NCs abertas
// ─── PRESENÇA (celular online no Headwind) ──────────────────────────────────
let _presDevices = [];   // [{tokens:[...nome...], online:bool}]
let _presLoaded  = false;
let _presErro    = '';   // último erro do action=devices (mostrado na Frota enquanto nada carregou)
let _presTimer   = null;

function _deburr(s){ return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,''); }
// "nome.sobrenome@vammo.com" ou nome livre -> ['nome','sobrenome',...]
function _nameTokens(s){
  let v = String(s||'');
  if (v.indexOf('@') >= 0) v = v.split('@')[0].replace(/[._]+/g,' ');
  return _deburr(v).toLowerCase().replace(/[^a-z\s]/g,' ').trim().split(/\s+/).filter(Boolean);
}
// true se a e b diferem em no máx. 1 letra (typo) — exige token >=3 chars
function _close(a,b){
  if (a === b) return true;
  const la=a.length, lb=b.length;
  if (la<3 || lb<3 || Math.abs(la-lb)>1) return false;
  let i=0,j=0,ed=0;
  while (i<la && j<lb){
    if (a[i]===b[j]){ i++; j++; continue; }
    if (++ed>1) return false;
    if (la>lb) i++; else if (lb>la) j++; else { i++; j++; }
  }
  if (i<la || j<lb) ed++;
  return ed<=1;
}
// Status do celular do mecânico: true=online, false=offline, null=sem match
function mecPhoneStatus(mec){ const device = mecDevice(mec); return device ? !!device.online : null; }
// Device casado do mecânico logado: 1º por e-mail exato (description do Headwind,
// sem erro de grafia), 2º por nome (tokens). Retorna o device ou null.
function mecDevice(mec){
  if (!_presLoaded) return null;
  const email = String(mec || '').toLowerCase().trim();
  return _presDevices.find(device => device.email && device.email === email) || null;
}
// ─── RASTREIO: último carrinho em que o dono do aparelho se logou ─────────────
// Inverso do mecDevice(): dado um APARELHO, acha o e-mail do dono e o registro de
// check-in/out mais recente dele. Serve pra rastrear celular sumido — "esse aparelho
// esteve no OC 21 há 3h" é pista mesmo quando não há coordenada.
// Índice memoizado por timestamp do último sync pra não refazer no polling.
// ⚠ getRecords() faz JSON.parse do histórico inteiro (~5 MB): quem chama por aparelho tem que
// passar `recs` já lido. Antes eram 2 parses POR APARELHO (438 por render, 10–57 s com 219
// celulares) e a Frota travava a cada tecla do filtro e a cada refresh de 30 s (30/10).
let _ultCarrinhoCache = { chave: '', mapa: null };
function _ultimoRegistroPorMecanico(recs){
  recs = recs || getRecords();
  const chave = recs.length + '|' + (recs[0] && recs[0].ts || '');
  if (_ultCarrinhoCache.chave === chave && _ultCarrinhoCache.mapa) return _ultCarrinhoCache.mapa;
  const mapa = {};
  // Por mecânico: o último registro de QUALQUER tipo (diz se ainda está logado) e, à parte, o último
  // CHECK-IN (ciTs/ciCarrinho). Pedido do Terceiro em 15/09: "quero saber os últimos check-ins e não
  // somente os que estão online no carrinho" — quem já saiu continua com o horário em que entrou.
  recs.forEach(r => {
    const m = String(r.mecanico || '').toLowerCase().trim();
    if (!m || !r.carrinho) return;
    const ts = String(r.ts || '');
    if (!mapa[m]) mapa[m] = { ts: '', carrinho: '', tipo: '', ciTs: '', ciCarrinho: '' };
    const e = mapa[m];
    if (ts > e.ts) { e.ts = ts; e.carrinho = r.carrinho; e.tipo = r.tipo || ''; }
    if (r.tipo === 'checkin' && ts > e.ciTs) { e.ciTs = ts; e.ciCarrinho = r.carrinho; }
  });
  _ultCarrinhoCache = { chave, mapa };
  return mapa;
}
// Tokens do e-mail memoizados: os laços abaixo rodam e-mails × aparelhos sem dono a cada render.
const _tokensEmailCache = new Map();
function _tokensDoEmail(em){
  let t = _tokensEmailCache.get(em);
  if (!t) { t = _nameTokens(em); _tokensEmailCache.set(em, t); }
  return t;
}
function deviceUltimoCarrinho(d, recs){
  const mapa = _ultimoRegistroPorMecanico(recs);
  if (d.email && mapa[d.email]) return mapa[d.email];
  // sem e-mail no Headwind: casa pelo NOME do aparelho contra o e-mail do mecânico
  const dt = d.tokens || [];
  if (dt.length < 2) return null;
  const first = dt[0], last = dt[dt.length-1];
  for (const em in mapa){
    const et = _tokensDoEmail(em);
    if (et.length >= 2 && et[0] === first && et[et.length-1] === last) return mapa[em];
  }
  for (const em in mapa){
    const et = _tokensDoEmail(em);
    if (et.length >= 2 && _close(et[0], first) && _close(et[et.length-1], last)) return mapa[em];
  }
  return null;
}

// Bases em que cada mecânico já fez CHECK-IN em carrinho, a partir dos registros locais:
// e-mail -> { base: ts do check-in mais recente naquela base }. É a regra do filtro da Frota
// ("celulares que fizeram check-in em algum carrinho da base"), pedida pelo Terceiro em 15/09.
// Só conta tipo 'checkin' (reposição/ajuste/checkout não dizem onde a pessoa trabalha).
let _basesCheckinCache = { chave: '', mapa: null };
function _basesCheckinPorMecanico(recs){
  recs = recs || getRecords();
  const chave = recs.length + '|' + (recs[0] && recs[0].ts || '');
  if (_basesCheckinCache.chave === chave && _basesCheckinCache.mapa) return _basesCheckinCache.mapa;
  // base por carrinho resolvida UMA vez (getCartBase relê o localStorage a cada chamada)
  const baseDoCarrinho = {};
  getCarts().forEach(c => { baseDoCarrinho[normalizeCartName(c.nome)] = c.base; });
  const mapa = {};
  recs.forEach(r => {
    if (r.tipo !== 'checkin' || !r.carrinho) return;
    const m = String(r.mecanico || '').toLowerCase().trim();
    if (!m) return;
    const b = baseDoCarrinho[normalizeCartName(r.carrinho)] || inferBaseFromName(r.carrinho);
    if (!b) return;
    const ts = String(r.ts || '');
    if (!mapa[m]) mapa[m] = {};
    if (!mapa[m][b] || ts > mapa[m][b]) mapa[m][b] = ts;
  });
  _basesCheckinCache = { chave, mapa };
  return mapa;
}
// Qual e-mail de mecânico (chave de `mapa`) corresponde ao aparelho: o e-mail cadastrado no
// Headwind ou, sem ele, o NOME do aparelho casado com o e-mail (mesma regra do deviceUltimoCarrinho).
function _chaveMecanicoDoDevice(d, mapa){
  if (d.email && mapa[d.email]) return d.email;
  const dt = d.tokens || [];
  if (dt.length < 2) return null;
  const first = dt[0], last = dt[dt.length-1];
  for (const em in mapa){ const et = _tokensDoEmail(em); if (et.length >= 2 && et[0] === first && et[et.length-1] === last) return em; }
  for (const em in mapa){ const et = _tokensDoEmail(em); if (et.length >= 2 && _close(et[0], first) && _close(et[et.length-1], last) ) return em; }
  return null;
}
// Bases do celular (onde o dono já fez check-in), da mais recente pra mais antiga.
// `recs` = getRecords() lido UMA vez por render (ver o aviso no _ultimoRegistroPorMecanico).
function deviceBase(d, recs){
  const mapa = _basesCheckinPorMecanico(recs);
  const k = _chaveMecanicoDoDevice(d, mapa);
  const porBase = k ? mapa[k] : {};
  const bases = Object.keys(porBase).sort((a, b) => String(porBase[b]).localeCompare(String(porBase[a])));
  return { bases, porBase, uc: deviceUltimoCarrinho(d, recs) };
}

// Mapa da posição do último ping. Sem biblioteca: iframe do OpenStreetMap com marcador.
function abrirMapaPing(numero){
  const device = _presDevices.find(item => String(item.number) === String(numero));
  if (device && window.VammoPhones) VammoPhones.map(String(device.deviceId));
}

function batterySvg(lvl){
  lvl = Math.max(0, Math.min(100, lvl|0));
  const fill = Math.max(2, Math.round(19*lvl/100));
  const col = lvl>50 ? '#22c55e' : (lvl>20 ? '#eab308' : '#ef4444');
  return `<svg viewBox="0 0 28 16" width="24" height="14"><rect x="1" y="2.5" width="23" height="11" rx="2.5" fill="none" stroke="#aeb6c2" stroke-width="1.6"/><rect x="25" y="5.5" width="2.6" height="5" rx="1" fill="#aeb6c2"/><rect x="3" y="4.5" width="${fill}" height="7" rx="1.4" fill="${col}"/></svg>`;
}
function refreshPresence() { return window.VammoPhones ? VammoPhones.refresh({ silent: true }) : Promise.resolve(); }
function renderFrota() { if (window.VammoPhones) VammoPhones.render(); }

// ─── STATUS DE OS: em moto (IN_PROGRESS via Metabase) · ocioso = timer no app ───
let _osByEmail = {};   // só in_progress: { email: {placa, since} }
let _wasInProg = {};   // quem estava em moto (p/ detectar a saída)
let _idleStart = {};   // email -> ms em que a ociosidade começou (persistido)
try { _idleStart = JSON.parse(localStorage.getItem('vammo_idle_start') || '{}'); } catch(e){ _idleStart = {}; }
function _saveIdleStart(){ try { localStorage.setItem('vammo_idle_start', JSON.stringify(_idleStart)); } catch(e){} }

function refreshOsStatus(){
  const cfg = getConfig();
  if (!cfg.presenceUrl) return;
  gasGet(cfg.presenceUrl, 'action=osStatus', (d) => {
    if (!d || !d.ok || !d.os) return;
    const inprog = {};
    Object.keys(d.os).forEach(e => { if (d.os[e] && d.os[e].status === 'in_progress') inprog[e] = d.os[e]; });
    let changed = false;
    // está em moto agora: zera o timer de ocioso
    Object.keys(inprog).forEach(e => { _wasInProg[e] = true; if (_idleStart[e]) { delete _idleStart[e]; changed = true; } });
    // acabou de sair do in_progress: começa a contar a ociosidade
    Object.keys(_wasInProg).forEach(e => {
      if (_wasInProg[e] && !inprog[e]) { _wasInProg[e] = false; if (!_idleStart[e]) { _idleStart[e] = Date.now(); changed = true; } }
    });
    if (changed) _saveIdleStart();
    _osByEmail = inprog;
    if (document.getElementById('panel-carrinhos')?.classList.contains('active')) { try { renderCarrinhos(); } catch(e){} }
  });
}
function fmtElapsedMs(ms){
  let s = Math.max(0, Math.floor((Date.now()-ms)/1000));
  const d = Math.floor(s/86400); s -= d*86400;
  const h = Math.floor(s/3600); s -= h*3600;
  const m = Math.floor(s/60);
  if (d > 0) return d+'d '+h+'h';
  if (h > 0) return h+'h '+m+'min';
  return m+'min';
}
// ─── POPUP DE ATUALIZAÇÕES (1× por user, até clicar "Entendido") ───────────────────────
// Pra forçar mostrar de novo: troca o VERSION abaixo (cria uma "release").
const VAMMO_UPDATES_VERSION = '2026-06-21-v4';
const VAMMO_UPDATES = [
  {
    icone: '⏱️',
    titulo: 'Tempo da OS aparece no card',
    desc: 'Sempre que um mecânico está executando uma moto, o card mostra <b>quanto tempo o reparo vai durar</b> — calculado somando o tempo de cada peça pedida. Você bate o olho e já sabe quanto falta.'
  },
  {
    icone: '🟢🟠🔴',
    titulo: 'Cores pra dificuldade do reparo',
    desc: 'Uma bolinha colorida do lado do tempo indica a dificuldade:<br>'
        + '<b style="color:#22c55e;">● até 40 min</b> = rápido<br>'
        + '<b style="color:#f59e0b;">● 40 a 120 min</b> = médio<br>'
        + '<b style="color:#ef4444;">● mais de 2h</b> = difícil (pisca pra chamar atenção)'
  },
  {
    icone: '📡',
    titulo: 'Status do rastreador (IoT Tracker)',
    desc: 'Se a moto tem task aberta pra remover o rastreador, aparece <b>📡 piscando vermelho</b> no card. Quando o time remove, vira <b>✅ verde fixo</b> por 7 dias. Assim você sabe na hora se a remoção foi feita.'
  }
];
// Chave por usuário logado (cada supervisor vê o popup independente, mesmo no mesmo dispositivo)
function _updatesKey() {
  const u = getStoredAuth();
  const email = (u && u.email) ? u.email.toLowerCase() : 'anon';
  return 'vammo_updates_seen__' + email;
}
function mostrarPopupUpdates() {
  try {
    if (localStorage.getItem(_updatesKey()) === VAMMO_UPDATES_VERSION) return;
  } catch {}
  // Se já existe overlay, remove
  const ja = document.getElementById('upov');
  if (ja) ja.remove();
  const ov = document.createElement('div');
  ov.id = 'upov';
  ov.innerHTML = `
    <div class="upbox" onclick="event.stopPropagation()">
      <div class="uphead">
        <div class="upemoji">🚀</div>
        <div class="uptitle">Atualizações que o Terceiro fez para vocês!</div>
        <div class="upsub">3 novidades — leva 30 segundos pra ler</div>
      </div>
      <ul class="uplist">
        ${VAMMO_UPDATES.map(u => `
          <li class="upitem">
            <div class="upicon">${u.icone}</div>
            <div class="uptxt">
              <h3>${u.titulo}</h3>
              <p>${u.desc}</p>
            </div>
          </li>
        `).join('')}
      </ul>
      <button class="upbtn" onclick="fecharPopupUpdates()">✓ Entendi</button>
    </div>
  `;
  document.body.appendChild(ov);
  // Trigger animation na próxima frame
  requestAnimationFrame(() => { ov.classList.add('show'); });
}
function fecharPopupUpdates() {
  const ov = document.getElementById('upov');
  if (!ov) return;
  ov.classList.remove('show');
  try { localStorage.setItem(_updatesKey(), VAMMO_UPDATES_VERSION); } catch {}
  setTimeout(() => ov.remove(), 400);
}

// ─── FLAG IoT (rastreador): pendente = pisca, removido recente = verde fixo ───────────
let _flagsIot = (function(){
  try { return JSON.parse(localStorage.getItem('vammo_flags_iot_cache')||'null') || {}; }
  catch { return {}; }
})();
function syncFlagIotFromGAS() {
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  gasGet(cfg.webhookUrl, 'action=flagIotGet', (d, err) => {
    if (err || !d?.ok || !d.flags) return;
    _flagsIot = d.flags;
    try { localStorage.setItem('vammo_flags_iot_cache', JSON.stringify(_flagsIot)); } catch {}
    if (document.getElementById('panel-carrinhos')?.classList.contains('active')) renderCarrinhos();
  });
}
function flagIotDoMec(mec) {
  const email = String(mec||'').toLowerCase().trim();
  if (!email) return null;
  const os = _osByEmail[email];
  if (!os || !os.placa) return null;
  const placa = String(os.placa).trim().toUpperCase();
  return _flagsIot[placa] || null;
}
function flagIotHtml(mec) {
  const status = flagIotDoMec(mec);
  if (!status) return '';
  if (status === 'PENDENTE') {
    return '<span class="iot-flag pend" title="📡 Rastreador IoT precisa ser removido nesta moto">📡</span>';
  }
  if (status === 'REMOVIDO') {
    return '<span class="iot-flag done" title="✅ Rastreador IoT já foi removido">✅</span>';
  }
  return '';
}

// ─── TEMPO DE REPARO (soma item_group.time_target da OS atual via Metabase) ────────────
let _temposReparo = (function(){
  try { return JSON.parse(localStorage.getItem('vammo_tempos_reparo_cache')||'null') || {}; }
  catch { return {}; }
})();
function syncTempoReparoFromGAS() {
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  gasGet(cfg.webhookUrl, 'action=tempoReparoGet', (d, err) => {
    if (err || !d?.ok || !d.placas) return;
    _temposReparo = d.placas;
    try { localStorage.setItem('vammo_tempos_reparo_cache', JSON.stringify(_temposReparo)); } catch {}
    if (document.getElementById('panel-carrinhos')?.classList.contains('active')) renderCarrinhos();
    refreshDetailIfOpen();
  });
}
function nivelReparo(min) {
  if (min <= 40)  return 'rapido';
  if (min <= 120) return 'medio';
  return 'dificil';
}
function fmtTempoReparo(min) {
  if (min < 60) return min + ' min';
  const h = Math.floor(min/60), m = min%60;
  return m > 0 ? (h + 'h ' + m + 'min') : (h + 'h');
}
// Retorna o reparo da placa atual do mecânico, se houver
function reparoDoMec(mec) {
  const email = String(mec||'').toLowerCase().trim();
  if (!email) return null;
  const os = _osByEmail[email];
  if (!os || !os.placa) return null;
  const r = _temposReparo[os.placa];
  return r ? Object.assign({ placa: os.placa }, r) : null;
}
function reparoPillHtml(mec) {
  const r = reparoDoMec(mec);
  if (!r) return '';
  const nivel = nivelReparo(r.minutos);
  return '<div class="ccv-reparo ' + nivel + '" title="' + r.qtd_pecas + ' pe&ccedil;a(s) solicitada(s) na placa ' + r.placa + '">' +
    '<span class="rp-bolinha"></span>' +
    '<span class="rp-tempo">' + fmtTempoReparo(r.minutos) + '</span>' +
    '<span class="rp-qtd">· ' + r.qtd_pecas + ' pe&ccedil;a' + (r.qtd_pecas !== 1 ? 's' : '') + '</span>' +
  '</div>';
}

// mec = e-mail do mecânico logado; cartTs = ISO do check-in (fallback p/ início do ocioso)
function osBadgeHtml(mec, cartTs){
  const email = String(mec||'').toLowerCase().trim();
  if (!email) return '';
  const o = _osByEmail[email];
  if (o) { // em moto
    const ms = Date.parse(o.since) || Date.now();
    return '<div class="ccv-os on" title="Executando OS agora">🏍️ Em moto'+(o.placa?(' · '+o.placa):'')+'<span class="ccv-os-t">há '+fmtElapsedMs(ms)+'</span></div>';
  }
  // ocioso: conta desde que saiu do in_progress (ou desde que o app o viu ocioso).
  // Teto de 12h pra não arrastar madrugada/carrinho preso logado.
  let sinceMs = _idleStart[email];
  if (!sinceMs || (Date.now() - sinceMs) > 12*3600*1000) { sinceMs = Date.now(); _idleStart[email] = sinceMs; _saveIdleStart(); }
  return '<div class="ccv-os idle" title="Sem moto em andamento">💤 Ocioso<span class="ccv-os-t">há '+fmtElapsedMs(sinceMs)+'</span></div>';
}

// Último check-in/checkout de cada carrinho segundo o SERVIDOR (registrosRange, 45 dias, só metadados).
// O histórico local (vammo_registros) é podado pela quota do localStorage e pode ficar atrasado: o
// supervisor via "Sem registro" num carrinho que o servidor dava como ocupado — e sem card "Logado"
// não aparece o Forçar checkout, então ninguém destravava (MC 05/09/19 Mooca presos de 06/10 a 27/10). (fix)
let _serverLastByCart = {};
function syncServerLastFromGAS() {
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  const dia = d => d.toISOString().slice(0, 10);
  const ini = dia(new Date(Date.now() - 45 * 864e5)), fim = dia(new Date(Date.now() + 864e5));
  gasGet(cfg.webhookUrl, 'action=registrosRange&ini=' + ini + '&fim=' + fim + '&_=' + Date.now(), (d, err) => {
    if (err || !d || !Array.isArray(d.regs)) return; // falhou: fica com o último mapa (ou só o local)
    const m = {};
    d.regs.forEach(r => {
      const k = normalizeCartName(r.carrinho);
      if (k && (!m[k] || (Date.parse(r.ts) || 0) >= (Date.parse(m[k].ts) || 0))) m[k] = r;
    });
    _serverLastByCart = m;
    aplicaTravasAntigas();
    if (document.getElementById('panel-carrinhos')?.classList.contains('active')) renderCarrinhos();
  });
}

// TRAVAS ANTIGAS (> 45 dias). A janela de 45 dias acima deixava de fora check-in esquecido há mais
// tempo: em 13/11 o Q01 (jose.araujo, 16/06), o MC 43 e o MC 48 (12/09) e o MC 46 (12/09, até o
// próprio dono fechar) apareciam "Sem registro" — sem o botão Forçar checkout — enquanto o app do
// mecânico os dava como OCUPADOS. Ninguém conseguia destravar pela tela. A história inteira
// (registrosRange, ~1,7 MB, ~4 s) é lida a cada 30 min e só o que termina em CHECK-IN entra, para
// carrinho que a janela de 45 dias não cobre. (fix 13/11)
let _travasAntigas = {};
function aplicaTravasAntigas() {
  Object.keys(_travasAntigas).forEach(k => { if (!_serverLastByCart[k]) _serverLastByCart[k] = _travasAntigas[k]; });
}
function syncTravasAntigas() {
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  const dia = d => d.toISOString().slice(0, 10);
  const ini = dia(new Date(Date.now() - 400 * 864e5)), fim = dia(new Date(Date.now() + 864e5));
  gasGet(cfg.webhookUrl, 'action=registrosRange&ini=' + ini + '&fim=' + fim + '&_=' + Date.now(), (d, err) => {
    if (err || !d || !Array.isArray(d.regs)) return;
    const m = {};
    d.regs.forEach(r => {
      const k = normalizeCartName(r.carrinho);
      if (k && (!m[k] || (Date.parse(r.ts) || 0) >= (Date.parse(m[k].ts) || 0))) m[k] = r;
    });
    const t = {};
    Object.keys(m).forEach(k => { if (m[k].tipo === 'checkin') t[k] = m[k]; });
    _travasAntigas = t;
    aplicaTravasAntigas();
    if (document.getElementById('panel-carrinhos')?.classList.contains('active')) renderCarrinhos();
  });
}

function computeCartState(nome, recs) {
  const nameN = normalizeCartName(nome);
  // último registro (compara normalizado pra casar "MC01" com "MC 01")
  let last = recs.find(r => normalizeCartName(r.carrinho) === nameN);
  // o do servidor vale quando é mais novo que o local (ou o local nem tem o carrinho)
  const srv = _serverLastByCart[nameN];
  if (srv && (!last || (Date.parse(srv.ts) || 0) > (Date.parse(last.ts) || 0))) last = srv;
  let status = 'sem-reg';
  if (last) status = last.tipo === 'checkin' ? 'logado' : 'deslogado';

  // NCs abertas vêm do _serverOpenNCs (fonte da verdade) — gestor e encarregado veem o mesmo
  const abertas = _serverOpenNCs
    .filter(nc => normalizeCartName(nc.carrinho) === nameN)
    .map(nc => ({ ferramenta: nc.ferramenta, motivo: nc.motivo, mecanico: nc.mecanico, ts: nc.ts }));
  return { status, last, ncAbertas: abertas };
}

function renderCarrinhos() {
  // Carrinho com NC aberta que NÃO está no cadastro também ganha card. Antes esta tela só
  // iterava getCarts() (= defaultCarts MC01-35/OC01-50/SC01-06 ∪ cartsGet), então MC 36, MC 37,
  // MC 39 e Q01 não existiam aqui — e o MC 37, com 11 NCs abertas desde 15/07, ficava invisível
  // justamente no painel onde o supervisor trabalha. No painel NC elas apareciam (renderNC lê
  // _serverOpenNCs direto), o que dava o sintoma "a NC existe mas no carrinho não aparece". (fix)
  const carts = getCarts().slice();
  const jaTem = new Set(carts.map(c => normalizeCartName(c.nome)));
  (_serverOpenNCs || []).forEach(nc => {
    const nome = normalizeCartName(nc.carrinho);
    if (!nome || jaTem.has(nome)) return;
    jaTem.add(nome);
    carts.push({ nome, base: getCartBase(nc.carrinho), _foraDoCadastro: true });
  });
  // Idem para carrinho com CHECK-IN ABERTO no servidor fora do cadastro (MC 36-39, R22…): sem card
  // não há Forçar checkout, e o mecânico preso nele não tinha como ser destravado. (fix 13/11)
  Object.keys(_serverLastByCart || {}).forEach(k => {
    const r = _serverLastByCart[k];
    if (!r || r.tipo !== 'checkin' || jaTem.has(k)) return;
    jaTem.add(k);
    carts.push({ nome: k, base: getCartBase(k), _foraDoCadastro: true });
  });
  const recs  = getRecords();
  const q     = (document.getElementById('cart-search')?.value || '').toLowerCase();

  const visibleBases = viewableBases();
  // No modo supervisor: força tab ativa pra base dele
  if (isSupervisor()) _currentBaseTab = _SUPERVISOR_BASE;

  // ── Chips de cadastro agrupados por base (supervisor não cadastra; esconde o container)
  const chipsContainer = document.getElementById('cart-chips-by-base');
  const cadastroContainer = chipsContainer?.closest('[data-role-only="gestor"]') || chipsContainer;
  if (chipsContainer) {
    if (isSupervisor()) {
      chipsContainer.innerHTML = '';
    } else {
      chipsContainer.innerHTML = BASES.map(b => {
        const list = carts.filter(c => c.base === b);
        const chipsHtml = list.length
          ? list.map(c => `<span class="cart-chip">${c.nome}<button onclick="removeCart('${c.nome}')" title="Remover">×</button></span>`).join('')
          : `<span style="color:var(--gr);font-size:13px;">Nenhum carrinho.</span>`;
        return `
          <div style="margin-bottom:14px;">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
              <div style="font-family:'Barlow Condensed',sans-serif;font-size:12px;color:var(--gr);letter-spacing:2px;text-transform:uppercase;font-weight:800;">Base ${b} <span style="color:var(--w2);">(${list.length})</span></div>
              <button class="btn-sm btn-az" style="padding:2px 10px;font-size:11px;" onclick="addCartSequencial('${b}')" title="Cadastra o próximo número da sequência de ${b}">+ Novo carrinho</button>
            </div>
            <div class="cart-list-chips">${chipsHtml}</div>
          </div>`;
      }).join('');
    }
  }

  // ── Tabs por base
  const tabsEl = document.getElementById('cart-base-tabs');
  const sectionsEl = document.getElementById('cart-base-sections');
  if (!tabsEl || !sectionsEl) return;

  // Contadores por base p/ exibir no chip
  const tabs = visibleBases.map(b => {
    const list = carts.filter(c => c.base === b);
    return { base: b, total: list.length };
  });
  tabsEl.innerHTML = tabs.map(t =>
    `<button class="base-tab ${t.base===_currentBaseTab?'active':''}" onclick="setBaseTab('${t.base}')">
       ${t.base} <span class="count">${t.total}</span>
     </button>`
  ).join('');

  // Stats globais (filtrados pra bases visíveis) + breakdown por base
  let totLog=0, totDeslog=0, totSem=0, totNC=0;
  const porBase = {}; // base → {log, deslog, sem, nc, total}
  visibleBases.forEach(b => porBase[b] = { log:0, deslog:0, sem:0, nc:0, total:0 });
  carts.filter(c => visibleBases.includes(c.base)).forEach(c => {
    const st = computeCartState(c.nome, recs);
    porBase[c.base].total++;
    if (st.status === 'logado') { totLog++; porBase[c.base].log++; }
    else if (st.status === 'deslogado') { totDeslog++; porBase[c.base].deslog++; }
    else { totSem++; porBase[c.base].sem++; }
    if (st.ncAbertas.length > 0) { totNC++; porBase[c.base].nc++; }
  });
  const miniEl = document.getElementById('cart-stats-mini');
  if (miniEl) {
    // Cards principais (totais VAMMO) — mantidos
    const principais = `
      <div class="stat-card"><div class="sc-label">Em uso</div><div class="sc-num sc-gn">${totLog}</div><div class="sc-sub">mecânico em uso</div></div>
      <div class="stat-card"><div class="sc-label">Devolvidos</div><div class="sc-num">${totDeslog}</div><div class="sc-sub">parados</div></div>
      <div class="stat-card"><div class="sc-label">Com NC aberta</div><div class="sc-num sc-yw">${totNC}</div><div class="sc-sub">requer atenção</div></div>
      <div class="stat-card"><div class="sc-label">Sem registro</div><div class="sc-num">${totSem}</div><div class="sc-sub">sem dados no hist?rico carregado</div></div>
    `;
    // Cards menores por base (não mostra se for supervisor — só vê 1 base)
    const porBaseCards = (visibleBases.length > 1)
      ? `<div style="grid-column:1 / -1;margin-top:4px;">
          <div style="font-family:'Barlow Condensed',sans-serif;font-size:14px;font-weight:800;letter-spacing:1.5px;color:var(--gr);text-transform:uppercase;margin-bottom:8px;">Detalhe por Base</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(180px, 1fr));gap:10px;">
            ${visibleBases.map(b => {
              const s = porBase[b];
              return `<div style="background:var(--c2);border:1px solid var(--bd);border-radius:8px;padding:10px 12px;">
                <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
                  <span style="font-family:'Barlow Condensed',sans-serif;font-size:17px;font-weight:900;letter-spacing:1.5px;color:var(--az);">📍 ${b.toUpperCase()}</span>
                  <span style="font-size:12px;color:var(--gr);">${s.total} cart${s.total!==1?'s':''}</span>
                </div>
                <div style="display:grid;grid-template-columns:repeat(4, 1fr);gap:4px;text-align:center;">
                  <div title="Logados">
                    <div style="font-family:'Barlow Condensed',sans-serif;font-size:32px;font-weight:900;color:var(--gn);line-height:1;">${s.log}</div>
                    <div style="font-size:11px;color:var(--gr);text-transform:uppercase;letter-spacing:.5px;">Log</div>
                  </div>
                  <div title="Deslogados">
                    <div style="font-family:'Barlow Condensed',sans-serif;font-size:32px;font-weight:900;color:var(--w2);line-height:1;">${s.deslog}</div>
                    <div style="font-size:11px;color:var(--gr);text-transform:uppercase;letter-spacing:.5px;">Desl</div>
                  </div>
                  <div title="Com NC aberta">
                    <div style="font-family:'Barlow Condensed',sans-serif;font-size:32px;font-weight:900;color:${s.nc>0?'var(--yw)':'var(--gr)'};line-height:1;">${s.nc}</div>
                    <div style="font-size:11px;color:var(--gr);text-transform:uppercase;letter-spacing:.5px;">NC</div>
                  </div>
                  <div title="Sem registro">
                    <div style="font-family:'Barlow Condensed',sans-serif;font-size:32px;font-weight:900;color:var(--gr);line-height:1;">${s.sem}</div>
                    <div style="font-size:11px;color:var(--gr);text-transform:uppercase;letter-spacing:.5px;">S/R</div>
                  </div>
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>`
      : '';
    miniEl.innerHTML = principais + porBaseCards;
  }

  // Seções: uma por base, mas só a ativa visível
  sectionsEl.innerHTML = visibleBases.map(b => {
    const list = carts.filter(c => c.base === b && (!q || c.nome.toLowerCase().includes(q)));
    if (!list.length) {
      return `<div class="base-section ${b===_currentBaseTab?'active':''}" data-base="${b}">
        <div style="color:var(--gr);font-size:13px;padding:16px 0;">Nenhum carrinho ${q?'corresponde ao filtro':'cadastrado'}.</div>
      </div>`;
    }
    const cardsHtml = list.map(c => {
      const st = computeCartState(c.nome, recs);
      const cls = 'st-' + (st.status === 'logado' ? 'logado' : st.status === 'deslogado' ? 'deslogado' : 'sem-reg');
      const hasNC = st.ncAbertas.length > 0;
      const label = st.status === 'logado' ? 'Em uso' : st.status === 'deslogado' ? 'Devolvido' : 'Sem registro recente';
      const mec  = st.last ? st.last.mecanico : '';
      const hora = st.last ? new Date(st.last.ts).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}) : '';
      const data = st.last ? new Date(st.last.ts).toLocaleDateString('pt-BR') : '';
      // recId pro click: prioriza último COM fotos (skip force-checkouts), fallback no último em si
      const nameN = normalizeCartName(c.nome);
      const lastComFotos = recs.find(r => normalizeCartName(r.carrinho) === nameN && r.fotos && ['sup','inf','elv'].some(k => typeof r.fotos[k] === 'string' && r.fotos[k]));
      const recIdAttr = (lastComFotos && lastComFotos.id) || (st.last && st.last.id) || ''; // registro do servidor não tem id
      const forceBtn = st.status === 'logado'
        ? `<button class="cart-force-btn" onclick="event.stopPropagation(); forcarCheckout('${c.nome}', '${mec.replace(/'/g,'')}')" title="Forçar checkout">🔓 Forçar checkout</button>`
        : '';
      // Liberar digitação manual de QR (uso único) — supervisor de base usa direto no card
      const manualBtn = _manualPend[c.nome]
        ? `<button class="cart-force-btn" disabled style="opacity:.6">⏳ Liberando…</button>`
        : (_manualGrants.indexOf(c.nome) >= 0)
        ? `<button class="cart-force-btn" style="background:rgba(46,194,255,.16);color:#2EC2FF;border-color:rgba(46,194,255,.6)" onclick="event.stopPropagation(); liberarManualCart('${c.nome}')" title="Já liberado (1x), aguardando uso">✅ QR manual liberado (1x)</button>`
        : `<button class="cart-force-btn" onclick="event.stopPropagation(); liberarManualCart('${c.nome}')" title="Liberar digitação manual do QR só pra este carrinho (1 uso)">⌨️ Liberar QR manual</button>`;
      // Presença (só p/ logado). online=verde ONLINE · offline=vermelho piscando OFFLINE · sem cadastro=cinza
      const PHONE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.6"/><line x1="10.4" y1="18.5" x2="13.6" y2="18.5"/></svg>';
      const PHONE_SVG_SLASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.6"/><line x1="10.4" y1="18.5" x2="13.6" y2="18.5"/><line x1="3.5" y1="2.5" x2="20.5" y2="21.5"/></svg>';
      let phoneBadge = '';
      if (st.status === 'logado' && _presLoaded) {
        const dev = mecDevice(mec); // {online,battery} ou null (sem celular)
        let bcls, bsvg, btxt, batt='';
        if (dev) {
          bcls = dev.online ? 'on' : 'alert';
          bsvg = PHONE_SVG;
          btxt = dev.online ? 'ONLINE' : 'OFFLINE';
          if (dev.battery !== null && dev.battery !== undefined)
            batt = `<span class="cpb-batt">${batterySvg(dev.battery)} ${dev.battery}%</span>`;
        } else { bcls='nodev'; bsvg=PHONE_SVG_SLASH; btxt='S/ CADASTRO'; }
        phoneBadge = `<div class="ccv-phone-badge ${bcls}"><span>${bsvg}</span><span class="ccv-phone-txt"><span class="cpb-label">Celular VAMMO</span><span class="cpb-line"><span class="cpb-status">${btxt}</span>${batt}</span></span></div>`;
      }
      // Cor do perfil só quando ONLINE (logado): Mecânico=verde, Diagnóstico=azul, Qualidade=roxo
      const perfil = getCartPerfil(c.nome);
      const perfilCor = PERFIL_CORES[perfil] || '#22c55e';
      const logadoStyle = st.status === 'logado' ? `border-color:${perfilCor};box-shadow:inset 0 0 0 1px ${perfilCor}40;` : '';
      const perfilTag = st.status === 'logado' ? `<span style="display:inline-block;margin-top:5px;font-size:9.5px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;padding:1px 8px;border-radius:999px;background:${perfilCor}22;color:${perfilCor};border:1px solid ${perfilCor}66;">${perfil}</span>` : '';
      return `<div class="cart-card-v3 ${cls} ${hasNC?'has-nc':''}" style="${logadoStyle}" onclick="openCartDetail('${c.nome}', '${recIdAttr}')">
        ${hasNC ? `<div class="ccv-flag">⚠ ${st.ncAbertas.length} NC</div>` : ''}
        <div>
          <div class="ccv-id">${c.nome}</div>
          <div class="ccv-status">${label}</div>
          ${perfilTag}
          ${phoneBadge}
          ${st.status === 'logado' ? osBadgeHtml(mec, st.last ? st.last.ts : '') : ''}
          ${st.status === 'logado' ? reparoPillHtml(mec) : ''}
          ${st.status === 'logado' ? flagIotHtml(mec) : ''}
        </div>
        <div>
          ${mec ? `<div class="ccv-mec">👤 ${mec}</div>` : ''}
          ${hora ? `<div class="ccv-time">${data} · ${hora}</div>` : ''}
          ${forceBtn}
          ${manualBtn}
        </div>
      </div>`;
    }).join('');
    return `<div class="base-section ${b===_currentBaseTab?'active':''}" data-base="${b}">
      <div class="cart-grid">${cardsHtml}</div>
    </div>`;
  }).join('');

  const footEl = document.getElementById('cart-footer');
  if (footEl) {
    const ativaCount = carts.filter(c => c.base === _currentBaseTab && (!q || c.nome.toLowerCase().includes(q))).length;
    footEl.textContent = `Base ${_currentBaseTab}: ${ativaCount} carrinho(s) · Total geral: ${carts.length}`;
  }
}

function openCartDetail(nome, recId) {
  // Se houver registro, abre o modal de detalhe existente; senão mostra resumo simples
  if (recId) { openDetail(recId); return; }
  _currentDetailRecId = null;
  _currentDetailCart = nome;
  const recs = getRecords();
  const st = computeCartState(nome, recs);
  const nomeEsc = String(nome || '').replace(/'/g,'');
  // Sem registro local mas com registro no servidor (fotos não vêm no registrosRange): mostra o último
  const ultTxt = st.last
    ? `Último: ${st.last.tipo === 'checkin' ? 'check-in' : 'checkout'} · ${st.last.mecanico || '—'} · ${new Date(st.last.ts).toLocaleString('pt-BR', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'})}`
    : 'Sem registros ainda';
  let html = `<h3 style="font-family:'Barlow Condensed',sans-serif;font-size:22px;letter-spacing:2px;margin-bottom:8px;">Carrinho ${nome}</h3>
    <div style="color:var(--gr);font-size:13px;margin-bottom:12px;">Base ${getCartBase(nome)} · ${ultTxt}</div>
    <button class="btn-sm btn-az" style="margin-bottom:12px;" onclick="openCartQR('${nomeEsc}')" title="Abrir QR Code deste carrinho (backup do físico)">📱 Ver QR Code</button>`;
  // NCs com botão de resolver. Antes era uma lista <li> sem ação: carrinho parado há mais tempo do
  // que o histórico local guarda (~3 semanas) caía aqui — o registro do servidor não tem id, então
  // openDetail não abre — e o supervisor via as NCs sem conseguir resolver nenhuma. Caso real: OC 25
  // (Osasco), 19 NCs abertas, último uso 07/10, relatado em 17/11. Repor/Resolver Todas só precisam
  // de carrinho + ferramenta (reporNC no GAS), não do registro. (fix 17/11)
  if (st.ncAbertas.length) {
    const n = st.ncAbertas.length;
    html += `<div class="detail-section">
      <h4 style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span>Não Conformidades (${n})</span>
        ${n >= 2 ? `<button class="btn-sm btn-az" style="margin-left:auto;padding:6px 12px;font-size:11px;font-weight:800;" onclick="abrirResolverTodosModal('${nomeEsc}')">↻ Resolver Todas (${n})</button>` : ''}
      </h4>
      ${st.ncAbertas.map(nc => {
        const ferrEsc = JSON.stringify(nc.ferramenta).replace(/"/g,'&quot;');
        const motivoEsc = (nc.motivo || 'nc').replace(/'/g,'');
        const quando = nc.ts ? new Date(nc.ts).toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'}) : '';
        return `<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.05);font-size:13px;flex-wrap:wrap;">
          <span class="badge ${nc.motivo === 'faltando' ? 'byw' : 'brd'}">${nc.motivo === 'faltando' ? 'Faltando' : 'Quebrado'}</span>
          <span style="flex:1;min-width:120px;">${nc.ferramenta}${quando ? ` <span style="color:var(--gr);font-size:10px;">· desde ${quando}</span>` : ''}</span>
          <button class="btn-repor" style="padding:6px 14px;font-size:11.5px;font-weight:800;" onclick="reporFerramenta('', ${ferrEsc}, '${nomeEsc}', '${motivoEsc}')">↻ Resolver</button>
        </div>`;
      }).join('')}
    </div>`;
  }
  const body = document.getElementById('detail-body');
  if (body) {
    body.innerHTML = html;
    document.getElementById('modal-detail').classList.remove('hidden');
  }
}

// ─── SUPERVISORES (lista pra force checkout) ──────────────────────────────────
const DEFAULT_SUPERVISORES = ['Henrique', 'Marcelo', 'Luciano', 'Wladmir'];
function getSupervisores() {
  let raw;
  try { raw = JSON.parse(localStorage.getItem('vammo_supervisores')); } catch {}
  if (!Array.isArray(raw) || raw.length === 0) {
    localStorage.setItem('vammo_supervisores', JSON.stringify(DEFAULT_SUPERVISORES));
    return DEFAULT_SUPERVISORES.slice();
  }
  return raw;
}
function saveSupervisores(arr) { localStorage.setItem('vammo_supervisores', JSON.stringify(arr)); }

// Estado em uso pelo modal
let _forceCart = null;
let _forceMecOriginal = null;

function forcarCheckout(cartName, mecanicoOriginal) {
  _forceCart = cartName;
  _forceMecOriginal = mecanicoOriginal || '';
  document.getElementById('force-cart-info').innerHTML =
    `<strong>Carrinho ${cartName}</strong>` +
    (mecanicoOriginal ? ` · logado por <strong>${mecanicoOriginal}</strong>` : '');
  document.getElementById('force-motivo').value = '';
  document.getElementById('force-alert').innerHTML = '';
  refreshSupervisorOptions();
  document.getElementById('modal-force').classList.remove('hidden');
}

function closeForceModal() {
  document.getElementById('modal-force').classList.add('hidden');
  _forceCart = null;
  _forceMecOriginal = null;
  _forceEnviando = false;
  const b = document.getElementById('force-confirm-btn');
  if (b) { b.disabled = false; b.textContent = '🔓 Confirmar Checkout Forçado'; }
}
let _forceEnviando = false;

function refreshSupervisorOptions() {
  const sel = document.getElementById('force-supervisor');
  if (!sel) return;
  const supers = getSupervisores();
  sel.innerHTML = '<option value="">Selecione o supervisor...</option>' +
    supers.map(s => `<option value="${s}">${s}</option>`).join('');
}

function addSupervisorPrompt() {
  const nome = prompt('Nome do novo supervisor:');
  if (!nome) return;
  const trim = nome.trim();
  if (!trim) return;
  const arr = getSupervisores();
  if (arr.some(s => s.toLowerCase() === trim.toLowerCase())) {
    showAlert('force-alert', 'yw', '⚠️ Supervisor já cadastrado.');
    return;
  }
  arr.push(trim);
  arr.sort((a,b) => a.localeCompare(b));
  saveSupervisores(arr);
  refreshSupervisorOptions();
  document.getElementById('force-supervisor').value = trim;
  showAlert('force-alert', 'gn', `✅ ${trim} adicionado e selecionado.`);
}

function confirmForceCheckout() {
  const motivo = document.getElementById('force-motivo').value;
  const supervisor = document.getElementById('force-supervisor').value;
  if (!motivo) { showAlert('force-alert', 'rd', '❌ Selecione o motivo.'); return; }
  if (!supervisor) { showAlert('force-alert', 'rd', '❌ Selecione o supervisor responsável.'); return; }

  const cfg = getConfig();
  if (!cfg.webhookUrl) {
    showAlert('force-alert', 'rd', '❌ URL do servidor não configurada.');
    return;
  }

  // Clique duplo: o modal só fecha quando o POST volta (segundos), o supervisor clicava de novo e
  // cada clique gerava outro VMO-FORCE — 22 forçados em dobro/triplo em 30 dias. (fix 13/11)
  if (_forceEnviando) return;
  _forceEnviando = true;
  const btnF = document.getElementById('force-confirm-btn');
  if (btnF) { btnF.disabled = true; btnF.textContent = '⏳ Enviando...'; }

  const cartName = _forceCart;
  const mecanicoOriginal = _forceMecOriginal;
  const id = 'VMO-FORCE-' + Date.now().toString(36).toUpperCase();
  // ts precisa vencer o último registro do carrinho: o check-in do mecânico pode ter vindo com
  // ts do celular dele adiantado — sem isso o card volta pra "Logado" no próximo sync. (fix)
  const nameNF = normalizeCartName(cartName);
  const srvF = _serverLastByCart[nameNF];
  const ultTs = getRecords().reduce((mx, r) =>
    normalizeCartName(r.carrinho) === nameNF ? Math.max(mx, Date.parse(r.ts) || 0) : mx,
    srvF ? (Date.parse(srvF.ts) || 0) : 0);
  const ts = new Date(Math.max(Date.now(), ultTs + 1000)).toISOString();
  const obs = `${motivo} · Checkout forçado por ${supervisor}`;
  const rec = {
    id, ts, tipo: 'checkout',
    carrinho: cartName, turno: '',
    mecanico: mecanicoOriginal || supervisor,
    ferramentas: {}, fotos: {}, assinatura: false, nc_count: 0,
    forced: true, forcedBy: supervisor, forceMotivo: motivo, obs
  };
  // Salva local (saveRecords poda se a quota estourar — senão o checkout forçado nem gravava local)
  try {
    const arr = JSON.parse(localStorage.getItem('vammo_registros')) || [];
    arr.unshift(rec);
    saveRecords(arr);
  } catch {}

  showAlert('force-alert', 'az', '⏳ Forçando checkout no servidor...');
  fetch(cfg.webhookUrl, {
    method: 'POST', mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(rec)
  }).then(() => {
    closeForceModal();
    showAlert('cart-alert-box', 'az', `⏳ Confirmando no servidor...`);
    renderCarrinhos();
    // POST é no-cors (resposta ilegível) — confirma DE FATO consultando o servidor.
    // Se ainda vier "occupied", o checkout não persistiu; avisa em vez de dar falso "liberado". (fix)
    setTimeout(() => {
      gasGet(cfg.webhookUrl, 'action=cartstatus&cart=' + encodeURIComponent(cartName), (d, e) => {
        // d.error / status fora de free|occupied = o servidor não conseguiu ler (antes vinha "free" falso) — fix 13/11
        if (e || !d || d.error || (d.status !== 'free' && d.status !== 'occupied')) { showAlert('cart-alert-box', 'yw', `⚠️ ${cartName}: não deu pra confirmar no servidor (${e || (d && d.error) || 'sem resposta'}). Puxe o sync e confira.`); return; }
        if (d && d.status === 'occupied') {
          showAlert('cart-alert-box', 'rd', `❌ ${cartName} AINDA consta ocupado no servidor — o checkout não gravou. Tente de novo.`);
        } else {
          showAlert('cart-alert-box', 'gn', `✅ Carrinho ${cartName} liberado por ${supervisor} (confirmado no servidor).`);
          // O servidor não guarda forcedBy/forceMotivo (grava como checkout do próprio mecânico):
          // sem este log ninguém sabia quem forçou nem por quê. (fix 13/11)
          const quem = (getStoredAuth() || {}).email || '';
          logAcao('force_checkout', `${cartName} · era ${mecanicoOriginal || '?'}${srvF && srvF.ts ? ' desde ' + String(srvF.ts).slice(0, 10) : ''} · ${motivo} · supervisor ${supervisor}${quem ? ' (' + quem + ')' : ''} · ${id}`, getCartBase(cartName));
        }
      });
    }, 2500);
  }).catch(err => {
    console.error('Falha no force checkout:', err);
    closeForceModal();
    showAlert('cart-alert-box', 'yw', '⚠️ Salvo localmente; servidor pode não ter recebido — tente sincronizar.');
    renderCarrinhos();
  });
}

// ─── Sorteio de auditoria: sorteia N carrinhos aleatórios (todas as bases visíveis) ───
let _ultimoSorteio = [];
function abrirSorteioAuditoria() {
  _ultimoSorteio = [];
  const uni = getCarts().filter(c => viewableBases().includes(c.base));
  document.getElementById('sorteio-info').textContent =
    `Universo do sorteio: ${uni.length} carrinho(s) cadastrado(s) em ${viewableBases().length} base(s).`;
  document.getElementById('sorteio-result').innerHTML = '';
  document.getElementById('sorteio-copy').style.display = 'none';
  document.getElementById('modal-sorteio').classList.remove('hidden');
  setTimeout(() => document.getElementById('sorteio-qtd')?.focus(), 50);
}
function closeSorteioModal() { document.getElementById('modal-sorteio').classList.add('hidden'); }
function rodarSorteioAuditoria() {
  const uni = getCarts().filter(c => viewableBases().includes(c.base));
  const resEl = document.getElementById('sorteio-result');
  let n = parseInt(document.getElementById('sorteio-qtd')?.value, 10);
  if (!n || n < 1) { resEl.innerHTML = '<div style="color:var(--yw);font-size:13px;">⚠ Informe uma quantidade válida.</div>'; return; }
  if (!uni.length) { resEl.innerHTML = '<div style="color:var(--yw);font-size:13px;">⚠ Nenhum carrinho cadastrado.</div>'; return; }
  if (n > uni.length) n = uni.length;
  // Fisher-Yates: embaralha e pega os N primeiros — sem repetição
  const pool = uni.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const sorteados = pool.slice(0, n).sort((a,b) => a.base.localeCompare(b.base) || a.nome.localeCompare(b.nome));
  _ultimoSorteio = sorteados;
  const porBase = {};
  sorteados.forEach(c => { (porBase[c.base] = porBase[c.base] || []).push(c.nome); });
  resEl.innerHTML = `
    <div style="background:var(--c2);border:1px solid var(--az);border-radius:10px;padding:14px;">
      <div style="font-size:11px;font-weight:800;color:var(--az);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:10px;">🎲 Sorteados pra fiscalização (${sorteados.length} de ${uni.length})</div>
      ${Object.keys(porBase).map(b => `
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:7px;">
          <span style="font-size:11px;color:var(--gr);text-transform:uppercase;letter-spacing:1px;font-weight:700;min-width:80px;">${b}</span>
          ${porBase[b].map(nm => `<span style="background:rgba(46,194,255,.12);border:1px solid var(--az);color:var(--wh);padding:4px 12px;border-radius:6px;font-weight:800;font-size:14px;">${nm}</span>`).join('')}
        </div>`).join('')}
    </div>`;
  document.getElementById('sorteio-copy').style.display = '';
  // registro de auditoria — o sorteio precisa deixar rastro pra não virar "escolhi na mão"
  logAcao('sorteio_auditoria', `${sorteados.length} de ${uni.length}: ` + sorteados.map(c => c.nome).join(', '), '');
}
function copiarSorteio() {
  if (!_ultimoSorteio.length) return;
  const hoje = new Date().toLocaleDateString('pt-BR');
  const txt = `🎲 Auditoria de carrinhos — ${hoje}\n` + _ultimoSorteio.map(c => `- ${c.nome} (${c.base})`).join('\n');
  const ok = () => showAlert('cart-alert-box', 'gn', '📋 Lista do sorteio copiada!');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(ok, () => {});
  } else {
    const ta = document.createElement('textarea'); ta.value = txt;
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); ok();
  }
}

// Cadastra o próximo número da sequência da base com 1 clique (ex.: SM 17 existe → cria SM 18).
// Olha o MAIOR número já cadastrado do prefixo, não a contagem — buraco na sequência não gera duplicata.
function addCartSequencial(base) {
  const pre = BASE_PREFIX[base];
  if (!pre) return;
  const carts = getCarts();
  let max = 0;
  carts.forEach(c => {
    const m = normalizeCartName(c.nome).match(/^([A-Z]{2}) (\d+)$/);
    if (m && m[1] === pre) max = Math.max(max, parseInt(m[2], 10));
  });
  const nome = pre + ' ' + String(max + 1).padStart(2, '0');
  if (carts.some(c => c.nome === nome)) {
    showAlert('cart-alert-box', 'yw', `⚠️ ${nome} já cadastrado.`);
    return;
  }
  carts.push({ nome, base });
  carts.sort((a,b) => a.nome.localeCompare(b.nome));
  saveCarts(carts);
  pushCartListToGAS();
  pushCartToGAS(nome, base);
  _currentBaseTab = base;
  renderCarrinhos();
  showAlert('cart-alert-box', 'gn', `✅ Carrinho ${nome} cadastrado em ${base}!`);
}

function addCart() {
  const inp = document.getElementById('inp-cart');
  const baseSel = document.getElementById('inp-cart-base');
  const raw = (inp?.value || '').trim();
  const val = normalizeCartName(raw);
  const base = baseSel?.value || 'Mooca';
  if (!val) return;
  const carts = getCarts();
  if (carts.some(c => c.nome === val)) {
    showAlert('cart-alert-box', 'yw', '⚠️ Carrinho já cadastrado.');
    return;
  }
  carts.push({ nome: val, base });
  carts.sort((a,b) => a.nome.localeCompare(b.nome));
  saveCarts(carts);
  pushCartListToGAS();
  pushCartToGAS(val, base); // GAS principal (encarregado/supervisor leem daqui)
  inp.value = '';
  _currentBaseTab = base;
  renderCarrinhos();
  showAlert('cart-alert-box', 'gn', `✅ Carrinho ${val} cadastrado em ${base}!`);
}

function removeCart(nome) {
  if (!confirm('Remover o carrinho ' + nome + '?')) return;
  const carts = getCarts().filter(c => c.nome !== nome);
  saveCarts(carts);
  pushCartListToGAS();
  removeCartFromGAS(nome); // GAS principal
  renderCarrinhos();
}

function resetCartsDefault() {
  if (!confirm('Restaurar lista padrão das 5 bases?\nIsso recadastra MC 01–MC 35 (Mooca), OC 01–OC 50 (Osasco), SC 01–SC 06 (SBC), SM 01–SM 06 (São Mateus) e CP 01–CP 20 (Campinas).\nCarrinhos extras criados manualmente serão mantidos.')) return;
  const existing = getCarts();
  const existingNames = new Set(existing.map(c => c.nome));
  const def = defaultCarts();
  // adiciona os faltantes do default; mantém os existentes
  def.forEach(d => { if (!existingNames.has(d.nome)) existing.push(d); });
  existing.sort((a,b) => a.nome.localeCompare(b.nome));
  saveCarts(existing);
  pushCartListToGAS();
  renderCarrinhos();
  showAlert('cart-alert-box', 'gn', '✅ Lista padrão restaurada.');
}

// ─── COLABORADORES (lista flat de e-mails) ────────────────────────────────────
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function normEmail(e) { return String(e || '').trim().toLowerCase(); }

function renderColab() {
  const emails = getColab();
  const q = normEmail(document.getElementById('colab-search')?.value || '');
  const filtered = emails.filter(e => !q || e.includes(q));
  const badge = document.getElementById('colab-count');
  if (badge) badge.textContent = emails.length;

  const listEl = document.getElementById('colab-list');
  if (!listEl) return;
  if (!emails.length) {
    listEl.innerHTML = '<div style="color:var(--gr);font-size:13px;padding:8px 0;">Nenhum colaborador cadastrado. Use "Restaurar padrão" pra trazer a lista oficial.</div>';
    return;
  }
  if (!filtered.length) {
    listEl.innerHTML = `<div style="color:var(--gr);font-size:13px;padding:8px 0;">Nenhum e-mail corresponde a "${q}".</div>`;
    return;
  }
  listEl.innerHTML = filtered.map(e =>
    `<div class="colab-chip"><span>${e}</span><button onclick="removeColab('${e}')" title="Remover">×</button></div>`
  ).join('');
}

function addColab() {
  const inp = document.getElementById('inp-colab-email');
  const val = normEmail(inp?.value);
  if (!val) return;
  if (!EMAIL_RE.test(val)) { showAlert('colab-alert', 'rd', '❌ E-mail inválido.'); return; }
  const emails = getColab();
  if (emails.includes(val)) { showAlert('colab-alert', 'yw', '⚠️ E-mail já cadastrado.'); return; }
  emails.push(val);
  emails.sort();
  saveColab(emails);
  inp.value = '';
  renderColab();
  showAlert('colab-alert', 'gn', '✅ ' + val + ' adicionado! Sincronizando com servidor...');
  // Sync com GAS pra todos os celulares de mecânico pegarem
  const cfg = getConfig();
  if (cfg.webhookUrl) {
    gasGet(cfg.webhookUrl, 'action=colabAdd&email=' + encodeURIComponent(val) + '&por=' + encodeURIComponent((getStoredAuth()||{}).email||'gestor'), (d, err) => {
      if (err || !d?.ok) showAlert('colab-alert','rd','⚠ Adicionado local mas falha no servidor: ' + (err || d?.error));
      else { showAlert('colab-alert','gn','✅ ' + val + ' sincronizado — celulares dos mecânicos vão pegar no próximo login.'); logAcao('colab_add', val, ''); }
    });
  }
}

function addColabLote() {
  const raw = prompt('Cole os e-mails (um por linha ou separados por vírgula/espaço):');
  if (!raw) return;
  const candidatos = raw.split(/[\s,;]+/).map(normEmail).filter(Boolean);
  const emails = getColab();
  const existentes = new Set(emails);
  const novos = [];
  let ok = 0, dup = 0, invalido = 0;
  candidatos.forEach(e => {
    if (!EMAIL_RE.test(e)) { invalido++; return; }
    if (existentes.has(e)) { dup++; return; }
    emails.push(e); existentes.add(e); novos.push(e); ok++;
  });
  emails.sort();
  saveColab(emails);
  renderColab();
  showAlert('colab-alert', ok ? 'gn' : 'yw',
    `✅ ${ok} adicionado(s)${dup?` · ${dup} duplicado(s)`:''}${invalido?` · ${invalido} inválido(s)`:''} · sincronizando...`);
  // Sync com GAS — 1 chamada por novo
  const cfg = getConfig();
  if (cfg.webhookUrl && novos.length) {
    let sincOk = 0, sincErr = 0;
    novos.forEach((em, idx) => {
      // pequeno stagger pra não estourar lock
      setTimeout(() => {
        gasGet(cfg.webhookUrl, 'action=colabAdd&email=' + encodeURIComponent(em) + '&por=' + encodeURIComponent((getStoredAuth()||{}).email||'gestor'), (d, err) => {
          if (err || !d?.ok) sincErr++; else sincOk++;
          if (sincOk + sincErr === novos.length) {
            showAlert('colab-alert', sincErr ? 'yw' : 'gn',
              `✅ ${sincOk} sincronizado(s)${sincErr?` · ${sincErr} falharam`:''} no servidor — celulares dos mecânicos vão pegar no próximo login.`);
            logAcao('colab_bulk_add', `${sincOk} emails: ${novos.slice(0,5).join(', ')}${novos.length>5?' ...':''}`, '');
          }
        });
      }, idx * 250);
    });
  }
}

function removeColab(email) {
  if (!confirm('Remover ' + email + ' da lista?')) return;
  const emails = getColab().filter(e => e !== email);
  saveColab(emails);
  renderColab();
  const cfg = getConfig();
  if (cfg.webhookUrl) {
    gasGet(cfg.webhookUrl, 'action=colabRemove&email=' + encodeURIComponent(email), (d, err) => {
      if (err) showAlert('colab-alert','rd','⚠ Removido local mas falha no servidor: ' + err);
      else logAcao('colab_remove', email, '');
    });
  }
}

function exportColab() {
  const json = JSON.stringify(getColab(), null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'vammo_colaboradores.json';
  a.click();
}

function importColabPrompt() {
  const json = prompt('Cole o JSON de colaboradores (array de e-mails):');
  if (!json) return;
  try {
    let data = JSON.parse(json);
    // aceita também formato antigo { "Turno": [...] } → achata
    if (!Array.isArray(data)) data = Object.values(data).flat();
    data = data.map(normEmail).filter(e => EMAIL_RE.test(e));
    saveColab(Array.from(new Set(data)).sort());
    renderColab();
    showAlert('colab-alert', 'gn', `✅ ${data.length} colaborador(es) importado(s)!`);
  } catch {
    showAlert('colab-alert', 'rd', '❌ JSON inválido.');
  }
}

function resetColab() {
  if (!confirm('Limpar TODOS os colaboradores cadastrados? (Pode restaurar depois)')) return;
  saveColab([]);
  renderColab();
  showAlert('colab-alert', 'yw', '🗑 Lista esvaziada.');
}

function resetColabDefault() {
  if (!confirm('Restaurar lista padrão (132 e-mails @vammo.com)?\nE-mails adicionados manualmente serão mantidos.')) return;
  const atuais = new Set(getColab());
  DEFAULT_EMAILS.forEach(e => atuais.add(e));
  const arr = Array.from(atuais).sort();
  saveColab(arr);
  renderColab();
  showAlert('colab-alert', 'gn', `✅ Lista padrão restaurada (${arr.length} colaboradores).`);
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
let _dashPeriodo = 'mes'; // 'hoje' | 'semana' | 'mes'
function setDashPeriodo(p) { _dashPeriodo = p; renderDashboard(); }

function gastoDiarioBase(base, dias) {
  // Retorna [{label:'DD/MM', dataIso:'YYYY-MM-DD', gasto:0, ncs:0}] dos últimos N dias da base
  const out = [];
  const hoje = new Date();
  hoje.setHours(0,0,0,0);
  const baixasLocais = getBaixas();
  for (let i = dias - 1; i >= 0; i--) {
    const d = new Date(hoje);
    d.setDate(d.getDate() - i);
    const inicio = d.getTime();
    const fim = inicio + 86400000;
    let gasto = 0, ncCount = 0;
    const seen = new Set();
    const add = (b) => {
      if (!b || b.base !== base || b.tipo === 'ajuste') return;
      if (b.estornada || b._estornada) return;
      const ts = new Date(b.ts).getTime();
      if (ts < inicio || ts >= fim) return;
      const key = b.recId ? (b.recId + '|' + b.ferramenta)
                          : (b.base + '|' + b.ferramenta + '|' + b.carrinho + '|' + (b.ts||'').slice(0,16));
      if (seen.has(key)) return;
      seen.add(key);
      gasto += (Number(b.qtd)||1) * getPreco(b.ferramenta);
      ncCount++;
    };
    _serverBaixas.forEach(add); // só servidor (sem baixas locais que inflavam)
    out.push({
      label: d.toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'}),
      dataIso: d.toISOString().slice(0,10),
      gasto: gasto,
      ncs: ncCount
    });
  }
  return out;
}
function renderChartDiario() {
  const canvas = document.getElementById('chart-semanal');
  if (!canvas) return;
  const series = gastoDiarioBase(_SUPERVISOR_BASE, 14);
  const cssW = canvas.parentElement.clientWidth - 4;
  const cssH = 240;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = cssW * dpr; canvas.height = cssH * dpr;
  canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0,0,cssW,cssH);

  // Padding maior à direita pro último valor (R$ X) não estourar
  const PAD = { t: 28, b: 42, l: 60, r: 56 };
  const innerW = cssW - PAD.l - PAD.r;
  const innerH = cssH - PAD.t - PAD.b;
  const maxV = Math.max(1, ...series.map(s => s.gasto));

  // Eixo Y
  ctx.strokeStyle = 'rgba(255,255,255,.08)';
  ctx.fillStyle = '#888';
  ctx.font = '10px Barlow, sans-serif';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const y = PAD.t + (innerH * i / 4);
    const val = maxV * (1 - i/4);
    ctx.beginPath(); ctx.moveTo(PAD.l, y); ctx.lineTo(PAD.l + innerW, y); ctx.stroke();
    ctx.fillText('R$ ' + val.toFixed(0), PAD.l - 6, y + 3);
  }
  // Linha + área
  if (series.length > 1) {
    const stepX = innerW / (series.length - 1);
    const points = series.map((s, i) => ({
      x: PAD.l + stepX * i,
      y: PAD.t + innerH * (1 - s.gasto / maxV),
      v: s.gasto
    }));
    // Área sob a linha
    const grad = ctx.createLinearGradient(0, PAD.t, 0, PAD.t + innerH);
    grad.addColorStop(0, 'rgba(46,194,255,.35)');
    grad.addColorStop(1, 'rgba(46,194,255,.02)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(points[0].x, PAD.t + innerH);
    points.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(points[points.length-1].x, PAD.t + innerH);
    ctx.closePath();
    ctx.fill();
    // Linha
    ctx.strokeStyle = '#2EC2FF';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();
    // Pontos + valor
    const lastIdx = series.length - 1;
    points.forEach((p, i) => {
      const s = series[i];
      const isHoje = i === lastIdx;
      // ponto
      ctx.fillStyle = s.gasto > 0 ? (isHoje ? '#22c55e' : '#2EC2FF') : '#444';
      ctx.beginPath(); ctx.arc(p.x, p.y, isHoje ? 5 : 4, 0, Math.PI*2); ctx.fill();
      if (isHoje && s.gasto > 0) {
        ctx.strokeStyle = 'rgba(34,197,94,.4)';
        ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI*2); ctx.stroke();
      }
      // valor acima do ponto (alinhamento ajusta conforme borda)
      if (s.gasto > 0) {
        const valTxt = 'R$ ' + s.gasto.toFixed(0);
        ctx.fillStyle = isHoje ? '#22c55e' : '#fff';
        ctx.font = 'bold ' + (isHoje ? '11' : '10') + 'px Barlow, sans-serif';
        // se estiver no último ponto e perto da borda direita, alinha à direita
        if (isHoje && p.x > cssW - PAD.r - 20) {
          ctx.textAlign = 'right';
          ctx.fillText(valTxt, p.x - 8, p.y - 4);
        } else if (i === 0 && p.x < PAD.l + 20) {
          ctx.textAlign = 'left';
          ctx.fillText(valTxt, p.x + 8, p.y - 4);
        } else {
          ctx.textAlign = 'center';
          ctx.fillText(valTxt, p.x, p.y - 10);
        }
      }
      // label data
      ctx.fillStyle = isHoje ? '#22c55e' : '#888';
      ctx.font = (isHoje ? 'bold ' : '') + '10px Barlow, sans-serif';
      // último: alinha à direita pra não cortar
      if (isHoje) { ctx.textAlign = 'right'; ctx.fillText(s.label, Math.min(p.x + 8, cssW - 4), PAD.t + innerH + 16); }
      else if (i === 0) { ctx.textAlign = 'left'; ctx.fillText(s.label, Math.max(p.x - 4, PAD.l), PAD.t + innerH + 16); }
      else { ctx.textAlign = 'center'; ctx.fillText(s.label, p.x, PAD.t + innerH + 16); }
      if (s.ncs > 0) {
        ctx.fillStyle = '#f59e0b';
        ctx.font = '9px Barlow, sans-serif';
        ctx.fillText('⚠' + s.ncs, isHoje ? Math.min(p.x + 8, cssW - 4) : p.x, PAD.t + innerH + 30);
      }
    });
  }
}

function renderChartSemanal() {
  const canvas = document.getElementById('chart-semanal');
  if (!canvas) return;
  const series = metricasSemanasUltimas(12);
  const cssW = canvas.parentElement.clientWidth - 4;
  const cssH = 200;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = cssW * dpr; canvas.height = cssH * dpr;
  canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0,0,cssW,cssH);

  const PAD = { t:20, b:34, l:60, r:14 };
  const innerW = cssW - PAD.l - PAD.r;
  const innerH = cssH - PAD.t - PAD.b;
  const maxCost = Math.max(1, ...series.map(s => s.gasto));
  const barW = innerW / series.length;

  // Grid horizontal + labels eixo Y
  ctx.strokeStyle = 'rgba(255,255,255,.06)';
  ctx.fillStyle = '#666';
  ctx.font = '10px Barlow, sans-serif';
  for (let i = 0; i <= 4; i++) {
    const y = PAD.t + innerH * (i/4);
    const v = maxCost * (1 - i/4);
    ctx.beginPath(); ctx.moveTo(PAD.l, y); ctx.lineTo(PAD.l+innerW, y); ctx.stroke();
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('R$ ' + v.toFixed(0), PAD.l-6, y);
  }

  // Barras + valor em cima + label X
  series.forEach((s, i) => {
    const x = PAD.l + barW * i + barW*0.15;
    const w = barW * 0.7;
    const h = (s.gasto / maxCost) * innerH;
    const y = PAD.t + innerH - h;
    // gradient
    const grad = ctx.createLinearGradient(0, y, 0, y+h);
    grad.addColorStop(0, '#2EC2FF');
    grad.addColorStop(1, '#0A8AB8');
    ctx.fillStyle = s.gasto > 0 ? grad : 'rgba(46,194,255,.15)';
    ctx.fillRect(x, y, w, h);
    // valor (só se > 0)
    if (s.gasto > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px Barlow, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('R$ ' + s.gasto.toFixed(0), x + w/2, y - 2);
    }
    // NC count em badge embaixo do gasto (linha)
    if (s.ncs > 0) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = '9px Barlow, sans-serif';
      ctx.fillText('⚠' + s.ncs, x + w/2, y + h - 4);
    }
    // label X (data)
    ctx.fillStyle = '#888';
    ctx.font = '10px Barlow, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(s.label, x + w/2, PAD.t + innerH + 6);
  });
}

// ─── LOG: divergência ponto (RHid) × check-in do carrinho ────────────────────
// Gap = 1º check-in do carrinho − 1ª batida de ponto, por colaborador/dia. RHid não é
// tempo real (replica em batch), então é um RELATÓRIO por período (Hoje/7d/30d).
function _rhHHMM(m){ return String(Math.floor(m/60)).padStart(2,'0') + ':' + String(m%60).padStart(2,'0'); }
function toggleRhidGap(){
  const d = document.getElementById('rhidgap-details');
  const c = document.getElementById('rhidgap-caret');
  if(!d) return;
  const open = d.style.display === 'none';
  d.style.display = open ? 'block' : 'none';
  if(c) c.textContent = open ? '▼' : '▶';
}
// Relatório de gap ponto × posto — hoje + ontem (D-1). Baseline = max(ponto, início do turno):
// quem bate ponto cedo não é cobrado por chegar ao posto no horário do próprio turno.
function renderRhidGaps(){
  const cfg = getConfig();
  const banner = document.getElementById('rhidgap-banner');
  if(!banner || !cfg.webhookUrl) return;
  const brtNow = new Date(Date.now() - 3*3600*1000);
  const to = brtNow.toISOString().slice(0,10);
  const from = new Date(brtNow.getTime() - 86400000).toISOString().slice(0,10);
  const hojeBRT = brtNow.toISOString().slice(0,10);
  const toMin = hhmm => { const a = String(hhmm).split(':'); return (+a[0])*60 + (+a[1]); };
  gasGet(cfg.webhookUrl, 'action=rhidPontoRange&from=' + from + '&to=' + to, (d, err) => {
    if(err || !d || !d.ok){ banner.style.display = 'none'; return; }
    const pontos = d.pontos || {}, turnos = d.turnos || {}, inprog = d.inprogress || {};
    const colab = new Set((getColab() || []).map(e => String(e).toLowerCase().trim()));
    const cartBase = {}; (getCarts() || []).forEach(c => { cartBase[c.nome] = c.base; });
    // Registros FRESCOS (o cache local pode não ter hoje/ontem). Só ontem+hoje: sem `desde` o servidor
    // devolve o histórico inteiro (25 MB em 30/10) só pra achar o 1º check-in de dois dias.
    gasGet(cfg.webhookUrl, 'action=sync&desde=' + from, (sd) => {
      const recs = (sd && Array.isArray(sd.records)) ? sd.records : (getRecords() || []);
      const first = {};
      recs.forEach(r => {
        if(r.tipo !== 'checkin') return;
        const em = String(r.mecanico||'').toLowerCase().trim(); if(em.indexOf('@') < 0) return;
        const dt = new Date(r.ts); if(isNaN(dt)) return;
        const brt = new Date(dt.getTime() - 3*3600*1000);
        const dia = brt.toISOString().slice(0,10);
        if(dia < d.from || dia > d.to) return;
        const key = em + '|' + dia;
        const m = brt.getUTCHours()*60 + brt.getUTCMinutes();
        if(!(key in first) || m < first[key].m) first[key] = { m, cart: r.carrinho || '' };
      });
      const rows = [];
      Object.keys(pontos).forEach(key => {
        const em = key.split('|')[0];
        const ci = first[key] ? first[key].m : null;
        const ip = inprog[key] != null ? toMin(inprog[key]) : null;
        // sem check-in → só considera colaborador de carrinho conhecido (evita ruído de oficina)
        if(ci == null && colab.size && !colab.has(em)) return;
        let arr = null, via = '';
        if(ci != null){ arr = ci; via = 'check-in'; }
        if(ip != null && (arr == null || ip < arr)){ arr = ip; via = 'moto'; }
        if(arr == null) return;
        // Baseline = mais tarde entre bater ponto e início do turno (previsto)
        const pmin = toMin(pontos[key]);
        const smin = turnos[key] ? toMin(turnos[key]) : pmin;
        const gap = arr - Math.max(pmin, smin);
        // 10min–120min: acima de 2h é quase sempre artefato (manhã do mecânico não capturada
        // por check-in nem IN_PROGRESS) — não é "atraso pra logar", é caso de RH/dado faltando.
        if(gap > 10 && gap <= 120){
          const dia = key.split('|')[1];
          const base = (ci != null && first[key].cart) ? (cartBase[first[key].cart] || null) : null;
          rows.push({ em, dia, ponto: pontos[key], turno: turnos[key]||'', arr: _rhHHMM(arr), via, gap, semCheckin: ci == null, base });
        }
      });
      rows.sort((a,b) => a.dia === b.dia ? b.gap - a.gap : (a.dia < b.dia ? 1 : -1));
      // Saúde do ponto RHID (regra RHID): o batch pode estar atrasado/parado. Se teve atividade mas
      // quase ninguém tem batida no sistema, NÃO dá pra mostrar "✅ tudo certo" — é falta de dado, não ausência de gap.
      const _emAtivos = new Set();
      Object.keys(first).forEach(k => { const e = k.split('|')[0]; if(!colab.size || colab.has(e)) _emAtivos.add(e); });
      Object.keys(inprog).forEach(k => { const e = k.split('|')[0]; if(!colab.size || colab.has(e)) _emAtivos.add(e); });
      const _emPonto = new Set(Object.keys(pontos).map(k => k.split('|')[0]).filter(e => !colab.size || colab.has(e)));
      const _cob = _emAtivos.size ? (_emPonto.size / _emAtivos.size) : 1;
      _rhidPontoSaude = { ativos: _emAtivos.size, comPonto: _emPonto.size, degradado: _emAtivos.size >= 3 && _cob < 0.5 };
      _rhidRows = rows; _rhidHoje = hojeBRT;
      renderRhidRows();
    });
  });
}
let _rhidRows = [], _rhidHoje = '', _rhidPontoSaude = null;
// Filtra pela aba de base atual; quem NÃO fez check-in (base null) aparece em qualquer base (alerta).
function renderRhidRows(){
  const banner = document.getElementById('rhidgap-banner');
  const details = document.getElementById('rhidgap-details');
  const title = document.getElementById('rhidgap-title');
  if(!banner) return;
  const baseAtual = (typeof _currentBaseTab !== 'undefined') ? _currentBaseTab : null;
  const rows = _rhidRows.filter(r => r.base == null || r.base === baseAtual);
  banner.style.display = 'flex';
  const saude = _rhidPontoSaude || {};
  if (!rows.length && !saude.degradado) {
    banner.style.display = 'none';
    if (details) details.style.display = 'none';
    return;
  }
  const rowsHtml = rows.map(r => {
    const quando = r.dia === _rhidHoje ? 'Hoje' : 'Ontem';
    const viaTxt = r.via === 'moto' ? (r.semCheckin ? '🏍 moto (sem check-in!)' : '🏍 moto') : '🛒 check-in';
    return `<div style="display:flex;gap:10px;align-items:center;padding:7px 4px;border-bottom:1px solid var(--bd);font-size:13px;">
      <span style="color:var(--rd);font-weight:800;min-width:54px;">${r.gap}min</span>
      <span style="min-width:46px;font-weight:700;color:${r.dia===_rhidHoje?'var(--az)':'var(--w2)'};">${quando}</span>
      <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r.em}</span>
      <span style="font-family:monospace;color:var(--w2);">ponto ${r.ponto}${r.turno?' · turno '+r.turno:''} → ${r.arr}</span>
      <span style="min-width:120px;color:${r.semCheckin?'var(--yw)':'var(--w2)'};">${viaTxt}</span>
    </div>`;
  }).join('');
  // Regra RHID: se o ponto do período está incompleto (batch atrasado/parado), NÃO afirmar "✅ tudo certo".
  if(saude.degradado){
    title.textContent = 'Gap ponto × posto (' + (baseAtual||'base') + ') — ⚠️ ponto do RHID incompleto';
    if(details) details.innerHTML =
      '<div style="color:var(--yw);padding:8px 4px;font-size:13px;line-height:1.45;">⚠️ <b>Ponto do RHID incompleto no período</b> — só ' + saude.comPonto + ' de ' + saude.ativos + ' colaboradores ativos têm batida no sistema. O RHid replica em <b>batch</b> (pode estar atrasado ou parado), então <b>não dá pra afirmar que está tudo certo</b>' + (rows.length ? ' — os gaps abaixo cobrem só quem bateu ponto' : '') + '.</div>' + rowsHtml;
    return;
  }
  title.textContent = 'Gap ponto × posto (' + (baseAtual||'base') + ', hoje+ontem) — ' + rows.length + ' divergência(s) > 10min';
  if(!details) return;
  details.innerHTML = rows.length ? rowsHtml
    : '<div style="color:var(--gn);padding:8px 4px;">✅ Nenhuma divergência nesta base (hoje + ontem).</div>';
}

function renderDashboard() {
  VammoUI.renderOverview();
  const recs = getRecords();
  const visibleBs = viewableBases();
  const sup = isSupervisor();
  const now = new Date();
  let pStart;
  if (_dashPeriodo === 'hoje') pStart = startOfDay(now);
  else if (_dashPeriodo === 'semana') pStart = startOfWeek(now);
  else pStart = startOfMonth(now);

  const gastos = gastoPorBaseNoPeriodo(pStart);
  const ncs = ncsPorBaseNoPeriodo(pStart);
  const pLabel = _dashPeriodo === 'hoje' ? 'Hoje' : _dashPeriodo === 'semana' ? 'Esta semana' : 'Este mês';

  const tabs = ['hoje','semana','mes'].map(p => {
    const label = p === 'hoje' ? 'Hoje' : p === 'semana' ? 'Semana' : 'Mês';
    return `<button class="dash-tab ${p===_dashPeriodo?'active':''}" onclick="setDashPeriodo('${p}')">${label}</button>`;
  }).join('');

  // Supervisor só vê a métrica da sua base; gestor vê VAMMO + cada base
  const metricas = sup
    ? [{ key: _SUPERVISOR_BASE, label: `📍 ${_SUPERVISOR_BASE}`, cls: 'metric-total' }]
    : [
        { key:'VAMMO', label:'🏢 VAMMO Total', cls:'metric-total' },
        { key:'Mooca', label:'📍 Mooca', cls:'' },
        { key:'Osasco', label:'📍 Osasco', cls:'' },
        { key:'SBC', label:'📍 SBC', cls:'' },
        { key:'São Mateus', label:'📍 São Mateus', cls:'' },
        { key:'Campinas', label:'📍 Campinas', cls:'' }
      ];

  // Estoque atual: quantidade + valor por base (sempre disponível, independe do período)
  const est = getEstoque();
  const estStats = {};
  let estTotalQtd = 0, estTotalValor = 0;
  ESTOQUE_BASES.forEach(b => {
    let qtd = 0, valor = 0;
    Object.entries(est[b] || {}).forEach(([ferr, q]) => {
      const n = Math.max(0, Number(q) || 0);
      qtd += n;
      valor += n * getPreco(ferr);
    });
    estStats[b] = { qtd, valor };
    estTotalQtd += qtd;
    estTotalValor += valor;
  });

  const estBasesPraMostrar = sup ? viewableEstoqueBases() : ESTOQUE_BASES;

  // Pro supervisor: cards de gasto + patrimônio LADO A LADO na linha de métricas
  // (em vez de patrimônio em linha separada com espaço vazio)
  const metricasSupHtml = sup ? metricas.map(m => `
        <div class="metric-card ${m.cls}">
          <div class="mc-lbl">${m.label}</div>
          <div class="mc-money">${fmtMoney(gastos[m.key]||0)}</div>
          <div class="mc-sub">gasto em reposições</div>
          <div class="mc-nc">⚠ <strong>${ncs[m.key]||0}</strong> NC${(ncs[m.key]||0)!==1?'s':''} criada${(ncs[m.key]||0)!==1?'s':''}</div>
        </div>
        ${estBasesPraMostrar.map(b => {
          const s = estStats[b] || { qtd:0, valor:0 };
          const isReserva = b === 'Estoque Mooca';
          return `<div class="metric-card" style="border-color:var(--gn);background:linear-gradient(180deg, rgba(34,197,94,.06), var(--c1));">
            <div class="mc-lbl" style="color:var(--gn);">💰 Patrimônio${isReserva?' Reserva':''}</div>
            <div class="mc-money" style="color:var(--gn);">${fmtMoney(s.valor)}</div>
            <div class="mc-sub">${s.qtd} ferramenta(s) em estoque</div>
          </div>`;
        }).join('')}`).join('') : '';

  // Patrimônio detalhado SÓ pro gestor (supervisor já vê no card lado-a-lado acima)
  const patrimonioHtml = sup
    ? ''
    : `<div style="grid-column:1 / -1;margin-top:6px;padding:16px 18px;background:linear-gradient(180deg, rgba(34,197,94,.08), var(--c1));border:1px solid var(--gn);border-radius:12px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <div>
          <div style="font-family:'Barlow Condensed',sans-serif;font-size:11.5px;font-weight:800;letter-spacing:2px;color:var(--gn);text-transform:uppercase;margin-bottom:4px;">💰 Patrimônio em Ferramentas (estoque atual)</div>
          <div style="font-size:11px;color:var(--gr);">Soma de qtd × preço unit. Snapshot agora, independe do período.</div>
        </div>
        <div style="text-align:right;">
          <div style="font-family:'Barlow Condensed',sans-serif;font-size:28px;font-weight:900;color:var(--gn);line-height:1;">${fmtMoney(estTotalValor)}</div>
          <div style="font-size:11px;color:var(--w2);margin-top:3px;"><strong>${estTotalQtd}</strong> ferramenta(s) no total</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(150px, 1fr));gap:10px;">
        ${estBasesPraMostrar.map(b => {
          const s = estStats[b] || { qtd: 0, valor: 0 };
          const isReserva = b === 'Estoque Mooca';
          const label = isReserva ? '📦 Reserva Mooca' : '📍 ' + b;
          return `<div style="background:var(--c2);border:1px solid var(--bd);border-radius:6px;padding:10px 12px;${isReserva?'border-color:var(--w2);':''}">
            <div style="font-family:'Barlow Condensed',sans-serif;font-size:11px;font-weight:800;letter-spacing:1.5px;color:var(--gr);text-transform:uppercase;margin-bottom:6px;">${label}</div>
            <div style="font-family:'Barlow Condensed',sans-serif;font-size:22px;font-weight:900;color:${isReserva?'var(--w2)':'var(--az)'};line-height:1;">${s.qtd}</div>
            <div style="font-size:11px;color:var(--gr);margin-top:2px;">ferramenta(s)</div>
            <div style="font-size:13px;color:var(--gn);font-weight:700;margin-top:6px;">${fmtMoney(s.valor)}</div>
          </div>`;
        }).join('')}
      </div>
    </div>`;

  // Chart: pro gestor é semanal (12 semanas VAMMO); pro supervisor é diário (14 dias da base dele)
  const chartTitle = sup
    ? `📈 Gasto diário em reposições — ${_SUPERVISOR_BASE} (últimos 14 dias)`
    : '📊 Gasto semanal — últimas 12 semanas (VAMMO total)';

  document.getElementById('stat-grid').innerHTML = `
    <div class="dash-period-bar">
      <span class="dpb-lbl">Período</span>
      ${tabs}
      <span class="dpb-info">${pLabel} · desde ${pStart.toLocaleDateString('pt-BR')}</span>
    </div>
    <div class="dash-metrics">
      ${sup ? metricasSupHtml : metricas.map(m => `
        <div class="metric-card ${m.cls}">
          <div class="mc-lbl">${m.label}</div>
          <div class="mc-money">${fmtMoney(gastos[m.key]||0)}</div>
          <div class="mc-sub">gasto em reposições</div>
          <div class="mc-nc">⚠ <strong>${ncs[m.key]||0}</strong> NC${(ncs[m.key]||0)!==1?'s':''} criada${(ncs[m.key]||0)!==1?'s':''}</div>
        </div>
      `).join('')}
    </div>

    <div class="chart-wrap">
      <div class="chart-title">${chartTitle}</div>
      <canvas id="chart-semanal" height="${sup?180:160}"></canvas>
    </div>

    ${patrimonioHtml}
  `;
  setTimeout(sup ? renderChartDiario : renderChartSemanal, 50);

  // Filtra recs/NCs do dashboard pra bases visíveis (no caso supervisor)
  const recsFiltrados = sup ? recs.filter(r => {
    const cart = getCarts().find(c => normalizeCartName(c.nome) === normalizeCartName(r.carrinho));
    return cart && visibleBs.includes(cart.base);
  }) : recs;

  const recentHtml = recsFiltrados.slice(0, 8).map(r => `
    <tr onclick="openDetail('${r.id}')" style="cursor:pointer;">
      <td><strong>${normalizeCartName(r.carrinho)}</strong></td>
      <td>${r.mecanico}</td>
      <td>${r.tipo === 'checkin' ? '<span class="badge bgn">CI</span>' : '<span class="badge byw">CO</span>'}</td>
      <td style="color:var(--gr)">${fmtDate(r.ts)}</td>
    </tr>
  `).join('') || '<tr class="empty-row"><td colspan="4">Nenhum registro</td></tr>';
  document.getElementById('dash-recent').innerHTML = recentHtml;

  // NCs do dashboard puxam do servidor (fonte da verdade)
  let ncsBaseFiltrados = _serverOpenNCs;
  if (sup) {
    // base do carrinho via getCartBase (cadastro ou inferida) — não some NC de carrinho fora do cadastro (fix)
    ncsBaseFiltrados = _serverOpenNCs.filter(nc => visibleBs.includes(getCartBase(nc.carrinho)));
  }
  const ncsServer = ncsBaseFiltrados.slice().sort((a,b) => new Date(b.ts) - new Date(a.ts)).slice(0, 8);
  if (!ncsServer.length) {
    document.getElementById('dash-nc').innerHTML = '<div style="padding:24px;text-align:center;color:var(--gr);font-size:14px;">✅ Sem não conformidades abertas</div>';
    return;
  }
  document.getElementById('dash-nc').innerHTML = ncsServer.map(nc => `
    <div class="nc-card">
      <div class="nc-icon">${nc.motivo === 'faltando' ? '❓' : '💔'}</div>
      <div>
        <div class="nc-cart">Carrinho ${normalizeCartName(nc.carrinho)}</div>
        <div class="nc-tool">${nc.ferramenta}</div>
        <div class="nc-meta">${nc.mecanico||'-'} · ${fmtDate(nc.ts)}</div>
      </div>
      <span class="badge ${nc.motivo === 'faltando' ? 'byw' : 'brd'}" style="margin-left:auto;flex-shrink:0">${nc.motivo === 'faltando' ? 'Faltando' : 'Quebrado'}</span>
    </div>
  `).join('');

  // footer sync info
  const cfg = getConfig();
  // A configured URL does not prove a successful sync. Keep the last real sync status.
  document.getElementById('total-records-footer').textContent = `${recs.length} registro(s)`;
}

// ─── REGISTROS ────────────────────────────────────────────────────────────────
function renderRegistros() {
  const recs = getRecords();
  const search = document.getElementById('reg-search')?.value.toLowerCase() || '';
  const filtTipo = document.getElementById('reg-filt-tipo')?.value || '';
  const filtTurno = document.getElementById('reg-filt-turno')?.value || '';

  // Supervisor: filtra pelos carrinhos da base dele
  const cartsBaseSetReg = new Set(getCarts().filter(c => viewableBases().includes(c.base)).map(c => normalizeCartName(c.nome)));
  let filtered = recs.filter(r => {
    if (isSupervisor() && !cartsBaseSetReg.has(normalizeCartName(r.carrinho))) return false;
    const m = (r.carrinho + ' ' + r.mecanico + ' ' + r.id + ' ' + r.turno).toLowerCase();
    return (!search || m.includes(search)) &&
           (!filtTipo || r.tipo === filtTipo) &&
           (!filtTurno || r.turno === filtTurno);
  });

  document.getElementById('reg-tbody').innerHTML = filtered.length
    ? filtered.map(r => `
        <tr onclick="openDetail('${r.id}')" style="cursor:pointer;">
          <td onclick="event.stopPropagation()">
            <input type="checkbox" class="reg-chk" data-id="${r.id}" onchange="onRegChkChange()" style="cursor:pointer;">
          </td>
          <td><span class="monospace">${r.id}</span></td>
          <td>${r.tipo === 'checkin' ? '<span class="badge bgn">CHECK-IN</span>' : '<span class="badge byw">CHECK-OUT</span>'}</td>
          <td><strong>${normalizeCartName(r.carrinho)}</strong></td>
          <td>${r.mecanico}</td>
          <td style="font-size:12px;">${r.turno}</td>
          <td>${r.nc_count > 0 ? `<span class="badge brd">${r.nc_count} NC</span>` : '<span style="color:var(--gn)">✓</span>'}</td>
          <td style="color:var(--gr);white-space:nowrap;">${fmtDateFull(r.ts)}</td>
          <td style="display:flex;gap:6px;" onclick="event.stopPropagation()">
            <button class="btn-sm btn-outline" onclick="openDetail('${r.id}')">👁</button>
            <button class="btn-sm btn-rd" onclick="deleteRegistro('${r.id}')" style="padding:8px 10px;" title="Excluir">🗑</button>
          </td>
        </tr>
      `).join('')
    : `<tr class="empty-row"><td colspan="9">Nenhum registro encontrado</td></tr>`;

  document.getElementById('reg-footer').textContent = `${filtered.length} registro(s) de ${recs.length} total`;
}

// ─── NÃO CONFORMIDADES ────────────────────────────────────────────────────────
// Puxa lista atual de NCs ABERTAS no servidor e marca como reposta no LOCAL
// todas as NCs (em todos os registros) que NÃO estão mais abertas no server.
// Útil quando o local diverge do server (ex: mecânico resolveu via app dele,
// ou houve falha de sincronia anterior).
// Cache global das NCs abertas no servidor — fonte da verdade pra gestor e encarregado
let _serverOpenNCs = [];
// Por quanto tempo a marca local de "já repus" pode esconder uma NC que o servidor ainda
// devolve como aberta. Só cobre a janela de propagação do GAS; depois disso o servidor manda.
const NC_HIDE_WINDOW_MS = 3 * 60 * 1000;
// Cache do histórico de NCs resolvidas
let _historicoNCs = [];

function abrirHistoricoNCs(filtroCarrinho, filtroMecanico) {
  // Filtros opcionais — quando vier do detail do carrinho, pré-popula a busca
  const filtro = filtroCarrinho || filtroMecanico || '';
  document.getElementById('histo-search').value = filtro;
  document.getElementById('histo-alert').innerHTML = '';
  document.getElementById('histo-body').innerHTML = '<div style="padding:30px;text-align:center;color:var(--gr);">⏳ Carregando...</div>';
  document.getElementById('modal-historico-ncs').classList.remove('hidden');
  const cfg = getConfig();
  if (!cfg.webhookUrl) { showAlert('histo-alert','rd','❌ URL do servidor não configurada.'); return; }
  gasGet(cfg.webhookUrl, 'action=ncsResolvidasGet', (data, err) => {
    if (err || !data?.ncs) {
      document.getElementById('histo-body').innerHTML = '<div style="padding:30px;text-align:center;color:var(--rd);">❌ ' + (err || 'erro ao carregar') + '</div>';
      return;
    }
    _historicoNCs = data.ncs;
    renderHistoricoNCs();
  });
}

function closeHistoricoNCs() {
  document.getElementById('modal-historico-ncs').classList.add('hidden');
}

function renderHistoricoNCs() {
  const q = (document.getElementById('histo-search')?.value || '').toLowerCase().trim();

  // Filtro automático por base do supervisor (se aplicável)
  let baseFiltro = null;
  if (typeof isSupervisor === 'function' && isSupervisor() && _SUPERVISOR_BASE) {
    baseFiltro = _SUPERVISOR_BASE;
  }
  function baseDoCarrinho(cart) {
    const c = String(cart||'').toUpperCase().replace(/\s+/g,'');
    if (c.startsWith('MC')) return 'Mooca';
    if (c.startsWith('OC') || c.startsWith('0C')) return 'Osasco';
    if (c.startsWith('SM')) return 'São Mateus';
    if (c.startsWith('CP')) return 'Campinas';
    if (c.startsWith('SC')) return 'SBC';
    return '';
  }

  // Ordena por data desc (mais recente primeiro)
  const sortedNCs = _historicoNCs.slice().sort((a,b) => new Date(b.reposta_ts||0) - new Date(a.reposta_ts||0));

  // Calcula reincidência: quantas vezes a mesma ferramenta foi reposta no mesmo carrinho
  const recorrencia = {};
  sortedNCs.forEach(nc => {
    const k = normalizeCartName(nc.carrinho) + '|' + nc.ferramenta;
    recorrencia[k] = (recorrencia[k] || 0) + 1;
  });
  // Reincidência por carrinho+mecânico
  const recorrenciaMec = {};
  sortedNCs.forEach(nc => {
    const k = normalizeCartName(nc.carrinho) + '|' + (nc.mecanico || '').toLowerCase();
    recorrenciaMec[k] = (recorrenciaMec[k] || 0) + 1;
  });

  const filtered = sortedNCs.filter(nc => {
    if (baseFiltro && baseDoCarrinho(nc.carrinho) !== baseFiltro) return false;
    if (!q) return true;
    return (nc.carrinho + ' ' + nc.ferramenta + ' ' + nc.motivo + ' ' + nc.mecanico + ' ' + nc.reposta_por).toLowerCase().includes(q);
  });
  const body = document.getElementById('histo-body');
  if (!filtered.length) {
    body.innerHTML = '<div style="padding:30px;text-align:center;color:var(--gr);">Nenhuma reposição' + (q?' encontrada':'') + '.</div>';
  } else {
    body.innerHTML = `<table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead><tr style="text-align:left;color:var(--gr);font-size:10px;text-transform:uppercase;letter-spacing:1px;">
        <th style="padding:6px;border-bottom:1px solid var(--bd);">Quando</th>
        <th style="padding:6px;border-bottom:1px solid var(--bd);">Carrinho</th>
        <th style="padding:6px;border-bottom:1px solid var(--bd);">Ferramenta</th>
        <th style="padding:6px;border-bottom:1px solid var(--bd);">Problema</th>
        <th style="padding:6px;border-bottom:1px solid var(--bd);">Reg. por (mecânico)</th>
        <th style="padding:6px;border-bottom:1px solid var(--bd);">Resolvida por</th>
        <th style="padding:6px;border-bottom:1px solid var(--bd);text-align:center;">Reincidência</th>
      </tr></thead>
      <tbody>
      ${filtered.map(nc => {
        const motCls = nc.motivo === 'faltando' ? 'byw' : 'brd';
        const motTxt = nc.motivo === 'faltando' ? 'Faltando' : nc.motivo === 'quebrado' ? 'Quebrado' : nc.motivo;
        const cartN = normalizeCartName(nc.carrinho);
        const recFerr = recorrencia[cartN + '|' + nc.ferramenta] || 1;
        const recMec = recorrenciaMec[cartN + '|' + (nc.mecanico||'').toLowerCase()] || 1;
        const isRecorrenteFerr = recFerr >= 2;
        const isRecorrenteMec = recMec >= 3;
        const reincTags = [];
        if (isRecorrenteFerr) reincTags.push(`<span style="background:rgba(245,158,11,.15);color:var(--yw);border:1px solid var(--yw);padding:2px 6px;border-radius:4px;font-size:10px;font-weight:800;">🔁 ${recFerr}× ferr</span>`);
        if (isRecorrenteMec) reincTags.push(`<span style="background:rgba(239,68,68,.15);color:var(--rd);border:1px solid var(--rd);padding:2px 6px;border-radius:4px;font-size:10px;font-weight:800;" title="Mesmo mecânico repondo no mesmo carrinho ${recMec}×">⚠ ${recMec}× mec</span>`);
        return `<tr style="border-bottom:1px solid rgba(255,255,255,.04);${isRecorrenteMec?'background:rgba(239,68,68,.04);':''}">
          <td style="padding:8px 6px;color:var(--w2);white-space:nowrap;">${fmtDateFull(nc.reposta_ts)}</td>
          <td style="padding:8px 6px;"><strong>${cartN}</strong></td>
          <td style="padding:8px 6px;">${nc.ferramenta}</td>
          <td style="padding:8px 6px;"><span class="badge ${motCls}">${motTxt}</span></td>
          <td style="padding:8px 6px;color:var(--w2);font-size:12px;">${nc.mecanico||'-'}</td>
          <td style="padding:8px 6px;color:var(--gn);font-weight:700;">${nc.reposta_por||'gestor'}</td>
          <td style="padding:8px 6px;text-align:center;">${reincTags.join(' ') || '<span style="color:var(--gr);">—</span>'}</td>
        </tr>`;
      }).join('')}
      </tbody>
    </table>`;
  }
  const totalScope = baseFiltro ? sortedNCs.filter(n => baseDoCarrinho(n.carrinho) === baseFiltro).length : _historicoNCs.length;
  document.getElementById('histo-footer').textContent = `${filtered.length} de ${totalScope} reposição(ões)${baseFiltro?' · base '+baseFiltro:''}`;
}

function exportHistoricoNCsCSV() {
  // Aplica os mesmos filtros que estão em tela (busca + base do supervisor)
  const q = (document.getElementById('histo-search')?.value || '').toLowerCase().trim();
  let baseFiltro = null;
  if (typeof isSupervisor === 'function' && isSupervisor() && _SUPERVISOR_BASE) baseFiltro = _SUPERVISOR_BASE;
  function baseDoCart(cart) {
    const c = String(cart||'').toUpperCase().replace(/\s+/g,'');
    if (c.startsWith('MC')) return 'Mooca';
    if (c.startsWith('OC') || c.startsWith('0C')) return 'Osasco';
    if (c.startsWith('SM')) return 'São Mateus';
    if (c.startsWith('CP')) return 'Campinas';
    if (c.startsWith('SC')) return 'SBC';
    return '';
  }
  const sorted = _historicoNCs.slice().sort((a,b) => new Date(b.reposta_ts||0) - new Date(a.reposta_ts||0));
  // Reincidência
  const recF = {}; const recM = {};
  sorted.forEach(nc => {
    const cartN = normalizeCartName(nc.carrinho);
    recF[cartN + '|' + nc.ferramenta] = (recF[cartN + '|' + nc.ferramenta]||0) + 1;
    recM[cartN + '|' + (nc.mecanico||'').toLowerCase()] = (recM[cartN + '|' + (nc.mecanico||'').toLowerCase()]||0) + 1;
  });
  const filtered = sorted.filter(nc => {
    if (baseFiltro && baseDoCart(nc.carrinho) !== baseFiltro) return false;
    if (!q) return true;
    return (nc.carrinho + ' ' + nc.ferramenta + ' ' + nc.motivo + ' ' + nc.mecanico + ' ' + nc.reposta_por).toLowerCase().includes(q);
  });
  function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function fmt(ts){ if (!ts) return ''; try { return new Date(ts).toLocaleString('pt-BR'); } catch { return String(ts); } }
  const hojeStr = new Date().toISOString().slice(0,10);
  // XLS gerado via HTML SpreadsheetML — Excel abre nativamente, sem biblioteca externa
  const html = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="UTF-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
<x:Name>Histórico Reposições</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
<style>
  table { border-collapse: collapse; }
  th { background:#2EC2FF; color:#000; font-weight:bold; padding:6px 8px; border:1px solid #888; }
  td { padding:5px 8px; border:1px solid #ccc; font-family:Calibri,Arial,sans-serif; font-size:11pt; }
  .reinc-mec { background:#fde2e2; }
  .reinc-ferr { background:#fff3cd; }
</style></head>
<body>
<table>
  <thead><tr>
    <th>Quando</th><th>Carrinho</th><th>Base</th><th>Ferramenta</th><th>Problema</th>
    <th>Mecânico (registrou)</th><th>Resolvida por</th>
    <th>Reincidência ferramenta</th><th>Reincidência mecânico</th>
    <th>NC criada em</th>
  </tr></thead>
  <tbody>
${filtered.map(nc => {
    const cartN = normalizeCartName(nc.carrinho);
    const rF = recF[cartN + '|' + nc.ferramenta] || 1;
    const rM = recM[cartN + '|' + (nc.mecanico||'').toLowerCase()] || 1;
    const rowClass = rM >= 3 ? ' class="reinc-mec"' : (rF >= 2 ? ' class="reinc-ferr"' : '');
    const motTxt = nc.motivo === 'faltando' ? 'Faltando' : nc.motivo === 'quebrado' ? 'Quebrado' : (nc.motivo||'');
    return `    <tr${rowClass}>
      <td>${esc(fmt(nc.reposta_ts))}</td>
      <td>${esc(cartN)}</td>
      <td>${esc(baseDoCart(nc.carrinho))}</td>
      <td>${esc(nc.ferramenta)}</td>
      <td>${esc(motTxt)}</td>
      <td>${esc(nc.mecanico||'')}</td>
      <td>${esc(nc.reposta_por||'')}</td>
      <td>${rF}× neste carrinho</td>
      <td>${rM}× neste carrinho</td>
      <td>${esc(fmt(nc.ts))}</td>
    </tr>`;
}).join('\n')}
  </tbody>
</table>
</body></html>`;
  // BOM UTF-8 + mime do Excel — abre como planilha
  const blob = new Blob(['﻿' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const nomeBase = baseFiltro ? '_' + baseFiltro.toLowerCase() : '';
  a.download = `vammo_reposicoes${nomeBase}_${hojeStr}.xls`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(a.href); }, 100);
}

function syncNCsComServidor(silent) {
  const cfg = getConfig();
  if (!cfg.webhookUrl) {
    if (!silent) showAlert('nc-alert-box','rd','❌ URL do servidor não configurada.');
    return;
  }
  if (!silent) showAlert('nc-alert-box','az','⏳ Consultando servidor...');
  gasGet(cfg.webhookUrl, 'action=allOpenNCs', (data, err) => {
    if (err || !data?.ncs) {
      if (!silent) showAlert('nc-alert-box','rd','❌ ' + (err || 'sem resposta'));
      return;
    }
    const recs = getRecords();
    const rep = getNCRepostas();
    // (carrinho|ferramenta) -> ts (ms) da resolução local mais recente.
    // JANELA CURTA (NC_HIDE_WINDOW_MS): a marca local existe só pra evitar a NC piscar de volta
    // enquanto o servidor não propaga a resolução. Sem prazo de validade ela virava armadilha:
    // se o reporNC falhasse, a marca ficava pra sempre, a NC continuava ABERTA no servidor e
    // sumia da tela do gestor — e sem linha na tabela não existe botão "↻ Repor", então não
    // havia como resolver naquele navegador. Passado o prazo, quem manda é o servidor. (fix)
    const agora = Date.now();
    const repByCF = {};
    recs.forEach(r => {
      Object.keys(r.ferramentas || {}).forEach(f => {
        const k = ncKey(r.id, f);
        if (rep[k] && rep[k].ts) {
          const ck = normalizeCartName(r.carrinho) + '|' + f;
          const tms = Date.parse(rep[k].ts) || 0;
          if (agora - tms > NC_HIDE_WINDOW_MS) return; // marca velha não esconde mais nada
          if (tms > (repByCF[ck] || 0)) repByCF[ck] = tms;
        }
      });
    });
    // Fonte: servidor MENOS o que já foi resolvido localmente (evita a NC reaparecer
    // e ser baixada 2x enquanto o servidor não propaga a resolução). Só esconde se a
    // resolução foi DEPOIS da criação da NC — NC nova do mesmo item continua aparecendo.
    _serverOpenNCs = (data.ncs || []).filter(nc => {
      const ck = normalizeCartName(nc.carrinho) + '|' + nc.ferramenta;
      const resTs = repByCF[ck], ncTs = Date.parse(nc.ts) || 0;
      return !(resTs && resTs >= ncTs);
    });
    const abertas = new Set(_serverOpenNCs.map(nc => normalizeCartName(nc.carrinho) + '|' + nc.ferramenta));
    let marcadas = 0;
    recs.forEach(r => {
      Object.entries(r.ferramentas || {}).forEach(([f, v]) => {
        if (!v || v.status !== 'nao_ok') return;
        const cartN = normalizeCartName(r.carrinho);
        const k = cartN + '|' + f;
        const repKey = ncKey(r.id, f);
        if (!abertas.has(k) && !rep[repKey]) {
          rep[repKey] = { ts: new Date().toISOString(), source: 'sync-servidor', qtd: 0 };
          marcadas++;
        }
      });
    });
    saveNCRepostas(rep);
    const activePanel = document.querySelector('.panel.active')?.id;
    if (activePanel === 'panel-nc') renderNC();
    if (activePanel === 'panel-carrinhos') renderCarrinhos();
    if (activePanel === 'panel-dashboard') renderDashboard();
    if (!silent) {
      showAlert('nc-alert-box','gn',
        `✅ Sincronizado: ${data.ncs.length} NC(s) abertas no servidor · ${marcadas} NC(s) local(is) marcadas como repostas.`);
    }
  });
}

// Mostra lista de NCs abertas com checkboxes pra resolver várias de uma vez
function resolverNCsEmMassa() {
  const cfg = getConfig();
  if (!cfg.webhookUrl) { showAlert('nc-alert-box','rd','❌ URL do servidor não configurada.'); return; }
  showAlert('nc-alert-box','az','⏳ Buscando NCs abertas no servidor...');
  gasGet(cfg.webhookUrl, 'action=allOpenNCs', (data, err) => {
    if (err || !data?.ncs) { showAlert('nc-alert-box','rd','❌ ' + (err || 'sem resposta')); return; }
    const ncs = data.ncs;
    if (!ncs.length) { showAlert('nc-alert-box','gn','✅ Nenhuma NC aberta no servidor.'); return; }
    abrirModalResolverMassa(ncs);
  });
}

function abrirModalResolverMassa(ncs) {
  const body = document.getElementById('detail-body');
  if (!body) return;
  const listHtml = ncs.map((nc, i) => {
    const motCls = nc.motivo === 'faltando' ? 'byw' : 'brd';
    const motTxt = nc.motivo === 'faltando' ? 'Faltando' : 'Quebrado';
    return `<label style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-bottom:1px solid var(--bd);cursor:pointer;">
      <input type="checkbox" class="massa-chk" data-idx="${i}" checked style="cursor:pointer;width:18px;height:18px;">
      <div style="flex:1;min-width:0;">
        <div style="font-weight:700;font-size:13px;">${normalizeCartName(nc.carrinho)} · ${nc.ferramenta}</div>
        <div style="font-size:11px;color:var(--gr);"><span class="badge ${motCls}">${motTxt}</span> · ${nc.mecanico}</div>
      </div>
    </label>`;
  }).join('');
  body.innerHTML = `
    <h3 style="font-family:'Barlow Condensed',sans-serif;font-size:20px;letter-spacing:2px;margin-bottom:8px;">Resolver NCs em massa</h3>
    <div style="font-size:12px;color:var(--gr);margin-bottom:10px;">
      <strong>${ncs.length}</strong> NC(s) aberta(s) no servidor. Marque as que você quer resolver.<br>
      <span style="color:var(--yw);">⚠ Não dá baixa de estoque — pra dar baixa, use o botão "↻ Repor" individual.</span>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:10px;">
      <button class="btn-sm btn-outline" onclick="document.querySelectorAll('.massa-chk').forEach(c=>c.checked=true)">✓ Marcar todas</button>
      <button class="btn-sm btn-outline" onclick="document.querySelectorAll('.massa-chk').forEach(c=>c.checked=false)">✗ Desmarcar todas</button>
    </div>
    <div style="max-height:50vh;overflow-y:auto;border:1px solid var(--bd);border-radius:8px;margin-bottom:14px;">
      ${listHtml}
    </div>
    <div style="display:flex;gap:8px;">
      <button class="btn-sm btn-outline" style="flex:1;" onclick="closeDetail()">Cancelar</button>
      <button class="btn-sm btn-az" style="flex:2;" onclick="confirmarResolverMassa()">✔ Resolver selecionadas</button>
    </div>
  `;
  // Guarda os ncs no escopo pra confirmarResolverMassa achar
  window._massaNcs = ncs;
  document.getElementById('modal-detail').classList.remove('hidden');
}

function confirmarResolverMassa() {
  const ncs = window._massaNcs || [];
  const checked = Array.from(document.querySelectorAll('.massa-chk'))
    .filter(c => c.checked)
    .map(c => ncs[parseInt(c.dataset.idx, 10)])
    .filter(Boolean);
  if (!checked.length) { showAlert('nc-alert-box','yw','⚠️ Nada selecionado.'); return; }
  const nomeAtual = localStorage.getItem('vammo_gestor_nome') || '';
  const por = prompt(`Quem está resolvendo ${checked.length} NC(s) em massa?`, nomeAtual);
  if (!por || !por.trim()) { showAlert('nc-alert-box','yw','⚠️ Cancelado — nome obrigatório.'); return; }
  localStorage.setItem('vammo_gestor_nome', por.trim());
  closeDetail();
  const cfg = getConfig();
  showAlert('nc-alert-box','az',`⏳ Resolvendo ${checked.length} NC(s)...`);
  let done = 0, ok = 0, fail = 0;
  // Só as que o servidor confirmou entram na marcação local. Antes marcava `checked` inteiro:
  // NC recusada virava "reposta" no localStorage, sumia do painel no sync seguinte e continuava
  // aberta no servidor — sem botão de repor, sem como resolver. (fix)
  const sucessos = [];
  checked.forEach(nc => {
    gasGet(cfg.webhookUrl,
      'action=reporNC&cart=' + encodeURIComponent(nc.carrinho) +
      '&ferramenta=' + encodeURIComponent(nc.ferramenta) +
      '&supervisor=' + encodeURIComponent(por.trim() + ' (Em massa)'),
      (data, err) => {
        done++;
        if (!err && data?.ok) { ok++; sucessos.push(nc); } else fail++;
        if (done === checked.length) {
          // Marca local como repostas também
          const rep = getNCRepostas();
          const recs = getRecords();
          sucessos.forEach(nc => {
            const cartN = normalizeCartName(nc.carrinho);
            recs.forEach(r => {
              if (normalizeCartName(r.carrinho) === cartN &&
                  r.ferramentas?.[nc.ferramenta]?.status === 'nao_ok') {
                rep[ncKey(r.id, nc.ferramenta)] = { ts: new Date().toISOString(), source: 'massa', qtd: 0 };
              }
            });
          });
          saveNCRepostas(rep);
          // Tira da lista em memória as que realmente fecharam (antes só sumiam no sync seguinte,
          // dando a sensação de "resolvi e não sumiu"). As que falharam ficam na tela de propósito.
          sucessos.forEach(nc => {
            const cartN = normalizeCartName(nc.carrinho);
            _serverOpenNCs = _serverOpenNCs.filter(o =>
              !(normalizeCartName(o.carrinho) === cartN && o.ferramenta === nc.ferramenta));
          });
          renderNC();
          if (document.getElementById('panel-carrinhos')?.classList.contains('active')) renderCarrinhos();
          showAlert('nc-alert-box', fail ? 'yw' : 'gn',
            `${fail ? '⚠️' : '✅'} ${ok} resolvida(s) · ${fail} falha(s).`);
        }
      });
  });
}

function renderNC() {
  const filtMotivo = document.getElementById('nc-filt-motivo')?.value || '';

  // FONTE DA VERDADE: _serverOpenNCs (allOpenNCs do GAS). Gestor e encarregado
  // veem exatamente a mesma coisa porque ambos puxam do mesmo lugar.
  // Locais são usados só pra enriquecer (mecânico original, info de motivo).
  const localRecs = getRecords();
  // Escopo por base do supervisor: mapeia o carrinho da NC pra uma base via getCartBase
  // (cadastro OU inferida pelo prefixo MC/OC/SC/SM/CP). Antes filtrava só por carrinhos NO cadastro
  // local — NC de carrinho ainda não cadastrado (ou com base divergente) sumia pro supervisor
  // mas aparecia pro gestor. (fix)
  const ncsFonte = isSupervisor()
    ? _serverOpenNCs.filter(nc => viewableBases().includes(getCartBase(nc.carrinho)))
    : _serverOpenNCs;
  const ncs = ncsFonte.map(nc => {
    const cartN = normalizeCartName(nc.carrinho);
    // Procura registros locais que tem essa ferramenta marcada nao_ok pra esse carrinho
    const matches = localRecs
      .filter(r => normalizeCartName(r.carrinho) === cartN
                  && r.ferramentas?.[nc.ferramenta]?.status === 'nao_ok')
      .sort((a,b) => new Date(b.ts) - new Date(a.ts));
    const last = matches[0];
    return {
      carrinho: nc.carrinho,
      ferramenta: nc.ferramenta,
      motivo: nc.motivo || (last && last.ferramentas?.[nc.ferramenta]?.motivo) || 'nc',
      mecanico: nc.mecanico || (last && last.mecanico) || '',
      ts: nc.ts || (last && last.ts) || '',
      recId: last ? last.id : '',
      ocorrencias: matches.length || 1,
      reposta: false // tudo do _serverOpenNCs é, por definição, aberto
    };
  }).sort((a,b) => new Date(b.ts) - new Date(a.ts));

  const filtered = ncs.filter(nc => !filtMotivo || nc.motivo === filtMotivo);

  const abertas = ncs;
  const faltando = abertas.filter(n => n.motivo === 'faltando').length;
  const quebrado = abertas.filter(n => n.motivo === 'quebrado').length;
  document.getElementById('nc-stats').innerHTML = `
    <div class="stat-card"><div class="sc-label">NCs abertas</div><div class="sc-num sc-rd">${abertas.length}</div><div class="sc-sub">aguardam reposição</div></div>
    <div class="stat-card"><div class="sc-label">Faltando</div><div class="sc-num sc-yw">${faltando}</div><div class="sc-sub">ocorrências abertas</div></div>
    <div class="stat-card"><div class="sc-label">Quebrado</div><div class="sc-num sc-rd">${quebrado}</div><div class="sc-sub">ocorrências abertas</div></div>
    <div class="stat-card"><div class="sc-label">Sincronia</div><div class="sc-num sc-az" style="font-size:18px;">🟢 Live</div><div class="sc-sub">do servidor</div></div>
  `;

  const tbody = document.getElementById('nc-tbody');
  if (!tbody) return;
  tbody.innerHTML = filtered.length
    ? filtered.map(nc => {
        const base = getCartBase(nc.carrinho);
        const btn = `<button class="btn-repor" onclick="reporFerramenta('${nc.recId||''}', ${JSON.stringify(nc.ferramenta).replace(/"/g,'&quot;')}, '${nc.carrinho}', '${nc.motivo}')">↻ Repor</button>`;
        const motivoBadge = nc.motivo === 'faltando'
          ? '<span class="badge byw">Faltando</span>'
          : nc.motivo === 'quebrado'
            ? '<span class="badge brd">Quebrado</span>'
            : `<span class="badge">${nc.motivo}</span>`;
        const ocBadge = nc.ocorrencias > 1
          ? `<span class="badge" style="background:var(--c2);color:var(--w2);border:1px solid var(--bd);margin-left:6px;" title="Aparece em ${nc.ocorrencias} registros locais">×${nc.ocorrencias}</span>`
          : '';
        return `<tr>
          <td>${nc.ferramenta}${ocBadge}</td>
          <td>${motivoBadge}</td>
          <td><strong>${normalizeCartName(nc.carrinho)}</strong> <span style="color:var(--gr);font-size:11px;">· ${base}</span></td>
          <td>${nc.mecanico||'-'}</td>
          <td style="color:var(--gr);white-space:nowrap;">${fmtDateFull(nc.ts)}</td>
          <td style="text-align:right;">${btn}</td>
        </tr>`;
      }).join('')
    : `<tr class="empty-row"><td colspan="6">Nenhuma não-conformidade encontrada.</td></tr>`;

  document.getElementById('nc-footer').textContent = `${filtered.length} NC(s) abertas no servidor`;
}

// Sobrescreve thead da NC pra incluir coluna Ações
function ensureNCHeader() {
  const head = document.querySelector('#panel-nc thead tr');
  if (head && head.children.length < 7) {
    head.innerHTML = `
      <th>Ferramenta</th><th>Problema</th><th>Carrinho</th>
      <th>Mecânico</th><th>Turno</th><th>Data</th><th style="text-align:right;">Ação</th>`;
  }
}

// Botão Repor: dá baixa no estoque, marca NC como reposta, registra histórico
// Estado do modal
let _reporCtx = null;

function reporFerramenta(recId, ferramenta, carrinho, motivo) {
  const base = getCartBase(carrinho);
  const est = getEstoque();
  const disp = (est[base] && typeof est[base][ferramenta] === 'number') ? est[base][ferramenta] : 0;
  _reporCtx = { recId, ferramenta, carrinho, motivo, base, disp };
  document.getElementById('repor-cart-info').innerHTML =
    `<strong>${ferramenta}</strong> · Carrinho <strong>${carrinho}</strong> · Base ${base}`;
  document.querySelectorAll('input[name="repor-tipo"]').forEach(r => { r.checked = false; });
  document.getElementById('repor-qtd-wrap').style.display = 'none';
  document.getElementById('repor-qtd').value = '1';
  document.getElementById('repor-estoque-info').textContent = `Estoque atual nessa base: ${disp}`;
  document.getElementById('repor-obs').value = '';
  document.getElementById('repor-por').value = localStorage.getItem('vammo_gestor_nome') || '';
  document.getElementById('repor-alert').innerHTML = '';
  document.getElementById('modal-repor').classList.remove('hidden');
}

function closeReporModal() {
  document.getElementById('modal-repor').classList.add('hidden');
  _reporCtx = null;
}

function onTipoReporChange() {
  const tipo = document.querySelector('input[name="repor-tipo"]:checked')?.value;
  document.getElementById('repor-qtd-wrap').style.display = (tipo === 'reposicao') ? 'block' : 'none';
}

let _reporEmAndamento = false;
function confirmRepor() {
  if (_reporEmAndamento) return; // anti duplo-clique
  const ctx = _reporCtx;
  if (!ctx) return;
  const tipo = document.querySelector('input[name="repor-tipo"]:checked')?.value;
  if (!tipo) { showAlert('repor-alert', 'rd', '❌ Selecione o tipo de resolução.'); return; }
  const por = document.getElementById('repor-por').value.trim();
  if (!por) { showAlert('repor-alert', 'rd', '❌ Informe o seu nome em "Resolvido por".'); return; }
  localStorage.setItem('vammo_gestor_nome', por); // lembra pra próxima
  const obs = document.getElementById('repor-obs').value.trim();
  ctx.por = por;
  // trava o botão (visual + lógico) — libera só após callback do servidor
  _reporEmAndamento = true;
  const btn = document.getElementById('repor-confirmar-btn');
  if (btn) { btn.disabled = true; btn.style.opacity = '0.55'; btn.style.cursor = 'wait'; btn.textContent = '⏳ Processando...'; }

  function liberaBotao() {
    _reporEmAndamento = false;
    const b = document.getElementById('repor-confirmar-btn');
    if (b) { b.disabled = false; b.style.opacity = ''; b.style.cursor = ''; b.textContent = '↻ Confirmar'; }
  }
  if (tipo === 'reposicao') {
    const qtd = parseInt(document.getElementById('repor-qtd').value, 10);
    if (!qtd || qtd < 1) { showAlert('repor-alert', 'rd', '❌ Quantidade inválida.'); liberaBotao(); return; }
    if (qtd > ctx.disp) {
      if (!confirm(`⚠️ Estoque insuficiente (disponível: ${ctx.disp}, solicitado: ${qtd}).\nProsseguir mesmo assim? (estoque fica negativo)`)) { liberaBotao(); return; }
    }
    executaRepor(ctx, 'reposicao', qtd, obs);
  } else if (tipo === 'ajuste') {
    executaRepor(ctx, 'ajuste', 0, obs || 'Ajuste — mecânico marcou sem querer');
  }
}

function executaRepor(ctx, tipo, qtd, obs) {
  const { recId, ferramenta, carrinho, motivo, base } = ctx;
  const est = getEstoque();

  // 1) baixa no estoque APENAS se for reposição
  if (tipo === 'reposicao' && qtd > 0) {
    if (!est[base]) est[base] = {};
    if (typeof est[base][ferramenta] !== 'number') est[base][ferramenta] = 0;
    est[base][ferramenta] -= qtd;
    saveEstoque(est);
    const cfg0 = getConfig();
    if (cfg0.webhookUrl) {
      gasGet(cfg0.webhookUrl,
        'action=estoqueAdjust&base=' + encodeURIComponent(base) +
        '&ferramenta=' + encodeURIComponent(ferramenta) +
        '&delta=' + (-qtd),
        (data, err) => {
          if (err || !data?.ok) console.warn('estoqueAdjust GAS falhou:', err || data);
        });
    }
  }

  // 2) marca NC como reposta no local — TODOS os recIds que tem cart+ferramenta
  //    (uma única NC pode aparecer em N registros; resolver = fechar todas as ocorrências)
  const rep = getNCRepostas();
  const cartNorm = normalizeCartName(carrinho);
  const ts = new Date().toISOString();
  getRecords().forEach(r => {
    if (normalizeCartName(r.carrinho) !== cartNorm) return;
    const v = r.ferramentas?.[ferramenta];
    if (v && v.status === 'nao_ok') {
      rep[ncKey(r.id, ferramenta)] = { ts, qtd, obs, tipo };
    }
  });
  saveNCRepostas(rep);

  // 3) registra histórico (ajuste fica registrado com qtd=0)
  const baixaId = 'BX-' + Date.now().toString(36).toUpperCase();
  const baixas = getBaixas();
  baixas.unshift({
    id: baixaId,
    ts: new Date().toISOString(),
    base, carrinho, ferramenta, motivo, qtd, obs,
    tipo, // 'reposicao' ou 'ajuste'
    recId
  });
  saveBaixas(baixas);

  // Desfaz TUDO que os passos 1-3 fizeram de forma otimista. Antes o revert só recolocava a NC
  // em memória: a marca local continuava escondendo a NC no sync seguinte, o estoque ficava
  // debitado e a baixa lançada por uma reposição que o servidor nunca aceitou. (fix)
  function desfazerReporLocal() {
    const rep2 = getNCRepostas();
    getRecords().forEach(r => {
      if (normalizeCartName(r.carrinho) !== cartNorm) return;
      if (r.ferramentas?.[ferramenta]?.status === 'nao_ok') delete rep2[ncKey(r.id, ferramenta)];
    });
    saveNCRepostas(rep2);
    saveBaixas(getBaixas().filter(b => b.id !== baixaId));
    if (tipo === 'reposicao' && qtd > 0) {
      const est2 = getEstoque();
      if (!est2[base]) est2[base] = {};
      est2[base][ferramenta] = (Number(est2[base][ferramenta]) || 0) + qtd;
      saveEstoque(est2);
      const cfgR = getConfig();
      if (cfgR.webhookUrl) {
        gasGet(cfgR.webhookUrl,
          'action=estoqueAdjust&base=' + encodeURIComponent(base) +
          '&ferramenta=' + encodeURIComponent(ferramenta) +
          '&delta=' + qtd,
          (d, e) => { if (e || !d?.ok) console.warn('estorno de estoque falhou:', e || d); });
      }
    }
  }

  // 4) Notifica GAS pra marcar a NC como reposta no servidor
  //    (essencial pra o checkin não pré-carregar essa NC de novo)
  const cfg = getConfig();
  const tipoLabel = tipo === 'reposicao' ? 'Reposição' : 'Ajuste';
  if (!cfg.webhookUrl) {
    _reporEmAndamento = false;
    const btn0 = document.getElementById('repor-confirmar-btn');
    if (btn0) { btn0.disabled = false; btn0.style.opacity = ''; btn0.style.cursor = ''; btn0.textContent = '↻ Confirmar'; }
    closeReporModal();
    showAlert('cart-alert-box', 'yw',
      `⚠️ ${tipoLabel} local ok, mas SEM URL de servidor — a NC vai voltar pros mecânicos. Configure em ⚙️.`);
    renderNC(); renderEstoque();
    if (document.getElementById('panel-carrinhos')?.classList.contains('active')) renderCarrinhos();
    return;
  }

  // UX OTIMISTA: fecha modal imediatamente, atualiza UI, deixa o GAS rodar em background
  const porQuem = ctx.por || localStorage.getItem('vammo_gestor_nome') || 'gestor';
  // 1) Remove a NC localmente (otimista) — cartNorm já declarado acima
  _serverOpenNCs = _serverOpenNCs.filter(nc => !(normalizeCartName(nc.carrinho) === cartNorm && nc.ferramenta === ferramenta));
  // 2) Libera botão + fecha modal
  _reporEmAndamento = false;
  const btnEarly = document.getElementById('repor-confirmar-btn');
  if (btnEarly) { btnEarly.disabled = false; btnEarly.style.opacity = ''; btnEarly.style.cursor = ''; btnEarly.textContent = '↻ Confirmar'; }
  closeReporModal();
  // 3) Feedback imediato + UI refresh
  const msgOtim = tipo === 'reposicao'
    ? `✅ ${qtd}× ${ferramenta} reposto em ${base} · <span style="color:var(--gr);">⏳ confirmando no servidor...</span>`
    : `✅ NC de ${ferramenta} ajustada · <span style="color:var(--gr);">⏳ confirmando no servidor...</span>`;
  showAlert('cart-alert-box', 'gn', msgOtim);
  renderNC(); renderEstoque(); refreshDetailIfOpen();
  if (document.getElementById('panel-carrinhos')?.classList.contains('active')) renderCarrinhos();
  // 4) Em background: notifica GAS (com retry). Se falhar, mostra erro e reverte UI.
  reporNCnoGASComRetry(cfg.webhookUrl, carrinho, ferramenta, porQuem, tipo, 0, (sucesso, err) => {
    if (sucesso) {
      logAcao(tipo === 'reposicao' ? 'nc_reposicao' : 'nc_ajuste', `${carrinho} · ${ferramenta} · por ${porQuem}${tipo==='reposicao'?' · baixou '+qtd+' de '+base:''}`, base);
      return; // já estava marcado como sucesso na UI, nada a fazer
    }
    // Reverte de verdade: desfaz marca local / baixa / estoque, e recoloca a NC na lista
    desfazerReporLocal();
    _serverOpenNCs.push({ carrinho, ferramenta, motivo: motivo || 'nc', mecanico: '', ts: new Date().toISOString() });
    showAlert('cart-alert-box', 'rd',
      `❌ Servidor não confirmou ${ferramenta} (${carrinho}): ${err || 'sem resposta'}. Nada foi baixado do estoque. Tente novamente.`);
    renderNC(); renderEstoque(); refreshDetailIfOpen();
    if (document.getElementById('panel-carrinhos')?.classList.contains('active')) renderCarrinhos();
  });
}

// Retry até 3× se o GAS não confirmar. Backoff curto entre tentativas.
function reporNCnoGASComRetry(url, carrinho, ferramenta, por, tipo, tentativa, done) {
  const tipoTag = tipo === 'ajuste' ? ' (Ajuste)' : ' (Reposição)';
  gasGet(url,
    'action=reporNC&cart=' + encodeURIComponent(carrinho) +
    '&ferramenta=' + encodeURIComponent(ferramenta) +
    '&supervisor=' + encodeURIComponent(por + tipoTag),
    (data, err) => {
      if (!err && data?.ok) { done(true); return; }
      if (tentativa < 2) {
        setTimeout(() => reporNCnoGASComRetry(url, carrinho, ferramenta, por, tipo, tentativa + 1, done), 1000);
      } else {
        done(false, err || data?.error || 'sem resposta após 3 tentativas');
      }
    });
}

// ─── ESTOQUE ──────────────────────────────────────────────────────────────────
let _currentEstBaseTab = 'Mooca';
function setEstBaseTab(base) { _currentEstBaseTab = base; renderEstoque(); }

function renderEstoque() {
  // Loading inicial: enquanto não veio do servidor, mostra placeholder.
  // Evita que o user veja zeros default e depois pulem pros valores reais.
  if (!_estoqueSynced) {
    const statsEl = document.getElementById('est-stats');
    if (statsEl) statsEl.innerHTML = `<div class="stat-card" style="grid-column:1/-1;text-align:center;padding:24px;">
      <div style="font-size:14px;color:var(--gr);">⏳ Sincronizando estoque com servidor...</div>
    </div>`;
    const sectEl = document.getElementById('est-base-sections');
    if (sectEl) sectEl.innerHTML = `<div style="padding:40px;text-align:center;color:var(--gr);font-size:14px;">
      <div class="spinner" style="display:inline-block;width:28px;height:28px;border:3px solid var(--bd);border-top-color:var(--az);border-radius:50%;animation:spin 0.8s linear infinite;margin-bottom:10px;"></div>
      <div>Carregando estoque do servidor...</div>
    </div>`;
    return;
  }
  const est = getEstoque();
  const q = (document.getElementById('est-search')?.value || '').toLowerCase();
  const basesView = viewableEstoqueBases(); // supervisor: só a base dele
  // garante que a aba ativa é uma base visível (senão a seção fica escondida e o estoque "some")
  if (!basesView.includes(_currentEstBaseTab)) _currentEstBaseTab = basesView[0];
  const _comReg = cartsComRegistro(); // patrimônio: só carrinhos que já tiveram registro

  // Stats: totais por base + indicador de gasto financeiro
  const gastos = gastoPorBase();
  const statsEl = document.getElementById('est-stats');
  if (statsEl) {
    const baseCards = basesView.map(b => {
      const itens = Object.entries(est[b] || {});
      const totalQtd = itens.reduce((s,[,v]) => s + Math.max(0,v), 0);
      const valorTotal = itens.reduce((s,[t,v]) => s + Math.max(0,v) * getPreco(t), 0);
      const zerados = itens.filter(([,v]) => v === 0).length;
      const isReserva = (b === 'Estoque Mooca');
      const label = isReserva ? '📦 Reserva Mooca' : ('Base ' + b);
      const valorCarrinhos = isReserva ? 0 : valorFerramentasEmCarrinho(b, _comReg);
      const patrimonio = valorTotal + valorCarrinhos;
      const patrimLine = `<div class="sc-sub" style="margin-top:6px;color:var(--az);font-weight:700;">🏛️ Patrimônio: ${fmtMoney(patrimonio)}</div>`
        + (isReserva ? '' : `<div class="sc-sub" style="font-size:10px;opacity:.85;">${fmtMoney(valorCarrinhos)} em carrinhos + ${fmtMoney(valorTotal)} estoque</div>`);
      const gastoLine = isReserva ? '' : `<div class="sc-sub" style="margin-top:6px;color:var(--yw);">💸 Gasto reposições: ${fmtMoney(gastos[b]||0)}</div>`;
      return `<div class="stat-card" ${isReserva?'style="border-color:var(--w2);"':''}>
        <div class="sc-label">${label}</div>
        <div class="sc-num ${isReserva?'sc-w2':'sc-az'}">${totalQtd}</div>
        <div class="sc-sub">${fmtMoney(valorTotal)} em estoque · ${zerados} zerada(s)</div>
        ${patrimLine}
        ${gastoLine}
      </div>`;
    }).join('');
    const patrimonioTotal = basesView.reduce((s,b) => {
      const vEst = Object.entries(est[b]||{}).reduce((ss,[t,v]) => ss + Math.max(0,v)*getPreco(t), 0);
      const vCar = (b === 'Estoque Mooca') ? 0 : valorFerramentasEmCarrinho(b, _comReg);
      return s + vEst + vCar;
    }, 0);
    const totalCards = isSupervisor() ? '' :
      `<div class="stat-card" style="border-color:var(--az);">
        <div class="sc-label">🏛️ Patrimônio Total</div>
        <div class="sc-num sc-az">${fmtMoney(patrimonioTotal)}</div>
        <div class="sc-sub">carrinhos + estoque · todas as bases</div>
      </div>
      <div class="stat-card" style="border-color:var(--yw);">
        <div class="sc-label">💸 Gasto Total Reposições</div>
        <div class="sc-num sc-yw">${fmtMoney(gastos._total||0)}</div>
        <div class="sc-sub">soma de todas as bases</div>
      </div>`;
    statsEl.innerHTML = baseCards + totalCards;
  }

  const tabsEl = document.getElementById('est-base-tabs');
  const sectEl = document.getElementById('est-base-sections');
  if (!tabsEl || !sectEl) return;

  tabsEl.innerHTML = basesView.map(b => {
    const label = (b === 'Estoque Mooca') ? '📦 Estoque Mooca' : b;
    return `<button class="base-tab ${b===_currentEstBaseTab?'active':''}" onclick="setEstBaseTab('${b}')">${label}</button>`;
  }).join('');

  sectEl.innerHTML = basesView.map(b => {
    const baseEst = est[b] || {};
    const catsHtml = TOOLS_CATALOG.map(cat => {
      const items = cat.items.filter(t => !q || t.toLowerCase().includes(q));
      if (!items.length) return '';
      const rowsHtml = items.map(t => {
        const qtd = typeof baseEst[t] === 'number' ? baseEst[t] : 0;
        const cls = qtd === 0 ? 'qtd-zero' : qtd < 3 ? 'qtd-baixo' : 'qtd-ok';
        const tEsc = JSON.stringify(t).replace(/"/g,'&quot;');
        const pu = getPreco(t);
        const totLinha = qtd * pu;
        return `<div class="est-row ${cls}">
          <div class="er-name" title="${t}">${t}</div>
          <div class="er-qtd">${qtd}</div>
          <div class="er-price" title="Preço unitário">${pu ? fmtMoney(pu) : '<span style="color:var(--gr);">—</span>'}</div>
          <div class="er-total" title="Valor em estoque (qtd × preço unit)">${pu && qtd ? fmtMoney(totLinha) : '<span style="color:var(--gr);">—</span>'}</div>
          <button onclick="abrirTransferModal('${b}', ${tEsc})" title="Transferir pra outra base">↔</button>
        </div>`;
      }).join('');
      return `<div class="est-cat-block">
        <div class="est-cat-title">${cat.cat}<span class="est-cat-count">${items.length}</span></div>
        <div class="est-list">${rowsHtml}</div>
      </div>`;
    }).join('');
    return `<div class="base-section ${b===_currentEstBaseTab?'active':''}" data-base="${b}">${catsHtml || '<div style="color:var(--gr);font-size:13px;padding:8px 0;">Nenhuma ferramenta corresponde ao filtro.</div>'}</div>`;
  }).join('');

  renderBaixas();
}

// Otimista: atualiza local imediatamente, depois sincroniza com GAS.
// Se GAS falhar, faz rollback do local e mostra erro.
function ajustarEstoque(base, ferramenta, delta) {
  const est = getEstoque();
  if (!est[base]) est[base] = {};
  const cur = typeof est[base][ferramenta] === 'number' ? est[base][ferramenta] : 0;
  const novo = Math.max(0, cur + delta);
  est[base][ferramenta] = novo;
  saveEstoque(est);
  renderEstoque();
  // sincroniza com servidor
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  gasGet(cfg.webhookUrl,
    'action=estoqueAdjust&base=' + encodeURIComponent(base) +
    '&ferramenta=' + encodeURIComponent(ferramenta) +
    '&delta=' + (novo - cur),
    (data, err) => {
      if (err || !data?.ok) {
        // rollback
        const e2 = getEstoque(); if (!e2[base]) e2[base] = {};
        e2[base][ferramenta] = cur;
        saveEstoque(e2);
        renderEstoque();
        showAlert('est-alert-box','rd',`❌ Falha ao sincronizar com servidor — desfeito.`);
      }
    });
}

function ajustarEstoquePrompt(base, ferramenta) {
  const est = getEstoque();
  const cur = (est[base] && typeof est[base][ferramenta] === 'number') ? est[base][ferramenta] : 0;
  const v = prompt(`Quantidade em estoque de "${ferramenta}" na base ${base}:`, String(cur));
  if (v === null) return;
  const n = parseInt(v, 10);
  if (isNaN(n) || n < 0) { showAlert('est-alert-box','rd','❌ Valor inválido.'); return; }
  if (!est[base]) est[base] = {};
  est[base][ferramenta] = n;
  saveEstoque(est);
  renderEstoque();
  // sincroniza
  const cfg = getConfig();
  if (!cfg.webhookUrl) {
    showAlert('est-alert-box','yw',`⚠️ ${ferramenta}: ${n} un. em ${base}. (Sem servidor configurado — só local!)`);
    return;
  }
  showAlert('est-alert-box','az','⏳ Sincronizando...');
  gasGet(cfg.webhookUrl,
    'action=estoqueSet&base=' + encodeURIComponent(base) +
    '&ferramenta=' + encodeURIComponent(ferramenta) +
    '&qtd=' + n,
    (data, err) => {
      if (err || !data?.ok) {
        // rollback
        const e2 = getEstoque(); if (!e2[base]) e2[base] = {};
        e2[base][ferramenta] = cur;
        saveEstoque(e2);
        renderEstoque();
        showAlert('est-alert-box','rd',`❌ Falha ao sincronizar — desfeito.`);
      } else {
        showAlert('est-alert-box','gn',`✅ ${ferramenta}: ${n} un. em ${base}. Sincronizado.`);
      }
    });
}

// Flags de sync — render espera o servidor confirmar antes de mostrar números
let _estoqueSynced = false;
let _estoqueSyncing = false;

let _estoqueLastErr = null;
let _estoqueSig = null, _precosSig = null; // só re-renderiza quando os dados mudam
function syncEstoqueFromGAS(attempt) {
  attempt = attempt || 1;
  const cfg = getConfig();
  if (!cfg.webhookUrl) { _estoqueSynced = true; _estoqueLastErr = 'Sem URL de servidor configurada'; return; }
  _estoqueSyncing = true;
  // só mostra estado "sincronizando" no 1º carregamento (evita repaint a cada 30s)
  if (!_estoqueSynced && document.getElementById('panel-estoque')?.classList.contains('active')) renderEstoque();
  gasGet(cfg.webhookUrl, 'action=estoqueGet', (data, err) => {
    _estoqueSyncing = false;
    if (err || !data?.estoque) {
      _estoqueLastErr = err || 'Servidor não retornou estoque';
      if (attempt < 3) {
        setTimeout(() => syncEstoqueFromGAS(attempt + 1), 1500 * attempt);
        return;
      }
      _estoqueSynced = true;
      if (document.getElementById('panel-estoque')?.classList.contains('active')) renderEstoque();
    if (document.getElementById('panel-dashboard')?.classList.contains('active')) renderDashboard();
      const alertEl = document.getElementById('est-alert-box');
      if (alertEl) showAlert('est-alert-box','rd',`❌ Não consegui sincronizar estoque (${_estoqueLastErr}). Tentando de novo a cada 30s.`);
      return;
    }
    _estoqueLastErr = null;
    const est = defaultEstoque();
    Object.keys(data.estoque).forEach(b => {
      Object.keys(data.estoque[b]).forEach(f => {
        if (!est[b]) est[b] = {};
        est[b][f] = data.estoque[b][f];
      });
    });
    saveEstoque(est);
    _estoqueSynced = true;
    const _sig = JSON.stringify(est);
    if (_sig !== _estoqueSig) {
      _estoqueSig = _sig;
      if (document.getElementById('panel-estoque')?.classList.contains('active')) renderEstoque();
      if (document.getElementById('panel-dashboard')?.classList.contains('active')) renderDashboard();
    }
  });
  syncPrecosFromGAS();
}

// ─── PEDIDO (entrada de estoque) ─────────────────────────────────────────
function abrirPedidoModal() {
  document.getElementById('pedido-base').value = _currentEstBaseTab || 'Mooca';
  document.getElementById('pedido-comprovante').value = '';
  document.getElementById('pedido-por').value = '';
  document.getElementById('pedido-obs').value = '';
  document.getElementById('pedido-alert').innerHTML = '';
  renderPedidoItems();
  document.getElementById('modal-pedido').classList.remove('hidden');
  // garante preços frescos do servidor (re-renderiza ao chegar)
  syncPrecosFromGAS();
}
function closePedidoModal() { document.getElementById('modal-pedido').classList.add('hidden'); }

function renderPedidoItems() {
  const wrap = document.getElementById('pedido-items');
  if (!wrap) return;
  wrap.innerHTML = TOOLS_CATALOG.map(cat => `
    <div style="font-family:'Barlow Condensed',sans-serif;font-size:11px;font-weight:800;color:var(--gr);letter-spacing:2px;text-transform:uppercase;margin:10px 0 4px;">${cat.cat}</div>
    ${cat.items.map(t => {
      const preco = getPreco(t);
      const tEsc = t.replace(/"/g,'&quot;');
      return `<div style="display:grid;grid-template-columns:1fr 70px 80px;gap:8px;align-items:center;padding:5px 8px;border-radius:5px;">
        <div style="font-size:12.5px;">${t}<span style="color:var(--gr);font-size:11px;margin-left:6px;">${preco?fmtMoney(preco):'—'}</span></div>
        <input type="number" min="0" value="0" data-ferr="${tEsc}" oninput="atualizarPedidoTotal()" style="padding:5px 8px;background:var(--c1);border:1px solid var(--bd);border-radius:5px;color:var(--wh);font-family:'Barlow Condensed',sans-serif;font-size:14px;font-weight:700;text-align:center;outline:none;">
        <span class="pedido-line-total" data-ferr="${tEsc}" style="font-size:11px;color:var(--gr);text-align:right;">—</span>
      </div>`;
    }).join('')}
  `).join('');
  atualizarPedidoTotal();
}

function atualizarPedidoTotal() {
  let totQ = 0, totV = 0;
  document.querySelectorAll('#pedido-items input[type="number"]').forEach(i => {
    const qtd = parseInt(i.value) || 0;
    const ferr = i.dataset.ferr;
    const v = qtd * getPreco(ferr);
    totQ += qtd; totV += v;
    const lineEl = document.querySelector(`.pedido-line-total[data-ferr="${ferr.replace(/"/g,'\\"')}"]`);
    if (lineEl) lineEl.textContent = qtd > 0 ? fmtMoney(v) : '—';
  });
  const t = document.getElementById('pedido-total');
  if (t) t.textContent = `Total: ${fmtMoney(totV)} · ${totQ} unidade${totQ!==1?'s':''}`;
}

let _pedidoEnviando = false;
function confirmarPedido() {
  if (_pedidoEnviando) return;
  const btn = document.querySelector('#modal-pedido button.btn-az');
  const base = document.getElementById('pedido-base').value;
  const comprovante = document.getElementById('pedido-comprovante').value.trim();
  const por = document.getElementById('pedido-por').value.trim();
  const obs = document.getElementById('pedido-obs').value.trim();
  if (!base) { showAlert('pedido-alert','rd','❌ Selecione a base.'); return; }
  if (!comprovante) { showAlert('pedido-alert','rd','❌ Informe o comprovante (nota fiscal, número, etc).'); return; }
  const itens = [];
  document.querySelectorAll('#pedido-items input[type="number"]').forEach(i => {
    const qtd = parseInt(i.value) || 0;
    if (qtd > 0) itens.push({ ferramenta: i.dataset.ferr, qtd });
  });
  if (!itens.length) { showAlert('pedido-alert','yw','⚠ Nenhuma quantidade informada.'); return; }
  const cfg = getConfig();
  if (!cfg.webhookUrl) { showAlert('pedido-alert','rd','❌ Servidor não configurado.'); return; }
  _pedidoEnviando = true;
  if (btn) { btn.disabled = true; btn.style.opacity = '0.5'; btn.style.cursor = 'wait'; btn.textContent = '⏳ Registrando...'; }
  const idemp = 'p_' + Date.now() + '_' + Math.floor(Math.random()*1e6);
  showAlert('pedido-alert','az','⏳ Registrando... (não clique de novo, GAS pode demorar até 15s)');
  gasGet(cfg.webhookUrl,
    'action=pedidoAdd&base=' + encodeURIComponent(base) +
    '&itens=' + encodeURIComponent(JSON.stringify(itens)) +
    '&comprovante=' + encodeURIComponent(comprovante) +
    '&por=' + encodeURIComponent(por || 'gestor') +
    '&obs=' + encodeURIComponent(obs) +
    '&idemp=' + encodeURIComponent(idemp),
    (data, err) => {
      _pedidoEnviando = false;
      if (btn) { btn.disabled = false; btn.style.opacity = ''; btn.style.cursor = ''; btn.textContent = '📦 Registrar Pedido'; }
      if (err || !data?.ok) { showAlert('pedido-alert','rd','❌ ' + (err || data?.error || 'falha')); return; }
      if (data.dedup) { showAlert('pedido-alert','yw','⚠ Pedido idêntico já registrado nos últimos 60s — ignorado.'); setTimeout(closePedidoModal, 2500); syncEstoqueFromGAS(); return; }
      closePedidoModal();
      showAlert('est-alert-box','gn',`✅ Pedido registrado: ${data.registrados} item(ns) adicionado(s) ao estoque ${base}.`);
      const itensStr = itens.map(i => `${i.ferramenta} x${i.qtd}`).join(', ');
      logAcao('pedido_add', `Pedido na base ${base}: ${itensStr} · comp: ${comprovante}`, base);
      syncEstoqueFromGAS();
    });
}

// ─── INVENTÁRIO ──────────────────────────────────────────────────────────
function abrirInventarioModal() {
  if (isSupervisor()) {
    const sel = document.getElementById('invent-base');
    if (sel) sel.innerHTML = viewableEstoqueBases().map(b => `<option value="${b}">${b === 'Estoque Mooca' ? '📦 Estoque Mooca (reserva)' : b}</option>`).join('');
  }
  document.getElementById('invent-base').value = _currentEstBaseTab || (isSupervisor() ? _SUPERVISOR_BASE : 'Mooca');
  document.getElementById('invent-por').value = '';
  document.getElementById('invent-alert').innerHTML = '';
  renderInventarioItems();
  document.getElementById('modal-inventario').classList.remove('hidden');
}
function closeInventarioModal() { document.getElementById('modal-inventario').classList.add('hidden'); }

function renderInventarioItems() {
  const base = document.getElementById('invent-base').value;
  const est = getEstoque();
  const baseEst = est[base] || {};
  const wrap = document.getElementById('invent-items');
  if (!wrap) return;
  wrap.innerHTML = TOOLS_CATALOG.map(cat => `
    <div style="font-family:'Barlow Condensed',sans-serif;font-size:11px;font-weight:800;color:var(--gr);letter-spacing:2px;text-transform:uppercase;margin:10px 0 4px;">${cat.cat}</div>
    ${cat.items.map(t => {
      const sistema = baseEst[t] || 0;
      const tEsc = t.replace(/"/g,'&quot;');
      return `<div style="display:grid;grid-template-columns:1fr 50px 70px 1fr;gap:8px;align-items:center;padding:5px 8px;">
        <div style="font-size:12.5px;">${t}</div>
        <span style="font-size:12px;color:var(--w2);text-align:center;background:var(--c1);padding:4px;border-radius:5px;" title="Quantidade no sistema">${sistema}</span>
        <input type="number" min="0" value="${sistema}" data-ferr="${tEsc}" data-sistema="${sistema}" oninput="atualizarInventarioRow(this)" placeholder="Físico" style="padding:5px 8px;background:var(--c1);border:1px solid var(--bd);border-radius:5px;color:var(--wh);font-family:'Barlow Condensed',sans-serif;font-size:14px;font-weight:700;text-align:center;outline:none;">
        <input type="text" placeholder="Motivo (só se diferente)" data-motivo-ferr="${tEsc}" disabled style="padding:5px 8px;background:var(--c2);border:1px solid var(--bd);border-radius:5px;color:var(--w2);font-size:12px;outline:none;">
      </div>`;
    }).join('')}
  `).join('');
  atualizarInventarioResumo();
}

function atualizarInventarioRow(input) {
  const ferr = input.dataset.ferr;
  const sistema = parseInt(input.dataset.sistema) || 0;
  const fisico = parseInt(input.value) || 0;
  const diff = fisico - sistema;
  const motivoEl = document.querySelector(`input[data-motivo-ferr="${ferr.replace(/"/g,'\\"')}"]`);
  if (motivoEl) {
    if (diff !== 0) {
      motivoEl.disabled = false;
      motivoEl.style.background = 'var(--c1)';
      motivoEl.style.color = 'var(--wh)';
      motivoEl.placeholder = diff > 0 ? `+${diff} a mais — motivo?` : `${diff} a menos — motivo?`;
    } else {
      motivoEl.disabled = true;
      motivoEl.value = '';
      motivoEl.style.background = 'var(--c2)';
      motivoEl.style.color = 'var(--w2)';
    }
  }
  atualizarInventarioResumo();
}

function atualizarInventarioResumo() {
  let conferidos = 0, divergentes = 0, ajustePositivo = 0, ajusteNegativo = 0;
  document.querySelectorAll('#invent-items input[type="number"]').forEach(i => {
    conferidos++;
    const sis = parseInt(i.dataset.sistema) || 0;
    const fis = parseInt(i.value) || 0;
    const d = fis - sis;
    if (d !== 0) {
      divergentes++;
      if (d > 0) ajustePositivo += d;
      else ajusteNegativo += d;
    }
  });
  const r = document.getElementById('invent-resumo');
  if (r) r.innerHTML = `${conferidos} item(ns) conferido(s) · <strong style="color:${divergentes?'var(--yw)':'var(--gn)'}">${divergentes} divergente(s)</strong>${divergentes ? ` · ${ajustePositivo>0?'+'+ajustePositivo:''}${ajusteNegativo<0?' '+ajusteNegativo:''} no total` : ''}`;
}

function confirmarInventario() {
  const base = document.getElementById('invent-base').value;
  const por = document.getElementById('invent-por').value.trim() || 'gestor';
  const itens = [];
  let semMotivo = 0;
  document.querySelectorAll('#invent-items input[type="number"]').forEach(i => {
    const ferr = i.dataset.ferr;
    const sistema = parseInt(i.dataset.sistema) || 0;
    const fisica = parseInt(i.value) || 0;
    const motivoEl = document.querySelector(`input[data-motivo-ferr="${ferr.replace(/"/g,'\\"')}"]`);
    const motivo = motivoEl ? motivoEl.value.trim() : '';
    if (fisica !== sistema && !motivo) semMotivo++;
    itens.push({ ferramenta: ferr, qtd_fisica: fisica, motivo });
  });
  if (semMotivo > 0) {
    showAlert('invent-alert','rd', `❌ ${semMotivo} divergência(s) sem motivo. Preencha todos.`);
    return;
  }
  const cfg = getConfig();
  if (!cfg.webhookUrl) { showAlert('invent-alert','rd','❌ Servidor não configurado.'); return; }
  showAlert('invent-alert','az','⏳ Registrando inventário...');
  gasGet(cfg.webhookUrl,
    'action=inventarioRegistrar&base=' + encodeURIComponent(base) +
    '&itens=' + encodeURIComponent(JSON.stringify(itens)) +
    '&por=' + encodeURIComponent(por),
    (data, err) => {
      if (err || !data?.ok) { showAlert('invent-alert','rd','❌ ' + (err || data?.error || 'falha')); return; }
      closeInventarioModal();
      showAlert('est-alert-box','gn',
        `✅ Inventário registrado: ${data.registrados} item(ns) conferido(s), ${data.ajustados} ajuste(s) aplicado(s) ao estoque.`);
      syncEstoqueFromGAS();
    });
}

let _transferCtx = null;

function abrirTransferModal(baseOrigem, ferramenta) {
  _transferCtx = { ferramenta };
  document.getElementById('transfer-info').innerHTML =
    `<strong>${ferramenta}</strong> · Preço: ${getPreco(ferramenta) ? fmtMoney(getPreco(ferramenta)) : 'não definido'}`;
  document.getElementById('transfer-from').value = baseOrigem;
  // destino default: se origem for Mooca, sugere Estoque Mooca (e vice-versa); senão a primeira diferente
  let destDefault;
  if (baseOrigem === 'Mooca') destDefault = 'Estoque Mooca';
  else if (baseOrigem === 'Estoque Mooca') destDefault = 'Mooca';
  else destDefault = ESTOQUE_BASES.filter(b => b !== baseOrigem)[0];
  document.getElementById('transfer-to').value = destDefault;
  document.getElementById('transfer-qtd').value = '1';
  document.getElementById('transfer-obs').value = '';
  document.getElementById('transfer-alert').innerHTML = '';
  atualizaTransferEstoque();
  document.getElementById('modal-transfer').classList.remove('hidden');
}

function closeTransferModal() {
  document.getElementById('modal-transfer').classList.add('hidden');
  _transferCtx = null;
}

function atualizaTransferEstoque() {
  if (!_transferCtx) return;
  const from = document.getElementById('transfer-from').value;
  const to = document.getElementById('transfer-to').value;
  const est = getEstoque();
  const qF = (est[from] && est[from][_transferCtx.ferramenta]) || 0;
  const qT = (est[to] && est[to][_transferCtx.ferramenta]) || 0;
  const balFrom = document.getElementById('transfer-bal-from');
  const balTo = document.getElementById('transfer-bal-to');
  if (balFrom) balFrom.innerHTML = `${from}: ${qF} un.`;
  if (balTo) balTo.innerHTML = `${to}: ${qT} un.`;
  const qtd = Math.max(0, parseInt(document.getElementById('transfer-qtd').value, 10) || 0);
  const info = document.getElementById('transfer-saldo-info');
  if (info) {
    if (from === to) {
      info.innerHTML = '<span style="color:var(--yw);">⚠ Origem e destino são a mesma base.</span>';
    } else {
      info.innerHTML = `Após transferir <strong>${qtd}</strong>: ${from} fica com <strong>${Math.max(0, qF - qtd)}</strong> · <span style="color:var(--az);">${to} fica com <strong>${qT + qtd}</strong></span>`;
    }
  }
}

function confirmTransfer() {
  if (!_transferCtx) return;
  const from = document.getElementById('transfer-from').value;
  const to = document.getElementById('transfer-to').value;
  const qtd = parseInt(document.getElementById('transfer-qtd').value, 10);
  const obs = document.getElementById('transfer-obs').value.trim();
  const ferr = _transferCtx.ferramenta;

  if (from === to) { showAlert('transfer-alert','rd','❌ Origem e destino devem ser diferentes.'); return; }
  if (!qtd || qtd < 1) { showAlert('transfer-alert','rd','❌ Quantidade inválida.'); return; }
  const est = getEstoque();
  const saldoFrom = (est[from] && est[from][ferr]) || 0;
  if (qtd > saldoFrom) { showAlert('transfer-alert','rd',`❌ Saldo insuficiente em ${from}: tem ${saldoFrom}, precisa ${qtd}.`); return; }

  const cfg = getConfig();
  if (!cfg.webhookUrl) { showAlert('transfer-alert','rd','❌ Servidor não configurado.'); return; }

  showAlert('transfer-alert','az','⏳ Transferindo...');
  gasGet(cfg.webhookUrl,
    'action=estoqueTransfer' +
    '&from=' + encodeURIComponent(from) +
    '&to=' + encodeURIComponent(to) +
    '&ferramenta=' + encodeURIComponent(ferr) +
    '&qtd=' + qtd +
    '&obs=' + encodeURIComponent(obs) +
    '&por=gestor',
    (data, err) => {
      if (err || !data?.ok) {
        showAlert('transfer-alert','rd','❌ ' + (err || data?.error || 'falha'));
        return;
      }
      // Atualiza local
      if (!est[from]) est[from] = {};
      if (!est[to]) est[to] = {};
      est[from][ferr] = data.novo_from;
      est[to][ferr] = data.novo_to;
      saveEstoque(est);
      closeTransferModal();
      renderEstoque();
      showAlert('est-alert-box','gn',
        `✅ Transferido ${qtd}× ${ferr}: ${from} (${data.novo_from}) → ${to} (${data.novo_to}).`);
      logAcao('estoque_transfer', `${qtd}× ${ferr} de ${from} → ${to}${obs?' · '+obs:''}`, from);
    });
}

function syncPrecosFromGAS(cb) {
  const cfg = getConfig();
  if (!cfg.webhookUrl) { if (cb) cb(); return; }
  gasGet(cfg.webhookUrl, 'action=precosGet', (data, err) => {
    let _changed = false;
    if (!err && data?.precos) {
      savePrecos(data.precos);
      const s = JSON.stringify(data.precos);
      if (s !== _precosSig) { _precosSig = s; _changed = true; }
    }
    if (_changed) {
      if (document.getElementById('panel-estoque')?.classList.contains('active')) renderEstoque();
      if (document.getElementById('panel-dashboard')?.classList.contains('active')) renderDashboard();
      if (document.getElementById('modal-pedido') && !document.getElementById('modal-pedido').classList.contains('hidden')) renderPedidoItems();
    }
    if (cb) cb();
  });
}

function setPrecoFerramenta(ferramenta) {
  const atual = getPreco(ferramenta);
  const v = prompt(`Preço unitário de "${ferramenta}" (R$):\nDeixa em branco pra remover.`, atual ? String(atual).replace('.', ',') : '');
  if (v === null) return;
  const num = parseFloat(String(v).replace(',', '.'));
  if (isNaN(num) || num < 0) { showAlert('est-alert-box','rd','❌ Valor inválido.'); return; }
  const p = getPrecos();
  p[ferramenta] = num;
  savePrecos(p);
  renderEstoque();
  // Sincroniza com GAS
  const cfg = getConfig();
  if (!cfg.webhookUrl) {
    showAlert('est-alert-box','yw',`⚠ ${ferramenta}: ${fmtMoney(num)} (só local — configure URL pra sincronizar).`);
    return;
  }
  showAlert('est-alert-box','az','⏳ Sincronizando preço...');
  gasGet(cfg.webhookUrl,
    'action=precoSet&ferramenta=' + encodeURIComponent(ferramenta) + '&preco=' + num,
    (data, err) => {
      if (err || !data?.ok) {
        showAlert('est-alert-box','rd','❌ Falha ao sincronizar preço.');
      } else {
        showAlert('est-alert-box','gn',`✅ ${ferramenta}: ${fmtMoney(num)} sincronizado.`);
      }
    });
}

// Timestamp do "game começou" — gasto só conta baixas depois disso
function getGameStartTs() { return localStorage.getItem('vammo_game_start_ts') || ''; }
function saveGameStartTs(ts) { localStorage.setItem('vammo_game_start_ts', ts); }

function syncGameStartFromGAS() {
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  gasGet(cfg.webhookUrl, 'action=gameStartGet', (data, err) => {
    if (err || !data || data.gameStartTs == null) return;
    const remote = data.gameStartTs;
    const local = getGameStartTs();
    if (remote && remote !== local) {
      saveGameStartTs(remote);
      if (document.getElementById('panel-estoque')?.classList.contains('active')) renderEstoque();
    if (document.getElementById('panel-dashboard')?.classList.contains('active')) renderDashboard();
    }
  });
}

// ─── Períodos (auto-reset diário/semanal/mensal) ─────────────────────────
function startOfDay(d) { const x = new Date(d); x.setHours(0,0,0,0); return x; }
function startOfWeek(d) {
  const x = startOfDay(d);
  const day = x.getDay(); // 0=dom, 1=seg, ..., 6=sáb
  const diff = day === 0 ? -6 : 1 - day; // segunda-feira como início
  x.setDate(x.getDate() + diff);
  return x;
}
function startOfMonth(d) { const x = startOfDay(d); x.setDate(1); return x; }

// Gasto em qualquer intervalo [start, end). Sempre respeita gameStartTs como floor.
function gastoNoPeriodo(startTs, endTs) {
  const game = getGameStartTs();
  const startMs = startTs ? new Date(startTs).getTime() : 0;
  const endMs = endTs ? new Date(endTs).getTime() : Infinity;
  const gameMs = game ? new Date(game).getTime() : 0;
  let total = 0;
  const seen = new Set();
  const add = (b) => {
    if (!b || b.tipo === 'ajuste') return;
    if (b.estornada || b._estornada) return;
    const ts = new Date(b.ts).getTime();
    if (ts < gameMs || ts < startMs || ts >= endMs) return;
    const key = b.recId ? (b.recId + '|' + b.ferramenta)
                        : (b.base + '|' + b.ferramenta + '|' + b.carrinho + '|' + (b.ts||'').slice(0,16));
    if (seen.has(key)) return;
    seen.add(key);
    total += (Number(b.qtd) || 1) * getPreco(b.ferramenta);
  };
  _serverBaixas.forEach(add); // só servidor (sem baixas locais que inflavam)
  return total;
}

// Calcula gasto total de reposições por base (compat com código antigo)
// Cache de baixas vindas do servidor (todas as reposições, qualquer dispositivo)
// Persiste em localStorage pra sobreviver reload sem esperar GAS
let _serverBaixas = (function() {
  try {
    const raw = JSON.parse(localStorage.getItem('vammo_server_baixas_cache') || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
})();
let _syncingBaixas = false;
function syncBaixasFromGAS(retry) {
  retry = retry || 0;
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  if (_syncingBaixas) return; // evita chamadas concorrentes
  _syncingBaixas = true;
  gasGet(cfg.webhookUrl, 'action=ncsResolvidasGet', (data, err) => {
    _syncingBaixas = false;
    if (err || !data?.ncs) {
      // Retry com backoff curto até 3x
      if (retry < 2) {
        setTimeout(() => syncBaixasFromGAS(retry + 1), 1500 * (retry + 1));
      }
      return;
    }
    _serverBaixas = data.ncs.map(nc => {
      const por = String(nc.reposta_por||'');
      // Só conta como reposição (custo de estoque) quando foi REPOSIÇÃO de verdade.
      // "Resolvido pelo mecânico" / Ajuste / sem tag = não gastou → não entra no gasto.
      const isReposicao = /reposi/i.test(por);
      const cart = String(nc.carrinho||'').toUpperCase().replace(/\s+/g,'');
      const base = cart.startsWith('MC') ? 'Mooca' :
                   (cart.startsWith('OC') || cart.startsWith('0C')) ? 'Osasco' :
                   cart.startsWith('SM') ? 'São Mateus' :
                   cart.startsWith('CP') ? 'Campinas' :
                   cart.startsWith('SC') ? 'SBC' : '?';
      return {
        ts: nc.reposta_ts,
        base,
        carrinho: nc.carrinho,
        ferramenta: nc.ferramenta,
        recId: nc.recId || '',
        tipo: isReposicao ? 'reposicao' : 'ajuste',
        qtd: 1,
        por: por.replace(/\s*\((Reposição|Ajuste)\)\s*$/i, ''),
      };
    });
    if (Array.isArray(_serverEstornos) && _serverEstornos.length) {
      _serverEstornos.forEach(est => {
        const cand = _serverBaixas.find(b => b.base === est.base
          && b.ferramenta === est.ferramenta
          && b.tipo === 'reposicao'
          && !b._estornada);
        if (cand) { cand._estornada = true; }
      });
    }
    // Persiste em cache local pra próximo carregamento ter dados imediatos
    try { localStorage.setItem('vammo_server_baixas_cache', JSON.stringify(_serverBaixas)); } catch {}
    // Re-render APENAS na primeira carga (quando o gráfico ainda está vazio).
    // Não re-renderiza em syncs subsequentes pra evitar pisca.
    if (!_baixasSyncedOnce) {
      _baixasSyncedOnce = true;
      if (document.getElementById('panel-dashboard')?.classList.contains('active')) renderDashboard();
      if (document.getElementById('panel-estoque')?.classList.contains('active')) renderEstoque();
    }
  });
}
let _baixasSyncedOnce = false;

let _serverEstornos = [];
function syncEstornosFromGAS() {
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  gasGet(cfg.webhookUrl, 'action=logsGet&limit=2000', (data, err) => {
    if (err || !data?.logs) return;
    _serverEstornos = data.logs.filter(l => l.acao === 'estorno_reposicao').map(l => {
      // detalhes: "{carrinho} · {ferramenta} · +{qtd} em {base}..."
      const m = (l.detalhes || '').match(/^(.+?) · (.+?) · \+\d+ em (.+?)(\s·|$)/);
      return m ? { ts: l.ts, carrinho: m[1].trim(), ferramenta: m[2].trim(), base: m[3].trim() } : null;
    }).filter(Boolean);
  });
}

function gastoPorBase() {
  const game = getGameStartTs();
  const gameMs = game ? new Date(game).getTime() : 0;
  const out = { Mooca: 0, Osasco: 0, SBC: 0, 'São Mateus': 0, Campinas: 0, _total: 0 };
  // Dedup por recId+ferramenta (chave única da NC) — evita contar 2× quando havia
  // baixa local duplicada (bug da NC reaparecendo) ou local+servidor da mesma resolução.
  const seen = new Set();
  const add = (b) => {
    if (!b || b.tipo === 'ajuste') return;
    if (b.estornada || b._estornada) return;
    if (new Date(b.ts).getTime() < gameMs) return;
    const key = b.recId ? (b.recId + '|' + b.ferramenta)
                        : (b.base + '|' + b.ferramenta + '|' + b.carrinho + '|' + (b.ts||'').slice(0,16));
    if (seen.has(key)) return;
    seen.add(key);
    const v = (Number(b.qtd) || 1) * getPreco(b.ferramenta);
    if (out[b.base] != null) out[b.base] += v;
    out._total += v;
  };
  _serverBaixas.forEach(add);   // SÓ servidor: fonte da verdade, deduplicada por recId.
  return out;                   // (não soma baixas locais — inflavam com duplicatas do bug)
}

// Resumo dos 3 períodos
function gastosResumo() {
  const now = new Date();
  return {
    hoje: gastoNoPeriodo(startOfDay(now)),
    semana: gastoNoPeriodo(startOfWeek(now)),
    mes: gastoNoPeriodo(startOfMonth(now)),
  };
}

// Gasto por base num período (junta baixas locais + servidor)
function gastoPorBaseNoPeriodo(startTs, endTs) {
  const game = getGameStartTs();
  const startMs = startTs ? new Date(startTs).getTime() : 0;
  const endMs = endTs ? new Date(endTs).getTime() : Infinity;
  const gameMs = game ? new Date(game).getTime() : 0;
  const out = { VAMMO: 0, Mooca: 0, Osasco: 0, SBC: 0, 'São Mateus': 0, Campinas: 0 };
  const chaves = new Set();
  getBaixas().forEach(b => {
    if (b.tipo === 'ajuste') return;
    if (b.estornada) return;
    const ts = new Date(b.ts).getTime();
    if (ts < gameMs || ts < startMs || ts >= endMs) return;
    chaves.add(b.base + '|' + b.ferramenta + '|' + b.carrinho + '|' + (b.ts||'').slice(0,16));
    const v = (Number(b.qtd) || 0) * getPreco(b.ferramenta);
    if (out[b.base] != null) out[b.base] += v;
    out.VAMMO += v;
  });
  _serverBaixas.forEach(b => {
    if (b.tipo === 'ajuste') return;
    if (b._estornada) return;
    const ts = new Date(b.ts).getTime();
    if (ts < gameMs || ts < startMs || ts >= endMs) return;
    const k = b.base + '|' + b.ferramenta + '|' + b.carrinho + '|' + (b.ts||'').slice(0,16);
    if (chaves.has(k)) return;
    const v = (Number(b.qtd) || 1) * getPreco(b.ferramenta);
    if (out[b.base] != null) out[b.base] += v;
    out.VAMMO += v;
  });
  return out;
}

// NCs CRIADAS no período (distintas por cart+ferramenta, primeira aparição)
function ncsPorBaseNoPeriodo(startTs, endTs) {
  const recs = getRecords();
  const game = getGameStartTs();
  const startMs = startTs ? new Date(startTs).getTime() : 0;
  const endMs = endTs ? new Date(endTs).getTime() : Infinity;
  const gameMs = game ? new Date(game).getTime() : 0;
  // Pra cada (cart, ferramenta), pega o MENOR ts onde foi marcada nao_ok
  const primeiraOcorrencia = new Map();
  recs.forEach(r => {
    const cartN = normalizeCartName(r.carrinho);
    Object.entries(r.ferramentas || {}).forEach(([ferr, v]) => {
      if (!v || v.status !== 'nao_ok') return;
      const k = cartN + '|' + ferr;
      const ts = new Date(r.ts).getTime();
      const ex = primeiraOcorrencia.get(k);
      if (!ex || ts < ex.ts) primeiraOcorrencia.set(k, { ts, base: getCartBase(cartN) });
    });
  });
  const out = { VAMMO: 0, Mooca: 0, Osasco: 0, SBC: 0, 'São Mateus': 0, Campinas: 0 };
  primeiraOcorrencia.forEach(({ts, base}) => {
    if (ts < gameMs || ts < startMs || ts >= endMs) return;
    if (out[base] != null) out[base]++;
    out.VAMMO++;
  });
  return out;
}

// Series semanal pra o gráfico (últimas N semanas)
function metricasSemanasUltimas(n) {
  const now = new Date();
  const thisWeekStart = startOfWeek(now);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const start = new Date(thisWeekStart);
    start.setDate(start.getDate() - i * 7);
    const end = new Date(start); end.setDate(end.getDate() + 7);
    out.push({
      start, end,
      label: start.toLocaleDateString('pt-BR', { day:'2-digit', month:'2-digit' }),
      gasto: gastoNoPeriodo(start, end),
      ncs: ncsPorBaseNoPeriodo(start, end).VAMMO
    });
  }
  return out;
}

function zerarContadorGasto() {
  if (!confirm('🎮 Zerar contador de gasto?\n\nVai marcar AGORA como início do contador.\nBaixas anteriores ficam no histórico mas não contam mais no "Gasto Reposições".\n\nProsseguir?')) return;
  const ts = new Date().toISOString();
  saveGameStartTs(ts);
  renderEstoque();
  // Tenta gravar no servidor pra sincronizar com outros gestores
  const cfg = getConfig();
  if (cfg.webhookUrl) {
    gasGet(cfg.webhookUrl, 'action=gameReset', (data, err) => {
      if (err || !data?.ok) {
        showAlert('est-alert-box', 'yw',
          `🎮 Contador zerado LOCAL (${new Date(ts).toLocaleString('pt-BR')}). Servidor ainda não confirmou — outros gestores ainda verão valores antigos até o GAS atualizar.`);
      } else {
        showAlert('est-alert-box', 'gn',
          `🎮 Contador zerado pra TODOS! Início: ${new Date(ts).toLocaleString('pt-BR')}.`);
      }
    });
  } else {
    showAlert('est-alert-box', 'gn', `🎮 Contador zerado local. Início: ${new Date(ts).toLocaleString('pt-BR')}.`);
  }
}

function renderBaixas() {
  const baixas = getBaixas();
  const f = document.getElementById('baixa-filt-base')?.value || '';
  const list = f ? baixas.filter(b => b.base === f) : baixas;
  const tbody = document.getElementById('baixas-tbody');
  if (!tbody) return;
  tbody.innerHTML = list.length
    ? list.slice(0,200).map(b => {
        const tipo = b.tipo || (b.qtd > 0 ? 'reposicao' : 'ajuste');
        const estornada = !!b.estornada;
        const tipoTag = estornada
          ? '<span class="badge" style="background:rgba(120,120,120,.15);color:var(--gr);border:1px solid var(--gr);">↺ Estornada</span>'
          : tipo === 'reposicao'
            ? '<span class="badge baz" style="background:rgba(46,194,255,.15);color:var(--az);border:1px solid var(--az);">📦 Reposição</span>'
            : '<span class="badge" style="background:rgba(245,158,11,.12);color:var(--yw);border:1px solid var(--yw);">🛠 Ajuste</span>';
        const qtdCell = tipo === 'reposicao'
          ? `<span style="font-family:'Barlow Condensed',sans-serif;font-size:32px;font-weight:900;color:${estornada?'var(--gr)':'var(--az)'};${estornada?'text-decoration:line-through;':''}">${b.qtd}</span>`
          : `<span style="color:var(--gr);font-size:12px;">—</span>`;
        const obsCell = estornada
          ? `<span style="font-size:11px;color:var(--gr);">${b.obs||'-'} <span style="color:var(--yw);">· estornada ${b.estorno_ts?new Date(b.estorno_ts).toLocaleString('pt-BR'):''}${b.estorno_por?' · por '+b.estorno_por:''}${b.estorno_obs?' · '+b.estorno_obs:''}</span></span>`
          : `<span style="font-size:12px;color:var(--gr);">${b.obs||'-'}</span>`;
        const acaoCell = (tipo === 'reposicao' && !estornada)
          ? `<button class="btn-sm btn-outline" style="padding:5px 10px;font-size:10.5px;" onclick="abrirEstornoModal('${b.id}')" title="Mecânico devolveu / achou — repõe ao estoque e estorna o custo">↺ Devolver</button>`
          : `<span style="color:var(--gr);font-size:10px;">—</span>`;
        return `<tr style="${estornada?'opacity:0.55;':''}">
          <td style="color:var(--gr);white-space:nowrap;">${fmtDateFull(b.ts)}</td>
          <td>${b.base}</td>
          <td><strong>${b.carrinho}</strong></td>
          <td>${b.ferramenta}</td>
          <td>${tipoTag}</td>
          <td>${qtdCell}</td>
          <td>${obsCell}</td>
          <td>${acaoCell}</td>
        </tr>`;
      }).join('')
    : `<tr class="empty-row"><td colspan="8">Nenhuma baixa registrada${f?' nessa base':''}.</td></tr>`;
  document.getElementById('baixas-footer').textContent = `${list.length} baixa(s)${baixas.length!==list.length?` de ${baixas.length} total`:''}`;
}

// ─── ESTORNO DE REPOSIÇÃO (mecânico devolveu a ferramenta) ────────────────────
let _estornoCtx = null;
function abrirEstornoModal(baixaId) {
  const baixas = getBaixas();
  const b = baixas.find(x => x.id === baixaId);
  if (!b) { showAlert('est-alert-box','rd','❌ Baixa não encontrada.'); return; }
  if (b.estornada) { showAlert('est-alert-box','yw','⚠ Essa baixa já foi estornada.'); return; }
  _estornoCtx = b;
  const preco = getPreco(b.ferramenta);
  const valor = (Number(b.qtd)||0) * preco;
  document.getElementById('estorno-info').innerHTML =
    `<strong>${b.ferramenta}</strong> · ${b.qtd} un. baixada(s) em ${b.base} · Carrinho <strong>${b.carrinho}</strong><br>
    <span style="color:var(--gr);font-size:11.5px;">Em ${new Date(b.ts).toLocaleString('pt-BR')} · custo: ${fmtMoney(valor)}</span>`;
  document.getElementById('estorno-qtd').value = b.qtd;
  document.getElementById('estorno-qtd').max = b.qtd;
  document.getElementById('estorno-por').value = localStorage.getItem('vammo_gestor_nome') || '';
  document.getElementById('estorno-obs').value = '';
  document.getElementById('estorno-alert').innerHTML = '';
  document.getElementById('modal-estorno').classList.remove('hidden');
}
function closeEstornoModal() {
  document.getElementById('modal-estorno').classList.add('hidden');
  _estornoCtx = null;
}

let _estornoEmAndamento = false;
function confirmEstorno() {
  if (_estornoEmAndamento) return;
  const b = _estornoCtx;
  if (!b) return;
  const qtdDevolver = parseInt(document.getElementById('estorno-qtd').value, 10);
  if (!qtdDevolver || qtdDevolver < 1 || qtdDevolver > b.qtd) {
    showAlert('estorno-alert','rd', `❌ Quantidade inválida (entre 1 e ${b.qtd}).`); return;
  }
  const por = document.getElementById('estorno-por').value.trim();
  if (!por) { showAlert('estorno-alert','rd','❌ Informe seu nome.'); return; }
  localStorage.setItem('vammo_gestor_nome', por);
  const obs = document.getElementById('estorno-obs').value.trim();
  const cfg = getConfig();

  _estornoEmAndamento = true;
  const btn = document.getElementById('estorno-confirmar-btn');
  if (btn) { btn.disabled = true; btn.style.opacity = '0.55'; btn.style.cursor = 'wait'; btn.textContent = '⏳ Processando...'; }

  // 1) +qtd no estoque local
  const est = getEstoque();
  if (!est[b.base]) est[b.base] = {};
  est[b.base][b.ferramenta] = (Number(est[b.base][b.ferramenta])||0) + qtdDevolver;
  saveEstoque(est);

  // 2) marca/parcializa a baixa
  const baixas = getBaixas();
  const idx = baixas.findIndex(x => x.id === b.id);
  if (idx >= 0) {
    if (qtdDevolver === b.qtd) {
      // Estorno total
      baixas[idx].estornada = true;
      baixas[idx].estorno_ts = new Date().toISOString();
      baixas[idx].estorno_por = por;
      baixas[idx].estorno_obs = obs;
    } else {
      // Estorno parcial: reduz qtd da baixa original e cria uma nova entry de estorno
      baixas[idx].qtd = b.qtd - qtdDevolver;
      baixas.unshift({
        id: 'BX-' + Date.now().toString(36).toUpperCase(),
        ts: new Date().toISOString(),
        base: b.base, carrinho: b.carrinho, ferramenta: b.ferramenta,
        motivo: 'devolucao', qtd: qtdDevolver,
        obs: 'Estorno parcial: ' + (obs || 'mecânico devolveu'),
        tipo: 'reposicao', recId: '',
        estornada: true, estorno_ts: new Date().toISOString(),
        estorno_por: por, estorno_obs: obs,
        origem_baixa_id: b.id
      });
    }
    saveBaixas(baixas);
  }

  // 3) UI otimista: fecha modal, atualiza tudo
  _estornoEmAndamento = false;
  if (btn) { btn.disabled = false; btn.style.opacity = ''; btn.style.cursor = ''; btn.textContent = '↺ Confirmar Devolução'; }
  closeEstornoModal();
  showAlert('est-alert-box','gn',
    `✅ ${qtdDevolver}× ${b.ferramenta} devolvida ao estoque de ${b.base}. Custo estornado: ${fmtMoney(qtdDevolver * getPreco(b.ferramenta))}.`);
  renderEstoque();
  if (document.querySelector('#panel-dashboard')?.classList.contains('active')) renderDashboard();

  // 4) GAS adjust em background
  if (cfg.webhookUrl) {
    gasGet(cfg.webhookUrl,
      'action=estoqueAdjust&base=' + encodeURIComponent(b.base) +
      '&ferramenta=' + encodeURIComponent(b.ferramenta) +
      '&delta=' + qtdDevolver,
      (data, err) => {
        if (err || !data?.ok) console.warn('estorno estoqueAdjust falhou:', err || data);
        else logAcao('estorno_reposicao', `${b.carrinho} · ${b.ferramenta} · +${qtdDevolver} em ${b.base}${obs?' · '+obs:''}`, b.base);
      });
  }
}

// Exclui estornadas do cálculo de gasto (sobrescreve as duas funções abaixo)
const _origGastoPorBase = null;

function exportEstoqueCSV() {
  const est = getEstoque();
  const rows = [['Base','Categoria','Ferramenta','Quantidade']];
  BASES.forEach(b => {
    TOOLS_CATALOG.forEach(cat => {
      cat.items.forEach(t => {
        rows.push([b, cat.cat, t, est[b] && est[b][t] != null ? est[b][t] : 0]);
      });
    });
  });
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `vammo_estoque_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
}

function renderSupervisoresConfig() {
  const wrap = document.getElementById('cfg-supervisores');
  if (!wrap) return;
  const emails = getSupervisorEmails();
  wrap.innerHTML = BASES.map(b => {
    const list = emails[b] || [];
    return `<div style="background:var(--c2);border:1px solid var(--bd);border-radius:6px;padding:12px;margin-bottom:10px;">
      <div style="font-family:'Barlow Condensed',sans-serif;font-size:13px;font-weight:900;letter-spacing:1.5px;color:var(--az);margin-bottom:8px;">📍 BASE ${b.toUpperCase()}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;min-height:24px;">
        ${list.length ? list.map(e => `<span style="background:rgba(34,197,94,.12);border:1px solid var(--gn);color:var(--gn);padding:4px 8px;border-radius:5px;font-size:11.5px;font-family:monospace;">${e} <button onclick="removerSupervisor('${b}','${e.replace(/'/g,"\\'")}')" style="background:none;border:0;color:var(--rd);cursor:pointer;margin-left:4px;font-weight:900;">×</button></span>`).join('') : '<span style="color:var(--gr);font-size:11.5px;font-style:italic;">Nenhum supervisor cadastrado.</span>'}
      </div>
      <div style="display:flex;gap:6px;">
        <input type="email" id="sup-email-${b}" placeholder="nome.sobrenome@vammo.com" style="flex:1;padding:8px 10px;background:var(--c1);border:1px solid var(--bd);border-radius:5px;color:var(--wh);font-size:12px;">
        <button class="btn-sm btn-az" onclick="adicionarSupervisor('${b}')" style="padding:8px 14px;font-size:11px;">+ Adicionar</button>
      </div>
    </div>`;
  }).join('');
}
function adicionarSupervisor(base) {
  const inp = document.getElementById('sup-email-' + base);
  const email = (inp.value || '').trim().toLowerCase();
  if (!email.endsWith('@vammo.com')) { alert('❌ Apenas e-mails @vammo.com.'); return; }
  const emails = getSupervisorEmails();
  if (!emails[base]) emails[base] = [];
  if (emails[base].includes(email)) { alert('Já cadastrado.'); return; }
  // 1) local imediato
  emails[base].push(email);
  setSupervisorEmails(emails);
  inp.value = '';
  renderSupervisoresConfig();
  // 2) sync com GAS
  const cfg = getConfig();
  if (cfg.webhookUrl) {
    gasGet(cfg.webhookUrl, 'action=acessoAdd&base=' + encodeURIComponent(base) + '&email=' + encodeURIComponent(email) + '&por=' + encodeURIComponent((getStoredAuth()||{}).email||'gestor'), (d, err) => {
      if (err || !d?.ok) alert('⚠ Adicionado local mas falhou no servidor: ' + (err || d?.error));
      else { logAcao('acesso_add', `Supervisor ${email} adicionado à base ${base}`, base); }
    });
  }
}
function removerSupervisor(base, email) {
  if (!confirm(`Remover ${email} da base ${base}?`)) return;
  const emails = getSupervisorEmails();
  if (emails[base]) emails[base] = emails[base].filter(e => e !== email);
  setSupervisorEmails(emails);
  renderSupervisoresConfig();
  const cfg = getConfig();
  if (cfg.webhookUrl) {
    gasGet(cfg.webhookUrl, 'action=acessoRemove&base=' + encodeURIComponent(base) + '&email=' + encodeURIComponent(email), (d, err) => {
      if (err) alert('⚠ Removido local mas falhou no servidor: ' + err);
      else logAcao('acesso_remove', `Supervisor ${email} removido da base ${base}`, base);
    });
  }
}

function renderConfig() {
  const cfg = getConfig();
  const urlEl = document.getElementById('cfg-webhook');
  if (urlEl) urlEl.value = cfg.webhookUrl || '';
  renderSupervisoresConfig();

  // QR Code da URL para os celulares dos mecânicos
  const qrDiv = document.getElementById('cfg-qr');
  if (qrDiv) {
    if (cfg.webhookUrl) {
      qrDiv.innerHTML = '';
      new QRCode(qrDiv, { text: cfg.webhookUrl, width: 180, height: 180, colorDark: '#2EC2FF', colorLight: '#111111' });
    } else {
      qrDiv.innerHTML = '<div style="color:var(--gr);font-size:13px;padding:20px 0;">Salve a URL para gerar o QR Code</div>';
    }
  }

  const gasCode = `// ================================================
// VAMMO Cart · Google Apps Script v7
// ================================================
// 1. script.google.com → Novo projeto → cole aqui
// 2. Executar → inicializar (autoriza Drive+Sheets)
// 3. Implantar → Web App
//    Executar como: Eu mesmo
//    Acesso: Qualquer pessoa
// ================================================

var SHEET_ID_KEY = 'SHEET_ID';
var FOLDER_ID_KEY = 'FOLDER_ID';

function getSheet() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(SHEET_ID_KEY);
  if (id) { try { return SpreadsheetApp.openById(id); } catch(e) {} }
  var nova = SpreadsheetApp.create('VAMMO Carrinhos');
  props.setProperty(SHEET_ID_KEY, nova.getId());
  return nova;
}

function getFolder() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(FOLDER_ID_KEY);
  if (id) { try { return DriveApp.getFolderById(id); } catch(e) {} }
  var folder = DriveApp.createFolder('VAMMO Fotos');
  props.setProperty(FOLDER_ID_KEY, folder.getId());
  return folder;
}

function inicializar() { getSheet(); getFolder(); Logger.log('OK!'); }

function aba(nome, header) {
  var s = getSheet(), sh = s.getSheetByName(nome);
  if (sh) return sh;
  var n = s.insertSheet(nome);
  n.appendRow(header);
  return n;
}

function salvarFoto(base64, nome) {
  if (!base64 || typeof base64 !== 'string' || base64.indexOf('data:') !== 0) return null;
  try {
    var data = base64.replace(/^data:image\\/\\w+;base64,/, '');
    var bytes = Utilities.base64Decode(data);
    var blob = Utilities.newBlob(bytes, 'image/jpeg', nome);
    var file = getFolder().createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return 'https://drive.google.com/uc?id=' + file.getId();
  } catch(e) { return null; }
}

function salvar(data) {
  var id = data.id;
  var fotoSup = salvarFoto(data.fotos && data.fotos.sup, id + '_sup.jpg');
  var fotoInf = salvarFoto(data.fotos && data.fotos.inf, id + '_inf.jpg');
  var fotoElv = salvarFoto(data.fotos && data.fotos.elv, id + '_elv.jpg');

  var shR = aba('Registros', ['ID','Tipo','Carrinho','Turno','Mecanico','NC_Count','Timestamp','Foto_Sup','Foto_Inf','Foto_Elv']);
  var flatR = shR.getDataRange().getValues().flat().map(String);
  if (flatR.indexOf(String(id)) === -1) {
    shR.appendRow([id, data.tipo||'', data.carrinho||'', data.turno||'', data.mecanico||'', data.nc_count||0, data.ts||'', fotoSup||'', fotoInf||'', fotoElv||'']);
  }

  var shJ = aba('JSON_Completo', ['ID','JSON']);
  var flatJ = shJ.getDataRange().getValues().flat().map(String);
  if (flatJ.indexOf(String(id)) === -1) {
    var rec = { id:id, ts:data.ts, tipo:data.tipo, carrinho:data.carrinho, turno:data.turno, mecanico:data.mecanico,
      nc_count:data.nc_count||0, nc_list:data.nc_list||'',
      fotos:{ sup:fotoSup||(data.fotos&&!!data.fotos.sup), inf:fotoInf||(data.fotos&&!!data.fotos.inf), elv:fotoElv||(data.fotos&&!!data.fotos.elv) },
      assinatura:!!data.assinatura, ferramentas:data.ferramentas||{} };
    shJ.appendRow([id, JSON.stringify(rec)]);
  }

  var ncList = data.nc_list || '';
  if (!ncList && data.ferramentas) {
    var ncs = [];
    for (var k in data.ferramentas) {
      if (data.ferramentas[k].status === 'nao_ok') ncs.push(k + ':' + (data.ferramentas[k].motivo||'nc'));
    }
    ncList = ncs.join('|');
  }
  if (ncList) {
    var shNC = aba('Nao_Conformidades', ['Registro_ID','Ferramenta','Motivo','Carrinho','Mecanico','Turno','Timestamp']);
    var items = ncList.split('|');
    for (var n = 0; n < items.length; n++) {
      var parts = items[n].split(':');
      var ferr = decodeURIComponent(parts[0]||'');
      var motivo = parts[1]||'nc';
      if (ferr) shNC.appendRow([id, ferr, motivo, data.carrinho, data.mecanico, data.turno, data.ts]);
    }
  }
}

function doPost(e) {
  try {
    var raw = (e.postData && e.postData.contents) ? e.postData.contents : '';
    var data = JSON.parse(raw);
    salvar(data);
    return out({ success: true, id: data.id });
  } catch(err) { return out({ success: false, error: err.toString() }); }
}

function doGet(e) {
  var p = (e && e.parameter) ? e.parameter : {};
  var action = p.action || '', callback = p.callback || '';

  if (action === 'ping') return out({ ok: true, ts: new Date().toISOString() }, callback);

  if (action === 'post') {
    try {
      var id = p.id || '';
      if (!id) return out({ success: false, error: 'id ausente' }, callback);
      var data = { id:id, ts:p.ts, tipo:p.tipo, carrinho:p.carrinho, turno:p.turno, mecanico:p.mecanico,
        nc_count:parseInt(p.nc_count)||0, nc_list:p.nc_list||'',
        fotos:{ sup:false, inf:false, elv:false }, assinatura:p.assinatura==='1' };
      salvar(data);
      return out({ success: true, id: id }, callback);
    } catch(err) { return out({ success: false, error: err.toString() }, callback); }
  }

  if (action === 'sync') {
    try {
      var shJ = getSheet().getSheetByName('JSON_Completo');
      if (!shJ) return out({ records: [] }, callback);
      var rows = shJ.getDataRange().getValues();
      var records = [];
      for (var i = 1; i < rows.length; i++) { try { records.push(JSON.parse(rows[i][1])); } catch(x) {} }
      return out({ records: records, ts: new Date().toISOString() }, callback);
    } catch(err) { return out({ records: [], error: err.toString() }, callback); }
  }

  return out({ ok: true }, callback);
}

function out(obj, callback) {
  var body = callback ? callback + '(' + JSON.stringify(obj) + ')' : JSON.stringify(obj);
  var mime = callback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON;
  return ContentService.createTextOutput(body).setMimeType(mime);
}`;

  const codeEl = document.getElementById('gas-code');
  if (codeEl) codeEl.textContent = gasCode;
  document._gasCode = gasCode;
}

function saveWebhook() {
  const url = document.getElementById('cfg-webhook').value.trim();
  const cfg = getConfig();
  cfg.webhookUrl = url;
  saveConfig(cfg);
  showAlert('config-alert', 'gn', url ? '✅ URL salva!' : '✅ URL removida.');
  renderConfig(); // atualiza QR
}

function testWebhook() {
  const url = document.getElementById('cfg-webhook').value.trim();
  if (!url) { showAlert('config-alert', 'rd', '⚠ Insira uma URL primeiro.'); return; }
  showAlert('config-alert', 'az', '⏳ Testando...');
  fetch(url + '?action=ping')
    .then(r => r.json())
    .then(d => {
      if (d.ok) showAlert('config-alert', 'gn', '✅ Conexão OK!');
      else showAlert('config-alert', 'rd', '⚠ Erro na resposta.');
    })
    .catch(() => showAlert('config-alert', 'rd', '❌ Falha. Verifique URL e permissões.'));
}

// ─── SYNC ─────────────────────────────────────────────────────────────────────
let _syncTimer = null;

function log(msg) {
  const el = document.getElementById('sync-info');
  if (el) { el.textContent = msg; el.style.color = 'var(--w2)'; }
  console.log('[VAMMO]', msg);
}

// JSONP via <script src> — único método que funciona com GAS (sem CORS)
// Funciona em localhost:8080 e no Android. NÃO funciona em file://
let _gasSeq = 0;

// ⚠ NÃO colocar retry aqui. Em 12/08 eu adicionei retry + timeout de 45s nesta função nos três
// apps e derrubei os três, sempre do mesmo jeito: gasGet é transporte COMPARTILHADO, então
// toda chamada herdou a espera — inclusive as que seguram botão ou seguram render. Retry
// pertence ao call site, que sabe se pode esperar. Timeout de 30s (era 15s; o GAS legitimamente
// leva 27s+ às vezes) sem multiplicador. (fix)
function gasGet(url, params, callback) {
  const cbName = '_gas_' + Date.now() + '_' + (++_gasSeq);
  const script = document.createElement('script');
  let done = false;

  const timer = setTimeout(function() {
    if (!done) { done=true; cleanup(); callback(null, 'Timeout 30s — GAS não respondeu'); }
  }, 30000);

  window[cbName] = function(data) {
    if (!done) { done=true; cleanup(); callback(data, null); }
  };

  function cleanup() {
    clearTimeout(timer);
    delete window[cbName];
    if (script.parentNode) script.parentNode.removeChild(script);
  }

  script.onerror = function() {
    if (!done) { done=true; cleanup(); callback(null, 'Erro — URL inválida ou GAS não publicado'); }
  };

  script.src = url + '?' + params + '&callback=' + cbName;
  document.head.appendChild(script);
}

function diagnostico() {
  const url = document.getElementById('cfg-webhook')?.value.trim() || getConfig().webhookUrl;
  if (!url) { log('❌ URL não configurada.'); return; }
  log('🔍 Testando via JSONP...');
  gasGet(url, 'action=ping', (data, err) => {
    if (err) {
      log('❌ Erro: ' + err + '\n\nChecklist:\n1. A URL é a de IMPLANTAÇÃO (script.google.com/macros/s/...)?\n2. Implantar → Web App → Acesso: "Qualquer pessoa"?\n3. Após mudar código criou Nova Versão?\n4. Autorizou o script na 1ª implantação?');
      return;
    }
    if (data && data.ok) {
      log('✅ Ping OK! Testando sync...');
      gasGet(url, 'action=sync', (data2, err2) => {
        if (err2) { log('❌ Sync erro: ' + err2); return; }
        log('✅ Tudo funcionando!\n' + (data2.records?.length||0) + ' registro(s) no servidor.\n\nClique em 🔄 Sync para importar.');
      });
    } else {
      log('⚠️ Resposta inesperada: ' + JSON.stringify(data));
    }
  });
}

function diagnostico_OLD_REMOVIDO() { // substituído acima
  void 0;
}

let _syncInFlight = false;
function syncAgora() {
  if (_syncInFlight) return;
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  const statusEl = document.getElementById('sync-status');
  _syncInFlight = true;
  VammoUI.syncState('loading');
  // Janela incremental (30/10). Sem `desde` o servidor devolvia o histórico INTEIRO a cada 30 s
  // (12.955 registros, 25 MB); o localStorage só guarda ~2.300, então todo ciclo "achava" ~10.600
  // novos, regravava 5 MB várias vezes e redesenhava a tela — a aba Frota vivia travada. Agora pede
  // a partir de 3 dias antes do registro mais novo que já temos (pega envio atrasado e foto que chega
  // depois); sem histórico local, 30 dias (mais que isso nem cabe no localStorage).
  const desde = _syncDesde();
  gasGet(cfg.webhookUrl, 'action=sync&desde=' + desde, (data, err) => {
    _syncInFlight = false;
    if (err || !data || data.error || !Array.isArray(data.records)) {
      VammoUI.syncState('error');
      log('❌ ' + (err||'Sem resposta') + '\n\nUse 🔍 Diagnóstico para detalhes.');
      return;
    }
    const records = data.records || [];
    let existentes = getRecords();
    const byId = new Map(existentes.map(r => [r.id, r]));
    let adicionados = 0, atualizadosFotos = 0;
    records.forEach(rec => {
      if (!rec.id) return;
      const existing = byId.get(rec.id);
      if (!existing) {
        byId.set(rec.id, rec); adicionados++;
        return;
      }
      // Se o servidor já tem URL de foto e o local tinha false/null, atualiza só as fotos
      // (servidor é a fonte da verdade — uploads do Drive chegam depois do appendRow inicial)
      const sf = rec.fotos || {}, lf = existing.fotos || {};
      let mudou = false;
      ['sup','inf','elv'].forEach(k => {
        if (typeof sf[k] === 'string' && sf[k] && typeof lf[k] !== 'string') {
          if (!existing.fotos) existing.fotos = {};
          existing.fotos[k] = sf[k]; mudou = true;
        }
      });
      if (mudou) atualizadosFotos++;
    });
    existentes = Array.from(byId.values()).sort((a,b) => new Date(b.ts)-new Date(a.ts));
    saveRecords(existentes); // grava podando o histórico se estourar a quota do localStorage (fix)
    if (atualizadosFotos > 0) console.log('[VAMMO] fotos atualizadas em ' + atualizadosFotos + ' registro(s)');
    const hora = new Date().toLocaleTimeString('pt-BR');
    log('✅ ' + hora + ' — ' + (adicionados>0?'+'+adicionados+' novo(s)':'sem novidades') + ' · ' + records.length + ' desde ' + desde);
    VammoUI.syncState('ok');
    VammoUI.renderOverview();
    if (adicionados > 0 || atualizadosFotos > 0) {
      const active = document.querySelector('.panel.active')?.id?.replace('panel-', '');
      if (active) renderActivePanel();
      // The header reports synchronization without interrupting the operator.
    }
    // SEMPRE sincroniza NCs também (silenciosamente) — gestor sempre vê estado real
    syncNCsComServidor(true);
  });
}

function renderActivePanel() {
  const id = document.querySelector('.panel.active')?.id?.replace('panel-', '');
  const renderers = {
    dashboard: renderDashboard, carrinhos: renderCarrinhos, registros: renderRegistros,
    nc: renderNC, estoque: renderEstoque, perfis: renderPerfis, frota: renderFrota,
    colab: renderColab, links: renderLinks, logs: renderLogs, config: renderConfig
  };
  renderers[id]?.();
}

function _syncDesde() {
  // o ts vem do relógio do celular: um aparelho com data adiantada travaria a janela no futuro
  // e o gestor pararia de receber registros — horário à frente de agora não conta.
  const agora = Date.now();
  let maisNovo = 0;
  getRecords().forEach(r => { const t = Date.parse(r.ts); if (t > maisNovo && t <= agora) maisNovo = t; });
  const ref = maisNovo ? maisNovo - 3*864e5 : Date.now() - 30*864e5;
  return new Date(ref).toISOString().slice(0,10);
}

function iniciarAutoSync() {
  if (_syncTimer) clearInterval(_syncTimer);
  // presença (celular online via Headwind MDM) — independe do webhook de registros
  if (!_presTimer) {
    setTimeout(refreshPresence, 1500); _presTimer = setInterval(refreshPresence, 30000);
    setTimeout(refreshOsStatus, 2500); setInterval(refreshOsStatus, 60000); // em moto / ocioso
  }
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  setTimeout(syncAgora, 3000);
  _syncTimer = setInterval(syncAgora, 30000);
}





function copyGAS() {
  navigator.clipboard.writeText(document._gasCode || '')
    .then(() => showAlert('config-alert', 'gn', '✅ Código copiado!'))
    .catch(() => showAlert('config-alert', 'rd', '❌ Não foi possível copiar. Selecione manualmente.'));
}

// ─── Liberar digitacao manual de QR — POR CARRINHO, uso unico ────────────────
function fetchManualQrFlag() {
  const cfg = getConfig();
  // Popula o select de carrinhos (1x)
  const sel = document.getElementById('manualqr-cart');
  if (sel && sel.options.length === 0) {
    const carts = ((typeof getCarts === 'function' ? getCarts() : []) || [])
      .slice().sort((a,b) => String(a.nome||'').localeCompare(String(b.nome||'')));
    carts.forEach(c => {
      const o = document.createElement('option');
      o.value = c.nome;
      o.textContent = c.nome + (c.base ? ' · ' + c.base : '');
      sel.appendChild(o);
    });
  }
  if (!cfg.webhookUrl) { document.getElementById('manualqr-status').innerHTML = '<span style="color:var(--rd);">Configure a URL primeiro</span>'; return; }
  gasGet(cfg.webhookUrl, 'action=manualQrGet', (d, err) => {
    const el = document.getElementById('manualqr-status');
    if (!el) return;
    if (err || !d || !d.ok) { el.innerHTML = '<span style="color:var(--rd);">❌ Erro ao consultar</span>'; return; }
    const carts = Array.isArray(d.carts) ? d.carts : [];
    el.innerHTML = carts.length
      ? '🟢 Liberados agora (aguardando o mecânico usar): <strong>' + carts.join(', ') + '</strong>'
      : '<span style="color:var(--gn);">✅ Nenhuma liberação ativa — todos exigem scan (padrão).</span>';
  });
}
// Busca os carrinhos liberados agora e re-renderiza os cards (estado do botão).
function fetchManualGrants() {
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  gasGet(cfg.webhookUrl, 'action=manualQrGet', (d) => {
    _manualGrants = (d && d.ok && Array.isArray(d.carts)) ? d.carts : [];
    if (typeof renderCarrinhos === 'function') { try { renderCarrinhos(); } catch(e){} }
  });
}
// Libera digitação manual pra UM carrinho (uso único). Aceita o nome (card) ou usa o select (Config).
function liberarManualCart(cartArg) {
  const cfg = getConfig();
  if (!cfg.webhookUrl) { alert('Configure a URL do servidor primeiro'); return; }
  const sel = document.getElementById('manualqr-cart');
  const cart = cartArg || (sel ? sel.value : '');
  if (!cart) { alert('Selecione um carrinho'); return; }
  // Sem o "já está liberado" por estado local (ficava velho depois do uso/expiração e recusava
  // liberar de verdade); liberar de novo só renova no servidor. Trava o clique enquanto responde. (fix 13/11)
  if (_manualPend[cart]) return;
  const auth = (typeof getStoredAuth === 'function' ? getStoredAuth() : null) || {};
  const email = (auth.email || '').toLowerCase();
  if (!email) { alert('Você precisa estar logado'); return; }
  _manualPend[cart] = true;
  if (typeof renderCarrinhos === 'function') { try { renderCarrinhos(); } catch(e){} }
  gasGet(cfg.webhookUrl, 'action=manualQrSet&cart=' + encodeURIComponent(cart) + '&por=' + encodeURIComponent(email), (d, err) => {
    delete _manualPend[cart];
    if (err || !d || d.error) { if (typeof renderCarrinhos === 'function') { try { renderCarrinhos(); } catch(e){} } alert('Erro ao liberar: ' + ((d && d.error) || err || 'tente de novo')); return; }
    _manualGrants = (d && Array.isArray(d.carts)) ? d.carts : _manualGrants.concat([cart]);
    if (typeof renderCarrinhos === 'function') { try { renderCarrinhos(); } catch(e){} }
    if (typeof fetchManualQrFlag === 'function') fetchManualQrFlag();
  });
}

function clearRegistros() {
  if (!confirm('Limpar TODOS os registros locais? Esta ação não pode ser desfeita.')) return;
  localStorage.removeItem('vammo_registros');
  showAlert('config-alert', 'gn', '✅ Registros locais limpos.');
}

function clearAll() {
  if (!confirm('Limpar TODOS os dados locais (registros + configurações)?')) return;
  ['vammo_registros','vammo_config'].forEach(k => localStorage.removeItem(k));
  showAlert('config-alert', 'gn', '✅ Dados locais limpos.');
}

// Reset cirúrgico: SÓ as NCs (preserva check-ins/checkouts)
function resetNCsOnly() {
  if (!confirm('🧹 Limpar SÓ as NCs?\n\nAÇÃO:\n• Apaga aba "Não Conformidades" no Drive\n• Muda ferramentas marcadas "Não OK" para "OK" nos registros\n• Zera contagem de NCs por registro\n\nPRESERVA:\n• Check-ins/checkouts dos mecânicos\n• Quem está logado em qual carrinho\n• Tudo o mais\n\nProsseguir?')) return;

  // Local: só limpa as flags de NC reposta e baixas (não toca em registros)
  localStorage.removeItem('vammo_nc_repostas');
  localStorage.removeItem('vammo_baixas');

  const cfg = getConfig();
  if (!cfg.webhookUrl) {
    showAlert('config-alert', 'yw', '⚠️ Local limpo, mas URL do servidor não configurada.');
    refreshAll();
    return;
  }
  showAlert('config-alert', 'az', '⏳ Limpando NCs no servidor...');
  gasGet(cfg.webhookUrl, 'action=clearNCs&token=VAMMO_RESET_2026', (data, err) => {
    if (err) { showAlert('config-alert', 'rd', '❌ ' + err); refreshAll(); return; }
    if (data?.error) { showAlert('config-alert', 'rd', '❌ ' + data.error); refreshAll(); return; }
    const c = data?.cleared || {};
    showAlert('config-alert', 'gn',
      `✅ NCs limpas! ${c.Nao_Conformidades||0} entradas + ${c.ferramentas_marcadas||0} ferramentas resetadas. Check-ins preservados.`);
    // Re-puxa do servidor pra atualizar locais
    syncAgora();
    setTimeout(refreshAll, 1500);
  });
}

// Reset completo: limpa local de teste + chama GAS pra zerar planilha
function resetTestData() {
  if (!confirm('⚠ ATENÇÃO\n\nIsto vai APAGAR:\n• Registros de check-in/check-out (local + servidor)\n• NCs marcadas como repostas\n• Histórico de baixas\n• Planilha do Drive (3 abas)\n\nVAI MANTER:\n• Login Google dos mecânicos\n• Lista de colaboradores e supervisores\n• Carrinhos cadastrados por base\n• Estoque por base\n• Configurações (URL do servidor)\n\nProsseguir?')) return;
  if (!confirm('Tem certeza? Esta ação é IRREVERSÍVEL no servidor.')) return;

  // 1) Limpa local (mantém cadastros)
  ['vammo_registros','vammo_nc_repostas','vammo_baixas'].forEach(k => localStorage.removeItem(k));

  // 2) Chama GAS pra limpar planilha
  const cfg = getConfig();
  if (!cfg.webhookUrl) {
    showAlert('config-alert', 'yw', '⚠️ Local limpo, mas URL do servidor não configurada.');
    refreshAll();
    return;
  }
  showAlert('config-alert', 'az', '⏳ Limpando dados do servidor...');
  gasGet(cfg.webhookUrl, 'action=resetTest&token=VAMMO_RESET_2026', (data, err) => {
    if (err) {
      showAlert('config-alert', 'rd', '❌ Erro no servidor: ' + err + ' — local foi limpo.');
      refreshAll();
      return;
    }
    if (data?.error) {
      showAlert('config-alert', 'rd', '❌ ' + data.error);
      refreshAll();
      return;
    }
    const c = data?.cleared || {};
    showAlert('config-alert', 'gn',
      `✅ Reset completo! Servidor: ${c.Registros||0} registros, ${c.Nao_Conformidades||0} NCs, ${c.JSON_Completo||0} JSON. Local: zerado.`);
    refreshAll();
  });
}

// ─── FOTOS / LIGHTBOX ─────────────────────────────────────────────────────────
// Aceita: base64 dataURL, URL do Drive (uc?id= ou file/d/), null/false
function driveFileId(url) {
  const m1 = /[?&]id=([a-zA-Z0-9_-]{20,})/.exec(url || '');
  if (m1) return m1[1];
  const m2 = /\/file\/d\/([a-zA-Z0-9_-]{20,})/.exec(url || '');
  if (m2) return m2[1];
  return null;
}
// size = 'w400' (thumb) ou 'w1600' (ampliada)
function fotoSrc(val, size) {
  if (!val) return null;
  if (typeof val !== 'string') return null; // true/false legado → nada
  if (val.startsWith('data:')) return val;
  const fid = driveFileId(val);
  if (fid) return 'https://drive.google.com/thumbnail?id=' + fid + '&sz=' + (size || 'w400');
  return val; // outro tipo de URL — devolve cru
}
function fotoFullSrc(val) {
  if (!val || typeof val !== 'string') return null;
  if (val.startsWith('data:')) return val;
  const fid = driveFileId(val);
  if (fid) return 'https://drive.google.com/thumbnail?id=' + fid + '&sz=w2000';
  return val;
}
function fotoOpenInTab(val) {
  if (!val || typeof val !== 'string') return null;
  if (val.startsWith('data:')) return val;
  const fid = driveFileId(val);
  if (fid) return 'https://drive.google.com/file/d/' + fid + '/view';
  return val;
}

function fotoThumb(val, label) {
  const thumb = fotoSrc(val, 'w400');
  if (!thumb) {
    // legacy true (capturada mas sem URL/base64) ou null
    if (val === true) {
      return `<div class="photo-card"><div class="ph-empty" style="border-color:var(--gn);color:var(--gn);">✅<br>capturada<br><span style="color:var(--gr);font-size:10px;">sem preview</span></div><div class="ph-label">${label}</div></div>`;
    }
    return `<div class="photo-card"><div class="ph-empty">📷<br>sem imagem</div><div class="ph-label">${label}</div></div>`;
  }
  const fullEscaped = encodeURIComponent(JSON.stringify(val));
  const lblEscaped = encodeURIComponent(label);
  return `<div class="photo-card">
    <img class="ph-img" src="${thumb}" alt="${label}" loading="lazy"
      onclick="openLightbox(decodeURIComponent('${fullEscaped}'), decodeURIComponent('${lblEscaped}'))"
      onerror="this.outerHTML='<div class=&quot;ph-empty&quot; style=&quot;border-color:var(--yw);color:var(--yw);&quot;>⚠️<br>preview falhou<br><span style=&quot;color:var(--gr);font-size:10px;&quot;>clique abrir</span></div>'">
    <div class="ph-label">${label}</div>
  </div>`;
}

function openLightbox(rawVal, label) {
  const val = JSON.parse(rawVal);
  const big = fotoFullSrc(val);
  if (!big) return;
  const img = document.getElementById('lightbox-img');
  const cap = document.getElementById('lightbox-caption');
  const tab = document.getElementById('lightbox-open');
  if (img) img.src = big;
  if (cap) cap.textContent = label || '';
  if (tab) tab.href = fotoOpenInTab(val) || big;
  document.getElementById('lightbox').classList.add('open');
}
function closeLightbox() {
  document.getElementById('lightbox').classList.remove('open');
  const img = document.getElementById('lightbox-img');
  if (img) img.src = '';
}
// fecha com ESC
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById('lightbox')?.classList.contains('open')) closeLightbox();
});

// Mini histórico de check-ins/outs de um carrinho (últimos N)
function renderMiniHistoricoGestor(carrinho, max) {
  max = max || 4;
  const norm = normalizeCartName(carrinho);
  const recsDoCart = getRecords()
    .filter(r => normalizeCartName(r.carrinho) === norm)
    .sort((a,b) => new Date(b.ts) - new Date(a.ts));
  if (!recsDoCart.length) {
    return '<div class="detail-section"><h4>🕒 Histórico</h4><div style="color:var(--gr);font-size:13px;">Nenhuma operação registrada.</div></div>';
  }
  const items = recsDoCart.slice(0, max).map(r => {
    const isForce = r.forced || (r.id && String(r.id).startsWith('VMO-FORCE'));
    const tipoClass = isForce ? 'force' : (r.tipo === 'checkin' ? 'ci' : 'co');
    const tipoIcon = isForce ? '🔓' : (r.tipo === 'checkin' ? '🟢' : '⚪');
    const tipoLabel = isForce ? 'Force checkout' : (r.tipo === 'checkin' ? 'Check-in' : 'Check-out');
    const obs = r.obs ? ` · ${r.obs}` : '';
    return `<div class="histo-item" onclick="openDetail('${r.id}')" style="cursor:pointer;">
      <div class="histo-icon ${tipoClass}">${tipoIcon}</div>
      <div>
        <div class="histo-mec">${r.mecanico||'-'}</div>
        <div class="histo-sub">${tipoLabel}${obs}${r.nc_count ? ` · ${r.nc_count} NC` : ''}</div>
      </div>
      <div class="histo-time">${fmtDateFull(r.ts)}</div>
    </div>`;
  }).join('');
  const extra = recsDoCart.length > max
    ? `<div style="text-align:center;font-size:11px;color:var(--gr);margin-top:8px;">+ ${recsDoCart.length - max} operação(ões) mais antigas</div>` : '';
  return `<div class="detail-section"><h4>🕒 Últimas operações (${recsDoCart.length})</h4><div class="histo-list">${items}</div>${extra}</div>`;
}

// ─── DETAIL MODAL ─────────────────────────────────────────────────────────────
let _currentDetailRecId = null;
let _currentDetailCart = null; // resumo do carrinho sem registro local (openCartDetail)
function refreshDetailIfOpen() {
  // Re-renderiza o detail se estiver aberto (após resolver NC, transferência, etc)
  if (document.getElementById('modal-detail')?.classList.contains('hidden')) return;
  if (_currentDetailRecId) openDetail(_currentDetailRecId);
  else if (_currentDetailCart) openCartDetail(_currentDetailCart, '');
}
function openDetail(id) {
  _currentDetailRecId = id;
  _currentDetailCart = null;
  const recs = getRecords();
  const rec = recs.find(r => r.id === id);
  if (!rec) return;

  const ncs = Object.entries(rec.ferramentas || {}).filter(([,v]) => v.status === 'nao_ok');
  const ok = Object.values(rec.ferramentas || {}).filter(v => v.status === 'ok').length;
  const historicoHtml = renderMiniHistoricoGestor(rec.carrinho, 4);

  // NCs ainda ABERTAS no servidor (pra esse carrinho) — fonte da verdade
  const cartN = normalizeCartName(rec.carrinho);
  const ncsAbertas = (_serverOpenNCs || []).filter(nc => normalizeCartName(nc.carrinho) === cartN);
  const abertasSet = new Set(ncsAbertas.map(nc => nc.ferramenta));

  const fotosHtml = rec.fotos ? (() => {
    return `<div class="detail-section">
      <h4>Fotos <span style="color:var(--gr);font-weight:400;font-size:11px;margin-left:6px;">clique pra ampliar</span></h4>
      <div class="photo-thumbs">
        ${fotoThumb(rec.fotos.sup, 'Gav. Superior')}
        ${fotoThumb(rec.fotos.inf, 'Gav. Inferior')}
        ${fotoThumb(rec.fotos.elv, '5S Elevador')}
      </div>
    </div>`;
  })() : '';

  const sigHtml = rec.assinatura ? (() => {
    if (typeof rec.assinatura === 'string' && rec.assinatura.startsWith('data:')) {
      const escSig = encodeURIComponent(JSON.stringify(rec.assinatura));
      return `<div class="detail-section"><h4>Assinatura <span style="color:var(--gr);font-weight:400;font-size:11px;margin-left:6px;">clique pra ampliar</span></h4>
        <img class="sig-thumb" src="${rec.assinatura}" style="max-height:120px;cursor:zoom-in;"
          onclick="openLightbox(decodeURIComponent('${escSig}'), 'Assinatura do mecânico')"></div>`;
    }
    return `<div class="detail-section"><h4>Assinatura</h4><div style="color:var(--gn);font-size:13px;">✅ Assinatura coletada no celular</div></div>`;
  })() : '';

  const cartEscDetail = (rec.carrinho || '').replace(/'/g,'');
  const recIdEsc = (rec.id || '').replace(/'/g,'');
  const cartEsc = (rec.carrinho || '').replace(/'/g,'');
  const recNCkeys = new Set(ncs.map(([k]) => k));
  // NCs abertas no servidor que NÃO estão neste registro (vieram de check-ins anteriores)
  const orfas = ncsAbertas.filter(nc => !recNCkeys.has(nc.ferramenta));
  const ncHtml = (ncs.length || orfas.length) ? `
    <div class="detail-section">
      <h4 style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span>Não Conformidades${ncs.length ? ` (${ncs.length})` : ''}</span>
        ${ncsAbertas.length ? `<span style="color:var(--gr);font-weight:400;text-transform:none;font-size:11px;">${ncsAbertas.length} aberta(s)</span>` : ''}
        ${ncsAbertas.length >= 2 ? `<button class="btn-sm btn-az" style="margin-left:auto;padding:6px 12px;font-size:11px;font-weight:800;" onclick="abrirResolverTodosModal('${cartEscDetail}')">↻ Resolver Todas (${ncsAbertas.length})</button>` : ''}
      </h4>
      ${ncs.map(([k,v]) => {
        const aindaAberta = abertasSet.has(k);
        const ferrEsc = JSON.stringify(k).replace(/"/g,'&quot;');
        const motivoEsc = (v.motivo || 'nc').replace(/'/g,'');
        return `<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.05);font-size:13px;flex-wrap:wrap;">
          <span class="badge ${v.motivo === 'faltando' ? 'byw' : 'brd'}">${v.motivo === 'faltando' ? 'Faltando' : 'Quebrado'}</span>
          <span style="flex:1;min-width:120px;">${k}</span>
          ${aindaAberta
            ? `<button class="btn-repor" style="padding:6px 14px;font-size:11.5px;font-weight:800;" onclick="reporFerramenta('${recIdEsc}', ${ferrEsc}, '${cartEsc}', '${motivoEsc}')">↻ Resolver</button>`
            : `<span style="color:var(--gn);font-size:11px;font-weight:700;">✅ Resolvida</span>`
          }
        </div>`;
      }).join('')}
      ${orfas.map(nc => {
        const ferrEsc = JSON.stringify(nc.ferramenta).replace(/"/g,'&quot;');
        const motivoEsc = (nc.motivo || 'nc').replace(/'/g,'');
        return `<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.05);font-size:13px;flex-wrap:wrap;">
          <span class="badge ${nc.motivo === 'faltando' ? 'byw' : 'brd'}">${nc.motivo === 'faltando' ? 'Faltando' : 'Quebrado'}</span>
          <span style="flex:1;min-width:120px;">${nc.ferramenta} <span style="color:var(--gr);font-size:10px;">· check-in anterior</span></span>
          <button class="btn-repor" style="padding:6px 14px;font-size:11.5px;font-weight:800;" onclick="reporFerramenta('${recIdEsc}', ${ferrEsc}, '${cartEsc}', '${motivoEsc}')">↻ Resolver</button>
        </div>`;
      }).join('')}
    </div>
  ` : '';

  const cartEscBtn = (rec.carrinho || '').replace(/'/g,'');
  const mecEscBtn = (rec.mecanico || '').replace(/'/g,'');
  // Bloco de reparo em andamento (se o mecânico atual estiver em uma placa com peças)
  const repInfo = reparoDoMec(rec.mecanico);
  const nivelRep = repInfo ? nivelReparo(repInfo.minutos) : '';
  const corNivel = nivelRep === 'rapido' ? '#22c55e' : nivelRep === 'medio' ? '#f59e0b' : '#ef4444';
  const reparoBlock = repInfo ? `
    <div style="margin-top:12px;background:${corNivel}10;border:1px solid ${corNivel}44;border-radius:10px;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-bottom:1px solid ${corNivel}22;gap:8px;">
        <div style="min-width:0;">
          <div style="font-size:10.5px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:${corNivel};">🔧 Reparo · ${repInfo.placa}</div>
          <div style="font-size:10.5px;color:var(--gr);margin-top:1px;">SO #${repInfo.so_id} · ${repInfo.qtd_pecas} peça${repInfo.qtd_pecas!==1?'s':''}</div>
        </div>
        <div style="font-family:'Barlow Condensed',sans-serif;font-size:20px;font-weight:900;color:#fff;line-height:1;white-space:nowrap;">${fmtTempoReparo(repInfo.minutos)}</div>
      </div>
      <ul style="list-style:none;padding:0;margin:0;max-height:160px;overflow-y:auto;">
        ${(repInfo.pecas||[]).map(p => `
          <li style="display:flex;justify-content:space-between;align-items:center;padding:6px 12px;border-top:1px solid rgba(255,255,255,.04);font-size:12px;">
            <span style="color:#fff;">${p.nome}</span>
            <span style="font-weight:700;color:${corNivel};font-size:12px;white-space:nowrap;">${p.min}min</span>
          </li>
        `).join('')}
      </ul>
    </div>
  ` : '';
  document.getElementById('detail-body').innerHTML = `
    <div class="detail-row"><span class="lbl">ID</span><span class="val monospace">${rec.id}</span></div>
    <div class="detail-row"><span class="lbl">Tipo</span><span class="val">${rec.tipo === 'checkin' ? '<span class="badge bgn">CHECK-IN</span>' : '<span class="badge byw">CHECK-OUT</span>'}</span></div>
    <div class="detail-row"><span class="lbl">Carrinho</span><span class="val">${normalizeCartName(rec.carrinho)}</span></div>
    <div class="detail-row"><span class="lbl">Mecânico</span><span class="val">${rec.mecanico}</span></div>
    <div class="detail-row"><span class="lbl">Checklist</span><span class="val">${ok} OK · ${ncs.length} problema(s)</span></div>
    <div class="detail-row"><span class="lbl">Data/Hora</span><span class="val">${fmtDateFull(rec.ts)}</span></div>
    ${reparoBlock}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 4px;">
      <button class="btn-sm btn-az" onclick="openCartQR('${cartEscBtn}')" title="Abrir QR Code deste carrinho (backup do físico)">📱 Ver QR Code</button>
      <button class="btn-sm btn-outline" onclick="abrirHistoricoNCs('${cartEscBtn}')" title="Reposições deste carrinho">📋 Histórico do Carrinho</button>
      ${mecEscBtn ? `<button class="btn-sm btn-outline" onclick="abrirHistoricoNCs('', '${mecEscBtn}')" title="Reposições onde este mecânico operou o carrinho">👤 Histórico do Mecânico</button>` : ''}
    </div>
    ${historicoHtml}
    ${ncHtml}
    ${fotosHtml}
    ${sigHtml}
  `;

  document.getElementById('modal-detail').classList.remove('hidden');
}

function closeDetail() {
  document.getElementById('modal-detail').classList.add('hidden');
  _currentDetailRecId = null;
  _currentDetailCart = null;
}

// ─── QR Code do carrinho (backup do QR físico danificado) ─────────────────────
// O QR físico codifica o nome canônico do carrinho em texto puro (ex: "OC12"),
// que o app do mecânico lê via normalizeCartName(). Regeramos exatamente isso.
let _qrCartName = '';
function openCartQR(nome) {
  const canon = normalizeCartName(nome);
  _qrCartName = canon;
  document.getElementById('qr-cart-name').textContent = canon;
  const box = document.getElementById('qr-cart-box');
  box.innerHTML = '';
  if (typeof QRCode === 'undefined') {
    box.innerHTML = '<div style="color:var(--rd);font-size:13px;">Biblioteca de QR não carregou</div>';
  } else {
    new QRCode(box, { text: canon, width: 240, height: 240, colorDark: '#000000', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.H });
    const png = VammoUI.qrPNG(box);
    if (png) {
      const img = new Image(); img.src = png; img.width = 240; img.height = 240;
      img.alt = 'QR do carrinho ' + canon;
      box.replaceChildren(img);
    }
  }
  document.getElementById('modal-qr').classList.remove('hidden');
}
function closeCartQR() {
  document.getElementById('modal-qr').classList.add('hidden');
}
function printCartQR() {
  const box = document.getElementById('qr-cart-box');
  const img = box.querySelector('img') || box.querySelector('canvas');
  let src = '';
  if (img) src = img.tagName === 'IMG' ? img.src : img.toDataURL('image/png');
  const w = window.open('', '_blank');
  if (!w) { alert('Permita pop-ups para imprimir.'); return; }
  w.document.write(`<!doctype html><html><head><title>QR ${_qrCartName}</title>
    <style>body{margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:Arial,sans-serif;}
    h1{font-size:48px;letter-spacing:4px;margin:0 0 16px;} img{width:320px;height:320px;padding:24px;background:#fff;}</style></head>
    <body><h1>${_qrCartName}</h1><img src="${src}"><script>onload=function(){print();}<\/script></body></html>`);
  w.document.close();
}

// ─── Imprimir QR em massa (seleção por base → folha A4 3×4) ───────────────────
function abrirImprimirQR() {
  const carts = getCarts().slice().sort((a, b) =>
    (a.base || '').localeCompare(b.base || '') || String(a.nome).localeCompare(String(b.nome)));
  const porBase = {};
  carts.forEach(c => {
    const b = c.base || getCartBase(c.nome) || '—';
    (porBase[b] = porBase[b] || []).push(c);
  });
  const ordem = ['Mooca', 'Osasco', 'SBC', 'São Mateus', 'Campinas'];
  const bases = Object.keys(porBase).sort((a, b) => {
    const ia = ordem.indexOf(a), ib = ordem.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
  let html = '';
  bases.forEach(b => {
    const lista = porBase[b];
    html += '<div style="margin-bottom:14px;">' +
      '<label style="display:flex;align-items:center;gap:8px;font-family:\'Barlow Condensed\',sans-serif;font-weight:800;font-size:16px;letter-spacing:1px;text-transform:uppercase;color:var(--az);cursor:pointer;margin-bottom:6px;">' +
      '<input type="checkbox" class="qrp-base" data-base="' + b + '" onchange="_qrPrintToggleBase(\'' + b + '\', this.checked)"> ' + b +
      ' <span style="font-size:11px;color:var(--gr);font-weight:600;">(' + lista.length + ')</span></label>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px 12px;padding-left:8px;">';
    lista.forEach(c => {
      const canon = normalizeCartName(c.nome);
      const val = canon.replace(/"/g, '&quot;');
      html += '<label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">' +
        '<input type="checkbox" class="qrp-cart" data-base="' + b + '" value="' + val + '"> ' + canon + '</label>';
    });
    html += '</div></div>';
  });
  if (!bases.length) html = '<div style="color:var(--gr);font-size:13px;">Nenhum carrinho cadastrado.</div>';
  const listEl = document.getElementById('qrp-list');
  listEl.innerHTML = html;
  listEl.querySelectorAll('.qrp-cart').forEach(cb => cb.addEventListener('change', _qrPrintUpdateCount));
  _qrPrintUpdateCount();
  document.getElementById('modal-qr-print').classList.remove('hidden');
}
function closeImprimirQR() { document.getElementById('modal-qr-print').classList.add('hidden'); }
function _qrPrintToggleBase(base, on) {
  document.querySelectorAll('#qrp-list .qrp-cart[data-base="' + base + '"]').forEach(cb => cb.checked = on);
  _qrPrintUpdateCount();
}
function _qrPrintSelectAll(on) {
  document.querySelectorAll('#qrp-list .qrp-cart').forEach(cb => cb.checked = on);
  _qrPrintUpdateCount();
}
function _qrPrintUpdateCount() {
  const n = document.querySelectorAll('#qrp-list .qrp-cart:checked').length;
  const cEl = document.getElementById('qrp-count'); if (cEl) cEl.textContent = n + ' selecionado(s)';
  const bEl = document.getElementById('qrp-btn-count'); if (bEl) bEl.textContent = n;
  document.querySelectorAll('#qrp-list .qrp-base').forEach(bcb => {
    const base = bcb.dataset.base;
    const all = document.querySelectorAll('#qrp-list .qrp-cart[data-base="' + base + '"]');
    const sel = document.querySelectorAll('#qrp-list .qrp-cart[data-base="' + base + '"]:checked');
    bcb.checked = all.length > 0 && sel.length === all.length;
    bcb.indeterminate = sel.length > 0 && sel.length < all.length;
  });
}
function gerarImpressaoQR() {
  const nomes = Array.from(document.querySelectorAll('#qrp-list .qrp-cart:checked')).map(cb => cb.value);
  if (!nomes.length) { alert('Selecione pelo menos um carrinho.'); return; }
  if (typeof QRCode === 'undefined') { alert('Biblioteca de QR não carregou. Recarregue a página e tente de novo.'); return; }
  const tmp = document.createElement('div');
  tmp.style.cssText = 'position:fixed;left:-9999px;top:0;';
  document.body.appendChild(tmp);
  const itens = [];
  nomes.forEach(canon => {
    tmp.innerHTML = '';
    new QRCode(tmp, { text: canon, width: 300, height: 300, colorDark: '#000000', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.H });
    const cv = tmp.querySelector('canvas');
    const im = tmp.querySelector('img');
    let src = '';
    if (cv) { try { src = VammoUI.qrPNG(tmp); } catch (e) { src = ''; } }
    if (!src && im) src = im.src;
    itens.push({ nome: canon, src });
  });
  document.body.removeChild(tmp);
  const POR_PAGINA = 12;
  let paginas = '';
  for (let i = 0; i < itens.length; i += POR_PAGINA) {
    const grupo = itens.slice(i, i + POR_PAGINA);
    const celulas = grupo.map(it =>
      '<div class="qcell"><img src="' + it.src + '" alt="' + it.nome + '"><div class="qname">' + it.nome + '</div></div>'
    ).join('');
    paginas += '<div class="qpage"><div class="qgrid">' + celulas + '</div></div>';
  }
  const w = window.open('', '_blank');
  if (!w) { alert('Permita pop-ups para imprimir.'); return; }
  const css = '*{box-sizing:border-box;}' +
    'body{margin:0;font-family:Arial,Helvetica,sans-serif;background:#fff;color:#000;}' +
    '.qpage{page-break-after:always;padding:8mm;}' +
    '.qpage:last-child{page-break-after:auto;}' +
    '.qgrid{display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:62mm;gap:4mm;}' +
    '.qcell{display:flex;flex-direction:column;align-items:center;justify-content:center;border:1px dashed #bbb;border-radius:6px;padding:3mm;break-inside:avoid;}' +
    '.qcell img{width:40mm;height:40mm;}' +
    '.qname{font-weight:800;font-size:17pt;letter-spacing:2px;margin-top:2mm;font-family:Arial,sans-serif;}' +
    '@page{size:A4 portrait;margin:8mm;}' +
    '@media print{.qpage{padding:0;}}';
  w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>QR Carrinhos (' + itens.length + ')</title>' +
    '<style>' + css + '</style></head><body>' + paginas +
    '<script>onload=function(){setTimeout(function(){print();},300);}<\/script></body></html>');
  w.document.close();
  closeImprimirQR();
}

// ─── RESOLVER TODAS AS NCs DE UM CARRINHO ─────────────────────────────────────
let _resolverTodosCtx = null;
function abrirResolverTodosModal(carrinho) {
  const cartNorm = normalizeCartName(carrinho);
  const ncsAbertas = (_serverOpenNCs || []).filter(nc => normalizeCartName(nc.carrinho) === cartNorm);
  if (!ncsAbertas.length) { showAlert('cart-alert-box','yw','Nenhuma NC aberta nesse carrinho.'); return; }
  const base = getCartBase(carrinho);
  const est = getEstoque();
  const itens = ncsAbertas.map(nc => {
    const dispo = (est[base] && typeof est[base][nc.ferramenta] === 'number') ? est[base][nc.ferramenta] : 0;
    return {
      ferramenta: nc.ferramenta,
      motivo: nc.motivo || 'nc',
      dispo,
      // default: reposição se tiver estoque, senão ajuste
      tipo: dispo >= 1 ? 'reposicao' : 'ajuste',
      qtd: dispo >= 1 ? 1 : 0
    };
  });
  _resolverTodosCtx = { carrinho, base, itens };

  document.getElementById('rt-info').innerHTML =
    `Carrinho <strong>${carrinho}</strong> · Base ${base} · ${itens.length} NC(s) abertas`;
  document.getElementById('rt-por').value = localStorage.getItem('vammo_gestor_nome') || '';
  document.getElementById('rt-obs').value = '';
  document.getElementById('rt-alert').innerHTML = '';
  renderResolverTodosLista();
  document.getElementById('modal-resolver-todos').classList.remove('hidden');
}
function closeResolverTodosModal() {
  document.getElementById('modal-resolver-todos').classList.add('hidden');
  _resolverTodosCtx = null;
}
function renderResolverTodosLista() {
  if (!_resolverTodosCtx) return;
  const { itens } = _resolverTodosCtx;
  const wrap = document.getElementById('rt-lista');
  if (!wrap) return;
  wrap.innerHTML = itens.map((it, i) => {
    const semEstoque = it.dispo < 1;
    return `<div style="background:var(--c2);border:1px solid var(--bd);border-radius:6px;padding:10px 12px;margin-bottom:8px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:8px;flex-wrap:wrap;">
        <div>
          <div style="font-size:13.5px;font-weight:700;color:var(--wh);">${it.ferramenta}</div>
          <div style="font-size:11px;color:var(--gr);margin-top:2px;">
            <span class="badge ${it.motivo === 'faltando' ? 'byw' : 'brd'}" style="margin-right:4px;">${it.motivo === 'faltando' ? 'Faltando' : 'Quebrado'}</span>
            Estoque: <strong style="color:${semEstoque ? 'var(--rd)' : 'var(--gn)'};">${it.dispo}</strong>
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <label style="display:flex;align-items:center;gap:5px;font-size:11px;cursor:${semEstoque?'not-allowed':'pointer'};opacity:${semEstoque?'0.4':'1'};">
            <input type="radio" name="rt-tipo-${i}" value="reposicao" ${it.tipo==='reposicao'?'checked':''} ${semEstoque?'disabled':''} onchange="setRTTipo(${i}, 'reposicao')">
            <span>📦 Reposição</span>
          </label>
          <input type="number" min="1" max="${it.dispo}" value="${it.qtd}" data-idx="${i}" onchange="setRTQtd(${i}, this.value)" style="width:55px;padding:5px 7px;font-size:12px;background:var(--c1);border:1px solid var(--bd);border-radius:4px;color:var(--wh);text-align:center;${semEstoque || it.tipo!=='reposicao'?'opacity:0.4;pointer-events:none;':''}">
          <label style="display:flex;align-items:center;gap:5px;font-size:11px;cursor:pointer;">
            <input type="radio" name="rt-tipo-${i}" value="ajuste" ${it.tipo==='ajuste'?'checked':''} onchange="setRTTipo(${i}, 'ajuste')">
            <span>🛠 Ajuste</span>
          </label>
        </div>
      </div>
      ${semEstoque ? `<div style="font-size:10.5px;color:var(--yw);margin-top:4px;">⚠ Sem estoque — só Ajuste disponível. Faça pedido depois pra repor.</div>` : ''}
    </div>`;
  }).join('');
}
function setRTTipo(idx, tipo) {
  if (!_resolverTodosCtx) return;
  _resolverTodosCtx.itens[idx].tipo = tipo;
  if (tipo === 'ajuste') _resolverTodosCtx.itens[idx].qtd = 0;
  else if (_resolverTodosCtx.itens[idx].qtd < 1) _resolverTodosCtx.itens[idx].qtd = 1;
  renderResolverTodosLista();
}
function setRTQtd(idx, val) {
  if (!_resolverTodosCtx) return;
  const n = parseInt(val) || 0;
  const it = _resolverTodosCtx.itens[idx];
  it.qtd = Math.max(1, Math.min(n, it.dispo));
}

let _resolverTodosEmAndamento = false;
function confirmResolverTodos() {
  if (_resolverTodosEmAndamento) return;
  const ctx = _resolverTodosCtx;
  if (!ctx) return;
  const por = document.getElementById('rt-por').value.trim();
  if (!por) { showAlert('rt-alert','rd','❌ Informe seu nome em "Resolvido por".'); return; }
  localStorage.setItem('vammo_gestor_nome', por);
  const obsGeral = document.getElementById('rt-obs').value.trim();
  const cfg = getConfig();
  if (!cfg.webhookUrl) { showAlert('rt-alert','rd','❌ Servidor não configurado.'); return; }
  _resolverTodosEmAndamento = true;
  const btn = document.getElementById('rt-confirmar-btn');
  if (btn) { btn.disabled = true; btn.style.opacity = '0.55'; btn.style.cursor = 'wait'; btn.textContent = '⏳ Resolvendo...'; }

  const { carrinho, base, itens } = ctx;
  let processados = 0, sucessos = 0, falhas = 0;
  showAlert('rt-alert','az',`⏳ Resolvendo 1 de ${itens.length}...`);

  function processarProximo(i) {
    if (i >= itens.length) {
      // Finaliza
      _resolverTodosEmAndamento = false;
      if (btn) { btn.disabled = false; btn.style.opacity = ''; btn.style.cursor = ''; btn.textContent = '↻ Resolver TODAS'; }
      closeResolverTodosModal();
      const msg = falhas === 0
        ? `✅ Todas as ${sucessos} NCs resolvidas com sucesso (${carrinho}).`
        : `⚠ ${sucessos} resolvidas, ${falhas} falharam. Verifique e tente as faltantes.`;
      showAlert('cart-alert-box', falhas === 0 ? 'gn' : 'yw', msg);
      renderNC(); renderEstoque();
      if (document.getElementById('panel-carrinhos')?.classList.contains('active')) renderCarrinhos();
      refreshDetailIfOpen();
      return;
    }
    const it = itens[i];
    showAlert('rt-alert','az',`⏳ Resolvendo ${i+1} de ${itens.length}: ${it.ferramenta}...`);

    // 1) baixa local se reposição
    if (it.tipo === 'reposicao' && it.qtd > 0) {
      const est = getEstoque();
      if (!est[base]) est[base] = {};
      if (typeof est[base][it.ferramenta] !== 'number') est[base][it.ferramenta] = 0;
      est[base][it.ferramenta] -= it.qtd;
      saveEstoque(est);
      gasGet(cfg.webhookUrl,
        'action=estoqueAdjust&base=' + encodeURIComponent(base) +
        '&ferramenta=' + encodeURIComponent(it.ferramenta) +
        '&delta=' + (-it.qtd),
        () => {});
    }
    // 2) histórico local
    const baixaId = 'BX-' + Date.now().toString(36).toUpperCase() + '-' + i;
    const baixas = getBaixas();
    baixas.unshift({
      id: baixaId,
      ts: new Date().toISOString(),
      base, carrinho, ferramenta: it.ferramenta, motivo: it.motivo,
      qtd: it.qtd, obs: obsGeral || (it.tipo === 'ajuste' ? 'Ajuste em lote' : 'Reposição em lote'),
      tipo: it.tipo, recId: ''
    });
    saveBaixas(baixas);
    // 3) marca NCs locais como repostas (todos os recIds com cart+ferramenta)
    const rep = getNCRepostas();
    const cartNorm = normalizeCartName(carrinho);
    const ts = new Date().toISOString();
    getRecords().forEach(r => {
      if (normalizeCartName(r.carrinho) !== cartNorm) return;
      const v = r.ferramentas?.[it.ferramenta];
      if (v && v.status === 'nao_ok') {
        rep[ncKey(r.id, it.ferramenta)] = { ts, qtd: it.qtd, obs: obsGeral, tipo: it.tipo };
      }
    });
    saveNCRepostas(rep);

    // 4) avisa GAS pra fechar a NC
    reporNCnoGASComRetry(cfg.webhookUrl, carrinho, it.ferramenta, por, it.tipo, 0, (ok) => {
      processados++;
      if (ok) {
        sucessos++;
        // remove da lista local imediatamente
        _serverOpenNCs = _serverOpenNCs.filter(nc => !(normalizeCartName(nc.carrinho) === cartNorm && nc.ferramenta === it.ferramenta));
        logAcao(it.tipo === 'reposicao' ? 'nc_reposicao' : 'nc_ajuste',
          `${carrinho} · ${it.ferramenta} · por ${por}${it.tipo==='reposicao'?' · baixou '+it.qtd+' de '+base:''} · LOTE`, base);
      } else {
        falhas++;
        // Mesmo revert do botão individual — faltava só aqui, e o lote é justamente o mais
        // usado em carrinho com muitas NCs presas. Sem isto, um ok:false deixava a ferramenta
        // baixada do estoque (local E planilha), a baixa lançada e a NC escondida pela marca
        // local, com a NC seguindo ABERTA no servidor. (fix)
        const rep2 = getNCRepostas();
        getRecords().forEach(r => {
          if (normalizeCartName(r.carrinho) !== cartNorm) return;
          if (r.ferramentas?.[it.ferramenta]?.status === 'nao_ok') delete rep2[ncKey(r.id, it.ferramenta)];
        });
        saveNCRepostas(rep2);
        saveBaixas(getBaixas().filter(b => b.id !== baixaId));
        if (it.tipo === 'reposicao' && it.qtd > 0) {
          const estR = getEstoque();
          if (!estR[base]) estR[base] = {};
          estR[base][it.ferramenta] = (Number(estR[base][it.ferramenta]) || 0) + it.qtd;
          saveEstoque(estR);
          gasGet(cfg.webhookUrl,
            'action=estoqueAdjust&base=' + encodeURIComponent(base) +
            '&ferramenta=' + encodeURIComponent(it.ferramenta) +
            '&delta=' + it.qtd,
            () => {});
        }
      }
      processarProximo(i + 1);
    });
  }
  processarProximo(0);
}

// ─── FECHAMENTO DE MODAIS (ESC + clique fora) ─────────────────────────────────
const _MODAL_CLOSE_MAP = {
  'modal-detail': () => closeDetail(),
  'modal-repor': () => closeReporModal(),
  'modal-force': () => closeForceModal(),
  'modal-transfer': () => closeTransferModal(),
  'modal-pedido': () => closePedidoModal(),
  'modal-inventario': () => closeInventarioModal(),
  'modal-resolver-todos': () => closeResolverTodosModal(),
  'modal-estorno': () => closeEstornoModal()
};
function fecharModalNoTopo() {
  const abertos = Array.from(document.querySelectorAll('.modal-ov:not(.hidden)'));
  if (!abertos.length) return false;
  const ultimo = abertos[abertos.length - 1];
  const fn = _MODAL_CLOSE_MAP[ultimo.id];
  if (fn) fn(); else ultimo.classList.add('hidden');
  return true;
}
// ESC fecha o modal mais acima na pilha (lightbox tem prioridade)
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (document.getElementById('lightbox')?.classList.contains('open')) return; // lightbox tem seu próprio handler
  fecharModalNoTopo();
});
// Clique no overlay (fora do .modal-box) fecha
function setupModalCloseOnOverlayClick() {
  document.querySelectorAll('.modal-ov').forEach(ov => {
    if (ov.dataset.closeBound === '1') return;
    ov.dataset.closeBound = '1';
    ov.addEventListener('click', (e) => {
      if (e.target !== ov) return; // ignora clique no conteúdo
      const fn = _MODAL_CLOSE_MAP[ov.id];
      if (fn) fn(); else ov.classList.add('hidden');
    });
  });
}
setupModalCloseOnOverlayClick();

// ─── UTILS ────────────────────────────────────────────────────────────────────
function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' });
}
function fmtDateFull(iso) { return new Date(iso).toLocaleString('pt-BR'); }

function showAlert(id, type, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = `<div class="alert alert-${type}">${msg}</div>`;
  setTimeout(() => { el.innerHTML = ''; }, 4000);
}

function refreshAll() {
  const active = document.querySelector('.panel.active')?.id?.replace('panel-', '');
  if (active) showPanel(active);
  syncAgora(); // sempre puxa dados novos ao atualizar
}

function exportCSV() {
  const recs = getRecords();
  if (!recs.length) { alert('Nenhum registro para exportar.'); return; }
  const headers = ['ID','Tipo','Carrinho','Turno','Mecanico','NC_Count','Timestamp'];
  const rows = recs.map(r => [r.id, r.tipo, r.carrinho, r.turno, r.mecanico, r.nc_count, r.ts].map(VammoDomain.csvCell).join(','));
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `vammo_registros_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
}

// ─── IMPORTAR REGISTROS (do app do mecânico) ──────────────────────────────────
function importarRegistros(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const dados = JSON.parse(e.target.result);
      const novos = Array.isArray(dados) ? dados : [dados];

      let existentes = getRecords();
      const idsExistentes = new Set(existentes.map(r => r.id));

      let adicionados = 0;
      novos.forEach(rec => {
        // Valida que é um registro Vammo válido
        if (rec.id && rec.ts && rec.carrinho && !idsExistentes.has(rec.id)) {
          existentes.unshift(rec);
          idsExistentes.add(rec.id);
          adicionados++;
        }
      });

      existentes.sort((a, b) => new Date(b.ts) - new Date(a.ts));
      saveRecords(existentes); // poda se estourar quota (fix)
      refreshAll();
      input.value = '';

      // Toast de feedback
      const msg = adicionados > 0
        ? `✅ ${adicionados} registro(s) importado(s)!`
        : '⚠️ Nenhum registro novo (já existiam).';
      const cor = adicionados > 0 ? '#22c55e' : '#2EC2FF';
      const toast = document.createElement('div');
      toast.style.cssText = `position:fixed;top:72px;left:50%;transform:translateX(-50%);
        background:#1a1a1a;border:1.5px solid ${cor};color:${cor};
        padding:12px 22px;border-radius:12px;font-family:'Barlow Condensed',sans-serif;
        font-size:15px;font-weight:700;letter-spacing:1px;z-index:9999;
        white-space:nowrap;box-shadow:0 4px 24px rgba(0,0,0,.7);`;
      toast.textContent = msg;
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 3500);

    } catch {
      alert('❌ Arquivo inválido. Use o JSON exportado pelo app do mecânico.');
      input.value = '';
    }
  };
  reader.readAsText(file);
}

// ─── AUTH GATE ─────────────────────────────────────────────────────────────
function isEmailAutorizado(email) {
  email = (email || '').toLowerCase();
  if (!email) return { ok: false, motivo: 'Email vazio' };
  if (!email.endsWith('@vammo.com')) return { ok: false, motivo: 'Apenas contas @vammo.com são permitidas.' };
  if (isSupervisor()) {
    const supEmails = getSupervisorEmails();
    const emailsBase = supEmails[_SUPERVISOR_BASE] || [];
    // Gestores também podem entrar como supervisor (pra testar/auditoria)
    if (GESTOR_EMAILS.includes(email)) return { ok: true };
    if (emailsBase.map(e => e.toLowerCase()).includes(email)) return { ok: true };
    return { ok: false, motivo: `Seu e-mail não tem acesso de Supervisor da base ${_SUPERVISOR_BASE}. Peça pro gestor central liberar.` };
  }
  // Gestor central
  if (GESTOR_EMAILS.includes(email)) return { ok: true };
  return { ok: false, motivo: 'Seu e-mail não está liberado pro Gestor central. Peça pro Henrique, Marcelo ou João liberar.' };
}

function showLoginInfo() {
  const el = document.getElementById('login-role-info');
  if (!el) return;
  if (isSupervisor()) {
    el.innerHTML = `<strong style="color:#22c55e;">Supervisor · ${_SUPERVISOR_BASE}</strong><br><span style="font-size:11.5px;color:#aaa;">Faça login com seu e-mail @vammo.com autorizado pra esta base.</span>`;
  } else {
    el.innerHTML = `<strong style="color:#00B4E5;">Gestor Central</strong><br><span style="font-size:11.5px;color:#aaa;">Acesso restrito: Henrique, Marcelo e João.</span>`;
  }
}

function handleCredentialResponse(resp) {
  if (!resp?.credential) return;
  VammoPhones.setCredential(resp.credential);
  const p = decodeJwt(resp.credential);
  if (!p?.email) {
    document.getElementById('login-status').innerHTML = '❌ Não consegui ler seu e-mail.';
    return;
  }
  // 1ª validação com lista local
  const v = isEmailAutorizado(p.email);
  if (v.ok) { finalizaLogin(p); return; }
  // Não autorizou: pode ser que a lista de supervisores ainda não tinha sincronizado.
  // Busca do servidor e tenta de novo.
  document.getElementById('login-status').innerHTML = '⏳ Verificando autorização no servidor...';
  document.getElementById('login-status').style.color = '#aaa';
  syncAcessosFromGAS(() => {
    const v2 = isEmailAutorizado(p.email);
    if (v2.ok) { finalizaLogin(p); return; }
    document.getElementById('login-status').innerHTML = `❌ ${v2.motivo}<br><span style="font-size:11px;color:#666;">(entrou como ${p.email})</span>`;
    document.getElementById('login-status').style.color = '#ef4444';
    clearAuth();
  });
}
function finalizaLogin(p) {
  saveAuth({ email: p.email, name: p.name || p.email, role: isSupervisor() ? 'supervisor' : 'gestor', base: _SUPERVISOR_BASE || 'all', ts: new Date().toISOString() });
  document.getElementById('login-gate').style.display = 'none';
  bootApp();
}

function initGoogleAuthGate(retry) {
  retry = retry || 0;
  if (!window.google?.accounts?.id) {
    if (retry > 30) {
      document.getElementById('login-status').innerHTML = '⚠️ Google Sign-In não carregou. Verifique sua conexão e recarregue.';
      return;
    }
    return setTimeout(() => initGoogleAuthGate(retry + 1), 200);
  }
  try {
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: handleCredentialResponse,
      ux_mode: 'popup',
      auto_select: false,
      hd: 'vammo.com'
    });
    google.accounts.id.renderButton(
      document.getElementById('gsi-button-wrap'),
      { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: 300 }
    );
  } catch (e) {
    document.getElementById('login-status').innerHTML = '⚠️ Falha ao iniciar Google Sign-In.';
  }
}

function logout() {
  VammoPhones.clear();
  clearAuth();
  try { google.accounts.id.disableAutoSelect(); } catch(_) {}
  location.reload();
}

function checkAuthAndBoot() {
  // 1) Tenta sessão local existente IMEDIATAMENTE (sem esperar GAS)
  const stored = getStoredAuth();
  if (stored?.email) {
    const v = isEmailAutorizado(stored.email);
    if (v.ok) {
      const expectedRole = isSupervisor() ? 'supervisor' : 'gestor';
      const expectedBase = isSupervisor() ? _SUPERVISOR_BASE : 'all';
      if (stored.role === expectedRole && stored.base === expectedBase) {
        document.getElementById('login-gate').style.display = 'none';
        bootApp();
        // Atualiza acessos em background (não bloqueia)
        syncAcessosFromGAS(() => {});
        return;
      }
    }
    clearAuth();
  }
  // 2) Não logado: mostra tela de login NA HORA
  showLoginInfo();
  initGoogleAuthGate();
  // 3) Em paralelo, busca lista atualizada de acessos pra validar email do supervisor
  syncAcessosFromGAS(() => {});
}

// ─── INIT ─────────────────────────────────────────────────────────────────────
function aplicarRoleSupervisor() {
  if (!isSupervisor()) return;
  document.body.classList.add('role-supervisor'); // ativa as restrições de CSS
  // Badge no top
  const badge = document.getElementById('role-badge');
  if (badge) {
    badge.textContent = `Supervisor · ${_SUPERVISOR_BASE}`;
    badge.style.display = 'inline-block';
  }
  // Esconde Configurações e Perfis de Carrinho (colab/links/logs ele vê, mas restrito).
  // Supervisores consultam os celulares da própria equipe. O servidor confirma o escopo.
  const _abasOcultas = ['config','perfis']; // Celulares têm escopo confirmado no servidor.
  _abasOcultas.forEach(p => {
    const navEl = document.querySelector(`.nav-item[data-panel="${p}"]`);
    if (navEl) navEl.style.display = 'none';
    const panelEl = document.getElementById('panel-' + p);
    if (panelEl) panelEl.style.display = 'none';
  });
  // Esconde botão importar/exportar CSV do topbar
  document.querySelectorAll('.top-bar button, .top-bar label').forEach(el => {
    if (el.textContent.includes('CSV') || el.textContent.includes('Importar')) el.style.display = 'none';
  });
  // Esconde seção de cadastro de carrinhos no panel Carrinhos
  setTimeout(() => {
    const addCartSection = document.getElementById('cart-add-section');
    if (addCartSection) addCartSection.style.display = 'none';
    const chipsCadastro = document.getElementById('cart-chips-by-base');
    if (chipsCadastro && chipsCadastro.parentElement) chipsCadastro.parentElement.style.display = 'none';
  }, 50);
  // Modifica título do menu
  const sidebarSub = document.querySelector('.sidebar-logo .sub');
  if (sidebarSub) sidebarSub.textContent = `Supervisor · ${_SUPERVISOR_BASE}`;
  // Bloqueia navegação direta pras abas escondidas
  const originalShowPanel = window.showPanel;
  window.showPanel = function(id) {
    if (_abasOcultas.includes(id)) {
      id = 'dashboard';
    }
    return originalShowPanel.call(this, id);
  };
}
let _booted = false;
function bootApp() {
  if (_booted) return;
  _booted = true;
  VammoUI.authenticated();
  aplicarRoleSupervisor();
  renderDashboard();
  iniciarAutoSync();
  syncEstoqueFromGAS();
  syncPerfisFromGAS();
  syncNCsComServidor(true);
  syncGameStartFromGAS();
  // Carrega histórico de baixas+estornos do servidor (pra ver gastos em qualquer dispositivo) — IMEDIATAMENTE
  syncEstornosFromGAS();
  syncBaixasFromGAS();
  // Sincroniza lista de carrinhos com webhook principal (encarregado/supervisor leem daqui)
  syncCartsFromGAS((ok, count) => {
    // Se servidor está vazio E temos cadastros locais, semeia tudo (1ª vez após v24)
    if (ok && (!count || count < getCarts().length)) {
      setTimeout(seedCartsToGAS, 2000);
    }
    // Seed v6 (Campinas): sobe pra aba Carrinhos os CP que este aparelho injetou, uma vez.
    // A condição acima nunca dispara com servidor não-vazio (count já é o tamanho do merge).
    if (ok && !isSupervisor()) {
      let subir = [];
      try { subir = JSON.parse(localStorage.getItem('vammo_carts_v6_cp_subir')) || []; } catch {}
      if (subir.length) {
        const locais = new Set(getCarts().map(c => normalizeCartName(c.nome)));
        subir.filter(n => locais.has(normalizeCartName(n)))
          .forEach((n, i) => setTimeout(() => pushCartToGAS(n, 'Campinas'), 2500 + i * 300));
        localStorage.removeItem('vammo_carts_v6_cp_subir');
      }
    }
    if (document.getElementById('panel-carrinhos')?.classList.contains('active')) renderCarrinhos();
  });
  // Tempo de reparo via Metabase (sync no boot + a cada 90s — cache de 60s no GAS)
  syncTempoReparoFromGAS();
  setInterval(syncTempoReparoFromGAS, 90000);
  // Flag IoT (rastreador): sync no boot + a cada 2min
  syncFlagIotFromGAS();
  setInterval(syncFlagIotFromGAS, 120000);
  // Popup de atualizações (mostra 1x por user até clicar Entendido)
  // Updates are available on demand; never interrupt the operator on login.
  // Re-sync periódico (silencioso — só atualiza cache; UI atualiza quando user troca de aba ou clica Atualizar)
  setInterval(syncBaixasFromGAS, 120000); // 2 min
  setInterval(() => syncCartsFromGAS(), 180000); // 3 min
  // Último check-in/out por carrinho direto do servidor (não depende do histórico local podado)
  setTimeout(syncServerLastFromGAS, 2000);
  setInterval(syncServerLastFromGAS, 120000); // 2 min
  setTimeout(syncTravasAntigas, 6000);
  setInterval(syncTravasAntigas, 30 * 60000); // 30 min — check-in esquecido há mais de 45 dias (fix 13/11)
  // Log de login (best effort) — só uma vez por sessão
  if (!sessionStorage.getItem('vammo_login_logged')) {
    setTimeout(() => {
      logAcao('login', `Entrou no app ${isSupervisor() ? 'como supervisor de ' + _SUPERVISOR_BASE : 'como gestor central'}`, _SUPERVISOR_BASE || '');
      sessionStorage.setItem('vammo_login_logged', '1');
    }, 1500);
  }
  // Mostra chip de usuário logado no topbar
  const u = getStoredAuth();
  if (u?.email) {
    const top = document.querySelector('.top-bar');
    if (top && !document.getElementById('user-chip-top')) {
      const chip = document.createElement('div');
      chip.id = 'user-chip-top';
      chip.style.cssText = 'display:flex;align-items:center;gap:6px;padding:6px 10px;background:rgba(255,255,255,.05);border:1px solid var(--bd);border-radius:8px;font-size:11.5px;color:var(--w2);';
      chip.innerHTML = `<span style="color:var(--gn);">●</span> ${u.email} <button onclick="logout()" style="background:none;border:0;color:var(--gr);cursor:pointer;font-size:11px;margin-left:6px;text-decoration:underline;">sair</button>`;
      top.appendChild(chip);
    }
  }
}

try {
  checkAuthAndBoot();
} catch (e) {
  console.error('[VAMMO] checkAuthAndBoot falhou:', e);
  // Mesmo se quebrar, força a UI de login a aparecer
  try {
    const st = document.getElementById('login-status');
    if (st) st.textContent = '⚠️ ' + (e.message || 'erro inesperado');
    const dx = document.getElementById('login-erro-diag');
    if (dx) { dx.style.display = 'block'; dx.textContent = String(e.stack || e); }
    initGoogleAuthGate();
  } catch(_) {}
}
