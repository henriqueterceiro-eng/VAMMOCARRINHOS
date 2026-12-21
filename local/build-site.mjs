import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {versionAssets} from './version-assets.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url))),target=path.join(root,'output','site');
await versionAssets({root});
if(target!==path.join(root,'output','site')||!target.startsWith(root+path.sep))throw new Error('Destino de publicação inválido.');
await fs.access(path.join(root,'vammo_cart_gestor.html'));
let resolved=target;try{resolved=await fs.realpath(target)}catch(error){if(error.code!=='ENOENT')throw error;}
if(resolved.toLowerCase()!==target.toLowerCase())throw new Error('O destino de publicação aponta para outro diretório.');
await fs.rm(target,{recursive:true,force:true});
await fs.mkdir(target,{recursive:true});
const files=[];
async function copy(name){
  if(name.startsWith('assets/vendor/demo-fonts/'))return;
  const data=await fs.readFile(path.join(root,name));
  if(/\.(html|js|json|webmanifest|css)$/.test(name)&&/demo-runtime\.js|offline\.vammo\.invalid/.test(data.toString('utf8')))throw new Error('Arquivo de demonstração no pacote oficial: '+name);
  await fs.mkdir(path.dirname(path.join(target,name)),{recursive:true});await fs.writeFile(path.join(target,name),data);files.push({path:name,sha256:crypto.createHash('sha256').update(data).digest('hex')});
}
async function walk(name){for(const entry of await fs.readdir(path.join(root,name),{withFileTypes:true})){const relative=name+'/'+entry.name;if(entry.isDirectory())await walk(relative);else await copy(relative)}}
for(const entry of await fs.readdir(root,{withFileTypes:true}))if(entry.isFile()&&/\.(html|webmanifest|js|css|png|jpe?g|ico)$/.test(entry.name))await copy(entry.name);
await walk('assets');
await fs.writeFile(path.join(target,'release-manifest.json'),JSON.stringify({official:true,generatedAt:new Date().toISOString(),files:files.sort((a,b)=>a.path.localeCompare(b.path))},null,2));
console.log(JSON.stringify({directory:target,official:true,files:files.length,demoRuntime:false,serverCode:false}));
