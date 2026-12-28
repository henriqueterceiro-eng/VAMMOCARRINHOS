import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import {carrinhosBundle} from './carrinhos-bundle.mjs';
const source="function salvar(data) { var lock={}, temLock=false; try { lock.waitLock(20000); temLock = true; } catch (eL) {} }\nfunction doGet(e) {}\nfunction doPost(e) {}";
const remote={files:[{name:'Código',type:'SERVER_JS',source},{name:'appsscript',type:'JSON',source:JSON.stringify({runtimeVersion:'V8',oauthScopes:['https://www.googleapis.com/auth/spreadsheets','scope-to-preserve']})},{name:'Other',type:'SERVER_JS',source:'function untouched() { return 42; }'},{name:'NcGoogleAuth',type:'SERVER_JS',source:'function ncAuthDirectory_() { var sheet = getSheet(), people = [], access = {}; return { people: people, access: access }; }'}]};
const files=await carrinhosBundle(remote),main=files.find(f=>f.name==='Código');
assert.match(main.source,/function ncLegacyDoGet_\(e\)/);assert.match(main.source,/function ncLegacyDoPost_\(e\)/);assert.match(main.source,/catch \(eL\) \{ throw new Error/);
assert.equal(files.find(f=>f.name==='Other').source,remote.files[2].source);
// The manifest keeps its scopes and declares the Sheets service, which enables the API the NC writes call.
const manifest=JSON.parse(files.find(f=>f.name==='appsscript').source);
assert.deepEqual(manifest.oauthScopes,JSON.parse(remote.files[1].source).oauthScopes);assert.equal(manifest.runtimeVersion,'V8');
assert.deepEqual(manifest.dependencies.enabledAdvancedServices,[{userSymbol:'Sheets',serviceId:'sheets',version:'v4'}]);
const again=await carrinhosBundle({files});
assert.equal(again.find(f=>f.name==='Código').source,main.source);
assert.equal(JSON.parse(again.find(f=>f.name==='appsscript').source).dependencies.enabledAdvancedServices.length,1,'a repeated release must not declare the service twice');
await assert.rejects(carrinhosBundle({files:[remote.files[0],remote.files[3],{name:'appsscript',type:'JSON',source:JSON.stringify({runtimeVersion:'V8',oauthScopes:['scope-to-preserve']})}]}),/permissão de planilhas/);
// The phones login now calls PhonesDomain, absent from this server: the live login stays, never a broken one.
assert.ok(!files.some(f=>f.type==='SERVER_JS'&&/\bPhonesDomain\./.test(f.source)),'no carts file may call PhonesDomain');
if(/\bPhonesDomain\./.test(await fs.readFile('backend/presence/PhonesAuth.gs','utf8'))){
  assert.equal(files.find(f=>f.name==='NcGoogleAuth').source,remote.files[3].source);assert.equal(files.notes.length,1);
  await assert.rejects(carrinhosBundle({files:remote.files.slice(0,3)}),/PhonesDomain/);
}
await assert.rejects(carrinhosBundle({files:[{name:'Changed',type:'SERVER_JS',source:'function doGet(e) {}'}]}));
const auth=files.find(f=>f.name==='NcGoogleAuth').source;assert.ok(auth.includes('var sheet = getSheet()'));assert.ok(!/\bphones[A-Z_]|\bPHONES_|\bP_\(/.test(auth));
const ctx=vm.createContext({});vm.runInContext(files.find(f=>f.name==='NcStockApi').source,ctx);
ctx.NC_AUTH_BASES=['Mooca','Osasco'];ctx.ncAuthVerifyGoogle_=token=>({sub:'trusted-google-sub',email:token});
ctx.ncAuthDirectory_=()=>({admins:['central@vammo.com'],access:{'leader@vammo.com':['Mooca']},people:[{email:'mechanic@vammo.com',base:'Mooca',active:true},{email:'inactive@vammo.com',base:'Mooca',active:false}]});
assert.equal(ctx.ncFlowActor_('mechanic@vammo.com','mechanic').role,'mechanic');
assert.throws(()=>ctx.ncFlowActor_('mechanic@vammo.com','leader'),e=>e.code==='FORBIDDEN');
assert.throws(()=>ctx.ncFlowActor_('inactive@vammo.com','mechanic'),e=>e.code==='FORBIDDEN');
assert.equal(ctx.ncFlowActor_('leader@vammo.com','leader').central,false);
assert.equal(ctx.ncFlowActor_('central@vammo.com','leader').central,true);
assert.throws(()=>ctx.ncFlowActor_('central@vammo.com','mechanic'),e=>e.code==='FORBIDDEN');
console.log('Bundle anchors, namespaced identity, repeat release, scope preservation, Sheets service declaration and server-derived roles passed.');
