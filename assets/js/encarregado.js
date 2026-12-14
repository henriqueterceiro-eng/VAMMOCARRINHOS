
const WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbx9npOLbFbx0rqiimfhMO35MHf9GMp7sgQX5D4SpDf_wm4jl88vi1CsI_7q0ZXNujeBBg/exec';
const BASES = ['Mooca', 'Osasco', 'SBC', 'São Mateus', 'Campinas'];
const BASE_PREFIX = { Mooca: 'MC', Osasco: 'OC', SBC: 'SC', 'São Mateus': 'SM', Campinas: 'CP' };
const BASE_COUNT  = { Mooca: 35, Osasco: 50, SBC: 6, 'São Mateus': 6, Campinas: 20 };

let _registros = [];
let _ncsAbertas = [];
let _base = null;
let _manualGrants = []; // carrinhos com digitação manual de QR liberada agora (uso único)
const _manualPend = {}; // liberação em andamento (botão "⏳ Liberando…") — fix 13/11

// Prioridade: URL ?base=X (sempre vence) → localStorage → picker.
// Se ?base= vier explícito, ATUALIZA o localStorage (permite trocar via link).
// Se abrir sem param, mantém o que tinha salvo (encarregado não muda sozinho).
function detectarBase() {
  const params = new URLSearchParams(location.search);
  const fromUrl = params.get('base');
  if (fromUrl && BASES.includes(fromUrl)) {
    _base = fromUrl;
    localStorage.setItem('vammo_enc_base', fromUrl);
    return _base;
  }
  const fromLs = localStorage.getItem('vammo_enc_base');
  if (fromLs && BASES.includes(fromLs)) {
    _base = fromLs;
    return _base;
  }
  return null;
}

function escolherBase(b) {
  _base = b;
  localStorage.setItem('vammo_enc_base', b);
  document.getElementById('picker').style.display = 'none';
  document.getElementById('app').style.display = 'block';
  initApp();
}

// ─── UTILS ─────────────────────────────────────────────────────
function normalizeCartName(nome) { return VammoDomain.normalizeCart(nome); }
function fmtDateFull(iso) { return new Date(iso).toLocaleString('pt-BR'); }
function carrinhosDaBase() {
  // Se o servidor já tem a lista cadastrada no gestor, usa ela (inclui carrinhos novos).
  if (Array.isArray(_cartListServer) && _cartListServer.length) {
    const list = _cartListServer.filter(c => c && c.base === _base);
    if (list.length) return list.slice().sort((a,b) => String(a.nome).localeCompare(String(b.nome)));
  }
  const arr = []; const pre = BASE_PREFIX[_base];
  for (let i = 1; i <= BASE_COUNT[_base]; i++) {
    arr.push({ nome: pre + ' ' + String(i).padStart(2,'0'), base: _base });
  }
  return arr;
}

// ─── JSONP ─────────────────────────────────────────────────────
// ⚠ NÃO colocar retry nem timeout longo aqui. Três chamadas desta função (sync, allOpenNCs,
// ncsResolvidasGet) seguram o render: a tela fica em "Carregando…" até as três voltarem.
// Em 12/08 eu subi pra 45s com 2 retries e, com o GAS instável, o painel passou a ficar 135s
// travado. Falhar rápido é melhor: os callbacks chamam done() mesmo no erro, então a tela
// renderiza com o que tem. Se alguma leitura precisar de retry, faça no CALL SITE. (fix)
function gasGet(params, cb) {
  const cbName = '_gas_' + Date.now() + '_' + Math.floor(Math.random()*9999);
  const script = document.createElement('script');
  let done = false;
  const timer = setTimeout(() => { if (!done) { done=true; cleanup(); cb(null, 'timeout'); } }, 25000);
  window[cbName] = function(data) { if (!done) { done=true; cleanup(); cb(data, null); } };
  function cleanup() {
    clearTimeout(timer); delete window[cbName];
    if (script.parentNode) script.parentNode.removeChild(script);
  }
  script.onerror = function() { if (!done) { done=true; cleanup(); cb(null, 'onerror'); } };
  script.src = WEBHOOK_URL + '?' + params + '&callback=' + cbName + '&_=' + Date.now();
  document.head.appendChild(script);
}

