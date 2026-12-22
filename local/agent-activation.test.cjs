const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let passed=0;
const test=(name,work)=>{work();passed++;console.log('PASS',name)};
function fixture({key='fixture-secret-not-real',status=200,body,central=true,networkError=false}={}){
  const ctx=vm.createContext({console}),props=new Map(key?[['OPENAI_API_KEY',key]]:[]),requests=[],audit=[],triggers=[];
  for(const name of ['PhonesDomain','AgentDomain','AgentStorage','AgentVision','AgentApi'])vm.runInContext(fs.readFileSync('backend/presence/'+name+'.gs','utf8'),ctx);
  ctx.P_=()=>({getProperty:name=>props.get(name),setProperty:(name,value)=>props.set(name,value)});
  ctx.phonesActor_=()=>({central,email:'gestor@example.invalid',bases:['Mooca']});
  ctx.agentWithLock_=work=>work();ctx.agentStore_=()=>({put:(tab,id,value)=>audit.push(value)});ctx.Utilities={getUuid:()=>String(audit.length+1)};
  ctx.UrlFetchApp={fetch:(url,options)=>{requests.push({url,options});if(networkError)throw new Error('network failed');return{getResponseCode:()=>status,getContentText:()=>body===undefined?JSON.stringify({id:'gpt-6.3-astra'}):body}}};
  ctx.ScriptApp={getProjectTriggers:()=>triggers,newTrigger:handler=>({timeBased:()=>({everyMinutes:minutes=>({create:()=>{const trigger={getHandlerFunction:()=>handler};assert.equal(minutes,15);triggers.push(trigger);return trigger}})})}),deleteTrigger:trigger=>triggers.splice(triggers.indexOf(trigger),1)};
  const activate=extra=>ctx.agentDispatch_({_action:'agent.settings',credential:'fake-test-token',limits:{},enabled:true,visionEnabled:true,dailyLimit:40,...extra});
  return{ctx,props,requests,audit,triggers,activate};
}
test('a valid key and model activate one trigger with a 40-record daily limit',()=>{const f=fixture(),r=f.activate();assert.equal(r.ok,true);assert.equal(r.config.enabled,true);assert.equal(r.config.visionEnabled,true);assert.equal(r.config.dailyLimit,40);assert.equal(f.triggers.length,1);assert.equal(f.requests[0].options.method,'get');assert.equal(f.requests[0].url,'https://api.openai.com/v1/models/gpt-6.3-astra');assert.equal(f.requests[0].options.payload,undefined)});
test('the key stays out of API responses and audit records',()=>{const f=fixture(),r=f.activate();assert.ok(!JSON.stringify({r,audit:f.audit}).includes('fixture-secret-not-real'));assert.equal(f.requests[0].options.headers.Authorization,'Bearer fixture-secret-not-real')});
for(const [name,options,code]of[
  ['missing key',{key:''},'AI_NOT_CONFIGURED'],
  ['blank key',{key:'   '},'AI_NOT_CONFIGURED'],
  ['rejected key',{status:401},'AI_CONFIGURATION'],
  ['forbidden model',{status:403},'AI_CONFIGURATION'],
  ['unknown model',{status:404},'AI_CONFIGURATION'],
  ['provider limit',{status:429},'AI_RATE_LIMIT'],
  ['provider outage',{status:503},'AI_UNAVAILABLE'],
  ['network outage',{networkError:true},'AI_UNAVAILABLE'],
  ['invalid JSON',{body:'not json'},'AI_CONFIGURATION'],
  ['different model',{body:'{"id":"other-model"}'},'AI_CONFIGURATION']
])test(name+' cannot activate or modify settings',()=>{const f=fixture(options),before=JSON.stringify([...f.props]),r=f.activate();assert.equal(r.ok,false);assert.equal(r.error.code,code);assert.equal(JSON.stringify([...f.props]),before);assert.equal(f.triggers.length,0);assert.equal(f.audit.length,0)});
test('a forged central role cannot probe the key or activate the agent',()=>{const f=fixture({central:false}),r=f.activate({central:true});assert.equal(r.error.code,'FORBIDDEN');assert.equal(f.requests.length,0);assert.equal(f.triggers.length,0)});
test('phone-only monitoring does not need an OpenAI key',()=>{const f=fixture({key:''}),r=f.activate({visionEnabled:false});assert.equal(r.ok,true);assert.equal(f.requests.length,0);assert.equal(f.triggers.length,1)});
test('a rejected key does not stop an administrator from disabling monitoring',()=>{const f=fixture({status:401}),r=f.activate({enabled:false});assert.equal(r.ok,true);assert.equal(r.config.enabled,false);assert.equal(f.requests.length,0)});
test('saving twice does not install a duplicate scheduled trigger',()=>{const f=fixture();assert.equal(f.activate().ok,true);assert.equal(f.activate().ok,true);assert.equal(f.triggers.length,1)});
test('enabling previously configured visual monitoring also verifies the model',()=>{const f=fixture({status:401});f.props.set('AGENT_VISION_ENABLED','true');const r=f.activate({visionEnabled:undefined});assert.equal(r.error.code,'AI_CONFIGURATION');assert.equal(f.triggers.length,0)});
console.log(passed+' agent activation checks passed.');
