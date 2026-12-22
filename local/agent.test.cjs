const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const ctx = vm.createContext({ console });
for (const file of ['PhonesDomain', 'AgentDomain', 'AgentStorage', 'AgentControls', 'AgentBilling', 'AgentVision', 'AgentManual', 'AgentApi']) vm.runInContext(fs.readFileSync('backend/presence/' + file + '.gs', 'utf8'), ctx);
const domain = ctx.AgentDomain, now = Date.parse('2026-12-14T18:00:00Z');
let count = 0;
function check(name, run) { run(); count++; console.log('PASS', name); }
const person = { email:'pessoa@vammo.com', base:'Mooca', active:true };
const phone = { deviceId:'101', base:'Mooca', ownerEmail:person.email, responsibilityStatus:'assigned', lastUpdate:now-60000, battery:80, serial:'S-101', imei:'123456789010101', syncStatus:'confirmed' };
function alerts(changes, people = [person], cfg) { return domain.phoneAlerts([{ ...phone, ...changes }], people, now, cfg); }
const has = (values, code) => values.some(item => item.code === code);
check('healthy phone does not generate a battery or inactivity alert', () => assert.equal(alerts({}).length, 0));
check('fresh low battery is separated from stale low battery', () => { assert.ok(has(alerts({ battery:10 }), 'battery')); const stale = alerts({ battery:10, lastUpdate:now-2*86400000 }); assert.ok(has(stale,'battery_before_offline')); assert.ok(!has(stale,'battery')); });
check('zero percent is an observed charge, not a claim of shutdown', () => { const a=alerts({ battery:0 }).find(a=>a.code==='battery'); assert.equal(a.severity,'critical'); assert.ok(!a.title.includes('desligado')); });
check('phone without a timestamp is never described as inactive for 30 days', () => { const a=alerts({ lastUpdate:0 }); assert.ok(has(a,'never_seen')); assert.ok(!has(a,'inactive')); });
check('future clock cannot produce a recent battery alert', () => { const a=alerts({ lastUpdate:now+3600000, battery:0 }); assert.ok(has(a,'clock_invalid')); assert.ok(!has(a,'battery')); });
check('prolonged inactivity escalates without declaring the device lost', () => { const a=alerts({ lastUpdate:now-31*86400000 }).find(a=>a.code==='inactive'); assert.equal(a.severity,'critical'); assert.ok(a.detail.includes('não comprova perda')); });
check('configured limits affect inactivity checks', () => { const a=alerts({ lastUpdate:now-5*3600000 },[person], { offlineHours:4 }); assert.ok(has(a,'offline')); });
check('invalid battery values do not become low-battery facts', () => { for(const battery of [null,NaN,-1,101,'0']) assert.ok(!has(alerts({ battery }),'battery')); });
check('available spare phone need not have an assigned owner', () => assert.ok(!has(alerts({ ownerEmail:'', responsibilityStatus:'available' }),'owner_missing')));
check('inactive and unknown owners are flagged for a directory check', () => { assert.ok(has(alerts({},[]),'owner_directory')); assert.ok(has(alerts({},[{...person,active:false}]),'owner_directory')); });
check('formal team and employee team mismatch is visible', () => assert.ok(has(alerts({},[{...person,base:'Osasco'}]),'team_conflict')));
check('duplicate hardware is detected without disclosing the other team', () => { const a=domain.phoneAlerts([phone,{...phone,deviceId:'202',base:'Osasco',ownerEmail:'another@vammo.com'}],[person],now); const item=a.find(a=>a.entityId==='101'&&a.code==='duplicate_hardware'); assert.ok(item); assert.ok(!JSON.stringify(item).includes('another@')); assert.ok(!JSON.stringify(item).includes('202')); });
check('placeholder serials and IMEIs do not create duplicate hardware alerts', () => { const p={...phone,serial:'unknown',imei:'000000000000000'}; const a=domain.phoneAlerts([p,{...p,deviceId:'102'}],[person],now); assert.ok(!has(a,'duplicate_hardware')); });

