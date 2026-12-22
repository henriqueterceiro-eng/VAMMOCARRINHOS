async(page)=>{
  const base='http://127.0.0.1:8796/output/Vammo-Carrinhos-Demo-Offline/',external=[];
  page.on('request',request=>{const url=request.url();if(!url.startsWith('http://127.0.0.1:8796/')&&!url.startsWith('data:')&&!url.startsWith('blob:'))external.push(new URL(url).hostname)});
  await page.goto(base+'vammo_cart_gestor.html');
  await page.getByRole('button',{name:'Entrar na demonstração',exact:true}).click();
  const cart=await page.evaluate(()=>{const state=VammoDemo.getState(),cart=state.ncs[0].carrinho;state.records.filter(record=>record.carrinho===cart).forEach(record=>delete state.facts[record.id]);state.manualUsage=0;localStorage.setItem('server',JSON.stringify(state));return cart});
  await page.context().setOffline(true);
  await page.evaluate(cart=>VammoAgent.investigateCart(cart),cart);
  const before=await page.evaluate(()=>VammoDemo.getState().manualUsage||0);
  const button=page.locator('#agent-cart-report').getByRole('button',{name:'Acionar IA para as NCs',exact:true});
  if(before!==0||!await button.isEnabled())throw new Error('The demo did not prepare an explicit NC investigation.');
  await button.click();
  await page.waitForFunction(()=>document.querySelector('#agent-message').textContent.includes('registro(s) analisado(s)'));
  const result=await page.evaluate(()=>({manualUsage:VammoDemo.getState().manualUsage,mode:VammoDemo.getState().config.mode,scheduled:VammoDemo.getState().config.enabled}));
  await page.context().setOffline(false);
  if(result.manualUsage<1||result.manualUsage>2||result.mode!=='manual'||result.scheduled||external.length)throw new Error(JSON.stringify({result,external}));
  return {cart,...result,offlineManualInvestigation:true,externalRequests:external.length,realInferenceCalls:0};
}
