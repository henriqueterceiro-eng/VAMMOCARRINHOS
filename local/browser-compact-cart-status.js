/* Run after browser-cart-cards.js, with its isolated Google and backend fixtures. */
async page=>{
  const checks=[],check=(name,value)=>{if(!value)throw Error(name);checks.push(name)};
  await page.setViewportSize({width:1440,height:1000});
  await page.evaluate(()=>{
    for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
    _presLoaded=true;_presDevices=[
      {email:'joao.teste@vammo.com',online:true,lastUpdate:Date.now()-30000},
      {email:'pedro.teste@vammo.com',online:false,lastUpdate:Date.now()-60000},
      {email:'ana.costa@vammo.com',online:true,lastUpdate:Date.now()-3600000}
    ];
    document.dispatchEvent(new Event('vammo:phones-updated'));showPanel('carrinhos');VammoCarts.setView('cards',false);window.scrollTo(0,0);
  });
  const card=name=>page.locator('.fleet-cart[data-cart-name="'+name+'"]');
  check('a logged cart has an explicit primary label',await card('MC 01').locator('.fleet-cart-state').textContent()==='Logado');
  check('a returned cart has an explicit primary label',await card('MC 03').locator('.fleet-cart-state').textContent()==='Deslogado');
  check('a cart with no history is separate',await card('MC 09').locator('.fleet-cart-state').textContent()==='Sem registro');
  check('logged and returned status bands are visually distinct',await card('MC 01').locator('.fleet-cart-state').evaluate(n=>getComputedStyle(n).backgroundColor)!==await card('MC 03').locator('.fleet-cart-state').evaluate(n=>getComputedStyle(n).backgroundColor));
  check('the linked phone can be online',await card('MC 01').locator('.fleet-cart-phone').textContent()==='Celular online');
  check('a logged cart can independently have an offline phone',await card('MC 02').locator('.fleet-cart-phone').textContent()==='Celular offline'&&await card('MC 02').locator('.fleet-cart-state').textContent()==='Logado');
  check('a missing phone link is separate from offline',await card('MC 06').locator('.fleet-cart-phone').textContent()==='Sem celular vinculado');
  check('returned carts do not claim a phone is offline',await card('MC 03').locator('.fleet-cart-phone').getAttribute('data-phone-state')==='idle');
  const dimensions=await page.locator('.fleet-cart').evaluateAll(nodes=>nodes.slice(0,5).map(node=>{const box=node.getBoundingClientRect();return {x:box.x,y:box.y,width:box.width,height:box.height}}));
  check('five cards fit the desktop row',dimensions.length===5&&dimensions.every(box=>Math.abs(box.y-dimensions[0].y)<1));
  check('desktop cards stay below 240 by 225 pixels',dimensions.every(box=>box.width<=240&&box.height<=225));
  const loading=await page.evaluate(()=>{_presLoaded=false;renderCarrinhos();const label=document.querySelector('.fleet-cart[data-cart-name="MC 01"] .fleet-cart-phone').textContent;_presLoaded=true;renderCarrinhos();return label});
  check('an unfinished lookup never reads as offline',loading==='Celular: consultando…');
  const stale=await page.evaluate(()=>{const original=Date.now;try{Date.now=()=>original()+180000;renderCarrinhos();return document.querySelector('.fleet-cart[data-cart-name="MC 01"] .fleet-cart-phone').textContent}finally{Date.now=original;renderCarrinhos()}});
  check('an old phone snapshot is not shown as currently online',stale==='Celular: sem atualização');
  await page.screenshot({path:'output/compact-carts-desktop.png',animations:'disabled'});
  const board=await page.locator('#cart-base-sections').boundingBox();await page.screenshot({path:'output/compact-carts-grid.png',animations:'disabled',clip:{x:board.x,y:board.y,width:board.width,height:Math.min(board.height,410)}});
  for(const width of [360,390,768]){
    await page.setViewportSize({width,height:1000});if(width<=900)await page.waitForFunction(()=>document.querySelector('.sidebar').getBoundingClientRect().right<=1);
    check('no page overflow at '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(width<=390){
      const boxes=await page.locator('.fleet-cart').evaluateAll(nodes=>nodes.slice(0,2).map(n=>{const b=n.getBoundingClientRect();return {x:b.x,y:b.y,height:b.height}}));
      check('two compact cards share the row at '+width,Math.abs(boxes[0].y-boxes[1].y)<1&&boxes[1].x>boxes[0].x&&boxes.every(b=>b.height<=225));
      check('mobile card actions retain 44px touch targets at '+width,await page.locator('.fleet-cart-actions button').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().height>=44)));
      if(width===390){await card('MC 01').scrollIntoViewIfNeeded();await page.screenshot({path:'output/compact-carts-mobile.png',animations:'disabled'});}
    }
  }
  await card('MC 01').locator('.cart-card-main').click();
  check('details preserve the full responsible email and NC actions',(await page.locator('#cart-selection-detail').textContent()).includes('joao.teste@vammo.com')&&await page.locator('#cart-selected-dialog').getByRole('button',{name:'Resolver NC',exact:true}).isVisible());
  await page.keyboard.press('Escape');
  return {passed:checks.length,checks,desktopCardSize:dimensions[0],productionWrites:0,productionInferenceCalls:0};
}
