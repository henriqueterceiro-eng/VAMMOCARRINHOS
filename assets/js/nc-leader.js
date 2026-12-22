/* Resolve one current occurrence from the cart, preserving its stock and receipt trail. */
(function () {
  if (document.body.classList.contains('app-checkin')) return;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const key = nc => [nc.carrinho, nc.ferramenta, nc.recId || nc.id || '', nc.ts || ''].join('|');
  const context = { cart: '', tool: '', data: null, busy: false, generation: 0, opener: null };
  let dialog, body;
  function button(label, action, attributes = '') { return '<button type="button" data-ncl="' + action + '" ' + attributes + '>' + label + '</button>'; }
  function status(text, error = false) { const node = body.querySelector('[role="status"]'); if (node) { node.textContent = text; node.dataset.error = String(error); } }
  function frame(content) {
    body.innerHTML = '<h2 id="nc-leader-title">Resolver NC</h2><p class="ncl-cart">' + esc(context.cart) + '</p><p class="ncf-status" role="status"></p>' + content;
  }
  function occurrence() { return context.data?.ncs.find(nc => nc.carrinho === context.cart && nc.ferramenta === context.tool); }
  function activeOrder(nc) { return context.data.orders.find(order => order.ncKey === key(nc) && ['requested', 'reserved', 'delivered', 'disputed'].includes(order.status)); }
  function back() { if (!context.busy) render(); }
  async function load() {
    const generation = context.generation;
    if (!VammoPhones.credential()) {
      frame('<p>Confirme sua conta para conferir e resolver as ocorrências deste carrinho.</p><div id="ncl-google"></div>');
      VammoPhones.authorize(body.querySelector('#ncl-google'), load); return;
    }
    frame('<p>Conferindo as ocorrências e o estoque da base…</p>');
    const data = await VammoNCFlow.refresh();
    if (generation !== context.generation || !dialog.open) return;
    if (!data) { body.insertAdjacentHTML('beforeend', button('Tentar atualizar novamente', 'reload')); return; }
    context.data = data; render();
  }
  function render() {
    if (!context.data) return;
    const ncs = context.data.ncs.filter(nc => nc.carrinho === context.cart);
    if (!context.tool) {
      frame(ncs.length ? '<p>Escolha a ocorrência que deseja resolver.</p><div class="ncl-occurrences">' + ncs.map(nc => '<article><strong>' + esc(nc.ferramenta) + '</strong><span>' + (nc.motivo === 'faltando' ? 'Faltando' : 'Quebrada/danificada') + '</span>' + button('Resolver NC', 'choose', 'data-tool="' + esc(nc.ferramenta) + '"') + '</article>').join('') + '</div>' : '<p>Não há ocorrência aberta disponível para este carrinho.</p>'); return;
    }
    const nc = occurrence();
    if (!nc) { frame('<h3>' + esc(context.tool) + '</h3><p>Não há mais uma NC aberta deste item no seu acesso.</p>' + button('Voltar ao carrinho', 'close')); return; }
    const order = activeOrder(nc), pending = VammoNCFlow.pendingFor(context.cart, context.tool);
    let html = '<h3>' + esc(nc.ferramenta) + '</h3><p>' + (nc.motivo === 'faltando' ? 'Ferramenta faltando' : 'Ferramenta quebrada ou danificada') + '</p>';
    if (pending) {
      frame(html + '<p>Há uma etapa sem confirmação. Confira o resultado antes de iniciar outra entrega.</p>' + button('Conferir confirmação', 'reload') + button('Tentar a mesma etapa novamente', 'retry')); return;
    }
    if (order?.status === 'delivered') {
      frame(html + '<div class="ncl-state"><strong>Aguardando aceite do mecânico</strong><p>A reposição foi entregue a <b>' + esc(order.requesterEmail) + '</b>. O aviso aparece no app dele para conferir e aceitar. A NC será resolvida após esse aceite.</p></div>' + button('Atualizar confirmação', 'reload') + button('Voltar ao carrinho', 'close')); return;
    }
    if (order?.status === 'disputed') {
      frame(html + '<div class="ncl-state"><strong>O mecânico informou uma divergência</strong><p>' + esc(order.disputeNote || 'Confira a ferramenta entregue antes de continuar.') + '</p></div>' + button('Conferir retorno físico', 'return') + button('Voltar ao carrinho', 'close')); return;
    }
    html += '<p>Como você vai tratar esta ocorrência?</p><div class="ncl-options">';
    if (nc.motivo === 'faltando' && nc.foundAllowed !== false) html += '<article><h4>Ferramenta encontrada</h4><p>Registre a foto e encerre a falta, sem saída do estoque.</p>' + button('Registrar encontrada', 'found') + '</article>';
    html += '<article><h4>Repor ferramenta</h4><p>Debita uma unidade do carrinho mãe de ' + esc(nc.base) + ' e envia o recebimento ao mecânico.</p>' + button('Repor ferramenta', 'deliver') + '</article></div>';
    if (order) html += '<p class="ncl-note">Já há uma solicitação de ' + esc(order.requesterEmail) + '. Repor usa essa mesma solicitação.' + (nc.motivo === 'faltando' && nc.foundAllowed !== false ? ' Registrar encontrada cancela a solicitação pendente e libera sua reserva.' : '') + '</p>';
    frame(html);
  }
  function options(nc, order) {
    return (context.data.recipients || []).filter(person => (!person.base || person.base === nc.base) && (!order || person.email === order.requesterEmail));
  }
  function deliveryForm() {
    const nc = occurrence(); if (!nc) return render();
    const order = activeOrder(nc), row = context.data.inventory[nc.base]?.find(item => item.tool === nc.ferramenta);
    const available = Number(row?.available || 0) + (order?.status === 'reserved' ? order.qty : 0);
    if (available < 1) { frame('<h3>' + esc(nc.ferramenta) + '</h3><p>Sem saldo disponível no carrinho mãe de ' + esc(nc.base) + '. Confira o estoque antes de registrar uma reposição.</p>' + button('Voltar às opções', 'back')); return; }
    const recipients = options(nc, order);
    const last = typeof computeCartState === 'function' ? computeCartState(context.cart, getRecords()).last?.mecanico : '';
    const selected = order?.requesterEmail || (recipients.some(person => person.email === last) ? last : '');
    frame('<h3>Repor ' + esc(nc.ferramenta) + '</h3><p>Carrinho mãe de ' + esc(nc.base) + ': ' + available + ' unidade(s) disponível(is).</p><form id="ncl-delivery-form"><label>Quem está recebendo?<select id="ncl-recipient" required ' + (order ? 'disabled' : '') + '><option value="">Selecione o mecânico</option>' + recipients.map(person => '<option value="' + esc(person.email) + '" ' + (person.email === selected ? 'selected' : '') + '>' + esc(person.name === person.email ? person.email : person.name + ' — ' + person.email) + '</option>').join('') + '</select></label><label class="ncl-check"><input id="ncl-physical" type="checkbox" required>Entreguei fisicamente uma unidade desta ferramenta ao mecânico selecionado.</label><p>A confirmação dá uma única baixa no estoque. O mecânico recebe o aviso no app e precisa aceitar para encerrar a NC.</p><button type="submit" ' + (!recipients.length ? 'disabled' : '') + '>Confirmar reposição</button>' + button('Voltar às opções', 'back') + '</form>');
    if (!recipients.length) status('Nenhum destinatário ativo disponível nesta seleção. Confira o cadastro do colaborador.', true);
    body.querySelector('form').onsubmit = event => {
      event.preventDefault();
      run('deliverForNC', { ncKey: key(nc), toEmail: body.querySelector('#ncl-recipient').value, physicalConfirmed: body.querySelector('#ncl-physical').checked, expectedOrderId: order?.id || '', ...(order ? { expectedVersion: order.version } : {}) });
    };
  }
  async function photoData(file) {
    if (!file?.type.startsWith('image/') || file.size > 25 * 1024 * 1024) throw new Error('Selecione uma foto de até 25 MB.');
    const url = URL.createObjectURL(file), image = new Image();
    try {
      image.src = url; await image.decode();
      const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL('image/jpeg', 0.7); canvas.width = canvas.height = 0;
      if (result.length > 900000) throw new Error('Tire outra foto da ferramenta. O arquivo ficou grande demais.');
      return result;
    } finally { URL.revokeObjectURL(url); }
  }
  function foundForm() {
    const nc = occurrence(); if (!nc) return render();
    frame('<h3>Registrar ferramenta encontrada</h3><p>' + esc(nc.ferramenta) + '</p><form><label>Foto da ferramenta<input type="file" id="ncl-photo" accept="image/*" capture="environment" required></label><img id="ncl-preview" alt="Foto da ferramenta encontrada" hidden><label>Observação (opcional)<textarea id="ncl-note" maxlength="500"></textarea></label><label class="ncl-check"><input type="checkbox" id="ncl-physical" required>Encontrei a ferramenta, conferi que pertence a este carrinho e está em condição de uso.</label><p>A foto e a conferência ficam no histórico. A falta é encerrada sem movimentar o estoque.</p><button type="submit">Confirmar e resolver NC</button>' + button('Voltar às opções', 'back') + '</form>');
    const generation = context.generation, form = body.querySelector('form'), submit = form.querySelector('[type="submit"]'); let photo = '', photoGeneration = 0;
    body.querySelector('#ncl-photo').onchange = async event => {
      const currentPhoto = ++photoGeneration; photo = ''; submit.disabled = true; body.querySelector('#ncl-preview').hidden = true;
      try { const data = await photoData(event.target.files[0]); if (currentPhoto !== photoGeneration || generation !== context.generation || !form.isConnected) return; photo = data; const preview = body.querySelector('#ncl-preview'); preview.src = data; preview.hidden = false; status('Foto pronta para a conferência.'); }
      catch (error) { if (form.isConnected) status(error.message, true); }
      finally { if (currentPhoto === photoGeneration && form.isConnected) submit.disabled = false; }
    };
    form.onsubmit = event => { event.preventDefault(); if (!photo) return status('Anexe uma foto da ferramenta encontrada.', true); run('found', { ncKey: key(nc), physicalConfirmed: body.querySelector('#ncl-physical').checked, note: body.querySelector('#ncl-note').value.trim() || 'Ferramenta encontrada e conferida no carrinho ' + nc.carrinho + ' pela liderança.', photo }); };
  }
  function returnForm() {
    const nc = occurrence(), order = nc && activeOrder(nc); if (!order) return render();
    frame('<h3>Conferir retorno físico</h3><p>' + esc(order.tool) + '</p><form><label>Condição da ferramenta devolvida<select id="ncl-condition" required><option value="">Selecione</option><option value="usable">Correta e utilizável</option><option value="damaged">Danificada, separar em quarentena</option></select></label><label class="ncl-check"><input type="checkbox" id="ncl-physical" required>Recebi e conferi fisicamente a ferramenta devolvida.</label><button type="submit">Registrar retorno físico</button>' + button('Voltar às opções', 'back') + '</form>');
    body.querySelector('form').onsubmit = event => { event.preventDefault(); run('return', { orderId: order.id, expectedVersion: order.version, condition: body.querySelector('#ncl-condition').value, physicalConfirmed: body.querySelector('#ncl-physical').checked }); };
  }
  function finished(data) {
    context.data = data; const result = data.result;
    if (result?.status === 'found') frame('<div class="ncl-state"><h3>NC resolvida</h3><p>' + esc(result.tool) + ' encontrada. A foto e sua conferência foram registradas; o estoque foi preservado.</p></div>' + button('Voltar ao carrinho', 'close'));
    else if (result?.status === 'delivered') render();
    else render();
  }
  function run(kind, props) { return submit(() => VammoNCFlow.execute(kind, props)); }
  async function submit(action) {
    if (context.busy) return;
    const generation = context.generation, controls = [...dialog.querySelectorAll('button,input,select,textarea')].map(node => [node,node.disabled]); context.busy = true; controls.forEach(([node]) => node.disabled = true); status('Registrando a conferência…');
    try { const result = await action(); if (generation !== context.generation || !dialog.open) return; if (result) finished(result); else if (VammoNCFlow.pendingFor(context.cart, context.tool)) { context.data = VammoNCFlow.data(); render(); status('A etapa ainda não foi confirmada. Confira o resultado ou retome a mesma etapa.', true); } }
    finally { if (generation === context.generation) { context.busy = false; controls.forEach(([node,disabled]) => { if(node.isConnected)node.disabled=disabled; }); } }
  }
  async function open(cart, tool = '') {
    if (context.busy) return;
    context.generation++; context.cart = cart; context.tool = tool; context.data = null; context.opener = document.activeElement;
    if (!dialog.open) dialog.showModal(); await load();
  }
  function close() { if (context.busy) return; context.generation++; dialog.close(); context.opener?.focus?.({ preventScroll: true }); }
  function init() {
    dialog = document.createElement('dialog'); dialog.id = 'nc-leader-dialog'; dialog.className = 'nc-leader-dialog'; dialog.setAttribute('aria-labelledby', 'nc-leader-title');
    dialog.innerHTML = '<div class="ncl-close">' + button('Atualizar', 'reload') + button('Fechar', 'close') + '</div><div id="nc-leader-body"></div>'; document.body.append(dialog); body = dialog.querySelector('#nc-leader-body');
    dialog.addEventListener('cancel', event => { if (context.busy) event.preventDefault(); });
    document.addEventListener('click', async event => {
      const entry = event.target.closest('[data-nc-leader-cart]'); if (entry) return open(entry.dataset.ncLeaderCart, entry.dataset.ncLeaderTool || '');
      const action = event.target.closest('#nc-leader-dialog [data-ncl]'); if (!action || action.disabled || context.busy) return;
      const type = action.dataset.ncl;
      if (type === 'choose') { context.tool = action.dataset.tool; render(); }
      if (type === 'found') foundForm(); if (type === 'deliver') deliveryForm(); if (type === 'return') returnForm(); if (type === 'back') back(); if (type === 'close') close(); if (type === 'reload') await load();
      if (type === 'retry') await submit(() => VammoNCFlow.retryPending(context.cart, context.tool));
    });
    window.reporFerramenta = (_id, tool, cart) => open(cart, tool);
    window.abrirResolverTodosModal = cart => open(cart);
    document.addEventListener('vammo:logout', () => { context.generation++; context.busy = false; context.data = null; dialog.close(); body.replaceChildren(); dialog.querySelectorAll('button').forEach(node => node.disabled = false); });
  }
  window.VammoNCLeader = { open, close };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
