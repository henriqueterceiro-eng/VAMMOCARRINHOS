async (page) => {
  // Serve the generated demo through the same local development server.
  const base = 'http://127.0.0.1:8796/output/Vammo-Carrinhos-Demo-Offline/', results = [], errors = [], external = [];
  const check = (name, ok) => { if (!ok) throw new Error(name); results.push(name); };
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith(base)) external.push(request.url()); });
  await page.context().setOffline(false);
  await page.goto(base + 'vammo_cart_gestor.html?role=supervisor&base=Mooca');
  await page.waitForFunction(() => !!window.VammoDemo);
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => VammoDemo.reset())]);
  async function login(path) {
    await page.goto(base + path);
    const button = page.getByRole('button', { name: 'Entrar na demonstração', exact: true });
    const resume = page.getByRole('button', { name: 'Sou eu, continuar' });
    if (await button.isVisible()) await button.click(); else if (await resume.isVisible()) await resume.click();
  }
  await login('vammo_cart_gestor.html?role=supervisor&base=Mooca');
  const before = await page.evaluate(() => VammoDemo.getState().estoque.Mooca['Alicate de corte']);
  await page.evaluate(() => VammoNCLeader.open('MC 03', 'Alicate de corte'));
  const dialog = page.locator('#nc-leader-dialog');
  await dialog.getByRole('button', { name: 'Repor ferramenta', exact: true }).click();
  await page.locator('#ncl-recipient').selectOption('pedro.demo@vammo.com');
  await page.locator('#ncl-physical').check();
  await dialog.getByRole('button', { name: 'Confirmar reposição', exact: true }).click();
  await dialog.getByText('Aguardando aceite do mecânico', { exact: true }).waitFor();
  check('demo leader delivers directly with one same-base stock debit and an open NC', await page.evaluate(before => {
    const state = VammoDemo.getState(); return state.estoque.Mooca['Alicate de corte'] === before - 1 && state.ncs.some(nc => nc.carrinho === 'MC 03');
  }, before));
  await login('vammo_cart_checkin.html');
  await page.locator('#nc-delivery-inbox').waitFor({ state: 'visible' });
  check('demo mechanic sees the delivery notification', (await page.locator('#nc-delivery-inbox').textContent()).includes('Alicate de corte'));
  await page.getByRole('button', { name: 'Conferir recebimento', exact: true }).click();
  await page.getByRole('button', { name: 'Recebi e conferi', exact: true }).click();
  await page.locator('#ncf-physical').check();
  await page.locator('#ncf-action button[type=submit]').click();
  await page.waitForFunction(() => document.getElementById('nc-delivery-inbox').hidden);
  check('demo acceptance closes only its NC without a second debit', await page.evaluate(before => {
    const state = VammoDemo.getState(); return state.estoque.Mooca['Alicate de corte'] === before - 1 && !state.ncs.some(nc => nc.carrinho === 'MC 03') && state.ncs.some(nc => nc.carrinho === 'MC 06');
  }, before));
  check('demo flow stays local and raises no JavaScript errors', !external.length && !errors.length);
  return { passed: results.length, results, errors, external };
}
