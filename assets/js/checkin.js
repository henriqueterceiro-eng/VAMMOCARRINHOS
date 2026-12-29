
// ─── DADOS ───────────────────────────────────────────────────────────────────
const TOOLS_FULL = [
  { cat: "ALICATES", items: ["Alicate de bico","Alicate de corte","Alicate universal","Alicate de pressão"] },
  { cat: "ALLEN LONGA", items: ["Allen longa 4mm","Allen longa 5mm","Allen longa 6mm"] },
  { cat: 'SOQUETES 1/2"', items: ["Soquete 10mm","Soquete 12mm","Soquete 13mm","Soquete 14mm","Soquete 17mm","Soquete 19mm","Soquete 22mm"] },
  { cat: "CHAVE L / BIELA", items: ["Chave L 8mm","Chave L 10mm","Chave L 12mm","Chave L 13mm","Chave L 14mm","Chave L 17mm"] },
  { cat: "CHAVE COMBINADA", items: ["Combinada 8mm","Combinada 10mm","Combinada 12mm","Combinada 13mm","Combinada 14mm","Combinada 17mm","Combinada 19mm","Combinada 32mm"] },
  { cat: "MARTELOS / MARRETAS", items: ["Marreta de borracha","Marreta 1kg"] },
  { cat: "CHAVES DE FENDA", items: ["Chave Philips","Chave de fenda"] },
  { cat: 'CATRACA / EXTENSÃO', items: ['Catraca 1/2" reversível','Extensor longo 1/2"'] }
];
// Catálogo ativo do check-in = perfil do carrinho (default = catálogo completo "Mecânico")
let TOOLS = TOOLS_FULL;
// ─── PERFIS DE CARRINHO (config vem do servidor; Mecânico = catálogo completo) ──
// Perfis ficam no serviço de presença (mesma URL do gestor)
const PERFIS_URL = 'https://script.google.com/macros/s/AKfycbz-yRCeTwX-zxgUVSTAdaRe6ILlnkYgasqBK_lrTMoDFrRnatFQl7YLSYoHZ774ekmIlA/exec';
// ⚠️ 20/10: o perfil era buscado UMA vez, ao abrir o app, sem cache e sem nova tentativa. O celular da base fica com o app
// aberto o dia todo → perfil trocado no gestor depois disso nunca chegava, e uma falha dessa única leitura (GAS frio > 25 s,
// sinal ruim) caía em "Mecânico" a sessão inteira. Caso real: SC 13 (Diagnóstico) e SC 14 (Qualidade) em SBC pedindo o
// checklist de rampa com o perfil CERTO gravado no servidor. Agora: cache local → busca de novo a CADA carrinho escaneado
// → nova tentativa se falhar → atualização a cada 5 min.
const PERFIS_LS = 'vammo_perfis_cfg';
let _perfisCfg = (function () { try { const c = JSON.parse(localStorage.getItem(PERFIS_LS) || 'null'); return c && c.config ? c.config : null; } catch { return null; } })();
let _perfisTentativa = 0;
function fetchPerfis(cb) {
  gasGet(PERFIS_URL, 'action=perfisGet&_=' + Date.now(), (d) => {
    if (d && d.ok && d.config) {
      _perfisCfg = d.config; _perfisTentativa = 0;
      try { localStorage.setItem(PERFIS_LS, JSON.stringify({ ts: Date.now(), config: d.config })); } catch (e) {}
    } else if (_perfisTentativa++ < 3) {
      setTimeout(() => fetchPerfis(), 10000);   // falhou: tenta de novo em 10 s (até 3×); o cache segura enquanto isso
    }
    if (cb) cb(!!(d && d.ok && d.config));
  });
}
setInterval(() => fetchPerfis(), 5 * 60 * 1000);   // app aberto o dia todo: perfil novo do gestor chega em até 5 min
// Ao escanear um carrinho: aplica o perfil que já tem e busca o atual; se mudou e o checklist ainda não começou, troca.
function atualizaPerfilDoCarrinho(cart) {
  mostraPerfil(cart);
  fetchPerfis(() => {
    if (S.carrinho !== cart) return;
    const antes = TOOLS;
    const comecou = Object.values(S.ferramentas || {}).some((f) => f && f.status && !f._persistent);
    if (comecou) return;
    aplicarPerfilCarrinho(cart);
    mostraPerfil(cart);
    if (TOOLS !== antes && !comecou && document.getElementById('screen-checklist') &&
        document.getElementById('screen-checklist').classList.contains('active') && typeof renderChecklist === 'function') renderChecklist();
  });
}
function mostraPerfil(cart) {
  const el = document.getElementById('cart-perfil-display');
  if (!el) return;
  const p = getCartPerfil(cart);
  el.textContent = _perfisCfg ? 'Perfil: ' + p : 'Perfil: carregando…';
}
function _manualUrl() {
  const cfg = (function(){ try { return JSON.parse(localStorage.getItem('vammo_config')) || {}; } catch { return {}; } })();
  return cfg.webhookUrl || DEFAULT_WEBHOOK_URL;
}
function fetchManualQrFlag() {
  // Liberações de entrada manual moram no webhook (gas-mecanicos). São POR CARRINHO e de
  // uso único: o supervisor libera, aparece aqui, o mecânico usa 1x e some.
  clearTimeout(window._mqTimer); // uma cadeia só: cada chamada extra (ex.: após consumir) criava outra cadeia de 30 s (fix 13/11)
  gasGet(_manualUrl(), 'action=manualQrGet&_=' + Date.now(), (d) => {
    const wrap = document.getElementById('qr-manual-wrap');
    const box = document.getElementById('qr-manual-carts');
    if (!wrap || !box) return;
    const carts = (d && d.ok && Array.isArray(d.carts)) ? d.carts : [];
    if (!carts.length) { wrap.style.display = 'none'; box.innerHTML = ''; return; }
    wrap.style.display = '';
    box.innerHTML = '';
    carts.forEach(name => {
      const b = document.createElement('button');
      b.textContent = '🛒 ' + name;
      b.style.cssText = "padding:10px 16px;border-radius:8px;border:none;background:var(--az);color:var(--bk);font-family:'Barlow Condensed',sans-serif;font-size:15px;font-weight:900;letter-spacing:1px;cursor:pointer;";
      b.onclick = () => useManualCart(name);
      box.appendChild(b);
    });
  });
  window._mqTimer = setTimeout(fetchManualQrFlag, 30000); // re-checa a cada 30s
}
// Usa a liberação de um carrinho (uso único): consome no servidor e entra como se tivesse escaneado.
// A liberação era gasta no TOQUE: se o carrinho estava ocupado (popup de trava) ou a aba caía na
// foto, ela sumia e o encarregado tinha de liberar de novo (369 liberações × 76 usos em 7 semanas).
// Agora só é gasta quando o mecânico passa da tela do carrinho (trava conferida). (fix 13/11)
function useManualCart(name) {
  stopQR();
  setCart(normalizeCartName(name));
  S._manualGrant = name;
  const area = document.getElementById('qr-scan-area'); if (area) area.style.display = 'none';
}
function consomeLiberacaoManual() {
  const name = S._manualGrant;
  if (!name || normalizeCartName(name) !== S.carrinho) return;
  S._manualGrant = null;
  const me = (getStoredUser() || {}).email || S.mecanico || '';
  gasGet(_manualUrl(), 'action=manualQrConsume&cart=' + encodeURIComponent(name) + '&por=' + encodeURIComponent(me), () => { fetchManualQrFlag(); });
}
function getCartPerfil(nome) {
  if (!_perfisCfg || !_perfisCfg.carrinhos) return 'Mecânico';
  const n = normalizeCartName(nome);
  return _perfisCfg.carrinhos[n] || _perfisCfg.carrinhos[nome] || 'Mecânico';
}
function toolsForPerfil(perfil) {
  if (perfil === 'Mecânico' || !_perfisCfg || !_perfisCfg.perfis || !_perfisCfg.perfis[perfil]) return TOOLS_FULL;
  const lista = _perfisCfg.perfis[perfil] || [];
  const allow = new Set(lista);
  const cats = TOOLS_FULL.map(c => ({ cat: c.cat, items: c.items.filter(i => allow.has(i)) })).filter(c => c.items.length);
  const conhecidas = new Set(TOOLS_FULL.flatMap(c => c.items));
  const extras = lista.filter(t => !conhecidas.has(t)); // ferramentas fora do catálogo do mecânico
  if (extras.length) cats.push({ cat: 'EXTRAS DO PERFIL', items: extras });
  return cats;
}
function aplicarPerfilCarrinho(nome) { TOOLS = toolsForPerfil(getCartPerfil(nome)); }

// Lista oficial de e-mails autorizados (cadastro flat — sem vínculo a base/turno)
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
  "diogo.sousa@vammo.com","junior.tonet@vammo.com","ryansilva.responsa@vammo.com","rauloliveira.responsa@vammo.com",
  "eduardo.almeidasilva@vammo.com","lucas.morales@vammo.com"
];

// ─── STATE ────────────────────────────────────────────────────────────────────
let S = {
  tipo: null, carrinho: null, turno: null, mecanico: null,
  ferramentas: {}, fotos: { sup: null, inf: null, elv: null },
  assinatura: null
};

// OAuth Client ID Web (autorizado em https://henriqueterceiro-eng.github.io)
const GOOGLE_CLIENT_ID = '662702497307-qom2jv0sboe0n4686jsaisftov6bqrep.apps.googleusercontent.com';

// Gestores: sempre autorizados (não precisam estar na lista de mecânicos)
const GESTORES_EMAILS = [
  'henrique.terceiro@vammo.com',
  'marcelo@vammo.com',
  'billy@vammo.com'
];
// Encarregados — não deveriam logar em carrinho de mecânico (flag no log de auditoria)
const ENCARREGADOS_EMAILS = [
  'clebert.silva@vammo.com',
  'allecio.carvalho@vammo.com',
  'thiago.santos@vammo.com',
  'adelino.salome@vammo.com'
];
function papelDoEmail(email){
  email = String(email||'').toLowerCase().trim();
  if (ENCARREGADOS_EMAILS.includes(email)) return 'encarregado';
  if (GESTORES_EMAILS.map(e=>e.toLowerCase()).includes(email)) return 'gestor';
  return 'mecanico';
}
function baseDoCarrinho(nome){
  const up = String(nome||'').toUpperCase().replace(/[\s\-_]+/g,'');
  if (up.startsWith('MC')) return 'Mooca';
  if (up.startsWith('OC')) return 'Osasco';
  if (up.startsWith('SM')) return 'São Mateus';
  if (up.startsWith('SC')) return 'SBC';
  if (up.startsWith('CP')) return 'Campinas';
  return '';
}
// Registra no log de auditoria (mesmo endpoint do gestor) quem abriu/fechou o carrinho
function logCheckin(rec){
  try{
    const url = getConfig().webhookUrl; if(!url) return;
    const acao = rec.tipo === 'checkin' ? 'cart_checkin' : 'cart_checkout';
    const det  = rec.carrinho + (rec.nc_count ? (' · ' + rec.nc_count + ' NC') : '');
    const sc = document.createElement('script');
    const cbn = '_lg_' + Date.now() + Math.random().toString(36).slice(2,7);
    window[cbn] = () => { delete window[cbn]; if (sc.parentNode) sc.parentNode.removeChild(sc); };
    sc.onerror = window[cbn];
    sc.src = url + '?action=logAdd'
      + '&acao='     + encodeURIComponent(acao)
      + '&email='    + encodeURIComponent(rec.mecanico || '')
      + '&nome='     + encodeURIComponent(rec.mecanico || '')
      + '&base='     + encodeURIComponent(baseDoCarrinho(rec.carrinho))
      + '&detalhes=' + encodeURIComponent(det)
      + '&origem='   + encodeURIComponent(papelDoEmail(rec.mecanico))
      + '&callback=' + cbn;
    document.head.appendChild(sc);
  }catch(_){}
}

const SCREENS = ['screen-login','screen-tipo','screen-scan','screen-checklist','screen-fotos','screen-assin','screen-resumo','screen-ok'];
const STEP_TITLES = ['Login','Operação','Carrinho','Checklist','Fotos','Assinatura','Confirmar','Concluído'];
let curScreen = 0;
let pendingNCtool = null;
let sigDrawing = false;
let sigHasData = false;

