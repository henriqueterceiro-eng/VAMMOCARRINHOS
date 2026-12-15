(function () {
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let renderedBoard = '';
  function action(label, type, cart, extra = '', classes = '') { return '<button type="button" class="' + classes + '" data-cart-action="' + type + '" data-cart="' + esc(cart) + '" ' + extra + '>' + label + '</button>'; }
  const icons = {
    photo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 6-6 4 4 3-3 4 4"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg>',
    person: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 11h18"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/></svg>'
  };
  function card(c, st, recordId, phone, manual) {
    const used = st.status === 'logado', returned = st.status === 'deslogado', count = st.ncAbertas.length, operator = st.last?.mecanico || '';
    const time = st.last?.ts ? new Date(st.last.ts).toLocaleString('pt-BR', { timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit' }) : 'Sem registro recente';
    const batteryFresh = phone?.lastUpdate && Date.now() - Number(phone.lastUpdate) <= 2 * 3600000;
    const phoneTitle = phone ? (phone.online ? 'Conexão recente' : 'Sem conexão recente') + '. Última comunicação: ' + new Date(phone.lastUpdate).toLocaleString('pt-BR') + (phone.battery == null ? '' : '. Última carga informada: ' + phone.battery + '%.') : used ? (_presLoaded ? 'Nenhum celular vinculado ao responsável' : 'Aguardando consulta dos celulares') : 'Sem celular em uso neste carrinho';
    const name = operator.includes('@') ? operator.split('@')[0].split(/[._]/).map(part=>part.charAt(0).toUpperCase()+part.slice(1)).join(' ') : operator;
    return `<article class="cart-tile ${count ? 'needs-check' : ''}" data-cart-name="${esc(c.nome)}">
      <header class="cart-card-top"><h2>${esc(c.nome)}</h2><span class="cart-phone-compact ${phone?.online ? 'connected' : ''}" title="${esc(phoneTitle)}">${icons.phone}<span>${batteryFresh && phone.battery != null ? esc(phone.battery)+'%' : '—'}</span></span><span class="cart-state ${used ? 'used' : returned ? 'returned' : 'unknown'}"><span></span>${used ? 'Em uso' : returned ? 'Devolvido' : 'Sem registro'}</span></header>
      <button type="button" class="cart-model-preview" data-cart-action="3d" data-cart="${esc(c.nome)}" aria-label="Modelo 3D do ${esc(c.nome)}: abrir ou fechar gavetas" aria-describedby="cart-model-help" aria-pressed="false"><img src="assets/img/cart-preview.png" alt="" loading="lazy"><span class="cart-profile-overlay">${esc(getCartPerfil(c.nome))}</span><span class="cart-model-tip">Arraste para girar</span></button>
      <div class="cart-record-line"><span class="cart-person-name" title="${esc(operator || 'Sem responsável no histórico disponível')}">${icons.person}<strong>${esc(name || 'Sem responsável')}</strong></span><time title="Último registro">${icons.clock}${esc(time)}</time></div>
      ${used ? '<div class="cart-work-detail">'+osBadgeHtml(operator,st.last?.ts||'')+reparoPillHtml(operator)+flagIotHtml(operator)+'</div>' : ''}
      ${count ? action('<span aria-hidden="true">!</span> '+count+' pendência'+(count===1?'':'s')+' para conferir <span aria-hidden="true">›</span>','detail',c.nome,'data-record="'+esc(recordId)+'"','cart-pending-link') : '<p class="cart-no-pending"><span aria-hidden="true">✓</span> Sem pendência registrada</p>'}
      ${c._foraDoCadastro ? '<p class="cart-registration-note">Cadastro precisa de conferência</p>' : ''}
      <div class="cart-tile-actions">${action(icons.photo+'Fotos','detail',c.nome,'data-record="'+esc(recordId)+'" aria-label="Fotos e histórico"','cart-main-action')}${action(icons.search+'Investigar','investigate',c.nome)}<details class="cart-more"><summary>Ações <span aria-hidden="true">⌄</span></summary><div>${action('Ver etiqueta QR','qr',c.nome)}${manual}${used?action('Forçar devolução','force',c.nome,'','cart-force-action'):''}</div></details></div>
    </article>`;
  }
  function render() {
    const focused=document.activeElement?.matches('[data-cart-action]') ? {cart:document.activeElement.dataset.cart,action:document.activeElement.dataset.cartAction} : null;
    const openMenus=new Set(Array.from(document.querySelectorAll('.cart-more[open]')).map(menu=>menu.closest('.cart-tile')?.dataset.cartName));
    const records = getRecords(), carts = getCarts().slice(), known = new Set(carts.map(c => normalizeCartName(c.nome)));
    function include(name) { const normalized = normalizeCartName(name); if (normalized && !known.has(normalized)) { known.add(normalized); carts.push({ nome: normalized, base: getCartBase(name), _foraDoCadastro: true }); } }
    (_serverOpenNCs || []).forEach(nc => include(nc.carrinho));
    Object.entries(_serverLastByCart || {}).filter(([,record]) => record?.tipo === 'checkin').forEach(([name]) => include(name));
    const bases = viewableBases();
    if (isSupervisor()) _currentBaseTab = _SUPERVISOR_BASE;
    if (!bases.includes(_currentBaseTab)) _currentBaseTab = bases[0] || '';
    const states = new Map(carts.map(c => [c.nome, computeCartState(c.nome, records)]));
    const query = ($('cart-search').value || '').toLowerCase().trim(), filter = $('cart-status-filter').value, sort = $('cart-sort').value;
    const active = carts.filter(c => c.base === _currentBaseTab);
    const counts = { all: active.length, logado: active.filter(c => states.get(c.nome).status === 'logado').length, deslogado: active.filter(c => states.get(c.nome).status === 'deslogado').length, nc: active.filter(c => states.get(c.nome).ncAbertas.length).length, unknown: active.filter(c => !['logado', 'deslogado'].includes(states.get(c.nome).status)).length };
    $('cart-workspace-caption').textContent = _currentBaseTab + ' · ' + active.length + ' carrinho(s) na operação';
    $('cart-base-tabs').innerHTML = bases.map(base => { const items = carts.filter(c => c.base === base), used = items.filter(c => states.get(c.nome).status === 'logado').length; return '<button type="button" class="base-tab cart-base-tab ' + (base === _currentBaseTab ? 'active' : '') + '" data-cart-action="base" data-cart="' + esc(base) + '" aria-pressed="' + (base === _currentBaseTab) + '"><span>' + esc(base) + '<small>' + items.length + '</small></span><span class="cart-base-caption">' + used + ' em uso</span></button>'; }).join('');
    $('cart-stats-mini').innerHTML = [ ['logado', 'Em uso', counts.logado, 'Com retirada registrada', 'used'], ['deslogado', 'Devolvidos', counts.deslogado, 'Com devolução registrada', 'returned'], ['nc', 'Com pendência', counts.nc, 'Ferramentas para conferir', 'attention'], ['unknown', 'Sem registro', counts.unknown, 'Sem histórico recente', 'unknown'] ].map(([value,label,count,detail,color]) => '<button type="button" class="cart-summary ' + color + (filter === value ? ' selected' : '') + '" data-cart-action="filter" data-cart="' + value + '" aria-pressed="' + (filter === value) + '"><span>' + label + '<span class="cart-summary-mark"></span></span><strong>' + count + '</strong><small>' + detail + '</small></button>').join('');
    function matches(c) { const st = states.get(c.nome); return (!query || [c.nome, st.last?.mecanico || '', getCartPerfil(c.nome)].join(' ').toLowerCase().includes(query)) && (!filter || filter === 'nc' && st.ncAbertas.length > 0 || filter === 'unknown' && !['logado', 'deslogado'].includes(st.status) || filter === st.status); }
    const visible = active.filter(matches).sort((a,b) => { const sa = states.get(a.nome), sb = states.get(b.nome); return (sort === 'attention' ? Number(!!sb.ncAbertas.length) - Number(!!sa.ncAbertas.length) : sort === 'recent' ? (Date.parse(sb.last?.ts) || 0) - (Date.parse(sa.last?.ts) || 0) : 0) || a.nome.localeCompare(b.nome, 'pt-BR', { numeric:true }); });
    const board = '<div class="base-section active" data-base="' + esc(_currentBaseTab) + '"><div class="cart-grid">' + visible.map(c => {
      const st = states.get(c.nome), used = st.status === 'logado', returned = st.status === 'deslogado', hasNC = !!st.ncAbertas.length, operator = st.last?.mecanico || '', profile = getCartPerfil(c.nome);
      const recordWithPhotos = records.find(record => normalizeCartName(record.carrinho) === normalizeCartName(c.nome) && ['sup','inf','elv'].some(slot => typeof record.fotos?.[slot] === 'string' && /^https?:/.test(record.fotos[slot])));
      const recordId = recordWithPhotos?.id || st.last?.id || '';
      const phone = used && _presLoaded ? mecDevice(operator) : null;
      const manual = _manualPend[c.nome] ? action('Liberando…', 'manual', c.nome, 'disabled') : action(_manualGrants.includes(c.nome) ? 'QR manual liberado (1 uso)' : 'Liberar QR manual (1 uso)', 'manual', c.nome);
      return card(c, st, recordId, phone, manual);
    }).join('') + '</div>' + (!visible.length ? '<div class="cart-empty"><span>⌕</span><h2>Nenhum carrinho neste filtro</h2><p>Tente outro nome, colaborador ou situação.</p><button type="button" data-cart-action="clear">Limpar filtros</button></div>' : '') + '</div>';
    if (board !== renderedBoard || !$('cart-base-sections').firstElementChild) { $('cart-base-sections').innerHTML=board;renderedBoard=board; }
    $('cart-footer').textContent = visible.length + ' de ' + active.length + ' carrinho(s) em ' + _currentBaseTab + ' · ' + carts.filter(c => bases.includes(c.base)).length + ' nas equipes autorizadas';
    VammoCart3D.update();
    document.querySelectorAll('.cart-tile').forEach(tile=>{if(openMenus.has(tile.dataset.cartName))tile.querySelector('.cart-more').open=true});
    if(focused)Array.from(document.querySelectorAll('[data-cart-action]')).find(button=>button.dataset.cart===focused.cart&&button.dataset.cartAction===focused.action)?.focus({preventScroll:true});
    if ($('cart-chips-by-base') && !isSupervisor()) $('cart-chips-by-base').innerHTML = BASES.map(base => '<div class="cart-admin-base"><strong>' + esc(base) + '</strong>' + action('+ Novo carrinho', 'add', base) + '<div class="cart-list-chips">' + carts.filter(c => c.base === base).map(c => '<span class="cart-chip">' + esc(c.nome) + action('×', 'remove', c.nome, 'aria-label="Remover ' + esc(c.nome) + '"') + '</span>').join('') + '</div></div>').join('');
  }
  document.addEventListener('click', event => {
    document.querySelectorAll('.cart-more[open]').forEach(menu => { if (!menu.contains(event.target)) menu.open = false; });
    const button = event.target.closest('[data-cart-action]'); if (!button || button.disabled) return;
    const menu=button.closest('.cart-more');if(menu)menu.open=false;
    const name = button.dataset.cart, type = button.dataset.cartAction;
    if (type === 'base') { _currentBaseTab = name; render(); }
    if (type === 'filter') { $('cart-status-filter').value = $('cart-status-filter').value === name ? '' : name; render(); }
    if (type === 'detail') openCartDetail(name, button.dataset.record || '');
    if (type === 'investigate') VammoAgent.investigateCart(name);
    if (type === '3d') VammoCart3D.select(name);
    if (type === 'qr') openCartQR(name);
    if (type === 'manual') liberarManualCart(name);
    if (type === 'force') forcarCheckout(name, computeCartState(name, getRecords()).last?.mecanico || '');
    if (type === 'add') addCartSequencial(name);
    if (type === 'remove') removeCart(name);
    if (type === 'clear') { $('cart-search').value = ''; $('cart-status-filter').value = ''; render(); }
  });
  window.VammoCarts = { render };
})();
