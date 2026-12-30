async page=>{
  const checks=[],check=(name,ok)=>{if(!ok)throw Error(name);checks.push(name)};
  if(!page.url().includes('vammo_cart_gestor.html'))await page.goto(new URL('vammo_cart_gestor.html?role=supervisor&base=Mooca',page.url()).href);
  await page.waitForFunction(()=>window.VammoCarts);
  await page.setViewportSize({width:1440,height:1000});
  await page.evaluate(()=>{for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();showPanel('carrinhos');VammoCarts.setView('map',false)});
  await page.waitForFunction(()=>VammoCart3D.stats().enabled||VammoCarts.view()==='cards');
  if(await page.evaluate(()=>VammoCarts.view())==='map'){
    check('the optional panorama can still render',await page.locator('#cart-panorama').isVisible());
    await page.locator('.cart-panorama-pin[data-cart="MC 03"]').click();
    await page.locator('#cart-selected-dialog').waitFor({state:'visible'});
    check('panorama selection opens the right card detail',(await page.locator('#cart-selection-detail').textContent()).includes('MC 03'));
    await page.getByRole('button',{name:'Fechar detalhes do carrinho',exact:true}).click();
  }else check('an unavailable GPU falls back to the operational cards',await page.locator('#cart-base-sections').isVisible());
  await page.getByRole('button',{name:'Cards',exact:true}).click();
  await page.locator('#cart-status-filter').selectOption('nc');
  check('NC filtering is retained in the card view',await page.locator('.fleet-cart').count()===2);
  await page.locator('#cart-search').fill('cart-not-found');check('empty searches have recovery',await page.locator('#cart-board-empty').isVisible());
  await page.getByRole('button',{name:'Limpar filtros',exact:true}).click();
  await page.locator('.cart-card-main[data-cart="MC 03"]').focus();await page.keyboard.press('Enter');
  check('keyboard access opens the cart detail',await page.locator('#cart-selected-dialog').evaluate(dialog=>dialog.open));
  await page.keyboard.press('Escape');
  return{passed:checks.length,checks,productionWrites:0};
}