// ─── STORAGE ──────────────────────────────────────────────────────────────────
// Lista flat de e-mails autorizados (storage 'vammo_colab_emails')
function getColab() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem('vammo_colab_emails')); } catch {}
  if (Array.isArray(raw) && raw.length) {
    // Migration: garante que TODOS os DEFAULT_EMAILS estão presentes (sem remover os custom)
    const set = new Set(raw.map(s => String(s).toLowerCase()));
    let mudou = false;
    DEFAULT_EMAILS.forEach(e => {
      const lc = e.toLowerCase();
      if (!set.has(lc)) { set.add(lc); mudou = true; }
    });
    if (mudou) {
      const merged = Array.from(set).sort();
      try { localStorage.setItem('vammo_colab_emails', JSON.stringify(merged)); } catch {}
      return merged;
    }
    return raw;
  }
  // primeira execução: faz seed
  try { localStorage.setItem('vammo_colab_emails', JSON.stringify(DEFAULT_EMAILS)); } catch {}
  return DEFAULT_EMAILS.slice();
}
// Puxa lista atualizada de colaboradores do GAS — sempre faz merge com a local,
// nunca remove (servidor é a fonte da verdade pra novos adds; remove é via app gestor)
function syncColabFromGAS(cb) {
  try {
    const cfg = (function(){ try { return JSON.parse(localStorage.getItem('vammo_config')) || {}; } catch { return {}; } })();
    const url = cfg.webhookUrl || 'https://script.google.com/macros/s/AKfycbx9npOLbFbx0rqiimfhMO35MHf9GMp7sgQX5D4SpDf_wm4jl88vi1CsI_7q0ZXNujeBBg/exec';
    const cbn = '_colab_cb_' + Date.now();
    const sc = document.createElement('script');
    const timer = setTimeout(() => { cleanup(); if (cb) cb(false); }, 10000);
    function cleanup(){ clearTimeout(timer); delete window[cbn]; if (sc.parentNode) sc.parentNode.removeChild(sc); }
    window[cbn] = (d) => {
      cleanup();
      if (d?.ok && Array.isArray(d.emails) && d.emails.length) {
        const set = new Set((getColab() || []).map(s => String(s).toLowerCase()));
        d.emails.forEach(e => { const em = String(e.email||'').toLowerCase(); if (em) set.add(em); });
        const merged = Array.from(set).sort();
        try { localStorage.setItem('vammo_colab_emails', JSON.stringify(merged)); } catch {}
        if (cb) cb(true, merged.length);
      } else { if (cb) cb(false); }
    };
    sc.onerror = () => { cleanup(); if (cb) cb(false); };
    sc.src = url + '?action=colabGet&callback=' + cbn;
    document.head.appendChild(sc);
  } catch (_) { if (cb) cb(false); }
}
// URL padrão do Apps Script — todo celular já abre configurado, sem precisar
// escanear QR. Pode ser sobrescrita via ⚙️ > "URL do servidor".
const DEFAULT_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbx9npOLbFbx0rqiimfhMO35MHf9GMp7sgQX5D4SpDf_wm4jl88vi1CsI_7q0ZXNujeBBg/exec';
function getConfig() {
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem('vammo_config')) || {}; } catch {}
  if (!cfg.webhookUrl) cfg.webhookUrl = DEFAULT_WEBHOOK_URL;
  return cfg;
}
function saveConfig(c) {
  try { localStorage.setItem('vammo_config', JSON.stringify(c)); } catch(e) { console.error(e); }
}
function saveRecord(rec) {
  // O histórico local (vammo_registros) NUNCA é lido de volta nem usado pra
  // reenvio — as fotos/assinatura base64 vão direto pro servidor a partir do
  // `rec` em memória. Guardar base64 (3 JPEGs + PNG da assinatura) por até 200
  // registros estourava a cota de ~5MB do localStorage e disparava o alerta de
  // "memória cheia". Persistimos só os metadados leves; fotos viram booleanos.
  const slim = {
    ...rec,
    fotos: { sup: !!rec.fotos?.sup, inf: !!rec.fotos?.inf, elv: !!rec.fotos?.elv },
    assinatura: !!rec.assinatura
  };
  let arr = [];
  try { arr = JSON.parse(localStorage.getItem('vammo_registros')) || []; } catch {}
  arr.unshift(slim);
  if (arr.length > 200) arr = arr.slice(0, 200);
  try {
    localStorage.setItem('vammo_registros', JSON.stringify(arr));
    return true;
  } catch (e) {
    // Sem base64 isso praticamente nunca ocorre; se ocorrer, poda o histórico.
    console.warn('Quota cheia mesmo sem fotos — podando histórico local...', e);
    try {
      localStorage.setItem('vammo_registros', JSON.stringify([slim]));
      return true;
    } catch (e2) {
      console.error('Falha total ao salvar histórico local:', e2);
      return false;
    }
  }
}

// ─── NAVEGAÇÃO ────────────────────────────────────────────────────────────────
function goTo(idx) {
  try {
    document.querySelector('.screen.active')?.classList.remove('active');
    document.getElementById(SCREENS[idx]).classList.add('active');
    curScreen = idx;
    _ultimaTroca = Date.now();
    if (TELAS_FLUXO.indexOf(SCREENS[idx]) >= 0) armaVoltar();
    updateBar();
    VammoUI.updateWizard(SCREENS[idx], S);

    if (idx !== SCREENS.indexOf('screen-fotos')) fechaCamApp();
    if (idx === SCREENS.indexOf('screen-scan')) {
      // só inicia câmera se ainda não houver carrinho identificado
      if (!S.carrinho) startQR();
    } else stopQR();

    if (idx === SCREENS.indexOf('screen-checklist')) renderChecklist();
    if (idx === SCREENS.indexOf('screen-resumo')) renderResumo();
    if (idx === SCREENS.indexOf('screen-assin')) initSig();
    if (idx === SCREENS.indexOf('screen-ok')) { stopQR(); renderOK(); }

    const screenId = SCREENS[idx];
    const isOK = screenId === 'screen-ok';
    const isTipo = screenId === 'screen-tipo';
    const isLogin = screenId === 'screen-login';
    const bb = document.getElementById('bottom-bar');
    if (isLogin || isTipo) {
      bb.innerHTML = ''; // login: sem barra de navegação
    } else if (isOK) {
      // Envio continua em segundo plano. O botão nasce travado 2 s: ele ocupa o mesmo lugar do
      // "Confirmar Registro", e o 2º toque de um toque duplo zerava a tela na hora. (fix 13/11)
      bb.innerHTML = `<button class="btn-novo" id="btn-novo" onclick="resetApp()" disabled style="opacity:.45">➕ Nova Operação</button>`;
      setTimeout(() => { const b = document.getElementById('btn-novo'); if (b) { b.disabled = false; b.style.opacity = '1'; } }, 2000);
    } else {
      bb.innerHTML = `<button class="btn-back" id="btn-back" aria-label="Voltar à etapa anterior" onclick="goBack()" style="${isTipo?'display:none':''}">←</button>
           <button class="btn-next" id="btn-next" onclick="goNext()">Avançar →</button>`;
    }

    updateNextBtn();
    VammoUI.focusScreen(SCREENS[idx]);
  } catch(e) {
    console.error('goTo erro:', e);
    alert('Erro ao navegar: ' + e.message);
  }
}

// Botão/gesto VOLTAR do Android no meio da operação fechava o app (não havia histórico) e tudo
// recomeçava do login. Dentro do fluxo, o voltar agora volta UMA tela (ou fecha a câmera). (fix 13/11)
const TELAS_FLUXO = ['screen-scan', 'screen-checklist', 'screen-fotos', 'screen-assin', 'screen-resumo'];
let _voltarArmado = false;
function armaVoltar() {
  if (_voltarArmado) return;
  try { history.pushState({ vammoFluxo: 1 }, ''); _voltarArmado = true; } catch (_) {}
}
window.addEventListener('popstate', () => {
  _voltarArmado = false;
  const ov = document.getElementById('cam-ov');
  if (ov && !ov.classList.contains('hidden')) { fechaCamApp(); armaVoltar(); return; }
  const lp = document.getElementById('lock-popup');
  if (lp && !lp.classList.contains('hidden')) { closeLockPopup(); armaVoltar(); return; }
  if (TELAS_FLUXO.indexOf(SCREENS[curScreen]) >= 0) { goBack(); armaVoltar(); }
});

let _ultimaTroca = 0;
function goNext() {
  if (!canAdvance()) return;
  // Toque duplo no "Avançar" da assinatura caía direto no "✓ Confirmar Registro" (mesmo lugar)
  // e registrava sem o mecânico ver o resumo. Toque < 600 ms depois de trocar de tela é ignorado. (fix 13/11)
  if (Date.now() - _ultimaTroca < 600) return;
  if (SCREENS[curScreen] === 'screen-scan') consomeLiberacaoManual();
  const maxStep = SCREENS.indexOf('screen-resumo');
  if (curScreen === maxStep) {
    // Toque duplo: o 2º toque caía no "Nova Operação" (mesmo lugar da tela) e apagava a tela de
    // confirmação antes de o mecânico ver se foi. (fix 13/11)
    if (S._enviando) return;
    S._enviando = true;
    const b = document.getElementById('btn-next'); if (b) b.disabled = true;
    submit();
    return;
  }
  if (curScreen < SCREENS.length - 1) goTo(curScreen + 1);
}

function goBack() {
  if (curScreen > 0) goTo(curScreen - 1);
}

function updateBar() {
  const total = 5;
  const step = Math.max(0, curScreen - 2);
  const pct = Math.min(100, (step / total) * 100);
  document.getElementById('prog-fill').style.width = pct + '%';
  const title = STEP_TITLES[curScreen] || '';
  document.getElementById('bar-title').textContent = title;
  const badge = curScreen >= 2 && curScreen <= 6 ? `${curScreen - 1} de ${total}` : '';
  document.getElementById('step-badge').textContent = badge;
}

function updateNextBtn() {
  const btn = document.getElementById('btn-next');
  if (!btn) return;
  const isResumo = curScreen === SCREENS.indexOf('screen-resumo');
  btn.textContent = isResumo ? 'Confirmar registro' : 'Continuar';
  btn.disabled = !canAdvance() || !!S._enviando;
  VammoUI.wizardHint(SCREENS[curScreen], S, sigHasData);
  salvaRascunho(); // toda mudança de estado passa por aqui (marcar ferramenta, foto, tela)
}

function canAdvance() {
  switch (SCREENS[curScreen]) {
    case 'screen-login': return !!S.mecanico;
    case 'screen-tipo': return !!S.tipo;
    // Para check-in: só avança se carrinho ID, terminou verificação e não está locked
    case 'screen-scan': return !!S.carrinho && !S.cartLocked && !S.cartChecking && !S.ncChecking;
    case 'screen-checklist': return checklistComplete();
    case 'screen-fotos': return S.fotos.sup && S.fotos.inf && S.fotos.elv;
    case 'screen-assin': return sigHasData;
    case 'screen-resumo': return true;
    default: return false;
  }
}

// ─── SCREEN: TIPO ─────────────────────────────────────────────────────────────
function selectTipo(tipo) {
  const mudou = S.tipo !== tipo;
  S.tipo = tipo;
  if (!S._rascId) S._rascId = 'R' + Date.now().toString(36);
  goTo(SCREENS.indexOf('screen-scan'));
  // Voltou da tela do carrinho e trocou entrada↔saída: refaz a conferência do carrinho para o
  // novo tipo (senão um checkout passava com a conferência feita para check-in). (fix 13/11)
  if (mudou && S.carrinho) setCart(S.carrinho);
}

// ─── SCREEN: QR ───────────────────────────────────────────────────────────────
// Sem getUserMedia — usa label+input capture (funciona em file://, sem HTTPS)
// jsQR decodifica o QR a partir da foto tirada

// Normaliza nome do carrinho: "mc01", "MC-1", "MC 1", "MC01" → "MC 01"
let _cartGeneration = 0;
function normalizeCartName(nome) { return VammoDomain.normalizeCart(nome); }

// Scanner shared by live camera and photo import.
let _scanner = null;
function getScanner() {
  if (!_scanner) _scanner = VammoScanner.create({
    video: document.getElementById('qr-video'),
    canvas: document.getElementById('qr-canvas'),
    active: () => SCREENS[curScreen] === 'screen-scan' && !S.carrinho,
    status: (message, state) => {
      const el = document.getElementById('qr-status');
      el.textContent = message;
      el.dataset.state = state;
    },
    controls: ({ canTorch, canSwitch, torch }) => {
      const lamp = document.getElementById('qr-torch');
      const camera = document.getElementById('qr-switch');
      if (lamp) { lamp.disabled = !canTorch; lamp.setAttribute('aria-pressed', String(!!torch)); }
      if (camera) camera.disabled = !canSwitch;
    },
    result: handleQRResult
  });
  return _scanner;
}
function startQR() { return getScanner().start(); }
function stopQR() { _scanner?.stop(); }
function handleQRResult(raw) {
  const nome = VammoDomain.cartFromQR(raw);
  if (!nome) return false;
  stopQR();
  setCart(nome);
  document.getElementById('qr-scan-area').style.display = 'none';
  if (navigator.vibrate) try { navigator.vibrate(80); } catch (_) {}
  return true;
}
async function readQRPhoto(input) {
  const file = input.files?.[0];
  if (!file) return;
  await getScanner().readFile(file);
  input.value = '';
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopQR();
  else if (SCREENS[curScreen] === 'screen-scan' && !S.carrinho) startQR();
});
window.addEventListener('pagehide', stopQR);

function confirmManualCart() {
  const inp = document.getElementById('qr-manual-inp');
  const raw = (inp?.value || '').trim();
  if (!raw) return;
  const nome = normalizeCartName(raw);
  stopQR();
  setCart(nome);
  document.getElementById('qr-scan-area').style.display = 'none';
}

function clearCartEvidence() {
  S.fotos = { sup: null, inf: null, elv: null };
  S.assinatura = null; sigHasData = false;
  ['sup', 'inf', 'elv'].forEach(slot => {
    document.getElementById('img-' + slot)?.removeAttribute('src');
    document.getElementById('slot-' + slot)?.classList.remove('done');
    const input = document.getElementById('file-' + slot); if (input) input.value = '';
  });
  document.getElementById('sig-wrap')?.classList.remove('signed');
  const canvas = document.getElementById('sig-canvas');
  if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
}

function resetScan() {
  _cartGeneration++;
  S.carrinho = null;
  clearCartEvidence();
  S.ferramentas = {}; S.openNCs = []; _clIdx = 0; S._manualGrant = null; // nada do carrinho anterior (fix 13/11)
  S.cartLocked = false;
  S.cartChecking = false;
  closeLockPopup();
  const box = document.getElementById('cart-lock-box');
  if (box) box.remove();
  document.getElementById('cart-found-box').style.display = 'none';
  document.getElementById('qr-scan-area').style.display = 'block';
  const st = document.getElementById('qr-status');
  if (st) { st.textContent = '🎯 Aponte para o QR Code'; st.className = 'qr-loading'; }
  const inp = document.getElementById('qr-manual-inp'); if (inp) inp.value = '';
  updateNextBtn();
  startQR();
}

function setCart(num) {
  _cartGeneration++;
  const novo = normalizeCartName(num);
  // Escaneou OUTRO carrinho: as NCs pré-marcadas do anterior iam junto para o checklist deste. (fix 13/11)
  if (S.carrinho && novo !== S.carrinho) { clearCartEvidence(); S.ferramentas = {}; S.openNCs = []; _clIdx = 0; S._manualGrant = null; }
  S.carrinho = novo; // garante formato canônico
  aplicarPerfilCarrinho(S.carrinho);   // checklist = ferramentas do perfil do carrinho
  atualizaPerfilDoCarrinho(S.carrinho); // e confere no servidor (perfil trocado no gestor vale já neste scan)
  S.cartLocked = false; // reseta status
  S.cartChecking = false;
  document.getElementById('cart-num-display').textContent = S.carrinho;
  VammoUI.updateWizard(SCREENS[curScreen], S);
  document.getElementById('cart-found-box').style.display = 'block';
  // limpa box de status antigo
  const box = document.getElementById('cart-lock-box');
  if (box) box.remove();
  updateNextBtn();
  // Para check-in: valida se o carrinho não está ocupado por outro
  if (S.tipo === 'checkin') checkCartLock(S.carrinho);
  // Para checkout: confere se o carrinho está mesmo aberto (e com quem). (fix 13/11)
  else if (S.tipo === 'checkout') checkCartCheckout(S.carrinho);
  // Sempre: pré-carrega NCs abertas pra esse carrinho (persistem entre operações)
  loadOpenNCs(S.carrinho);
}

