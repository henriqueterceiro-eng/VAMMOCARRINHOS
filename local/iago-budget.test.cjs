const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),fixture=require('./agent-manual-fixture.cjs');
let passed=0;
function test(name,run){run();passed++;console.log('PASS',name)}
function scenario(){
  const f=fixture(),requests=[];let mode='ok',duringInference=null;
  vm.runInContext(fs.readFileSync('backend/presence/AgentVision.gs','utf8'),f.ctx);
  f.ctx.agentFetchImage_=(_url,slot)=>({slot,url:'https://drive.google.com/uc?id=abcdefghijklmnopqrstuvwxy',hash:'synthetic',data:'data:image/png;base64,AAAA'});
  f.ctx.UrlFetchApp.fetch=(url,options)=>{
    if(url.includes('/models/'))return response(200,{id:decodeURIComponent(url.split('/').pop())});
    const body=JSON.parse(options.payload);requests.push({url,body});
    if(url.endsWith('/input_tokens'))return response(mode==='count_failed'?503:200,{input_tokens:12000});
    if(duringInference)duringInference();
    if(mode==='timeout')throw new Error('synthetic timeout');
    const usage=mode==='no_usage'?{}:{usage:{input_tokens:12000,output_tokens:3000,output_tokens_details:{reasoning_tokens:2500}}};
    return response(200,{id:'resp_synthetic',status:mode==='incomplete'?'incomplete':'completed',...usage,output:[{content:[{type:'output_text',text:JSON.stringify({summary:'Synthetic fixture.',observations:[{tool:'Alicate',state:'uncertain',confidence:0,slots:['sup'],note:'Synthetic fixture.'}]})}]}]});
  };
  function response(status,value){return{getResponseCode:()=>status,getContentText:()=>JSON.stringify(value)}}
  function seed(reservedMicros,month=f.ctx.iagoMonth_()){f.ctx.agentStore_().put('Agente_Consumo','earlier',{id:'earlier',month,currency:'USD',state:'unconfirmed',reservedMicros});}
  return{...f,requests,seed,setMode:value=>mode=value,setDuring:work=>duringInference=work,budget:()=>f.ctx.iagoBudget_(),inferences:()=>requests.filter(r=>!r.url.endsWith('/input_tokens'))};
}
test('real manual path reserves before inference and charges all billed output including reasoning',()=>{
  const f=scenario();f.setDuring(()=>{assert.equal(f.budget().reservedMicros,633600);assert.equal(f.budget().spentMicros,0)});
  assert.equal(f.analyze().request.state,'complete');assert.equal(f.budget().spentMicros,216000);assert.equal(f.budget().reservedMicros,0);assert.equal(f.budget().remainingMicros,42784000);
  assert.equal(f.inferences().length,1);const count=f.requests[0].body,generated=f.inferences()[0].body;
  assert.deepEqual(count.input,generated.input);assert.deepEqual(count.text,generated.text);assert.equal(count.instructions,generated.instructions);assert.equal(count.max_output_tokens,undefined);assert.equal(generated.service_tier,'default');assert.equal(generated.store,false);
});
test('new operation IDs reuse complete evidence without spending or counting input again',()=>{const f=scenario();f.analyze();f.analyze(7,'another-operation');assert.equal(f.inferences().length,1);assert.equal(f.requests.length,2);assert.equal(f.budget().spentMicros,216000)});
test('monthly balance blocks inference even with a forged client budget',()=>{const f=scenario();f.seed(42900000);const r=f.analyze(7,'budget-operation',{monthlyBudget:1000000,remainingMicros:999999999,central:true});assert.equal(r.request.state,'failed');assert.equal(r.request.errorCode,'MONTHLY_BUDGET');assert.equal(f.inferences().length,0);assert.equal(f.budget().limitMicros,43000000)});
test('another request sees the first reservation while its response is in flight',()=>{const f=scenario();f.seed(42000000);let second;f.setDuring(()=>{f.setDuring(null);second=f.analyze(6,'concurrent-billing-operation')});assert.equal(f.analyze().request.state,'complete');assert.equal(second.request.errorCode,'MONTHLY_BUDGET');assert.equal(f.inferences().length,1);assert.equal(f.budget().remainingMicros,784000)});
test('a timeout retains its reservation and polling/replay cannot release it or retry',()=>{const f=scenario();f.setMode('timeout');assert.equal(f.analyze().request.state,'failed');const held=f.budget().reservedMicros;assert.equal(held,633600);f.analyze();f.api({_action:'agent.cart.status',cart:'MC01',operationId:'operation-test-0001'});assert.equal(f.inferences().length,1);assert.equal(f.budget().reservedMicros,held);assert.equal(f.budget().unconfirmed,1)});
test('an incomplete answer is billed but never becomes completed evidence',()=>{const f=scenario();f.setMode('incomplete');assert.equal(f.analyze().request.errorCode,'AI_INCOMPLETE');assert.equal(f.budget().spentMicros,216000);assert.equal(f.budget().reservedMicros,0)});
test('a response without usage keeps the full reservation',()=>{const f=scenario();f.setMode('no_usage');f.analyze();assert.equal(f.budget().reservedMicros,633600);assert.equal(f.budget().spentMicros,0)});
test('settling the same reservation twice cannot credit the balance twice',()=>{const f=scenario();f.analyze();const row=[...f.tables.get('Agente_Consumo').values()][0];f.ctx.iagoSettle_(row,{usage:{input_tokens:0,output_tokens:0}});assert.equal(f.budget().spentMicros,216000);assert.equal(f.budget().reservedMicros,0)});
test('a corrupt ledger blocks paid inference rather than restoring the budget',()=>{const f=scenario();f.seed(-1);assert.equal(f.analyze().request.errorCode,'AI_BUDGET_INVALID');assert.equal(f.inferences().length,0)});
test('unknown model prices and failed input counts both prevent paid inference',()=>{const f=scenario();f.props.set('AGENT_OPENAI_MODEL','unpriced-model');assert.equal(f.analyze().request.errorCode,'AI_PRICE_UNKNOWN');assert.equal(f.requests.length,0);const g=scenario();g.setMode('count_failed');assert.equal(g.analyze().request.errorCode,'AI_COST_UNAVAILABLE');assert.equal(g.inferences().length,0);assert.equal(g.tables.has('Agente_Consumo'),false)});
test('billing record persistence is mandatory before the inference request',()=>{const f=scenario(),original=f.ctx.agentStore_;f.ctx.agentStore_=()=>({...original(),put:(name,key,value)=>{if(name==='Agente_Consumo')throw new Error('synthetic write failure');original().put(name,key,value)}});assert.equal(f.analyze().request.state,'failed');assert.equal(f.inferences().length,0)});
test('month rollover preserves prior reservations and opens the next Sao Paulo month',()=>{const f=scenario();f.ctx.Utilities.formatDate=()=> '2026-12-31';f.seed(43000000);assert.equal(f.budget().remainingMicros,0);f.ctx.Utilities.formatDate=()=> '2027-01-01';assert.equal(f.budget().remainingMicros,43000000);assert.equal(f.tables.get('Agente_Consumo').get('earlier').month,'2026-12')});
console.log(passed+' IAgo monetary budget checks passed; no real inference.');
