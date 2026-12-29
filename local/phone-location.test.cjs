const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
let total=0;const test=(name,fn)=>{fn();total++;console.log('PASS',name)};
function fixture(){
  const ctx=vm.createContext({}),actor={email:'lider.test@vammo.com',sub:'lead',central:false,bases:['Mooca']},records={},devices={1:{id:'1',number:'phone1',serial:'s1',description:'mecanico.test@vammo.com',base:'Mooca'},2:{id:'2',number:'phone2',serial:'s2',description:'',base:'Osasco'}};
  for(const f of ['PhonesDomain','PhonesApi'])vm.runInContext(fs.readFileSync('backend/presence/'+f+'.gs','utf8'),ctx);
  let reads=0,writes=0,after=null;
  ctx.phonesActor_=()=>actor;ctx.phonesDirectory_=()=>({people:[]});ctx.phonesPeopleDirectory_=()=>({people:[]});ctx.PHONES_BASES=['Mooca','Osasco'];
  ctx.phonesHash_=value=>crypto.createHash('sha256').update(value).digest('hex');
  ctx.phonesRepository_=()=>({record:id=>records[id]||null,records:()=>records});
  ctx.phonesGateway_=()=>({get:id=>devices[id]?{...devices[id]}:null,location:raw=>{reads++;assert.equal(raw.id,'1');if(after)after();return {lat:-23.5,lon:-46.6,locTs:Date.now()-120000,locFonte:'GPS'}},setDescription:()=>{writes++;throw new Error('A location query cannot change a phone')}});
  return {ctx,actor,devices,records,reads:()=>reads,writes:()=>writes,after:fn=>after=fn,run:(id='1')=>ctx.phonesDispatch_({_action:'phones.location',credential:'fixture',deviceId:id})};
}
test('a leader locates a permitted phone without changing responsibility',()=>{const f=fixture(),r=f.run();assert.equal(r.ok,true);assert.equal(r.device.lat,-23.5);assert.equal(r.device.ownerEmail,'mecanico.test@vammo.com');assert.equal(f.reads(),1);assert.equal(f.writes(),0)});
test('another base is rejected before requesting GPS',()=>{const f=fixture();assert.equal(f.run('2').error.code,'FORBIDDEN');assert.equal(f.reads(),0)});
test('invalid IDs cannot query arbitrary log records',()=>{const f=fixture();assert.equal(f.run('../1').error.code,'INVALID_DEVICE');assert.equal(f.reads(),0)});
test('an owner mismatch blocks GPS lookup',()=>{const f=fixture();f.records[1]={ownerEmail:'old.test@vammo.com',base:'Mooca',version:1,serial:'s1',status:'assigned'};assert.equal(f.run().error.code,'LOCATION_REQUIRES_REVIEW');assert.equal(f.reads(),0)});
test('hardware changes during the lookup discard the position',()=>{const f=fixture();f.after(()=>f.devices[1].serial='replacement');const r=f.run();assert.equal(r.ok,false);assert.equal(r.error.code,'STALE_DEVICE');assert.ok(!r.device)});
test('a transfer to another base during lookup cannot disclose coordinates',()=>{const f=fixture();f.after(()=>f.devices[1].base='Osasco');assert.equal(f.run().error.code,'FORBIDDEN')});
test('renaming a phone during lookup cannot attach the earlier name position',()=>{const f=fixture();f.after(()=>f.devices[1].number='renamed');assert.equal(f.run().error.code,'STALE_DEVICE')});
test('a formal team change is reloaded even if Headwind owner stays unchanged',()=>{const f=fixture();let latest={ownerEmail:'mecanico.test@vammo.com',base:'Mooca',serial:'s1',version:1,status:'assigned'},snapshot={...latest};f.ctx.phonesRepository_=()=>({record:()=>snapshot,refresh:()=>snapshot={...latest}});f.after(()=>{latest.base='Osasco';latest.version=2});assert.equal(f.run().error.code,'FORBIDDEN')});
const ctx=vm.createContext({console}),cache=new Map(),queries=[];
for(const f of ['PhonesDomain','PhonesAdapters'])vm.runInContext(fs.readFileSync('backend/presence/'+f+'.gs','utf8'),ctx);
ctx.phonesHash_=value=>crypto.createHash('sha256').update(value).digest('hex');ctx.CacheService={getScriptCache:()=>({get:key=>cache.get(key),put:(key,value)=>cache.set(key,value)})};ctx.LOC_RX=/lat=(-?\d+(?:\.\d+)?),\s*lon=(-?\d+(?:\.\d+)?)/i;
const at=Date.now()-300000;ctx.phonesHeadwindRequest_=(url,method,payload)=>{queries.push({url,method,payload});return {data:{items:[{deviceNumber:'other',createTime:at+1000,message:'GPS location update: lat=50, lon=50'},{deviceNumber:'phone1',createTime:at,message:'Network location update: lat=-23.4, lon=-46.4'},{deviceNumber:'phone1',createTime:at,message:'GPS location update: lat=-23.5, lon=-46.6'}]}}};
test('the log query targets one number instead of scanning the entire operation',()=>{const r=ctx.phonesLocation_({id:'1',serial:'s1',number:'phone1'});assert.equal(queries[0].payload.deviceNumber,'phone1');assert.equal(queries[0].payload.pageSize,50);assert.equal(r.locTs,at);assert.equal(r.lat,-23.5);assert.equal(r.locFonte,'GPS')});
test('repeated lookup uses a short cache tied to physical identity',()=>{ctx.phonesLocation_({id:'1',serial:'s1',number:'phone1'});assert.equal(queries.length,1);ctx.phonesLocation_({id:'1',serial:'replacement',number:'phone1'});assert.equal(queries.length,2)});
console.log(total+' on-demand location, identity, authorization and query checks passed.');