const tool='Alicate de corte';
function record(id, hour, status='ok', extra={}) { return {id,ts:`2026-12-10T${hour}:00:00Z`,tipo:hour==='08'?'checkin':'checkout',carrinho:'MC 01',base:'Mooca',mecanico:'teste@vammo.com',ferramentas:{[tool]:{status,motivo:status==='nao_ok'?'faltando':null}},fotos:{sup:'https://drive.google.com/uc?id=abcdefghijklmnopqrstuvwxy'},...extra}; }
function fact(state, confidence=.95, slots=['sup']) { return {images:[{slot:'sup'}],observations:[{tool,state,confidence,slots,note:'Observação de teste'}]}; }
check('loss interval comes from the last observed presence and first later signal', () => { const r=[record('a','08'),record('b','10'),record('c','12','nao_ok')], f={a:fact('visible'),b:fact('uncertain'),c:fact('not_visible')}; const result=domain.investigate(r,f,'MC01',tool); assert.equal(result.interval.from,r[0].ts); assert.equal(result.interval.to,r[2].ts); assert.equal(result.status,'possible_interval'); assert.equal(result.interval.gaps,1); });
check('unclear images alone never determine a loss interval', () => { const r=[record('a','08'),record('b','10')]; assert.equal(domain.investigate(r,{a:fact('visible'),b:fact('uncertain')},'MC 01',tool).status,'insufficient_evidence'); });
check('a checklist report is explicitly distinct from visual absence', () => { const result=domain.investigate([record('a','08'),record('b','10','nao_ok')],{a:fact('visible')},'MC01',tool); assert.equal(result.interval.signal,'declared_missing'); assert.equal(result.timeline[1].visual,'uncertain'); });
check('a report without earlier presence cannot invent a start date', () => { const result=domain.investigate([record('b','10','nao_ok')],{},'MC01',tool); assert.equal(result.interval.from,null); assert.equal(result.status,'no_start_bound'); });
check('low confidence and nonexistent photo references cannot establish visual facts', () => { assert.equal(domain.observation(fact('visible',.5),tool),'uncertain'); assert.equal(domain.observation(fact('not_visible',.99,['elv']),tool),'uncertain'); });
check('another cart cannot bound the loss date', () => { const a=record('a','08','ok',{carrinho:'OC 01'}), b=record('b','10','nao_ok'); const r=domain.investigate([a,b],{a:fact('visible')},'MC01',tool); assert.equal(r.interval.from,null); });
check('a later presence closes an investigation episode without assigning blame', () => { const r=domain.investigate([record('a','08'),record('b','10','nao_ok'),record('c','12')],{a:fact('visible'),c:fact('visible')},'MC01',tool); assert.equal(r.status,'seen_again'); assert.ok(r.interval.seenAgainAt); assert.ok(!('responsibleForLoss' in r)); });
check('contradictory source metadata is a gap rather than a date boundary', () => { const r=domain.investigate([record('a','08','ok',{integrityIssue:true}),record('b','10','nao_ok')],{a:fact('visible')},'MC01',tool); assert.equal(r.interval.from,null); assert.equal(r.timeline[0].visual,'uncertain'); });
check('different loss episodes retain their own first absence', () => { const r=[record('a','08'),record('b','09','nao_ok'),record('c','10'),record('d','11','nao_ok')]; const result=domain.investigate(r,{a:fact('visible'),c:fact('visible')},'MC01',tool); assert.equal(result.episodes.length,2); assert.equal(result.interval.firstSignalRecordId,'d'); });
check('an inherited old NC cannot start a new loss after visual reappearance', () => { const r=[record('a','08'),record('b','10','nao_ok',{ferramentas:{[tool]:{status:'nao_ok',motivo:'faltando',_persistent:true}}})]; const result=domain.investigate(r,{a:fact('visible')},'MC01',tool); assert.equal(result.interval,null); });

const incoming={id:'p1',category:'phones',entityId:'101',base:'Mooca',code:'battery',severity:'warning',evidenceKey:'same'};
check('repeated alerts preserve a leader acknowledgement', () => { const previous={p1:{...incoming,firstSeen:'before',active:true,reviewStatus:'checked',version:2}}; const result=domain.mergeAlerts(previous,[incoming],'now','phones',()=>true); assert.equal(result.p1.reviewStatus,'checked'); assert.equal(result.p1.firstSeen,'before'); });
check('escalated and recurring conditions reopen an alert', () => { for(const changed of [{severity:'critical'},{active:false}]) { const previous={p1:{...incoming,active:true,reviewStatus:'checked',version:2,...changed}}; const result=domain.mergeAlerts(previous,[incoming],'now','phones',()=>true); assert.equal(result.p1.reviewStatus,'open'); } });
check('a team scan cannot clear alerts from another team or tools', () => { const prior={p1:{...incoming,base:'Osasco',active:true,version:1},t1:{...incoming,id:'t1',category:'tools',active:true,version:1}}; const result=domain.mergeAlerts(prior,[],'now','phones',base=>base==='Mooca'); assert.equal(result.p1.active,true); assert.equal(result.t1.active,true); });