// ─── PRESENÇA (celular online + bateria no Headwind) ───────────
const PRESENCE_URL = 'https://script.google.com/macros/s/AKfycbz-yRCeTwX-zxgUVSTAdaRe6ILlnkYgasqBK_lrTMoDFrRnatFQl7YLSYoHZ774ekmIlA/exec';
let _presDevices = [], _presLoaded = false;
function _deburr(s){ return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,''); }
function _nameTokens(s){ let v=String(s||''); if(v.indexOf('@')>=0)v=v.split('@')[0].replace(/[._]+/g,' '); return _deburr(v).toLowerCase().replace(/[^a-z\s]/g,' ').trim().split(/\s+/).filter(Boolean); }
function _close(a,b){ if(a===b)return true; const la=a.length,lb=b.length; if(la<3||lb<3||Math.abs(la-lb)>1)return false; let i=0,j=0,ed=0; while(i<la&&j<lb){ if(a[i]===b[j]){i++;j++;continue;} if(++ed>1)return false; if(la>lb)i++; else if(lb>la)j++; else {i++;j++;} } if(i<la||j<lb)ed++; return ed<=1; }
function mecDevice(mec){ if(!_presLoaded)return null; const email=String(mec||'').toLowerCase().trim(); return _presDevices.find(d=>d.email&&d.email===email)||null; }
function batterySvg(lvl){ lvl=Math.max(0,Math.min(100,lvl|0)); const fill=Math.max(2,Math.round(19*lvl/100)); const col=lvl>50?'#22c55e':(lvl>20?'#eab308':'#ef4444'); return `<svg viewBox="0 0 28 16" width="24" height="14"><rect x="1" y="2.5" width="23" height="11" rx="2.5" fill="none" stroke="#aeb6c2" stroke-width="1.6"/><rect x="25" y="5.5" width="2.6" height="5" rx="1" fill="#aeb6c2"/><rect x="3" y="4.5" width="${fill}" height="7" rx="1.4" fill="${col}"/></svg>`; }
function refreshPresence(){
  const cbName='_pg_'+Date.now()+'_'+Math.floor(Math.random()*9999);
  const sc=document.createElement('script'); let done=false;
  const t=setTimeout(()=>{ if(!done){done=true;clean();} }, 20000);
  window[cbName]=function(data){ if(done)return; done=true; clean();
    if(data&&data.ok&&Array.isArray(data.devices)){
      _presDevices=data.devices.map(d=>({tokens:_nameTokens(d.number),online:!!d.online,battery:(typeof d.battery==='number'?d.battery:null),email:(d.email||'').toLowerCase().trim()}));
      _presLoaded=true; try{render();}catch(e){}
    }
  };
  function clean(){ clearTimeout(t); delete window[cbName]; if(sc.parentNode)sc.parentNode.removeChild(sc); }
  sc.onerror=function(){ if(!done){done=true;clean();} };
  sc.src=PRESENCE_URL+'?action=devices&callback='+cbName;
  document.head.appendChild(sc);
}

// ─── TEMPO DE REPARO (estimado) + dificuldade da moto (mesmo do gestor) ───
let _temposReparo = (function(){ try { return JSON.parse(localStorage.getItem('vammo_tempos_reparo_cache')||'null') || {}; } catch { return {}; } })();
function syncTempoReparoFromGAS(){
  gasGet('action=tempoReparoGet', (d, err) => {
    if (err || !d || !d.ok || !d.placas) return;
    _temposReparo = d.placas;
    try { localStorage.setItem('vammo_tempos_reparo_cache', JSON.stringify(_temposReparo)); } catch {}
    try { render(); } catch(e){}
  });
}
function nivelReparo(min){ if (min <= 40) return 'rapido'; if (min <= 120) return 'medio'; return 'dificil'; }
function fmtTempoReparo(min){ if (min < 60) return min + ' min'; const h=Math.floor(min/60), m=min%60; return m>0 ? (h+'h '+m+'min') : (h+'h'); }
function reparoDoMec(mec){
  const email = String(mec||'').toLowerCase().trim(); if (!email) return null;
  const os = _osByEmail[email]; if (!os || !os.placa) return null;
  const r = _temposReparo[os.placa];
  return r ? Object.assign({ placa: os.placa }, r) : null;
}
function reparoPillHtml(mec){
  const r = reparoDoMec(mec); if (!r) return '';
  const nivel = nivelReparo(r.minutos);
  return '<div class="ccv-reparo ' + nivel + '" title="' + r.qtd_pecas + ' pe&ccedil;a(s) na placa ' + r.placa + '">' +
    '<span class="rp-bolinha"></span>' +
    '<span class="rp-tempo">' + fmtTempoReparo(r.minutos) + '</span>' +
    '<span class="rp-qtd">· ' + r.qtd_pecas + ' pe&ccedil;a' + (r.qtd_pecas !== 1 ? 's' : '') + '</span>' +
  '</div>';
}

// ─── FLAG IoT (rastreador a remover) — mesmo do gestor ───
let _flagsIot = (function(){ try { return JSON.parse(localStorage.getItem('vammo_flags_iot_cache')||'null') || {}; } catch { return {}; } })();
function syncFlagIotFromGAS(){
  gasGet('action=flagIotGet', (d, err) => {
    if (err || !d || !d.ok || !d.flags) return;
    _flagsIot = d.flags;
    try { localStorage.setItem('vammo_flags_iot_cache', JSON.stringify(_flagsIot)); } catch {}
    try { render(); } catch(e){}
  });
}
function flagIotDoMec(mec){
  const email = String(mec||'').toLowerCase().trim(); if (!email) return null;
  const os = _osByEmail[email]; if (!os || !os.placa) return null;
  return _flagsIot[String(os.placa).trim().toUpperCase()] || null;
}
function flagIotHtml(mec){
  const status = flagIotDoMec(mec); if (!status) return '';
  if (status === 'PENDENTE') return '<span class="iot-flag pend" title="📡 Rastreador IoT precisa ser removido nesta moto">📡</span>';
  if (status === 'REMOVIDO') return '<span class="iot-flag done" title="✅ Rastreador IoT já removido">✅</span>';
  return '';
}

// Lista de carrinhos vinda do servidor (cadastrada no gestor) — fonte da verdade.
// Cache em localStorage pra ter dados na 1ª render sem esperar GAS.
let _cartListServer = (function(){
  try { const c = JSON.parse(localStorage.getItem('vammo_carts_server_cache')||'null'); return Array.isArray(c) ? c : null; } catch { return null; }
})();

