/* A read-only coach: navigation + spotlight. No control on the highlighted screen is clicked. */
(function(){
  'use strict';
  let active=null,frame=0;
  const $=id=>document.getElementById(id);
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  function visible(element){
    if(!element?.isConnected||!element.getClientRects().length)return false;
    for(let node=element;node instanceof Element;node=node.parentElement){const style=getComputedStyle(node);if(node.hidden||style.display==='none'||style.visibility==='hidden')return false;}
    return true;
  }
  function find(selector){return selector?[...document.querySelectorAll(selector)].find(visible)||null:null;}
  function gateVisible(){return visible($('login-gate'));}
  function sidebar(open){
    const element=$('sidebar');if(!element)return;
    const want=open&&matchMedia('(max-width:900px)').matches;
    if(want&&!element.classList.contains('open'))window.openSidebar?.();
    if(!want&&element.classList.contains('open'))window.closeSidebar?.();
  }
  function stopSpeech(state){state?.audio?.stop();}
  function soundStatus(state,status){
    if(active!==state||!state.nodes)return;state.audioStatus=status;
    const messages={loading:'Preparando voz do IAgo…',playing:'IAgo está falando · voz de IA',ended:'Narração concluída · voz de IA',blocked:'O navegador pausou o áudio.',error:'Não foi possível carregar a voz. Acompanhe pelo texto.',unavailable:'Áudio indisponível neste navegador.'};
    state.nodes.audioStatus.textContent=state.muted?'Narração silenciada':messages[status]||'Voz do IAgo · gerada por IA';
    const failed=['blocked','error','unavailable'].includes(status)&&!state.muted;
    state.nodes.voice.textContent=failed?'Tentar ouvir':state.muted?'Ativar som':'Silenciar';
    state.nodes.voice.setAttribute('aria-label',failed?'Tentar ouvir a narração do IAgo':state.muted?'Ativar som do IAgo':'Silenciar narração do IAgo');
    state.nodes.voice.dataset.muted=String(state.muted);
  }
  function speak(){
    const state=active;if(!state||state.muted||!state.lesson)return;
    if(state.audio)state.audio.play(state.lesson.audioId);else soundStatus(state,'unavailable');
  }
  function create(state){
    const dialog=document.createElement('dialog');dialog.id='iago-tour';dialog.className='iago-tour';
    dialog.setAttribute('aria-labelledby','iago-tour-title');dialog.setAttribute('aria-describedby','iago-tour-text iago-tour-example-text');
    dialog.innerHTML='<div class="iago-tour-shade top" aria-hidden="true"></div><div class="iago-tour-shade left" aria-hidden="true"></div><div class="iago-tour-shade right" aria-hidden="true"></div><div class="iago-tour-shade bottom" aria-hidden="true"></div><div class="iago-tour-focus" aria-hidden="true"></div><section class="iago-tour-coach"><header><img src="assets/img/iago-avatar.png" width="44" height="44" alt=""><div><span>IAgo · Treinamento</span><h2 id="iago-tour-title"></h2></div><button type="button" data-tour="exit" aria-label="Sair do treinamento">×</button></header><p id="iago-tour-progress" class="iago-tour-progress"></p><div class="iago-tour-body"><p id="iago-tour-text"></p><div class="iago-tour-example"><strong>Exemplo de treinamento</strong><p id="iago-tour-example-text"></p></div><p id="iago-tour-hint" class="iago-tour-hint" hidden></p></div><footer><div class="iago-tour-audio-row"><p id="iago-tour-audio-status" role="status"></p><button type="button" class="iago-tour-voice" id="iago-tour-voice">Silenciar</button></div><div class="iago-tour-buttons"><button type="button" data-tour="back">Anterior</button><button type="button" class="primary" data-tour="next">Próximo</button></div></footer></section><span class="iago-tour-sr" id="iago-tour-live" aria-live="polite"></span>';
    document.body.append(dialog);document.documentElement.classList.add('iago-tour-running');
    const nodes={coach:dialog.querySelector('.iago-tour-coach'),ring:dialog.querySelector('.iago-tour-focus'),title:$('iago-tour-title'),text:$('iago-tour-text'),example:$('iago-tour-example-text'),progress:$('iago-tour-progress'),hint:$('iago-tour-hint'),voice:$('iago-tour-voice'),audioStatus:$('iago-tour-audio-status'),live:$('iago-tour-live'),back:dialog.querySelector('[data-tour="back"]'),next:dialog.querySelector('[data-tour="next"]'),shades:[...dialog.querySelectorAll('.iago-tour-shade')]};
    state.dialog=dialog;state.nodes=nodes;
    nodes.title.textContent=state.lessons[0].title;nodes.text.textContent=state.lessons[0].text;nodes.example.textContent=state.lessons[0].example;
    soundStatus(state,'idle');
    nodes.voice.addEventListener('click',()=>{
      const failed=['blocked','error','unavailable'].includes(state.audioStatus)&&!state.muted;
      state.muted=failed?false:!state.muted;
      try{localStorage.setItem('vammo_iago_tour_muted',String(state.muted));}catch(_){}
      if(state.muted){stopSpeech(state);soundStatus(state,'idle');}else{state.audio?.unlock();if(!state.loading)speak();else soundStatus(state,'idle');}
    });
    dialog.addEventListener('click',event=>{const action=event.target.closest('[data-tour]')?.dataset.tour;if(action==='exit')finish({completed:false});if(action==='back'&&!state.loading)go(state.index-1);if(action==='next'&&!state.loading){if(state.index===state.lessons.length-1)finish({completed:true});else go(state.index+1);}});
    dialog.addEventListener('cancel',event=>{event.preventDefault();finish({completed:false});});
    dialog.addEventListener('keydown',event=>{
      if(event.key!=='Tab')return;
      const controls=[...dialog.querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex="0"]')].filter(visible);
      const first=controls[0],last=controls.at(-1);if(!first)return;
      if(event.shiftKey&&(document.activeElement===first||!dialog.contains(document.activeElement))){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&(document.activeElement===last||!dialog.contains(document.activeElement))){event.preventDefault();first.focus();}
      event.stopPropagation();
    });
    // The central login screen closes native dialogs. Remove the guide so it is not restored over login.
    dialog.addEventListener('close',()=>{if(active===state)finish({notify:false,restore:false});});
    state.observer=new MutationObserver(records=>{if(records.some(record=>!dialog.contains(record.target)&&record.target!==dialog))schedule();});
    state.observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','open']});
    if(window.ResizeObserver){state.resize=new ResizeObserver(schedule);state.resize.observe(nodes.coach);}
    dialog.showModal();
  }
  function box(element,x,y,width,height){Object.assign(element.style,{left:x+'px',top:y+'px',width:Math.max(0,width)+'px',height:Math.max(0,height)+'px'});}
  function position(){
    frame=0;const state=active;if(!state?.dialog.open||!state.lesson)return;
    sidebar(state.lesson.menu);
    const target=find(state.lesson.target)||find(state.lesson.fallback)||find('.panel.active h1')||find('.sidebar-logo');
    if(state.target!==target){if(state.resize&&state.target)state.resize.unobserve(state.target);state.target=target;if(state.resize&&target)state.resize.observe(target);}
    const w=innerWidth,h=innerHeight,pad=12,gap=14,rect=target?.getBoundingClientRect();
    const left=rect?Math.max(0,Math.min(w,rect.left-5)):w/2,right=rect?Math.max(0,Math.min(w,rect.right+5)):w/2;
    const top=rect?Math.max(0,Math.min(h,rect.top-5)):h/2,bottom=rect?Math.max(0,Math.min(h,rect.bottom+5)):h/2;
    const [shadeTop,shadeLeft,shadeRight,shadeBottom]=state.nodes.shades;
    box(shadeTop,0,0,w,top);box(shadeBottom,0,bottom,w,h-bottom);box(shadeLeft,0,top,left,bottom-top);box(shadeRight,right,top,w-right,bottom-top);
    box(state.nodes.ring,left,top,right-left,bottom-top);state.nodes.ring.hidden=!target||right<=left||bottom<=top;
    const coach=state.nodes.coach,size=coach.getBoundingClientRect(),cw=size.width,ch=size.height;
    let x=Math.max(pad,Math.min(w-cw-pad,(left+right-cw)/2)),y;
    if(w>700&&right+gap+cw<=w-pad){x=right+gap;y=Math.max(pad,Math.min(h-ch-pad,(top+bottom-ch)/2));}
    else if(w>700&&left-gap-cw>=pad){x=left-gap-cw;y=Math.max(pad,Math.min(h-ch-pad,(top+bottom-ch)/2));}
    else if(bottom+gap+ch<=h-pad)y=bottom+gap;
    else if(top-gap-ch>=pad)y=top-gap-ch;
    else y=(top+bottom)/2>h/2?pad:Math.max(pad,h-ch-pad);
    coach.style.left=x+'px';coach.style.top=Math.max(pad,Math.min(h-ch-pad,y))+'px';
  }
  function schedule(){if(active&&!frame)frame=requestAnimationFrame(position);}
  async function go(index){
    const state=active;if(!state||index<0||index>=state.lessons.length)return;
    state.sequence++;const sequence=state.sequence;state.index=index;state.lesson=state.lessons[index];state.loading=true;stopSpeech(state);
    soundStatus(state,'idle');if(!state.muted)state.audio?.prepare(state.lesson.audioId);
    const lesson=state.lesson,nodes=state.nodes;
    nodes.title.textContent=lesson.title;nodes.text.textContent=lesson.text;nodes.example.textContent=lesson.example;
    nodes.progress.textContent=state.topic.label+' · Passo '+(index+1)+' de '+state.lessons.length;
    nodes.back.disabled=true;nodes.next.disabled=true;nodes.next.textContent='Preparando…';nodes.hint.hidden=true;nodes.coach.querySelector('.iago-tour-body').scrollTop=0;
    if(lesson.panel&&!document.querySelector('#panel-'+lesson.panel+'.active'))window.showPanel(lesson.panel);
    sidebar(lesson.menu);schedule();
    let target=null;
    for(let tries=0;tries<20;tries++){
      if(active!==state||sequence!==state.sequence)return;
      target=find(lesson.target);if(target)break;await pause(100);
    }
    if(active!==state||sequence!==state.sequence)return;
    const missing=!target;target=target||find(lesson.fallback)||find('.panel.active h1')||find('.sidebar-logo');
    target?.scrollIntoView({block:!lesson.menu&&innerWidth<=700?'start':'center',inline:'nearest',behavior:'instant'});
    if(target&&!lesson.menu&&innerWidth<=700)window.scrollBy(0,-96);
    if(matchMedia('(max-width:900px)').matches){for(let tries=0;tries<8;tries++){const bounds=$('sidebar')?.getBoundingClientRect();if(!bounds||(lesson.menu?bounds.left>=-1:bounds.right<=1))break;await pause(50);if(active!==state||sequence!==state.sequence)return;}}
    if(missing&&lesson.missing){nodes.hint.textContent=lesson.missing;nodes.hint.hidden=false;}
    nodes.next.textContent=index===state.lessons.length-1?'Concluir':'Próximo';
    nodes.live.textContent=nodes.progress.textContent+'. '+lesson.title+'. '+lesson.text+' Exemplo: '+lesson.example;
    await new Promise(resolve=>requestAnimationFrame(resolve));if(active!==state||sequence!==state.sequence)return;
    position();state.loading=false;nodes.back.disabled=index===0;nodes.next.disabled=false;nodes.next.focus({preventScroll:true});speak();
  }
  function finish({completed=false,notify=true,restore=true}={}){
    const state=active;if(!state)return;active=null;state.sequence++;state.audio?.close();state.observer?.disconnect();state.resize?.disconnect();if(frame)cancelAnimationFrame(frame);frame=0;
    if(state.dialog.open)state.dialog.close();state.dialog.remove();document.documentElement.classList.remove('iago-tour-running');
    const sameOwner=(typeof getStoredAuth!=='function'?'':getStoredAuth()?.email||'')===state.owner;
    if(restore&&sameOwner&&!gateVisible()){
      if(state.originalPanel&&document.getElementById('panel-'+state.originalPanel))window.showPanel(state.originalPanel);
      sidebar(state.sidebarOpen);const nav=document.querySelector('#sidebar .nav');if(nav)nav.scrollTop=state.navScroll;window.scrollTo(state.scrollX,state.scrollY);
    }
    if(notify&&sameOwner&&!gateVisible())document.dispatchEvent(new CustomEvent('vammo:iago-training-finished',{detail:{topic:state.topic.id,label:state.topic.label,completed}}));
  }
  function start(topicId){
    if(active)return {ok:false,message:'Conclua ou feche o tour atual para começar outro tema.'};
    if(gateVisible()||typeof window.showPanel!=='function')return {ok:false,message:'Entre no sistema para iniciar o treinamento.'};
    const openDialog=[...document.querySelectorAll('dialog[open],.modal-ov,.lock-popup-ov')].find(visible);
    if(openDialog)return {ok:false,message:'Conclua ou feche a janela aberta antes de começar o tour. O formulário permanece como está.'};
    const topic=window.VammoIagoLessons?.topics.find(item=>item.id===topicId),lessons=window.VammoIagoLessons?.steps(topicId,selector=>!!find(selector))||[];
    if(!topic||!lessons.length)return {ok:false,message:'Este tema não está disponível para o seu perfil agora.'};
    let muted=false;try{muted=localStorage.getItem('vammo_iago_tour_muted')==='true';}catch(_){}
    const state={topic,lessons,index:0,sequence:0,loading:false,muted,owner:typeof getStoredAuth==='function'?getStoredAuth()?.email||'':'',originalPanel:document.querySelector('.panel.active')?.id.replace(/^panel-/,''),sidebarOpen:$('sidebar')?.classList.contains('open'),navScroll:document.querySelector('#sidebar .nav')?.scrollTop||0,scrollX:window.scrollX,scrollY:window.scrollY};
    active=state;create(state);state.audio=window.VammoIagoAudio?.create({onStatus:status=>soundStatus(state,status)});if(!muted)state.audio?.unlock();go(0);return {ok:true};
  }
  window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,true);window.visualViewport?.addEventListener('resize',schedule);
  document.addEventListener('transitionend',event=>{if(event.target.id==='sidebar')schedule();});
  document.addEventListener('vammo:logout',()=>finish({notify:false,restore:false}));
  window.VammoIagoTour={start,stop:()=>finish({completed:false}),active:()=>active?{topic:active.topic.id,index:active.index,total:active.lessons.length}:null};
})();
