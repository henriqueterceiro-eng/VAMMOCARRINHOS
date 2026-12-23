(function(){
  const $=id=>document.getElementById(id),panel=$('iago-chat'),launcher=$('iago-chat-launcher'),log=$('iago-chat-log'),form=$('iago-chat-form'),input=$('iago-chat-input'),base=$('iago-chat-base');
  if(!panel||!launcher||!log||!form||!input||!base)return;
  const state={generation:0,busy:false,started:false,owner:'',token:'',context:null};
  function node(tag,text,className){const element=document.createElement(tag);if(text!==undefined)element.textContent=text;if(className)element.className=className;return element;}
  function scroll(){log.scrollTop=log.scrollHeight;}
  function bubble(text,role='assistant',error=false){const element=node('article',undefined,'iago-chat-message '+(role==='user'?'user':'')+(error?' error':''));element.setAttribute('aria-label',role==='user'?'Você':'IAgo');element.append(node('p',text));log.append(element);scroll();return element;}
  function button(label,run,className){const element=node('button',label,className);element.type='button';element.onclick=run;return element;}
  function actions(container){const element=node('div',undefined,'iago-chat-actions');container.append(element);return element;}
  function busy(value,status='Consultando os registros…'){state.busy=value;form.querySelector('button').disabled=value;input.readOnly=value;base.disabled=value;panel.querySelectorAll('.iago-chat-actions button,.iago-chat-item button').forEach(item=>item.disabled=value);$('iago-chat-status').textContent=value?status:'';}
  function date(value){const parsed=new Date(value);return Number.isFinite(parsed.getTime())?parsed.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'Data não confirmada';}
  function reset(){state.generation++;state.started=false;state.owner='';state.token='';state.context=null;log.replaceChildren();base.replaceChildren(node('option','Sua base'));base.firstChild.value='';input.value='';busy(false);}
  function active(generation,token){if(generation!==state.generation)return false;if(token!==VammoPhones.credential()){reset();bubble('Sua conta mudou. Envie o pedido novamente.');return false;}return true;}
  function configure(actor,reply){
    if(!actor||!Array.isArray(actor.bases))throw new Error('O IAgo não confirmou as bases do seu acesso.');
    if(state.owner&&state.owner!==actor.email){log.replaceChildren();state.context=null;}
    state.owner=actor.email;const previous=base.value;base.replaceChildren();
    if(actor.bases.length>1){const option=node('option','Escolha a base');option.value='';base.append(option);}
    actor.bases.forEach(item=>{const option=node('option',item);option.value=item;base.append(option);});
    const selected=reply.base||previous;base.value=actor.bases.includes(selected)?selected:actor.bases.length===1?actor.bases[0]:'';
  }
  function drive(url){try{const value=new URL(url);return value.protocol==='https:'&&value.hostname==='drive.google.com'?value.href:null;}catch{return null;}}
  function renderItems(container,items,render){
    const list=node('ul',undefined,'iago-chat-items');container.append(list);let shown=0,more;
    function append(){items.slice(shown,shown+20).forEach(item=>list.append(render(item)));shown+=20;if(more)more.remove();if(shown<items.length){more=button('Mostrar mais '+Math.min(20,items.length-shown),append);actions(container).append(more);}scroll();}
    append();
  }
  function ncItem(nc){const item=node('li',undefined,'iago-chat-item');item.append(node('h3',nc.carrinho+' · '+nc.ferramenta));item.append(node('p',(nc.motivo==='faltando'?'Em falta':'Avaria')+' · NC aberta em '+date(nc.ts)));const bar=actions(item);bar.append(button('Investigar esta NC',()=>send('Investigar '+nc.ferramenta+' no '+nc.carrinho,{intent:'investigate',base:nc.base||base.value,cart:nc.carrinho,tool:nc.ferramenta})));bar.append(button('Ver carrinho',()=>{close();VammoAgent.investigateCart(nc.carrinho,nc.ferramenta);}));return item;}
  function reply(data){
    const answer=data.reply;if(!answer||typeof answer.text!=='string')throw new Error('Não foi possível validar a resposta do IAgo.');configure(data.actor,answer);
    state.context=answer.context||null;const message=bubble(answer.text);
    if(Array.isArray(answer.ncs)&&answer.ncs.length)renderItems(message,answer.ncs,ncItem);
    if(Array.isArray(answer.alerts)&&answer.alerts.length)renderItems(message,answer.alerts,alert=>{const item=node('li',undefined,'iago-chat-item');item.append(node('h3',alert.title));item.append(node('p',alert.detail));if(alert.action)item.append(node('p',alert.action));actions(item).append(button('Ver celular',()=>{close();VammoAgent.openPhone(alert.entityId);}));return item;});
    if(answer.kind==='investigation'){
      (answer.evidence||[]).forEach(entry=>{const evidence=node('figure',undefined,'iago-chat-evidence');evidence.append(node('figcaption',(entry.visual==='visible'?'Presença identificável':entry.visual==='not_visible'?'Área sem ferramenta visível':'Falta declarada no registro')+' · '+date(entry.ts)));const slots=[...new Set([...(entry.slots||[]),...Object.keys(entry.photos||{})])].filter(slot=>drive(entry.photos?.[slot]));slots.slice(0,2).forEach(slot=>{const link=node('a');link.href=drive(entry.photos[slot]);link.target='_blank';link.rel='noopener noreferrer';const image=node('img');image.src=link.href;image.alt='Foto '+slot+' do registro de '+date(entry.ts);image.loading='lazy';image.onerror=()=>{image.remove();link.textContent='Abrir foto original do registro';};link.append(image);evidence.append(link);});if(slots.length)message.append(evidence);});
      const bar=actions(message),context=answer.context;
      if(context?.cart){bar.append(button('Ver fotos e linha do tempo',()=>{close();VammoAgent.investigateCart(context.cart,context.tool);}));const pending=VammoAgent.pendingFor(context.cart);if(pending)bar.append(button('Consultar análise pendente',()=>analyze(context,true)));else if(answer.canAnalyze)bar.append(button('Analisar fotos anteriores (até '+answer.plannedRecords+' registros)',()=>analyze(context,false),'primary'));}
    }
    if(answer.note)message.append(node('small',answer.note));
    if(answer.checkedAt)message.append(node('small','Consulta em '+date(answer.checkedAt)));
    if(Array.isArray(answer.suggestions)){const bar=actions(message);answer.suggestions.forEach(item=>bar.append(button(item.label,()=>send(item.label,item.choice))));}
    scroll();
  }
  function authenticate(){
    const message=bubble('Confirme sua conta Vammo para consultar os dados da sua base.');const target=node('div');message.append(target);
    const ready=VammoPhones.authorize(target,()=>{state.started=false;state.token=VammoPhones.credential();send('Olá, IAgo',{intent:'help'},true);});
    if(!ready)actions(message).append(button('Tentar entrar',authenticate));
  }
  async function send(text,choice=null,silent=false){
    if(state.busy)return;const credential=VammoPhones.credential();
    if(state.token&&state.token!==credential)reset();state.token=credential;
    if(!credential){authenticate();return;}
    text=String(text||'').trim();if(!text)return;
    if(!silent)bubble(text,'user');input.value='';const generation=state.generation;busy(true);
    try{const data=await VammoPhones.request('agent.chat',{message:text,base:base.value,choice,context:state.context,run:!silent});if(!active(generation,credential))return;reply(data);state.started=true;if(!silent&&data.reply.kind==='investigation'&&data.reply.canAnalyze&&data.reply.taskRequested){busy(false);await analyze(data.reply.context,false,true);}}
    catch(error){if(!active(generation,credential))return;if(error.code==='AUTH_REQUIRED')authenticate();else{const message=bubble(error.message||'Não foi possível consultar os registros agora. Tente novamente.','assistant',true);actions(message).append(button('Tentar novamente',()=>send(text,choice,true)));}}
    finally{if(generation===state.generation){busy(false);if(!panel.hidden)input.focus({preventScroll:true});scroll();}}
  }
  async function analyze(context,checkOnly,fromTask=false){
    if(state.busy)return;const generation=state.generation,credential=VammoPhones.credential();busy(true,checkOnly?'Consultando a análise pendente…':'Conferindo as fotos anteriores à NC…');
    if(!fromTask)bubble(checkOnly?'Consultar a análise pendente de '+context.cart:'Analisar as fotos anteriores da NC de '+context.tool+' no '+context.cart,'user');
    try{const result=await VammoAgent.runInvestigation(context.cart,context.tool,checkOnly);if(!active(generation,credential))return;if(result.pending){const message=bubble('A análise está sem confirmação. Consultar o pedido não inicia outra análise.');actions(message).append(button('Consultar análise pendente',()=>analyze(context,true)));}else{const data=await VammoPhones.request('agent.chat',{message:'Ver resultado da investigação',base:context.base,choice:{intent:'investigate',...context}});if(active(generation,credential))reply(data);}}
    catch(error){if(active(generation,credential)){const message=bubble(error.message||'Não foi possível concluir a análise.','assistant',true);if(VammoAgent.pendingFor(context.cart))actions(message).append(button('Consultar análise pendente',()=>analyze(context,true)));}}
    finally{if(generation===state.generation){busy(false);if(!panel.hidden)input.focus({preventScroll:true});scroll();}}
  }
  function viewport(){if(panel.hidden)return;const view=window.visualViewport;if(view&&innerWidth<=600){panel.style.bottom=Math.max(12,innerHeight-view.height-view.offsetTop+12)+'px';panel.style.maxHeight=Math.max(180,view.height-24)+'px';}else{panel.style.bottom='';panel.style.maxHeight='';}}
  function open(){panel.hidden=false;launcher.setAttribute('aria-expanded','true');viewport();if(!state.started&&!state.busy)send('Olá, IAgo',{intent:'help'},true);else input.focus({preventScroll:true});}
  function close(){panel.hidden=true;launcher.setAttribute('aria-expanded','false');launcher.focus({preventScroll:true});}
  launcher.addEventListener('click',()=>panel.hidden?open():close());$('iago-chat-close').addEventListener('click',close);
  form.addEventListener('submit',event=>{event.preventDefault();send(input.value);});
  input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit();}});
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close();}});
  base.addEventListener('change',()=>{state.generation++;state.context=null;log.replaceChildren();state.started=false;send('Olá, IAgo',{intent:'help'},true);});
  document.addEventListener('vammo:logout',()=>{reset();panel.hidden=true;launcher.setAttribute('aria-expanded','false');});
  window.visualViewport?.addEventListener('resize',viewport);window.addEventListener('resize',viewport);
  window.VammoIagoChat={open,close};
})();