// Perfis de carrinho (Mecânico/Diagnóstico/Qualidade) — mesmo padrão do gestor
const PERFIL_CORES = { 'Mecânico': '#22c55e', 'Diagnóstico': '#3b82f6', 'Qualidade': '#a855f7' };
let _perfisCfg = (function(){
  try { return JSON.parse(localStorage.getItem('vammo_perfis_cache')||'null'); } catch { return null; }
})();
function getCartPerfil(nome) {
  if (!_perfisCfg || !_perfisCfg.carrinhos) return 'Mecânico';
  const n = normalizeCartName(nome);
  return _perfisCfg.carrinhos[n] || _perfisCfg.carrinhos[nome] || 'Mecânico';
}
function fetchCartList(){
  // 1ª tentativa: presence (perfis com cartList — caminho original do gestor)
  const cbName='_pc_'+Date.now()+'_'+Math.floor(Math.random()*9999);
  const sc=document.createElement('script'); let done=false;
  const t=setTimeout(()=>{ if(!done){done=true;clean(); fetchCartListMain();} }, 12000);
  window[cbName]=function(d){ if(done)return; done=true; clean();
    // Sempre aproveita perfis de carrinho (Mecânico/Diagnóstico/Qualidade) se vier
    if (d && d.ok && d.config && (d.config.perfis || d.config.carrinhos)) {
      _perfisCfg = { perfis: d.config.perfis || {}, carrinhos: d.config.carrinhos || {} };
      try { localStorage.setItem('vammo_perfis_cache', JSON.stringify(_perfisCfg)); } catch {}
    }
    if(d&&d.ok&&d.config&&Array.isArray(d.config.cartList)&&d.config.cartList.length){
      _cartListServer=d.config.cartList;
      try { localStorage.setItem('vammo_carts_server_cache', JSON.stringify(_cartListServer)); } catch {}
      try{render();}catch(e){}
      return;
    }
    // Vazio ou erro: tenta o webhook principal (aba Carrinhos)
    fetchCartListMain();
  };
  function clean(){ clearTimeout(t); delete window[cbName]; if(sc.parentNode)sc.parentNode.removeChild(sc); }
  sc.onerror=function(){ if(!done){done=true;clean(); fetchCartListMain();} };
  sc.src=PRESENCE_URL+'?action=perfisGet&callback='+cbName;
  document.head.appendChild(sc);
}
// Fallback: usa aba Carrinhos do GAS principal (cadastrado via cartAdd/cartRemove)
function fetchCartListMain(){
  gasGet('action=cartsGet', (d) => {
    // Já tem lista (do perfisGet ou do cache)? Não troca pela do cadastro, que é mais curta (28 × 39
    // carrinhos na Mooca): os carrinhos em uso fora dele sumiam do tablet até o ciclo seguinte. (fix 13/11)
    if (Array.isArray(_cartListServer) && _cartListServer.length) { try { render(); } catch(e) {} return; }
    if (!d || !d.ok || !Array.isArray(d.carts) || !d.carts.length) {
      // Timeout ou resposta vazia: desenha com o que já temos (cache do localStorage ou a
      // lista padrão da base). Antes era um `return` seco — no cold start do GAS a tela
      // ficava presa no "Carregando…" sem nunca mostrar carrinho nenhum.
      try { render(); } catch(e) {}
      return;
    }
    _cartListServer = d.carts.map(c => ({ nome: c.nome, base: c.base }));
    try { localStorage.setItem('vammo_carts_server_cache', JSON.stringify(_cartListServer)); } catch {}
    try { render(); } catch(e) {}
  });
}

// Em moto (IN_PROGRESS via Metabase) · ociosidade = timer no app.
let _osByEmail = {};   // só in_progress: { email: {placa, since} }
let _wasInProg = {};
let _idleStart = {};
try { _idleStart = JSON.parse(localStorage.getItem('vammo_idle_start') || '{}'); } catch(e){ _idleStart = {}; }
function _saveIdleStart(){ try { localStorage.setItem('vammo_idle_start', JSON.stringify(_idleStart)); } catch(e){} }
function fmtElapsedMs(ms){
  let s = Math.max(0, Math.floor((Date.now()-ms)/1000));
  const d = Math.floor(s/86400); s -= d*86400;
  const h = Math.floor(s/3600); s -= h*3600;
  const m = Math.floor(s/60);
  if (d > 0) return d+'d '+h+'h';
  if (h > 0) return h+'h '+m+'min';
  return m+'min';
}
function osBadgeHtml(mec, cartTs){
  const email = String(mec||'').toLowerCase().trim();
  if (!email) return '';
  const o = _osByEmail[email];
  if (o) {
    const ms = Date.parse(o.since) || Date.now();
    return '<div class="ccv-os on" title="Executando OS agora">🏍️ Em moto'+(o.placa?(' · '+o.placa):'')+'<span class="ccv-os-t">há '+fmtElapsedMs(ms)+'</span></div>';
  }
  let sinceMs = _idleStart[email];
  if (!sinceMs || (Date.now() - sinceMs) > 12*3600*1000) { sinceMs = Date.now(); _idleStart[email] = sinceMs; _saveIdleStart(); }
  return '<div class="ccv-os idle" title="Sem moto em andamento">💤 Ocioso<span class="ccv-os-t">há '+fmtElapsedMs(sinceMs)+'</span></div>';
}
function refreshOsStatus(){
  const cbName='_os_'+Date.now()+'_'+Math.floor(Math.random()*9999);
  const sc=document.createElement('script'); let done=false;
  const t=setTimeout(()=>{ if(!done){done=true;clean();} }, 20000);
  window[cbName]=function(d){ if(done)return; done=true; clean();
    if(!d||!d.ok||!d.os) return;
    const inprog={};
    Object.keys(d.os).forEach(e=>{ if(d.os[e] && d.os[e].status==='in_progress') inprog[e]=d.os[e]; });
    let changed=false;
    Object.keys(inprog).forEach(e=>{ _wasInProg[e]=true; if(_idleStart[e]){ delete _idleStart[e]; changed=true; } });
    Object.keys(_wasInProg).forEach(e=>{ if(_wasInProg[e] && !inprog[e]){ _wasInProg[e]=false; if(!_idleStart[e]){ _idleStart[e]=Date.now(); changed=true; } } });
    if(changed) _saveIdleStart();
    _osByEmail=inprog; try{render();}catch(e){}
  };
  function clean(){ clearTimeout(t); delete window[cbName]; if(sc.parentNode)sc.parentNode.removeChild(sc); }
  sc.onerror=function(){ if(!done){done=true;clean();} };
  sc.src=PRESENCE_URL+'?action=osStatus&callback='+cbName;
  document.head.appendChild(sc);
}

