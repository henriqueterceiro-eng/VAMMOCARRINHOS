async (page) => {
  const results = [];
  await page.goto('http://127.0.0.1:8796/vammo_cart_gestor.html?role=supervisor&base=Mooca');
  if (await page.getByRole('button', { name: 'Entrar para teste' }).isVisible()) await page.getByRole('button', { name: 'Entrar para teste' }).click();
  await page.evaluate(() => showPanel('frota'));
  await page.waitForFunction(() => document.querySelectorAll('.phone-card').length === 2);
  if (!(await page.locator('#phones-base').isDisabled()) || await page.locator('#phones-base').inputValue() !== 'Mooca') throw new Error('Supervisor team must stay fixed');
  if ((await page.locator('#phones-list').textContent()).includes('Aparelho-Osasco')) throw new Error('Another team is visible');
  results.push('supervisor phone screen uses only the permitted team');
  await page.locator('.phone-card').first().getByRole('button', { name: 'Alterar responsável' }).click();
  if ((await page.locator('#phone-recipient').textContent()).includes('pessoa.osasco@vammo.com')) throw new Error('Another team recipient is offered');
  if (await page.locator('#phone-transfer-base option').count() !== 1) throw new Error('Other team transfer offered');
  results.push('supervisor transfer offers only the permitted team and recipients');
  await page.getByRole('button', { name: 'Fechar alteração' }).click();
  await page.evaluate(() => {
    VammoPhones.clear();
    VammoPhones.render();
  });
  if (!(await page.locator('#phones-auth').isVisible()) || await page.locator('#phones-content').isVisible()) throw new Error('Phone data visible without a Google credential');
  results.push('expired or cleared credentials hide phone data and require Google sign-in');
  return { results };
}
