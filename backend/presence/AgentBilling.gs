/* IAgo pilot: all new visual inference passes through this server-side ledger.
 * Values are integer microdollars. Held/uncertain requests keep their reservation;
 * the ledger is never reset by settings, refreshes, retries or a new month.
 * Standard short-context prices checked 2026-12-22; no tools/cache writes. */
var IAGO_MONTHLY_LIMIT_MICROS = 43000000;
var IAGO_MAX_INPUT_TOKENS = 120000;
var IAGO_PRICES = {
  'gpt-6.3-astra': {input:8,output:40},
  'gpt-6.2-sol': {input:2,output:10},
  'gpt-6.1-terra': {input:1,output:5},
  'gpt-6-luna': {input:0.1,output:0.5}
};
function iagoMonth_() { return Utilities.formatDate(new Date(),'America/Sao_Paulo','yyyy-MM-dd').slice(0,7); }
function iagoPrices_(model) {
  var rate=IAGO_PRICES[model];
  if(!rate)PhonesDomain.fail('AI_PRICE_UNKNOWN','O modelo configurado precisa de uma tabela de preços conferida antes de consumir o orçamento do IAgo.');
  return rate;
}
function iagoMicros_(usage,rate) { return Math.ceil(usage.inputTokens*rate.input+usage.outputTokens*rate.output); }
function iagoBudget_(store) {
  var month=iagoMonth_(),spent=0,held=0,unconfirmed=0,bases={},rows=(store||agentStore_()).all('Agente_Consumo');
  Object.keys(rows).forEach(function(key){
    var row=rows[key];
    if(!row||row.currency!=='USD'||!/^\d{4}-\d{2}$/.test(row.month)||!['reserved','unconfirmed','settled'].includes(row.state)||!Number.isSafeInteger(row.reservedMicros)||row.reservedMicros<0||row.state==='settled'&&(!Number.isSafeInteger(row.costMicros)||row.costMicros<0))PhonesDomain.fail('AI_BUDGET_INVALID','O controle financeiro do IAgo precisa de conferência antes de enviar novas análises.');
    if(row.month!==month)return;
    var base=row.base||'Não informada';if(!bases[base])bases[base]={spentMicros:0,reservedMicros:0};
    if(row.state==='settled')bases[base].spentMicros+=row.costMicros;else bases[base].reservedMicros+=row.reservedMicros;
    if(row.state==='settled')spent+=row.costMicros;else{held+=row.reservedMicros;if(row.state==='unconfirmed')unconfirmed++;}
  });
  if(!Number.isSafeInteger(spent)||!Number.isSafeInteger(held))PhonesDomain.fail('AI_BUDGET_INVALID','O controle financeiro do IAgo precisa de conferência.');
  return {currency:'USD',month:month,limitMicros:IAGO_MONTHLY_LIMIT_MICROS,spentMicros:spent,reservedMicros:held,remainingMicros:Math.max(0,IAGO_MONTHLY_LIMIT_MICROS-spent-held),unconfirmed:unconfirmed,bases:bases};
}
function iagoPublicBudget_(actor) {
  var budget=iagoBudget_(),visible={};
  (actor?.bases||[]).forEach(function(base){visible[base]=budget.bases[base]||{spentMicros:0,reservedMicros:0};});
  budget.bases=visible;return budget;
}
function iagoCountInput_(payload) {
  var request={model:payload.model,input:payload.input,instructions:payload.instructions,text:payload.text};
  var response=UrlFetchApp.fetch('https://api.openai.com/v1/responses/input_tokens',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+P_().getProperty('OPENAI_API_KEY')},payload:JSON.stringify(request),muteHttpExceptions:true});
  if(response.getResponseCode()!==200)PhonesDomain.fail('AI_COST_UNAVAILABLE','Não foi possível conferir o tamanho e o custo desta análise. Nenhuma inferência foi iniciada.');
  var result;
  try{result=JSON.parse(response.getContentText());}catch(_){}
  if(!Number.isSafeInteger(result?.input_tokens)||result.input_tokens<1||result.input_tokens>IAGO_MAX_INPUT_TOKENS)PhonesDomain.fail('AI_COST_UNAVAILABLE','O tamanho desta análise não pôde ser confirmado dentro do limite do piloto.');
  return result.input_tokens;
}
function iagoReserve_(payload,cfg,inputTokens) {
  var context=cfg.billingContext,rate=iagoPrices_(payload.model);
  if(!context?.analysisKey||!context.actorEmail||!context.cart||!context.base)PhonesDomain.fail('AI_BUDGET_CONTEXT','A análise precisa partir de uma investigação autorizada.');
  if(!Number.isSafeInteger(payload.max_output_tokens)||payload.max_output_tokens<1||payload.max_output_tokens>12000)PhonesDomain.fail('AI_COST_UNAVAILABLE','O limite de saída desta análise precisa de conferência.');
  var reserved=Math.ceil(iagoMicros_({inputTokens:inputTokens,outputTokens:payload.max_output_tokens},rate)*1.10);
  return agentWithLock_(function(){
    iagoRequireNc_(context.base);
    var store=agentStore_(),budget=iagoBudget_(store);
    if(reserved>budget.remainingMicros)PhonesDomain.fail('MONTHLY_BUDGET','O saldo mensal de US$ 43 do IAgo não cobre a reserva desta análise. Fotos e histórico continuam disponíveis.');
    var row={id:Utilities.getUuid(),currency:'USD',month:budget.month,state:'reserved',reservedMicros:reserved,model:payload.model,rate:rate,inputTokensCounted:inputTokens,maxOutputTokens:payload.max_output_tokens,createdAt:new Date().toISOString(),actorEmail:context.actorEmail,base:context.base,cart:context.cart,recordId:context.recordId,analysisKey:context.analysisKey};
    store.put('Agente_Consumo',row.id,row);
    return row;
  });
}
function iagoSettle_(reservation,result) {
  return agentWithLock_(function(){
    var store=agentStore_(),row=store.get('Agente_Consumo',reservation.id);
    if(!row)PhonesDomain.fail('AI_BUDGET_INVALID','A reserva desta análise não foi localizada.');
    if(row.state==='settled')return row;
    var input=result?.usage?.input_tokens,output=result?.usage?.output_tokens;
    if(Number.isSafeInteger(input)&&input>=0&&Number.isSafeInteger(output)&&output>=0&&input<=IAGO_MAX_INPUT_TOKENS&&output<=row.maxOutputTokens){
      row.usage={inputTokens:input,outputTokens:output};row.costMicros=iagoMicros_(row.usage,row.rate);row.state='settled';
      row.exceededReservation=row.costMicros>row.reservedMicros;
    }else row.state='unconfirmed';
    row.responseId=typeof result?.id==='string'?result.id:'';row.updatedAt=new Date().toISOString();
    store.put('Agente_Consumo',row.id,row);return row;
  });
}
function iagoBillableResponse_(payload,cfg) {
  iagoPrices_(payload.model);
  if(!cfg.billingContext)PhonesDomain.fail('AI_BUDGET_CONTEXT','A análise precisa partir de uma investigação autorizada.');
  iagoRequireNc_(cfg.billingContext.base);
  payload.service_tier='default';
  var inputTokens=iagoCountInput_(payload),reservation=iagoReserve_(payload,cfg,inputTokens),response,result;
  try{
    response=UrlFetchApp.fetch('https://api.openai.com/v1/responses',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+P_().getProperty('OPENAI_API_KEY'),'X-Client-Request-Id':reservation.id},payload:JSON.stringify(payload),muteHttpExceptions:true});
    try{result=JSON.parse(response.getContentText());}catch(_){}
  }catch(error){
    // A timeout does not establish whether the provider consumed tokens.
    try{iagoSettle_(reservation,null);}catch(_){}
    throw error;
  }
  iagoSettle_(reservation,result);
  return response;
}
