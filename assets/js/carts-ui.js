(function () {
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const mobile = matchMedia('(max-width: 850px)'), selectedByBase = new Map();
  let mode = preference(), visibleItems = [], allItems = [], boardHtml = '', detailHtml = '', labelsHtml = '', presenceCheckedAt = 0;
  function preference() { try { const value = localStorage.getItem('vammo_cart_view_v2_' + (mobile.matches ? 'mobile' : 'desktop')); if (['map','cards'].includes(value)) return value; } catch (_) {} return 'cards'; }
  function action(label, type, cart = '', extra = '', classes = '') { return '<button type="button" class="' + classes + '" data-cart-action="' + type + '" data-cart="' + esc(cart) + '" ' + extra + '>' + label + '</button>'; }
  function stateLabel(st) { return st.status === 'logado' ? 'Em uso' : st.status === 'deslogado' ? 'Devolvido' : 'Sem registro'; }
  function cartStatus(st) { return st.status === 'logado' ? 'Logado' : st.status === 'deslogado' ? 'Deslogado' : 'Sem registro'; }
  // Celular do responsável: se ele tem mais de um, vale o da equipe do carrinho (a mesma regra do servidor em CartAccess.gs);
  // senão, o que conectou por último.
  function cartPhone(email, base) {
    if(!_presLoaded)return null;
    const key=String(email||'').toLowerCase().trim(), mine=(_presDevices||[]).filter(d=>d.email&&d.email===key);
    return mine.find(d=>base&&d.base===base)||mine.sort((a,b)=>(Number(b.lastUpdate)||0)-(Number(a.lastUpdate)||0))[0]||null;
  }
  function phoneStatus(st, base) {
    if(st.status!=='logado')return {kind:'idle',label:'Sem retirada ativa',hint:'A conexão do celular é mostrada enquanto o carrinho está logado.'};
    if(!_presLoaded)return {kind:'loading',label:'Celular: consultando…',hint:'Aguardando a consulta de celulares.'};
    if(presenceCheckedAt&&Date.now()-presenceCheckedAt>120000)return {kind:'stale',label:'Celular: sem atualização',hint:'A consulta de celulares não é atualizada há mais de dois minutos.'};
    const phone=cartPhone(st.last?.mecanico||'',base);
    if(!phone)return {kind:'unlinked',label:'Sem celular vinculado',hint:'Nenhum celular vinculado a este responsável no cadastro consultado.'};
    const age=phone.lastUpdate?Date.now()-Number(phone.lastUpdate):NaN;
    const online=phone.online===true&&Number.isFinite(age)&&age>=-300000&&age<=7200000;
    // Desvio (30/12/2026): celular cadastrado em outra equipe usado em carrinho desta. A palavra vai no texto, não só na cor.
    const away=!!(base&&phone.base&&phone.base!==base);
    return {kind:online?'online':'offline',label:(away?'Celular de '+phone.base+', ':'Celular ')+(online?'online':'offline'),hint:(away?'Celular da equipe '+phone.base+', usado em carrinho da equipe '+base+'. ':'')+(phone.lastUpdate?'Último contato: '+date(Number(phone.lastUpdate)):'Sem horário de contato informado.'),deviceId:phone.deviceId,away,phoneBase:phone.base||''};
  }
  // O celular vinculado leva ao card dele na Gestão de celulares (Localizar, IAgo, Histórico); sem aparelho, fica só o texto.
  function canOpenPhone(phone) { return phone.deviceId != null && !!document.getElementById('panel-frota') && typeof window.VammoPhones?.focusDevice === 'function'; }
  function phoneLine(phone, cart) {
    const svg='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M10 18h4"/></svg>';
    const away=phone.away?' data-phone-away="true"':'';
    if(!canOpenPhone(phone))return '<span class="fleet-cart-phone" data-phone-state="'+phone.kind+'"'+away+' title="'+esc(phone.hint)+'">'+svg+esc(phone.label)+'</span>';
    return '<button type="button" class="fleet-cart-phone" data-cart-action="phone" data-cart="'+esc(cart)+'" data-device="'+esc(phone.deviceId)+'" data-phone-state="'+phone.kind+'"'+away+' title="'+esc(phone.hint)+'" aria-label="'+esc(phone.label+'. Ver o Celular '+phone.deviceId+' na Gestão de celulares')+'">'+svg+esc(phone.label)+'</button>';
  }
  function openPhone(deviceId, cart) {
    if(typeof showPanel==='function')showPanel('frota');
    window.VammoPhones?.focusDevice(deviceId,{cart});
  }
  function person(email) { return email.includes('@') ? email.split('@')[0].split(/[._]/).map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(' ') : email; }
  function date(ts) { return ts && Number.isFinite(new Date(ts).getTime()) ? new Date(ts).toLocaleString('pt-BR', {timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}) : 'Sem registro recente'; }
  function selected() { return selectedByBase.get(_currentBaseTab); }
  function accessAlerts(cart) { return window.VammoAgent?.accessAlerts(cart) || []; }
  function accessSection(cart) {
    const alerts = accessAlerts(cart);
    return alerts.length ? '<section class="cart-access-issues"><h3>Conferir acesso</h3>' + alerts.map(alert => '<div><strong>' + esc(alert.title) + '</strong><p>' + esc(alert.evidence?.loginEmail || '') + ' · ' + esc(date(alert.evidence?.recordAt)) + '</p>' + action('Registrar conferência','access',cart,'data-id="' + esc(alert.id) + '"') + '</div>').join('') + '</section>' : '';
  }
  function card(item) {
    const {cart:c,st}=item, used=st.status==='logado', operator=st.last?.mecanico||'', alerts=accessAlerts(c.nome), phone=phoneStatus(st,c.base);
    const manualLabel=_manualPend[c.nome]?'Liberando…':_manualGrants.includes(c.nome)?'QR liberado':'QR manual';
    return '<article class="fleet-cart" data-status="'+esc(st.status)+'" data-cart-name="'+esc(c.nome)+'" data-fault="'+!!st.ncAbertas.length+'">' +
      '<button type="button" class="cart-card-main" data-cart-action="select" data-cart="'+esc(c.nome)+'" aria-haspopup="dialog" aria-label="Abrir '+esc(accessible(item))+'"><span class="fleet-cart-state"><i aria-hidden="true"></i>'+cartStatus(st)+'</span><span class="fleet-cart-heading"><strong>'+esc(c.nome)+'</strong>'+(st.ncAbertas.length?'<span class="fleet-nc-count">'+st.ncAbertas.length+' NC'+(st.ncAbertas.length>1?'s':'')+'</span>':'')+'</span><span class="fleet-cart-person" title="'+esc(operator)+'"><b>'+esc(person(operator)||'Sem responsável')+'</b></span><span class="fleet-cart-time">'+(st.last?(used?'Retirada ':'Devolução ')+esc(date(st.last.ts)):'Ainda sem registro')+'</span></button>'+phoneLine(phone,c.nome)+
      '<div class="fleet-cart-actions'+(alerts.length?' has-access':'')+'">'+action('Fotos','detail',c.nome,'data-record="'+esc(item.recordId)+'" aria-label="Fotos e histórico"')+action(manualLabel,'manual',c.nome,(_manualPend[c.nome]?'disabled ':'')+'aria-label="'+(_manualGrants.includes(c.nome)?'QR manual liberado':'Liberar QR manual')+'"',_manualGrants.includes(c.nome)?'fleet-qr-active':'')+(alerts.length?action('Conferir acesso','access',c.nome,'data-id="'+esc(alerts[0].id)+'"','fleet-access-flag'):'')+'</div></article>';
  }
  function accessible(item) { return item.cart.nome + ', carrinho ' + cartStatus(item.st).toLowerCase() + ', ' + (person(item.st.last?.mecanico || '') || 'sem responsável') + ', ' + phoneStatus(item.st, item.cart.base).label + (item.st.ncAbertas.length ? ', ' + item.st.ncAbertas.length + ' pendência(s)' : ''); }
  function rememberFocus() { const node = document.activeElement; return node?.matches('[data-cart-action]') ? {cart:node.dataset.cart,action:node.dataset.cartAction} : null; }
  function restoreFocus(focus) { if (focus && !document.activeElement?.matches('[data-cart-action]')) Array.from(document.querySelectorAll('[data-cart-action]')).find(node => node.dataset.cart === focus.cart && node.dataset.cartAction === focus.action && node.getClientRects().length)?.focus({preventScroll:true}); }
  function setView(next, persist = true) {
    if (next === 'compact') next = 'cards';
    if (!['map','cards'].includes(next)) return; mode = next;
    if (persist) try { localStorage.setItem('vammo_cart_view_v2_' + (mobile.matches ? 'mobile' : 'desktop'), mode); } catch (_) {}
    render();
  }
  function select(name, reveal = true) {
    if (!visibleItems.some(item => item.cart.nome === name)) return;
    selectedByBase.set(_currentBaseTab, name); paintSelection(); renderDetail(); VammoCart3D.update(payload());
    if (reveal && !$('cart-selected-dialog').open) $('cart-selected-dialog').showModal();
  }
  function reveal(name) {
    const normalized=normalizeCartName(name),known=getCarts().find(item=>normalizeCartName(item.nome)===normalized),targetBase=known?.base||getCartBase(normalized);
    if(!viewableBases().includes(targetBase))return false;
    _currentBaseTab=targetBase;$('cart-search').value='';$('cart-status-filter').value='';
    showPanel('carrinhos');render();const item=allItems.find(item=>normalizeCartName(item.cart.nome)===normalized);if(!item)return false;select(item.cart.nome);
    return $('cart-selected-dialog').open&&selected()===item.cart.nome;
  }
  function paintSelection() {
    document.querySelectorAll('.cart-card-main,.cart-panorama-pin').forEach(node => { const active = node.dataset.cart === selected(); node.dataset.selected = String(active); node.setAttribute('aria-pressed', String(active)); });
  }
  function payload() { return { all:allItems.map(item => ({name:item.cart.nome,status:item.st.status,nc:item.st.ncAbertas.length})), visible:visibleItems.map(item => item.cart.nome), selected:selected(), base:_currentBaseTab, mode }; }
  function renderDetail() {
    const item = visibleItems.find(item => item.cart.nome === selected());
    let html = '<h2>Selecione um carrinho</h2><p>Os detalhes e as ações aparecem aqui.</p>';
    if (item) {
      const {cart:c,st,recordId} = item, used = st.status === 'logado', operator = st.last?.mecanico || '', phone = used && _presLoaded ? cartPhone(operator, c.base) : null, away = !!(phone?.base && c.base && phone.base !== c.base);
      const age = phone?.lastUpdate ? Date.now() - Number(phone.lastUpdate) : NaN, fresh = Number.isFinite(age) && age >= -300000 && age <= 7200000;
      const phoneText = phone ? (phone.online && fresh ? 'Comunicação recente' : 'Sem comunicação recente') + (fresh && Number.isFinite(phone.battery) ? ' · ' + phone.battery + '%' : '') : used ? (_presLoaded ? 'Sem celular vinculado ao responsável' : 'Consultando celulares…') : 'Sem celular em uso neste carrinho';
      const manual = _manualPend[c.nome] ? action('Liberando…','manual',c.nome,'disabled') : action(_manualGrants.includes(c.nome)?'QR manual liberado (1 uso)':'Liberar QR manual (1 uso)','manual',c.nome);
      const operatorLabel=esc(person(operator)||'Sem responsável no histórico')+(operator?'<small>'+esc(operator)+'</small>':'');
      html = '<div class="cart-selection-heading"><div><h2>' + esc(c.nome) + '</h2><p>' + esc(c.base) + ' · ' + esc(getCartPerfil(c.nome)) + '</p></div><span class="cart-state ' + (used?'used':st.status==='deslogado'?'returned':'unknown') + '">' + stateLabel(st) + '</span></div><dl class="cart-selection-facts"><dt>' + (used?'Responsável pela retirada':'Último responsável') + '</dt><dd title="' + esc(operator) + '">' + operatorLabel + '</dd><dt>Último registro</dt><dd>' + esc(date(st.last?.ts)) + '</dd><dt>Celular do responsável</dt><dd>' + esc(phoneText) + (away ? '<small class="cart-phone-away">Celular da equipe ' + esc(phone.base) + ', usado em carrinho da equipe ' + esc(c.base) + '.</small>' : '') + (phone?.lastUpdate?'<small>Último contato: ' + esc(date(Number(phone.lastUpdate))) + (phone.battery == null || fresh ? '' : ' · carga informada na ocasião: ' + esc(phone.battery) + '%') + '</small>':'') + (phone && canOpenPhone(phone) ? action('Ver o Celular ' + esc(phone.deviceId),'phone',c.nome,'data-device="' + esc(phone.deviceId) + '"','cart-phone-link') : '') + '</dd></dl>' + '<h3>Pendências deste carrinho</h3>' + (st.ncAbertas.length?'<ul class="cart-selection-issues">' + st.ncAbertas.map(nc => '<li><div><strong>' + esc(nc.ferramenta) + '</strong><span>' + (nc.motivo==='faltando'?'Em falta':'Avaria registrada') + '</span></div><button type="button" class="nc-resolve-entry" data-nc-leader-cart="'+esc(c.nome)+'" data-nc-leader-tool="'+esc(nc.ferramenta)+'">Resolver NC</button></li>').join('') + '</ul>':'<p class="cart-selection-ok">Sem pendência registrada.</p>') + (c._foraDoCadastro?'<p class="cart-registration-note">Cadastro precisa de conferência.</p>':'') + '<div class="cart-selection-actions">' + action('Investigar ' + esc(c.nome),'investigate',c.nome,'','cart-investigate-primary') + action('Fotos e histórico','detail',c.nome,'data-record="' + esc(recordId) + '"') + '<details class="cart-more"><summary>Mais ações <span aria-hidden="true">⌄</span></summary><div>' + action('Ver etiqueta QR','qr',c.nome) + manual + (used?action('Forçar devolução','force',c.nome,'','cart-force-action'):'') + '</div></details></div><button type="button" class="cart-back-to-board" data-cart-action="back" data-cart="' + esc(c.nome) + '">Voltar aos carrinhos</button>';
    }
    if (item) html = html.replace('<h3>Pendências deste carrinho</h3>', accessSection(item.cart.nome) + '<h3>Pendências deste carrinho</h3>');
    if (html !== detailHtml) { const open = $('cart-selection-detail').querySelector('.cart-more')?.open && $('cart-selection-detail').querySelector('h2')?.textContent === item?.cart.nome; $('cart-selection-detail').innerHTML = html; detailHtml = html; if (open && item) $('cart-selection-detail').querySelector('.cart-more').open = true; }
  }
  function render() {
    const focus = rememberFocus(), records = getRecords(), carts = getCarts().slice(), known = new Set(carts.map(c => normalizeCartName(c.nome)));
    function include(name) { const normalized = normalizeCartName(name); if (normalized && !known.has(normalized)) { known.add(normalized); carts.push({nome:normalized,base:getCartBase(name),_foraDoCadastro:true}); } }
    (_serverOpenNCs||[]).forEach(nc => include(nc.carrinho));
    Object.entries(_serverLastByCart||{}).filter(([,record])=>record?.tipo==='checkin').forEach(([name])=>include(name));
    const bases = viewableBases(); if (isSupervisor()) _currentBaseTab = _SUPERVISOR_BASE; if (!bases.includes(_currentBaseTab)) _currentBaseTab = bases[0]||'';
    const active = carts.filter(c => c.base === _currentBaseTab), states = new Map(active.map(c => [c.nome,computeCartState(c.nome,records)]));
    const query = $('cart-search').value.toLowerCase().trim(), filter = $('cart-status-filter').value, sort = $('cart-sort').value;
    $('cart-workspace-caption').textContent = _currentBaseTab + ' · ' + active.length + ' carrinhos na operação';
    $('cart-base-tabs').innerHTML = bases.map(base => '<button type="button" class="base-tab cart-base-tab ' + (base===_currentBaseTab?'active':'') + '" data-cart-action="base" data-cart="' + esc(base) + '" aria-pressed="' + (base===_currentBaseTab) + '"><span>' + esc(base) + '<small>' + carts.filter(c=>c.base===base).length + '</small></span></button>').join('');
    const counts = {logado:0,deslogado:0,nc:0,access:0,unknown:0}; active.forEach(c => { const st=states.get(c.nome); counts[['logado','deslogado'].includes(st.status)?st.status:'unknown']++; if(st.ncAbertas.length)counts.nc++; if(accessAlerts(c.nome).length)counts.access++; });
    $('cart-stats-mini').innerHTML = [['logado','Logados','used'],['deslogado','Deslogados','returned'],['nc','Com NC','attention'],['access','Conferir acesso','attention'],['unknown','Sem registro','unknown']].map(([value,label,color]) => '<button type="button" class="cart-summary ' + color + (filter===value?' selected':'') + '" data-cart-action="filter" data-cart="' + value + '" aria-pressed="' + (filter===value) + '"><span>' + label + '<span class="cart-summary-mark"></span></span><strong>' + counts[value] + '</strong></button>').join('');
    function compare(a,b) { const sa=states.get(a.nome),sb=states.get(b.nome); return (sort==='attention'?Number(!!sb.ncAbertas.length||!!accessAlerts(b.nome).length)-Number(!!sa.ncAbertas.length||!!accessAlerts(a.nome).length):sort==='recent'?(Date.parse(sb.last?.ts)||0)-(Date.parse(sa.last?.ts)||0):0)||a.nome.localeCompare(b.nome,'pt-BR',{numeric:true}); }
    allItems = active.sort(compare).map(cart => { const st=states.get(cart.nome), photo=records.find(record=>normalizeCartName(record.carrinho)===normalizeCartName(cart.nome)&&['sup','inf','elv'].some(slot=>typeof record.fotos?.[slot]==='string'&&/^https?:/.test(record.fotos[slot]))); return {cart,st,recordId:photo?.id||st.last?.id||''}; });
    visibleItems = allItems.filter(({cart:c,st}) => (!query||[c.nome,st.last?.mecanico||'',person(st.last?.mecanico||''),getCartPerfil(c.nome)].join(' ').toLowerCase().includes(query))&&(!filter||filter==='nc'&&st.ncAbertas.length>0||filter==='access'&&accessAlerts(c.nome).length>0||filter==='unknown'&&!['logado','deslogado'].includes(st.status)||filter===st.status));
    if (!visibleItems.some(item=>item.cart.nome===selected())) selectedByBase.set(_currentBaseTab,'');
    const board = '<div class="base-section active" data-base="' + esc(_currentBaseTab) + '"><div class="cart-grid">' + visibleItems.map(card).join('') + '</div></div>';
    if (board !== boardHtml) { $('cart-base-sections').innerHTML=board;boardHtml=board; }
    const labels = visibleItems.map(item => '<button type="button" class="cart-panorama-pin" data-cart-action="select" data-cart="' + esc(item.cart.nome) + '" data-fault="' + !!item.st.ncAbertas.length + '" aria-label="' + esc(accessible(item)) + '">' + esc(item.cart.nome) + (item.st.ncAbertas.length?'<b aria-hidden="true"> !</b>':'') + '</button>').join('');
    if(labels!==labelsHtml){$('cart-panorama-labels').innerHTML=labels;labelsHtml=labels;}
    $('cart-view-map').setAttribute('aria-pressed',String(mode==='map'));$('cart-view-compact').setAttribute('aria-pressed',String(mode==='cards'));
    $('cart-panorama').hidden=mode!=='map'||!visibleItems.length;$('cart-base-sections').hidden=mode!=='cards'||!visibleItems.length;$('cart-board-empty').hidden=!!visibleItems.length;
    $('cart-board-count').textContent=visibleItems.length+' de '+active.length+' carrinhos';$('cart-selection-detail').hidden=!visibleItems.length;
    $('cart-access-note').textContent=window.VammoAgent?.accessStatus() || 'Conferência de acessos aguardando atualização.';
    $('cart-footer').textContent=visibleItems.length+' de '+active.length+' carrinhos em '+_currentBaseTab+' · '+carts.filter(c=>bases.includes(c.base)).length+' nas equipes autorizadas';
    paintSelection();renderDetail();VammoCart3D.update(payload());restoreFocus(focus);
    if($('cart-chips-by-base')&&!isSupervisor())$('cart-chips-by-base').innerHTML=BASES.map(base=>'<div class="cart-admin-base"><strong>'+esc(base)+'</strong>'+action('+ Novo carrinho','add',base)+'<div class="cart-list-chips">'+carts.filter(c=>c.base===base).map(c=>'<span class="cart-chip">'+esc(c.nome)+action('×','remove',c.nome,'aria-label="Remover '+esc(c.nome)+'"')+'</span>').join('')+'</div></div>').join('');
  }
  document.addEventListener('click',event=>{
    document.querySelectorAll('.cart-more[open]').forEach(menu=>{if(!menu.contains(event.target))menu.open=false});
    const button=event.target.closest('[data-cart-action]');if(!button||button.disabled)return;
    const menu=button.closest('.cart-more');if(menu)menu.open=false;
    const name=button.dataset.cart,type=button.dataset.cartAction;
    if(['detail','investigate','qr','access','phone'].includes(type)&&$('cart-selected-dialog').open)$('cart-selected-dialog').close();
    if(type==='phone'){openPhone(button.dataset.device,name);return}
    if(type==='close-selection')$('cart-selected-dialog').close();
    if(type==='access')VammoAgent.reviewAccess(button.dataset.id);
    if(type==='base'){_currentBaseTab=name;render()}
    if(type==='filter'){$('cart-status-filter').value=$('cart-status-filter').value===name?'':name;render()}
    if(type==='view')setView(name);
    if(type==='select')select(name);
    if(type==='detail')openCartDetail(name,button.dataset.record||'');
    if(type==='investigate')VammoAgent.investigateCart(name);
    if(type==='qr')openCartQR(name);
    if(type==='manual')liberarManualCart(name);
    if(type==='force')forcarCheckout(name,computeCartState(name,getRecords()).last?.mecanico||'');
    if(type==='add')addCartSequencial(name);
    if(type==='remove')removeCart(name);
    if(type==='clear'){$('cart-search').value='';$('cart-status-filter').value='';render()}
    if(type==='back'){$('cart-selected-dialog').close();const node=Array.from(document.querySelectorAll(mode==='map'?'.cart-panorama-pin':'.cart-card-main')).find(node=>node.dataset.cart===name);node?.focus();node?.scrollIntoView({block:'center',behavior:'instant'})}
    if(type==='retry-3d')VammoCart3D.retry().then(ok=>{if(ok)setView('map',false)});
  });
  mobile.addEventListener('change',()=>{mode=preference();if(document.querySelector('#panel-carrinhos.active'))render()});
  document.addEventListener('vammo:agent-updated',()=>{if(document.querySelector('#panel-carrinhos.active'))render()});
  document.addEventListener('vammo:phones-updated',()=>{presenceCheckedAt=Date.now();if(document.querySelector('#panel-carrinhos.active'))render()});
  document.addEventListener('vammo:logout',()=>{selectedByBase.clear();allItems=[];visibleItems=[];boardHtml=detailHtml=labelsHtml='';$('cart-base-sections').replaceChildren();$('cart-selection-detail').replaceChildren();$('cart-panorama-labels').replaceChildren();VammoCart3D.visibility(false)});
  window.VammoCarts={render,select,reveal,setView,view:()=>mode};
})();
