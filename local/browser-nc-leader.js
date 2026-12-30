async (page) => {
  const base = 'http://127.0.0.1:8796/', leader = 'henrique.terceiro@vammo.com', mechanic = 'pedro.demo@vammo.com';
  const tool = 'Alicate de corte', damaged = 'Soquete 13mm', foundTool = 'Marreta 1kg', results = [], errors = [], calls = [];
  const quantities = { [tool]: 3, [damaged]: 0, [foundTool]: 2 }, orders = [], receipts = new Map();
  const key = nc => [nc.carrinho, nc.ferramenta, nc.recId, nc.ts].join('|');
  let failBeforeDelivery = true, loseResponse = true, ncs = [
    { base: 'Mooca', carrinho: 'MC 03', ferramenta: tool, motivo: 'faltando', recId: 'episode:leader-1', ts: '2026-12-20T08:00:00Z' },
    { base: 'Mooca', carrinho: 'MC 03', ferramenta: damaged, motivo: 'quebrado', recId: 'episode:leader-2', ts: '2026-12-20T08:00:00Z' },
    { base: 'Mooca', carrinho: 'MC 03', ferramenta: foundTool, motivo: 'faltando', recId: 'episode:leader-3', ts: '2026-12-20T08:00:00Z' }
  ];
  const check = (name, value) => { if (!value) throw new Error(name); results.push(name); };
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(email => localStorage.setItem('vammo_colab_emails', JSON.stringify([email])), mechanic);
  await page.route('https://accounts.google.com/**', route => {
    if (!route.request().url().includes('/gsi/client')) return route.abort();
    return route.fulfill({ contentType: 'application/javascript', body: `window.google={accounts:{id:{initialize(o){window.__qaLogin=o.callback},renderButton(el){const b=document.createElement('button');b.textContent='Entrar para teste';b.onclick=()=>window.__qaLogin({credential:'x.'+btoa(JSON.stringify({email:location.pathname.includes('checkin')?'${mechanic}':'${leader}',name:'Pessoa de teste',sub:'qa-user',exp:Math.floor(Date.now()/1000)+3600}))+'.x'});el.appendChild(b)},disableAutoSelect(){},prompt(){}}}};` });
  });
  function data(audience, result = null) {
    const isMechanic = audience === 'mechanic';
    return { ok: true, actor: { email: isMechanic ? mechanic : leader, role: isMechanic ? 'mechanic' : 'leader', central: false, bases: ['Mooca'] }, ncs, orders: isMechanic ? orders.filter(order => order.requesterEmail === mechanic) : orders, inventory: { Mooca: Object.entries(quantities).map(([tool, physical]) => ({ tool, physical, reserved: 0, available: physical, pending: orders.filter(order => order.tool === tool && order.status === 'delivered').length, quarantine: 0 })) }, adjustments: [], events: [], recipients: [{ email: mechanic, name: 'Pedro (teste)', base: 'Mooca' }], leaderResolution: true, result, serverTime: new Date().toISOString() };
  }
  await page.route('https://script.google.com/**', async route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() === 'GET' && ['allOpenNCs', 'openNCs'].includes(url.searchParams.get('action'))) {
      const callback = url.searchParams.get('callback') || url.searchParams.get('cb'), rows = url.searchParams.get('action') === 'openNCs' ? ncs.filter(nc => nc.carrinho === url.searchParams.get('cart')) : ncs;
      return route.fulfill({ contentType: 'application/javascript', body: callback + '(' + JSON.stringify({ ok: true, ncs: rows }) + ');' });
    }
    if (request.method() !== 'POST') return route.fallback();
    const body = JSON.parse(request.postData()); if (!String(body._action).startsWith('ncFlow.')) return route.fallback();
    calls.push({ action: body._action, command: body.command, audience: body.audience });
    if (body._action === 'ncFlow.inbox') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, email: mechanic, deliveries: orders.filter(order => order.status === 'delivered' && order.requesterEmail === mechanic) }) });
    if (body._action === 'ncFlow.operation') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...data(body.audience, receipts.get(body.operationId)), confirmed: receipts.has(body.operationId) }) });
    const command = body.command; let result;
    if (command && receipts.has(command.operationId)) result = receipts.get(command.operationId);
    else if (command?.kind === 'deliverForNC') {
      if (failBeforeDelivery) { failBeforeDelivery = false; return route.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' }); }
      const nc = ncs.find(nc => key(nc) === command.ncKey);
      if (!nc || quantities[nc.ferramenta] < 1 || !command.physicalConfirmed) throw new Error('Invalid simulated delivery');
      quantities[nc.ferramenta]--;
      result = { id: 'REQ-leader-test', ncKey: command.ncKey, base: nc.base, cart: nc.carrinho, tool: nc.ferramenta, requesterEmail: command.toEmail, requestedBy: leader, qty: 1, status: 'delivered', version: 2, requestedAt: new Date().toISOString(), deliveredAt: new Date().toISOString(), deliveredBy: leader };
      orders.push(result); receipts.set(command.operationId, result);
      if (loseResponse) { loseResponse = false; return route.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' }); }
    } else if (command?.kind === 'accept') {
      result = orders.find(order => order.id === command.orderId);
      if (body.audience !== 'mechanic' || result.requesterEmail !== mechanic) throw new Error('Wrong receipt identity');
      result.status = 'accepted'; result.version++; result.acceptedBy = mechanic; result.acceptedAt = new Date().toISOString();
      ncs = ncs.filter(nc => key(nc) !== result.ncKey); receipts.set(command.operationId, result);
    } else if (command?.kind === 'found') {
      const nc = ncs.find(nc => key(nc) === command.ncKey);
      if (!command.photo?.startsWith('data:image/jpeg;') || !command.physicalConfirmed || nc.motivo !== 'faltando') throw new Error('Missing found evidence');
      result = { id: 'FOUND-leader-test', status: 'found', cart: nc.carrinho, tool: nc.ferramenta, ncKey: command.ncKey, photo: 'https://drive.google.com/uc?id=fixture-photo' };
      ncs = ncs.filter(nc => key(nc) !== command.ncKey); receipts.set(command.operationId, result);
    }
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(data(body.audience, result)) });
  });
  async function login(path) {
    await page.goto(base + path); await page.waitForFunction(() => document.querySelector('#gsi-button-wrap button') || document.getElementById('login-gate')?.style.display === 'none' || document.getElementById('resume-box')?.style.display === 'block');
    const button = page.getByRole('button', { name: 'Entrar para teste', exact: true }), resume = page.getByRole('button', { name: 'Sou eu, continuar' });
    if (await button.isVisible()) await button.click(); else if (await resume.isVisible()) await resume.click();
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login('vammo_cart_gestor.html?role=supervisor&base=Mooca');
  await page.evaluate(() => { showPanel('carrinhos'); VammoCarts.setView('compact'); });
  await page.waitForFunction(() => computeCartState('MC 03', getRecords()).ncAbertas.length === 3);
  await page.locator('.cart-card-main[data-cart="MC 03"]').click();
  check('every occurrence in the selected cart has a visible resolve action', await page.locator('#cart-selection-detail .nc-resolve-entry').count() === 3);
  await page.locator('#cart-selection-detail [data-nc-leader-tool="Alicate de corte"]').click();
  const dialog = page.locator('#nc-leader-dialog');
  await dialog.getByRole('button', { name: 'Repor ferramenta', exact: true }).waitFor();
  check('resolving a cart occurrence keeps its cart and tool context', await page.locator('#panel-carrinhos').isVisible() && (await dialog.textContent()).includes(tool));
  await dialog.getByRole('button', { name: 'Repor ferramenta', exact: true }).click();
  await page.locator('#ncl-recipient').selectOption(mechanic);
  await dialog.getByRole('button', { name: 'Confirmar reposição', exact: true }).click();
  check('opening or confirming without physical handover cannot debit stock', quantities[tool] === 3);
  await page.locator('#ncl-physical').check();
  await dialog.getByRole('button', { name: 'Confirmar reposição', exact: true }).click();
  await dialog.getByRole('button', { name: 'Conferir confirmação', exact: true }).waitFor();
  check('a failure before delivery preserves stock and the pending step', quantities[tool] === 3 && orders.length === 0);
  await dialog.getByRole('button', { name: 'Tentar a mesma etapa novamente', exact: true }).click();
  await dialog.getByRole('button', { name: 'Conferir confirmação', exact: true }).waitFor();
  const attempts = calls.filter(call => call.command?.kind === 'deliverForNC');
  check('retrying a pending delivery reuses its original operation ID', attempts.length === 2 && attempts[0].command.operationId === attempts[1].command.operationId);
  check('a lost delivery response keeps the NC open with one stock debit', quantities[tool] === 2 && orders.length === 1 && ncs.some(nc => nc.ferramenta === tool));
  await dialog.getByRole('button', { name: 'Conferir confirmação', exact: true }).click();
  await dialog.getByText('Aguardando aceite do mecânico', { exact: true }).waitFor();
  check('reconciliation confirms the existing delivery without another debit', quantities[tool] === 2 && orders.length === 1 && calls.some(call => call.action === 'ncFlow.operation'));
  await page.screenshot({ path: 'output/playwright/nc-lider-aguardando-aceite.png' });
  await dialog.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.locator('#cart-selection-detail [data-nc-leader-tool="Soquete 13mm"]').click();
  await dialog.getByRole('button', { name: 'Repor ferramenta', exact: true }).waitFor();
  check('a damaged tool offers replacement without a misleading found shortcut', await dialog.getByRole('button', { name: 'Registrar encontrada', exact: true }).count() === 0);
  await dialog.getByRole('button', { name: 'Repor ferramenta', exact: true }).click();
  check('insufficient stock gives a clear next step and does not create a delivery', (await dialog.textContent()).includes('Sem saldo disponível') && orders.length === 1);
  await dialog.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.locator('#cart-selected-dialog').getByRole('button', { name: 'Fotos e histórico', exact: true }).click();
  await page.locator('#detail-body .nc-resolve-entry').last().click();
  await dialog.getByRole('button', { name: 'Registrar encontrada', exact: true }).waitFor();
  check('the existing detail modal opens the same contextual resolution', (await dialog.textContent()).includes(foundTool));
  await dialog.getByRole('button', { name: 'Registrar encontrada', exact: true }).click();
  await dialog.getByRole('button', { name: 'Confirmar e resolver NC', exact: true }).click();
  check('the leader cannot close a found-tool occurrence without its photo', ncs.some(nc => nc.ferramenta === foundTool));
  await page.locator('#ncl-photo').setInputFiles('assets/img/cb45c2ffc504.png');
  await page.locator('#ncl-preview').waitFor({ state: 'visible' }); await page.locator('#ncl-physical').check();
  await page.setViewportSize({ width: 390, height: 844 });
  check('the resolution form fits the phone viewport', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: 'output/playwright/nc-lider-encontrada-mobile.png' });
  await dialog.getByRole('button', { name: 'Confirmar e resolver NC', exact: true }).click();
  await dialog.getByRole('heading', { name: 'NC resolvida', exact: true }).waitFor();
  check('found evidence closes only the selected occurrence without changing stock', !ncs.some(nc => nc.ferramenta === foundTool) && quantities[foundTool] === 2 && ncs.some(nc => nc.ferramenta === tool));
  await login('vammo_cart_checkin.html');
  await page.locator('#nc-delivery-inbox').waitFor({ state: 'visible' });
  check('the mechanic gets an in-app notification for its delivered tool', (await page.locator('#nc-delivery-inbox').textContent()).includes(tool));
  check('seeing the notification alone never accepts or resolves the NC', orders[0].status === 'delivered' && ncs.some(nc => nc.ferramenta === tool));
  await page.getByRole('button', { name: 'Conferir recebimento', exact: true }).click();
  await page.getByRole('button', { name: 'Recebi e conferi', exact: true }).click();
  await page.locator('#ncf-physical').check();
  await page.locator('#ncf-action button[type="submit"]').click();
  await page.locator('#ncf-action').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.getElementById('nc-delivery-inbox').hidden);
  check('only the mechanic acceptance closes the linked NC and clears the notice', orders[0].status === 'accepted' && !ncs.some(nc => nc.ferramenta === tool) && quantities[tool] === 2);
  check('other open occurrences remain available to the leader', ncs.length === 1 && ncs[0].ferramenta === damaged);
  check('no JavaScript errors occurred', errors.length === 0);
  return { passed: results.length, results, errors, productionWrites: 0 };
}
