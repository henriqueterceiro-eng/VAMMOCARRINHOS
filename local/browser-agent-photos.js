async (page) => {
  const results=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const check=(name,value)=>{if(!value)throw new Error(name);results.push(name)};
  await page.evaluate(()=>window.__qaAgentMode('gallery_off'));
  if(await page.getByRole('button',{name:'Entrar para teste'}).isVisible())await page.getByRole('button',{name:'Entrar para teste'}).click();
  await page.evaluate(()=>VammoAgent.investigateCart('MC 01'));
  const report=page.locator('#agent-cart-report'),gallery=report.locator('.agent-cart-photos');
  await gallery.waitFor({state:'visible'});
  check('the photo gallery works without an API key or activated monitoring',await page.locator('#agent-health').textContent().then(t=>t.includes('Agente por solicitação'))&&await page.locator('#agent-vision-status').textContent().then(t=>t.includes('aguardando configuração')));
  check('the AI analysis counter is distinct from available photo records',(await report.textContent()).includes('Análises da IA concluídas: 0 de 9')&&(await gallery.textContent()).includes('8 de 9 registros com fotos vinculadas'));
  check('the latest six records appear before the older gallery',await gallery.locator(':scope > .agent-gallery-grid .agent-gallery-card').count()===6&&await gallery.locator('.agent-gallery-card').count()===8);
  const first=gallery.locator('img').first();await first.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>{const img=document.querySelector('.agent-cart-photos img');return img.complete&&img.naturalWidth>0});
  check('Drive photos use thumbnails and keep the original viewer link',(await first.getAttribute('src')).startsWith('https://drive.google.com/thumbnail?id=')&&(await first.locator('..').getAttribute('href')).startsWith('https://drive.google.com/file/d/')&&(await gallery.locator('.agent-gallery-card').first().textContent()).includes('18/12'));
  check('historical missing-photo warnings are initially collapsed',await report.locator('.agent-photo-gaps').evaluate(el=>!el.open)&&await report.locator('.agent-photo-gaps img').count()===0);
  await report.locator('.agent-photo-gaps summary').click();
  check('a record without links is labelled honestly without three empty image boxes',await report.locator('.agent-photo-gaps').textContent().then(t=>t.includes('Sem arquivos de foto vinculados'))&&await report.locator('.agent-photo-gaps .agent-no-photo').count()===0);
  const older=gallery.locator('.agent-gallery-more');
  check('older photos are initially collapsed',await older.evaluate(el=>!el.open));
  await older.locator('summary').click();
  check('older photos can be expanded',await older.locator('.agent-gallery-card').last().isVisible());
  await page.route('**/qa-photo-failure',route=>route.fulfill({status:404,body:''}));
  await first.evaluate(img=>{img.src='http://127.0.0.1:8796/qa-photo-failure'});
  await first.locator('..').getByText('Prévia indisponível · Abrir foto',{exact:true}).waitFor({state:'visible'});
  check('a failed preview preserves the link to the photo',await first.isHidden()&&await first.locator('..').getByText('Prévia indisponível · Abrir foto',{exact:true}).isVisible()&&(await first.locator('..').getAttribute('href')).includes('/file/d/'));
  for(const width of [360,390,768,1440]){
    await page.setViewportSize({width,height:1000});
    await page.waitForTimeout(350);
    check('gallery fits viewport '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await page.setViewportSize({width:1440,height:1000});
  await page.waitForTimeout(350);
  await gallery.scrollIntoViewIfNeeded();await page.screenshot({path:'output/playwright/fotos-carrinho-desktop.png'});
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(350);await gallery.scrollIntoViewIfNeeded();await page.screenshot({path:'output/playwright/fotos-carrinho-mobile.png'});
  await page.evaluate(()=>window.__qaAgentMode('gallery_empty'));
  await page.evaluate(()=>VammoAgent.investigateCart('MC 02'));
  await page.waitForFunction(()=>document.querySelector('#agent-cart-report').textContent.includes('Investigação do MC 02'));
  check('switching to a cart without photos clears the previous cart gallery',await gallery.locator('img').count()===0&&(await gallery.textContent()).includes('Nenhum arquivo de foto está vinculado'));
  const calls=await page.evaluate(()=>window.__qaAgentCalls());
  check('viewing photos never queues or enables paid visual inference',!calls.some(action=>['agent.queue','agent.cart.queue','agent.settings'].includes(action)));
  check('no browser script errors occurred',errors.length===0);
  return {results,errors};
}
