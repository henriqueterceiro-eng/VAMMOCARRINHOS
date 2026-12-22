async(page)=>{
  const results=[],errors=[];page.on('pageerror',error=>errors.push(error.message));
  const check=(name,ok)=>{if(!ok)throw new Error(name);results.push(name)};
  if(await page.getByRole('button',{name:'Entrar para teste'}).isVisible())await page.getByRole('button',{name:'Entrar para teste'}).click();
  await page.evaluate(()=>window.__qaAgentMode('nc_disabled'));
  await page.evaluate(()=>showPanel('agente'));await page.locator('#agent-base-controls .iago-base-card').first().waitFor();
  check('IAgo identity and original avatar are present',await page.locator('#panel-agente').getByRole('heading',{name:'IAgo',exact:true}).count()===1&&await page.locator('.iago-brand>img').evaluate(img=>img.complete&&img.naturalWidth>0));
  check('the monthly global budget and distinct base totals are visible',(await page.locator('#agent-budget').textContent()).includes('43,00')&&(await page.locator('#agent-base-controls').textContent()).includes('0,22'));
  const mooca=page.locator('.iago-base-card').filter({has:page.getByRole('heading',{name:'Mooca',exact:true})});
  await mooca.getByRole('button',{name:'Ativar NCs em Mooca',exact:true}).waitFor();
  await page.evaluate(()=>VammoAgent.investigateCart('MC 01'));
  const primary=page.locator('[data-agent="cart-analyze"]');
  check('disabled base blocks the paid action while retaining the cart photos',await primary.isDisabled()&&await page.locator('.agent-cart-photos').isVisible());
  await mooca.getByRole('button',{name:'Ativar NCs em Mooca',exact:true}).click();
  await mooca.getByRole('button',{name:'Desativar NCs em Mooca',exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('[data-agent="cart-analyze"]').disabled);
  check('enabling one base does not activate another base',await page.getByRole('button',{name:'Ativar NCs em Osasco',exact:true}).isVisible());
  check('enabling a base does not itself call paid inference',(await page.evaluate(()=>window.__qaManualRequests())).length===0);
  await mooca.getByRole('button',{name:'Desativar NCs em Mooca',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-agent="cart-analyze"]').disabled);
  check('disabling a base preserves its calculated consumption',(await mooca.textContent()).includes('0,22'));
  await page.reload();await page.evaluate(()=>showPanel('agente'));await page.locator('#agent-base-controls .iago-base-card').first().waitFor();
  for(const width of [360,390,768,1440]){await page.setViewportSize({width,height:980});await page.waitForTimeout(400);check('IAgo controls fit viewport '+width,await page.evaluate(()=>{const box=document.querySelector('#agent-base-controls').getBoundingClientRect();return document.documentElement.scrollWidth<=innerWidth&&box.left>=0&&box.right<=innerWidth;}));}
  await page.locator('#panel-agente').scrollIntoViewIfNeeded();await page.screenshot({path:'output/playwright/iago-controles-desktop.png'});
  await page.setViewportSize({width:390,height:1000});await page.waitForTimeout(400);await page.locator('#panel-agente').scrollIntoViewIfNeeded();await page.screenshot({path:'output/playwright/iago-controles-mobile.png'});
  check('all browser execution remained error free',errors.length===0);
  return{results,errors,productionInferenceCalls:0};
}