function setSyncStatus(state, msg) {
  const el = document.getElementById('sync-status');
  if (!el) return;
  el.className = 'sync-badge' + (state === 'ok' ? ' ok' : state === 'loading' ? ' loading' : '');
  document.getElementById('sync-text').textContent = msg;
}

let _ncsResolvidas = []; // [{carrinho, ferramenta, ts, reposta_ts}]
function aplicarFiltroResolvidas() {
  // Filtro 1: NC com Reposta_TS no servidor >= ts de criação → fechada
  const repByCF = {};
  _ncsResolvidas.forEach(rep => {
    const k = normalizeCartName(rep.carrinho||rep.cart||'') + '|' + (rep.ferramenta||'');
    const tms = Date.parse(rep.reposta_ts || rep.ts || 0) || 0;
    if (tms > (repByCF[k] || 0)) repByCF[k] = tms;
  });
  // Filtro 2 (inferência): se um check-in POSTERIOR à NC marcou a ferramenta como "ok",
  // significa que foi reposta — mesmo que o supervisor ainda não tenha registrado isso
  // como Reposta_TS no servidor. Isso elimina divergências entre os apps.
  // Lê os DOIS formatos: o completo (ferramentas[nome].status === 'ok') e o slim do
  // action=sync&slim=1, onde as ferramentas ok viram a lista de nomes `ok` — os 33 objetos
  // "ok" por registro eram 84% dos 11MB. Manter os dois evita quebrar se o servidor voltar
  // a responder completo (ou se um tablet estiver com HTML antigo em cache).
  _registros.forEach(r => {
    const cartN = normalizeCartName(r.carrinho);
    const rTs = Date.parse(r.ts) || 0;
    const marcar = (ferr) => {
      const k = cartN + '|' + ferr;
      if (rTs > (repByCF[k] || 0)) repByCF[k] = rTs;
    };
    if (r.ferramentas) {
      Object.entries(r.ferramentas).forEach(([ferr, v]) => { if (v && v.status === 'ok') marcar(ferr); });
    }
    if (Array.isArray(r.ok)) r.ok.forEach(marcar);
  });
  _ncsAbertas = _ncsAbertas.filter(nc => {
    const k = normalizeCartName(nc.carrinho) + '|' + nc.ferramenta;
    const resTs = repByCF[k], ncTs = Date.parse(nc.ts) || 0;
    return !(resTs && resTs >= ncTs);
  });
}

