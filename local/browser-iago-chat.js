async(page)=>{
  const results=[],errors=[];page.on('pageerror',error=>errors.push(error.message));const check=(name,ok)=>{if(!ok)throw new Error(name);results.push(name)};
  if(await page.getByRole('button',{name:'Entrar para teste'}).isVisible())await page.getByRole('button',{name:'Entrar para teste'}).click();
  await page.evaluate(async()=>{await window.__qaAgentMode('reset_manual');await window.__qaAgentMode('nc_disabled');await window.__qaChatMode('leader');});await page.getByRole('button',{name:'Conversar com IAgo',exact:true}).click();
  const chat=page.locator('#iago-chat'),input=page.getByRole('textbox',{name:'Mensagem para o IAgo',exact:true}),log=page.locator('#iago-chat-log');
  await chat.getByText('Sou o IAgo.',{exact:false}).waitFor();check('an accessible avatar opens a conversational window',await chat.isVisible()&&await page.locator('#iago-chat-launcher').getAttribute('aria-expanded')==='true');
  await input.fill('me mostre todas as NCS da minha base');await input.press('Enter');await chat.getByText('Encontrei 2 NC(s) aberta(s) em Mooca.',{exact:true}).waitFor();
  check('the conversation lists the leader NCs inline and hides another base',(await log.textContent()).includes('Soquete 10mm')&&!(await log.textContent()).includes('PRIVATE BASE'));
  await input.fill('investique os celulares da minha base');await input.press('Enter');await chat.getByText('Sem comunicação recente',{exact:true}).waitFor();
  check('phone investigation returns actionable alerts inside the chat',await chat.getByRole('button',{name:'Ver celular',exact:true}).isVisible());
  await chat.getByRole('button',{name:'Ver celular',exact:true}).click();check('opening a phone reveals its app screen instead of covering it with the chat',await chat.isHidden()&&await page.locator('#panel-frota').evaluate(el=>el.classList.contains('active')));await page.getByRole('button',{name:'Conversar com IAgo',exact:true}).click();
  await chat.getByRole('button',{name:'Ver carrinho',exact:true}).first().click();await page.locator('#agent-cart-report').waitFor({state:'visible'});check('opening cart details reveals the existing evidence screen',await chat.isHidden()&&await page.locator('#panel-agente').evaluate(el=>el.classList.contains('active')));await page.getByRole('button',{name:'Conversar com IAgo',exact:true}).click();
  await page.evaluate(()=>showPanel('carrinhos'));check('the avatar conversation stays available across app panels',await chat.isVisible());
  await chat.getByRole('button',{name:'Investigar esta NC',exact:true}).first().click();await chat.getByText('A análise de novas fotos está desativada nesta base.',{exact:false}).waitFor();
  check('a disabled base cannot start paid photo work from a conversation',(await page.evaluate(()=>window.__qaManualRequests())).length===0&&await chat.getByRole('button',{name:/Analisar fotos anteriores/}).count()===0);
  await input.fill('<img src=x onerror="window.__qaChatXss=true">');await input.press('Enter');await page.waitForFunction(()=>!document.querySelector('#iago-chat-form button').disabled);
  check('user text is rendered as text without executable markup',await page.evaluate(()=>!window.__qaChatXss&&document.querySelectorAll('.iago-chat-message.user img').length===0));
  await input.press('Escape');check('Escape closes the chat and restores launcher focus',await chat.isHidden()&&await page.getByRole('button',{name:'Conversar com IAgo',exact:true}).evaluate(el=>el===document.activeElement));
  await page.getByRole('button',{name:'Conversar com IAgo',exact:true}).click();
  for(const width of [360,390,768,1440]){await page.setViewportSize({width,height:900});await page.waitForTimeout(350);check('chat and composer fit viewport '+width,await page.evaluate(()=>{const panel=document.querySelector('#iago-chat').getBoundingClientRect(),input=document.querySelector('#iago-chat-input').getBoundingClientRect();return panel.left>=0&&panel.right<=innerWidth&&input.bottom<=innerHeight&&document.documentElement.scrollWidth<=innerWidth;}));}
  await page.screenshot({path:'output/playwright/iago-chat-desktop.png'});await page.setViewportSize({width:390,height:844});await page.waitForTimeout(350);await page.screenshot({path:'output/playwright/iago-chat-mobile.png'});
  await page.evaluate(()=>window.__qaChatMode('active'));await page.evaluate(()=>window.__qaAgentMode('reset_manual'));await input.fill('investigue onde se perdeu o Alicate no MC01');await input.press('Enter');
  await chat.getByText('A última presença visual anterior à NC foi em 11/12/2026 às 08h10.',{exact:false}).waitFor();
  check('an explicit task in an enabled base performs at most two manual analyses',(await page.evaluate(()=>window.__qaManualRequests())).length===2);
  check('the result stays inside the conversation with a pre-NC interval',(await log.textContent()).includes('intervalo possível'));
  await page.evaluate(()=>window.__qaChatMode('central'));await page.reload();await page.getByRole('button',{name:'Conversar com IAgo',exact:true}).click();await chat.getByText('Sou o IAgo.',{exact:false}).waitFor();await input.fill('me mostre todas as NCs da minha base');await input.press('Enter');await chat.getByText('Qual base você quer consultar?',{exact:true}).waitFor();
  check('a manager chooses an authorized base rather than receiving guessed data',await chat.getByRole('button',{name:'Osasco',exact:true}).isVisible());await chat.getByRole('button',{name:'Osasco',exact:true}).click();await chat.getByText('PRIVATE BASE',{exact:false}).waitFor();
  await page.evaluate(()=>window.__qaChatMode('late'));await page.locator('#iago-chat-base').selectOption('Mooca');await page.waitForFunction(()=>!document.querySelector('#iago-chat-form button').disabled);await input.fill('me mostre todas as NCs');await input.press('Enter');
  await page.evaluate(()=>{window.__qaPreviousCredential=VammoPhones.credential();VammoPhones.setCredential(window.__qaPreviousCredential+'-rotated');});await chat.getByText('Sua conta mudou. Envie o pedido novamente.',{exact:true}).waitFor();
  check('an account token change discards the older private response',!(await log.textContent()).includes('Encontrei 2 NC(s)'));
  await page.evaluate(()=>VammoPhones.setCredential(window.__qaPreviousCredential));await input.fill('me mostre todas as NCs');await input.press('Enter');await page.evaluate(()=>document.dispatchEvent(new Event('vammo:logout')));await page.waitForTimeout(700);
  check('logout clears the conversation and discards a late private response',await chat.isHidden()&&(await log.textContent())==='');
  check('no browser execution errors occurred',errors.length===0);return{results,errors,productionInferenceCalls:0};
}
