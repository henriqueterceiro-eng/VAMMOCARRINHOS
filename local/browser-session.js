/* Run browser-setup, browser-phones-setup, browser-agent-setup and
 * browser-iago-chat-setup first. Every identity and API call is mocked. */
async (page) => {
  const results = [], errors = [], calls = [];
  const check = (name, value) => { if (!value) throw new Error(name); results.push(name); };
  page.on('pageerror', error => errors.push(error.message));
  const email = 'henrique.terceiro@vammo.com';
  const token = (owner = email, seconds = 3600) => 'x.' + Buffer.from(JSON.stringify({ email: owner, name: 'Pessoa de teste', sub: owner, exp: Math.floor(Date.now() / 1000) + seconds })).toString('base64url') + '.x';
  await page.route('https://script.google.com/**', async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const input = JSON.parse(route.request().postData());
    if (!/^ncFlow\.|^session\.fixture\./.test(input._action || '')) return route.fallback();
    calls.push(input);
    const send = data => route.fulfill({ contentType: 'application/json', body: JSON.stringify(data) });
    if (input._action === 'session.fixture.denied') return send({ ok: false, error: { code: 'FORBIDDEN', message: 'Sem permissão para essa base.' } });
    if (input._action === 'session.fixture.expired') return route.fulfill({ status: 401, body: '{}' });
    if (input._action === 'session.fixture.jsonExpired') return send({ ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sessão vencida.' } });
    if (input._action === 'ncFlow.execute') return send({ ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sessão vencida antes da etapa.' } });
    return send({ ok: true, actor: { email, central: true, bases: ['Mooca'] }, inventory: { Mooca: [] }, ncs: [], orders: [], adjustments: [], events: [], recipients: [], leaderResolution: true, serverTime: new Date().toISOString() });
  });
  await page.evaluate(async () => { await window.__qaChatMode('leader'); VammoPhones.clear(); localStorage.removeItem('vammo_auth'); });
  await page.reload();
  await page.getByRole('button', { name: 'Entrar para teste' }).click();
  await page.locator('#login-gate').waitFor({ state: 'hidden' });
  const first = await page.evaluate(() => VammoPhones.credential());
  check('entry stores an identity for all modules', !!first);
  await page.evaluate(() => VammoIagoChat.open());
  await page.locator('#iago-chat-log').getByText('Sou o IAgo.', { exact: false }).waitFor();
  await page.locator('#iago-chat-input').fill('me mostre todas as NCS da minha base');
  await page.locator('#iago-chat-input').press('Enter');
  await page.locator('#iago-chat-log').getByText('Encontrei 2 NC(s) aberta(s) em Mooca.', { exact: true }).waitFor();
  await page.evaluate(async () => { VammoIagoChat.close(); showPanel('frota'); await VammoPhones.refresh(); });
  check('phones use the entry identity', await page.locator('.phone-card').count() === 3);
  await page.evaluate(async () => { showPanel('nc'); await VammoNCFlow.refresh(); });
  check('NCs use the same token', calls.some(call => call._action === 'ncFlow.list' && call.credential === first));
  check('only the entry initializes Google', await page.evaluate(() => window.__qaGsiInitializations) === 1);
  check('modules contain no extra Google buttons', await page.locator('#phones-google-button button, #agent-google-button button, .ncf-google button, #iago-chat button').filter({ hasText: 'Entrar para teste' }).count() === 0);

  await page.reload();
  await page.waitForFunction(() => document.getElementById('login-gate').style.display === 'none');
  check('reload restores the valid session without login', await page.evaluate(() => VammoPhones.credential()) === first);
  check('restoring does not reinitialize Google', !await page.evaluate(() => window.__qaGsiInitializations));
  const denied = await page.evaluate(async () => { try { await VammoPhones.request('session.fixture.denied'); } catch (error) { return error.code; } });
  check('forbidden is a permission error, not another login', denied === 'FORBIDDEN' && await page.locator('#login-gate').isHidden());

  const pending = JSON.stringify({ actor: email, entries: [['qa-key', { operationId: 'qa-existing-operation', cart: 'MC 01', recordId: 'qa-record', sourceHash: 'qa-source' }]] });
  await page.evaluate(value => {
    sessionStorage.setItem('vammo_agent_pending', value);
    const dialog = document.createElement('dialog'); dialog.id = 'qa-session-dialog';
    dialog.innerHTML = '<input aria-label="Rascunho" value="Formulário em andamento">'; document.body.append(dialog); dialog.showModal();
  }, pending);
  await page.evaluate(async () => { try { await VammoPhones.request('session.fixture.expired'); } catch (_) {} });
  check('server expiry returns to the single entry', await page.locator('#login-gate').isVisible() && !await page.evaluate(() => VammoPhones.credential()));
  check('entry is accessible above native dialogs', !await page.locator('#qa-session-dialog').evaluate(dialog => dialog.open));
  await page.keyboard.press('Tab');
  check('keyboard focus stays in the entry during renewal', await page.evaluate(() => document.getElementById('login-gate').contains(document.activeElement)));
  await page.evaluate(() => { window.__qaResumes = 0; VammoPhones.authorize(document.getElementById('phones-google-button'), () => window.__qaResumes++); VammoPhones.authorize(document.getElementById('phones-google-button'), () => window.__qaResumes++); });
  await page.getByRole('button', { name: 'Entrar para teste' }).click();
  await page.waitForFunction(() => window.__qaResumes === 1);
  check('same-account renewal restores the open form', await page.locator('#qa-session-dialog').evaluate(dialog => dialog.open) && await page.getByRole('textbox', { name: 'Rascunho' }).inputValue() === 'Formulário em andamento');
  check('renewal retains pending operation IDs', await page.evaluate(() => sessionStorage.getItem('vammo_agent_pending')) === pending);
  check('a failed operation is never replayed on login', calls.filter(call => call._action === 'session.fixture.expired').length === 1);
  check('module requests share the one Google callback', await page.evaluate(() => window.__qaGsiInitializations) === 1);
  await page.evaluate(() => document.getElementById('qa-session-dialog').remove());

  const oldToken = first, newer = token(email, 7200);
  await page.evaluate(value => VammoPhones.setCredential(value), newer);
  await page.evaluate(value => VammoSession.reject(value), oldToken);
  check('late errors cannot invalidate a newer login', await page.locator('#login-gate').isHidden() && await page.evaluate(() => VammoPhones.credential()) === newer);
  await page.evaluate(async () => { try { await VammoPhones.request('session.fixture.jsonExpired'); } catch (_) {} });
  check('JSON authentication errors use the same entry', await page.locator('#login-gate').isVisible());
  await page.getByRole('button', { name: 'Entrar para teste' }).click();
  await page.locator('#login-gate').waitFor({ state: 'hidden' });

  await page.evaluate(async () => { await VammoNCFlow.refresh(); await VammoNCFlow.execute('deliverForNC', { ncKey: 'qa-occurrence', recipientEmail: 'pedro.teste@vammo.com' }); });
  await page.locator('#login-gate').waitFor({ state: 'visible' });
  const ncPending = await page.evaluate(() => sessionStorage.getItem('vammo_nc_operations'));
  check('an NC interrupted by expiry keeps its operation ID', JSON.parse(ncPending).entries.length === 1);
  await page.getByRole('button', { name: 'Entrar para teste' }).click();
  await page.locator('#login-gate').waitFor({ state: 'hidden' });
  check('renewal does not repeat an NC delivery', calls.filter(call => call._action === 'ncFlow.execute').length === 1 && await page.evaluate(() => sessionStorage.getItem('vammo_nc_operations')) === ncPending);

  for (const [label, value] of [['expired', token(email, -60)], ['different-account', token('marcelo@vammo.com')], ['missing', '']]) {
    await page.evaluate(value => VammoPhones.setCredential(value), value);
    await page.reload();
    await page.locator('#login-gate').waitFor({ state: 'visible' });
    check(label + ' credential cannot bypass the entry using a saved profile', await page.locator('.layout').evaluate(layout => layout.inert));
    await page.getByRole('button', { name: 'Entrar para teste' }).click();
    await page.locator('#login-gate').waitFor({ state: 'hidden' });
  }
  await page.evaluate(() => VammoIagoChat.open());
  await page.locator('#iago-chat-log').getByText('Sou o IAgo.', { exact: false }).waitFor();
  await page.evaluate(value => { VammoSession.requireLogin(); window.__qaLogin({ credential: value }); }, token('marcelo@vammo.com'));
  await page.waitForFunction(() => document.getElementById('user-chip-top')?.textContent.includes('marcelo@vammo.com'));
  check('switching accounts reloads the authorized scope', await page.locator('#iago-chat-log').textContent() === '' && !await page.evaluate(() => sessionStorage.getItem('vammo_agent_pending')));
  await page.evaluate(() => {
    localStorage.removeItem('vammo_auth');
    window.dispatchEvent(new StorageEvent('storage', { key: 'vammo_auth' }));
  });
  check('logout in another tab clears identity and returns to entry', await page.locator('#login-gate').isVisible() && !await page.evaluate(() => VammoPhones.credential()));
  check('no browser runtime errors', errors.length === 0);
  return { passed: results.length, checks: results, errors };
}
