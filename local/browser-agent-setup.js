async (page) => {
  let mode='normal';
  const calls=[];
  const analyzed=new Set(),manualRequests=[],receipts=new Map();
  const settings={batteryLow:20,batteryCritical:5,batteryFreshHours:2,offlineHours:24,inactiveDays:7,longInactiveDays:30,photoWaitHours:24};
  const timestamp=new Date().toISOString();
  const alerts=[
    {id:'loss:fixture',category:'tools',base:'Mooca',entityId:'MC 01',tool:'Alicate de corte',code:'tool_absence',severity:'warning',title:'Investigar ausência: Alicate de corte',detail:'Há um sinal de ausência posterior à última presença visual identificável.',action:'Compare as evidências e confira a ferramenta.',firstSeen:timestamp,lastSeen:timestamp,active:true,reviewStatus:'open',version:1},
    {id:'phone:101:battery',category:'phones',base:'Mooca',entityId:'101',code:'battery',severity:'critical',title:'Bateria baixa no celular 101',detail:'O aparelho informou 3% na última comunicação, há 2 minutos.',action:'Solicitar recarga e conferir a próxima comunicação.',firstSeen:timestamp,lastSeen:timestamp,active:true,reviewStatus:'open',version:1},
    {id:'phone:102:inactive',category:'phones',base:'Mooca',entityId:'102',code:'inactive',severity:'critical',title:'Celular 102 há muito tempo sem comunicação',detail:'Sem comunicação há pelo menos 30 dias. Isso não comprova perda ou desligamento.',action:'Conferir a posse física, carga, rede e agente Headwind.',firstSeen:timestamp,lastSeen:timestamp,active:true,reviewStatus:'open',version:1},
    {id:'private:osasco',category:'phones',base:'Osasco',entityId:'201',code:'owner_conflict',severity:'warning',title:'Conferir cadastro em Osasco',detail:'Cadastro precisa de conferência.',action:'Conferir responsável.',firstSeen:timestamp,lastSeen:timestamp,active:true,reviewStatus:'open',version:1}
  ];
  const config={mode:'manual',enabled:false,visionEnabled:false,keyReady:true,visionReady:true,perClickLimit:2,baseControls:{Mooca:{ncEnabled:true},Osasco:{ncEnabled:true}},budget:{currency:'USD',month:'2026-12',limitMicros:43000000,spentMicros:216000,reservedMicros:633600,remainingMicros:42150400,unconfirmed:0,bases:{Mooca:{spentMicros:216000,reservedMicros:633600},Osasco:{spentMicros:0,reservedMicros:0}}},limits:settings,dailyLimit:10,lookbackDays:90,lastRun:null};
  const catalog=[{cart:'MC 01',base:'Mooca',tools:['Alicate de corte','Combinada 10mm']},{cart:'MC 02',base:'Mooca',tools:['Alicate de corte']},{cart:'OC 01',base:'Osasco',tools:['Alicate de corte']}];
  const photos=prefix=>Object.fromEntries(['sup','inf','elv'].map(slot=>[slot,'https://drive.google.com/uc?id=qa'+prefix+slot+'abcdefghijklmnopqrstuv']));
  const timeline=[
    {recordId:'a',ts:'2026-12-11T11:10:00Z',tipo:'checkin',mechanic:'colaborador.teste@vammo.com',visual:'visible',declared:'ok',photos:photos('before'),analyzed:true,note:'Ferramenta identificável nesta imagem sintética.'},
    {recordId:'b',ts:'2026-12-11T15:20:00Z',tipo:'checkout',mechanic:'colaborador.teste@vammo.com',visual:'uncertain',declared:'ok',photos:photos('blurred'),analyzed:true,note:'Área parcialmente coberta. Não é possível concluir.'},
    {recordId:'c',ts:'2026-12-12T11:30:00Z',tipo:'checkin',mechanic:'outro.teste@vammo.com',visual:'not_visible',declared:'missing',photos:photos('after'),analyzed:true,note:'Área esperada visível e vazia na imagem sintética.'}
  ];
  page.__qaAgentSetMode=value=>{if(value==='reset_manual'){analyzed.clear();manualRequests.length=0;receipts.clear();config.baseControls.Mooca.ncEnabled=true;mode='manual'}else if(value==='nc_disabled'){Object.values(config.baseControls).forEach(control=>control.ncEnabled=false);mode='normal'}else mode=value}; page.__qaAgentGetCalls=()=>calls;
  page.__qaManualRequests=()=>manualRequests;
  await page.exposeFunction('__qaManualRequests',()=>page.__qaManualRequests()).catch(e=>{if(!e.message.includes('already registered'))throw e});
  await page.exposeFunction('__qaAgentMode',value=>page.__qaAgentSetMode(value)).catch(e=>{if(!e.message.includes('already registered'))throw e});
  await page.exposeFunction('__qaAgentCalls',()=>page.__qaAgentGetCalls()).catch(e=>{if(!e.message.includes('already registered'))throw e});
  await page.route('https://api.openai.com/**',route=>route.abort());
  await page.route('https://drive.google.com/**',route=>{
    const absent=route.request().url().includes('after');
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="400" height="280" viewBox="0 0 400 280"><rect width="400" height="280" fill="#e0e8ed"/><rect x="20" y="55" width="360" height="190" rx="9" fill="#324957"/><path d="M60 90V210M130 90V210M200 90V210M270 90V210M340 90V210" stroke="#567483" stroke-width="20"/>'+(absent?'':'<path d="M114 135l-22 60M115 135l25 60" stroke="#dfb957" stroke-width="12"/><circle cx="115" cy="126" r="12" fill="#b9c9d3"/>')+'<path d="M200 95v105M270 95v105" stroke="#b7c5cd" stroke-width="10"/><text x="20" y="29" font-family="sans-serif" fill="#395d74" font-size="16">IMAGEM SINTÉTICA · TESTE</text></svg>';
    return route.fulfill({contentType:'image/svg+xml',body:svg});
  });
  await page.route('https://script.google.com/**',async route=>{
    if(route.request().method()!=='POST')return route.fallback();
    const input=JSON.parse(route.request().postData()); if(!String(input._action).startsWith('agent.'))return route.fallback();
    calls.push(input._action);
    const send=data=>route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
    const base=input.base||'';
    const currentConfig=mode==='gallery_off'||mode==='gallery_empty'?{...config,enabled:false,visionEnabled:false,keyReady:false,visionReady:false}:config;
    if(input._action==='agent.base.settings'){config.baseControls[input.base]={ncEnabled:input.ncEnabled};return send({ok:true,base:input.base,ncEnabled:input.ncEnabled});}
    if(input._action==='agent.list')return send({ok:true,actor:{central:!base,email:'henrique.terceiro@vammo.com',bases:base?[base]:['Mooca','Osasco']},bases:base?[base]:['Mooca','Osasco'],alerts:alerts.filter(a=>!base||a.base===base),catalog:catalog.filter(c=>!base||c.base===base),config:{...currentConfig,visionReady:mode!=='not_configured'&&currentConfig.visionReady},coverage:{records:12,analyzed:8,queued:3,failed:1},serverTime:timestamp,sourceWarnings:0});
    if(input._action==='agent.scan')return send({ok:true,phoneAlerts:3,scannedAt:timestamp});
    if(input._action==='agent.cart'){
      const unlinked={recordId:'unlinked',ts:'2026-09-30T21:55:55Z',tipo:'checkout',mechanic:'pessoa.teste@vammo.com',photos:{}};
      const photoHistory=mode==='gallery_empty'?[]:mode==='gallery_off'?Array.from({length:8},(_,i)=>({...timeline[0],recordId:'gallery-'+i,ts:new Date(Date.UTC(2026,11,18-i,15)).toISOString(),photos:photos('gallery'+i)})):timeline.slice().reverse();
      const coverage={records:photoHistory.length+1,analyzed:mode==='gallery_off'||mode==='gallery_empty'?0:3,recordsWithPhotos:photoHistory.length,recordsWithAllPhotos:photoHistory.length,recordsWithoutPhotos:1,photoCount:photoHistory.length*3};
      const issues=mode==='gallery_off'||mode==='gallery_empty'?[{id:'gap',code:'photo_missing',title:'Registro sem todas as fotos',detail:'0 de 3 fotos vinculadas.',action:'Conferir o registro original.',evidence:unlinked}]:[{id:'nc-fixture',code:'missing',tool:'Alicate de corte',title:'Alicate de corte em falta',detail:'Pendência fictícia deste carrinho.',action:'Conferir as evidências.'}];
      if(mode.startsWith('manual'))coverage.analyzed=analyzed.size;
      const hasNC=!['gallery_off','gallery_empty','no_nc'].includes(mode);
      const analysisPlan={mode:'manual',openNCCount:hasNC?1:0,perClickLimit:2,dailyRemaining:10-manualRequests.length,records:hasNC?timeline.filter(record=>!analyzed.has(record.recordId)).slice(0,2).map(record=>({recordId:record.recordId,sourceHash:'hash-'+record.recordId,ts:record.ts})):[]};
      return send({ok:true,base:input.cart.startsWith('OC')?'Osasco':'Mooca',lookbackDays:90,ncWarning:'',config:currentConfig,analysisPlan,dossier:{cart:input.cart,coverage,photoHistory,issues,reports:[{cart:input.cart,tool:'Alicate de corte',status:'possible_interval',explanation:'Janela para investigar. Não determina o instante da perda nem responsabilidade pessoal.',interval:{from:timeline[0].ts,to:timeline[2].ts,lastVisibleRecordId:'a',firstSignalRecordId:'c',signal:'visual_not_visible',gaps:1},timeline}]}});
    }
    if(input._action==='agent.cart.analyze'||input._action==='agent.cart.status'){
      let receipt=receipts.get(input.operationId);
      if(input._action==='agent.cart.analyze'&&!receipt){receipt={operationId:input.operationId,cart:input.cart,recordId:input.recordId,state:'processing'};receipts.set(input.operationId,receipt);manualRequests.push({...receipt});if(mode==='manual_late')await new Promise(resolve=>setTimeout(resolve,800));}
      if(!receipt)return send({ok:false,error:{code:'NOT_FOUND',message:'Solicitação não encontrada.'}});
      if(mode==='manual_unconfirmed')receipt.state='unconfirmed';else if(mode!=='manual_pending'){receipt.state='complete';analyzed.add(receipt.recordId);}
      return send({ok:true,request:{...receipt,dailyRemaining:10-manualRequests.length}});
    }
    if(input._action==='agent.investigate')return send({ok:true,report:{cart:input.cart,tool:input.tool,status:mode==='no_start'?'no_start_bound':'possible_interval',explanation:'Janela para investigar entre a última presença visual identificável e o primeiro sinal posterior de ausência. Não determina o instante da perda nem responsabilidade pessoal.',interval:{from:mode==='no_start'?null:timeline[0].ts,to:timeline[2].ts,lastVisibleRecordId:mode==='no_start'?null:'a',firstSignalRecordId:'c',signal:'visual_not_visible',gaps:1},timeline},coverage:{records:3,analyzed:3,lookbackDays:90}});
    if(input._action==='agent.queue')return send({ok:true,queued:2,config:{...config,visionReady:mode!=='not_configured'}});
    if(input._action==='agent.review'){
      if(mode==='stale')return send({ok:false,error:{code:'STALE_ALERT',message:'Este alerta mudou. Atualize a central antes de salvar a conferência.'}});
      Object.assign(alerts.find(a=>a.id===input.alertId),{note:input.note,reviewStatus:input.reviewStatus,version:2,actorEmail:'henrique.terceiro@vammo.com'});return send({ok:true});
    }
    if(input._action==='agent.settings'){Object.assign(config,{enabled:input.enabled,visionEnabled:input.visionEnabled,limits:input.limits,dailyLimit:input.dailyLimit});return send({ok:true,config})}
    return send({ok:false,error:{code:'INVALID_ACTION',message:'Ação fictícia indisponível'}});
  });
  return {mock:'Agent data, photos and API requests are isolated; no production inference or device changes.'};
}