ctx.phonesHash_=v=>crypto.createHash('sha256').update(v).digest('hex');
const properties=new Map([['OPENAI_API_KEY','test-key']]);
ctx.P_=()=>({ getProperty:key=>properties.get(key), setProperty:(k,v)=>properties.set(k,v), deleteProperty:k=>properties.delete(k) });
ctx.Utilities={formatDate:()=>new Date().toISOString().slice(0,10),DigestAlgorithm:{SHA_256:'sha256'}, computeDigest:(alg,value)=>[...crypto.createHash(alg).update(Buffer.from(value)).digest()], base64Encode:bytes=>Buffer.from(bytes).toString('base64') };
const url='https://drive.google.com/uc?id=abcdefghijklmnopqrstuvwxyz123456';
check('only published Drive photos can be downloaded by the worker', () => { assert.ok(ctx.agentPhotoId_(url)); for(const value of ['https://internal.example/private','http://127.0.0.1/a','https://drive.google.com.evil.invalid/uc?id=abc','data:image/jpeg;base64,AAA']) assert.equal(ctx.agentPhotoId_(value),''); });
let payload, modelResponse={summary:'Observação',observations:[{tool,state:'visible',confidence:.95,slots:['sup'],note:'Ferramenta identificável'}]}, completed=true;
ctx.UrlFetchApp={fetch:(address,options)=>{
  if(address.startsWith('https://drive.usercontent.google.com/')) return {getResponseCode:()=>200,getAllHeaders:()=>({'Content-Type':'image/jpeg'}),getBlob:()=>({getContentType:()=> 'image/jpeg'}),getContent:()=>[255,216,255,0]};
  assert.equal(address,'https://api.openai.com/v1/responses'); payload=JSON.parse(options.payload);
  return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({status:completed?'completed':'incomplete',output:[{content:[{type:'output_text',text:JSON.stringify(modelResponse)}]}],usage:{input_tokens:100,output_tokens:20}})};
}};
// This suite isolates evidence validation; iago-budget.test.cjs exercises the
// real authenticated path, input count, ledger and provider transport together.
ctx.iagoBillableResponse_=body=>ctx.UrlFetchApp.fetch('https://api.openai.com/v1/responses',{payload:JSON.stringify(body)});
const visualRecord={...record('a','08'),fotos:{sup:url,inf:'',elv:''}};
check('vision uses structured observations, server-side credentials and nonstored requests',()=>{ const result=ctx.agentAnalyze_(visualRecord,null,{model:'fixture-model'}); assert.equal(payload.store,false); assert.equal(payload.text.format.strict,true); assert.ok(payload.instructions.includes('Não identifique pessoas')); assert.equal(result.observations[0].state,'visible'); assert.ok(!JSON.stringify(payload).includes('test-key')); assert.equal(result.images[0].data,undefined); });
check('model output with a tool outside the supplied checklist is rejected',()=>{ modelResponse.observations[0].tool='Ferramenta inventada'; assert.throws(()=>ctx.agentAnalyze_(visualRecord,null,{model:'fixture'}),e=>e.code==='AI_INVALID_RESULT'); modelResponse.observations[0].tool=tool; });
check('model output cannot cite a photo slot that was not sent',()=>{ modelResponse.observations[0].slots=['elv']; assert.throws(()=>ctx.agentAnalyze_(visualRecord,null,{model:'fixture'}),e=>e.code==='AI_INVALID_RESULT'); modelResponse.observations[0].slots=['sup']; });
check('incomplete model results do not become evidence',()=>{ completed=false; assert.throws(()=>ctx.agentAnalyze_(visualRecord,null,{model:'fixture'}),e=>e.code==='AI_INCOMPLETE'); completed=true; });
check('photo redirects cannot target private or arbitrary hosts',()=>{ const original=ctx.UrlFetchApp; ctx.UrlFetchApp={fetch:()=>({getResponseCode:()=>302,getAllHeaders:()=>({Location:'http://127.0.0.1/private'})})}; assert.throws(()=>ctx.agentFetchImage_(url,'sup'),e=>e.code==='IMAGE_UNAVAILABLE'); ctx.UrlFetchApp=original; });

