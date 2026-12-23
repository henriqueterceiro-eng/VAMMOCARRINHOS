/* Paid inference is reachable only through an authenticated, explicit request.
 * No timer, discovery job or page refresh executes this module. */
var AGENT_MANUAL_PER_CLICK = 2;
function agentManualBudget_(cfg) {
  var day=Utilities.formatDate(new Date(),'America/Sao_Paulo','yyyy-MM-dd'),usage;
  try { usage=JSON.parse(P_().getProperty('AGENT_DAILY_USAGE')||'null'); }
  catch (_) { PhonesDomain.fail('AGENT_USAGE_INVALID','O controle de uso precisa de conferência antes de enviar fotos à IA.'); }
  var attempts=usage?.day===day?usage.attempts:0;
  if(!Number.isSafeInteger(attempts)||attempts<0)PhonesDomain.fail('AGENT_USAGE_INVALID','O controle de uso precisa de conferência.');
  return {day:day,attempts:attempts,remaining:Math.max(0,(Number(cfg.dailyLimit)||10)-attempts)};
}
function agentManualPlan_(records,facts,ncs,cfg,base) {
  var enabled=iagoNcEnabled_(base),budget=agentManualBudget_(cfg),chosen=enabled&&ncs.length?AgentDomain.investigationCandidates(records,facts,ncs,Math.min(AGENT_MANUAL_PER_CLICK,budget.remaining)):[];
  return {mode:'manual',ncEnabled:enabled,openNCCount:ncs.length,perClickLimit:AGENT_MANUAL_PER_CLICK,dailyRemaining:budget.remaining,records:chosen.map(function(r){return {recordId:r.id,sourceHash:r.sourceHash,ts:r.ts};})};
}
function agentManualState_(store,receipt,cfg) {
  var analysis=store.get('Agente_Analises',receipt.analysisKey),matches=analysis&&analysis.recordId===receipt.recordId&&analysis.sourceHash===receipt.sourceHash;
  var state=matches&&['complete','failed'].indexOf(analysis.state)>=0?analysis.state:receipt.state;
  if(state==='processing'&&Date.parse(receipt.createdAt)<Date.now()-10*60000)state='unconfirmed';
  var messages={MONTHLY_BUDGET:'O saldo mensal de US$ 43 do IAgo não cobre a reserva desta análise. Fotos e histórico continuam disponíveis.',AI_BUDGET_INVALID:'O controle financeiro do IAgo precisa de conferência.',AI_PRICE_UNKNOWN:'O modelo precisa de preços conferidos para o orçamento do IAgo.',AI_COST_UNAVAILABLE:'Não foi possível confirmar o tamanho e o custo. Nenhuma inferência foi iniciada.',AI_CONFIGURATION:'A OpenAI recusou a configuração. Confira a chave e o modelo.',AI_RATE_LIMIT:'A OpenAI limitou a análise. Confira a cota e os créditos.',IMAGE_UNAVAILABLE:'As fotos deste registro não puderam ser abertas.',AI_INVALID_RESULT:'A resposta da IA não pôde ser validada.',AI_INCOMPLETE:'A IA retornou uma resposta incompleta.'};
  messages.BASE_NC_DISABLED='As análises de NC foram desativadas nesta base. Nenhuma nova inferência foi iniciada.';
  messages.AI_BASE_SETTINGS_INVALID='As liberações por base do IAgo precisam de conferência.';
  return {ok:true,request:{operationId:receipt.id,cart:receipt.cart,recordId:receipt.recordId,state:state,errorCode:matches?analysis.errorCode||'':'',message:state==='failed'?(messages[analysis?.errorCode]||'A análise não foi concluída. A tentativa contou no limite diário.'):'',dailyRemaining:agentManualBudget_(cfg).remaining}};
}
function agentManualDispatch_(request,actor,records,store,cfg,cart,base) {
  var id=String(request.operationId||'');
  if(!/^[A-Za-z0-9_-]{8,100}$/.test(id))PhonesDomain.fail('INVALID_OPERATION','Identificação da solicitação inválida. Atualize a investigação.');
  var operationKey=actor.email+'|'+id,previous=store.get('Agente_Solicitacoes',operationKey);
  if(previous){
    if(previous.cart!==cart||request._action==='agent.cart.analyze'&&(previous.recordId!==request.recordId||previous.sourceHash!==request.sourceHash))PhonesDomain.fail('IDEMPOTENCY_CONFLICT','Esta solicitação já foi usada com outros dados.');
    return agentManualState_(store,previous,cfg);
  }
  if(request._action==='agent.cart.status')PhonesDomain.fail('NOT_FOUND','Esta solicitação não foi encontrada para sua conta.');
  iagoRequireNc_(base);
  var ncs=agentOpenCartNCs_(cart).filter(function(nc){return AgentDomain.cart(nc.carrinho)===cart;});
  var selectedTool=String(request.tool||'');if(selectedTool)ncs=ncs.filter(function(nc){return nc.ferramenta===selectedTool;});
  if(!ncs.length)PhonesDomain.fail('NO_OPEN_NC','Este carrinho não tem NC aberta. A consulta do histórico continua disponível sem acionar a IA.');
  var record=records.find(function(r){return r.id===request.recordId;});
  if(!record||record.integrityIssue||record.sourceHash!==request.sourceHash||!Object.keys(record.ferramentas||{}).length||!['sup','inf','elv'].some(function(slot){return !!rPhoto(record,slot);}))PhonesDomain.fail('SOURCE_CHANGED','O registro ou suas fotos mudaram. Atualize o histórico antes de acionar a IA.');
  var facts=agentFacts_(records,store,cfg),beforeNC=ncs.some(function(nc){var anchor=AgentDomain.ncAnchor(records,nc);return anchor&&nc.motivo==='faltando'&&record.ferramentas[nc.ferramenta]&&Date.parse(record.ts)<=anchor.at;});
  var candidates=AgentDomain.investigationCandidates(records,facts,ncs,records.length);
  if(!beforeNC||!facts[record.id]&&!candidates.some(function(candidate){return candidate.id===record.id;}))PhonesDomain.fail('OUTSIDE_NC_WINDOW','Este registro não faz parte da busca anterior à NC. Atualize a investigação para conferir os registros elegíveis.');
  function rPhoto(r,slot){return typeof r.fotos?.[slot]==='string'&&r.fotos[slot].trim();}
  agentCheckVisionConfiguration_();
  var analysisKey=agentAnalysisKey_(record,cfg),claimed=agentWithLock_(function(){
    var fresh=agentStore_(),again=fresh.get('Agente_Solicitacoes',operationKey);
    if(again){if(again.cart!==cart||again.recordId!==record.id||again.sourceHash!==record.sourceHash)PhonesDomain.fail('IDEMPOTENCY_CONFLICT','Esta solicitação já foi usada com outros dados.');return {receipt:again,run:false};}
    var saved=fresh.get('Agente_Analises',analysisKey),receipt={id:id,actorEmail:actor.email,cart:cart,base:base,recordId:record.id,sourceHash:record.sourceHash,analysisKey:analysisKey,createdAt:new Date().toISOString(),state:'processing'};
    if(saved?.state==='complete'||saved?.state==='processing'&&saved.leaseUntil>Date.now()){
      receipt.state=saved.state;fresh.put('Agente_Solicitacoes',operationKey,receipt);return {receipt:receipt,run:false};
    }
    iagoRequireNc_(base);
    var budget=agentManualBudget_(cfg);
    if(!budget.remaining)PhonesDomain.fail('DAILY_LIMIT','O limite diário de análises foi atingido. Nenhuma foto nova foi enviada à IA.');
    P_().setProperty('AGENT_DAILY_USAGE',JSON.stringify({day:budget.day,attempts:budget.attempts+1}));
    fresh.put('Agente_Solicitacoes',operationKey,receipt);
    var job={id:analysisKey,recordId:record.id,sourceHash:record.sourceHash,base:base,cart:cart,ts:record.ts,state:'processing',attempts:(saved?.attempts||0)+1,leaseUntil:Date.now()+10*60000,createdAt:receipt.createdAt,manualRequest:id};
    fresh.put('Agente_Analises',analysisKey,job);return {receipt:receipt,job:job,run:true};
  });
  if(claimed.run){
    var reference=records.filter(function(r){return r.carrinho===cart&&!r.integrityIssue&&Date.parse(r.ts)<Date.parse(record.ts)&&['sup','inf','elv'].some(function(slot){return !!rPhoto(r,slot);});}).sort(function(a,b){return Date.parse(a.ts)-Date.parse(b.ts);}).pop()||null,job=claimed.job;
    try { Object.assign(job,agentAnalyze_(record,reference,Object.assign({},cfg,{billingContext:{actorEmail:actor.email,analysisKey:analysisKey,cart:cart,base:base,recordId:record.id}})),{state:'complete',completedAt:new Date().toISOString(),source:record,leaseUntil:null}); }
    catch(error){job.state='failed';job.errorCode=error.code||'AI_UNAVAILABLE';job.leaseUntil=null;}
    agentWithLock_(function(){var fresh=agentStore_();fresh.put('Agente_Analises',analysisKey,job);claimed.receipt.state=job.state;fresh.put('Agente_Solicitacoes',operationKey,claimed.receipt);});
  }
  return agentManualState_(agentStore_(),claimed.receipt,cfg);
}