// Trava de ciclo: o painel recarrega a cada 30s, mas um ciclo pode demorar mais que isso
// (o sync sozinho traz ~11MB). Sem a trava, os ciclos se sobrepõem e cada um segura mais um
// parse de 11MB em memória — foi o que derrubou o tablet do encarregado. Se o ciclo anterior
// ainda está de pé, este é descartado. Teto de 3min pra não travar pra sempre num ciclo morto.
let _carregando = false, _carregandoDesde = 0;
function carregarTudo() {
  if (_carregando && (Date.now() - _carregandoDesde) < 180000) return;
  _carregando = true; _carregandoDesde = Date.now();
  setSyncStatus('loading', 'Atualizando...');
  // Pinta JÁ com o cache local (ou a lista padrão da base) em vez de segurar a tela no
  // "Carregando…" até o GAS voltar. O Apps Script leva ~28s no cold start — mais que os 25s
  // de timeout do gasGet — então quem abre o painel esporadicamente (encarregado) caía sempre
  // nesse buraco: 25s de tela morta, ele recarregava achando que travou, e o ciclo recomeçava
  // do zero, sem nunca chegar ao render. Os dados reais entram por cima quando chegarem.
  if (_base) { try { render(); } catch(e) {} }
  refreshPresence(); // celular online + bateria (Headwind)
  fetchCartList();   // lista de carrinhos cadastrada no gestor (inclui novos)
  refreshOsStatus(); // em moto / ocioso por mecânico
  syncTempoReparoFromGAS(); // tempo estimado de reparo + dificuldade da moto
  syncFlagIotFromGAS();     // flag de rastreador IoT a remover
  let pending = 3;
  function done() { pending--; if (pending === 0) {
    _carregando = false;
    aplicarFiltroResolvidas();
    setSyncStatus('ok', 'Atualizado ' + new Date().toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'}));
    render();
  }}
  // Janela de 45 dias + slim: 11MB -> ~2,7MB. Recarregar 11MB a cada 30s num tablet foi o
  // que derrubou este painel. 45d cobre com folga a NC mais antiga em aberto.
  const _desde = new Date(Date.now() - 45*24*60*60*1000).toISOString().slice(0,10);
  gasGet('action=sync&slim=1&desde=' + _desde, (data) => {
    if (data && Array.isArray(data.records)) _registros = data.records;
    done();
  });
  gasGet('action=allOpenNCs', (data) => {
    if (data && Array.isArray(data.ncs)) _ncsAbertas = data.ncs;
    done();
  });
  gasGet('action=ncsResolvidasGet', (data) => {
    if (data && Array.isArray(data.ncs)) _ncsResolvidas = data.ncs;
    done();
  });
  // Carrinhos com entrada manual de QR liberada agora (uso único) — pra marcar no card
  gasGet('action=manualQrGet', (d) => {
    _manualGrants = (d && d.ok && Array.isArray(d.carts)) ? d.carts : [];
    render();
  });
}

// Supervisor libera entrada manual de QR pra UM carrinho (uso único). O encarregado é
// gated por link de base, então manda origem=encarregado (o backend aceita).
// Sem retorno na hora o encarregado tocava de novo (MC 30: 5 liberações em 2 min; 45 cliques
// repetidos em <10 s no total) e o "já está liberado" vinha de estado local velho (liberação já
// usada/expirada). Agora: "⏳ Liberando…" até o servidor responder; liberar de novo só renova. (fix 13/11)
function liberarManualCart(nome) {
  if (_manualPend[nome]) return;
  _manualPend[nome] = true;
  render();
  gasGet('action=manualQrSet&cart=' + encodeURIComponent(nome) + '&por=' + encodeURIComponent('encarregado:' + (_base||'')) + '&origem=encarregado', (d, err) => {
    delete _manualPend[nome];
    if (err || !d || d.error) { render(); alert('Erro ao liberar: ' + ((d && d.error) || err || 'tente de novo')); return; }
    _manualGrants = (d && Array.isArray(d.carts)) ? d.carts : _manualGrants.concat([nome]);
    render();
  });
}

// Tela cheia + wake-lock pra kiosk em tablet
let _wakeLock = null;
async function requestWakeLock() {
  if (!('wakeLock' in navigator)) return;
  try {
    _wakeLock = await navigator.wakeLock.request('screen');
    _wakeLock.addEventListener('release', () => { _wakeLock = null; });
  } catch (e) { console.warn('wakeLock falhou:', e); }
}
async function toggleFullscreen() {
  if (!document.fullscreenElement) {
    try { await document.documentElement.requestFullscreen(); } catch (e) {}
    requestWakeLock();
  } else {
    try { await document.exitFullscreen(); } catch (e) {}
  }
}
// Tenta reativar wakeLock após visibilidade voltar
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && document.fullscreenElement) requestWakeLock();
});
function atualizar() { carregarTudo(); }

// Check-in esquecido há mais de 45 dias (fora da janela do sync): Q01 (16/06), MC 43 e MC 48 (12/09)
// apareciam "Sem registro" aqui enquanto o app do mecânico os dava como OCUPADOS. História inteira
// lida a cada 30 min; só entra carrinho cujo último evento é check-in. (fix 13/11)
let _travasAntigas = {};
function syncTravasAntigas() {
  const dia = d => d.toISOString().slice(0, 10);
  gasGet('action=registrosRange&ini=' + dia(new Date(Date.now() - 400 * 864e5)) + '&fim=' + dia(new Date(Date.now() + 864e5)) + '&_=' + Date.now(), (d) => {
    if (!d || !Array.isArray(d.regs)) return;
    const m = {};
    d.regs.forEach(r => { const k = normalizeCartName(r.carrinho); if (k && (!m[k] || (Date.parse(r.ts) || 0) >= (Date.parse(m[k].ts) || 0))) m[k] = r; });
    const t = {};
    Object.keys(m).forEach(k => { if (m[k].tipo === 'checkin') t[k] = m[k]; });
    _travasAntigas = t;
    try { render(); } catch (e) {}
  });
}
function computeCartState(nome) {
  const nameN = normalizeCartName(nome);
  const recsDoCart = _registros.filter(r => normalizeCartName(r.carrinho) === nameN);
  recsDoCart.sort((a,b) => new Date(b.ts) - new Date(a.ts));
  const last = recsDoCart[0] || _travasAntigas[nameN] || null;
  let status = 'sem-reg';
  if (last) status = last.tipo === 'checkin' ? 'logado' : 'deslogado';
  const abertas = _ncsAbertas.filter(nc => normalizeCartName(nc.carrinho) === nameN);
  return { status, last, ncAbertas: abertas };
}

