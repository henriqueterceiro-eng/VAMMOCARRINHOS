/* Shared interaction layer; business rules stay in each app's controller. */
(function () {
  const byId = id => document.getElementById(id);
  const icons = {
    dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    carrinhos: 'M4 7h16v11H4zM8 7V4h8v3M8 11h8M8 18v3M16 18v3',
    nc: 'M12 3 2 21h20L12 3zM12 9v5M12 17v1',
    registros: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h4',
    estoque: 'm3 7 9-4 9 4v10l-9 4-9-4V7zm0 0 9 4 9-4M12 11v10M8 5l9 4',
    colab: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-4-4',
    frota: 'M7 2h10v20H7zM11 18h2',
    agente: 'M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7l-9-4zM12 8v5M12 16h.01',
    config: 'M4 7h16M4 17h16M8 4v6M16 14v6',
    links: 'm10 13 4-4M8 16l-2 2a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0M14 8l2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0',
    perfis: 'M3 4h8l10 10-7 7L3 10V4zM7 7h.01',
    logs: 'M5 3h14v18H5zM8 7h8M8 11h8M8 15h5'
  };
  const svg = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (icons[name] || icons.registros) + '"/></svg>';

  function panelChanged(id) {
    document.querySelectorAll('.nav-item[data-panel]').forEach(el => {
      if (el.dataset.panel === id) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
    document.title = (byId('top-title')?.textContent || 'Carrinhos') + ' · Vammo';
  }

  function renderOverview() {
    const root = byId('operation-overview');
    if (!root || typeof getCarts !== 'function') return;
    const records = getRecords();
    const bases = viewableBases();
    const carts = getCarts().filter(cart => bases.includes(cart.base));
    let busy = 0, free = 0, unknown = 0;
    carts.forEach(cart => {
      const state = computeCartState(cart.nome, records);
      if (state.status === 'logado') busy++;
      else if (state.status === 'deslogado') free++;
      else unknown++;
    });
    const ncs = _serverOpenNCs.filter(nc => bases.includes(getCartBase(nc.carrinho)));
    root.innerHTML = [
      { number: carts.length, label: 'Carrinhos cadastrados', detail: bases.length === 1 ? bases[0] : bases.length + ' bases na operação', icon: 'carrinhos', panel: 'carrinhos' },
      { number: busy, label: 'Em uso', detail: 'Com entrada registrada', icon: 'colab', panel: 'carrinhos' },
      { number: free, label: 'Devolvidos', detail: unknown ? unknown + ' sem registro recente' : 'Com devolução registrada', icon: 'registros', panel: 'carrinhos' },
      { number: ncs.length, label: 'Pendências abertas', detail: 'Conferir e resolver', icon: 'nc', panel: 'nc', warning: ncs.length > 0 }
    ].map(item => '<button class="overview-stat' + (item.warning ? ' needs-attention' : '') + '" onclick="showPanel(\'' + item.panel + '\')"><span class="overview-stat-top">' + item.label + svg(item.icon) + '</span><strong>' + item.number + '</strong><span>' + item.detail + '</span></button>').join('');
    if (byId('nav-nc-count')) byId('nav-nc-count').textContent = ncs.length || '';
    if (byId('overview-date')) byId('overview-date').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' });
  }

  function syncState(state) {
    const el = byId('sync-status');
    if (!el) return;
    el.dataset.state = state;
    el.setAttribute('role', 'status');
    if (state === 'loading') el.textContent = 'Atualizando…';
    else if (state === 'error') el.textContent = 'Falha ao atualizar';
    else {
      el.textContent = 'Atualizado às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
      el.title = 'Última consulta confirmada pelo servidor';
    }
  }

  function updateWizard(screen, state) {
    const root = byId('wizard-steps');
    if (!root) return;
    const steps = [ ['screen-scan', 'Carrinho'], ['screen-checklist', 'Conferência'], ['screen-fotos', 'Fotos'], ['screen-assin', 'Assinatura'], ['screen-resumo', 'Revisão'] ];
    const current = steps.findIndex(step => step[0] === screen);
    root.hidden = current < 0;
    root.innerHTML = steps.map((step, index) => '<li' + (index === current ? ' aria-current="step"' : '') + ' class="' + (index < current ? 'complete' : '') + '"><span>' + (index < current ? '✓' : index + 1) + '</span>' + step[1] + '</li>').join('');
    document.body.dataset.screen = screen;
    let context = byId('operation-context');
    if (!context) {
      context = document.createElement('div'); context.id = 'operation-context'; context.className = 'operation-context';
      document.querySelector('.main')?.prepend(context);
    }
    context.hidden = current < 0;
    context.textContent = (state.tipo === 'checkout' ? 'Devolução' : 'Retirada') + (state.carrinho ? ' / ' + state.carrinho : ' / Identificação');
    if (screen === 'screen-ok') {
      const title = document.querySelector('#screen-ok .s-title');
      if (title) title.textContent = 'Guardado no celular';
      const subtitle = document.querySelector('#screen-ok .s-sub');
      if (subtitle) subtitle.textContent = 'Aguarde a confirmação do envio abaixo. Você pode iniciar outra operação.';
    }
  }

  function wizardHint(screen, state, signature) {
    const bar = byId('bottom-bar');
    if (!bar || ['screen-login', 'screen-tipo', 'screen-ok'].includes(screen)) return;
    let hint = byId('wizard-hint');
    if (!hint) { hint = document.createElement('div'); hint.id = 'wizard-hint'; hint.setAttribute('role', 'status'); bar.prepend(hint); }
    let text = '';
    if (screen === 'screen-scan') text = state.cartChecking || state.ncChecking ? 'Conferindo o carrinho no servidor…' : state.cartLocked ? 'Resolva o aviso do carrinho para continuar.' : state.carrinho ? 'Carrinho identificado. Continue para conferir.' : 'Leia o QR para continuar.';
    if (screen === 'screen-checklist') text = 'Confira todas as ferramentas. Registre o motivo de cada problema.';
    if (screen === 'screen-fotos') {
      const n = Object.values(state.fotos).filter(Boolean).length;
      text = n === 3 ? 'As 3 fotos estão prontas.' : 'Faltam ' + (3 - n) + ' foto(s) para continuar.';
    }
    if (screen === 'screen-assin') text = signature ? 'Assinatura pronta. Revise a operação.' : 'Assine no quadro para continuar.';
    if (screen === 'screen-resumo') text = 'Confira o carrinho e a operação antes de confirmar.';
    hint.textContent = text;
  }

  function focusScreen(id) {
    const root = byId(id);
    const title = root?.querySelector('.s-title');
    if (title) {
      title.setAttribute('role', 'heading'); title.setAttribute('aria-level', '1'); title.tabIndex = -1;
      requestAnimationFrame(() => title.focus({ preventScroll: true }));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // Async callbacks keep their operation ID even when the user starts a new one.
  function operationStatus(element, id, currentId) {
    return {
      set textContent(value) { if (currentId() === id && element) element.textContent = value; },
      style: new Proxy({}, { set(_, key, value) { if (currentId() === id && element) element.style[key] = value; return true; } })
    };
  }
  function confirmedOperation() {
    const title = document.querySelector('#screen-ok .s-title');
    const subtitle = document.querySelector('#screen-ok .s-sub');
    if (title) title.textContent = 'Registro confirmado';
    if (subtitle) subtitle.textContent = 'A operação chegou ao servidor.';
  }

  function qrPNG(box) {
    const source = box.querySelector('canvas');
    if (!source?.width) return '';
    // Four modules on each side, including version-1 labels (21 modules).
    const margin = Math.ceil(source.width * 4 / 21);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = source.width + margin * 2;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, margin, margin);
    return canvas.toDataURL('image/png');
  }
  function authenticated() {
    const layout = document.querySelector('.app-gestor .layout');
    if (layout) layout.inert = false;
  }

  window.VammoUI = { panelChanged, renderOverview, syncState, updateWizard, wizardHint, focusScreen, operationStatus, confirmedOperation, qrPNG, authenticated };

  // Keyboard access for legacy navigation, photo labels and modal focus.
  document.addEventListener('keydown', event => {
    const el = event.target;
    if ((event.key === 'Enter' || event.key === ' ') && el.matches('.nav-item[role="button"], .photo-slot')) {
      event.preventDefault(); el.click();
    }
    if (event.key !== 'Tab') return;
    const dialogs = [...document.querySelectorAll('.modal-ov, .lock-popup-ov, #login-gate')].filter(node => getComputedStyle(node).display !== 'none' && !node.classList.contains('hidden'));
    const dialog = dialogs.find(node => node.id === 'login-gate') || dialogs.at(-1);
    if (!dialog) return;
    const items = [...dialog.querySelectorAll('button:not([disabled]), input:not([hidden]), select, [tabindex="0"], iframe[src*="accounts.google.com"]')].filter(node => node.getClientRects().length);
    if (!items.length) return;
    if (event.shiftKey && (el === items[0] || !dialog.contains(el))) { event.preventDefault(); items.at(-1).focus(); }
    else if (!event.shiftKey && (el === items.at(-1) || !dialog.contains(el))) { event.preventDefault(); items[0].focus(); }
  });

  document.querySelectorAll('.nav-item[data-panel] .nav-icon').forEach(el => { el.innerHTML = svg(el.parentElement.dataset.panel); });
  document.querySelectorAll('.photo-slot').forEach(el => { el.tabIndex = 0; el.setAttribute('role', 'button'); });
  document.querySelectorAll('.modal-ov, .lock-popup-ov').forEach(el => { el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); });
  document.querySelector('.hamburger')?.setAttribute('aria-label', 'Abrir menu');
  document.querySelector('.btn-back')?.setAttribute('aria-label', 'Voltar à etapa anterior');
  if (byId('sync-status') && document.body.classList.contains('app-gestor')) byId('sync-status').textContent = 'Aguardando atualização';

  const nav = document.querySelector('.app-gestor .nav');
  if (nav) {
    const nodes = [...nav.children];
    ['dashboard', 'carrinhos', 'nc', 'registros', 'estoque'].forEach(id => {
      const el = nodes.find(node => node.dataset.panel === id); if (el) nav.appendChild(el);
    });
    const label = document.createElement('div'); label.className = 'nav-group-label'; label.textContent = 'Gestão'; nav.appendChild(label);
    nodes.filter(node => !['dashboard', 'carrinhos', 'nc', 'registros', 'estoque'].includes(node.dataset.panel) && !node.classList.contains('nav-group-label')).forEach(node => nav.appendChild(node));
    const firstLabel = nodes.find(node => node.classList.contains('nav-group-label')); if (firstLabel) nav.prepend(firstLabel);
  }
  const layout = document.querySelector('.app-gestor .layout');
  if (layout && byId('login-gate')) layout.inert = true;

  function networkState() {
    let banner = byId('network-banner');
    if (!banner) { banner = document.createElement('div'); banner.id = 'network-banner'; banner.setAttribute('role', 'status'); document.body.prepend(banner); }
    banner.hidden = navigator.onLine;
    banner.textContent = document.body.classList.contains('app-checkin') ? 'Sem internet. Os registros guardados serão enviados quando a conexão voltar.' : 'Sem internet. Os dados exibidos podem estar desatualizados.';
  }
  window.addEventListener('online', networkState);
  window.addEventListener('offline', networkState);
  networkState();
  if ('serviceWorker' in navigator && document.body.classList.contains('app-checkin')) {
    navigator.serviceWorker.register('sw.js').catch(error => console.warn('Cache offline indisponível:', error));
  }
})();