// Carrega NCs abertas do servidor e marca as ferramentas no estado local
// como nao_ok com flag _persistent (pra distinguir das que o user marcou agora)
function loadOpenNCs(cart) {
  const generation = _cartGeneration;
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  S.openNCs = []; // pendentes
  S.ncChecking = true;
  updateNextBtn();
  gasGet(cfg.webhookUrl, 'action=openNCs&cart=' + encodeURIComponent(cart), (data, err) => {
    if (generation !== _cartGeneration || S.carrinho !== cart) return;
    S.ncChecking = false;
    updateNextBtn();
    if (err || !data || !Array.isArray(data.ncs)) return;
    if (S.carrinho !== cart) return; // NCs de um carrinho anterior não marcam o checklist do atual (fix 13/11)
    S.openNCs = data.ncs;
    data.ncs.forEach(nc => {
      // só pré-marca se o user ainda não tocou nessa ferramenta nesta sessão
      if (!S.ferramentas[nc.ferramenta] || S.ferramentas[nc.ferramenta]._persistent && S.ferramentas[nc.ferramenta]._resolvedByMec) {
        S.ferramentas[nc.ferramenta] = {
          status: 'nao_ok',
          motivo: nc.motivo || 'nc',
          _persistent: true,
          _origMec: nc.mecanico_original || '',
          _origTs: nc.ts || ''
        };
      }
    });
    // se já está na tela de checklist, re-renderiza
    if (SCREENS[curScreen] === 'screen-checklist') {
      renderCurrentCategory();
      updateStats();
      updateClProgress();
    }
    updateNextBtn();
  });
}

// Consulta GAS: o carrinho tem checkin sem checkout? Se sim e for outro usuário, bloqueia.
function checkCartLock(cartName) {
  const generation = _cartGeneration;
  const cfg = getConfig();
  if (!cfg.webhookUrl) return; // sem servidor, não tem como verificar
  const foundBox = document.getElementById('cart-found-box');
  if (!foundBox) return;

  // Botão Avançar fica desabilitado durante a checagem
  S.cartChecking = true;
  updateNextBtn();

  // Status inline (acima do botão Avançar)
  let statusBox = document.createElement('div');
  statusBox.id = 'cart-lock-box';
  statusBox.style.cssText = 'margin-top:10px;padding:12px 14px;border-radius:10px;border:1px solid var(--bd);background:var(--c2);font-size:13px;color:var(--gr);text-align:center;';
  statusBox.innerHTML = '<span class="spinner" style="display:inline-block;width:14px;height:14px;border:2px solid var(--bd);border-top-color:var(--az);border-radius:50%;vertical-align:middle;margin-right:6px;animation:spin 0.8s linear infinite;"></span> Verificando se o carrinho está livre...';
  foundBox.appendChild(statusBox);

  gasGet(cfg.webhookUrl, 'action=cartstatus&cart=' + encodeURIComponent(cartName) + '&_=' + Date.now(), (data, err) => {
    if (generation !== _cartGeneration || S.carrinho !== cartName || S.tipo !== 'checkin') return; // resposta atrasada de outro carrinho/operação (fix 13/11)
    S.cartChecking = false;
    // Exceção no servidor vinha como {status:'free', error} = "livre" falso; agora é 'error'. (fix 13/11)
    if (err || !data || data.error || (data.status !== 'free' && data.status !== 'occupied')) {
      statusBox.style.cssText = 'margin-top:10px;padding:10px 12px;border-radius:10px;border:1px solid var(--yw);background:rgba(245,158,11,.1);font-size:12px;color:var(--yw);text-align:center;';
      statusBox.textContent = '⚠️ Não consegui verificar status do carrinho (offline?) — siga com cuidado';
      updateNextBtn();
      return;
    }
    if (data.status === 'free') {
      statusBox.style.cssText = 'margin-top:10px;padding:10px 12px;border-radius:10px;border:1px solid var(--gn);background:rgba(34,197,94,.1);font-size:13px;color:var(--gn);text-align:center;font-weight:700;';
      statusBox.textContent = '✅ Carrinho livre para check-in';
      updateNextBtn();
      return;
    }
    if (data.status === 'occupied') {
      const mec = String(data.mecanico || '').toLowerCase();
      const u = getStoredUser();
      const me = u ? u.email.toLowerCase() : '';
      const quando = quandoTrava(data.ts);
      const isSelf = mec && mec === me;
      S._travaTs = data.ts || '';
      // Bloqueia em qualquer caso (mesmo se for o próprio mecânico — ele precisa fazer checkout primeiro)
      statusBox.style.cssText = 'margin-top:10px;padding:10px 12px;border-radius:10px;border:1px solid var(--rd);background:rgba(239,68,68,.12);font-size:12px;color:var(--rd);text-align:center;font-weight:700;';
      statusBox.innerHTML = `🔒 ${isSelf ? 'Você já está logado neste carrinho' : 'Ocupado por ' + mec}`;
      S.cartLocked = true;
      updateNextBtn();
      openLockPopup(mec, quando, isSelf);
      if (navigator.vibrate) try { navigator.vibrate([200, 100, 200]); } catch(_) {}
    }
  });
}

// CHECKOUT sem conferência deixava fechar carrinho que ninguém abriu ou que está com outra pessoa
// (13/11 07:54: checkout do MC 46, que nunca teve check-in, por quem queria fazer check-in — 19 min
// depois ele abriu o MC 33). Livre = bloqueia e oferece trocar para check-in; com outra pessoa =
// pede confirmação explícita; sem resposta do servidor = deixa seguir com aviso. (fix 13/11)
function checkCartCheckout(cartName) {
  const generation = _cartGeneration;
  const cfg = getConfig();
  if (!cfg.webhookUrl) return;
  const foundBox = document.getElementById('cart-found-box');
  if (!foundBox) return;
  S.cartChecking = true;
  updateNextBtn();
  const statusBox = document.createElement('div');
  statusBox.id = 'cart-lock-box';
  statusBox.style.cssText = 'margin-top:10px;padding:12px 14px;border-radius:10px;border:1px solid var(--bd);background:var(--c2);font-size:13px;color:var(--gr);text-align:center;';
  statusBox.textContent = '⏳ Conferindo se este carrinho está com você...';
  foundBox.appendChild(statusBox);
  gasGet(cfg.webhookUrl, 'action=cartstatus&cart=' + encodeURIComponent(cartName) + '&_=' + Date.now(), (data, err) => {
    if (generation !== _cartGeneration || S.carrinho !== cartName || S.tipo !== 'checkout') return; // trocou de carrinho/operação no meio
    S.cartChecking = false;
    const u = getStoredUser();
    const me = u ? String(u.email || '').toLowerCase() : '';
    if (err || !data || data.error || (data.status !== 'free' && data.status !== 'occupied')) {
      statusBox.style.cssText = 'margin-top:10px;padding:10px 12px;border-radius:10px;border:1px solid var(--yw);background:rgba(245,158,11,.1);font-size:12px;color:var(--yw);text-align:center;';
      statusBox.textContent = '⚠️ Não consegui conferir no servidor (internet?) — confira se o carrinho é mesmo o seu antes de seguir.';
      updateNextBtn();
      return;
    }
    const mec = String(data.mecanico || '').toLowerCase();
    if (data.status === 'occupied' && (!mec || mec === me)) {
      statusBox.style.cssText = 'margin-top:10px;padding:10px 12px;border-radius:10px;border:1px solid var(--gn);background:rgba(34,197,94,.1);font-size:13px;color:var(--gn);text-align:center;font-weight:700;';
      statusBox.textContent = '✅ Carrinho está com você — pode fazer o checkout';
      updateNextBtn();
      return;
    }
    S.cartLocked = true;
    if (data.status === 'free') {
      statusBox.style.cssText = 'margin-top:10px;padding:12px;border-radius:10px;border:1px solid var(--rd);background:rgba(239,68,68,.12);font-size:13px;color:var(--rd);text-align:center;font-weight:700;';
      // Aviso com escolha, não bloqueio: 101 saídas em carrinho "livre" em 30 dias eram devolução de
      // verdade (entrada esquecida ou perdida). Só não pode passar calado. (fix 13/11)
      statusBox.innerHTML = '🚫 Este carrinho está LIVRE — não tem check-in aberto.<br><span style="font-weight:500;color:var(--w2)">Você queria PEGAR o carrinho (check-in)?</span>' +
        '<button type="button" onclick="trocarParaCheckin()" style="display:block;width:100%;margin-top:10px;padding:12px;border:none;border-radius:10px;background:var(--az);color:var(--bk);font-weight:800;font-size:14px;cursor:pointer;">Fazer CHECK-IN neste carrinho</button>' +
        '<button type="button" onclick="confirmarCheckoutDeOutro()" style="display:block;width:100%;margin-top:8px;padding:10px;border:1px solid var(--bd);border-radius:10px;background:transparent;color:var(--gr);font-weight:700;font-size:13px;cursor:pointer;">Não — estou devolvendo (esqueci de fazer a entrada)</button>';
    } else {
      const quando = quandoTrava(data.ts);
      statusBox.style.cssText = 'margin-top:10px;padding:12px;border-radius:10px;border:1px solid var(--yw);background:rgba(245,158,11,.12);font-size:13px;color:var(--yw);text-align:center;font-weight:700;';
      statusBox.innerHTML = '⚠️ Este carrinho está com <b>' + escHtml(mec) + '</b>' + (quando ? ' desde ' + quando : '') + '.<br><span style="font-weight:500;color:var(--w2)">Só faça o checkout se você está devolvendo o carrinho dele.</span>' +
        '<button type="button" onclick="confirmarCheckoutDeOutro()" style="display:block;width:100%;margin-top:10px;padding:12px;border:1px solid var(--yw);border-radius:10px;background:transparent;color:var(--yw);font-weight:800;font-size:14px;cursor:pointer;">Sim, estou devolvendo este carrinho</button>';
    }
    updateNextBtn();
    if (navigator.vibrate) try { navigator.vibrate([200, 100, 200]); } catch(_) {}
  });
}
function trocarParaCheckin() {
  const cart = S.carrinho;
  if (!cart) return;
  S.tipo = 'checkin';
  setCart(cart); // refaz a conferência como check-in (trava de ocupado etc.)
}
function confirmarCheckoutDeOutro() {
  S.cartLocked = false;
  const box = document.getElementById('cart-lock-box');
  if (box) { box.style.borderColor = 'var(--gn)'; box.style.color = 'var(--gn)'; box.textContent = '✅ Ok — devolução (checkout) em nome de ' + (S.mecanico || 'você') + '.'; }
  updateNextBtn();
}
function escHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c])); }

function openLockPopup(mec, quando, isSelf) {
  const pop = document.getElementById('lock-popup');
  if (!pop) return;
  const titleEl = document.getElementById('lock-popup-title');
  const lineEl  = document.getElementById('lock-popup-line');
  const mecEl   = document.getElementById('lock-popup-mec');
  const whenEl  = document.getElementById('lock-popup-when');
  const actEl   = document.getElementById('lock-popup-action');
  if (titleEl) titleEl.textContent = isSelf ? 'Você já está logado' : 'Carrinho Ocupado';
  if (lineEl)  lineEl.textContent  = isSelf ? 'Você tem este carrinho aberto desde:' : 'Logado por:';
  if (mecEl) {
    mecEl.textContent = isSelf ? '' : mec;
    mecEl.style.display = isSelf ? 'none' : 'block';
  }
  if (whenEl) whenEl.textContent = quando ? 'desde ' + quando : '';
  if (actEl) {
    // Dono preso no próprio check-in esquecido: antes tinha de fazer uma SAÍDA inteira (checklist +
    // 3 fotos + assinatura) só para poder fazer a ENTRADA — justamente a etapa que trava. Agora ele
    // fecha a sessão antiga num toque (registro sem fotos, como o "Forçar checkout", com log). (fix 13/11)
    actEl.innerHTML = isSelf
      ? 'Você esqueceu de fazer a saída da última vez.<br>' +
        '<button type="button" id="lp-self-btn" onclick="fechaMinhaSessao()" style="display:block;width:100%;margin-top:10px;padding:13px;border:none;border-radius:10px;background:var(--az);color:var(--bk);font-weight:800;font-size:14px;cursor:pointer;">Fechar a sessão antiga e fazer o check-in agora</button>' +
        '<div id="lp-self-msg" style="font-size:12px;margin-top:8px;"></div>'
      : '⚠️ <strong>Chame o supervisor</strong> para liberar este carrinho via <em>"Forçar Checkout"</em> no app do gestor.';
  }
  pop.classList.remove('hidden');
}
// "desde 16/06/2026 (150 dias)" — sem o ano, trava de junho parecia de ontem.
function quandoTrava(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d)) return '';
  const dias = Math.floor((Date.now() - d.getTime()) / 86400000);
  const txt = d.toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: dias > 300 ? 'numeric' : undefined });
  return txt + (dias >= 1 ? ' (há ' + dias + ' dia' + (dias > 1 ? 's' : '') + ')' : '');
}
function logAcaoMec(acao, detalhes, cart) {
  try {
    const url = getConfig().webhookUrl; if (!url) return;
    const sc = document.createElement('script');
    const cbn = '_lg_' + Date.now() + Math.random().toString(36).slice(2, 7);
    window[cbn] = () => { delete window[cbn]; if (sc.parentNode) sc.parentNode.removeChild(sc); };
    sc.onerror = window[cbn];
    const me = (getStoredUser() || {}).email || S.mecanico || '';
    sc.src = url + '?action=logAdd&acao=' + encodeURIComponent(acao) + '&email=' + encodeURIComponent(me) +
      '&nome=' + encodeURIComponent(me) + '&base=' + encodeURIComponent(baseDoCarrinho(cart)) +
      '&detalhes=' + encodeURIComponent(detalhes) + '&origem=' + encodeURIComponent(papelDoEmail(me)) + '&callback=' + cbn;
    document.head.appendChild(sc);
  } catch (_) {}
}
function fechaMinhaSessao() {
  const cart = S.carrinho;
  const me = String((getStoredUser() || {}).email || '').toLowerCase();
  const btn = document.getElementById('lp-self-btn');
  const msg = document.getElementById('lp-self-msg');
  if (!cart || !me) return;
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Fechando a sessão antiga...'; }
  const desde = quandoTrava(S._travaTs);
  const id = 'VMO-AUTO-' + Date.now().toString(36).toUpperCase();
  const params = 'action=post&id=' + encodeURIComponent(id) + '&ts=' + encodeURIComponent(new Date().toISOString()) +
    '&tipo=checkout&carrinho=' + encodeURIComponent(cart) + '&turno=&mecanico=' + encodeURIComponent(me) +
    '&nc_count=0&nc_list=&fotos=000&assinatura=0' + deviceQuery(storedDevice());
  gasGet(getConfig().webhookUrl, params, (data, err) => {
    if (!data || !data.success) {
      if (btn) { btn.disabled = false; btn.textContent = 'Tentar de novo'; }
      if (msg) { msg.style.color = 'var(--rd)'; msg.textContent = 'Não consegui fechar (' + (err || 'sem resposta') + '). Tente de novo ou chame o supervisor.'; }
      return;
    }
    logAcaoMec('cart_autoclose_self', cart + ' · sessão aberta ' + desde + ' fechada pelo próprio mecânico ao fazer novo check-in · ' + id, cart);
    closeLockPopup();
    if (S.carrinho === cart) setCart(cart); // refaz a conferência — agora deve vir livre
  });
}
function closeLockPopup() {
  document.getElementById('lock-popup')?.classList.add('hidden');
}