function render() {
  document.getElementById('base-title').textContent = 'Encarregado · Base ' + _base;
  document.title = 'VAMMO · ' + _base;

  const carts = carrinhosDaBase();
  let totLog=0, totDeslog=0, totSem=0, totNC=0;
  carts.forEach(c => {
    const st = computeCartState(c.nome);
    if (st.status === 'logado') totLog++;
    else if (st.status === 'deslogado') totDeslog++;
    else totSem++;
    if (st.ncAbertas.length > 0) totNC++;
  });

  document.getElementById('stat-grid').innerHTML = `
    <div class="stat-card"><div class="sc-label">Logados</div><div class="sc-num sc-gn">${totLog}</div><div class="sc-sub">mecânico em uso</div></div>
    <div class="stat-card"><div class="sc-label">Deslogados</div><div class="sc-num">${totDeslog}</div><div class="sc-sub">parados</div></div>
    <div class="stat-card"><div class="sc-label">Com NC aberta</div><div class="sc-num sc-yw">${totNC}</div><div class="sc-sub">requer atenção</div></div>
    <div class="stat-card"><div class="sc-label">Sem registro</div><div class="sc-num">${totSem}</div><div class="sc-sub">nunca operado</div></div>
  `;

  const wrap = document.getElementById('cart-grid-wrap');
  wrap.innerHTML = '<div class="cart-grid">' + carts.map(c => {
    const st = computeCartState(c.nome);
    const cls = 'st-' + (st.status === 'logado' ? 'logado' : st.status === 'deslogado' ? 'deslogado' : 'sem-reg');
    const hasNC = st.ncAbertas.length > 0;
    const label = st.status === 'logado' ? 'Logado' : st.status === 'deslogado' ? 'Deslogado' : 'Sem registro';
    const mec = st.last ? st.last.mecanico : '';
    const hora = st.last ? new Date(st.last.ts).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}) : '';
    const data = st.last ? new Date(st.last.ts).toLocaleDateString('pt-BR') : '';
    const PHONE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.6"/><line x1="10.4" y1="18.5" x2="13.6" y2="18.5"/></svg>';
    const PHONE_SVG_SLASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.6"/><line x1="10.4" y1="18.5" x2="13.6" y2="18.5"/><line x1="3.5" y1="2.5" x2="20.5" y2="21.5"/></svg>';
    let phoneBadge = '';
    if (st.status === 'logado' && _presLoaded) {
      const dev = mecDevice(mec);
      let bcls, bsvg, btxt, batt='';
      if (dev) {
        bcls = dev.online ? 'on' : 'alert'; bsvg = PHONE_SVG; btxt = dev.online ? 'ONLINE' : 'OFFLINE';
        if (dev.battery !== null && dev.battery !== undefined) batt = `<span class="cpb-batt">${batterySvg(dev.battery)} ${dev.battery}%</span>`;
      } else { bcls='nodev'; bsvg=PHONE_SVG_SLASH; btxt='S/ CADASTRO'; }
      phoneBadge = `<div class="ccv-phone-badge ${bcls}"><span>${bsvg}</span><span class="ccv-phone-txt"><span class="cpb-label">Celular VAMMO</span><span class="cpb-line"><span class="cpb-status">${btxt}</span>${batt}</span></span></div>`;
    }
    // Cor do perfil só quando ONLINE (logado): Mecânico=verde, Diagnóstico=azul, Qualidade=roxo
    const perfil = getCartPerfil(c.nome);
    const perfilCor = PERFIL_CORES[perfil] || '#22c55e';
    const logadoStyle = st.status === 'logado' ? `border-color:${perfilCor};box-shadow:inset 0 0 0 1px ${perfilCor}40, 0 0 14px ${perfilCor}30;` : '';
    const perfilTag = st.status === 'logado' ? `<span style="display:inline-block;margin-top:5px;font-size:9.5px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;padding:2px 8px;border-radius:999px;background:${perfilCor}22;color:${perfilCor};border:1px solid ${perfilCor}66;">${perfil}</span>` : '';
    return `<div class="cart-card-v3 ${cls}" style="${logadoStyle}" onclick="openDetail('${c.nome}')">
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
        ${_manualPend[c.nome]
          ? `<button class="ccv-libqr" disabled style="opacity:.6">⏳ Liberando…</button>`
          : (_manualGrants.indexOf(c.nome) >= 0)
          ? `<button class="ccv-libqr on" onclick="event.stopPropagation(); liberarManualCart('${c.nome}')">✅ QR manual liberado (1x)</button>`
          : `<button class="ccv-libqr" onclick="event.stopPropagation(); liberarManualCart('${c.nome}')">⌨️ Liberar QR manual</button>`}
      </div>
    </div>`;
  }).join('') + '</div>';
}

