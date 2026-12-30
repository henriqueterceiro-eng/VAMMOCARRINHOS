const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const ctx=vm.createContext({console,Date,JSON,Math,String,Number,Object,Array,RegExp,Error});
for(const file of ['PhonesDomain','AgentDomain','AgentStorage','AgentApi','CartAccess'])vm.runInContext(fs.readFileSync('backend/presence/'+file+'.gs','utf8'),ctx,{filename:file+'.gs'});
const now=Date.now(),ts=new Date(now-60000).toISOString(),imei='490154203237518',other='123456789012345';
const record={id:'record-access-1',base:'Mooca',carrinho:'MC 03',tipo:'checkin',ts,mecanico:'mecanico.teste@vammo.com',aparelho:{imei,numero:'MC03'}};
const device={id:'device-1',imei,base:'Mooca',ownerEmail:record.mecanico,syncStatus:'confirmed'};
const inspect=(change={},devices=[device])=>ctx.CartAccess.inspect({...record,...change},devices,now);
assert.equal(inspect().status,'matched');
const mismatch=inspect({},[{...device,ownerEmail:'outro.teste@vammo.com'}]);
assert.equal(mismatch.alert.code,'access_owner_mismatch');assert.equal(mismatch.alert.base,'Mooca');assert.equal(mismatch.alert.evidence.loginEmail,record.mecanico);
assert.equal(inspect({},[]).alert.code,'access_unregistered_device');
assert.equal(inspect({},[device,device]).alert.code,'access_ambiguous_device');
assert.equal(inspect({},[{...device,ownerEmail:''}]).alert.code,'access_unassigned_device');
assert.equal(inspect({},[{...device,syncStatus:'conflict'}]).alert.code,'access_device_conflict');
// Sem IMEI válido (30/12/2026): confere pelo celular cadastrado em nome de quem retirou. Mesma base = sem flag.
assert.equal(inspect({aparelho:null}).status,'matched');assert.equal(inspect({aparelho:{imei:'IMEI'}}).status,'matched');
{
  const away={...device,id:'device-osasco',deviceId:'device-osasco',number:'Celular 77',base:'Osasco',lastUpdate:now-5000};
  const flag=inspect({aparelho:null},[away]);
  assert.equal(flag.status,'flagged');assert.equal(flag.alert.code,'access_person_other_base');assert.equal(flag.alert.base,'Mooca','the flag lives in the cart base');
  assert.equal(flag.alert.id,'cart-access:'+record.id);assert.equal(flag.alert.evidence.phoneBase,'Osasco');assert.equal(flag.alert.evidence.deviceId,'device-osasco');
  assert.ok(flag.alert.title.includes('Osasco')&&flag.alert.title.includes('Mooca'),flag.alert.title);
  assert.equal(inspect({aparelho:null,tipo:'checkout'},[away]).status,'unverifiable','the return would repeat the same flag');
  assert.equal(inspect({aparelho:null,ts:new Date(now-49*3600e3).toISOString()},[away]).status,'unverifiable','older than 48 h: the 90-day history never floods');
  assert.equal(inspect({aparelho:null},[away,device]).status,'matched','a phone also in the cart base is not a deviation');
  assert.equal(inspect({aparelho:null},[]).status,'unverifiable','no phone registered: nothing to compare');
  assert.equal(inspect({aparelho:null},[{...away,syncStatus:'conflict'}]).status,'unverifiable','a divergent registration is not evidence');
  assert.equal(inspect({aparelho:null},[{...away,assignedAt:new Date(now).toISOString()}]).status,'assignment_after_record');
  assert.equal(inspect({aparelho:{imei}},[away]).alert.code,'access_base_mismatch','with IMEI the device rule still comes first');
}
assert.equal(inspect({integrityIssue:true}).status,'unverifiable');
assert.equal(inspect({},[{...device,assignedAt:new Date(now).toISOString()}]).status,'assignment_after_record');
const foreign=inspect({},[{...device,base:'Osasco',ownerEmail:'privado.outra.base@vammo.com'}]).alert;
assert.equal(foreign.evidence.ownerEmail,'');assert.equal(foreign.evidence.deviceId,'');assert.equal(foreign.evidence.otherBase,true);
assert.ok(!JSON.stringify(foreign).includes('privado.outra.base'));

