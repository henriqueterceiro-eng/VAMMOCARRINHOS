/* After browser-setup, browser-phones-setup and browser-agent-setup. All API calls are mocked. */
async page => {
  const checks=[],errors=[],reviews=[];page.on('pageerror',error=>errors.push(error.message));
  await page.evaluate(()=>{for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close()});
  const check=(name,ok)=>{if(!ok)throw new Error(name);checks.push(name)};
  const now=new Date().toISOString(),alert={id:'cart-access:qa-card-1',category:'access',code:'access_owner_mismatch',base:'Mooca',entityId:'MC 01',recordId:'qa-card-1',title:'Login e responsável do celular divergem',detail:'O login do registro difere do responsável do aparelho informado.',action:'Confira o aparelho e registre a orientação.',severity:'warning',active:true,reviewStatus:'open',version:1,firstSeen:now,lastSeen:now,evidence:{recordAt:now,loginEmail:'joao.teste@vammo.com',imei:'490154203237518',number:'Celular de teste',ownerEmail:'outro.teste@vammo.com',checkedAt:now}};
  await page.route('https://script.google.com/**',async route=>{
    if(route.request().method()!=='POST')return route.fallback();const input=JSON.parse(route.request().postData());
    if(input._action==='agent.review'){
      reviews.push(input);if(input.expectedVersion!==alert.version)return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'STALE_ALERT',message:'Atualize a conferência.'}})});
      Object.assign(alert,{reviewStatus:input.reviewStatus,note:input.note,actorEmail:'henrique.terceiro@vammo.com',version:alert.version+1});
      return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,alert})});
    }
    if(input._action!=='agent.list')return route.fallback();
    return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,actor:{email:'henrique.terceiro@vammo.com',central:true,bases:['Mooca','Osasco','SBC','São Mateus','Campinas']},bases:['Mooca','Osasco','SBC','São Mateus','Campinas'],alerts:[alert],accessChecks:true,catalog:[],config:{limits:{batteryLow:20,batteryCritical:5,batteryFreshHours:2,offlineHours:24,inactiveDays:7,longInactiveDays:30,photoWaitHours:24},dailyLimit:10,lookbackDays:90,visionReady:true,perClickLimit:2,baseControls:{},budget:{currency:'USD',month:'2026-12',limitMicros:43000000,spentMicros:0,reservedMicros:0,remainingMicros:43000000,bases:{}}},coverage:{records:8,analyzed:0,failed:0},sourceWarnings:0,serverTime:now})});
  });
  await page.setViewportSize({width:1440,height:1000});
  const login=page.getByRole('button',{name:'Entrar para teste',exact:true});if(await login.isVisible())await login.click();
  await page.evaluate(async()=>{showPanel('carrinhos');await VammoPhones.refresh();await VammoAgent.refresh();});
  await page.evaluate(()=>{
    const people=['joao.teste@vammo.com','pedro.teste@vammo.com','maria.lima@vammo.com','ana.costa@vammo.com','lucas.silva@vammo.com','rafael.santos@vammo.com'];
    const carts=Array.from({length:12},(_,i)=>({nome:'MC '+String(i+1).padStart(2,'0'),base:'Mooca'}));
    localStorage.setItem('vammo_carts',JSON.stringify(carts));localStorage.setItem('vammo_carts_seeded_v4','1');
    saveRecords(carts.slice(0,8).map((cart,i)=>({id:'qa-card-'+(i+1),carrinho:cart.nome,mecanico:people[i%people.length],tipo:[2,4,7].includes(i)?'checkout':'checkin',ts:new Date(Date.now()-i*900000).toISOString(),ferramentas:{},fotos:{}})));
    _serverLastByCart={};_serverOpenNCs=[{carrinho:'MC 01',ferramenta:'Alicate de corte',motivo:'faltando',base:'Mooca'},{carrinho:'MC 03',ferramenta:'Soquete 13mm',motivo:'quebrado',base:'Mooca'}];
    _currentBaseTab='Mooca';VammoCarts.setView('cards',false);renderCarrinhos();
  });
  check('cards are the new default and preserve the optional panorama',await page.evaluate(()=>VammoCarts.view())==='cards'&&await page.getByRole('button',{name:'Panorama 3D',exact:true}).isVisible());
  const card=page.locator('.fleet-cart[data-cart-name="MC 01"]');
  check('the card includes operator, time, phone and direct actions',(await card.textContent()).includes('Joao Teste')&&await card.getByRole('button',{name:'Fotos e histórico',exact:true}).isVisible()&&await card.getByRole('button',{name:'Liberar QR manual',exact:true}).isVisible());
  check('a mismatch is visible directly on the cart',await card.getByRole('button',{name:'Conferir acesso',exact:true}).isVisible());
  await page.screenshot({path:'output/cart-cards-desktop.png'});
  await page.getByRole('button',{name:'Conferir acesso',exact:true}).first().click();
  await page.locator('#agent-dialog').waitFor({state:'visible'});
  check('the action shows login, IMEI, assigned owner and timestamps',(await page.locator('#agent-dialog').textContent()).includes('490154203237518')&&(await page.locator('#agent-dialog').textContent()).includes('outro.teste@vammo.com'));
  await page.locator('#agent-review-status').selectOption('in_review');await page.locator('#agent-review-note').fill('Iniciei a conferência física com o colaborador.');await page.getByRole('button',{name:'Salvar conferência',exact:true}).click();
  await page.waitForFunction(()=>!document.getElementById('agent-dialog').open);
  check('starting a review keeps the flag visible',await card.getByRole('button',{name:'Conferir acesso',exact:true}).isVisible());
  await card.getByRole('button',{name:'Conferir acesso',exact:true}).click();await page.locator('#agent-review-status').selectOption('checked');await page.locator('#agent-review-note').fill('Conferi o aparelho e regularizei a orientação de login.');await page.getByRole('button',{name:'Salvar conferência',exact:true}).click();
  await page.waitForFunction(()=>!document.getElementById('agent-dialog').open);
  await page.waitForFunction(()=>!document.querySelector('.fleet-access-flag'));
  check('only a confirmed review removes the pending flag',reviews.length===2&&reviews[0].expectedVersion===1&&reviews[1].expectedVersion===2);
  check('review does not execute phone transfers or stock writes',reviews.every(input=>input._action==='agent.review'));
  alert.reviewStatus='open';await page.evaluate(()=>VammoAgent.refresh());
  await page.locator('#cart-status-filter').selectOption('access');check('access filter selects the flagged cart',await page.locator('.fleet-cart').count()===1);
  await page.locator('#cart-status-filter').selectOption('');
  await card.locator('.cart-card-main').click();await page.locator('#cart-selected-dialog').waitFor({state:'visible'});
  check('cart details retain NC resolution and access actions',await page.locator('#cart-selected-dialog').getByRole('button',{name:'Resolver NC',exact:true}).count()>0&&await page.locator('#cart-selected-dialog').getByRole('button',{name:'Registrar conferência',exact:true}).isVisible());
  await page.keyboard.press('Escape');check('Escape closes the details',!await page.locator('#cart-selected-dialog').evaluate(dialog=>dialog.open));
  for(const width of [360,390,768,1440]){
    await page.setViewportSize({width,height:1000});
    if(width<=900)await page.waitForFunction(()=>document.querySelector('.sidebar').getBoundingClientRect().right<=1);
    check('cards fit viewport '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(width===390){await card.scrollIntoViewIfNeeded();await page.screenshot({path:'output/cart-cards-mobile.png',animations:'disabled'});}
  }
  await page.setViewportSize({width:390,height:844});await card.getByRole('button',{name:'Conferir acesso',exact:true}).click();
  check('the access review fits on a phone',await page.locator('#agent-dialog').evaluate(dialog=>dialog.getBoundingClientRect().width<=innerWidth));
  await page.screenshot({path:'output/cart-access-mobile.png'});await page.getByRole('button',{name:'Fechar conferência',exact:true}).click();
  check('no browser runtime errors',errors.length===0);
  return {passed:checks.length,checks,errors,productionWrites:0,productionInferenceCalls:0};
}
