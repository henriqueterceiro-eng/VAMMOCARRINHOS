async (page) => {
  const results = [], errors = [], records = new Map(), orders = new Map(), requests = [];
  const found = 'Soquete 13mm', damaged = 'Soquete 10mm', missing = 'Soquete 12mm';
  let failNext = true;
  const check = (name, value) => { if (!value) throw new Error(name); results.push(name); };
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('vammo_nc_checklist_outbox', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('records', { keyPath: 'id' });
    request.onerror = reject;
    request.onsuccess = () => { const db = request.result, tx = db.transaction('records', 'readwrite'); tx.objectStore('records').clear(); tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = reject; };
  }));
  await page.route('https://script.google.com/**', async route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() === 'POST') {
      const body = JSON.parse(request.postData());
      if (!body._action) { records.set(body.id, body); return route.fulfill({ contentType: 'text/plain', body: '{"success":true}' }); }
      if (body._action !== 'ncFlow.checklist') return route.fallback();
      requests.push(body);
      if (body.recordId === 'QA-NC-REVIEW') return route.fulfill({ contentType: 'application/json', body: '{"ok":false,"error":{"code":"NC_CHANGED","message":"Conferencia da supervisao necessaria"}}' });
      if (failNext) { failNext = false; return route.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"error":{"message":"Falha simulada"}}' }); }
      const record = records.get(body.recordId);
      if (!record) throw new Error('The workflow ran before its record was confirmed');
      for (const [tool, field] of Object.entries(record.ferramentas)) {
        if (field._ncAction && !/^data:image\/jpeg;base64,/.test(body.photos[tool] || '')) throw new Error('Evidence photo missing');
        if (field.status === 'nao_ok' && field.motivo === 'faltando' && !orders.has(tool)) orders.set(tool, { tool, status: 'requested' });
      }
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, recordId: body.recordId, results: [] }) });
    }
    if (url.searchParams.get('action') === 'openNCs' && url.searchParams.get('cart') === 'SM 03') {
      const data = { ncs: [{ ferramenta: found, motivo: 'faltando', ts: '2026-12-20T08:00:00Z' }] };
      const callback = url.searchParams.get('callback') || url.searchParams.get('cb');
      return route.fulfill({ contentType: 'application/javascript', body: callback + '(' + JSON.stringify(data) + ');' });
    }
    return route.fallback();
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:8796/vammo_cart_checkin.html');
  await page.waitForFunction(() => document.querySelector('#gsi-button-wrap button') || document.getElementById('resume-box')?.style.display === 'block' || getStoredUser()?.email);
  const login = page.getByRole('button', { name: 'Entrar para teste', exact: true });
  const resume = page.getByRole('button', { name: 'Sou eu, continuar' });
  if (await login.isVisible()) await login.click(); else if (await resume.isVisible()) await resume.click();
  await page.waitForFunction(() => !!getStoredUser()?.email);
  await page.waitForFunction(() => !!window.VammoNCChecklist);
  await page.evaluate(() => { S.mecanico = getStoredUser().email; S.tipo = 'checkin'; setCart('SM 03'); });
  await page.waitForFunction(() => !S.ncChecking && !S.cartChecking);
  await page.evaluate(() => { goTo(SCREENS.indexOf('screen-checklist')); TOOLS.forEach((_, i) => { _clIdx = i; marcarTodasOk(); }); _clIdx = 2; renderCurrentCategory(); });
  await page.evaluate(tool => setTool(encodeURIComponent(tool), 'ok'), found);
  const dialog = page.locator('#nc-tool-photo');
  await dialog.waitFor();
  check('the camera/file control is visible and keyboard accessible', await page.locator('#nc-tool-photo-file').isVisible() && await page.locator('#nc-tool-photo-file').evaluate(input => { input.focus(); return document.activeElement === input; }));
  await dialog.getByRole('button', { name: 'Registrar encontrada e continuar', exact: true }).click();
  check('an existing missing tool cannot be marked found without a photo', await dialog.isVisible() && await page.evaluate(tool => S.ferramentas[tool].status === 'nao_ok', found));
  await page.locator('#nc-tool-photo-file').setInputFiles('assets/img/cb45c2ffc504.png');
  await page.waitForFunction(() => !!document.querySelector('#nc-tool-photo img:not([hidden])'));
  await page.locator('#nc-tool-photo-confirm').check();
  await page.screenshot({ path: 'output/playwright/nc-ferramenta-encontrada-foto.png' });
  await dialog.getByRole('button', { name: 'Registrar encontrada e continuar', exact: true }).click();
  check('the cart checklist records the found photo and can continue without opening receipts', await page.evaluate(tool => S.ferramentas[tool].status === 'ok' && S.ferramentas[tool]._ncPhoto.startsWith('data:image/jpeg;') && !document.getElementById('ncf-dialog').open, found));
  await page.evaluate(tool => { setTool(encodeURIComponent(tool), 'nao_ok'); setMotivo('quebrado'); }, damaged);
  await dialog.waitFor();
  await dialog.getByRole('button', { name: 'Registrar avaria e continuar', exact: true }).click();
  check('damage also requires its own photo', await dialog.isVisible() && await page.evaluate(tool => S.ferramentas[tool].status === 'ok', damaged));
  await page.locator('#nc-tool-photo-file').setInputFiles('assets/img/cb45c2ffc504.png');
  await page.waitForFunction(() => !!document.querySelector('#nc-tool-photo img:not([hidden])'));
  await page.locator('#nc-tool-photo-confirm').check();
  await dialog.getByRole('button', { name: 'Registrar avaria e continuar', exact: true }).click();
  check('damage is recorded with evidence while remaining an open problem', await page.evaluate(tool => S.ferramentas[tool].status === 'nao_ok' && S.ferramentas[tool].motivo === 'quebrado' && !!S.ferramentas[tool]._ncPhoto, damaged));
  await page.evaluate(tool => { setTool(encodeURIComponent(tool), 'nao_ok'); setMotivo('faltando'); }, missing);
  check('missing tools do not block a completed check-in checklist', await page.locator('#btn-next').isEnabled() && !await dialog.isVisible());
  check('no tool request is submitted before the cart record exists', requests.length === 0);
  check('the photo dialog fits the phone viewport', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.evaluate(async () => {
    const rec = { id: 'QA-NC-CHECKIN', tipo: 'checkin', ts: new Date().toISOString(), mecanico: S.mecanico, carrinho: S.carrinho, ferramentas: S.ferramentas, fotos: {}, nc_count: 2 };
    await postCompleto(getConfig().webhookUrl, rec); await VammoNCChecklist.recordConfirmed(rec);
  });
  await page.waitForFunction(() => document.querySelector('.nc-checklist-status')?.textContent.includes('Falha simulada'));
  const stored = records.get('QA-NC-CHECKIN');
  check('the cart record stores photo metadata instead of oversized inline images', !JSON.stringify(stored).includes('data:image/') && stored.ferramentas[found]._ncPhotoCaptured && stored.ferramentas[damaged]._ncPhotoCaptured);
  check('photo and request failures preserve the operation and report a pending retry', records.has('QA-NC-CHECKIN') && requests.length === 1);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('.nc-checklist-status')?.textContent.includes('Ocorrências confirmadas'));
  check('the durable evidence queue retries after a page reload', requests.length === 2 && !!requests[1].photos[found] && !!requests[1].photos[damaged]);
  check('the missing tool creates one supervisor request after confirmation', orders.size === 1 && orders.has(missing));
  await page.evaluate(async tool => {
    S.tipo = 'checkout'; S.cartLocked = false; S.cartChecking = false; S.ncChecking = false;
    S.ferramentas = Object.fromEntries(TOOLS.flatMap(c => c.items).map(t => [t, { status: t === tool ? 'nao_ok' : 'ok', motivo: t === tool ? 'faltando' : null }]));
    goTo(SCREENS.indexOf('screen-checklist'));
    const rec = { id: 'QA-NC-CHECKOUT', tipo: 'checkout', ts: new Date().toISOString(), mecanico: getStoredUser().email, carrinho: 'SM 03', ferramentas: S.ferramentas, fotos: {} };
    await postCompleto(getConfig().webhookUrl, rec); await VammoNCChecklist.recordConfirmed(rec);
  }, missing);
  await page.waitForFunction(() => document.querySelector('.nc-checklist-status')?.textContent.includes('Ocorrências confirmadas'));
  check('a missing tool also permits checkout and does not duplicate an existing request', await page.locator('#btn-next').isEnabled() && records.has('QA-NC-CHECKOUT') && orders.size === 1);
  await page.evaluate(async tool => {
    for (const id of ['QA-NC-REVIEW', 'QA-NC-AFTER-REVIEW']) {
      const rec = { id, tipo: 'checkout', ts: new Date().toISOString(), mecanico: getStoredUser().email, carrinho: 'SM 03', ferramentas: { [tool]: { status: 'nao_ok', motivo: 'faltando' } }, fotos: {} };
      await postCompleto(getConfig().webhookUrl, rec); await VammoNCChecklist.recordConfirmed(rec);
    }
  }, missing);
  await page.waitForFunction(() => document.querySelector('.nc-checklist-status')?.textContent.includes('Conferencia da supervisao'));
  await page.evaluate(() => VammoNCChecklist.flush());
  check('a record awaiting review does not prevent later records from reaching the supervisor', requests.some(request => request.recordId === 'QA-NC-AFTER-REVIEW'));
  const guarded = await page.evaluate(async photo => {
    const module = window.VammoNCChecklist, rec = { id: 'QA-NC-MODULE-FAIL', tipo: 'checkout', ts: new Date().toISOString(), mecanico: getStoredUser().email, carrinho: 'SM 03', ferramentas: { 'Soquete 10mm': { status: 'nao_ok', motivo: 'quebrado', _ncAction: 'damage', _ncPhoto: photo } }, fotos: {} };
    await outboxOp('put', rec.id, { rec }); window.VammoNCChecklist = undefined;
    try { await postCompleto(getConfig().webhookUrl, rec); await fimEnvio(rec.id, true); return (await outboxOp('all')).some(item => item.rec?.id === rec.id) && !paramsJSONP(rec).includes('data%3Aimage'); }
    finally { window.VammoNCChecklist = module; await outboxOp('del', rec.id); }
  }, requests.find(request => request.photos[found]).photos[found]);
  check('a missing photo module cannot discard the durable evidence or put the image in a URL', guarded && !JSON.stringify(records.get('QA-NC-MODULE-FAIL')).includes('data:image/'));
  await page.evaluate(tool => VammoNCChecklist.capture(tool, 'damage'), damaged);
  await dialog.waitFor();
  await page.evaluate(() => trocarUsuario());
  check('changing users closes the tool photo and clears its preview', !await dialog.isVisible() && await dialog.locator('img').count() === 0);
  check('the flow produces no JavaScript errors', errors.length === 0);
  return { passed: results.length, results, errors, productionWrites: 0 };
}