// ─── AUTH (Google Sign-In + fallback picker) ──────────────────────────────────
function getStoredUser() {
  try { return JSON.parse(localStorage.getItem('vammo_user') || 'null'); } catch { return null; }
}
function setStoredUser(u) {
  if (u) localStorage.setItem('vammo_user', JSON.stringify(u));
  else   localStorage.removeItem('vammo_user');
}

// ─── APARELHO (Headwind) ──────────────────────────────────────────────────────
// O ícone do check-in no launcher abre um arquivo que o Headwind grava no próprio celular com o
// IMEI e o número do aparelho, e esse arquivo abre esta página com ?hw_imei=&hw_num=. O dado fica
// guardado neste navegador: o localStorage é deste celular, então continua valendo quando o app é
// aberto por outro caminho. Cada registro leva o aparelho para o líder ver quem usa cada celular.
const DEVICE_KEY = 'vammo_device';
function deviceFromUrl(search) {
  const q = new URLSearchParams(search || '');
  if (!q.has('hw_imei') && !q.has('hw_num')) return null;
  const imei = String(q.get('hw_imei') || '').replace(/\D/g, '');
  const numero = String(q.get('hw_num') || '').trim().slice(0, 40);
  const dev = {
    imei: imei.length >= 14 && imei.length <= 17 ? imei : '',
    // Arquivo que o Headwind não processou chega com o marcador literal: não é um número de aparelho.
    numero: numero && numero !== 'DEVICE_NUMBER' ? numero : ''
  };
  return dev.imei || dev.numero ? dev : { imei: '', numero: '' };
}
function captureDevice() {
  try {
    const dev = deviceFromUrl(location.search);
    if (!dev) return;
    if (dev.imei || dev.numero) localStorage.setItem(DEVICE_KEY, JSON.stringify({ ...dev, ts: new Date().toISOString() }));
    const q = new URLSearchParams(location.search);
    ['hw_imei', 'hw_num', 'hw_v'].forEach(k => q.delete(k));
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  } catch {}
}
function storedDevice() {
  try {
    const d = JSON.parse(localStorage.getItem(DEVICE_KEY) || 'null');
    return d && (d.imei || d.numero) ? { imei: String(d.imei || ''), numero: String(d.numero || '') } : null;
  } catch { return null; }
}
function deviceQuery(dev) {
  return dev ? '&aparelho_imei=' + encodeURIComponent(dev.imei || '') + '&aparelho_num=' + encodeURIComponent(dev.numero || '') : '';
}
captureDevice();
function emailDisplayName(email) {
  const local = String(email||'').split('@')[0] || '';
  return local.split('.').filter(Boolean).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}
function decodeJwtPayload(token) {
  try {
    const part = token.split('.')[1];
    const json = atob(part.replace(/-/g,'+').replace(/_/g,'/'));
    return JSON.parse(decodeURIComponent(escape(json)));
  } catch { return null; }
}

function isEmailAllowed(email) {
  const e = String(email||'').toLowerCase();
  if (!e) return false;
  const allow = new Set([
    ...GESTORES_EMAILS.map(x => x.toLowerCase()),
    ...getColab().map(x => x.toLowerCase())
  ]);
  return allow.has(e);
}

function authedAs(email, name) {
  const e = String(email||'').toLowerCase();
  if (!e) return false;
  if (!isEmailAllowed(e)) {
    const st = document.getElementById('login-status');
    if (st) {
      st.innerHTML = `❌ <b>${e}</b><br>não está na lista de colaboradores autorizados.<br>Peça ao gestor para cadastrar seu e-mail.`;
      st.style.color = 'var(--rd)';
    }
    return false;
  }
  S.mecanico = e;
  setStoredUser({ email: e, name: name || emailDisplayName(e), ts: new Date().toISOString() });
  document.dispatchEvent(new Event('vammo:user-authenticated'));
  updateUserChip();
  const r = rascunhoPendente(e);
  if (r) { retomaRascunho(r); return true; } // recarregou no meio de uma operação (fix 13/11)
  // pula direto pra tela de tipo
  goTo(SCREENS.indexOf('screen-tipo'));
  return true;
}

function handleCredentialResponse(resp) {
  if (!resp || !resp.credential) return;
  window.VammoNCFlow?.setCredential(resp.credential);
  const p = decodeJwtPayload(resp.credential);
  if (!p) return;
  const email = String(p.email||'').toLowerCase();
  // 1ª tentativa: valida com lista local; se rejeitar, busca lista atualizada do servidor e tenta de novo
  if (isEmailAllowed(email)) { authedAs(email, p.name); return; }
  const st = document.getElementById('login-status');
  if (st) { st.innerHTML = '⏳ Verificando autorização no servidor...'; st.style.color = 'var(--gr)'; }
  syncColabFromGAS((ok) => {
    if (ok && isEmailAllowed(email)) { authedAs(email, p.name); return; }
    // ainda não tem acesso — mostra erro
    authedAs(email, p.name); // chama de novo só pra mostrar o "❌ não está na lista" canônico
  });
}

function initGoogleAuth(retryCount) {
  retryCount = retryCount || 0;
  if (!window.google || !google.accounts || !google.accounts.id) {
    if (retryCount > 25) { // ~5s
      document.getElementById('login-status').innerHTML = '⚠️ Falha ao carregar o Google Sign-In.<br>Verifique sua conexão e recarregue a página.';
      document.getElementById('login-status').style.color = 'var(--rd)';
      return;
    }
    return setTimeout(() => initGoogleAuth(retryCount + 1), 200);
  }
  if (!GOOGLE_CLIENT_ID) {
    document.getElementById('login-status').innerHTML = '⚠️ Client ID não configurado.<br>Avise o gestor.';
    document.getElementById('login-status').style.color = 'var(--rd)';
    return;
  }
  try {
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: handleCredentialResponse,
      ux_mode: 'popup',
      auto_select: false,
      hd: 'vammo.com' // restringe ao domínio vammo.com no Google
    });
    google.accounts.id.renderButton(
      document.getElementById('gsi-button-wrap'),
      { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: 280 }
    );
  } catch (e) {
    console.error('GSI init falhou:', e);
    document.getElementById('login-status').innerHTML = '⚠️ Google login indisponível.<br>Recarregue ou avise o gestor.';
    document.getElementById('login-status').style.color = 'var(--rd)';
  }
}

function updateUserChip() {
  const u = getStoredUser();
  const chip = document.getElementById('user-chip');
  const lbl  = document.getElementById('user-chip-email');
  if (!chip || !lbl) return;
  if (u && u.email) {
    lbl.textContent = u.email;
    chip.style.display = 'flex';
  } else {
    chip.style.display = 'none';
  }
}

function doLogout() {
  if (!confirm('Sair / trocar de usuário?')) return;
  setStoredUser(null);
  S.mecanico = null;
  if (window.google && google.accounts && google.accounts.id) {
    try { google.accounts.id.disableAutoSelect(); } catch {}
  }
  updateUserChip();
  // reseta toda a operação atual
  resetApp();
  goTo(SCREENS.indexOf('screen-login'));
  renderResumeBox();
}

// Janela da sessão: depois disso, exige login novo (cobre um turno).
const SESSION_MAX_MS = 10 * 60 * 60 * 1000; // 10h

// Mostra "Continuar como X / trocar" quando há sessão válida e recente;
// senão, mostra o botão do Google. Evita o auto-login silencioso (celular
// que troca de dono não pode entrar como o mecânico anterior).
function renderResumeBox() {
  const box  = document.getElementById('resume-box');
  const wrap = document.getElementById('gsi-button-wrap');
  if (!box) return;
  const u = getStoredUser();
  const tsMs = u && u.ts ? new Date(u.ts).getTime() : 0;
  const fresh = u && u.email && isEmailAllowed(u.email) && tsMs && (Date.now() - tsMs < SESSION_MAX_MS);
  if (fresh) {
    box.innerHTML =
      '<div style="text-align:center;font-size:12px;color:var(--gr);margin-bottom:4px;">Continuar conectado como</div>' +
      '<div style="text-align:center;font-weight:800;font-size:15px;color:var(--wh);margin-bottom:16px;word-break:break-all;">' + u.email + '</div>' +
      '<button onclick="continuarComo()" style="display:block;width:100%;max-width:300px;margin:0 auto 10px;padding:14px;border:none;border-radius:12px;background:#00B4E5;color:#001018;font-weight:800;font-size:15px;cursor:pointer;">✓ Sou eu, continuar</button>' +
      '<button onclick="trocarUsuario()" style="display:block;width:100%;max-width:300px;margin:0 auto;padding:11px;border:1px solid var(--bd);border-radius:12px;background:transparent;color:var(--gr);font-weight:600;font-size:13px;cursor:pointer;">Não sou eu / trocar de usuário</button>';
    box.style.display = 'block';
    if (wrap) wrap.style.display = 'none';
  } else {
    if (u) setStoredUser(null); // expirou ou inválido — limpa
    box.style.display = 'none';
    if (wrap) wrap.style.display = 'flex';
  }
}

function continuarComo() {
  const u = getStoredUser();
  if (!u || !u.email || !isEmailAllowed(u.email)) { trocarUsuario(); return; }
  S.mecanico = u.email;
  setStoredUser({ email: u.email, name: u.name, ts: new Date().toISOString() }); // renova a janela
  updateUserChip();
  const r = rascunhoPendente(u.email);
  if (r) { retomaRascunho(r); return; } // a página recarregou no meio de uma operação (fix 13/11)
  goTo(SCREENS.indexOf('screen-tipo'));
}

function trocarUsuario() {
  setStoredUser(null);
  S.mecanico = null;
  if (window.google && google.accounts && google.accounts.id) {
    try { google.accounts.id.disableAutoSelect(); } catch {}
  }
  updateUserChip();
  renderResumeBox(); // agora mostra o botão do Google
  const st = document.getElementById('login-status');
  if (st) { st.textContent = ''; }
}

// ─── SCREEN: CHECKLIST ────────────────────────────────────────────────────────
// ─── CHECKLIST WIZARD (uma categoria por vez, todas as ferramentas da categoria juntas) ─
let _clIdx = 0; // índice da CATEGORIA atual

function catComplete(cat) { return cat.items.every(t => S.ferramentas[t]?.status); }

function renderChecklist() {
  // Na primeira entrada, pula pra primeira categoria com algo pendente
  if (TOOLS[_clIdx] && catComplete(TOOLS[_clIdx])) {
    const next = TOOLS.findIndex(c => !catComplete(c));
    if (next >= 0) _clIdx = next;
  }
  if (_clIdx < 0 || _clIdx >= TOOLS.length) _clIdx = 0;
  renderCurrentCategory();
  updateStats();
  updateClProgress();
}

function renderCurrentCategory() {
  const cat = TOOLS[_clIdx];
  if (!cat) return;
  const card = document.getElementById('cl-current');
  if (!card) return;

  const done = catComplete(cat);
  const isLast = _clIdx === TOOLS.length - 1;
  const total = cat.items.length;
  const okN = cat.items.filter(t => S.ferramentas[t]?.status === 'ok').length;
  const ncN = cat.items.filter(t => S.ferramentas[t]?.status === 'nao_ok').length;
  const pendN = total - okN - ncN;

  // Mensagem do rodapé varia conforme estado e se é última categoria
  // ⚠️ 04/11: "Checklist completo" saía só porque a ÚLTIMA categoria estava completa — com itens
  // sem resposta lá atrás o Avançar ficava travado e o mecânico não sabia onde (Osasco, print 07h37).
  // Agora a última categoria completa com pendência em outra mostra QUAIS faltam e leva até lá.
  const catsPend = TOOLS.map((c, i) => ({ i, cat: c.cat, n: c.items.filter(t => !S.ferramentas[t]?.status).length })).filter(c => c.n);
  let footerHtml = '';
  if (done && !isLast) {
    footerHtml = `<button class="cl-btn-big cl-ok" style="margin-top:10px;" onclick="nextCategory()">
      <span class="cwb-icon">→</span><span>Próxima categoria</span>
    </button>`;
  } else if (done && isLast && catsPend.length) {
    const nPend = catsPend.reduce((a, c) => a + c.n, 0);
    footerHtml = `<div style="margin-top:10px;padding:14px;border-radius:12px;background:rgba(245,158,11,.12);border:1px solid var(--yw);text-align:center;color:var(--yw);font-family:'Barlow Condensed',sans-serif;font-size:14px;font-weight:800;letter-spacing:1px;text-transform:uppercase;">
      ⚠️ Falta${nPend > 1 ? 'm' : ''} ${nPend} ${nPend > 1 ? 'itens' : 'item'} sem resposta em: ${catsPend.map(c => c.cat).join(' · ')}
    </div>
    <button class="cl-btn-big cl-ok" style="margin-top:10px;" onclick="irParaPendente()">
      <span class="cwb-icon">→</span><span>Ir para o que falta</span>
    </button>`;
  } else if (done && isLast) {
    footerHtml = `<div style="margin-top:10px;padding:14px;border-radius:12px;background:rgba(34,197,94,.12);border:1px solid var(--gn);text-align:center;color:var(--gn);font-family:'Barlow Condensed',sans-serif;font-size:14px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;">
      ✅ Checklist completo · clique em <strong>Avançar</strong>
    </div>`;
  }

  card.className = 'cl-card-wizard cw-cat-mode' + (done ? ' done' : '');
  card.innerHTML = `
    <div class="cw-cat">Categoria ${_clIdx + 1} de ${TOOLS.length}</div>
    <div class="cw-name">${cat.cat}</div>
    <div class="cw-cat-meta">${total} item${total>1?'s':''} · ✅ ${okN} · ❌ ${ncN}${done?' · <span style="color:var(--gn);">categoria completa</span>':''}</div>
    <div class="cw-cat-list">
      ${cat.items.map(item => {
        const st = S.ferramentas[item] || {};
        const isOk = st.status === 'ok';
        const isNk = st.status === 'nao_ok';
        const sub = isNk
          ? `<div class="cwi-sub is-nk">❌ ${st._persistent?'NC anterior · ':''}${st.motivo === 'faltando' ? 'Faltando · solicitação após o registro' : 'Quebrado/Danificado'}${st._ncAction==='damage'?' · foto anexada':''}</div>`
          : st._ncAction
            ? `<div class="cwi-sub ${isOk?'is-ok':'is-nk'}">${st._ncAction==='found'?'Encontrada':'Danificada'} · foto anexada</div>`
          : isOk
            ? `<div class="cwi-sub is-ok">✅ OK</div>`
            : `<div class="cwi-sub">Aguardando</div>`;
        return `<div class="cwi-row ${isOk?'is-ok':isNk?'is-nk':''}">
          <div class="cwi-info">
            <div class="cwi-name">${item}</div>
            ${sub}
          </div>
          <div class="cwi-btns">
            <button class="cwi-btn cwi-ok ${isOk?'sel':''}" onclick="setTool('${encodeURIComponent(item)}','ok')" title="OK">✅</button>
            <button class="cwi-btn cwi-nk ${isNk?'sel':''}" onclick="setTool('${encodeURIComponent(item)}','nao_ok')" title="Problema">❌</button>
          </div>
        </div>`;
      }).join('')}
    </div>
    ${pendN ? `<button class="cl-todas-ok-btn" onclick="marcarTodasOk()">
      ✅ ${ncN ? 'Marcar as outras ' + pendN + ' como OK' : 'Marcar todas como OK'}
    </button>` : ''}
    ${footerHtml}
  `;
  // Habilita/desabilita anterior/pular
  const navBtns = document.querySelectorAll('.cl-nav .cl-nav-btn');
  if (navBtns[0]) navBtns[0].disabled = _clIdx === 0;
  if (navBtns[1]) navBtns[1].disabled = _clIdx === TOOLS.length - 1;
}

