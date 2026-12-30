/* Run browser-setup, browser-phones-setup, browser-agent-setup, browser-iago-chat-setup first. */
async page=>{
  const checks=[],errors=[],writes=[];let emptyPhones=false;page.on('pageerror',error=>errors.push(error.message));
  const check=(name,ok)=>{if(!ok)throw Error(name);checks.push(name)};
  await page.route('https://script.google.com/**',async route=>{
    if(route.request().method()!=='POST')return route.fallback();const input=JSON.parse(route.request().postData());
    if(/^(phones\.(transfer|enroll|approver)|phones\.lifecycle\.(execute|change)|ncFlow\.execute|agent\.cart\.(analyze|queue)|agent\.queue|agent\.review)/.test(input._action||''))writes.push(input._action);
    if(emptyPhones&&input._action==='phones.list')return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,actor:{email:'henrique.terceiro@vammo.com',central:true,bases:['Mooca']},devices:[],people:[],bases:['Mooca'],approvers:[],serverTime:new Date().toISOString()})});
    return route.fallback();
  });
  await page.setViewportSize({width:1440,height:1000});
  await page.evaluate(()=>localStorage.setItem('vammo_iago_tour_muted','true'));
  const login=page.getByRole('button',{name:'Entrar para teste',exact:true});if(await login.isVisible())await login.click();
  await page.evaluate(async()=>{await VammoPhones.refresh();showPanel('dashboard')});
  await page.getByRole('button',{name:'Conversar com IAgo',exact:true}).click();
  await page.getByRole('button',{name:'Me ensine a usar o app',exact:true}).waitFor();
  check('training has its own highlighted section outside the operational shortcuts',await page.locator('.iago-chat-training').isVisible()&&await page.locator('.iago-chat-menu #iago-chat-learn').count()===0);
  await page.getByRole('button',{name:'Me ensine a usar o app',exact:true}).click();
  await page.getByText('Qual é a sua dúvida?',{exact:true}).waitFor();
  check('the avatar offers an explicit training popup',await page.locator('#iago-task[open]').isVisible());
  check('the question has the three requested topics',await page.locator('#iago-training-choices [data-iago-topic]').count()===3);
  await page.screenshot({path:'output/iago-training-menu.png'});
  const pending=JSON.stringify({actor:'henrique.terceiro@vammo.com',entries:[['qa-tour-id',{operationId:'qa-existing-operation',cart:'MC 01',recordId:'qa-record',sourceHash:'qa-source'}]]});
  await page.evaluate(value=>sessionStorage.setItem('vammo_agent_pending',value),pending);
  const next=()=>page.locator('#iago-tour [data-tour="next"]');
  async function ready(){await page.waitForFunction(()=>{const next=document.querySelector('#iago-tour [data-tour="next"]'),ring=document.querySelector('.iago-tour-focus');return next&&!next.disabled&&ring&&!ring.hidden&&ring.getBoundingClientRect().width>0});}
  async function topic(id){if(!await page.locator('[data-iago-topic="'+id+'"]').isVisible()){await page.evaluate(()=>VammoIagoChat.open({skipGreeting:true}));await page.locator('#iago-chat-learn').click();}await page.locator('[data-iago-topic="'+id+'"]').click();await ready();}
  const seen={};
  for(const id of ['phones','carts','menus']){
    await topic(id);seen[id]=[];
    check(id+' opens an accessible native guide',await page.locator('#iago-tour').evaluate(dialog=>dialog.open&&!!dialog.getAttribute('aria-labelledby')));
    const total=await page.evaluate(()=>VammoIagoTour.active().total);
    for(let i=0;i<total;i++){
      await ready();const info=await page.evaluate(()=>{const card=document.querySelector('.iago-tour-coach').getBoundingClientRect(),ring=document.querySelector('.iago-tour-focus').getBoundingClientRect();return {index:VammoIagoTour.active().index,title:document.getElementById('iago-tour-title').textContent,text:document.getElementById('iago-tour-text').textContent,example:document.getElementById('iago-tour-example-text').textContent,inside:card.left>=0&&card.top>=0&&card.right<=innerWidth+1&&card.bottom<=innerHeight+1,highlight:ring.width>0&&ring.height>0}});
      if(info.index!==i||!info.inside||!info.highlight||!info.text||!info.example)throw Error(id+' step '+i+' is not fully usable: '+JSON.stringify(info));seen[id].push(info.title);
      if(id==='phones'&&i===2)await page.screenshot({path:'output/iago-training-phones-desktop.png'});
      if(id==='carts'&&i===3)await page.screenshot({path:'output/iago-training-carts-desktop.png'});
      if(id==='phones'&&i===2){await page.locator('[data-tour="back"]').click();await ready();check('Previous returns to the previous explanation',await page.evaluate(()=>VammoIagoTour.active().index)===1);await next().click();await ready();}
      await next().click();
    }
    await page.waitForFunction(()=>!document.getElementById('iago-tour'));
    check(id+' completion restores the original screen and training choices',await page.locator('#iago-task[open] #iago-training-choices').isVisible()&&await page.locator('#panel-dashboard').evaluate(panel=>panel.classList.contains('active')));
    check(id+' completion removes all highlights',!await page.evaluate(()=>document.documentElement.classList.contains('iago-tour-running')));
  }
  check('all topic steps contain explanations, examples and a visible highlight',seen.phones.length===8&&seen.carts.length===8&&seen.menus.length>=11);
  check('training never dispatches transfers, stock changes or paid analyses',writes.length===0);
  check('training retains existing pending operation IDs',await page.evaluate(()=>sessionStorage.getItem('vammo_agent_pending'))===pending);
  const chatBefore=(await page.evaluate(()=>window.__qaChatCalls())).length;
  await page.evaluate(()=>VammoIagoChat.open({skipGreeting:true}));
  await page.locator('#iago-chat-input').fill('me ensine a usar o app');await page.locator('#iago-chat-input').press('Enter');
  check('typing the training request uses the local menu without an AI request',await page.locator('#iago-training-choices [data-iago-topic]').count()===3&&(await page.evaluate(()=>window.__qaChatCalls())).length===chatBefore);
  await page.locator('#iago-task-input').fill('gestão de celulares');await page.locator('#iago-task-input').press('Enter');await ready();
  check('a typed topic starts the same highlighted lesson',await page.evaluate(()=>VammoIagoTour.active().topic)==='phones');await page.keyboard.press('Escape');
  // Automatic recorded narration. The old opt-in preference must not keep the new tour silent.
  await page.evaluate(()=>{window.__qaOriginalAudio=VammoIagoAudio;window.__qaSpoken=[];window.__qaCancelCount=0;window.__qaCloseCount=0;window.__qaAudioFail=false;window.VammoIagoAudio={create({onStatus}){return{unlock(){},prepare(){},play(id){__qaSpoken.push(id);onStatus(__qaAudioFail?'error':'playing')},stop(){__qaCancelCount++},close(){__qaCloseCount++}}}};localStorage.removeItem('vammo_iago_tour_muted');localStorage.setItem('vammo_iago_tour_voice','false')});
  await topic('carts');
  check('narration starts on topic selection with no extra click',await page.evaluate(()=>__qaSpoken.length===1&&__qaSpoken[0]==='carts-0')&&await page.getByRole('button',{name:'Silenciar narração do IAgo',exact:true}).isVisible());
  await next().click();await ready();check('automatic narration follows the next highlighted step',await page.evaluate(()=>__qaSpoken.length===2&&__qaSpoken[1]==='carts-1'));
  await page.locator('#iago-tour-voice').click();const stopped=await page.evaluate(()=>__qaCancelCount);await next().click();await ready();
  check('Silenciar stops speech and keeps later steps silent',await page.evaluate(()=>__qaSpoken.length===2)&&stopped>=2&&await page.getByRole('button',{name:'Ativar som do IAgo',exact:true}).isVisible());
  await page.keyboard.press('Escape');await topic('carts');
  check('an explicit mute choice survives reopening the tour',await page.evaluate(()=>__qaSpoken.length===2)&&await page.locator('#iago-tour-voice').getAttribute('data-muted')==='true');
  await page.locator('#iago-tour-voice').click();check('Ativar som resumes the current lesson',await page.evaluate(()=>__qaSpoken.length===3&&__qaSpoken.at(-1)==='carts-0'));
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.getElementById('iago-tour'));
  check('Escape closes the narrator and exits the guide',await page.evaluate(()=>__qaCloseCount===2));
  await page.evaluate(()=>window.__qaAudioFail=true);await topic('phones');
  check('an audio failure preserves the text, example and navigation',await page.getByRole('button',{name:'Tentar ouvir a narração do IAgo',exact:true}).isVisible()&&(await page.locator('#iago-tour-example-text').textContent()).length>0&&await next().isEnabled());
  await page.evaluate(()=>window.__qaAudioFail=false);await page.locator('#iago-tour-voice').click();
  check('retrying a failed clip resumes without a new tour',await page.locator('#iago-tour-audio-status').textContent()==='IAgo está falando · voz de IA');await page.keyboard.press('Escape');
  await page.evaluate(()=>{window.VammoIagoAudio=__qaOriginalAudio;window.__qaOriginalSpeech=speechSynthesis;Object.defineProperty(window,'speechSynthesis',{configurable:true,value:undefined});localStorage.removeItem('vammo_iago_tour_muted')});
  await topic('carts');await page.waitForFunction(()=>document.getElementById('iago-tour-audio-status')?.textContent==='IAgo está falando · voz de IA');
  check('real packaged MP3 plays without browser speech synthesis',await page.locator('#iago-tour-voice').textContent()==='Silenciar');await page.keyboard.press('Escape');
  await page.evaluate(()=>{Object.defineProperty(window,'speechSynthesis',{configurable:true,value:window.__qaOriginalSpeech});localStorage.setItem('vammo_iago_tour_muted','true')});
  // Keyboard remains in the native dialog; mobile coach and selected input stay visible.
  for(const width of [390,360]){
    await page.setViewportSize({width,height:844});await topic('phones');
    await page.keyboard.press('Tab');check('keyboard focus stays in the guide at '+width,await page.evaluate(()=>document.getElementById('iago-tour').contains(document.activeElement)));
    await next().click();await ready();await next().click();await ready();
    check('mobile explanation fits '+width,await page.locator('.iago-tour-coach').evaluate(node=>{const b=node.getBoundingClientRect();return b.left>=0&&b.top>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1}));
    check('mobile search is highlighted without covering it at '+width,await page.evaluate(()=>{const a=document.querySelector('.iago-tour-focus').getBoundingClientRect(),b=document.querySelector('.iago-tour-coach').getBoundingClientRect();const overlap=Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));return overlap<=a.width*a.height*.1}));
    if(width===390)await page.screenshot({path:'output/iago-training-mobile.png'});
    await page.getByRole('button',{name:'Sair do treinamento',exact:true}).click();
    check('exit restores the app and keeps mobile page width at '+width,await page.evaluate(()=>!document.documentElement.classList.contains('iago-tour-running')&&document.documentElement.scrollWidth<=innerWidth+1));
  }
  // No training can displace a delivery form already open.
  const guard=await page.evaluate(()=>{const d=document.createElement('dialog');d.id='qa-delivery-draft';d.innerHTML='<input value="Entrega em preenchimento">';document.body.append(d);d.showModal();const result=VammoIagoTour.start('phones');const preserved=d.open&&d.querySelector('input').value==='Entrega em preenchimento';d.close();d.remove();return {result,preserved}});
  check('an open form is preserved and training asks to close it first',guard.result.ok===false&&guard.preserved);
  // Central login closes/removes the guide; it cannot return as an empty overlay.
  await topic('carts');await page.evaluate(()=>VammoSession.requireLogin());await page.waitForFunction(()=>!document.getElementById('iago-tour'));
  check('renewing login removes the guide and its scroll lock',await page.locator('#login-gate').isVisible()&&!await page.evaluate(()=>document.documentElement.classList.contains('iago-tour-running')));
  await page.getByRole('button',{name:'Entrar para teste',exact:true}).click();await page.locator('#login-gate').waitFor({state:'hidden'});
  check('login cannot restore an empty training overlay',await page.locator('#iago-tour').count()===0);
  // Role-based menu lessons skip unavailable menu entries.
  await page.setViewportSize({width:1440,height:1000});await page.goto(new URL('vammo_cart_gestor.html?role=supervisor&base=Mooca',page.url()).href);
  if(await login.isVisible())await login.click();await page.locator('#login-gate').waitFor({state:'hidden'});
  await page.evaluate(()=>VammoIagoChat.open({skipGreeting:true}));await topic('menus');
  const roleMenu=await page.evaluate(()=>VammoIagoLessons.steps('menus',selector=>{const n=document.querySelector(selector);return n&&getComputedStyle(n).display!=='none'}).map(step=>step.title));
  check('supervisor lessons do not expose management-only menus',!roleMenu.some(title=>title.startsWith('Configurações')||title.startsWith('Perfis de Carrinho')));
  await page.getByRole('button',{name:'Sair do treinamento',exact:true}).click();
  // Empty lists still give a useful example and a visible fallback instead of hanging.
  emptyPhones=true;await page.evaluate(()=>VammoPhones.refresh());await topic('phones');for(let i=0;i<3;i++){await next().click();await ready();}
  check('empty phone lists retain an example and explanation',await page.locator('#iago-tour-example-text').textContent()!==''&&!await page.locator('#iago-tour-hint').isHidden());
  await page.evaluate(()=>VammoPhones.clear());await page.waitForFunction(()=>!document.getElementById('iago-tour'));
  check('logout clears training and does not reopen the chat',await page.locator('#iago-chat').isHidden()&&!await page.evaluate(()=>document.documentElement.classList.contains('iago-tour-running')));
  check('no business mutation or paid inference was invoked',writes.length===0);check('no browser runtime errors',errors.length===0);
  return {passed:checks.length,checks,stepsVisited:seen,errors,productionWrites:0,productionInferenceCalls:0};
}
