(function(){
  'use strict';
  const $=id=>document.getElementById(id),panel=$('iago-chat'),launcher=$('iago-chat-launcher'),log=$('iago-chat-log'),form=$('iago-chat-form'),input=$('iago-chat-input'),base=$('iago-chat-base');
  if(!panel||!launcher||!log||!form||!input||!base)return;
  const state={generation:0,busy:false,started:false,owner:'',token:'',context:null,actor:null,learning:false,trainingSafe:false,lastResult:null,lastList:null};
  let workspace=null;
  const titles={ncs:'NCs da base',choose_nc:'Qual ferramenta você quer investigar?',phones:'Conferência de celulares',investigation:'Investigação da ferramenta',choose_base:'Escolha a base',help:'Como posso ajudar?'};
  function node(tag,text,className){const element=document.createElement(tag);if(text!==undefined)element.textContent=text;if(className)element.className=className;return element;}
  function button(label,run,className){const element=node('button',label,className);element.type='button';element.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();if(!element.disabled)run();});return element;}
  function actions(container){const element=node('div',undefined,'iago-chat-actions');container.append(element);return element;}
  function bubble(text,role='assistant',error=false){
    const element=node('article',undefined,'iago-chat-message '+(role==='user'?'user':'')+(error?' error':''));element.setAttribute('aria-label',role==='user'?'Você':'IAgo');element.append(node('p',text));log.append(element);
    while(log.children.length>8)log.firstElementChild.remove();const scroller=$('iago-chat-main')||log;scroller.scrollTop=scroller.scrollHeight;return element;
  }
  function date(value){const parsed=new Date(value);return Number.isFinite(parsed.getTime())?parsed.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'Data não confirmada';}
  function visible(element){return !!element?.isConnected&&element.getClientRects().length>0&&!element.hidden&&getComputedStyle(element).display!=='none';}
  function gate(){return visible($('login-gate'));}
  function busy(value,status='Consultando os registros…'){
    state.busy=value;if(!value)state.trainingSafe=false;
    input.readOnly=value;form.querySelector('button').disabled=value;base.disabled=value;
    panel.querySelectorAll('[data-iago-request]').forEach(item=>item.disabled=value);
    if($('iago-chat-learn'))$('iago-chat-learn').disabled=value&&!state.trainingSafe;
    if(workspace){workspace.input.readOnly=value;workspace.form.querySelector('button').disabled=value;workspace.base.disabled=value;workspace.content.querySelectorAll('button').forEach(item=>item.disabled=value);workspace.back.disabled=value;workspace.status.textContent=value?status:'';}
    $('iago-chat-status').textContent=value?status:'';
  }
  function chatOnly({focus=true}={}){panel.hidden=false;launcher.setAttribute('aria-expanded','true');viewport();if($('iago-chat-main'))$('iago-chat-main').scrollTop=0;if(focus)input.focus({preventScroll:true});}
  function close({focus=true}={}){panel.hidden=true;launcher.setAttribute('aria-expanded','false');if(focus)launcher.focus({preventScroll:true});}
  function closeWorkspace({restore=true}={}){
    const current=workspace;if(!current)return;current.restore=restore;
    if(restore&&!gate())chatOnly({focus:false});
    current.dialog.close();current.dialog.remove();if(workspace===current)workspace=null;
    if(restore&&!gate())input.focus({preventScroll:true});
  }
  function reset(){
    state.generation++;state.started=false;state.owner='';state.token='';state.context=null;state.actor=null;state.learning=false;state.lastResult=null;state.lastList=null;
    closeWorkspace({restore:false});log.replaceChildren();base.replaceChildren(node('option','Sua base'));base.firstChild.value='';input.value='';busy(false);
  }
  function active(generation,token){
    if(generation!==state.generation)return false;
    const current=VammoPhones.credential();if(token!==current){reset();if(current){chatOnly();bubble('Sua conta mudou. Envie o pedido novamente.');}return false;}return true;
  }
  function scope(){
    if(!workspace)return;const select=workspace.base;select.replaceChildren();
    [...base.options].forEach(option=>{const copy=node('option',option.textContent);copy.value=option.value;select.append(copy);});select.value=base.value;
    workspace.scope.hidden=state.learning||!state.actor;select.disabled=state.busy;workspace.scope.parentElement.hidden=workspace.scope.hidden&&workspace.back.hidden;
  }
  function configure(actor,reply){
    if(!actor||!Array.isArray(actor.bases))throw new Error('O IAgo não confirmou as bases do seu acesso.');
    if(state.owner&&state.owner!==actor.email){log.replaceChildren();state.context=null;state.lastResult=null;state.lastList=null;}
    state.actor=actor;state.owner=actor.email;const previous=base.value;base.replaceChildren();
    if(actor.bases.length>1){const option=node('option','Escolha a base');option.value='';base.append(option);}
    actor.bases.forEach(item=>{const option=node('option',item);option.value=item;base.append(option);});
    const selected=reply.base||previous;base.value=actor.bases.includes(selected)?selected:actor.bases.length===1?actor.bases[0]:'';scope();
  }
  function openWorkspace(title){
    if(gate()||!VammoPhones.credential()){window.VammoSession.requireLogin();return null;}
    const other=[...document.querySelectorAll('dialog[open],.modal-ov,.lock-popup-ov')].find(element=>element!==workspace?.dialog&&visible(element));
    if(other){bubble('Conclua ou feche a janela aberta antes de pedir outra tarefa ao IAgo.','assistant',true);return null;}
    if(!workspace){
      const dialog=node('dialog',undefined,'iago-task');dialog.id='iago-task';dialog.setAttribute('aria-labelledby','iago-task-title');
      dialog.innerHTML='<div class="iago-task-shell"><header class="iago-task-header"><img src="assets/img/iago-avatar.png" width="40" height="40" alt=""><div><span>IAgo</span><h2 id="iago-task-title"></h2></div><button type="button" id="iago-task-close" aria-label="Fechar janela do IAgo">×</button></header><div class="iago-task-toolbar"><button type="button" id="iago-task-back" hidden>Voltar às NCs</button><div id="iago-task-scope" class="iago-task-scope" hidden><label for="iago-task-base">Base</label><select id="iago-task-base"></select></div></div><div id="iago-task-content" class="iago-task-content"></div><p id="iago-task-status" class="iago-task-status" role="status"></p><form id="iago-task-form" class="iago-chat-form"><label for="iago-task-input">Novo pedido para o IAgo</label><textarea id="iago-task-input" rows="1" maxlength="1000" placeholder="Digite outro pedido para o IAgo" autocomplete="off"></textarea><button type="submit">Enviar</button></form></div>';
      document.body.append(dialog);
      const current={dialog,title:$('iago-task-title'),content:$('iago-task-content'),status:$('iago-task-status'),scope:$('iago-task-scope'),base:$('iago-task-base'),input:$('iago-task-input'),form:$('iago-task-form'),back:$('iago-task-back'),restore:true};workspace=current;
      $('iago-task-close').onclick=()=>closeWorkspace();
      dialog.addEventListener('cancel',event=>{event.preventDefault();closeWorkspace();});
      dialog.addEventListener('close',()=>{
        // A login renewal must not restore private results or an empty native modal.
        dialog.remove();if(workspace===current)workspace=null;
        if(!workspace&&current.restore&&!gate()&&state.token===VammoPhones.credential()&&!window.VammoIagoTour?.active())chatOnly();
      });
      dialog.addEventListener('keydown',event=>{
        if(event.key!=='Tab')return;const controls=[...dialog.querySelectorAll('button:not([disabled]),input,select:not([disabled]),textarea,[tabindex="0"],a[href]')].filter(visible),first=controls[0],last=controls.at(-1);if(!first)return;
        if(event.shiftKey&&(document.activeElement===first||!dialog.contains(document.activeElement))){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&(document.activeElement===last||!dialog.contains(document.activeElement))){event.preventDefault();first.focus();}event.stopPropagation();
      });
      current.form.addEventListener('submit',event=>{event.preventDefault();send(current.input.value);});
      current.input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();current.form.requestSubmit();}});
      current.base.addEventListener('change',()=>changeBase(current.base.value,true));
      dialog.showModal();
    }
    close({focus:false});workspace.title.textContent=title;workspace.back.hidden=true;workspace.back.onclick=null;scope();return workspace;
  }
  function taskMenu(container){
    const menu=node('div',undefined,'iago-task-menu');
    menu.append(button('Consultar NCs da base',()=>send('Mostre as NCs da minha base',{intent:'ncs'})));
    menu.append(button('Conferir celulares da base',()=>send('Investigue os celulares da minha base',{intent:'phones'})));
    const training=node('section',undefined,'iago-task-training');training.append(node('h3','Treinamento com o IAgo'),node('p','Aprenda na tela, com exemplos e explicações faladas.'),button('Me ensine a usar o app',teach,'primary'));menu.append(training);container.append(menu);
  }
  function teach(){
    if(state.busy&&!state.trainingSafe)return;
    state.learning=true;const current=openWorkspace('Qual é a sua dúvida?');if(!current){state.learning=false;return;}
    current.content.replaceChildren();const intro=node('p','Escolha um tema. Eu destaco cada parte do app e explico como usar.','iago-task-intro'),choices=node('div',undefined,'iago-training-topics');choices.id='iago-training-choices';
    const details={phones:'Responsáveis, avarias, substituições e conserto.',carts:'Carrinhos em uso, ferramentas e resolução de NCs.',menus:'Onde encontrar cada função do aplicativo.'};
    (window.VammoIagoLessons?.topics||[]).forEach(topic=>{const item=button('',()=>startTopic(topic.id));item.dataset.iagoTopic=topic.id;item.append(node('strong',topic.label),node('span',details[topic.id]));choices.append(item);});
    current.content.append(intro,choices);current.status.textContent='O tour começa a falar ao selecionar o tema. Você pode silenciar quando quiser.';current.input.placeholder='Ou digite: gestão de celulares';scope();choices.querySelector('button')?.focus({preventScroll:true});
  }
  function startTopic(topic){
    if(state.busy&&!state.trainingSafe)return;
    closeWorkspace({restore:false});close({focus:false});const result=window.VammoIagoTour?.start(topic);
    if(result?.ok)state.learning=false;else{teach();workspace?.content.append(node('p',result?.message||'O treinamento ainda não carregou. Atualize a página e tente novamente.','iago-task-error'));}
  }
  function navigate(run){
    const token=VammoPhones.credential();closeWorkspace({restore:false});close();
    Promise.resolve().then(run).catch(error=>{if(token===VammoPhones.credential()&&!gate()){chatOnly();bubble(error.message||'Não foi possível abrir este item. Atualize a consulta.','assistant',true);}});
  }
  function cart(nc){navigate(()=>{if(!window.VammoCarts?.reveal(nc.carrinho))throw new Error('Este carrinho não apareceu na consulta atual. Atualize a lista de carrinhos e tente novamente.');});}
  function phone(id){navigate(async()=>{window.showPanel('frota');if(!await VammoPhones.focusDevice(id))throw new Error('Este aparelho não apareceu na consulta atual. Atualize os celulares e tente novamente.');});}
  function drive(url){try{const value=new URL(url);return value.protocol==='https:'&&value.hostname==='drive.google.com'?value.href:null;}catch{return null;}}
  function list(container,items,render,{kind='itens',filter=false}={}){
    const tools=node('div',undefined,'iago-task-filters'),label=node('label','Buscar nesta lista'),search=node('input');search.id='iago-task-search';search.type='search';search.placeholder='Carrinho, ferramenta ou palavra do alerta';label.htmlFor=search.id;tools.append(label,search);
    let select=null;if(filter){select=node('select');select.setAttribute('aria-label','Filtrar tipo de NC');[['','Todas as NCs'],['faltando','Em falta'],['avaria','Avaria']].forEach(([value,text])=>{const option=node('option',text);option.value=value;select.append(option);});tools.append(select);}
    const count=node('p',undefined,'iago-task-count');count.setAttribute('role','status');const rows=node('ul',undefined,'iago-chat-items'),more=node('div',undefined,'iago-task-more');container.append(tools,count,rows,more);
    let shown=20;
    function paint(){
      const query=search.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(),filtered=items.filter(item=>(!query||Object.values(item).filter(value=>typeof value==='string').join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(query))&&(!select?.value||(select.value==='faltando'?item.motivo==='faltando':item.motivo!=='faltando')));
      rows.replaceChildren(...filtered.slice(0,shown).map(render));more.replaceChildren();count.textContent=filtered.length+' de '+items.length+' '+kind;
      if(!filtered.length)rows.append(node('li','Nenhum item corresponde aos filtros. Apague a busca ou escolha outro tipo.','iago-task-empty'));
      if(filtered.length>shown)more.append(button('Mostrar mais '+Math.min(20,filtered.length-shown),()=>{shown+=20;paint();}));
    }
    search.addEventListener('input',()=>{shown=20;paint();});select?.addEventListener('change',()=>{shown=20;paint();});paint();
  }
  function ncItem(nc){
    const item=node('li',undefined,'iago-chat-item');item.append(node('span',nc.carrinho,'iago-task-cart'),node('h3',nc.ferramenta),node('p',(nc.motivo==='faltando'?'Em falta':'Avaria')+' · Aberta em '+date(nc.ts)));
    const bar=actions(item);bar.append(button('Investigar ferramenta',()=>send('Investigar '+nc.ferramenta+' no '+nc.carrinho,{intent:'investigate',base:nc.base||base.value,cart:nc.carrinho,tool:nc.ferramenta}),'primary'));
    if(window.VammoNCLeader)bar.append(button('Resolver NC',()=>navigate(()=>VammoNCLeader.open(nc.carrinho,nc.ferramenta))));bar.append(button('Abrir carrinho',()=>cart(nc)));return item;
  }
  function renderReply(data,current){
    if(!current||workspace!==current||!current.dialog.open)return;
    const answer=data.reply;state.context=answer.context||null;current.title.textContent=titles[answer.kind]||'Resposta do IAgo';current.back.hidden=true;current.content.replaceChildren();current.input.placeholder='Digite outro pedido para o IAgo';scope();
    const message=node('article',undefined,'iago-task-answer');message.append(node('p',answer.text,'iago-task-intro'));current.content.append(message);
    if(answer.kind==='help')taskMenu(message);
    if(Array.isArray(answer.ncs)){
      if(answer.ncs.length)list(message,answer.ncs,ncItem,{kind:'NCs',filter:true});
      if(['ncs','choose_nc'].includes(answer.kind))state.lastList={data,token:state.token};
    }
    if(Array.isArray(answer.alerts)&&answer.alerts.length)list(message,answer.alerts,alert=>{const item=node('li',undefined,'iago-chat-item');item.append(node('h3',alert.title),node('p',alert.detail));if(alert.action)item.append(node('p',alert.action,'iago-task-next'));actions(item).append(button('Abrir aparelho',()=>phone(alert.entityId)));return item;},{kind:'alertas'});
    if(answer.kind==='phones')actions(message).append(button('Abrir Gestão de celulares',()=>navigate(()=>{window.showPanel('frota');return VammoPhones.refresh();})));
    if(answer.kind==='investigation'){
      if(answer.nc)message.prepend(node('p',answer.nc.carrinho+' · '+answer.nc.ferramenta,'iago-task-subject'));
      if(state.lastList?.token===state.token&&state.lastList.data.reply.base===answer.base){current.back.hidden=false;current.back.onclick=()=>{if(!state.busy)renderReply(state.lastList.data,current);};}
      (answer.evidence||[]).forEach(entry=>{
        const evidence=node('figure',undefined,'iago-chat-evidence');evidence.append(node('figcaption',(entry.visual==='visible'?'Presença identificável':entry.visual==='not_visible'?'Área sem ferramenta visível':'Falta declarada no registro')+' · '+date(entry.ts)));
        const slots=[...new Set([...(entry.slots||[]),...Object.keys(entry.photos||{})])].filter(slot=>drive(entry.photos?.[slot]));
        slots.slice(0,2).forEach(slot=>{const link=node('a');link.href=drive(entry.photos[slot]);link.target='_blank';link.rel='noopener noreferrer';const image=node('img');image.src=link.href;image.alt='Foto '+slot+' do registro de '+date(entry.ts);image.loading='lazy';image.onerror=()=>{image.remove();link.textContent='Abrir foto original do registro';};link.append(image);evidence.append(link);});if(slots.length)message.append(evidence);
      });
      const bar=actions(message),context=answer.context;
      if(context?.cart){
        bar.append(button('Ver fotos e linha do tempo',()=>navigate(()=>VammoAgent.investigateCart(context.cart,context.tool))));
        if(VammoAgent.pendingFor(context.cart))bar.append(button('Consultar análise pendente',()=>analyze(context,true),'primary'));
        else if(answer.canAnalyze)bar.append(button('Analisar fotos anteriores (até '+answer.plannedRecords+' registros)',()=>analyze(context,false),'primary'));
      }
    }
    if(answer.kind==='choose_base'&&Array.isArray(answer.suggestions)){const choices=node('div',undefined,'iago-task-base-choices');answer.suggestions.forEach(item=>choices.append(button(item.label,()=>send(item.label,item.choice))));message.append(choices);}
    if(answer.note)message.append(node('p',answer.note,'iago-task-note'));
    if(answer.checkedAt)message.append(node('small','Consulta em '+date(answer.checkedAt),'iago-task-checked'));
    current.content.scrollTop=0;
  }
  function remember(data){
    const answer=data.reply;state.lastResult={data,token:state.token};
    const message=bubble(answer.text.length>180?answer.text.slice(0,177)+'…':answer.text);
    actions(message).append(button('Abrir resultado'+(answer.base?' de '+answer.base:''),()=>{
      if(state.busy)return;if(state.token!==VammoPhones.credential()){reset();return;}
      state.learning=false;const current=openWorkspace(titles[answer.kind]||'Resposta do IAgo');renderReply(data,current);
    }));
  }
  async function send(text,choice=null,silent=false){
    if(state.busy&&!state.trainingSafe)return;const credential=VammoPhones.credential();
    if(state.token&&state.token!==credential)reset();state.token=credential;
    if(!credential){window.VammoSession.requireLogin();return;}
    text=String(text||'').trim();if(!text)return;const normalized=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    if(/^(me ensine|me ensina|como usar (o )?(app|aplicativo|sistema)|treinamento|tutorial|tour)\b/.test(normalized)){if(!silent)bubble(text,'user');input.value='';if(workspace)workspace.input.value='';teach();return;}
    const lesson={'gestao de celulares':'phones',celulares:'phones','gestao de carrinhos':'carts',carrinhos:'carts','menus laterais':'menus',menus:'menus'}[normalized];
    if(state.learning&&lesson){input.value='';if(workspace)workspace.input.value='';startTopic(lesson);return;}
    if(state.busy)return;state.learning=false;
    const current=silent?null:openWorkspace('Consultando sua base…');if(!silent&&!current)return;
    if(!silent){bubble(text,'user');current.content.replaceChildren(node('p','Estou consultando os registros da sua base.','iago-task-loading'));}
    input.value='';if(workspace)workspace.input.value='';const generation=state.generation;state.trainingSafe=silent&&choice?.intent==='help';busy(true);
    try{
      const data=await VammoPhones.request('agent.chat',{message:text,base:base.value,choice,context:state.context,run:!silent});if(!active(generation,credential))return;
      if(!data.reply||typeof data.reply.text!=='string')throw new Error('Não foi possível validar a resposta do IAgo.');configure(data.actor,data.reply);state.context=data.reply.context||null;state.started=true;
      if(silent){if(!state.learning)bubble('Olá! Escolha uma consulta ou digite o que precisa. O treinamento fica no bloco destacado.');}
      else{renderReply(data,current);remember(data);if(data.reply.kind==='investigation'&&data.reply.canAnalyze&&data.reply.taskRequested){busy(false);await analyze(data.reply.context,false,true);}}
    }catch(error){
      if(!active(generation,credential))return;if(error.code==='AUTH_REQUIRED')window.VammoSession.requireLogin();else{
        const message=error.message||'Não foi possível consultar os registros agora. Tente novamente.';bubble(message,'assistant',true);
        if(workspace===current&&current?.dialog.open){current.title.textContent='Não foi possível concluir a consulta';current.content.replaceChildren(node('p',message,'iago-task-error'));actions(current.content).append(button('Tentar novamente',()=>send(text,choice)));}
      }
    }finally{if(generation===state.generation){busy(false);if(workspace===current&&current?.dialog.open)current.input.focus({preventScroll:true});else if(!panel.hidden)input.focus({preventScroll:true});}}
  }
  async function analyze(context,checkOnly,fromTask=false){
    if(state.busy)return;const generation=state.generation,credential=VammoPhones.credential(),current=workspace;
    busy(true,checkOnly?'Consultando a análise pendente…':'Conferindo as fotos anteriores à NC…');
    if(!fromTask)bubble(checkOnly?'Consultar a análise pendente de '+context.cart:'Analisar fotos da NC de '+context.tool+' no '+context.cart,'user');
    try{
      const result=await VammoAgent.runInvestigation(context.cart,context.tool,checkOnly);if(!active(generation,credential))return;
      if(result.pending){
        const text='A análise está sem confirmação. Consultar o pedido não inicia outra análise.';bubble(text);
        if(workspace===current&&current?.dialog.open){current.content.replaceChildren(node('p',text,'iago-task-intro'));actions(current.content).append(button('Consultar análise pendente',()=>analyze(context,true),'primary'));}
      }else{
        const data=await VammoPhones.request('agent.chat',{message:'Ver resultado da investigação',base:context.base,choice:{intent:'investigate',...context}});
        if(active(generation,credential)){if(!data.reply||typeof data.reply.text!=='string')throw new Error('Não foi possível validar o resultado da investigação.');configure(data.actor,data.reply);state.context=data.reply.context||null;renderReply(data,current);remember(data);}
      }
    }catch(error){if(active(generation,credential)){bubble(error.message||'Não foi possível concluir a análise.','assistant',true);if(workspace===current&&current?.dialog.open){current.content.append(node('p',error.message||'Não foi possível concluir a análise.','iago-task-error'));if(VammoAgent.pendingFor(context.cart))actions(current.content).append(button('Consultar análise pendente',()=>analyze(context,true)));}}}
    finally{if(generation===state.generation){busy(false);if(workspace===current&&current?.dialog.open)current.input.focus({preventScroll:true});}}
  }
  function changeBase(value,fromTask=false){
    if(state.busy||!state.actor?.bases.includes(value))return;
    const last=state.lastResult?.data.reply,intent=last?.kind==='phones'||last?.context?.intent==='phones'?'phones':'ncs';state.generation++;state.context=null;state.lastResult=null;state.lastList=null;state.learning=false;log.replaceChildren();base.value=value;scope();
    if(fromTask)send(intent==='phones'?'Investigue os celulares da minha base':'Mostre as NCs da minha base',{intent,base:value});else bubble('Base selecionada: '+value+'. Escolha uma consulta ou digite seu pedido.');
  }
  function viewport(){if(panel.hidden)return;const view=window.visualViewport;if(view&&innerWidth<=600){panel.style.bottom=Math.max(12,innerHeight-view.height-view.offsetTop+12)+'px';panel.style.maxHeight=Math.max(180,view.height-24)+'px';}else{panel.style.bottom='';panel.style.maxHeight='';}}
  function open(options={}){if(state.token&&state.token!==VammoPhones.credential())reset();closeWorkspace({restore:false});chatOnly();if(!options.skipGreeting&&!state.started&&!state.busy)send('Olá, IAgo',{intent:'help'},true);}
  launcher.addEventListener('click',()=>panel.hidden?open():close());$('iago-chat-close').addEventListener('click',()=>close());
  panel.querySelectorAll('[data-iago-request]').forEach(item=>item.addEventListener('click',event=>{event.stopPropagation();const intent=item.dataset.iagoRequest;send(intent==='phones'?'Investigue os celulares da minha base':'Mostre as NCs da minha base',{intent});}));
  $('iago-chat-learn')?.addEventListener('click',teach);
  form.addEventListener('submit',event=>{event.preventDefault();send(input.value);});
  input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit();}});
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close();}});
  base.addEventListener('change',()=>changeBase(base.value));
  document.addEventListener('vammo:logout',()=>{reset();close({focus:false});});
  document.addEventListener('vammo:authenticated',()=>{const reopen=!panel.hidden;reset();if(reopen)send('Olá, IAgo',{intent:'help'},true);});
  document.addEventListener('vammo:iago-training-finished',event=>{open({skipGreeting:true});bubble(event.detail.completed?'Concluímos o tema '+event.detail.label+'. Você pode revisar outro assunto.':'Você saiu do tour. Escolha outro tema quando quiser.');teach();});
  window.visualViewport?.addEventListener('resize',viewport);window.addEventListener('resize',viewport);
  window.VammoIagoChat={open,close,teach};
})();