// Marca como OK só o que está SEM resposta. ⚠️ 04/11: antes marcava a categoria inteira — apagava
// sem aviso o ❌ que o mecânico tinha acabado de marcar, e com NC aberta do servidor só oferecia
// "resolver todas" ou cancelar (e cancelar não marcava nada). Quem queria registrar a falta e seguir
// era obrigado a dar OK na ferramenta que faltava (Osasco, o carrinho com mais NC aberta).
// Fechar NC aberta continua possível, uma a uma, no ✅ do item (setTool pede confirmação).
function marcarTodasOk() {
  const cat = TOOLS[_clIdx];
  if (!cat) return;
  cat.items.forEach(item => {
    if (!S.ferramentas[item]?.status) S.ferramentas[item] = { status: 'ok', motivo: null };
  });
  updateStats();
  updateClProgress();
  renderCurrentCategory();
  updateNextBtn();
}

function updateClProgress() {
  const totItems = TOOLS.flatMap(c => c.items).length;
  const doneItems = TOOLS.flatMap(c => c.items).filter(t => S.ferramentas[t]?.status).length;
  const catsDone = TOOLS.filter(catComplete).length;
  const fill = document.getElementById('cl-progress-fill');
  const lbl  = document.getElementById('cl-progress-label');
  if (fill) fill.style.width = Math.round((doneItems / totItems) * 100) + '%';
  if (lbl)  lbl.textContent = `Categoria ${_clIdx + 1}/${TOOLS.length} · ${catsDone} completas · ${doneItems}/${totItems} itens`;
}

function setTool(encKey, status) {
  const key = decodeURIComponent(encKey);
  // A NC só muda após a confirmação autenticada do servidor.
  if (status === 'ok' && S.ferramentas[key]?._persistent && S.ferramentas[key]?.status === 'nao_ok') {
    if(window.VammoNCChecklist?.capture)window.VammoNCChecklist.capture(key,'found');
    else alert('A resolução de NCs ainda não carregou. Atualize o app antes de confirmar este item.');
    return;
  }
  if (status === 'nao_ok') {
    pendingNCtool = key;
    document.getElementById('modal-tool-name').textContent = key;
    document.getElementById('modal-nc').classList.remove('hidden');
    return;
  }
  S.ferramentas[key] = { status, motivo: null };
  updateStats();
  updateClProgress();
  renderCurrentCategory();
  updateNextBtn();
}

function setMotivo(motivo) {
  if(motivo==='quebrado'){
    if(window.VammoNCChecklist?.capture)window.VammoNCChecklist.capture(pendingNCtool,'damage');
    else alert('A captura da foto ainda não carregou. Atualize o app para registrar a ferramenta quebrada.');
    return;
  }
  const anterior = S.ferramentas[pendingNCtool] || {};
  // Uma nova declaração não apaga uma resolução já confirmada no histórico.
  S.ferramentas[pendingNCtool] = {
    status: 'nao_ok', motivo, _reportedAt: new Date().toISOString(),
    // continua sendo a MESMA NC do servidor — preservar a origem evita que o submit a trate
    // como ocorrência nova
    _persistent: anterior._persistent && !anterior._resolvedByMec && !anterior._receiptId ? true : undefined,
    _origMec: anterior._origMec, _origTs: anterior._origTs
  };
  updateStats();
  updateClProgress();
  renderCurrentCategory();
  updateNextBtn();
  document.getElementById('modal-nc').classList.add('hidden');
  pendingNCtool = null;
}

function cancelNC() {
  document.getElementById('modal-nc').classList.add('hidden');
  pendingNCtool = null;
}

// Leva à 1ª categoria com item sem resposta (rodapé da última categoria quando sobrou pendência)
function irParaPendente() {
  const i = TOOLS.findIndex(c => !catComplete(c));
  if (i < 0) return;
  _clIdx = i;
  renderCurrentCategory();
  updateClProgress();
  document.getElementById('cl-current')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function nextCategory() {
  if (_clIdx < TOOLS.length - 1) _clIdx++;
  renderCurrentCategory();
  updateClProgress();
  // scroll pro topo da categoria
  document.getElementById('cl-current')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function prevCategory() {
  if (_clIdx > 0) _clIdx--;
  renderCurrentCategory();
  updateClProgress();
  document.getElementById('cl-current')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
// Aliases pra compat com botões antigos da nav
function nextTool() { nextCategory(); }
function prevTool() { prevCategory(); }

function updateStats() {
  const all = TOOLS.flatMap(c => c.items);
  const tot = all.length;
  const ok = all.filter(k => S.ferramentas[k]?.status === 'ok').length;
  const nk = all.filter(k => S.ferramentas[k]?.status === 'nao_ok').length;
  const totEl = document.getElementById('st-tot'); if (totEl) totEl.textContent = tot;
  const okEl  = document.getElementById('st-ok');  if (okEl)  okEl.textContent  = ok;
  const nkEl  = document.getElementById('st-nk');  if (nkEl)  nkEl.textContent  = nk;
}

function checklistComplete() {
  const all = TOOLS.flatMap(c => c.items);
  return all.every(k => S.ferramentas[k]?.status);
}

// ─── SCREEN: FOTOS ────────────────────────────────────────────────────────────
// Os slots são <label for="file-xxx"> — o toque abre a câmera nativamente,
// sem nenhum JS intermediário (compatível iOS/Android/file://)
// Processa foto da câmera diretamente do Blob (evita dataURL intermediário
// que dobra o uso de memória). Reduz pra max width e converte pra JPEG q=0.65.
async function fileToResizedDataUrl(file, maxWidth, quality) {
  let bitmap, srcW, srcH, useBitmap = false;
  // 1) Tenta createImageBitmap (mais eficiente — GPU-accelerated em muitos browsers)
  if (typeof createImageBitmap === 'function') {
    // 1ª tentativa: o navegador já decodifica reduzido (foto de 12-50 MP inteira = 48-200 MB de
    // RAM; em celular fraco isso derrubava a aba). Sem suporte às opções, cai no decode inteiro. (fix 13/11)
    try {
      bitmap = await createImageBitmap(file, { resizeWidth: maxWidth, resizeQuality: 'medium' });
      srcW = bitmap.width; srcH = bitmap.height;
      useBitmap = true;
    } catch (e0) {
      try {
        bitmap = await createImageBitmap(file);
        srcW = bitmap.width; srcH = bitmap.height;
        useBitmap = true;
      } catch (e) {
        console.warn('createImageBitmap falhou, fallback:', e);
      }
    }
  }
  // 2) Fallback: Image via objectURL (evita base64 gigante em memória)
  if (!useBitmap) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = url;
      });
      bitmap = img;
      srcW = img.naturalWidth; srcH = img.naturalHeight;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  // 3) Redimensiona via canvas
  const ratio = srcW > maxWidth ? maxWidth / srcW : 1;
  const w = Math.round(srcW * ratio);
  const h = Math.round(srcH * ratio);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, w, h);
  // libera bitmap (importante em mobile)
  if (useBitmap && bitmap.close) try { bitmap.close(); } catch(_) {}
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  // libera canvas
  canvas.width = 0; canvas.height = 0;
  return dataUrl;
}

async function onPhoto(slot, input) {
  const file = input.files[0];
  if (!file) return;
  // Mostra feedback imediato (foto grande pode demorar 1-3s pra processar)
  const slotEl = document.getElementById('slot-' + slot);
  if (slotEl) slotEl.classList.add('loading');
  try {
    let dataUrl;
    try {
      // 800px JPEG q=0.65 (~70-120KB)
      dataUrl = await fileToResizedDataUrl(file, 800, 0.65);
    } catch (e1) {
      console.warn('Resize 800 falhou, tentando 600:', e1);
      // 2ª tentativa mais conservadora pra celulares fracos
      dataUrl = await fileToResizedDataUrl(file, 600, 0.55);
    }
    if (slotEl) slotEl.classList.remove('loading');
    setFoto(slot, dataUrl);
  } catch (err) {
    console.error('Foto ' + slot + ' erro:', err);
    if (slotEl) slotEl.classList.remove('loading');
    // Tenta usar a foto crua (sem resize) como último recurso
    try {
      const rawUrl = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = rej;
        r.readAsDataURL(file);
      });
      setFoto(slot, rawUrl);
    } catch (err2) {
      alert('Não consegui processar a foto.\n\nTente novamente, ou tire uma foto mais simples. Se persistir, feche apps em segundo plano e tente de novo.');
    }
  } finally {
    // Limpa input pra permitir refoto do mesmo slot
    try { input.value = ''; } catch(_) {}
  }
}

function closeCam() {} // mantido por compatibilidade

// Ponto único para gravar uma foto (câmera do app ou do celular): tela + rascunho.
function setFoto(slot, dataUrl) {
  // Arquivo vazio / canvas que falhou virava ✓ com quadro vazio e o servidor ficava sem a foto. (fix 13/11)
  // piso baixo de propósito: foto escura/uniforme legítima pode ter só 2-4 mil caracteres
  if (!/^data:image\/(jpeg|png|webp)/.test(String(dataUrl || '')) || String(dataUrl).length < 600) {
    const el0 = document.getElementById('slot-' + slot); if (el0) el0.classList.remove('loading');
    alert('A foto não saiu. Tire de novo.');
    return false;
  }
  S.fotos[slot] = dataUrl;
  const img = document.getElementById('img-' + slot); if (img) img.src = dataUrl;
  const el = document.getElementById('slot-' + slot);
  if (el) { el.classList.remove('loading'); el.classList.add('done'); }
  if (!S._rascId) S._rascId = 'R' + Date.now().toString(36);
  idbFotos('put', S._rascId + ':' + slot, dataUrl).then(() => salvaRascunho());
  updateNextBtn();
}

