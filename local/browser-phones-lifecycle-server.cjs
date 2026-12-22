// Only fictitious hardware and people; the real Headwind gateway is never loaded.
const http=require('node:http'),{fixture}=require('./phones-lifecycle-api.test.cjs');
let test=fixture(),loseResponse='',failBefore='',calls=[],asRole='admin';
const server=http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');res.setHeader('Access-Control-Allow-Origin','*');
  try{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);const input=JSON.parse(Buffer.concat(chunks).toString()||'{}');
    if(req.url==='/reset'){test=fixture({naming:input.naming===true,approvers:input.approvers!==false,terminated:input.terminated||{}});loseResponse='';failBefore='';calls=[];asRole='admin';res.end('{"ok":true}');return;}
    if(req.url==='/control'){
      if(input.loseResponse)loseResponse=input.loseResponse;if(input.failBefore)failBefore=input.failBefore;
      if('mdmReplyLoss'in input)test.setReplyLoss(input.mdmReplyLoss);
      if('nameReplyLoss'in input)test.setNameReplyLoss(input.nameReplyLoss);
      if(input.acknowledgeName)test.raw.forEach(device=>device.oldNumber='');
      if(input.reenroll)test.raw.push({...test.raw.find(d=>d.id==='1'),id:'9',number:'Cadastro após formatação',description:''});
      // Approval scenarios: answer as another verified account and add fictitious recipients.
      if(input.asRole)asRole=input.asRole;
      if(Array.isArray(input.addPeople))test.people.push(...input.addPeople);
      // Offboarding and enrolment: maintenance register, its freshness, and Headwind phones/replies.
      if(input.terminated)test.setTerminated(input.terminated);if(input.register)test.setRegister(input.register);
      if('createReplyLoss'in input)test.setCreateReplyLoss(input.createReplyLoss);
      if(Array.isArray(input.addDevices))test.raw.push(...input.addDevices);if(input.configOf)Object.entries(input.configOf).forEach(([id,config])=>{const device=test.raw.find(d=>d.id===id);if(device)device.configId=config;});
      res.end('{"ok":true}');return;
    }
    if(req.url==='/stats'){res.end(JSON.stringify({writes:test.writes(),renames:test.renames(),mdmCreates:test.mdmCreates(),calls,devices:test.list().devices,approvers:test.tables.get('Celulares_Aprovadores')||[]}));return;}
    if(req.url==='/api'){
      calls.push({action:input._action,kind:input.command?.kind||input.kind,operationId:input.command?.operationId||input.operationId});
      if(failBefore&&input.command?.kind===failBefore){failBefore='';res.statusCode=503;res.end('{"ok":false}');return;}
      const action=String(input._action||'').replace(/^phones\./,'');
      const role=input.testRole==='leader'?'leader':asRole,result=test.api(action,{...input,credential:role},role);
      if(loseResponse&&(input.command?.kind||input.kind)===loseResponse&&result.ok){loseResponse='';res.statusCode=503;res.end('{"ok":false}');return;}
      res.end(JSON.stringify(result));return;
    }
    res.statusCode=404;res.end('{"ok":false}');
  }catch(error){res.statusCode=500;res.end(JSON.stringify({ok:false,message:error.message}));}
});
server.listen(8797,'127.0.0.1',()=>console.log('Fictitious lifecycle API listening on 127.0.0.1:8797'));