const currentTs=new Date(Date.now()-3600000).toISOString();
const completeRecord={...record('source-id','08','ok',{carrinho:'R22'}),ts:currentTs,fotos:{sup:url}};
const sheets={Carrinhos:[['Nome','Base'],['R22','Osasco']],Registros:[['ID','Tipo','Carrinho','Turno','Mecanico','NC_Count','Timestamp','Foto_Sup','Foto_Inf','Foto_Elv'],['source-id','checkin','R22','','teste@vammo.com',0,currentTs,url,'','']],JSON_Completo:[['ID','JSON'],['source-id',JSON.stringify(completeRecord)]]};
ctx.PHONES_CARRINHOS_SHEET='fixture-sheet';
ctx.SpreadsheetApp={openById:()=>({getSheetByName:name=>({getLastRow:()=>sheets[name].length,getDataRange:()=>({getValues:()=>sheets[name]}),getRange:(start,column,rows,columns)=>({getValues:()=>sheets[name].slice(start-1,start-1+rows).map(row=>row.slice(column-1,column-1+columns))})})})};
check('source loader uses complete checklists and the server cart directory for custom names',()=>{const source=ctx.agentSource_();assert.equal(source.records.length,1);assert.equal(source.records[0].base,'Osasco');assert.equal(source.records[0].ferramentas[tool].status,'ok');assert.equal(source.records[0].fotos.sup,url)});
check('conflicting timestamps are flagged instead of silently authorizing a date boundary',()=>{const original=sheets.JSON_Completo[1][1];sheets.JSON_Completo[1][1]=JSON.stringify({...completeRecord,ts:new Date(Date.now()-7200000).toISOString()});const source=ctx.agentSource_();assert.equal(source.records[0].integrityIssue,true);assert.equal(source.timestampConflicts,1);sheets.JSON_Completo[1][1]=original});
check('a changed source fingerprint cannot reuse an earlier visual conclusion',()=>{const source=ctx.agentSource_().records[0],cfg=ctx.agentConfig_(),key=ctx.agentAnalysisKey_(source,cfg);const store={all:()=>({[key]:{state:'complete',sourceHash:source.sourceHash}})};assert.ok(ctx.agentFacts_([source],store,cfg)[source.id]);source.sourceHash='changed';assert.equal(ctx.agentFacts_([source],store,cfg)[source.id],undefined)});

const supervisor={sub:'supervisor',email:'supervisor@vammo.com',central:false,bases:['Mooca']};
ctx.phonesActor_=()=>supervisor;
ctx.agentConfig_=()=>({limits:domain.settings({}),model:'fixture',dailyLimit:40,lookbackDays:90,enabled:false,visionEnabled:false,keyReady:false});
ctx.agentSource_=()=>({records:[record('a','08'),record('b','10','nao_ok',{carrinho:'OC 01',base:'Osasco'})],lookbackDays:90,malformed:0,timestampConflicts:0});
ctx.agentStore_=()=>({all:()=>({}),get:()=>null});
check('an investigation cannot read another team by forging its requested role',()=>{ const result=ctx.agentDispatch_({_action:'agent.investigate',credential:'test',cart:'OC01',tool,central:true}); assert.equal(result.ok,false); assert.equal(result.error.code,'NOT_FOUND'); });
check('a forged base selection is rejected by the agent API',()=>{ const result=ctx.agentDispatch_({_action:'agent.list',credential:'test',base:'Osasco'}); assert.equal(result.error.code,'FORBIDDEN'); });
check('supervisors cannot change monitoring or budget limits',()=>{ const result=ctx.agentDispatch_({_action:'agent.settings',credential:'test',limits:domain.defaults}); assert.equal(result.error.code,'FORBIDDEN'); });
check('agent list filters alerts and the investigation catalog on the server',()=>{ ctx.agentStore_=()=>({all:name=>name==='Agente_Alertas'?{a:{id:'a',base:'Mooca'},b:{id:'b',base:'Osasco',detail:'PRIVATE'}}:{}}); const result=ctx.agentDispatch_({_action:'agent.list',credential:'test'}); assert.equal(result.ok,true); assert.equal(result.alerts.length,1); assert.equal(result.catalog.length,1); assert.ok(!JSON.stringify(result).includes('PRIVATE')); });
check('an unavailable cart history does not erase saved phone alerts',()=>{ ctx.agentSource_=()=>{throw new Error('unavailable')}; const result=ctx.agentDispatch_({_action:'agent.list',credential:'test'}); assert.equal(result.ok,true); assert.equal(result.alerts.length,1); assert.ok(result.sourceError); });
check('an unactivated agent cannot contact AI or mutate MDM',()=>{ ctx.agentScanPhones_=()=>{throw new Error('must not run')}; assert.equal(ctx.agentRunScheduled(),undefined); });
console.log(count+' agent evidence, phone alert, vision adapter and authorization checks passed.');