// ─── RASCUNHO: a operação em andamento sobrevive à recarga da página ─────────
// 13/11 (Mooca, MC 42/MC 46/Q01): "trava ao fazer check-in e tirar foto". A câmera do celular
// abre FORA do Chrome; em celular com pouca memória o Android mata a aba e, na volta, a página
// recarrega no login — sem carrinho, sem checklist, sem foto (e com a liberação de QR manual já
// gasta). Nada ficava salvo. Agora: checklist/carrinho no localStorage a cada mudança, fotos no
// IndexedDB; ao confirmar "Sou eu, continuar", o app volta para a tela onde estava. (fix 13/11)
const RASC_KEY = 'vammo_rascunho_v1';
const RASC_TTL_MS = 3 * 60 * 60 * 1000;
const RASC_TELAS = ['screen-checklist', 'screen-fotos', 'screen-assin', 'screen-resumo'];
let _rascPausado = false;
function idbFotos(op, key, val) {
  return new Promise((resolve) => {
    try {
      if (!window.indexedDB) return resolve(null);
      const req = indexedDB.open('vammo_rascunho', 1);
      req.onupgradeneeded = () => { try { req.result.createObjectStore('fotos'); } catch (_) {} };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        const db = req.result;
        let tx;
        try { tx = db.transaction('fotos', op === 'get' ? 'readonly' : 'readwrite'); } catch (e) { db.close(); return resolve(null); }
        const st = tx.objectStore('fotos');
        let r = null;
        if (op === 'put') r = st.put(val, key);
        else if (op === 'get') r = st.get(key);
        else if (op === 'clear') r = st.clear();
        tx.oncomplete = () => { db.close(); resolve(r && op === 'get' ? r.result : true); };
        tx.onerror = tx.onabort = () => { db.close(); resolve(null); };
      };
    } catch (e) { resolve(null); }
  });
}
function salvaRascunho() {
  try {
    if (_rascPausado || S._enviando) return;
    const tela = SCREENS[curScreen];
    if (!S.tipo || !S.carrinho || !S.mecanico || RASC_TELAS.indexOf(tela) < 0) return;
    if (!S._rascId) S._rascId = 'R' + Date.now().toString(36);
    localStorage.setItem(RASC_KEY, JSON.stringify({
      v: 1, id: S._rascId, ts: Date.now(), email: S.mecanico, tipo: S.tipo, carrinho: S.carrinho,
      ferramentas: S.ferramentas || {}, openNCs: S.openNCs || [], clIdx: _clIdx, tela,
      fotos: { sup: !!S.fotos.sup, inf: !!S.fotos.inf, elv: !!S.fotos.elv }
    }));
  } catch (e) { console.warn('rascunho não salvo:', e); }
}
function limpaRascunho() {
  try { localStorage.removeItem(RASC_KEY); } catch (_) {}
  idbFotos('clear');
}
function rascunhoPendente(email) {
  try {
    const r = JSON.parse(localStorage.getItem(RASC_KEY) || 'null');
    if (!r || r.v !== 1 || !r.tipo || !r.carrinho) return null;
    if (Date.now() - (r.ts || 0) > RASC_TTL_MS) { limpaRascunho(); return null; }
    if (String(r.email || '').toLowerCase() !== String(email || '').toLowerCase()) return null;
    return r;
  } catch (_) { return null; }
}
async function retomaRascunho(r) {
  _rascPausado = true;
  try {
    S.tipo = r.tipo; S.carrinho = r.carrinho; S._rascId = r.id;
    S.ferramentas = r.ferramentas || {}; S.openNCs = r.openNCs || [];
    S.cartLocked = false; S.cartChecking = false;
    aplicarPerfilCarrinho(S.carrinho);
    mostraPerfil(S.carrinho);
    _clIdx = r.clIdx || 0;
    const num = document.getElementById('cart-num-display'); if (num) num.textContent = S.carrinho;
    const found = document.getElementById('cart-found-box'); if (found) found.style.display = 'block';
    const area = document.getElementById('qr-scan-area'); if (area) area.style.display = 'none';
    for (const s of ['sup', 'inf', 'elv']) {
      if (!r.fotos || !r.fotos[s]) continue;
      const d = await idbFotos('get', r.id + ':' + s);
      if (d) {
        S.fotos[s] = d;
        const img = document.getElementById('img-' + s); if (img) img.src = d;
        const el = document.getElementById('slot-' + s); if (el) el.classList.add('done');
      }
    }
  } finally { _rascPausado = false; }
  let tela = r.tela;
  // assinatura não fica salva: quem estava na assinatura/confirmação volta para assinar
  if (tela === 'screen-assin' || tela === 'screen-resumo')
    tela = (S.fotos.sup && S.fotos.inf && S.fotos.elv) ? 'screen-assin' : 'screen-fotos';
  goTo(SCREENS.indexOf(RASC_TELAS.indexOf(tela) >= 0 ? tela : 'screen-checklist'));
  loadOpenNCs(S.carrinho);
  const nFotos = ['sup', 'inf', 'elv'].filter(s => S.fotos[s]).length;
  const min = Math.max(1, Math.round((Date.now() - (r.ts || Date.now())) / 60000));
  avisoRetomada(`↩ Continuando o ${S.tipo === 'checkin' ? 'CHECK-IN' : 'CHECKOUT'} do ${S.carrinho} de onde parou` +
    (tela === 'screen-fotos' ? ` (${nFotos}/3 fotos)` : '') + ` — salvo há ${min < 60 ? min + ' min' : Math.floor(min / 60) + ' h ' + (min % 60) + ' min'}`);
  reconfereRetomada(S.carrinho, S.tipo);
}
// Enquanto a operação estava parada o carrinho pode ter mudado no servidor (outro pegou, o
// supervisor forçou). Se a conferência do tipo não passa mais, volta à tela do carrinho — com o
// checklist e as fotos guardados — e mostra o aviso de lá. (fix 13/11)
function reconfereRetomada(cart, tipo) {
  const url = getConfig().webhookUrl; if (!url) return;
  gasGet(url, 'action=cartstatus&cart=' + encodeURIComponent(cart) + '&_=' + Date.now(), (d) => {
    if (!d || d.error || (d.status !== 'free' && d.status !== 'occupied') || S.carrinho !== cart || S.tipo !== tipo) return;
    const me = String((getStoredUser() || {}).email || '').toLowerCase();
    const mec = String(d.mecanico || '').toLowerCase();
    const mudou = tipo === 'checkin' ? d.status === 'occupied'
                                     : (d.status === 'free' || (mec && mec !== me));
    if (!mudou) return;
    fechaAvisoRetomada();
    goTo(SCREENS.indexOf('screen-scan'));
    setCart(cart); // mesmo carrinho: mantém checklist e fotos; refaz a conferência com aviso
  });
}
function avisoRetomada(txt) {
  let el = document.getElementById('aviso-retomada');
  if (!el) {
    el = document.createElement('div');
    el.id = 'aviso-retomada';
    el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:92px;z-index:8000;background:#0f2a35;border:1px solid var(--az);border-radius:12px;padding:12px 14px;color:var(--wh);font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.5);';
    document.body.appendChild(el);
  }
  el.innerHTML = '<div style="font-weight:800;margin-bottom:8px;">' + escHtml(txt) + '</div>' +
    '<div style="display:flex;gap:8px;"><button type="button" onclick="fechaAvisoRetomada()" style="flex:1;padding:10px;border:none;border-radius:8px;background:var(--az);color:var(--bk);font-weight:800;cursor:pointer;">OK</button>' +
    '<button type="button" onclick="descartaRascunho()" style="flex:1;padding:10px;border:1px solid var(--bd);border-radius:8px;background:transparent;color:var(--gr);font-weight:700;cursor:pointer;">Começar de novo</button></div>';
  el.style.display = 'block';
  clearTimeout(el._t); el._t = setTimeout(fechaAvisoRetomada, 15000);
}
function fechaAvisoRetomada() { const el = document.getElementById('aviso-retomada'); if (el) el.style.display = 'none'; }
function descartaRascunho() {
  if (!confirm('Descartar o que já foi feito e começar de novo?')) return;
  fechaAvisoRetomada();
  limpaRascunho();
  resetApp();
}

// ─── CÂMERA DO APP (a foto é tirada sem sair do Chrome) ─────────────────────
// O input "capture" abre o app de câmera do Android e manda o Chrome para segundo plano — é
// nesse momento que a aba morre em celular fraco. Aqui a foto sai do vídeo da própria página
// (mesmo getUserMedia do leitor de QR, permissão já dada). A câmera do celular continua como
// alternativa no botão "Câmera do celular" (e o rascunho cobre se a aba morrer). (fix 13/11)
let _camStream = null, _camSlot = null;
const CAM_TITULOS = { sup: 'Gaveta Superior', inf: 'Gaveta Inferior', elv: '5S do Elevador' };
function abrirCamApp(slot, ev) {
  salvaRascunho();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return true; // segue o <label for> → câmera do celular
  if (ev) ev.preventDefault();
  _camSlot = slot;
  const ov = document.getElementById('cam-ov');
  document.getElementById('cam-titulo').textContent = '📸 ' + (CAM_TITULOS[slot] || slot);
  document.getElementById('cam-alt').setAttribute('for', 'file-' + slot);
  const msg = document.getElementById('cam-msg');
  msg.textContent = 'Abrindo a câmera...';
  const shot = document.getElementById('cam-shot'); shot.disabled = true;
  ov.classList.remove('hidden');
  stopQR();
  navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false
  }).then(stream => {
    if (_camSlot !== slot || ov.classList.contains('hidden')) { stream.getTracks().forEach(t => t.stop()); return; }
    _camStream = stream;
    const v = document.getElementById('cam-video');
    v.srcObject = stream;
    // Só libera o botão com um quadro de verdade na tela: os primeiros quadros podem vir pretos e
    // virar "foto" vazia. (fix 13/11)
    const libera = () => { if (_camSlot === slot && _camStream === stream && v.readyState >= 2 && v.videoWidth > 0) { msg.textContent = ''; shot.disabled = false; } };
    return v.play().catch(() => {}).then(() => {
      if (typeof v.requestVideoFrameCallback === 'function') v.requestVideoFrameCallback(() => setTimeout(libera, 250));
      else setTimeout(libera, 500);
      // Um quadro já decodificado também permite captura se não chegar outro callback.
      setTimeout(libera, 1200);
    });
  }).catch(err => {
    console.warn('câmera do app indisponível:', err);
    msg.innerHTML = 'Não consegui abrir a câmera aqui.<br>Toque em <b>📷 Câmera do celular</b> abaixo.';
  });
  return false;
}
function fechaCamApp() {
  const ov = document.getElementById('cam-ov'); if (ov) ov.classList.add('hidden');
  if (_camStream) { _camStream.getTracks().forEach(t => t.stop()); _camStream = null; }
  const v = document.getElementById('cam-video'); if (v) v.srcObject = null;
}
function camAltClick() {
  // vai abrir a câmera do celular: solta a câmera da página antes (senão o app de câmera não abre)
  salvaRascunho();
  fechaCamApp();
}
function capturaCamApp() {
  const v = document.getElementById('cam-video');
  const slot = _camSlot;
  if (!v || !v.videoWidth || !slot) return;
  const MAX = 1024;
  const r = Math.min(1, MAX / Math.max(v.videoWidth, v.videoHeight));
  const w = Math.round(v.videoWidth * r), h = Math.round(v.videoHeight * r);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(v, 0, 0, w, h);
  const d = c.toDataURL('image/jpeg', 0.7);
  c.width = 0; c.height = 0;
  if (navigator.vibrate) try { navigator.vibrate(40); } catch (_) {}
  fechaCamApp();
  setFoto(slot, d);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { salvaRascunho(); fechaCamApp(); stopQR(); return; }
  // Tela apagada/app em segundo plano: o Android corta a câmera e o leitor de QR voltava congelado
  // em "Aponte para o QR" (startQR saía cedo com o stream morto). Reabre limpo. (fix 13/11)
  if (SCREENS[curScreen] === 'screen-scan' && !S.carrinho) startQR();
  atualizaPendentesUI();
});
window.addEventListener('pagehide', () => salvaRascunho());