function renderMiniHistorico(recsDoCart, max, selectedId) {
  max = max || 4;
  if (!recsDoCart || !recsDoCart.length) {
    return '<div class="detail-section"><h4>🕒 Histórico</h4><div style="color:var(--gr);font-size:13px;">Nenhuma operação registrada.</div></div>';
  }
  const items = recsDoCart.slice(0, max).map(r => {
    const isForce = r.forced || (r.id && String(r.id).startsWith('VMO-FORCE'));
    const tipoClass = isForce ? 'force' : (r.tipo === 'checkin' ? 'ci' : 'co');
    const tipoIcon = isForce ? '🔓' : (r.tipo === 'checkin' ? '🟢' : '⚪');
    const tipoLabel = isForce ? 'Force checkout' : (r.tipo === 'checkin' ? 'Check-in' : 'Check-out');
    const obs = r.obs ? ` · ${r.obs}` : '';
    const temFotos = r.fotos && ['sup','inf','elv'].some(k => typeof r.fotos[k] === 'string' && r.fotos[k]);
    const fotoIcon = temFotos ? '<span style="font-size:13px;margin-left:6px;opacity:.85;">📷</span>' : '';
    const idEsc = (r.id || '').replace(/'/g,'');
    const isSelected = selectedId && r.id === selectedId;
    const selStyle = isSelected ? 'background:rgba(0,180,229,.10);box-shadow:inset 3px 0 0 var(--vm);' : '';
    return `<div class="histo-item" onclick="openDetail('${idEsc}')" style="cursor:pointer;${selStyle}">
      <div class="histo-icon ${tipoClass}">${tipoIcon}</div>
      <div>
        <div class="histo-mec">${r.mecanico||'-'}${fotoIcon}</div>
        <div class="histo-sub">${tipoLabel}${obs}${r.nc_count ? ` · ${r.nc_count} NC` : ''}</div>
      </div>
      <div class="histo-time">${fmtDateFull(r.ts)}</div>
    </div>`;
  }).join('');
  const extra = recsDoCart.length > max ? `<div style="text-align:center;font-size:11px;color:var(--gr);margin-top:8px;">+ ${recsDoCart.length - max} operação(ões) mais antigas</div>` : '';
  return `<div class="detail-section"><h4>🕒 Últimas operações (${recsDoCart.length}) <span style="color:var(--gr);font-weight:400;text-transform:none;font-size:11px;margin-left:6px;">clique num log pra ver as fotos</span></h4><div class="histo-list">${items}</div>${extra}</div>`;
}

function openDetail(idOrName) {
  // Aceita: nome do carrinho (do card) OU id de registro (de clique no log)
  let nome, selectedRec;
  const byId = _registros.find(r => r.id === idOrName);
  if (byId) {
    nome = byId.carrinho;
    selectedRec = byId;
  } else {
    nome = idOrName;
  }
  document.getElementById('detail-cart-name').textContent = nome;

  const recsDoCart = _registros.filter(r => normalizeCartName(r.carrinho) === normalizeCartName(nome));
  recsDoCart.sort((a,b) => new Date(b.ts) - new Date(a.ts));
  if (!selectedRec) selectedRec = recsDoCart[0];
  const st = computeCartState(nome);

  const ncsHtml = st.ncAbertas.length
    ? `<div class="detail-section"><h4>⚠ NCs Abertas (${st.ncAbertas.length})</h4>${st.ncAbertas.map(nc => `
        <div class="nc-item">
          <span class="badge ${nc.motivo === 'faltando' ? 'byw' : 'brd'}">${nc.motivo === 'faltando' ? 'Faltando' : 'Quebrado'}</span>
          <strong>${nc.ferramenta}</strong>
          <span style="color:var(--gr);font-size:11px;margin-left:auto;">${nc.mecanico||''}</span>
        </div>`).join('')}</div>`
    : '<div class="detail-section"><div style="color:var(--gn);font-size:13px;">✅ Sem NCs em aberto</div></div>';

  // Fotos: SEMPRE mostra 3 thumbs (Gav. Sup, Gav. Inf, 5S) — do registro selecionado.
  // Clicar num item do mini-histórico recarrega esta seção com as fotos daquele rec.
  let fotosHtml = '';
  if (selectedRec && selectedRec.fotos && ['sup','inf','elv'].some(k => typeof selectedRec.fotos[k] === 'string' && selectedRec.fotos[k])) {
    const tipoIcon = selectedRec.tipo === 'checkin' ? '🟢 Check-in' : '⚪ Check-out';
    const subtitle = `${tipoIcon} · ${selectedRec.mecanico || '-'} · ${fmtDateFull(selectedRec.ts)}`;
    fotosHtml = `<div class="detail-section">
      <h4>📷 Fotos do log selecionado <span style="color:var(--gr);font-weight:400;text-transform:none;font-size:11px;margin-left:6px;">clique pra ampliar</span></h4>
      <div style="font-size:11.5px;color:var(--gr);margin:-4px 0 8px;">${subtitle}</div>
      ${renderFotosInner(selectedRec.fotos)}
    </div>`;
  } else if (selectedRec) {
    fotosHtml = `<div class="detail-section">
      <h4>📷 Fotos do log selecionado</h4>
      <div style="color:var(--gr);font-size:12px;">Este log não tem fotos. Clique num log com 📷 abaixo.</div>
    </div>`;
  }
  const sigHtml = selectedRec && selectedRec.assinatura ? renderAssinatura(selectedRec.assinatura) : '';
  const historicoHtml = renderMiniHistorico(recsDoCart, 4, selectedRec && selectedRec.id);

  const statusBadge = st.status === 'logado'
    ? '<span class="badge bgn">LOGADO</span>'
    : st.status === 'deslogado'
      ? '<span class="badge">DESLOGADO</span>'
      : '<span class="badge" style="background:var(--c2);color:var(--gr);border:1px solid var(--gr);">SEM REGISTRO</span>';

  document.getElementById('detail-body').innerHTML = `
    <div class="detail-row"><span class="lbl">Status</span><span class="val">${statusBadge}</span></div>
    ${ncsHtml}
    ${historicoHtml}
    ${fotosHtml}
    ${sigHtml}
  `;
  document.getElementById('modal-detail').classList.remove('hidden');
}
function closeDetail() { document.getElementById('modal-detail').classList.add('hidden'); }

function driveFileId(url) {
  const m1 = /[?&]id=([a-zA-Z0-9_-]{20,})/.exec(url || '');
  if (m1) return m1[1];
  const m2 = /\/file\/d\/([a-zA-Z0-9_-]{20,})/.exec(url || '');
  if (m2) return m2[1];
  return null;
}
function fotoSrc(val, size) {
  if (!val || typeof val !== 'string') return null;
  if (val.startsWith('data:')) return val;
  const fid = driveFileId(val);
  if (fid) return 'https://drive.google.com/thumbnail?id=' + fid + '&sz=' + (size || 'w400');
  return val;
}
function fotoFullSrc(val) {
  if (!val || typeof val !== 'string') return null;
  if (val.startsWith('data:')) return val;
  const fid = driveFileId(val);
  if (fid) return 'https://drive.google.com/thumbnail?id=' + fid + '&sz=w2000';
  return val;
}

// Render somente o conjunto de 3 thumbs (sem o wrapper detail-section)
function renderFotosInner(fotos) {
  const items = [['sup', 'Gav. Superior'], ['inf', 'Gav. Inferior'], ['elv', '5S Elevador']];
  return `<div class="photo-thumbs">
      ${items.map(([k, lbl]) => {
        const val = fotos[k];
        const thumb = fotoSrc(val, 'w400');
        if (!thumb) {
          if (val === true) {
            return `<div class="photo-card"><div class="ph-empty" style="border-color:var(--gn);color:var(--gn);">✅<br>capturada<br><span style="color:var(--gr);font-size:10px;">sem preview</span></div><div class="ph-label">${lbl}</div></div>`;
          }
          return `<div class="photo-card"><div class="ph-empty">📷<br>sem imagem</div><div class="ph-label">${lbl}</div></div>`;
        }
        const fullEscaped = encodeURIComponent(JSON.stringify(val));
        return `<div class="photo-card">
          <img class="ph-img" src="${thumb}" alt="${lbl}" loading="lazy"
            onclick="openLightbox(decodeURIComponent('${fullEscaped}'), '${lbl}')"
            onerror="this.outerHTML='<div class=&quot;ph-empty&quot; style=&quot;border-color:var(--yw);color:var(--yw);&quot;>⚠️<br>preview falhou</div>'">
          <div class="ph-label">${lbl}</div>
        </div>`;
      }).join('')}
    </div>`;
}
// Compatibilidade: chamada antiga ainda funciona com 1 registro
function renderFotos(fotos) {
  return `<div class="detail-section">
    <h4>📷 Fotos do último registro <span style="color:var(--gr);font-weight:400;text-transform:none;font-size:11px;margin-left:6px;">clique pra ampliar</span></h4>
    ${renderFotosInner(fotos)}
  </div>`;
}

function renderAssinatura(sig) {
  if (typeof sig === 'string' && sig.startsWith('data:')) {
    return `<div class="detail-section"><h4>✍ Assinatura</h4><img class="sig-thumb" src="${sig}" style="max-height:120px;"></div>`;
  }
  return `<div class="detail-section"><h4>✍ Assinatura</h4><div style="color:var(--gn);font-size:13px;">✅ Assinatura coletada no celular</div></div>`;
}

function openLightbox(rawVal, label) {
  const val = JSON.parse(rawVal);
  const big = fotoFullSrc(val);
  if (!big) return;
  document.getElementById('lightbox-img').src = big;
  document.getElementById('lightbox-caption').textContent = label || '';
  document.getElementById('lightbox').classList.add('open');
}
function closeLightbox() {
  document.getElementById('lightbox').classList.remove('open');
  document.getElementById('lightbox-img').src = '';
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (document.getElementById('lightbox').classList.contains('open')) closeLightbox();
  else if (!document.getElementById('modal-detail').classList.contains('hidden')) closeDetail();
});

