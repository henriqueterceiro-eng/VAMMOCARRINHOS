async(page)=>{
  let mode='leader',chatCalls=[];const ncs=[{base:'Mooca',carrinho:'MC 01',ferramenta:'Alicate de corte',motivo:'faltando',ts:'2026-12-12T11:30:00Z'},{base:'Mooca',carrinho:'MC 02',ferramenta:'Soquete 10mm',motivo:'faltando',ts:'2026-12-12T12:30:00Z'},{base:'Osasco',carrinho:'OC 01',ferramenta:'PRIVATE BASE',motivo:'faltando',ts:'2026-12-12T13:30:00Z'}];
  page.__qaChatSetMode=value=>{mode=value;chatCalls=[]};await page.exposeFunction('__qaChatMode',value=>page.__qaChatSetMode(value));await page.exposeFunction('__qaChatCalls',()=>chatCalls);
  await page.route('https://script.google.com/**',async route=>{
    if(route.request().method()!=='POST')return route.fallback();const input=JSON.parse(route.request().postData());if(input._action!=='agent.chat')return route.fallback();
    chatCalls.push(input);const send=data=>route.fulfill({contentType:'application/json',body:JSON.stringify(data)}),actor={email:'henrique.terceiro@vammo.com',central:mode==='central',bases:mode==='central'?['Mooca','Osasco']:['Mooca']},choice=input.choice||{},text=String(input.message||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    let intent=choice.intent||(/celular|celulares|aparelho/.test(text)?'phones':/investig|perdeu|ferramenta/.test(text)?'investigate':/\bncs?\b/.test(text)?'ncs':'help'),base=choice.base||input.base||(actor.bases.length===1?actor.bases[0]:'');
    const respond=reply=>send({ok:true,actor,reply:{base,checkedAt:'2026-12-23T12:00:00Z',context:{intent,base},...reply}});
    if(base&&!actor.bases.includes(base))return send({ok:false,error:{code:'FORBIDDEN',message:'Base fora do acesso.'}});
    if(intent==='help')return respond({kind:'help',text:'Sou o IAgo. Posso mostrar as NCs, conferir celulares e investigar ferramentas.',suggestions:[{label:'Mostre as NCs da minha base',choice:{intent:'ncs'}},{label:'Investigue os celulares da minha base',choice:{intent:'phones'}}]});
    if(!base)return respond({kind:'choose_base',text:'Qual base você quer consultar?',suggestions:actor.bases.map(base=>({label:base,choice:{intent,base}}))});
    if(intent==='ncs'){if(mode==='late')await new Promise(resolve=>setTimeout(resolve,450));return respond({kind:'ncs',text:'Encontrei '+ncs.filter(nc=>nc.base===base).length+' NC(s) aberta(s) em '+base+'.',ncs:ncs.filter(nc=>nc.base===base)});}
    if(intent==='phones')return respond({kind:'phones',text:'Conferi 3 aparelhos de '+base+'. Encontrei 1 alerta.',alerts:[{entityId:'101',title:'Sem comunicação recente',detail:'Última comunicação há 2 horas.',action:'Conferir carga e rede.'}],note:'Sem comunicação não comprova perda.'});
    const tool=choice.tool||(/alicate/.test(text)?'Alicate de corte':''),cart=choice.cart||'MC 01';
    if(!tool)return respond({kind:'choose_nc',text:'Qual NC você quer investigar?',ncs:ncs.filter(nc=>nc.base===base)});
    const done=page.__qaManualRequests().length>=2,enabled=mode==='active';
    return respond({kind:'investigation',text:done?'A última presença visual anterior à NC foi em 11/12/2026 às 08h10. O primeiro sinal posterior de ausência foi em 12/12/2026 às 08h30. Esse é o intervalo possível para investigar.':enabled?'Vou conferir as fotos anteriores à NC.':'A análise de novas fotos está desativada nesta base. A gestão central pode liberá-la.',nc:ncs[0],report:{status:done?'possible_interval':'no_start_bound',interval:done?{from:'2026-12-11T11:10:00Z',to:'2026-12-12T11:30:00Z'}:null},context:{intent:'investigate',base,cart,tool},canAnalyze:enabled&&!done,taskRequested:input.run===true,plannedRecords:2,evidence:[],searchDirection:'before_nc'});
  });
  return{mock:'Scoped operational chat, no real messages or inference.'};
}