// ─── SCREEN: ASSINATURA ───────────────────────────────────────────────────────
function initSig() {
  const canvas = document.getElementById('sig-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = (rect.width || 600) * dpr;
  canvas.height = 200 * dpr;
  canvas.style.height = '200px';
  ctx.scale(dpr, dpr);
  // Fundo branco (alguns navegadores/iOS pintam canvas preto por padrão)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  sigHasData = false;
  sigDrawing = false;

  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    if (e.touches) {
      return { x: (e.touches[0].clientX - r.left), y: (e.touches[0].clientY - r.top) };
    }
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function start(e) {
    e.preventDefault();
    sigDrawing = true;
    const p = getPos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }

  function move(e) {
    e.preventDefault();
    if (!sigDrawing) return;
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    if (!sigHasData) {
      sigHasData = true;
      document.getElementById('sig-wrap').classList.add('signed');
      updateNextBtn();
    }
  }

  // PNG da assinatura só ao levantar o dedo — antes era recodificado a cada touchmove (traço
  // travando em celular fraco). (fix 13/11)
  function end(e) {
    e.preventDefault();
    if (sigDrawing && sigHasData) { try { S.assinatura = canvas.toDataURL('image/png'); } catch (_) {} updateNextBtn(); }
    sigDrawing = false;
  }

  canvas.removeEventListener('mousedown', canvas._ms);
  canvas.removeEventListener('mousemove', canvas._mm);
  canvas.removeEventListener('mouseup', canvas._mu);
  canvas.removeEventListener('touchstart', canvas._ts);
  canvas.removeEventListener('touchmove', canvas._tm);
  canvas.removeEventListener('touchend', canvas._te);

  canvas._ms = start; canvas._mm = move; canvas._mu = end;
  canvas._ts = start; canvas._tm = move; canvas._te = end;

  canvas.addEventListener('mousedown', start);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mouseup', end);
  canvas.addEventListener('touchstart', start, { passive: false });
  canvas.addEventListener('touchmove', move, { passive: false });
  canvas.addEventListener('touchend', end, { passive: false });
  // gesto do sistema "rouba" o toque: sem isto ficava sigHasData=true e a assinatura sem imagem (fix 13/11)
  canvas.removeEventListener('touchcancel', canvas._tc);
  canvas._tc = end;
  canvas.addEventListener('touchcancel', end, { passive: false });
}

function clearSig() {
  const canvas = document.getElementById('sig-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
  sigHasData = false;
  S.assinatura = null;
  document.getElementById('sig-wrap').classList.remove('signed');
  updateNextBtn();
}

// ─── SCREEN: RESUMO ───────────────────────────────────────────────────────────
function renderResumo() {
  const ncs = Object.entries(S.ferramentas).filter(([,v]) => v.status === 'nao_ok');
  const tipoBadge = S.tipo === 'checkin'
    ? '<span class="badge bgn">ENTRADA</span>'
    : '<span class="badge byw">SAÍDA</span>';

  let ncHtml = '';
  if (ncs.length > 0) {
    ncHtml = `<div class="res-card">
      <h3>⚠ Não Conformidades (${ncs.length})</h3>
      <div class="nc-list">
        ${ncs.map(([k,v]) => `
          <div class="nc-item">
            <span class="nc-badge ${v.motivo === 'faltando' ? 'nb-f' : 'nb-q'}">
              ${v.motivo === 'faltando' ? 'Faltando' : 'Quebrado'}
            </span>
            ${k}
          </div>
        `).join('')}
      </div>
    </div>`;
  }

  const ok = Object.values(S.ferramentas).filter(v => v.status === 'ok').length;
  const tot = TOOLS.flatMap(c => c.items).length;

  document.getElementById('resumo-body').innerHTML = `
    <div class="res-card">
      <h3>Dados da Operação</h3>
      <div class="res-row"><span class="lbl">Tipo</span><span class="val">${tipoBadge}</span></div>
      <div class="res-row"><span class="lbl">Carrinho</span><span class="val">${S.carrinho}</span></div>
      <div class="res-row"><span class="lbl">Mecânico</span><span class="val">${S.mecanico}</span></div>
      <div class="res-row"><span class="lbl">Checklist</span>
        <span class="val">${ok}/${tot} OK ${ncs.length > 0 ? `· <span style="color:var(--rd)">${ncs.length} prob.</span>` : ''}</span>
      </div>
      <div class="res-row"><span class="lbl">Fotos</span><span class="val"><span class="badge bgn">3 CAPTURADAS</span></span></div>
      <div class="res-row"><span class="lbl">Assinatura</span><span class="val"><span class="badge bgn">COLETADA</span></span></div>
    </div>
    ${ncHtml}
  `;
}

// ─── SUBMIT ───────────────────────────────────────────────────────────────────
async function submit() {
  const ts = new Date().toISOString();
  const id = 'VMO-' + Date.now().toString(36).toUpperCase();
  const ncs = Object.entries(S.ferramentas).filter(([,v]) => v.status === 'nao_ok');

  const rec = {
    id, ts, tipo: S.tipo,
    carrinho: S.carrinho, turno: '', mecanico: S.mecanico,
    ferramentas: S.ferramentas,
    fotos: S.fotos,
    // assinou (sigHasData) mas o PNG não saiu (toque roubado pelo sistema) = ainda é assinatura (fix 13/11)
    assinatura: S.assinatura || (sigHasData ? true : null),
    nc_count: ncs.length
  };
  const aparelho = storedDevice();
  if (aparelho) rec.aparelho = aparelho;

  const persisted = await outboxOp('put', rec.id, { rec, criado: Date.now(), ultimo: Date.now(), tentativas: 0 });
  if (!persisted) {
    S._enviando = false;
    updateNextBtn();
    alert('Não foi possível guardar o registro neste celular. Libere espaço ou saia do modo privado e tente confirmar novamente. Seu preenchimento continua nesta tela.');
    return;
  }
  const saveResult = saveRecord(rec);
  S._saved = rec;
  limpaRascunho(); // operação confirmada pelo mecânico: não há mais o que retomar (fix 13/11)
  logCheckin(rec); // registra no log de auditoria (quem abriu/fechou o carrinho)
  goTo(SCREENS.indexOf('screen-ok'));

  if (saveResult === 'slim') {
    const w = document.getElementById('ok-nc-warn');
    if (w) {
      w.style.display = 'block';
      w.innerHTML = `<div style="background:rgba(245,158,11,.12);border:1px solid var(--yw);border-radius:12px;padding:12px;font-size:13px;color:var(--yw);">
        ⚠️ Memória do celular cheia — fotos/assinatura ficaram só no envio ao servidor (não no histórico local).
      </div>`;
    }
  } else if (saveResult === false) {
    const w = document.getElementById('ok-nc-warn');
    if (w) {
      w.style.display = 'block';
      w.innerHTML = `<div style="background:rgba(239,68,68,.12);border:1px solid var(--rd);border-radius:12px;padding:12px;font-size:13px;color:var(--rd);">
        ❌ Não foi possível salvar localmente. O envio ao servidor ainda vai ser tentado.
      </div>`;
    }
  }

  const cfg = getConfig();
  const statusEl = VammoUI.operationStatus(document.getElementById('ok-sync-status'), rec.id, () => S._saved?.id);

  if (!cfg.webhookUrl) {
    statusEl.textContent = 'Servidor não configurado. O registro está guardado neste celular. Avise o supervisor.';
    statusEl.style.color = 'var(--gr)';
    return;
  }

  statusEl.textContent = '⏳ Enviando (fotos + dados)... pode seguir: fica guardado no celular até o servidor confirmar.';
  statusEl.style.color = 'var(--az)';

  // Guarda o registro completo ANTES de enviar: se a rede ou a aba cair, o app reenvia depois. (fix 13/11)

  // Envio em segundo plano — usuário NÃO precisa esperar.
  if (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
    enviarPost(cfg.webhookUrl, rec, statusEl);
  } else {
    enviarJSONPSemFotos(cfg.webhookUrl, rec, statusEl);
  }
}

// ─── FILA NO CELULAR (outbox) ─────────────────────────────────────────────────
// A tela "Registrado!" aparece antes do envio. Se a rede caía depois, a operação sumia: nada
// ficava guardado para reenviar. Agora o registro COMPLETO (com fotos) fica no IndexedDB até o
// servidor confirmar pelo id; o app reenvia sozinho (ao abrir, ao voltar a internet e a cada
// 2 min), sempre com o MESMO id e só depois de conferir que ainda não chegou. (fix 13/11)
const _emVoo = new Set();
function outboxOp(op, key, val) {
  return new Promise((resolve) => {
    try {
      if (!window.indexedDB) return resolve(op === 'all' ? [] : null);
      const req = indexedDB.open('vammo_outbox', 1);
      req.onupgradeneeded = () => { try { req.result.createObjectStore('recs'); } catch (_) {} };
      req.onerror = () => resolve(op === 'all' ? [] : null);
      req.onsuccess = () => {
        const db = req.result;
        let tx;
        try { tx = db.transaction('recs', op === 'all' ? 'readonly' : 'readwrite'); } catch (e) { db.close(); return resolve(op === 'all' ? [] : null); }
        const st = tx.objectStore('recs');
        let r = null;
        if (op === 'put') r = st.put(val, key);
        else if (op === 'del') r = st.delete(key);
        else if (op === 'all') r = st.getAll();
        tx.oncomplete = () => { db.close(); resolve(op === 'all' ? (r.result || []) : true); };
        tx.onerror = tx.onabort = () => { db.close(); resolve(op === 'all' ? [] : null); };
      };
    } catch (e) { resolve(op === 'all' ? [] : null); }
  });
}
function ncChecklistFieldsForServer(fields) {
  return Object.fromEntries(Object.entries(fields||{}).map(([tool,value])=>{const field={...value};if(field._ncPhoto){delete field._ncPhoto;field._ncPhotoCaptured=true;}return [tool,field];}));
}
async function confirmarPendenciasDoChecklist(record) {
  if(!record)return false;
  if(window.VammoNCChecklist)return VammoNCChecklist.recordConfirmed(record);
  return !Object.values(record.ferramentas||{}).some(field=>field?._ncAction||field?.status==='nao_ok'&&field.motivo==='faltando');
}
function postCompleto(url, rec) {
  // POST com body completo (ferramentas + fotos base64). no-cors: a resposta é opaca.
  const body = {
    id: rec.id, ts: rec.ts, tipo: rec.tipo,
    carrinho: rec.carrinho, turno: rec.turno || '', mecanico: rec.mecanico,
    nc_count: rec.nc_count || 0,
    ferramentas: ncChecklistFieldsForServer(rec.ferramentas),
    fotos: rec.fotos || {},
    assinatura: rec.assinatura ? true : false
  };
  if (rec.aparelho) { body.aparelho_imei = rec.aparelho.imei || ''; body.aparelho_num = rec.aparelho.numero || ''; }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  return fetch(url, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // text/plain evita preflight CORS
    body: JSON.stringify(body),
    signal: controller.signal
  }).finally(() => clearTimeout(timeout));
}
// Procura o registro pelo id no servidor → {achou, comFoto} ou null (sem resposta).
function existeNoServidor(url, rec) {
  return new Promise((resolve) => {
    const desde = new Date(new Date(rec.ts).getTime() - 2 * 60 * 1000).toISOString();
    gasGet(url, 'action=sync&slim=1&desde=' + encodeURIComponent(desde) + '&_=' + Date.now(), (data, err) => {
      const lista = (data && Array.isArray(data.records)) ? data.records : null;
      if (!lista) return resolve(null);
      const a = lista.find(r => r && r.id === rec.id);
      // Já existe registro MAIS NOVO do mesmo carrinho? Reenviar este depois dele reabriria/fecharia o
      // carrinho fora de ordem (o servidor decide o estado pela ordem de chegada). (fix 13/11)
      const k = normalizeCartName(rec.carrinho), t0 = new Date(rec.ts).getTime();
      const posterior = lista.some(r => r && r.id !== rec.id && normalizeCartName(r.carrinho) === k && new Date(r.ts).getTime() > t0);
      resolve({ achou: !!a, posterior, comFoto: !!(a && a.fotos && /^https?:/.test(String(a.fotos.sup || ''))) });
    });
  });
}
async function fimEnvio(id, confirmado) {
  if (S._saved?.id === id && confirmado) {S._serverConfirmedId=id;VammoUI.confirmedOperation();document.dispatchEvent(new CustomEvent('vammo:record-confirmed',{detail:{id,cart:S.carrinho,tipo:S.tipo}}));}
  _emVoo.delete(id);
  if (confirmado) {
    const record=S._saved?.id===id?S._saved:((await outboxOp('all'))||[]).find(item=>item.rec?.id===id)?.rec;
    if(await confirmarPendenciasDoChecklist(record))outboxOp('del', id).then(atualizaPendentesUI);
  }
  else atualizaPendentesUI();
  enableNovaOperacao();
}
let _flushando = false;
async function outboxFlush() {
  if (_flushando) return;
  _flushando = true;
  try {
    const url = getConfig().webhookUrl; if (!url) return;
    const itens = ((await outboxOp('all')) || []).filter(it => it && it.rec)
      .sort((a, b) => String(a.rec.ts).localeCompare(String(b.rec.ts))); // na ordem em que aconteceram
    for (const it of itens) {
      const rec = it.rec;
      if (_emVoo.has(rec.id)) continue;
      if (Date.now() - (it.ultimo || it.criado || 0) < 90000) continue;
      // Registro velho chegando agora reabriria/fecharia o carrinho fora de ordem (o servidor usa a
      // ordem de chegada): passou de 12 h, só confere — não reenvia.
      const velho = Date.now() - new Date(rec.ts).getTime() > 12 * 3600 * 1000;
      const r = await existeNoServidor(url, rec);
      if (r === null) break; // sem internet: tenta no próximo ciclo
      if (r.achou) {
        if(await confirmarPendenciasDoChecklist(rec))await outboxOp('del', rec.id);
        continue;
      }
      if (velho || r.posterior) {
        // Preserve evidence for review; replaying it could change the current cart state.
        it.bloqueado = r.posterior ? 'Existe uma operação mais recente deste carrinho.' : 'O envio está pendente há mais de 12 horas.';
        await outboxOp('put', rec.id, it);
        continue;
      }
      it.tentativas = (it.tentativas || 0) + 1; it.ultimo = Date.now();
      await outboxOp('put', rec.id, it);
      if (it.tentativas <= 3) {
        let foi = false;
        try { await postCompleto(url, rec); foi = true; } catch (_) {}
        if (foi) { // confere logo (o fetch só termina depois de o servidor gravar)
          await new Promise(r => setTimeout(r, 2500));
          const c = await existeNoServidor(url, rec);
          if (c && c.achou&&await confirmarPendenciasDoChecklist(rec)) await outboxOp('del', rec.id);
        }
      } else {
        const ok = await new Promise(res => gasGet(url, paramsJSONP(rec), (d) => res(!!(d && d.success))));
        if (ok&&await confirmarPendenciasDoChecklist(rec)) await outboxOp('del', rec.id);
      }
    }
  } finally { _flushando = false; atualizaPendentesUI(); }
}
async function atualizaPendentesUI() {
  const itens = ((await outboxOp('all')) || []);
  const n = itens.length;
  const revisao = itens.filter(it => it.bloqueado).length;
  let el = document.getElementById('aviso-pendentes');
  const tela = document.getElementById('screen-tipo');
  if (!el && tela) {
    el = document.createElement('div');
    el.id = 'aviso-pendentes';
    el.style.cssText = 'margin:0 0 14px;padding:10px 12px;border-radius:10px;border:1px solid var(--yw);background:rgba(245,158,11,.1);color:var(--yw);font-size:13px;text-align:center;';
    tela.insertBefore(el, tela.firstChild);
  }
  if (!el) return;
  el.style.display = n ? 'block' : 'none';
  el.replaceChildren();
  if (!n) return;
  const message = document.createElement('p');
  message.textContent = revisao
    ? n + ' registro(s) guardado(s) neste celular. ' + revisao + ' precisa(m) de revisão pelo supervisor para preservar a ordem das operações. Baixe os registros e peça ajuda; não refaça a operação.'
    : n + ' registro(s) guardado(s) no celular. O app tenta enviar quando a conexão voltar. Não precisa refazer.';
  const download = document.createElement('button');
  download.type = 'button'; download.className = 'pending-download';
  download.textContent = 'Baixar meus registros pendentes'; download.onclick = baixarPendentes;
  el.append(message, download);
}
async function baixarPendentes() {
  const email = String(S.mecanico || getStoredUser()?.email || '').toLowerCase();
  const itens = ((await outboxOp('all')) || []).filter(it => String(it.rec?.mecanico || '').toLowerCase() === email);
  if (!itens.length) { alert('Não há registros pendentes da sua conta neste celular.'); return; }
  const blob = new Blob([JSON.stringify(itens, null, 2)], { type: 'application/json' });
  baixarJSON(blob, 'vammo-pendentes-' + new Date().toISOString().slice(0, 10) + '.json');
}
window.addEventListener('online', () => outboxFlush());
setInterval(() => outboxFlush(), 2 * 60 * 1000);

function enviarPost(url, rec, statusEl) {
  _emVoo.add(rec.id);
  postCompleto(url, rec).then(() => {
    // no-cors: a resposta é opaca, o .then dispara mesmo se o salvar() falhou no servidor.
    statusEl.textContent = '⏳ Confirmando com o servidor (as fotos sobem em até 1 min)...';
    statusEl.style.color = 'var(--az)';
    confirmarEnvio(url, rec, statusEl);
  }).catch((err) => {
    // A rede pode cair DEPOIS de o servidor receber o POST: reenviar na hora duplicava o
    // registro (um com foto, outro sem). Primeiro procura pelo id; só reenvia se não achar. (fix 13/11)
    console.error('POST falhou — conferindo pelo id antes de reenviar:', err);
    statusEl.textContent = '⏳ Conexão instável — conferindo se chegou...';
    statusEl.style.color = 'var(--yw)';
    confirmarEnvio(url, rec, statusEl);
  });
}

// Confirma o envio PELO ID do registro (action=sync&slim=1&desde=…, ~4 s, poucos KB).
// Antes: cartstatus 2,5 s depois do POST. Um POST com 3 fotos leva mais que isso (upload ao
// Drive), então o app achava que não tinha gravado e reenviava pelo JSONP sem fotos → em 30 dias
// 10 registros em dobro e 20 sem foto; o mecânico lia "use GitHub Pages" e refazia tudo. Agora
// espera até ~1 min em tentativas espaçadas e só então cai no JSONP, com o MESMO id. (fix 13/11)
const CONFIRMA_ESPERAS_MS = [3000, 5000, 7000, 10000, 15000, 20000];
function confirmarEnvio(url, rec, statusEl, tentativa) {
  tentativa = tentativa || 0;
  if (tentativa >= CONFIRMA_ESPERAS_MS.length) {
    statusEl.textContent = '↻ O servidor não confirmou — reenviando os dados (sem fotos)...';
    statusEl.style.color = 'var(--yw)';
    enviarJSONPSemFotos(url, rec, statusEl);
    return;
  }
  setTimeout(() => {
    existeNoServidor(url, rec).then((r) => {
      if (r && r.achou) {
        statusEl.textContent = r.comFoto ? '✅ Confirmado no servidor, com as fotos! Gestor já te vê.'
                                         : '✅ Confirmado no servidor! Gestor já te vê.';
        statusEl.style.color = 'var(--gn)';
        fimEnvio(rec.id, true);
        return;
      }
      if (tentativa >= 1) {
        statusEl.textContent = '⏳ Ainda subindo as fotos... (' + (tentativa + 1) + '/' + CONFIRMA_ESPERAS_MS.length + ') — pode seguir, fica guardado no celular.';
        statusEl.style.color = 'var(--az)';
      }
      confirmarEnvio(url, rec, statusEl, tentativa + 1);
    });
  }, CONFIRMA_ESPERAS_MS[tentativa]);
}

function enableNovaOperacao() {
  const btn = document.getElementById('btn-novo');
  if (!btn) return;
  btn.disabled = false;
  btn.style.opacity = '1';
  btn.style.cursor = 'pointer';
  btn.textContent = '➕ Nova Operação';
}

function enviarJSONPSemFotos(url, rec, statusEl) {
  _emVoo.add(rec.id);
  gasGet(url, paramsJSONP(rec), (data, err) => {
    if (data?.success) {
      // O check-in/checkout VALEU (o carrinho já aparece certo pro gestor); só as fotos não subiram.
      statusEl.textContent = '✅ Registro confirmado (as fotos não subiram — não precisa refazer).';
      statusEl.style.color = 'var(--gn)';
      fimEnvio(rec.id, true);
    } else {
      statusEl.textContent = '📦 Sem resposta do servidor agora. O registro ficou GUARDADO no celular e o app envia sozinho quando a internet voltar — não precisa refazer.';
      statusEl.style.color = 'var(--yw)';
      fimEnvio(rec.id, false);
    }
  });
}
function paramsJSONP(rec) {
  // Fallback sem fotos (JSONP não suporta payload grande), com o MESMO id do registro
  const ncList = Object.entries(rec.ferramentas || {})
    .filter(([,v]) => v.status === 'nao_ok')
    .map(([k,v]) => encodeURIComponent(k) + ':' + (v.motivo||'nc'))
    .join('|');

  const fields=ncChecklistFieldsForServer(rec.ferramentas);
  const origins=Object.fromEntries(Object.entries(fields).filter(([,value])=>value?._persistent||value?._ncAction||value?.status==='nao_ok'&&value.motivo==='faltando'));
  const params = 'action=post'
    + '&id='        + encodeURIComponent(rec.id)
    + '&ts='        + encodeURIComponent(rec.ts)
    + '&tipo='      + encodeURIComponent(rec.tipo)
    + '&carrinho='  + encodeURIComponent(rec.carrinho)
    + '&turno='     + encodeURIComponent(rec.turno)
    + '&mecanico='  + encodeURIComponent(rec.mecanico)
    + '&nc_count='  + rec.nc_count
    + '&nc_list='   + ncList
    + '&nc_origins=' + encodeURIComponent(JSON.stringify(origins))
    + '&fotos='     + (rec.fotos?.sup?'1':'0') + (rec.fotos?.inf?'1':'0') + (rec.fotos?.elv?'1':'0')
    + '&assinatura=' + (rec.assinatura?'1':'0')
    + deviceQuery(rec.aparelho);
  return params;
}

function renderOK() {
  const rec = S._saved;
  if (!rec) return;
  const found=document.getElementById('ncf-after-checkin');if(found)found.hidden=S._serverConfirmedId!==rec.id||rec.tipo!=='checkin'||!Object.values(S.ferramentas).some(value=>value?.status==='nao_ok'&&value.motivo==='faltando');
  document.getElementById('ok-id').textContent = `ID: ${rec.id}`;
  document.getElementById('ok-time').textContent = new Date(rec.ts).toLocaleString('pt-BR');
  if (rec.nc_count > 0) {
    document.getElementById('ok-nc-warn').style.display = 'block';
    document.getElementById('ok-nc-count').textContent = rec.nc_count;
  }
}

function compartilharComFotos() {
  const rec = S._saved;
  if (!rec) return;

  // Registro completo com fotos em base64
  const recCompleto = { ...rec, _source: 'vammo_checkin_app', _versao: 1 };
  const json = JSON.stringify([recCompleto]);
  const blob = new Blob([json], { type: 'application/json' });
  const ts = new Date().toISOString().slice(0,16).replace('T','-').replace(':','h');
  const nome = `vammo_${rec.carrinho}_${ts}.json`;

  // Web Share API nativa do Android — abre WhatsApp, Drive, etc
  if (navigator.share) {
    const file = new File([blob], nome, { type: 'application/json' });
    navigator.share({
      title: `Vammo – ${rec.carrinho} – ${rec.mecanico}`,
      text: `${rec.tipo === 'checkin' ? 'Entrada' : 'Saída'} – carrinho ${rec.carrinho}`,
      files: [file]
    }).catch(() => baixarJSON(blob, nome));
    return;
  }
  // Fallback: download direto
  baixarJSON(blob, nome);
}

function baixarJSON(blob, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  a.click();
  URL.revokeObjectURL(a.href);
}

// ─── RESET ────────────────────────────────────────────────────────────────────
function resetApp() {
  _cartGeneration++;
  // mantém mecânico logado (login é persistente; trocar usuário é via doLogout)
  const u = getStoredUser();
  fechaCamApp();
  fechaAvisoRetomada();
  limpaRascunho(); // "Nova Operação"/sair: o rascunho anterior não pode reaparecer (fix 13/11)
  S = { tipo: null, carrinho: null, turno: '', mecanico: u ? u.email : null, ferramentas: {}, fotos: { sup:null, inf:null, elv:null }, assinatura: null, cartLocked: false, cartChecking: false, openNCs: [] };
  _clIdx = 0;
  sigHasData = false;

  // Reset tela de scan
  document.getElementById('cart-found-box').style.display = 'none';
  document.getElementById('qr-scan-area').style.display = 'block';
  document.getElementById('qr-status').textContent = '';
  try { document.getElementById('qr-manual-inp').value = ''; } catch(_) {}

  // Reset fotos
  ['sup','inf','elv'].forEach(s => {
    document.getElementById('img-' + s).src = '';
    document.getElementById('slot-' + s).classList.remove('done');
    try { document.getElementById('file-' + s).value = ''; } catch(_) {}
  });

  // Reset assinatura
  const canvas = document.getElementById('sig-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  document.getElementById('sig-wrap')?.classList.remove('signed');
  document.getElementById('ok-nc-warn').style.display = 'none';

  // se já está logado, vai pra screen-tipo; senão para login
  goTo(SCREENS.indexOf(u ? 'screen-tipo' : 'screen-login'));
}

// ─── CONFIG MODAL ─────────────────────────────────────────────────────────────
function abrirConfig() {
  const cfg = getConfig();
  const inp = document.getElementById('cfg-url-input');
  if (inp) inp.value = cfg.webhookUrl || '';
  const st = document.getElementById('cfg-sync-status');
  if (st) {
    if (cfg.webhookUrl) {
      st.innerHTML = `<span style="color:var(--gn)">✅ Servidor configurado</span>`;
    } else {
      st.innerHTML = `<span style="color:var(--rd)">❌ Sem servidor — registros ficam só neste celular</span>`;
    }
  }
  document.getElementById('modal-config').classList.remove('hidden');
}

function fecharConfig() {
  document.getElementById('modal-config').classList.add('hidden');
}

function salvarConfigUrl() {
  const url = document.getElementById('cfg-url-input').value.trim();
  const cfg = getConfig();
  cfg.webhookUrl = url;
  saveConfig(cfg);
  const st = document.getElementById('cfg-sync-status');
  if (url) {
    st.innerHTML = `<span style="color:var(--gn)">✅ Salvo! Próximo registro será enviado automaticamente.</span>`;
  } else {
    st.innerHTML = `<span style="color:var(--yw)">⚠️ URL removida.</span>`;
  }
}

// ─── JSONP — mesma função do gestor, comprovadamente funciona ────────────────
// ⚠ NÃO colocar retry nem timeout longo aqui. O `cartstatus` roda no fluxo do QR e SEGURA o
// botão Avançar (checkCartLock desabilita e mostra spinner até responder). Em 12/08 eu subi
// isto pra 45s com 2 retries e o mecânico passou a ficar ~138s travado depois de escanear —
// "fica carregando e não vai". Falhar rápido aqui é melhor que insistir: o app já tem
// caminho de degradação ("não consegui verificar, siga com cuidado"). Se alguma leitura
// específica precisar de retry, faça no CALL SITE dela, nunca nesta função. (fix)
function gasGet(url, params, callback) {
  const cbName = '_gas_' + Date.now() + '_' + Math.floor(Math.random()*9999);
  const script = document.createElement('script');
  let done = false;

  const timer = setTimeout(() => {
    if (!done) { done=true; cleanup(); callback(null, 'Timeout 25s — GAS não respondeu'); }
  }, 25000);

  window[cbName] = function(data) {
    if (!done) { done=true; cleanup(); callback(data, null); }
  };

  function cleanup() {
    clearTimeout(timer);
    delete window[cbName];
    if (script.parentNode) script.parentNode.removeChild(script);
  }

  script.onerror = function() {
    if (!done) { done=true; cleanup(); callback(null, 'onerror — GAS retornou erro ou URL inválida'); }
  };

  script.src = url + '?' + params + '&callback=' + cbName;
  document.head.appendChild(script);
}

function testarConfigUrl() {
  const url = document.getElementById('cfg-url-input').value.trim();
  const st  = document.getElementById('cfg-sync-status');
  if (!url) { st.innerHTML = `<span style="color:var(--rd)">⚠️ Cole a URL primeiro.</span>`; return; }
  st.innerHTML = `<span style="color:var(--az)">⏳ Testando ping...</span>`;
  gasGet(url, 'action=ping', (data, err) => {
    if (err)           st.innerHTML = `<span style="color:var(--rd)">❌ ${err}</span>`;
    else if (data?.ok) st.innerHTML = `<span style="color:var(--gn)">✅ Ping OK! Servidor respondendo.</span>`;
    else               st.innerHTML = `<span style="color:var(--yw)">⚠️ Resposta: ${JSON.stringify(data)}</span>`;
  });
}

function testarEnvio() {
  const url = document.getElementById('cfg-url-input').value.trim() || getConfig().webhookUrl;
  const st  = document.getElementById('cfg-sync-status');
  if (!url) { st.innerHTML = `<span style="color:var(--rd)">⚠️ URL não configurada.</span>`; return; }
  st.innerHTML = `<span style="color:var(--az)">⏳ Enviando registro de teste...</span>`;

  const params = 'action=post'
    + '&id=TESTE-' + Date.now()
    + '&ts=' + encodeURIComponent(new Date().toISOString())
    + '&tipo=checkin'
    + '&carrinho=TESTE'
    + '&turno=Teste'
    + '&mecanico=Teste'
    + '&nc_count=0'
    + '&nc_list='
    + '&fotos=000'
    + '&assinatura=0';

  gasGet(url, params, (data, err) => {
    if (err)               st.innerHTML = `<span style="color:var(--rd)">❌ ${err}</span>`;
    else if (data?.success) st.innerHTML = `<span style="color:var(--gn)">✅ Envio OK! id=${data.id} — mecanismo funciona.</span>`;
    else                   st.innerHTML = `<span style="color:var(--yw)">⚠️ GAS disse: ${JSON.stringify(data)}</span>`;
  });
}

function lerQRConfig(input) {
  const file = input.files[0];
  if (!file) return;
  const st = document.getElementById('cfg-sync-status');
  st.innerHTML = `<span style="color:var(--az)">🔍 Lendo QR...</span>`;

  if ('BarcodeDetector' in window) {
    const detector = new BarcodeDetector({ formats: ['qr_code'] });
    createImageBitmap(file)
      .then(bm => detector.detect(bm))
      .then(codes => {
        if (codes.length && codes[0].rawValue.startsWith('http')) {
          document.getElementById('cfg-url-input').value = codes[0].rawValue;
          st.innerHTML = `<span style="color:var(--gn)">✅ URL lida! Clique em Salvar.</span>`;
        } else {
          decodeQRConfigFallback(file, st);
        }
      }).catch(() => decodeQRConfigFallback(file, st));
    input.value = '';
    return;
  }
  decodeQRConfigFallback(file, st);
  input.value = '';
}

function decodeQRConfigFallback(file, st) {
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    URL.revokeObjectURL(url);
    const c = document.getElementById('qr-canvas');
    const ctx = c.getContext('2d');
    const MAX = 1024;
    let w = img.width, h = img.height;
    if (w > MAX || h > MAX) { const r = Math.min(MAX/w, MAX/h); w=Math.round(w*r); h=Math.round(h*r); }
    c.width=w; c.height=h;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0,0,w,h);
    const code = jsQR(data.data, w, h, { inversionAttempts: 'attemptBoth' });
    if (code && code.data.startsWith('http')) {
      document.getElementById('cfg-url-input').value = code.data;
      st.innerHTML = `<span style="color:var(--gn)">✅ URL lida! Clique em Salvar.</span>`;
    } else {
      st.innerHTML = `<span style="color:var(--rd)">❌ QR não reconhecido. Cole a URL manualmente.</span>`;
    }
  };
  img.src = url;
}


// ─── INIT ─────────────────────────────────────────────────────────────────────
(function bootstrap() {
  // Nunca entra automático: sempre cai na tela de login e confirma a identidade.
  // Se há sessão válida e recente, mostra "Continuar como X / trocar";
  // senão, mostra o botão do Google.
  goTo(SCREENS.indexOf('screen-login'));
  initGoogleAuth();      // deixa o botão do Google pronto
  renderResumeBox();     // decide entre "continuar como X" e o login do Google
  // Sempre busca lista atualizada do servidor em background — pra próximos logins/check-ins
  syncColabFromGAS();
  fetchPerfis(); // perfis de carrinho (define a lista de ferramentas por carrinho)
  fetchManualQrFlag(); // libera o input de QR manual SO se gestor central tiver autorizado
  updateBar();
  updateNextBtn();
  atualizaPendentesUI();
  setTimeout(outboxFlush, 8000); // registros que ficaram no celular (rede/aba caiu) — fix 13/11
})();
