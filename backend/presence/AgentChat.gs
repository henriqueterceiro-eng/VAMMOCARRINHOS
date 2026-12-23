/* Operational conversation: bounded queries and verified records. No inference
 * is started by this route; explicit photo actions use the existing NC gate. */
var IagoChat=(function(){
  function fold(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
  function intent(message,context){
    var text=fold(message);
    if(/\b(celular|celulares|aparelho|aparelhos|headwind)\b/.test(text))return 'phones';
    if(/\b(investi[gq]\w*|analis\w*|perd\w*|sumiu|sumiram|onde|quando|busca)\b/.test(text)&&/\b(ncs?|ferr\w*|carrinho|soquete|alicate|chave)\b/.test(text))return 'investigate';
    if(/\b(ncs?|nao conformidades?)\b/.test(text))return 'ncs';
    if(context?.intent==='investigate'&&text&&!/^(oi|ola|ajuda|obrigad\w*)$/.test(text))return 'investigate';
    return 'help';
  }
  function namedBase(message,known){
    var text=' '+fold(message).replace(/sao bernardo(?: do campo)?/g,'sbc')+' ';
    return known.filter(function(base){return text.indexOf(' '+fold(base)+' ')>=0;});
  }
  return {fold:fold,intent:intent,namedBase:namedBase};
})();
function agentChat_(request,actor){
  var message=typeof request.message==='string'?request.message.trim():'';
  if(!message||message.length>1000)PhonesDomain.fail('INVALID_MESSAGE','Escreva um pedido com até 1.000 caracteres.');
  var choice=request.choice&&typeof request.choice==='object'?request.choice:{},context=request.context&&typeof request.context==='object'?request.context:{};
  var allowed=['help','ncs','phones','investigate'],intent=allowed.indexOf(choice.intent)>=0?choice.intent:IagoChat.intent(message,context);
  var known=typeof PHONES_BASES==='undefined'?['Mooca','Osasco','SBC','São Mateus','Campinas']:PHONES_BASES,named=IagoChat.namedBase(message,known);
  if(named.some(function(base){return !PhonesDomain.canSee(actor,base);}))PhonesDomain.fail('FORBIDDEN','Você pode consultar somente as bases do seu acesso.');
  var base=String(choice.base||named.length===1&&named[0]||request.base||'');
  if(base&&actor.bases.indexOf(base)<0)PhonesDomain.fail('FORBIDDEN','Você pode consultar somente as bases do seu acesso.');
  function respond(reply){return {ok:true,actor:{email:actor.email,bases:actor.bases,central:!!actor.central},reply:Object.assign({base:base,context:{intent:intent,base:base},checkedAt:new Date().toISOString()},reply)};}
  if(intent==='help')return respond({kind:'help',text:'Sou o IAgo. Posso mostrar as NCs abertas, conferir os celulares da sua base e investigar o histórico anterior a uma NC.',suggestions:[{label:'Mostre as NCs da minha base',choice:{intent:'ncs'}},{label:'Investigue os celulares da minha base',choice:{intent:'phones'}},{label:'Investigar uma ferramenta',choice:{intent:'investigate'}}]});
  if(!base&&actor.bases.length===1)base=actor.bases[0];
  if(!base||named.length>1)return respond({kind:'choose_base',text:'Qual base você quer consultar?',context:{intent:intent},suggestions:actor.bases.map(function(item){return {label:item,choice:{intent:intent,base:item}};})});
  if(intent==='phones'){
    var phones=agentInvestigatePhones_(actor,base);
    return respond({kind:'phones',text:'Conferi '+phones.devices+' aparelho(s) de '+base+'. Encontrei '+phones.alerts.length+' alerta(s) em '+phones.devicesWithAlerts+' aparelho(s).',alerts:phones.alerts,checkedAt:phones.checkedAt,note:'Conexão, bateria e localização têm horários próprios. Falta de comunicação não comprova perda ou desligamento.'});
  }
  var ncs=agentBaseNCs_(actor,base);
  if(intent==='ncs')return respond({kind:'ncs',text:ncs.length?'Encontrei '+ncs.length+' NC(s) aberta(s) em '+base+'.':'Não há NC aberta em '+base+' no cadastro consultado.',ncs:ncs});
  var followUp=/^(?:continue|continuar|analise|analisar|buscar|busque|ver|veja|mostre)?\s*(?:as |os |mais )?(?:fotos|registros|historico|busca|evidencias)?\s*$/.test(IagoChat.fold(message)),explicitCart=message.match(/\b(MC|OC|SC|SM|CP)\s*0*(\d{1,4})\b/i);
  var cart=String(choice.cart||(explicitCart?AgentDomain.cart(explicitCart[1]+' '+explicitCart[2]):followUp?context.cart||'':'')),tool=String(choice.tool||(followUp?context.tool||'':''));
  if(cart.length>100||tool.length>160)PhonesDomain.fail('INVALID_MESSAGE','Escolha o carrinho e a ferramenta na lista de NCs.');
  var text=IagoChat.fold(message),compact=text.replace(/ /g,''),cartNames=ncs.map(function(nc){return nc.carrinho;}).filter(function(item,i,all){return all.indexOf(item)===i;});
  if(!choice.cart){var mentioned=cartNames.filter(function(item){return compact.indexOf(IagoChat.fold(item).replace(/ /g,''))>=0;});if(mentioned.length===1)cart=mentioned[0];}
  var matches=ncs.filter(function(nc){return !cart||AgentDomain.cart(nc.carrinho)===AgentDomain.cart(cart);});
  if(!choice.tool){var mentionedTools=matches.filter(function(nc){return compact.indexOf(IagoChat.fold(nc.ferramenta).replace(/ /g,''))>=0;});if(mentionedTools.length===1)tool=mentionedTools[0].ferramenta;}
  if(tool)matches=matches.filter(function(nc){return nc.ferramenta===tool;});
  if(matches.length!==1||!tool)return respond({kind:'choose_nc',text:matches.length?'Qual NC você quer investigar? Escolha o carrinho e a ferramenta.':'Não encontrei uma NC aberta dessa ferramenta e carrinho nesta base. Consulte a lista atualizada.',ncs:matches.length?matches:ncs,context:{intent:'investigate',base:base}});
  var nc=matches[0],source=agentSource_(),records=agentScopedRecords_(source,actor,base).filter(function(r){return r.carrinho===nc.carrinho;}),store=agentStore_(),cfg=agentConfig_();
  var facts=agentFacts_(records,store,cfg),report=AgentDomain.investigateNc(records,facts,nc),plan=agentManualPlan_(records,facts,[nc],cfg,base),config=agentPublicConfig_(actor);
  function date(value){return Utilities.formatDate(new Date(value),'America/Sao_Paulo','dd/MM/yyyy HH:mm');}
  var answer=report.status==='possible_interval'?'A última presença visual identificável anterior à NC foi em '+date(report.interval.from)+'. O primeiro sinal posterior de ausência foi em '+date(report.interval.to)+'. Esse é o intervalo possível para investigar.':report.explanation;
  if(report.status==='possible_interval')answer+=' As evidências não determinam o instante exato da perda.';
  if(report.interval?.gaps)answer+=' Há '+report.interval.gaps+' registro(s) inconclusivo(s) entre essas evidências.';
  if(report.seenAgainAfterNcAt)answer+=' A ferramenta aparece novamente em registro posterior à NC; confira se houve reposição. Esse registro não define o início da falta.';
  var enabled=config.baseControls[base]?.ncEnabled===true;
  if(!enabled)answer+=' A análise de novas fotos está desativada nesta base. A gestão central pode liberá-la quando os carrinhos estiverem prontos.';
  else if(!cfg.keyReady)answer+=' A análise de fotos aguarda configuração pela gestão central.';
  else if(config.budget.remainingMicros<=0)answer+=' O orçamento mensal do IAgo está esgotado ou reservado. As evidências salvas continuam disponíveis.';
  else if(!plan.dailyRemaining)answer+=' O limite diário de análises foi atingido. As evidências salvas continuam disponíveis.';
  else if(plan.records.length)answer+=' Posso conferir até '+plan.records.length+' registro(s), começando pelas fotos anteriores à NC.';
  var evidence=[];
  if(report.interval)[report.interval.lastVisibleRecordId,report.interval.firstSignalRecordId].forEach(function(id){var entry=report.timeline.find(function(item){return item.recordId===id;}),observation=facts[id]?.observations?.find(function(item){return item.tool===nc.ferramenta;});if(entry&&!evidence.some(function(item){return item.recordId===id;}))evidence.push({recordId:entry.recordId,ts:entry.ts,photos:entry.photos,visual:entry.visual,slots:observation?.slots||[]});});
  return respond({kind:'investigation',text:answer,nc:nc,report:{status:report.status,interval:report.interval,anchor:report.anchor,gaps:report.interval?.gaps||0},evidence:evidence,context:{intent:'investigate',base:base,cart:nc.carrinho,tool:nc.ferramenta},canAnalyze:enabled&&cfg.keyReady&&plan.records.length>0&&config.budget.remainingMicros>0,taskRequested:request.run===true,plannedRecords:plan.records.length,searchDirection:'before_nc'});
}
