import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {carrinhosBundle} from './carrinhos-bundle.mjs';
import {googleAccessToken} from './google-session.mjs';
const id='1YNZ0l4ZxRz88lu4OuP-F4bGyMdg_whEEKn9hpZ0w-BqoFNrjmyTlOapo';
const deploymentId='AKfycbx9npOLbFbx0rqiimfhMO35MHf9GMp7sgQX5D4SpDf_wm4jl88vi1CsI_7q0ZXNujeBBg';
const token=await googleAccessToken();
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
async function api(url,method='GET',body){const response=await fetch('https://script.googleapis.com/v1/projects/'+id+url,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});if(!response.ok)throw new Error('Apps Script: HTTP '+response.status+' em '+method+' '+url);return response.json();}
const baseline=JSON.parse(await fs.readFile('local/carrinhos-remote/content.json','utf8')),remote=await api('/content');
const hashes=data=>Object.fromEntries(data.files.map(file=>[file.name+'|'+file.type,hash(file.source)]));
if(JSON.stringify(hashes(baseline))!==JSON.stringify(hashes(remote)))throw new Error('O código do servidor mudou. Atualize a base e revise antes de publicar.');
const files=await carrinhosBundle(remote),previous=await api('/deployments/'+deploymentId),release=process.argv.includes('--release');
if(!previous.deploymentConfig?.versionNumber||!previous.entryPoints?.some(entry=>entry.entryPointType==='WEB_APP'))throw new Error('O destino não é a implantação fixa do app.');
const report={target:'Vammo Carrinhos',previousVersion:previous.deploymentConfig.versionNumber,bundleHash:hash(JSON.stringify(files)),files:files.map(file=>({name:file.name,bytes:Buffer.byteLength(file.source)})),notes:files.notes||[],release};
console.log(JSON.stringify(report,null,2));
if(!release)process.exit(0);
const backup='local/carrinhos-remote/release-backup';await fs.mkdir(backup,{recursive:true});
await fs.writeFile(backup+'/content.json',JSON.stringify(remote));await fs.writeFile(backup+'/deployment.json',JSON.stringify(previous));
await api('/content','PUT',{files});
const version=await api('/versions','POST',{description:'Carrinhos: registro guarda o aparelho (IMEI e número) no fim da aba Registros e na leitura por período'});
try{
  await api('/deployments/'+deploymentId,'PUT',{deploymentConfig:{...previous.deploymentConfig,versionNumber:version.versionNumber,description:'Gestão de carrinhos · '+new Date().toISOString().slice(0,10)}});
  const base='https://script.google.com/macros/s/'+deploymentId+'/exec';
  let health;
  for(let attempt=0;attempt<6;attempt++){
    health=await(await fetch(base+'?action=ncFlow.health')).json();
    if(health.ok===true&&health.atomic===true&&health.legacyStockWrites===false&&health.toolPhotoRequired===true&&health.automaticMissingRequests===true&&health.leaderResolution===true&&health.mechanicInbox===true)break;
    if(attempt<5)await new Promise(resolve=>setTimeout(resolve,3000));
  }
  if(health.ok!==true||health.atomic!==true||health.legacyStockWrites!==false||health.toolPhotoRequired!==true||health.automaticMissingRequests!==true||health.leaderResolution!==true||health.mechanicInbox!==true)throw new Error('O servidor não confirmou o fluxo com foto, reposição pelo líder e aviso ao mecânico.');
  // Every NC write goes through the Sheets API: a release that cannot call it records nothing (28/12/2026).
  for(let attempt=0;attempt<10&&health.sheetsApi!=='ok';attempt++){
    await new Promise(resolve=>setTimeout(resolve,10000));
    health=await(await fetch(base+'?action=ncFlow.health')).json();
  }
  if(health.sheetsApi!=='ok')throw new Error('O servidor não consegue chamar a API do Google Sheets, então nenhuma etapa de NC seria gravada. Resposta do Google: '+health.sheetsApi);
  // 29/12/2026: o registro guarda o aparelho (CartDevice.gs). Sem ele no ar, o "IAgo, me ajuda" nunca acha o IMEI.
  if(health.deviceFields!==true)throw new Error('O servidor não confirmou a gravação do aparelho no registro de carrinho.');
  const denied=await(await fetch(base,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({_action:'ncFlow.list',credential:''})})).json();
  if(denied.error?.code!=='AUTH_REQUIRED')throw new Error('A autenticação não foi confirmada.');
  const old=await(await fetch(base+'?action=reporNC')).json();
  if(old.code!=='RECEIPT_REQUIRED')throw new Error('O atalho antigo de NC continua disponível.');
  const result={...report,version:version.versionNumber,authRequired:true,legacyWritesBlocked:true,sheetsApi:health.sheetsApi,productionTestWrites:0};
  await fs.writeFile(backup+'/result.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}catch(error){await api('/deployments/'+deploymentId,'PUT',{deploymentConfig:previous.deploymentConfig});throw new Error('A implantação foi revertida: '+error.message);}
