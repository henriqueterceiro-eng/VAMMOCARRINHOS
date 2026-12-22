const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const copy=value=>JSON.parse(JSON.stringify(value));
function fixture(){
  const ctx=vm.createContext({console}),memory=new Map(),calls=[];
  for(const name of ['PhonesDomain','PhonesAdapters'])vm.runInContext(fs.readFileSync('backend/presence/'+name+'.gs','utf8'),ctx);
  ctx.PHONES_BASES=['Mooca','SBC'];
  const raw={id:101,number:'APARELHO-QA',configurationId:10,description:'pessoa.teste@vammo.com\nObservações de teste',imei:'IMEI-CONFIGURADO',phone:'+550000000000',custom1:'valor 1',custom2:null,custom3:'valor 3',groups:[{id:7,name:'Mecânicos Mooca'}],info:{imei:'IMEI-OBSERVADO',serial:'SERIAL-101'},lastUpdate:100};
  let deny=false,loseReply=false,other=[],failOldLookup=false;
  ctx.cfg_=()=>({url:'https://mdm.invalid',onlineMs:900000});ctx.login_=()=>'fixture-token';ctx.CacheService={getScriptCache:()=>({get:key=>memory.get(key),put:(key,value)=>memory.set(key,value),remove:key=>memory.delete(key)})};
  ctx.UrlFetchApp={fetch:(url,options)=>{
    calls.push({url,options:copy(options)});let data,status=200;
    if(url.endsWith('/search'))data={status:'OK',data:{configurations:{10:{name:'Mecânicos Mooca'}},devices:{items:[copy(raw),...copy(other)],totalItemsCount:1+other.length}}};
    else if(url.includes('/number/')){const number=decodeURIComponent(url.split('/number/')[1]);data=number===raw.number?{status:'OK',data:copy(raw)}:{status:'ERROR',message:'device.notfound'};if(failOldLookup){failOldLookup=false;data={status:'ERROR',message:'device.notfound'};}}
    else if(url.endsWith('/devices')&&options.method==='put'){
      if(deny){status=403;data={status:'ERROR',message:'permission.denied'};}
      else{Object.assign(raw,JSON.parse(options.payload));data={status:'OK'};if(loseReply)status=503;}
    }else throw new Error('Unexpected endpoint '+url);
    return {getResponseCode:()=>status,getContentText:()=>JSON.stringify(data)};
  }};
  return {ctx,raw,memory,calls,gateway:ctx.phonesGateway_([]),expected:()=>({numberBefore:'APARELHO-QA',serial:'SERIAL-101',description:'pessoa.teste@vammo.com\nObservações de teste'}),deny:()=>deny=true,lose:()=>loseReply=true,other:value=>other=value,failOldLookup:()=>failOldLookup=true};
}
let count=0;function test(name,work){work(fixture());count++;console.log('PASS',name);}function rejects(fn,code){assert.throws(fn,error=>error.code===code);}
test('rename uses the supported full update and keeps configuration, groups and custom properties',f=>{f.gateway.rename('101','Pessoa Teste',f.expected());const put=f.calls.find(call=>call.options.method==='put'),payload=JSON.parse(put.options.payload);assert.equal(put.url,'https://mdm.invalid/rest/private/devices');assert.equal(payload.number,'Pessoa Teste');assert.equal(payload.oldNumber,'APARELHO-QA');assert.equal(payload.id,101);assert.equal(payload.configurationId,10);assert.deepEqual(payload.groups,[{id:7,name:'Mecânicos Mooca'}]);assert.equal(payload.imei,'IMEI-CONFIGURADO');assert.equal(payload.phone,'+550000000000');assert.equal(payload.custom1,'valor 1');assert.equal(payload.custom2,null);assert.equal(payload.custom3,'valor 3');assert.equal(payload.description,f.expected().description);assert.ok(!('info'in payload));});
test('after rename, fresh lookups use the new number under the same immutable ID',f=>{f.gateway.list();f.gateway.rename('101','Pessoa Teste',f.expected());const current=f.gateway.get('101');assert.equal(current.id,'101');assert.equal(current.number,'Pessoa Teste');assert.equal(current.serial,'SERIAL-101');assert.ok(f.calls.at(-1).url.endsWith('/number/Pessoa%20Teste'));});
test('a timeout after accepted rename invalidates the old number cache for reconciliation',f=>{f.gateway.list();f.lose();rejects(()=>f.gateway.rename('101','Pessoa Teste',f.expected()),'MDM_UNAVAILABLE');assert.equal(f.gateway.get('101').number,'Pessoa Teste');assert.equal(f.calls.filter(call=>call.options.method==='put').length,1);});
test('an existing migration alias cannot be overwritten',f=>{f.raw.oldNumber='ANTERIOR-QA';rejects(()=>f.gateway.rename('101','Pessoa Teste',f.expected()),'NAME_SYNC_PENDING');assert.equal(f.calls.filter(call=>call.options.method==='put').length,0);});
test('a changed serial or description prevents the full update',f=>{f.raw.info.serial='OTHER-SERIAL';rejects(()=>f.gateway.rename('101','Pessoa Teste',f.expected()),'MDM_CONFLICT');assert.equal(f.calls.filter(call=>call.options.method==='put').length,0);});
test('incomplete configuration data cannot erase device policies during rename',f=>{delete f.raw.configurationId;rejects(()=>f.gateway.rename('101','Pessoa Teste',f.expected()),'MDM_UNSUPPORTED');assert.equal(f.calls.filter(call=>call.options.method==='put').length,0);});
test('a conflicting primary or migration name is rejected before PUT',f=>{f.other([{id:202,number:'Em conserto',oldNumber:'Pessoa Teste',configurationId:10,description:'',groups:[]}]);rejects(()=>f.gateway.rename('101','Pessoa Teste',f.expected()),'MDM_NAME_CONFLICT');assert.equal(f.calls.filter(call=>call.options.method==='put').length,0);});
test('missing edit_devices permission is reported without downgrading to description-only success',f=>{f.deny();rejects(()=>f.gateway.rename('101','Pessoa Teste',f.expected()),'MDM_PERMISSION_DENIED');assert.equal(f.raw.number,'APARELHO-QA');});
test('a stale name lookup refreshes metadata once and still checks the immutable ID',f=>{f.gateway.list();f.failOldLookup();assert.equal(f.gateway.get('101').id,'101');assert.equal(f.calls.filter(call=>call.url.endsWith('/search')).length,2);});
test('the rename payload never changes hardware information, observed IMEI or device groups accidentally',f=>{const before=copy(f.raw.info);f.gateway.rename('101','Pessoa Teste',f.expected());assert.deepEqual(f.raw.info,before);assert.equal(f.raw.groups[0].id,7);assert.equal(f.raw.imei,'IMEI-CONFIGURADO');});
test('confirming the number preserves legacy cart links and does not repeat map writes on retry',f=>{let map={'MC 01':'APARELHO-QA','MC 02':'OTHER-QA'},writes=0;f.ctx.getMap_=()=>copy(map);f.ctx.setMap_=value=>{writes++;map=copy(value);};f.gateway.confirmNumber('APARELHO-QA','Pessoa Teste');assert.equal(map['MC 01'],'Pessoa Teste');assert.equal(map['MC 02'],'OTHER-QA');f.gateway.confirmNumber('APARELHO-QA','Pessoa Teste');assert.equal(writes,1);});
console.log(count+' Headwind rename payload, migration, permission and cache checks passed.');
