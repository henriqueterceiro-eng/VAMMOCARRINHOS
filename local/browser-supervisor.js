async (page) => {
  const errors = [];
  const results = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:8796/vammo_cart_gestor.html?role=supervisor&base=Mooca');
  if (await page.getByRole('button', { name: 'Entrar para teste' }).isVisible()) await page.getByRole('button', { name: 'Entrar para teste' }).click();
  await page.waitForFunction(() => document.getElementById('login-gate').style.display === 'none');
  const bases = await page.evaluate(() => viewableBases());
  if (bases.length !== 1 || bases[0] !== 'Mooca') throw new Error('Supervisor base filter failed');
  results.push('supervisor sees only their base');
  await page.evaluate(() => showPanel('carrinhos'));
  if (await page.locator('#cart-add-section').isVisible()) throw new Error('Supervisor sees cart administration');
  results.push('supervisor cart administration hidden');
  await page.evaluate(() => showPanel('config'));
  if (!(await page.locator('#panel-dashboard').isVisible())) throw new Error('Restricted panel navigation failed');
  results.push('restricted supervisor panels stay blocked');
  await page.evaluate(() => localStorage.setItem('vammo_enc_base', 'Mooca'));
  await page.goto('http://127.0.0.1:8796/vammo_cart_encarregado.html?base=Osasco');
  await page.waitForFunction(() => document.getElementById('base-title').textContent.includes('Osasco'));
  const base = await page.evaluate(() => localStorage.getItem('vammo_enc_base'));
  if (base !== 'Osasco') throw new Error('URL base did not override saved base');
  results.push('encarregado URL base overrides previous selection');
  await page.setViewportSize({ width: 390, height: 844 });
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  if (width > 390) throw new Error('Encarregado mobile overflow');
  await page.screenshot({ path: 'output/playwright/carrinhos-encarregado-mobile.png' });
  return { results, errors };
}
