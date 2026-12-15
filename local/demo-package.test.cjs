const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve('output/Vammo-Carrinhos-Demo-Offline');
const files=JSON.parse(fs.readFileSync(path.join(root,'package-files.json'),'utf8'));
assert.ok(files.length>50);
for(const file of files){assert.ok(!file.includes('..'));assert.ok(fs.existsSync(path.join(root,file)),file);assert.ok(!/^(backend|\.git|local|node_modules)\//.test(file));if(file.endsWith('.js')&&!file.includes('/vendor/'))new vm.Script(fs.readFileSync(path.join(root,file),'utf8'),{filename:file});}
for(const name of ['index.html','design-fleet.html','vammo_cart_gestor.html','vammo_cart_checkin.html','vammo_cart_encarregado.html']){
  const html=fs.readFileSync(path.join(root,name),'utf8');
  assert.ok(html.includes('demo-runtime.js'));assert.ok(html.includes("connect-src 'self'"));assert.ok(!/<script[^>]+src="https?:/.test(html));assert.ok(!/<link[^>]+href="https?:/.test(html));
}
for(const file of files.filter(name=>name.startsWith('assets/js/')&&name.endsWith('.js'))){
  const code=fs.readFileSync(path.join(root,file),'utf8');assert.ok(!/https:\/\/script\.google\.com\/macros\/s\//.test(code),'Production endpoint in '+file);
  for(const email of code.match(/[a-zA-Z0-9._%+-]+@vammo\.com/g)||[])assert.ok(email.includes('.demo@')||email.startsWith('pessoa.ficticia'),'Real account in '+file);
}
const launcher=fs.readFileSync(path.join(root,'INICIAR-DEMO.ps1'));
assert.equal(launcher.subarray(0,3).toString('hex'),'efbbbf');
assert.ok(launcher.toString('utf8').includes('[Net.IPAddress]::Loopback'));
assert.ok(!files.some(file=>/Forge|PhonesAdapters|AgentVision|\.clasp/.test(file)));
const worker=fs.readFileSync(path.join(root,'sw.js'),'utf8');assert.ok(worker.includes('vammo-demo-offline-'));assert.ok(!worker.includes('vammo-cart-sw-'));
assert.ok(fs.readFileSync('vammo_cart_gestor.html','utf8').includes('demo-runtime.js')===false);
assert.ok(!fs.readFileSync('vammo_cart_gestor.html','utf8').includes('VAMMO_NC_FLOW=true'));
assert.ok(fs.readFileSync(path.join(root,'demo-runtime.js'),'utf8').includes('window.VAMMO_NC_FLOW=true'));
console.log('Offline package: local dependencies, syntax, CSP, fictitious accounts, isolated scope and production-source separation passed ('+files.length+' files).');