let tables={},writes=[],gatewayCalls=0,failEvaluations=false,raw=[{...device,description:'outro.teste@vammo.com'}];
const actor={email:'supervisor.teste@vammo.com',bases:['Mooca'],central:false};
Object.assign(ctx,{
  agentWithLock_:work=>work(),
  agentStore_:()=>({all:name=>tables[name]||{},putMany:(name,updates)=>{writes.push(name);if(name==='Agente_Acessos'&&failEvaluations)throw Error('storage failure');tables[name]={...(tables[name]||{}),...JSON.parse(JSON.stringify(updates))}}}),
  phonesServices_:()=>({repository:{records:()=>({})},gateway:{list:()=>{gatewayCalls++;return raw}}})
});
const scan=(records=[record],who=actor,base='Mooca')=>ctx.agentScanCartAccess_({records},who,base);
scan();assert.deepEqual(writes,['Agente_Alertas','Agente_Acessos']);assert.equal(Object.keys(tables.Agente_Alertas).length,1);
tables.Agente_Alertas['cart-access:'+record.id].reviewStatus='checked';
scan();assert.equal(gatewayCalls,1,'a checked record never polls the MDM again');assert.equal(writes.length,2);
assert.equal(tables.Agente_Alertas['cart-access:'+record.id].reviewStatus,'checked','review stays checked');
assert.throws(()=>scan([record],actor,'Osasco'),error=>error.code==='FORBIDDEN');
scan([{...record,id:'other-base',base:'Osasco'}],actor,'');assert.equal(gatewayCalls,1,'another base cannot create flags');
tables={};writes=[];raw=[{...device,description:record.mecanico}];scan();assert.equal(Object.keys(tables.Agente_Alertas||{}).length,0);
raw=[{...device,description:'outro.teste@vammo.com'}];scan();assert.equal(Object.keys(tables.Agente_Alertas||{}).length,0,'a later reassignment cannot retroactively flag a matched record');
tables={};writes=[];failEvaluations=true;assert.throws(()=>scan(),/storage failure/);assert.ok(tables.Agente_Alertas['cart-access:'+record.id],'the flag survives a partial write');
tables.Agente_Alertas['cart-access:'+record.id].reviewStatus='checked';failEvaluations=false;scan();assert.equal(tables.Agente_Alertas['cart-access:'+record.id].reviewStatus,'checked');

// Pelo responsável na varredura (30/12/2026): grava só a flag; o que bate com a base não pega lock nem grava.
{
  const plain={...record,id:'record-person-1'};delete plain.aparelho;
  tables={};writes=[];gatewayCalls=0;raw=[{...device,id:'31',imei:'',base:'Osasco',description:record.mecanico}];
  scan([plain]);assert.deepEqual(writes,['Agente_Alertas','Agente_Acessos']);
  const saved=tables.Agente_Alertas['cart-access:record-person-1'];assert.equal(saved.code,'access_person_other_base');assert.equal(saved.reviewStatus,'open');assert.equal(saved.evidence.deviceId,'31');
  scan([plain]);assert.equal(gatewayCalls,1,'a flagged record is evaluated once');
  tables={};writes=[];gatewayCalls=0;raw=[{...device,id:'31',imei:'',base:'Mooca',description:record.mecanico}];
  scan([plain]);scan([plain]);assert.deepEqual(writes,[],'same base: nothing written');assert.equal(gatewayCalls,2,'re-checked while inside the window');
  gatewayCalls=0;scan([{...plain,ts:new Date(now-72*3600e3).toISOString()}]);assert.equal(gatewayCalls,0,'an old return never polls the MDM');
  scan([{...plain,tipo:'checkout'}]);assert.equal(gatewayCalls,0,'a return never polls the MDM');
}

// Source reads K:L and the JSON fallback without invalidating visual-analysis hashes.
const row=['source-1','checkin','MC 03','',record.mecanico,0,ts,'','','',imei,'MC03'];
let json={id:row[0],tipo:'checkin',carrinho:'MC 03',ts,aparelho:{imei,numero:'MC03'},ferramentas:{}};
const sheet=rows=>({getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,getRange:(r,c,n,w)=>({getValues:()=>rows.slice(r-1,r-1+n).map(line=>line.slice(c-1,c-1+w))}),getDataRange:()=>({getValues:()=>rows})});
Object.assign(ctx,{agentConfig_:()=>({lookbackDays:90}),P_:()=>({getProperty:()=>null}),PHONES_CARRINHOS_SHEET:'test-book',phonesHash_:text=>crypto.createHash('sha256').update(text).digest('hex'),SpreadsheetApp:{openById:()=>({getSheetByName:name=>name==='Registros'?sheet([Array(12).fill('header'),row]):name==='JSON_Completo'?sheet([['ID','JSON'],[row[0],JSON.stringify(json)]]):name==='Carrinhos'?sheet([['Nome','Base'],['MC 03','Mooca']]):null})}});
const captured=ctx.agentSource_().records[0];assert.equal(captured.aparelho.imei,imei);
row[10]='';row[11]='';assert.equal(ctx.agentSource_().records[0].aparelho.imei,imei,'JSON is a fallback');
delete json.aparelho;const without=ctx.agentSource_().records[0];assert.equal(without.sourceHash,captured.sourceHash,'phone metadata never changes the AI photo cache');
row[10]=imei;json.aparelho={imei:other};assert.equal(ctx.agentSource_().records[0].integrityIssue,true,'conflicting identifiers are not presented as confirmed evidence');
console.log('Cart access: deterministic matches, missing evidence, base privacy, idempotency, partial writes and source metadata passed.');
