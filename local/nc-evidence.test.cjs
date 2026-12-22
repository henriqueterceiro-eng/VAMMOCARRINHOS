const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const files=new Map();let created=0,shared=0;
const ctx=vm.createContext({
  ncFlowFail_:(code,message)=>{throw Object.assign(new Error(message),{code})},
  ncAuthHash_:value=>crypto.createHash('sha256').update(value).digest('hex'),
  Utilities:{base64Decode:value=>Array.from(Buffer.from(value,'base64')),newBlob:(bytes,type,name)=>({bytes,type,name})},
  DriveApp:{Access:{ANYONE_WITH_LINK:'link'},Permission:{VIEW:'view'}},
  getFolder:()=>({getFilesByName:name=>({hasNext:()=>files.has(name),next:()=>files.get(name)}),createFile:blob=>{
    created++;const file={getId:()=> 'fixture-'+created,setSharing:()=>{shared++}};files.set(blob.name,file);return file;
  }})
});
vm.runInContext(fs.readFileSync('backend/carrinhos/NcChecklist.gs','utf8'),ctx);
const actor={email:'mechanic@example.com'},photo='data:image/jpeg;base64,'+Buffer.from([255,216,255,...Array(150).fill(0)]).toString('base64');
for(const value of ['', 'https://example.com/file.jpg', 'data:text/html;base64,AAAA', 'data:image/jpeg;base64,AAAA'])assert.throws(()=>ctx.ncFlowEvidence_(value,actor,'operation-001'),e=>['PHOTO_REQUIRED','INVALID_PHOTO'].includes(e.code));
assert.equal(created,0);
assert.throws(()=>ctx.ncFlowEvidence_(photo,actor,'bad'),e=>e.code==='INVALID_OPERATION');
const first=ctx.ncFlowEvidence_(photo,actor,'operation-001');
assert.equal(ctx.ncFlowEvidence_(photo,actor,'operation-001'),first);assert.equal(created,1);assert.equal(shared,1);
assert.notEqual(ctx.ncFlowEvidence_(photo,{email:'other@example.com'},'operation-001'),first);assert.equal(created,2);
assert.throws(()=>ctx.ncFlowEvidence_('data:image/jpeg;base64,'+'A'.repeat(900001),actor,'operation-002'),e=>e.code==='PHOTO_REQUIRED');
assert.equal(ctx.ncFlowChecklistFields_({nc_origins:JSON.stringify({tool:{status:'ok',_ncAction:'found',_origTs:'origin'}})}).tool._ncAction,'found');
assert.equal(Object.keys(ctx.ncFlowChecklistFields_({nc_origins:'broken json'})).length,0);
console.log('Evidence validation, upload reuse, actor isolation, size limits and fallback metadata passed.');
