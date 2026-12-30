/* Install the four browser fixtures first. No live writes or inference. */
async(page)=>{
  const results=[],errors=[],calls=[];let override='';page.on('pageerror',error=>errors.push(error.message));
  const check=(name,ok)=>{if(!ok)throw new Error(name);results.push(name);};
  await page.route('https://script.google.com/**',async route=>{
    if(route.request().method()!=='POST')return route.fallback();const input=JSON.parse(route.request().postData());if(input._action!=='agent.chat')return route.fallback();calls.push(input);
    if(override==='failure')return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'UPSTREAM_UNAVAILABLE',message:'Consulta indisponível no teste.'}})});
    if(override==='many')return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,actor:{email:'henrique.terceiro@vammo.com',central:false,bases:['Mooca']},reply:{kind:'ncs',base:'Mooca',text:'Encontrei 45 NCs de teste.',context:{intent:'ncs',base:'Mooca'},ncs:Array.from({length:45},(_,index)=>({base:'Mooca',carrinho:'MC 01',ferramenta:'Ferramenta teste '+String(index).padStart(2,'0'),motivo:index%2?'quebrada':'faltando',ts:'2026-12-12T11:30:00Z'}))}})});
    return route.fallback();
  });
  const chat=page.locator('#iago-chat'),task=page.locator('#iago-task'),log=page.locator('#iago-chat-log');
  const idle=()=>page.waitForFunction(()=>!document.querySelector('#iago-chat-form button').disabled);
  async function main(){if(await task.isVisible())await page.getByRole('button',{name:'Fechar janela do IAgo',exact:true}).click();if(await chat.isHidden())await page.getByRole('button',{name:'Conversar com IAgo',exact:true}).click();await idle();}
  async function ready(){await page.locator('#iago-task[open]').waitFor();await idle();}
  async function say(text){const box=await task.isVisible()?page.locator('#iago-task-input'):page.locator('#iago-chat-input');await box.fill(text);await box.press('Enter');await ready();}
  const login=page.getByRole('button',{name:'Entrar para teste',exact:true});if(await login.isVisible())await login.click();
  await page.evaluate(async()=>{await VammoPhones.refresh();await __qaAgentMode('reset_manual');await __qaAgentMode('nc_disabled');await __qaChatMode('leader');});
  await page.setViewportSize({width:1440,height:1000});await main();
  check('the avatar opens a compact menu with two operational shortcuts',await chat.isVisible()&&await page.locator('.iago-chat-menu [data-iago-request]').count()===2);
  check('training is a separate highlighted section',await page.locator('.iago-chat-training').isVisible()&&await page.locator('.iago-chat-training #iago-chat-learn').count()===1&&await page.locator('.iago-chat-menu #iago-chat-learn').count()===0);
  await page.screenshot({path:'output/iago-menu-desktop.png'});
  const beforeClick=calls.length;await page.locator('[data-iago-request="ncs"]').click();await ready();
  check('the NC shortcut opens one interactive native popup and sends one request',await task.evaluate(dialog=>dialog.open)&&await page.locator('#iago-task').count()===1&&calls.length===beforeClick+1);
  check('the NC popup is scoped and no longer embeds a list in the chat',await task.getByText('Soquete 10mm',{exact:true}).isVisible()&&!(await task.textContent()).includes('PRIVATE BASE')&&await log.locator('.iago-chat-items').count()===0);
  await page.locator('#iago-task-search').fill('soquete');check('NC search filters the current results',await task.locator('.iago-chat-items>li').count()===1&&await task.getByText('Soquete 10mm',{exact:true}).isVisible());
  await page.locator('#iago-task-search').fill('');await task.getByRole('combobox',{name:'Filtrar tipo de NC',exact:true}).selectOption('avaria');check('a type filter gives an honest empty state',await task.getByText('Nenhum item corresponde aos filtros. Apague a busca ou escolha outro tipo.',{exact:true}).isVisible());
  await task.getByRole('combobox',{name:'Filtrar tipo de NC',exact:true}).selectOption('');
  await task.getByRole('button',{name:'Abrir carrinho',exact:true}).first().click();await page.locator('#cart-selected-dialog[open]').waitFor();
  check('Abrir carrinho opens the exact cart details instead of the agent investigation',await page.locator('#cart-selection-detail h2').textContent()==='MC 01'&&await task.count()===0&&!await page.locator('#panel-agente').evaluate(node=>node.classList.contains('active')));
  await page.getByRole('button',{name:'Fechar detalhes do carrinho',exact:true}).click();await main();
  const beforeType=calls.length;await say('me mostre todas as NCS da minha base');
  check('typing the NC request opens the same popup with exactly one request',await task.getByText('Soquete 10mm',{exact:true}).isVisible()&&calls.length===beforeType+1);
  const resolver=await page.evaluate(()=>{window.__qaOriginalResolve=VammoNCLeader.open;window.__qaResolved=[];VammoNCLeader.open=(cart,tool)=>__qaResolved.push({cart,tool});return true;});
  await task.getByRole('button',{name:'Resolver NC',exact:true}).first().click();
  check('Resolver NC hands the exact cart and tool to the existing workflow once',resolver&&await page.evaluate(()=>__qaResolved.length===1&&__qaResolved[0].cart==='MC 01'&&__qaResolved[0].tool==='Alicate de corte')&&await task.count()===0);
  await page.evaluate(()=>VammoNCLeader.open=__qaOriginalResolve);await main();
  await say('investique os celulares da minha base');check('typed phone requests show an interactive alert popup',await task.getByText('Sem comunicação recente',{exact:true}).isVisible()&&await task.getByRole('button',{name:'Abrir aparelho',exact:true}).isVisible());
  await task.getByRole('button',{name:'Abrir aparelho',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('#phones-list .phone-card').length===1);
  check('Abrir aparelho selects the exact device rather than a substring search',await task.count()===0&&await chat.isHidden()&&await page.locator('#panel-frota').evaluate(node=>node.classList.contains('active'))&&(await page.locator('#phones-list').textContent()).includes('101'));
  await main();await page.locator('[data-iago-request="phones"]').click();await ready();check('the phone shortcut opens the same conference as typing',await task.getByText('Sem comunicação recente',{exact:true}).isVisible());
  await say('mostre todas as NCs');await task.getByRole('button',{name:'Investigar ferramenta',exact:true}).first().click();await ready();
  check('a tool investigation replaces the popup content without stacking dialogs',await task.getByText('A análise de novas fotos está desativada nesta base.',{exact:false}).isVisible()&&await page.locator('#iago-task[open]').count()===1);
  check('a disabled base cannot start paid photo work',(await page.evaluate(()=>__qaManualRequests())).length===0&&await task.getByRole('button',{name:/Analisar fotos anteriores/}).count()===0);
  const beforeBack=calls.length;await page.locator('#iago-task-back').click();check('Back returns to the exact NC list without another request',await task.getByText('Soquete 10mm',{exact:true}).isVisible()&&calls.length===beforeBack);
  await page.keyboard.press('Tab');check('keyboard focus stays in the interactive popup',await task.evaluate(dialog=>dialog.contains(document.activeElement)));
  await page.keyboard.press('Escape');check('Escape closes only the popup and returns to the chat composer',await task.count()===0&&await chat.isVisible()&&await page.locator('#iago-chat-input').evaluate(node=>node===document.activeElement));
  await page.keyboard.press('Escape');check('a second Escape closes the chat and restores the avatar',await chat.isHidden()&&await page.locator('#iago-chat-launcher').evaluate(node=>node===document.activeElement));
  await main();await say('<img src=x onerror="window.__qaChatXss=true">');check('typed content is rendered as text without executable markup',await page.evaluate(()=>!window.__qaChatXss&&document.querySelectorAll('.iago-chat-message.user img').length===0));
  await main();override='many';await say('mostre todas as NCs');check('large result sets start with 20 rows',await task.locator('.iago-chat-items>li').count()===20);
  await task.getByRole('button',{name:'Mostrar mais 20',exact:true}).click();check('pagination expands the same result set',await task.locator('.iago-chat-items>li').count()===40);
  await page.locator('#iago-task-search').fill('Ferramenta teste 44');check('search includes rows beyond the first page',await task.locator('.iago-chat-items>li').count()===1&&await task.getByText('Ferramenta teste 44',{exact:true}).isVisible());override='';
  await main();override='failure';await say('mostre todas as NCs');check('a failed request keeps an actionable popup',await task.getByText('Consulta indisponível no teste.',{exact:true}).isVisible()&&await task.getByRole('button',{name:'Tentar novamente',exact:true}).isEnabled());override='';
  await task.getByRole('button',{name:'Tentar novamente',exact:true}).click();await ready();check('retry restores the requested NC list',await task.getByText('Soquete 10mm',{exact:true}).isVisible());
  for(const width of [360,390,768,1440]){
    await main();await page.setViewportSize({width,height:844});
    check('the menu and composer fit '+width,await chat.evaluate(dialog=>{const b=dialog.getBoundingClientRect(),a=document.querySelector('#iago-chat-input').getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&a.bottom<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1;}));
    if(width===390)await page.screenshot({path:'output/iago-menu-mobile.png'});
    await page.locator('[data-iago-request="ncs"]').click();await ready();
    check('the popup and composer fit '+width,await task.evaluate(dialog=>{const b=dialog.getBoundingClientRect(),a=document.querySelector('#iago-task-input').getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&b.top>=0&&b.bottom<=innerHeight+1&&a.bottom<=innerHeight+1&&dialog.scrollWidth<=dialog.clientWidth+1;}));
    if(width===390)await page.screenshot({path:'output/iago-ncs-mobile.png'});if(width===1440)await page.screenshot({path:'output/iago-ncs-desktop.png'});
  }
  await page.evaluate(()=>__qaChatMode('active'));await page.evaluate(()=>__qaAgentMode('reset_manual'));await say('investigue onde se perdeu o Alicate no MC01');
  await task.getByText('A última presença visual anterior à NC foi em 11/12/2026 às 08h10.',{exact:false}).waitFor();await idle();
  check('an explicit investigation keeps its result in the popup and bounds paid work to two records',(await page.evaluate(()=>__qaManualRequests())).length===2&&(await task.textContent()).includes('intervalo possível'));
  await main();await page.evaluate(()=>__qaChatMode('central'));await page.reload();await main();await say('investigue os celulares da minha base');
  check('a manager chooses an authorized base before receiving records',await task.getByRole('button',{name:'Osasco',exact:true}).isVisible());
  await page.locator('#iago-task-base').selectOption('Osasco');await ready();check('choosing a base in a phone request keeps the phone task',await task.getByText('Sem comunicação recente',{exact:true}).isVisible()&&calls.at(-1).choice.intent==='phones');
  await say('mostre todas as NCs');check('an authorized manager can consult the selected base',await task.getByText('PRIVATE BASE',{exact:true}).isVisible());
  await page.locator('#iago-task-base').selectOption('Mooca');await ready();check('switching base removes older records and resets the investigation context',await task.getByText('Soquete 10mm',{exact:true}).isVisible()&&!(await task.textContent()).includes('PRIVATE BASE'));
  await main();await page.evaluate(()=>__qaChatMode('late'));await page.locator('[data-iago-request="ncs"]').click();await page.locator('#iago-task[open]').waitFor();await page.keyboard.press('Escape');await page.waitForTimeout(650);await idle();
  check('a response arriving after closing does not reopen a popup',await task.count()===0&&await chat.isVisible());
  await page.locator('#iago-chat-log button').last().click();check('the completed result can be reopened deliberately',await task.isVisible()&&await task.getByText('Soquete 10mm',{exact:true}).isVisible());
  await page.evaluate(()=>VammoSession.requireLogin());await page.waitForFunction(()=>!document.getElementById('iago-task'));
  check('renewing login removes the task popup instead of storing an empty modal',await page.locator('#login-gate').isVisible()&&await task.count()===0);
  await login.click();await page.locator('#login-gate').waitFor({state:'hidden'});await main();
  check('after login there is no restored popup or previous private result',await task.count()===0&&!(await log.textContent()).includes('Encontrei 2 NC(s)'));
  await main();await page.locator('[data-iago-request="ncs"]').click();await page.locator('#iago-task[open]').waitFor();await page.evaluate(()=>{window.__qaPreviousCredential=VammoPhones.credential();VammoPhones.setCredential(__qaPreviousCredential+'-rotated');});
  await chat.getByText('Sua conta mudou. Envie o pedido novamente.',{exact:true}).waitFor();check('an account change clears the popup and discards private late data',await task.count()===0&&!(await log.textContent()).includes('Encontrei 2 NC(s)'));
  await page.evaluate(()=>VammoPhones.setCredential(__qaPreviousCredential));await main();await page.locator('[data-iago-request="ncs"]').click();await page.locator('#iago-task[open]').waitFor();await page.evaluate(()=>document.dispatchEvent(new Event('vammo:logout')));await page.waitForTimeout(650);
  check('logout clears both popup and conversation and discards late replies',await task.count()===0&&await chat.isHidden()&&(await log.textContent())==='');
  check('no browser execution errors occurred',errors.length===0);
  return {passed:results.length,results,errors,productionWrites:0,productionInferenceCalls:0};
}
