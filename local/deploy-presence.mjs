import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {googleAccessToken} from './google-session.mjs';

const projectId = '1C_QQpi4ZyhS7PkfQhCCD9hC6z5J6WTy0t7F8jBzgzTfYLimPDiMo3BJ7';
const deploymentId = 'AKfycbz-yRCeTwX-zxgUVSTAdaRe6ILlnkYgasqBK_lrTMoDFrRnatFQl7YLSYoHZ774ekmIlA';
const root = path.resolve('backend/presence');
const release = process.argv.includes('--release');
const expectNcOff = process.argv.includes('--expect-nc-off');
const token = await googleAccessToken();
const json = async (url, method = 'GET', body) => {
  const response = await fetch('https://script.googleapis.com/v1/projects/' + projectId + url, {
    method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  if (!response.ok) throw new Error('Apps Script API: HTTP ' + response.status + ' em ' + method + ' ' + url);
  return response.json();
};
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const metadata = JSON.parse(await fs.readFile(path.join(root, '.clasp.json'), 'utf8'));
if (metadata.scriptId !== projectId) throw new Error('O projeto configurado não é o conector de celulares.');
const baseline = JSON.parse(await fs.readFile('local/presence-remote/source-hashes.json', 'utf8'));
const remote = await json('/content');
for (const file of remote.files) {
  const suffix = file.type === 'SERVER_JS' ? '.gs' : file.type === 'HTML' ? '.html' : '.json';
  if (baseline[file.name + suffix] !== hash(file.source)) throw new Error('O conector mudou no servidor: ' + file.name + '. Atualize a base antes de publicar.');
}
if (remote.files.length !== Object.keys(baseline).length) throw new Error('A lista de arquivos do conector mudou.');
const files = [];
for (const name of (await fs.readdir(root)).sort()) {
  if (!name.endsWith('.gs') && name !== 'appsscript.json') continue;
  const source = await fs.readFile(path.join(root, name), 'utf8');
  if (name.endsWith('.gs')) new vm.Script(source, { filename: name });
  else JSON.parse(source);
  files.push({ name: name.replace(/\.(gs|json)$/, ''), type: name.endsWith('.gs') ? 'SERVER_JS' : 'JSON', source });
}
const previous = await json('/deployments/' + deploymentId);
if (!previous.deploymentConfig?.versionNumber) throw new Error('Implantação do conector sem versão fixa.');
if (!previous.entryPoints?.some(entry => entry.entryPointType === 'WEB_APP')) throw new Error('A implantação selecionada não é o web app do conector.');
const summary = { target: 'Vammo Presence', previousVersion: previous.deploymentConfig.versionNumber, files: files.map(file => ({ name: file.name, bytes: Buffer.byteLength(file.source) })), bundleHash: hash(JSON.stringify(files)), release };
console.log(JSON.stringify(summary, null, 2));
if (!release) process.exit(0);
const base = 'https://script.google.com/macros/s/' + deploymentId + '/exec';
const beforeHealth=await(await fetch(base+'?action=phones.health')).json();
const previousNcEnabledBaseCount=beforeHealth.iagoNcEnabledBaseCount;
if(!beforeHealth.ok||!Number.isSafeInteger(previousNcEnabledBaseCount)||previousNcEnabledBaseCount<0)throw new Error('O conector não confirmou a configuração atual de NCs por base.');
if(expectNcOff&&previousNcEnabledBaseCount!==0)throw new Error('Há bases já liberadas. A publicação não alterou suas configurações.');
const expectedNcEnabledBaseCount=expectNcOff?0:previousNcEnabledBaseCount;
await fs.mkdir('local/presence-remote/release-backup', { recursive: true });
await fs.writeFile('local/presence-remote/release-backup/content.json', JSON.stringify(remote));
await fs.writeFile('local/presence-remote/release-backup/deployment.json', JSON.stringify(previous));
await json('/content', 'PUT', { files });
const version = await json('/versions', 'POST', { description: 'IAgo: chat com avatar, NCs e celulares por base e busca de fotos anterior a NC; preserva controles e orcamento' });
try {
  await json('/deployments/' + deploymentId, 'PUT', { deploymentConfig: { ...previous.deploymentConfig, versionNumber: version.versionNumber, description: 'Gestão de celulares e alertas · '+new Date().toISOString().slice(0,10) } });
  for (const action of ['phones.list','phones.access','phones.approvers.save','phones.enroll','phones.enroll.options','phones.location','phones.transfer','phones.reconcile','phones.lifecycle.detail','phones.lifecycle.execute','phones.lifecycle.reconcile','agent.settings','agent.chat','agent.base.settings','agent.list','agent.scan','agent.cart','agent.cart.analyze','agent.cart.status']) {
    const response = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ _action: action, credential: '' }) });
    const data = await response.json();
    if (data.ok !== false || data.error?.code !== 'AUTH_REQUIRED') throw new Error('O conector não confirmou a exigência de autenticação em '+action+'.');
  }
  // RDR summary (RdrDesvios.gs, 29/12/2026): without its key it must refuse. NOT_CONFIGURED while
  // the RDR_DESVIOS_KEY property is not set, AUTH_REQUIRED after. The new version takes a few
  // seconds to be served (the old one answers "acao desconhecida"): wait as the health check does.
  {
    let data = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      try { data = await (await fetch(base, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ _action: 'rdr.desvios', key: '' }) })).json(); } catch (_) { data = null; }
      if (data?.ok === false && ['AUTH_REQUIRED', 'NOT_CONFIGURED'].includes(data.error?.code)) break;
      if (attempt < 5) await new Promise(resolve => setTimeout(resolve, 3000));
    }
    if (data?.ok !== false || !['AUTH_REQUIRED', 'NOT_CONFIGURED'].includes(data.error?.code)) throw new Error('O resumo da RDR não confirmou a exigência da chave. Resposta: ' + JSON.stringify(data).slice(0, 200));
  }
  let health;
  for(let attempt=0;attempt<6;attempt++){
    try{health=await(await fetch(base+'?action=phones.health')).json();}catch(_){health=null;}
    if(health?.ok===true&&health.lifecycle===true&&health.physicalInventory===true&&health.repairReturn===true&&health.automaticDeviceNames===true&&health.damageApproval===true&&health.offboarding===true&&health.enrollment===true&&health.iagoChat===true&&health.iagoBackwardNc===true&&health.iagoBudget===true&&health.iagoBaseControls===true&&health.iagoMonthlyLimitUSD===43&&health.iagoNcEnabledBaseCount===expectedNcEnabledBaseCount&&health.peopleRegister===true&&health.cartAccessChecks===true)break;
    if(attempt<5)await new Promise(resolve=>setTimeout(resolve,3000));
  }
  if(health?.ok!==true||health.lifecycle!==true||health.physicalInventory!==true||health.repairReturn!==true||health.automaticDeviceNames!==true||health.damageApproval!==true||health.offboarding!==true||health.enrollment!==true)throw new Error('O conector não confirmou o inventário físico, o conserto, os nomes automáticos, a aprovação da avaria, o desligamento e o cadastro com QR.');
  if(health.iagoChat!==true||health.iagoBackwardNc!==true||health.iagoBudget!==true||health.iagoBaseControls!==true||health.iagoMonthlyLimitUSD!==43)throw new Error('O conector não confirmou os controles por base e o orçamento de US$43 do IAgo.');
  if(health.cartAccessChecks!==true)throw new Error('O conector não confirmou a conferência de login e aparelho dos carrinhos.');
  if(health.iagoNcEnabledBaseCount!==expectedNcEnabledBaseCount)throw new Error('As liberações de NCs mudaram durante a publicação. A versão anterior foi preservada.');
  // The dismissal list depends on the Metabase key in the script properties: report it, never hide it.
  if(health.offboardingSource!=='ok')console.warn('Aviso: a consulta de desligamentos respondeu "'+health.offboardingSource+'". Confira a propriedade METABASE_API_KEY do conector.');
  // New hires reach the recipient list from the mechanics register (29/12/2026).
  if(health.peopleRegister!==true)throw new Error('O conector não confirmou a lista de colaboradores ativos do mechanics.');
  if(health.peopleRegisterSource!=='ok')console.warn('Aviso: a consulta de colaboradores ativos respondeu "'+health.peopleRegisterSource+'". A lista de destinatários segue só com a planilha.');
  const report = { version: version.versionNumber, previousVersion: previous.deploymentConfig.versionNumber, deploymentId, bundleHash: summary.bundleHash, authRequired: true, lifecycle:true,automaticDeviceNames:true,damageApproval:true,offboarding:true,enrollment:true,offboardingSource:health.offboardingSource,peopleRegister:health.peopleRegister,peopleRegisterSource:health.peopleRegisterSource,iagoChat:health.iagoChat,iagoBackwardNc:health.iagoBackwardNc,iagoBudget:health.iagoBudget,iagoBaseControls:health.iagoBaseControls,previousNcEnabledBaseCount:previousNcEnabledBaseCount,iagoNcEnabledBaseCount:health.iagoNcEnabledBaseCount,iagoMonthlyLimitUSD:health.iagoMonthlyLimitUSD,realDeviceWrites: 0 };
  report.cartAccessChecks=health.cartAccessChecks;
  await fs.writeFile('local/presence-remote/release-backup/result.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} catch (error) {
  await json('/deployments/' + deploymentId, 'PUT', { deploymentConfig: previous.deploymentConfig });
  throw new Error('A publicação foi revertida para a versão anterior: ' + error.message);
}
