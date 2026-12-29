import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const repo=path.resolve('.'),target=path.join(repo,'output','Vammo-Carrinhos-Demo-Offline');
if(!target.startsWith(path.join(repo,'output')+path.sep))throw new Error('Destino de demonstração inválido.');
await fs.mkdir(target,{recursive:true});
const written=new Set();
async function write(name,data){await fs.mkdir(path.dirname(path.join(target,name)),{recursive:true});await fs.writeFile(path.join(target,name),data);written.add(name.replaceAll('\\','/'));}
const read=name=>fs.readFile(path.join(repo,name),'utf8');
const checkin=await read('assets/js/checkin.js');
const tools=vm.runInNewContext(checkin.match(/const TOOLS_FULL = (\[[\s\S]*?\n\]);/)[1]);
const fakeEmails=['pedro','ana','lucas','julia','bruno','carla','diego','elisa','joao','gestor','lider'].map(name=>name+'.demo@vammo.com');
const replacements=new Map();
function sanitize(source){
  source=source.replace(/https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec/g,url=>'https://offline.vammo.invalid/service/'+(url.includes('AKfycbz-yRCeTwX')?'presence':'carrinhos'));
  source=source.replace(/[a-zA-Z0-9._%+-]+@vammo\.com/g,email=>{if(!replacements.has(email))replacements.set(email,'pessoa.ficticia'+replacements.size+'@vammo.com');return replacements.get(email)});
  source=source.replace(/const DEFAULT_EMAILS = \[[\s\S]*?\n\];/, 'const DEFAULT_EMAILS = '+JSON.stringify(fakeEmails)+';');
  source=source.replace(/const GESTOR_EMAILS = \[[\s\S]*?\];/,"const GESTOR_EMAILS = ['gestor.demo@vammo.com'];");
  source=source.replace(/const GESTORES_EMAILS = \[[\s\S]*?\];/,"const GESTORES_EMAILS = ['gestor.demo@vammo.com'];");
  source=source.replace(/https:\/\/(?:henriqueterceiro-eng\.github\.io\/VAMMOCARRINHOS|vammo-carrinhos\.netlify\.app)/g,'https://offline.vammo.invalid/app');
  source=source.replaceAll('Acesso restrito: Henrique, Marcelo e João.','Use a conta de gestor fictícia desta demonstração.').replaceAll('Peça pro Henrique, Marcelo ou João liberar.','Use uma conta de teste desta demonstração.');
  source=source.replaceAll('https://www.openstreetmap.org/export/embed.html?bbox=','demo-map.html?bbox=').replaceAll('https://www.google.com/maps/search/?api=1','demo-map.html?map=simulated');
  return source;
}
async function copyTree(relative){for(const entry of await fs.readdir(path.join(repo,relative),{withFileTypes:true})){const name=relative+'/'+entry.name;if(entry.isDirectory())await copyTree(name);else{let data=await fs.readFile(path.join(repo,name));if(name.endsWith('.js')&&!name.includes('/vendor/'))data=sanitize(data.toString('utf8'));await write(name,data)}}}
await copyTree('assets');
const fontDir='assets/vendor/demo-fonts';await fs.mkdir(path.join(repo,fontDir),{recursive:true});
let fontCss;
try{fontCss=await read(fontDir+'/fonts.css')}catch{
  const url='https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@400;600;700;800;900&display=swap';
  const response=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0 Chrome/130.0.0.0 Safari/537.36'}});if(!response.ok)throw new Error('Não foi possível preparar as fontes locais.');fontCss=await response.text();
  for(const url of new Set([...fontCss.matchAll(/url\((https:[^)]+)\)/g)].map(match=>match[1]))){const response=await fetch(url);if(!response.ok)throw new Error('Falha na fonte local.');const name=crypto.createHash('sha256').update(url).digest('hex').slice(0,16)+'.'+(url.endsWith('.woff2')?'woff2':url.endsWith('.woff')?'woff':'ttf');await fs.writeFile(path.join(repo,fontDir,name),Buffer.from(await response.arrayBuffer()));fontCss=fontCss.replaceAll(url,name)}
  await fs.writeFile(path.join(repo,fontDir,'fonts.css'),fontCss);
  for(const family of ['barlow','barlowcondensed']){const response=await fetch('https://raw.githubusercontent.com/google/fonts/main/ofl/'+family+'/OFL.txt');if(!response.ok)throw new Error('Licença da fonte indisponível.');await fs.writeFile(path.join(repo,fontDir,family+'-OFL.txt'),await response.text())}
}
await copyTree(fontDir);
await write('demo-tools.js','window.DEMO_TOOLS = '+JSON.stringify(tools)+';');
await write('demo-domain.js',(await read('backend/presence/PhonesDomain.gs'))+'\n'+(await read('backend/presence/AgentDomain.gs'))+'\n'+(await read('backend/carrinhos/NcStockDomain.gs'))+'\n'+(await read('backend/presence/PhonesInvestigate.gs')));
for(const [from,to] of [['seed.js','demo-seed.js'],['runtime.js','demo-runtime.js'],['demo.css','demo.css'],['INICIAR-DEMO.ps1','INICIAR-DEMO.ps1'],['INICIAR-DEMO.cmd','INICIAR-DEMO.cmd'],['PARAR-DEMO.cmd','PARAR-DEMO.cmd']])await write(to,await fs.readFile('local/demo/'+from));
await write('INICIAR-DEMO.ps1','\uFEFF'+await read('local/demo/INICIAR-DEMO.ps1'));
const csp="default-src 'self' data: blob:; connect-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";
const head='<link rel="icon" href="assets/img/cart-preview.png"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><link rel="stylesheet" href="assets/fonts/fonts.css"><link rel="stylesheet" href="demo.css"><script src="demo-tools.js"></script><script src="demo-domain.js"></script><script src="demo-seed.js"></script><script src="demo-runtime.js"></script>';
for(const name of ['vammo_cart_gestor.html','vammo_cart_checkin.html','vammo_cart_encarregado.html']){
  let html=sanitize(await read(name));html=html.replace(/<script[^>]+src="https:\/\/accounts\.google\.com[^>]*><\/script>/g,'').replace(/<link[^>]+href="https:\/\/fonts\.googleapis\.com[^>]*>/g,'');
  html=html.replace(/(<meta charset="UTF-8">)/i,'$1'+head);await write(name,html);
}
await write('index.html',(await read('local/demo/index.html')).replace('</head>',head+'</head>'));
for(const [from,to]of [['fleet.html','design-fleet.html'],['fleet.css','design-fleet.css'],['fleet.js','design-fleet.js']]){
  let content=await read('local/design-studies/'+from);if(from.endsWith('.html'))content=content.replace('</head>',head+'</head>');await write(to,content);
}
await write('demo-map.html','<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="demo.css"><title>Mapa simulado</title></head><body><main class="demo-map"><h1>Posição fictícia para demonstração</h1><p>Este desenho funciona offline. Não consulta mapas, GPS ou aparelhos reais.</p><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 440"><rect width="800" height="440" fill="#e8f1f5"/><path d="M0 90H800M0 220H800M0 350H800M120 0V440M350 0V440M620 0V440" stroke="#fff" stroke-width="32"/><rect x="370" y="240" width="225" height="88" rx="8" fill="#b9d3df"/><circle cx="485" cy="284" r="20" fill="#0081a8"/><circle cx="485" cy="284" r="45" fill="none" stroke="#0081a8" opacity=".3" stroke-width="8"/><text x="390" y="390" font-family="sans-serif" font-size="19" fill="#38637b">OFICINA FICTÍCIA</text></svg></main></body></html>');
for(const [kind,missing,uncertain]of [['before',false,false],['after',true,false],['uncertain',false,true]]){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="650" viewBox="0 0 1000 650"><rect width="1000" height="650" fill="#e5eef4"/><text x="40" y="55" font-family="sans-serif" font-size="28" fill="#234f6c">IMAGEM SIMULADA · DADOS FICTÍCIOS</text><rect x="40" y="90" width="920" height="490" rx="15" fill="#2b4659"/>'+[150,300,450,600,750,875].map(x=>'<rect x="'+(x-22)+'" y="145" width="44" height="335" rx="10" fill="#405f72"/>').join('')+(missing?'':'<path d="m300 265-45 180m45-180 45 180" stroke="#e4ad3b" stroke-width="22"/><circle cx="300" cy="235" r="35" fill="#afc3cd"/>')+'<path d="M450 175V460M600 175V460M750 175V460" stroke="#afc1cc" stroke-width="20"/>'+(uncertain?'<path d="M100 170h750v220H100z" fill="#708496" opacity=".90"/><text x="260" y="290" fill="#fff" font-family="sans-serif" font-size="35">ÁREA COBERTA · INCONCLUSIVO</text>':'')+'<text x="40" y="620" font-family="sans-serif" font-size="22" fill="#527286">'+(missing?'Exemplo: primeiro sinal posterior de ausência.':'Exemplo ilustrativo para testar a comparação.')+'</text></svg>';
  await write('demo-images/'+kind+'.svg',svg);
}
await write('foto-teste.png',await fs.readFile('assets/img/cart-preview.png'));
for(const name of ['checkin.webmanifest','gestor.webmanifest']){const manifest=JSON.parse(await read(name));manifest.name+=' · Demonstração';manifest.short_name='Vammo Demo';await write(name,JSON.stringify(manifest,null,2));}
await write('demo-info.json',JSON.stringify({demo:true,version:1,generatedAt:new Date().toISOString(),build:'offline-isolated',scenarios:['carts-3d','checkin-checkout','phones-transfer','tool-investigation']},null,2));
const files=[...written].sort();
const cacheHash=crypto.createHash('sha256');for(const file of files){cacheHash.update(file);cacheHash.update(await fs.readFile(path.join(target,file)))}
const cacheName='vammo-demo-offline-'+cacheHash.digest('hex').slice(0,12);
const worker="const CACHE="+JSON.stringify(cacheName)+";const FILES="+JSON.stringify(files)+";self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES.map(file=>new URL(file,self.registration.scope).href))).then(()=>self.skipWaiting())));self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('vammo-demo-offline-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(url.origin!==self.location.origin){event.respondWith(Promise.resolve(Response.error()));return}if(event.request.method!=='GET')return;const key=new URL(url.pathname===new URL(self.registration.scope).pathname?'index.html':url.pathname,self.registration.scope).href;event.respondWith(caches.match(key).then(hit=>hit||fetch(event.request).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(key,copy)))}return response})))})";
await write('sw.js',worker);
await write('LEIA-ME.txt','VAMMO — DEMONSTRAÇÃO OFFLINE\r\n\r\n1. Extraia o ZIP inteiro para uma pasta.\r\n2. No Windows, abra INICIAR-DEMO.cmd. Não requer Python, Node ou instalação.\r\n3. O navegador abre http://127.0.0.1:8837/ com os roteiros de teste.\r\n4. Use Entrar na demonstração, sem login Google real.\r\n5. Para encerrar o servidor local, abra PARAR-DEMO.cmd.\r\n\r\nO pacote usa somente dados fictícios. Login, Headwind e IA são simulados. As alterações ficam em um armazenamento separado do navegador. Reiniciar dados afeta só esta demonstração. Nenhum segredo, chamada à OpenAI ou vínculo MDM real está incluído.\r\n\r\nPode desligar a internet desde a primeira abertura: os arquivos são locais. Após a página indicar que o pacote está em cache, também pode recarregar com o navegador no modo offline. Mantenha o servidor local aberto durante os testes.\r\n\r\nRoteiros: gestor, líder Mooca, mecânico e encarregado; comparação MC 03/Alicate de corte; transferência de celular; falha de confirmação simulada; QR, fotos e assinatura. A foto-teste.png serve para testar envio de foto sem câmera.\r\n\r\nEste pacote de demonstração não deve ser publicado como app oficial. Ele não substitui a produção. A troca em produção depende da revisão da demonstração e de autorização posterior. A análise visual real depende da chave OpenAI no servidor e de validação com fotos reais.\r\n');
await write('package-files.json',JSON.stringify([...written].sort(),null,2));
console.log(JSON.stringify({directory:target,files:written.size,standalone:true,productionWrites:0}));