function initApp() {
  render();
  carregarTudo();
  setInterval(carregarTudo, 30000);
  setTimeout(syncTravasAntigas, 8000);
  setInterval(syncTravasAntigas, 30 * 60000); // check-in esquecido há mais de 45 dias (fix 13/11)
  // Sync EXTRA só das NCs a cada 12s — NCs são críticas pro encarregado ver fresh
  setInterval(() => {
    let waiting = 2;
    function maybeRender() {
      waiting--;
      if (waiting === 0) {
        aplicarFiltroResolvidas();
        try { render(); } catch(e){}
      }
    }
    gasGet('action=allOpenNCs', (data) => {
      if (data && Array.isArray(data.ncs)) _ncsAbertas = data.ncs;
      maybeRender();
    });
    gasGet('action=ncsResolvidasGet', (data) => {
      if (data && Array.isArray(data.ncs)) _ncsResolvidas = data.ncs;
      maybeRender();
    });
  }, 12000);
  // Sync imediato quando a aba volta a ficar visível (kiosk-friendly)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') carregarTudo();
  });
}

// ─── INIT ────────────────────────────────────────────────────
(function bootstrap() {
  const b = detectarBase();
  if (!b) {
    document.getElementById('picker').style.display = 'flex';
  } else {
    document.getElementById('app').style.display = 'block';
    initApp();
  }
})();
