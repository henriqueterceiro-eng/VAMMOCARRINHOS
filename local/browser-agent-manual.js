async(page)=>{
  const results=[],errors=[];page.on('pageerror',error=>errors.push(error.message));
  const check=(name,ok)=>{if(!ok)throw new Error(name);results.push(name)};
  if(await page.getByRole('button',{name:'Entrar para teste'}).isVisible())await page.getByRole('button',{name:'Entrar para teste'}).click();
  await page.evaluate(()=>window.__qaAgentMode('reset_manual'));
  await page.route('https://script.google.com/**',route=>{
    const request=route.request();if(request.method()!=='POST')return route.fallback();const input=JSON.parse(request.postData());if(input._action!=='ncFlow.list')return route.fallback();
    return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,actor:{central:true,role:'leader',email:'gestor@example.invalid',bases:['Mooca']},ncs:[{base:'Mooca',carrinho:'MC 01',ferramenta:'Alicate de corte',motivo:'faltando'}],orders:[],inventory:{Mooca:[]},adjustments:[],events:[]})});
  });
  await page.evaluate(()=>showPanel('nc'));
  await page.locator('#nc-workflow-root').getByRole('button',{name:'Investigar NC',exact:true}).click();
  await page.locator('#agent-cart-report').waitFor({state:'visible'});
  const report=page.locator('#agent-cart-report'),button=report.getByRole('button',{name:'Acionar IA para as NCs',exact:true});
  check('opening a dossier never starts inference',(await page.evaluate(()=>window.__qaManualRequests())).length===0);
  check('there are no periodic monitoring activation controls',await page.locator('#agent-enabled,#agent-vision-enabled').count()===0);
  check('the button explains both the maximum chargeable records and the daily allowance',await report.textContent().then(text=>text.includes('até 2 análise(s)')&&text.includes('Restam 10')));
  await button.click();await page.waitForFunction(()=>document.querySelector('#agent-message').textContent.includes('2 registro(s) analisado(s)'));
  let requests=await page.evaluate(()=>window.__qaManualRequests());
  check('a click processes at most two records from the chosen cart',requests.length===2&&requests.every(request=>request.cart==='MC 01'));
  check('each record has a distinct operation ID',new Set(requests.map(request=>request.operationId)).size===2);
  await page.evaluate(()=>window.__qaAgentMode('reset_manual'));await page.evaluate(()=>window.__qaAgentMode('manual_pending'));await page.evaluate(()=>VammoAgent.investigateCart('MC 01'));
  await button.click();await report.getByRole('button',{name:'Consultar análise pendente',exact:true}).waitFor();
  check('an uncertain result stops the remaining paid calls',(await page.evaluate(()=>window.__qaManualRequests())).length===1);
  await page.reload();await page.evaluate(()=>VammoAgent.investigateCart('MC 01'));
  await report.getByRole('button',{name:'Consultar análise pendente',exact:true}).waitFor();
  check('reloading restores the pending operation without starting another analysis',(await page.evaluate(()=>window.__qaManualRequests())).length===1);
  await page.evaluate(()=>window.__qaAgentMode('manual'));
  await report.getByRole('button',{name:'Consultar análise pendente',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#agent-message').textContent.includes('Resultado atualizado'));
  check('checking a pending result does not call paid inference again',(await page.evaluate(()=>window.__qaManualRequests())).length===1);
  await page.evaluate(()=>window.__qaAgentMode('reset_manual'));await page.evaluate(()=>window.__qaAgentMode('manual_unconfirmed'));await page.evaluate(()=>VammoAgent.investigateCart('MC 01'));await button.click();
  await report.getByRole('button',{name:'Autorizar nova tentativa',exact:true}).waitFor();
  check('a terminal unconfirmed attempt requires a separate authorization',(await page.evaluate(()=>window.__qaManualRequests())).length===1&&(await report.textContent()).includes('pode gerar outro consumo'));
  await page.evaluate(()=>window.__qaAgentMode('manual'));await report.getByRole('button',{name:'Autorizar nova tentativa',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#agent-message').textContent.includes('2 registro(s) analisado(s)'));
  check('an explicit retry gets a new operation ID',(await page.evaluate(()=>window.__qaManualRequests())).length===3);
  await page.evaluate(()=>window.__qaAgentMode('no_nc'));await page.evaluate(()=>VammoAgent.investigateCart('MC 02'));
  check('a cart without NCs cannot trigger AI',await button.isDisabled()&&(await report.textContent()).includes('Não há NC aberta'));
  await page.evaluate(()=>window.__qaAgentMode('reset_manual'));await page.evaluate(()=>window.__qaAgentMode('manual_late'));await page.evaluate(()=>VammoAgent.investigateCart('MC 01'));
  await button.click();await page.waitForFunction(async()=> (await window.__qaManualRequests()).length===1);
  await page.evaluate(()=>VammoAgent.investigateCart('MC 02'));await page.waitForTimeout(1100);
  check('switching carts stops the rest of the earlier paid batch',(await page.evaluate(()=>window.__qaManualRequests())).length===1);
  check('late analysis responses do not overwrite the selected cart',(await report.textContent()).includes('Investigação do MC 02'));
  check('the new cart action is enabled after the previous request finishes',await button.isEnabled());
  for(const width of [360,390,768,1440]){await page.setViewportSize({width,height:900});await page.waitForTimeout(350);check('manual action fits viewport '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
  await page.screenshot({path:'output/playwright/agente-manual-desktop.png'});
  check('no browser script errors occurred',errors.length===0);
  return {results,errors,productionInferenceCalls:0};
}
