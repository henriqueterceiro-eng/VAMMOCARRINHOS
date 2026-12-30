/* Included only in the isolated demo build. Never loaded by the official app. */
(function () {
  'use strict';
  window.VAMMO_NC_FLOW=true;
  const prefix='vammo_demo_v1:',nativeLocal=window.localStorage,nativeSession=window.sessionStorage;
  const root=new URL('.',location.href),stateKey=prefix+'server',calls=[];
  function storage(native) {
    const keys=()=>Array.from({length:native.length},(_,i)=>native.key(i)).filter(key=>key?.startsWith(prefix)).map(key=>key.slice(prefix.length));
    const api={getItem:key=>native.getItem(prefix+key),setItem:(key,value)=>native.setItem(prefix+key,String(value)),removeItem:key=>native.removeItem(prefix+key),clear:()=>keys().forEach(key=>native.removeItem(prefix+key)),key:i=>keys()[i]??null};
    Object.defineProperty(api,'length',{get:()=>keys().length});return api;
  }
  Object.defineProperty(window,'localStorage',{value:storage(nativeLocal)});
  Object.defineProperty(window,'sessionStorage',{value:storage(nativeSession)});
  const openDatabase=indexedDB.open.bind(indexedDB),deleteDatabase=indexedDB.deleteDatabase.bind(indexedDB);
  indexedDB.open=(name,version)=>version===undefined?openDatabase(prefix+name):openDatabase(prefix+name,version);
  indexedDB.deleteDatabase=name=>deleteDatabase(prefix+name);
  const load=()=>JSON.parse(nativeLocal.getItem(stateKey)||'null')||makeDemoData(root);
  const save=state=>nativeLocal.setItem(stateKey,JSON.stringify(state));
  if(!nativeLocal.getItem(stateKey))save(makeDemoData(root));
  let state=load();
  if((state.version||1)<2){
    const next=makeDemoData(root),extra=next.carts.filter(c=>c.base==='Mooca'&&!state.carts.some(saved=>saved.nome===c.nome));
    const names=new Set(extra.map(c=>c.nome));state.carts.push(...extra);
    next.records.filter(r=>names.has(r.carrinho)&&!state.records.some(saved=>saved.id===r.id)).forEach(r=>{state.records.push(r);state.facts[r.id]=next.facts[r.id]});
    state.records.sort((a,b)=>Date.parse(b.ts)-Date.parse(a.ts));state.profiles.cartList=state.carts;state.version=2;save(state);
    const cached=JSON.parse(localStorage.getItem('vammo_carts')||'[]');extra.forEach(c=>{if(!cached.some(saved=>saved.nome===c.nome))cached.push(c)});localStorage.setItem('vammo_carts',JSON.stringify(cached));
  }
  if(state.config.mode!=='manual'){Object.assign(state.config,{mode:'manual',enabled:false,visionEnabled:false,visionReady:true,keyReady:true,perClickLimit:2,dailyLimit:10,demo:true});state.queued=0;save(state);}
  if(!localStorage.getItem('vammo_demo_seeded')){
    const seed={vammo_carts:state.carts,vammo_registros:state.records,vammo_colab_emails:state.people.map(p=>p.email),vammo_supervisor_emails:{Mooca:['lider.demo@vammo.com']},vammo_supervisores:[{nome:'Líder de demonstração',email:'lider.demo@vammo.com',base:'Mooca'}],vammo_estoque:state.estoque,vammo_precos:state.precos,vammo_perfis_cache:state.profiles};
    Object.entries(seed).forEach(([key,value])=>localStorage.setItem(key,JSON.stringify(value)));
    ['vammo_carts_seeded_v4','vammo_carts_seeded_v5_sm','vammo_carts_seeded_v6_cp','vammo_demo_seeded'].forEach(key=>localStorage.setItem(key,'1'));
  }
  function refreshAlerts(){
    state=load();
    const devices=state.devices.map(raw=>PhonesDomain.view(raw,state.links[raw.id]));
    const phoneAlerts=AgentDomain.phoneAlerts(devices,state.people,Date.now(),state.config.limits);
    state.alerts=AgentDomain.mergeAlerts(state.alerts,phoneAlerts,new Date().toISOString(),'phones',()=>true);
    const report=AgentDomain.investigate(state.records,state.facts,'MC 03','Alicate de corte');
    state.alerts=AgentDomain.mergeAlerts(state.alerts,[{id:'demo-tool-loss',category:'tools',base:'Mooca',entityId:'MC 03',tool:'Alicate de corte',recordId:'DEMO-SINAL',code:'tool_absence',severity:'warning',title:'Investigar ausência: Alicate de corte',detail:'Cenário fictício de comparação de fotos do MC 03.',action:'Compare as evidências simuladas e registre uma conferência.',interval:report.interval,evidenceKey:'seed'}],new Date().toISOString(),'tools',()=>true);
    state.config.lastRun.at=new Date().toISOString();save(state);
  }
  if(!Object.keys(state.alerts).length)refreshAlerts();
  function actor(input){
    let profile;try{profile=JSON.parse(decodeURIComponent(escape(atob(input.credential.split('.')[1]))))}catch(_){throw Object.assign(new Error('Entre com uma conta de demonstração.'),{code:'AUTH_REQUIRED'})}
    const central=profile.email==='gestor.demo@vammo.com',person=state.people.find(p=>p.email===profile.email&&p.active),mechanic=String(input._action).startsWith('ncFlow.')&&person&&!central&&profile.email!=='lider.demo@vammo.com';
    const bases=central?['Mooca','Osasco','SBC','São Mateus','Campinas']:profile.email==='lider.demo@vammo.com'?['Mooca']:mechanic?[person.base]:[];
    if(!bases.length)throw Object.assign(new Error('Esta conta de demonstração não tem acesso de liderança.'),{code:'FORBIDDEN'});
    return {sub:profile.sub,email:profile.email,central,bases,role:mechanic?'mechanic':'leader'};
  }
  function phoneApp(){
    return PhonesDomain.create({bases:['Mooca','Osasco','SBC','São Mateus','Campinas'],now:()=>new Date().toISOString(),hash:value=>{let h=2166136261;for(const c of value)h=Math.imul(h^c.charCodeAt(0),16777619);return String(h>>>0)},directory:()=>state.people,
      repository:{records:()=>state.links,record:id=>state.links[id],operation:id=>state.operations[id],pendingForDevice:id=>Object.values(state.operations).find(op=>op.deviceId===id&&op.state==='pending'),history:id=>Object.values(state.operations).filter(op=>op.deviceId===id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),saveRecord:record=>{state.links[record.deviceId]=record;save(state)},saveOperation:op=>{state.operations[op.id]=JSON.parse(JSON.stringify(op));save(state)},lock:work=>work()},
      gateway:{list:()=>state.devices,get:id=>state.devices.find(d=>d.id===id),setDescription:(id,description)=>{state.devices.find(d=>d.id===id).description=description;save(state);if(localStorage.getItem('demo-fail-headwind')==='true')throw new Error('Falha de rede simulada após aceitar a alteração')},invalidate(){}}
    });
  }
  function privateRequest(input){
    state=load();const user=actor(input),base=input.base||'';
    if(base&&!(input._action==='phones.list'?PhonesDomain.canView:PhonesDomain.canSee)(user,base))throw Object.assign(new Error('Equipe não autorizada nesta conta fictícia.'),{code:'FORBIDDEN'});
    if(String(input._action).startsWith('ncFlow.')){
      const ncs=state.ncs.map(n=>({...n,base:state.carts.find(c=>AgentDomain.cart(c.nome)===AgentDomain.cart(n.carrinho))?.base||AgentDomain.base(n.carrinho)}));
      if(!state.ncFlow)state.ncFlow=NcStockDomain.create(state.estoque,ncs);state.ncFlow.ncs=ncs;
      const recipients=user.role==='mechanic'?[]:state.people.filter(person=>person.active&&(user.central||!person.base||user.bases.includes(person.base)));
      if(input._action==='ncFlow.inbox'){
        if(user.role!=='mechanic')throw Object.assign(new Error('Entre como o mecânico destinatário.'),{code:'FORBIDDEN'});
        const deliveries=Object.values(state.ncFlow.orders).filter(order=>order.status==='delivered'&&order.requesterEmail===user.email);
        return {ok:true,email:user.email,deliveries,count:deliveries.length};
      }
      if(input._action==='ncFlow.execute'){
        if(input.command.kind==='deliverForNC')user.deliveryRecipient=recipients.find(person=>person.email===input.command.toEmail);
        const transaction=NcStockDomain.execute(state.ncFlow,user,input.command,Date.now());state.ncFlow=transaction.state;state.estoque=transaction.state.inventory;state.ncs=transaction.state.ncs;save(state);
        return {ok:true,result:transaction.result,replayed:transaction.replayed,recipients,...NcStockDomain.read(state.ncFlow,user)};
      }
      if(input._action==='ncFlow.operation'){const receipt=state.ncFlow.operations[user.email+'|'+input.operationId];return {ok:true,confirmed:!!receipt,result:receipt?.result,recipients,...NcStockDomain.read(state.ncFlow,user)};}
      save(state);return {ok:true,recipients,...NcStockDomain.read(state.ncFlow,user)};
    }
    const app=phoneApp();
    if(input._action==='phones.list'){
      // Como o servidor (phonesReadOnlyDevices_): o líder também vê, só leitura, os celulares das outras bases.
      const mine=app.list(user),own=new Set(mine.map(d=>d.deviceId));
      const others=user.central?[]:app.list({central:true,bases:PhonesDomain.BASES||user.bases}).filter(d=>!own.has(d.deviceId)&&PhonesDomain.canView(user,d.base)&&!PhonesDomain.canSee(user,d.base)).map(d=>{const v={...d};['lat','lon','locTs','locFonte','pending','lifecyclePending','offboarding','publicIp'].forEach(k=>delete v[k]);v.readOnly=true;return v;});
      const devices=mine.concat(others).filter(d=>!base||d.base===base);
      // Os mesmos alertas do IAgo por aparelho, como o servidor (phonesCardAlerts_): o card mostra o pior.
      const cardAlerts=AgentDomain.phoneAlertsByDevice(app.list({central:true,bases:PhonesDomain.BASES||user.bases}),state.people,Date.now(),state.config.limits);
      devices.forEach(d=>{d.alerts=cardAlerts[d.deviceId]||[];if(d.readOnly)return;const pending=Object.values(state.operations).find(op=>op.deviceId===d.deviceId&&op.state==='pending');if(pending)d.pending={id:pending.id,actorEmail:pending.actorEmail,canReconcile:user.central||pending.actorSub===user.sub}});
      return {ok:true,devices,people:state.people.filter(p=>!base||!p.base||p.base===base),actor:user,bases:user.bases,allBases:['Mooca','Osasco','SBC','São Mateus','Campinas'],serverTime:new Date().toISOString(),locationCacheSeconds:300};
    }
    if(input._action==='phones.history')return {ok:true,history:app.history(user,input.deviceId)};
    // "IAgo, me ajuda": a mesma regra do servidor (PhonesInvestigate.gs) sobre os registros fictícios.
    if(input._action==='phones.investigate'){
      const scoped=app.viewDevice(user,input.deviceId),regs=state.records.map(r=>({ts:r.ts,tipo:r.tipo,carrinho:r.carrinho,mecanico:r.mecanico,imei:r.aparelho?.imei||'',aparelho:r.aparelho?.numero||''}));
      return {ok:true,...PhonesInvestigate.analyze({device:scoped.device,regs,devices:app.list({central:true,bases:PhonesDomain.BASES||user.bases}),people:state.people,canSee:b=>PhonesDomain.canView(user,b),now:Date.now(),days:30})};
    }
    if(input._action==='phones.location')return {ok:true,device:app.scopeDevice(user,input.deviceId).device};
    if(input._action==='phones.transfer'||input._action==='phones.reconcile'){
      const result=input._action==='phones.transfer'?app.transfer(user,input):app.reconcile(user,input.operationId);save(state);return {ok:true,...result};
    }
    const scoped=state.records.filter(r=>PhonesDomain.canSee(user,AgentDomain.base(r.carrinho))&&(!base||AgentDomain.base(r.carrinho)===base));
    if(input._action==='agent.list')return {ok:true,actor:user,bases:user.bases,alerts:Object.values(state.alerts).filter(a=>PhonesDomain.canSee(user,a.base)&&(!base||a.base===base)),catalog:state.carts.filter(c=>PhonesDomain.canSee(user,c.base)&&(!base||c.base===base)).map(c=>({cart:c.nome,base:c.base,tools:DEMO_TOOLS.flatMap(category=>category.items)})),config:state.config,coverage:{records:scoped.length,analyzed:scoped.filter(r=>state.facts[r.id]).length,queued:state.queued||0,failed:0},sourceWarnings:0,serverTime:new Date().toISOString()};
    if(input._action==='agent.scan'){refreshAlerts();return {ok:true,phoneAlerts:Object.values(state.alerts).filter(a=>a.category==='phones'&&PhonesDomain.canSee(user,a.base)).length}};
    if(['agent.queue','agent.cart.queue'].includes(input._action))throw Object.assign(new Error('Use o botão de IA nas NCs do carrinho.'),{code:'MANUAL_ONLY'});
    if(['agent.cart','agent.cart.analyze','agent.cart.status'].includes(input._action)){
      const target=AgentDomain.cart(input.cart),cart=state.carts.find(c=>AgentDomain.cart(c.nome)===target&&PhonesDomain.canSee(user,c.base)&&(!base||c.base===base));
      if(!cart)throw Object.assign(new Error('Carrinho fora da equipe autorizada.'),{code:'NOT_FOUND'});
      const records=scoped.filter(r=>AgentDomain.cart(r.carrinho)===target),ncs=state.ncs.filter(n=>AgentDomain.cart(n.carrinho)===target),remaining=()=>Math.max(0,state.config.dailyLimit-(state.manualUsage||0));
      if(input._action!=='agent.cart'){
        state.manualRequests=state.manualRequests||{};const key=user.email+'|'+input.operationId;
        let receipt=state.manualRequests[key];
        if(!receipt&&input._action==='agent.cart.status')throw Object.assign(new Error('Solicitação não encontrada.'),{code:'NOT_FOUND'});
        if(!receipt){
          if(!ncs.length)throw Object.assign(new Error('Não há NC aberta.'),{code:'NO_OPEN_NC'});
          if(!remaining())throw Object.assign(new Error('Limite diário atingido.'),{code:'DAILY_LIMIT'});
          const record=records.find(r=>r.id===input.recordId);if(!record)throw Object.assign(new Error('Registro não encontrado.'),{code:'NOT_FOUND'});
          if(!state.facts[record.id]){state.manualUsage=(state.manualUsage||0)+1;state.facts[record.id]={images:['sup','inf','elv'].map(slot=>({slot})),observations:Object.keys(record.ferramentas).map(tool=>({tool,state:record.ferramentas[tool].status==='ok'?'visible':'not_visible',confidence:.95,slots:['sup'],note:'Observação simulada para demonstração.'}))};}
          receipt={operationId:input.operationId,cart:target,recordId:record.id,state:'complete'};state.manualRequests[key]=receipt;save(state);
        }
        return {ok:true,request:{...receipt,dailyRemaining:remaining()}};
      }
      const selected=ncs.length?AgentDomain.investigationCandidates(records,state.facts,ncs,Math.min(2,remaining())):[];
      return {ok:true,dossier:AgentDomain.investigateCart(records,state.facts,target,ncs,Object.values(state.alerts)),analysisPlan:{mode:'manual',openNCCount:ncs.length,perClickLimit:2,dailyRemaining:remaining(),records:selected.map(record=>({recordId:record.id,sourceHash:record.sourceHash||record.id,ts:record.ts}))},base:cart.base,ncWarning:'',lookbackDays:90,config:state.config};
    }
    if(input._action==='agent.investigate'||input._action==='agent.queue'){
      const records=scoped.filter(r=>r.carrinho===AgentDomain.cart(input.cart));if(!records.length)throw Object.assign(new Error('Carrinho fora da equipe autorizada.'),{code:'FORBIDDEN'});
      if(input._action==='agent.queue'){state.queued=2;save(state);setTimeout(()=>{state=load();state.queued=0;save(state)},1800);return {ok:true,queued:2,config:state.config}}
      return {ok:true,report:AgentDomain.investigate(records,state.facts,input.cart,input.tool),coverage:{records:records.length,analyzed:records.filter(r=>state.facts[r.id]).length,lookbackDays:90},sourceWarnings:0};
    }
    if(input._action==='agent.review'){
      const alert=state.alerts[input.alertId];if(!alert||!PhonesDomain.canSee(user,alert.base))throw Object.assign(new Error('Alerta fora da sua equipe.'),{code:'FORBIDDEN'});
      if(alert.version!==input.expectedVersion)throw Object.assign(new Error('Este alerta mudou. Atualize a central.'),{code:'STALE_ALERT'});
      Object.assign(alert,{reviewStatus:input.reviewStatus,note:input.note,actorEmail:user.email,version:alert.version+1});state.reviews.push({alertId:alert.id,note:input.note,actor:user.email,at:new Date().toISOString()});save(state);return {ok:true,alert};
    }
    if(input._action==='agent.settings'){
      if(!user.central)throw Object.assign(new Error('Somente o gestor de demonstração altera os limites.'),{code:'FORBIDDEN'});
      state.config.limits=AgentDomain.settings(input.limits);Object.assign(state.config,{mode:'manual',enabled:false,visionEnabled:false,visionReady:true,dailyLimit:input.dailyLimit});save(state);return {ok:true,config:state.config};
    }
    throw Object.assign(new Error('Ação ainda não disponível nesta demonstração.'),{code:'DEMO_ACTION_UNAVAILABLE'});
  }
  function addRecord(data){
    state=load();const existing=state.records.find(r=>r.id===data.id);if(existing)return existing;
    const record={...data,ts:data.ts||new Date().toISOString(),fotos:Object.fromEntries(['sup','inf','elv'].map(slot=>[slot,new URL('demo-images/before.svg',root).href]))};
    state.records.unshift(record);Object.entries(record.ferramentas||{}).forEach(([tool,value])=>{if(value.status==='nao_ok'&&!state.ncs.some(n=>n.carrinho===record.carrinho&&n.ferramenta===tool))state.ncs.push({id:'NC-'+record.id+'-'+tool,recId:record.id,carrinho:record.carrinho,ferramenta:tool,motivo:value.motivo,mecanico:record.mecanico,ts:record.ts})});save(state);return record;
  }
  function publicRequest(input){
    state=load();const action=input.action||input._action||'';
    if(['reporNC','undoReporNC','estoqueAdjust','estoqueSet','resetNCs','limparNCs'].includes(action))throw Object.assign(new Error('Use a solicitação com aceite do colaborador ou a conferência de saldo. O atalho antigo foi bloqueado nesta demo.'),{code:'RECEIPT_REQUIRED'});
    if(action==='ping')return {ok:true};
    if(action==='sync')return {success:true,records:state.records};
    if(action==='registrosRange')return {ok:true,regs:state.records};
    if(action==='cartsGet')return {ok:true,carts:state.carts};
    if(action==='colabGet')return {ok:true,emails:state.people};
    if(action==='acessosGet')return {ok:true,acessos:{Mooca:['lider.demo@vammo.com']}};
    if(action==='allOpenNCs'||action==='openNCs')return {ok:true,ncs:state.ncs.filter(n=>action==='allOpenNCs'||AgentDomain.cart(n.carrinho)===AgentDomain.cart(input.cart))};
    if(action==='cartstatus'){const record=state.records.find(r=>AgentDomain.cart(r.carrinho)===AgentDomain.cart(input.cart));return {ok:true,status:record?.tipo==='checkin'?'occupied':'free',mecanico:record?.mecanico||'',ts:record?.ts||'',last:record}}
    if(action==='perfisGet')return {ok:true,config:state.profiles};
    if(action==='perfisSet'){state.profiles=input.config;save(state);return {ok:true}}
    if(action==='devices')return {ok:true,devices:phoneApp().list({central:true,bases:[]}).map(d=>({...d,email:d.ownerEmail}))};
    if(action==='osStatus')return {ok:true,os:Object.fromEntries(state.people.slice(0,6).filter((p,i)=>i%2===0).map((p,i)=>[p.email,{placa:'DEMO0'+(i+1),since:new Date(Date.now()-35*60000).toISOString()}]))};
    if(action==='tempoReparoGet')return {ok:true,placas:{DEMO01:{min:65,pecas:8},DEMO02:{min:30,pecas:3}}};
    if(action==='flagsIotGet'||action==='iotFlagsGet')return {ok:true,flags:{}};
    if(action==='estoqueGet')return {ok:true,estoque:state.estoque};
    if(action==='precosGet')return {ok:true,precos:state.precos};
    if(action==='logsGet')return {ok:true,logs:state.logs};
    if(action==='logAdd'){state.logs.unshift({...input,ts:new Date().toISOString()});save(state);return {ok:true}}
    if(action==='manualGrantsGet'||action==='manualQrGet')return {ok:true,grants:state.grants,carts:state.grants,enabled:false};
    if(action==='manualQrSet'){if(!state.grants.includes(input.cart))state.grants.push(input.cart);save(state);return {ok:true,carts:state.grants}}
    if(action==='manualQrConsume'){state.grants=state.grants.filter(c=>c!==input.cart);save(state);return {ok:true,carts:state.grants}}
    if(action==='manualGrantAdd'){if(!state.grants.includes(input.cart))state.grants.push(input.cart);save(state);return {ok:true}}
    if(action==='manualGrantConsume'){state.grants=state.grants.filter(c=>c!==input.cart);save(state);return {ok:true}}
    if(action==='salvar'||action==='save'||action==='checkin'||action==='checkout'||input.id&&input.carrinho){addRecord(input);return {ok:true,success:true}}
    if(action==='cartsAdd'||action==='cartAdd'){if(!state.carts.some(c=>c.nome===input.nome))state.carts.push({nome:input.nome||input.cart,base:input.base});save(state);return {ok:true}}
    if(action==='colabAdd'){if(!state.people.some(p=>p.email===input.email))state.people.push({email:input.email,name:input.nome||'Colaborador de demonstração',base:input.base||'Mooca',active:true});save(state);return {ok:true}}
    const empty={ok:true,success:true,records:[],ncs:[],logs:[],baixas:[],estornos:[],resolvidas:[],grants:state.grants,supervisores:{Mooca:['lider.demo@vammo.com']},config:state.profiles,estoque:state.estoque,precos:state.precos};
    if(/Get$|^get|Status$|status$|^rhid|^gameStart/i.test(action))return empty;
    return {ok:false,error:'Ação não simulada neste pacote: '+action};
  }
  function handle(input){
    calls.push({action:input._action||input.action||'salvar',at:new Date().toISOString()});
    try{return /^(phones|agent|ncFlow)\./.test(input._action||'')?privateRequest(input):publicRequest(input)}catch(error){return {ok:false,error:{code:error.code||'DEMO_ERROR',message:error.message}}}
  }
  const nativeFetch=window.fetch.bind(window);
  window.fetch=async function(resource,options={}){
    const url=new URL(typeof resource==='string'?resource:resource.url,location.href);
    if(url.hostname==='offline.vammo.invalid'){
      const input=options.method?.toUpperCase()==='POST'?JSON.parse(options.body||'{}'):Object.fromEntries(url.searchParams);
      return new Response(JSON.stringify(handle(input)),{status:200,headers:{'Content-Type':'application/json'}});
    }
    if(url.origin!==location.origin)throw new Error('Conexão externa bloqueada na demonstração offline.');
    return nativeFetch(resource,options);
  };
  const append=Node.prototype.appendChild,insert=Node.prototype.insertBefore;
  function jsonp(node){
    if(node?.tagName!=='SCRIPT'||!node.src)return false;const url=new URL(node.src,location.href);if(url.origin===location.origin)return false;
    queueMicrotask(()=>{const input=Object.fromEntries(url.searchParams),callback=input.callback||input.cb;if(url.hostname==='offline.vammo.invalid'&&callback&&typeof window[callback]==='function')window[callback](handle(input));else node.dispatchEvent(new Event('error'))});return true;
  }
  Node.prototype.appendChild=function(node){return jsonp(node)?node:append.call(this,node)};
  Node.prototype.insertBefore=function(node,before){return jsonp(node)?node:insert.call(this,node,before)};
  const xhrOpen=XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open=function(method,url,...args){if(new URL(url,location.href).origin!==location.origin)throw new Error('Conexão externa bloqueada na demonstração.');return xhrOpen.call(this,method,url,...args)};
  navigator.sendBeacon=()=>false;
  let loginCallback=null;
  function demoProfile(){const mechanic=location.pathname.endsWith('checkin.html'),leader=new URLSearchParams(location.search).get('role')==='supervisor';return mechanic?{email:'pedro.demo@vammo.com',name:'Pedro (demonstração)'}:leader?{email:'lider.demo@vammo.com',name:'Líder (demonstração)'}:{email:'gestor.demo@vammo.com',name:'Gestor (demonstração)'}}
  try{const saved=JSON.parse(localStorage.getItem('vammo_auth')||'null');if(saved&&saved.email!==demoProfile().email){localStorage.removeItem('vammo_auth');sessionStorage.removeItem('vammo_phones_credential')}}catch(_){}
  window.google={accounts:{id:{initialize(options){loginCallback=options.callback},renderButton(container){const profile=demoProfile(),button=document.createElement('button');button.type='button';button.className='demo-login-button';button.textContent='Entrar na demonstração';button.onclick=()=>{const payload={...profile,sub:'demo-'+profile.email,exp:Math.floor(Date.now()/1000)+3600,hd:'vammo.com',email_verified:true};loginCallback?.({credential:'demo.'+btoa(unescape(encodeURIComponent(JSON.stringify(payload))))+'.offline'})};container.replaceChildren(button)},prompt(){},disableAutoSelect(){}}}};
  document.addEventListener('click',event=>{const link=event.target.closest('a[href]');if(link){const url=new URL(link.href,location.href);if(!['blob:','data:'].includes(url.protocol)&&url.origin!==location.origin){event.preventDefault();alert('Este link externo não faz parte da demonstração offline.')}}},true);
  const openWindow=window.open.bind(window);window.open=(url,...args)=>{if(url&&url!=='about:blank'&&new URL(url,location.href).origin!==location.origin){alert('Link externo bloqueado na demonstração offline.');return null}return openWindow(url,...args)};
  document.addEventListener('DOMContentLoaded',()=>{
    document.body.classList.add('demo-mode');
    const banner=document.createElement('aside');banner.className='demo-banner';banner.innerHTML='<strong>Demonstração offline</strong><span>Dados fictícios · Login, Headwind e IA simulados</span><a href="index.html">Início / roteiros</a><button type="button" id="demo-reset">Reiniciar dados</button>';document.body.prepend(banner);
    new ResizeObserver(()=>document.documentElement.style.setProperty('--demo-banner-height',banner.getBoundingClientRect().height+'px')).observe(banner);
    document.getElementById('demo-reset').onclick=async()=>{if(!confirm('Reiniciar somente os dados fictícios desta demonstração?'))return;localStorage.clear();sessionStorage.clear();if(indexedDB.databases){for(const db of await indexedDB.databases())if(db.name?.startsWith(prefix))deleteDatabase(db.name)}location.assign(new URL('index.html',root).href)};
    if('serviceWorker'in navigator)navigator.serviceWorker.register(new URL('sw.js',root)).then(()=>navigator.serviceWorker.ready).then(()=>document.body.dataset.demoOfflineReady='true').catch(()=>{});
  });
  window.VammoDemo={getState:()=>load(),calls,reset:()=>{localStorage.clear();sessionStorage.clear();location.reload()},root:root.href};
})();
