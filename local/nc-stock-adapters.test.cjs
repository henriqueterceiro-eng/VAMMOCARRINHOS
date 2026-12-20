const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const tool='Alicate de corte',mec={email:'pedro.test@vammo.com',bases:['Mooca'],role:'mechanic'},leader={email:'lider.test@vammo.com',bases:['Mooca'],role:'leader'};
let tables,ctx,seq,batches,failBatch,lockAvailable,locked;
const clone=v=>JSON.parse(JSON.stringify(v));
function setup(){
  seq=0;batches=[];failBatch=false;lockAvailable=true;locked=false;
  tables=[{id:1,name:'Estoque',rows:[['Base','Ferramenta','Quantidade','Atualizado_TS'],['Mooca',tool,3,'']]},{id:2,name:'Carrinhos',rows:[['Nome','Base'],['MC 03','Mooca']]},{id:3,name:'Nao_Conformidades',rows:[['Registro_ID','Ferramenta','Motivo','Carrinho','Mecanico','Turno','Timestamp','Reposta_TS','Reposta_Por'],['record1',tool,'faltando','MC 03',mec.email,'T1','2026-12-20T08:00:00Z','','']]}];
  function tab(t){return {getSheetId:()=>t.id,getLastRow:()=>t.rows.length,getRange:(row,col,count,width)=>({getValues:()=>clone(t.rows.slice(row-1,row-1+count).map(r=>r.slice(col-1,col-1+width)))}),getDataRange:()=>({getValues:()=>clone(t.rows)})}}
  const book={getId:()=> 'test-book',getSheetByName:name=>{const t=tables.find(t=>t.name===name);return t?tab(t):null},getSheets:()=>tables.map(tab)};
  const atomicBatch=options=>{
    assert.equal(locked,true,'commit must hold the same script lock as checklist writes');
    const req=JSON.parse(options.payload).requests;batches.push(req);if(failBatch)return {getResponseCode:()=>503};
    const pending=clone(tables);
    const values=row=>row.values.map(c=>c.userEnteredValue.numberValue??c.userEnteredValue.stringValue);
    for(const r of req){
      if(r.addSheet){const p=r.addSheet.properties;pending.push({id:p.sheetId,name:p.title,rows:[]});}
      if(r.updateCells){const u=r.updateCells,t=pending.find(t=>t.id===u.start.sheetId);assert.ok(t);for(let i=0;i<u.rows.length;i++){const idx=u.start.rowIndex+i;t.rows[idx]??=[];values(u.rows[i]).forEach((v,j)=>t.rows[idx][u.start.columnIndex+j]=v)}}
      if(r.appendCells){const a=r.appendCells,t=pending.find(t=>t.id===a.sheetId);assert.ok(t);a.rows.forEach(r=>t.rows.push(values(r)))}
    }
    tables=pending;return {getResponseCode:()=>200};
  };
  ctx=vm.createContext({console,Date,Math,Number,JSON,NC_AUTH_BASES:['Mooca','Osasco','SBC','São Mateus','Campinas'],getSheet:()=>book,
    cartLabel_:v=>String(v).toUpperCase().replace(/^(MC|OC|SC|SM|CP)[\s_-]*0*(\d+)$/,(_,p,n)=>p+' '+n.padStart(2,'0')),
    normCart_:v=>String(v).toUpperCase().replace(/\s/g,''),
    ncAuthHash_:v=>crypto.createHash('sha256').update(v).digest('hex'),ScriptApp:{getOAuthToken:()=> 'test-token'},UrlFetchApp:{fetch:(_url,options)=>atomicBatch(options)},
    out:v=>v,CacheService:{getScriptCache:()=>({get:()=>null,put:()=>{}})},LockService:{getScriptLock:()=>({tryLock:()=>{if(lockAvailable)locked=true;return lockAvailable},releaseLock:()=>{locked=false}})},
    ncLegacyDoGet_:()=>({legacy:true}),ncLegacyDoPost_:()=>({legacy:true})});
  for(const f of ['NcStockDomain','NcStockStorage','NcStockApi'])vm.runInContext(fs.readFileSync('backend/carrinhos/'+f+'.gs','utf8'),ctx);
  ctx.ncFlowActor_=(token,audience)=>{if(token==='mechanic')return clone(mec);if(token==='leader')return clone(leader);if(token==='central')return {...clone(leader),email:'central.test@vammo.com',central:true};const e=new Error('Login necessário');e.code='AUTH_REQUIRED';throw e};
}
function list(token='mechanic'){return ctx.ncFlowDispatch_({_action:'ncFlow.list',credential:token})}
function run(kind,props={},token='leader',id){const r=ctx.ncFlowDispatch_({_action:'ncFlow.execute',credential:token,command:{kind,...props,operationId:id||'operation_'+(++seq)}});if(!r.ok)throw Object.assign(new Error(r.error.message),{code:r.error.code});return r}
function request(){const nc=list().ncs[0];return run('request',{ncKey:ctx.NcStockDomain.ncKey(nc),qty:1},'mechanic').result}
function step(kind,o,extra={},actor='leader',id){return run(kind,{orderId:o.id,expectedVersion:o.version,...extra},actor,id)}
function delivered(){return step('deliver',step('reserve',request()).result,{physicalConfirmed:true}).result}
let passed=0;function test(name,fn){setup();fn();passed++;console.log('PASS',name)}
test('reading lists does not create or mutate sheets',()=>{assert.equal(list().ok,true);assert.equal(tables.length,3);assert.equal(batches.length,0)});
test('missing identity fails before accessing storage',()=>{assert.equal(list('').error.code,'AUTH_REQUIRED');assert.equal(batches.length,0)});
test('busy locks stop all writes',()=>{lockAvailable=false;assert.equal(list().error.code,'BUSY');assert.equal(batches.length,0)});
test('request and reservation survive reload without changing stock',()=>{const o=step('reserve',request()).result;assert.equal(list().orders[0].status,'reserved');assert.equal(list().inventory.Mooca[0].available,2);assert.equal(list().inventory.Mooca[0].physical,3);assert.equal(o.version,2)});
test('delivery commits debit and receipt together in one batch',()=>{const o=delivered(),batch=batches.at(-1);assert.equal(o.status,'delivered');assert.equal(list().inventory.Mooca[0].physical,2);assert.ok(batch.some(r=>r.updateCells?.start.sheetId===1));assert.ok(batch.some(r=>r.appendCells));assert.equal(tables[2].rows[1][7],'')});
test('failed atomic write changes neither stock nor order status',()=>{const o=step('reserve',request()).result,before=JSON.stringify(tables);failBatch=true;assert.throws(()=>step('deliver',o,{physicalConfirmed:true}),e=>e.code==='COMMIT_UNCONFIRMED');assert.equal(JSON.stringify(tables),before);assert.equal(list().orders[0].status,'reserved')});
test('a repeated delivery survives response loss without a second debit',()=>{const o=step('reserve',request()).result;step('deliver',o,{physicalConfirmed:true},'leader','lost_response');const count=batches.length,r=step('deliver',o,{physicalConfirmed:true},'leader','lost_response');assert.equal(r.replayed,true);assert.equal(batches.length,count);assert.equal(list().inventory.Mooca[0].physical,2)});
test('only the actual receiver can accept the delivery',()=>{const o=delivered();assert.throws(()=>step('accept',o,{physicalConfirmed:true}),e=>e.code==='FORBIDDEN');assert.equal(tables[2].rows[1][7],'')});
test('acceptance atomically closes the exact episode and records receiver identity',()=>{const o=delivered();step('accept',o,{physicalConfirmed:true},'mechanic');assert.equal(list().ncs.length,0);assert.equal(tables[2].rows[1][8],mec.email);assert.equal(list().inventory.Mooca[0].physical,2);assert.equal(list().orders[0].status,'accepted')});
test('a new incident cannot be closed by an old pending receipt',()=>{const o=delivered();tables[2].rows[1][7]='2026-12-20T10:00:00Z';tables[2].rows.push(['record2',tool,'faltando','MC 03',mec.email,'T1','2026-12-20T11:00:00Z','','']);assert.throws(()=>step('accept',o,{physicalConfirmed:true},'mechanic'),e=>e.code==='NC_CHANGED');assert.equal(tables[2].rows[2][7],'')});
test('duplicate rows of the same open episode are closed together',()=>{tables[2].rows.push([...tables[2].rows[1]]);const o=delivered();step('accept',o,{physicalConfirmed:true},'mechanic');assert.ok(tables[2].rows.slice(1).every(r=>r[7]&&r[8]===mec.email))});
test('duplicate stock rows preserve the total while recording consolidation',()=>{tables[0].rows.push(['Mooca',tool,2,'']);const o=delivered();assert.equal(list().inventory.Mooca[0].physical,4);assert.equal(tables[0].rows[2][2],0);const entry=JSON.parse(tables.find(t=>t.name==='NC_Fluxo').rows.at(-1)[2]);assert.equal(entry.stockRowsBefore['Mooca|'+tool].length,2)});
test('an invalid journal fails closed',()=>{tables.push({id:4,name:'NC_Fluxo',rows:[['Operacao','Registrado_Em','Conteudo_JSON'],['broken','','not json']]});assert.equal(list().error.code,'INVALID_JOURNAL');assert.equal(batches.length,0)});
test('a tool missing from the stock register starts at zero and requires approval',()=>{tables[0].rows= [tables[0].rows[0]];assert.equal(list().inventory.Mooca[0].physical,0);const a=run('count',{base:'Mooca',tool,counted:5,note:'Entrada conferida fisicamente'}).result;run('approveCount',{adjustmentId:a.id,physicalConfirmed:true},'central');assert.equal(list().inventory.Mooca[0].physical,5);assert.equal(tables[0].rows[1][2],5)});
test('every legacy stock and NC writer is blocked before legacy dispatch',()=>{for(const action of ['reporNC','undoReporNC','estoqueSet','estoqueAdjust','estoqueTransfer','estoqueDedupe','estoqueZerarBase','clearNCs','resetTest','limparNCsResolvidas','pedidoAdd','pedidosDeleteByTs','inventarioRegistrar','setSheetId','importFrom','gameReset']){assert.equal(ctx.doGet({parameter:{action}}).code,'RECEIPT_REQUIRED');assert.equal(ctx.doPost({postData:{contents:JSON.stringify({_action:action})}}).code,'RECEIPT_REQUIRED')}assert.equal(ctx.doGet({parameter:{action:'cartstatus'}}).legacy,true)});
test('private actions cannot be queried through JSONP',()=>assert.equal(ctx.doGet({parameter:{action:'ncFlow.list'}}).error.code,'AUTH_REQUIRED'));
test('an active legacy collaborator without a team sees no unrelated NCs',()=>{ctx.ncFlowActor_=()=>({...mec,bases:[],unassigned:true});assert.equal(list().ncs.length,0);assert.ok(list().scopeNotice)});
test('a legacy collaborator receives scope from the current cart custody, never a client base',()=>{tables.push({id:4,name:'Registros',rows:[['ID','Tipo','Carrinho','Turno','Mecanico','NC_Count','Timestamp'],['in1','checkin','MC 03','T1',mec.email,1,new Date().toISOString()]]});ctx.ncFlowActor_=()=>({...mec,bases:[],unassigned:true});assert.equal(list().ncs.length,1);assert.equal(list().actor.carts[0],'MC 03');const o=request();assert.equal(o.status,'requested')});
test('checkout preserves the original receiver access to its pending delivery',()=>{tables.push({id:4,name:'Registros',rows:[['ID','Tipo','Carrinho','Turno','Mecanico','NC_Count','Timestamp'],['in1','checkin','MC 03','T1',mec.email,1,new Date().toISOString()]]});const original=ctx.ncFlowActor_;ctx.ncFlowActor_=(token)=>token==='mechanic'?({...mec,bases:[],unassigned:true}):original(token);const o=delivered();tables[3].rows[1][1]='checkout';assert.equal(list().orders[0].id,o.id);step('accept',o,{physicalConfirmed:true},'mechanic');assert.equal(list().ncs.length,0);assert.equal(list().actor.carts.length,0)});
test('an old checklist arriving after a receipt cannot reopen the resolved occurrence',()=>{const o=delivered();step('accept',o,{physicalConfirmed:true},'mechanic');assert.equal(ctx.ncFlowCovered_(tables[2].rows.slice(1),'MC03',tool,'2026-12-20T08:00:00Z'),true)});
test('a later failure, another cart, or unknown time is not suppressed by an earlier receipt',()=>{tables[2].rows[1][7]='2026-12-20T09:00:00Z';const rows=tables[2].rows.slice(1);assert.equal(ctx.ncFlowCovered_(rows,'MC03',tool,'2026-12-20T10:00:00Z'),false);assert.equal(ctx.ncFlowCovered_(rows,'MC04',tool,'2026-12-20T08:00:00Z'),false);assert.equal(ctx.ncFlowCovered_(rows,'MC03',tool,'unknown'),false)});
console.log(passed+' atomic adapter, persistence, authorization and legacy guard checks passed.');
