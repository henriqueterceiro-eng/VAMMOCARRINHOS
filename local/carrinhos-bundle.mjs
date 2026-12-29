import fs from 'node:fs/promises';
import vm from 'node:vm';

// Aparelho do registro (29/12/2026): pares [trecho no ar, trecho remendado], aplicados em ordem.
// Exportado para o teste partir do código sem o remendo depois que ele já está no ar.
const CART_DEVICE_ROW = "[id, data.tipo||'', data.carrinho||'', data.turno||'', data.mecanico||'', data.nc_count||0, data.ts||'', fotoSup||'', fotoInf||'', fotoElv||'']";
export const CART_DEVICE_ANCHORS = Object.freeze([
  ['shR.appendRow(' + CART_DEVICE_ROW + ');', 'ncDeviceHeader_(shR);\n      shR.appendRow(' + CART_DEVICE_ROW + '.concat(ncDeviceCells_(ncDeviceOf_(data))));'],
  ['assinatura:!!data.assinatura, ferramentas:ncFlowChecklistFields_(data) };', 'assinatura:!!data.assinatura, ferramentas:ncFlowChecklistFields_(data) };\n  var ncDevice = ncDeviceOf_(data);\n  if (ncDevice.imei || ncDevice.numero) rec.aparelho = ncDevice;'],
  ['velho.assinatura = !!(velho.assinatura || rec.assinatura);', 'velho.assinatura = !!(velho.assinatura || rec.assinatura);\n      if (rec.aparelho && !velho.aparelho) velho.aparelho = rec.aparelho;'],
  ["nc_origins:p.nc_origins||'',", "nc_origins:p.nc_origins||'', aparelho_imei:p.aparelho_imei||'', aparelho_num:p.aparelho_num||'',"],
  ['var rowsRR = shRR.getRange(2, 1, shRR.getLastRow() - 1, 7).getValues();', 'var rowsRR = shRR.getRange(2, 1, shRR.getLastRow() - 1, 7).getValues();\n      var devRR = ncDeviceColumns_(shRR);'],
  ["mecanico: String(rowRR[4] || '').toLowerCase().trim()\n        });", "mecanico: String(rowRR[4] || '').toLowerCase().trim()\n        });\n        if (devRR && devRR[jRR] && (devRR[jRR][0] || devRR[jRR][1])) { regsRR[regsRR.length - 1].imei = String(devRR[jRR][0] || ''); regsRR[regsRR.length - 1].aparelho = String(devRR[jRR][1] || ''); }"]
].map(pair => Object.freeze(pair)));

// Keep the existing, privately pulled application intact. Only the dispatchers
// and the fail-open lock are patched; absence of any anchor stops the release.
export async function carrinhosBundle(remote) {
  const files = structuredClone(remote.files);
  const main = files.find(file => file.type === 'SERVER_JS' && /function (?:ncLegacyDoGet_|doGet)\(e\)/.test(file.source) && /function salvar\(data\)/.test(file.source));
  if (!main) throw new Error('Não foi encontrado o código principal esperado. Revise a versão remota.');
  const replacing = new Set(['NcStockDomain','NcStockApi','NcStockStorage','NcChecklist','NcGoogleAuth','NcForge','CartDevice']);
  const alreadyPatched = files.some(file => file.name === 'NcStockApi');
  if (!alreadyPatched) {
    if ((main.source.match(/function doGet\(e\)/g) || []).length !== 1 || (main.source.match(/function doPost\(e\)/g) || []).length !== 1) throw new Error('Dispatchers ambíguos.');
    main.source = main.source.replace('function doGet(e)', 'function ncLegacyDoGet_(e)').replace('function doPost(e)', 'function ncLegacyDoPost_(e)');
    const lock = 'try { lock.waitLock(20000); temLock = true; } catch (eL) {}';
    if (!main.source.includes(lock)) throw new Error('O lock de salvar mudou. Revise antes de publicar.');
    main.source = main.source.replace(lock, "try { lock.waitLock(20000); temLock = true; } catch (eL) { throw new Error('BUSY: outra gravação está em andamento; tente novamente'); }");
  }
  main.source = main.source.replace('est[b][f] = Number(rows[i][2]) || 0;', 'est[b][f] = (est[b][f] || 0) + (Number(rows[i][2]) || 0);');
  if (!main.source.includes('ncFlowCovered_(')) {
    const anchor='if (jaTem) continue; // dedup';
    if (main.source.includes('function criaNCs_')&&!main.source.includes(anchor)) throw new Error('A criação de NCs mudou. Revise a proteção de registros atrasados.');
    main.source=main.source.replace(anchor,anchor+'\n      if (ncFlowCovered_(ncRows, cartKey, ferr, data.ts)) continue;');
  }
  main.source=main.source.replace('ncFlowCovered_(ncRows, cartKey, ferr, data.ts)', 'ncFlowCovered_(ncRows, cartKey, ferr, data.ts, ncFlowInherited_(data,ferr))');
  const originsAnchor="nc_count:parseInt(p.nc_count)||0, nc_list:p.nc_list||'',";
  if(!main.source.includes('nc_origins:p.nc_origins')){
    if(main.source.includes('function criaNCs_')&&!main.source.includes(originsAnchor))throw new Error('O fallback de checklist mudou. Revise a origem das NCs antes de publicar.');
    main.source=main.source.replace(originsAnchor,originsAnchor+" nc_origins:p.nc_origins||'',");
  }
  if(main.source.includes('function criaNCs_')&&!main.source.includes('ferramentas:data.ferramentas||{}')&&!main.source.includes('ferramentas:ncFlowChecklistFields_(data)'))throw new Error('O salvamento do checklist mudou. Revise a preservação dos registros com evidência.');
  main.source=main.source.replace('ferramentas:data.ferramentas||{}','ferramentas:ncFlowChecklistFields_(data)');
  // Aparelho do registro (29/12/2026): IMEI e número do celular no JSON, no fim da aba Registros
  // (K:L, depois de Foto_Elv) e na leitura por período que o Presence usa para achar quem usa cada celular.
  if (main.source.includes("aba('Registros'") && !main.source.includes('ncDeviceOf_(')) {
    for (const [from, to] of CART_DEVICE_ANCHORS) {
      if (main.source.split(from).length !== 2) throw new Error('O registro de carrinho mudou e a gravação do aparelho não tem onde entrar. Revise antes de publicar: ' + from.slice(0, 70));
      main.source = main.source.split(from).join(to);
    }
  }
  let auth = (await fs.readFile('backend/presence/PhonesAuth.gs', 'utf8'))
    .replaceAll('PhonesDomain.fail', 'ncFlowFail_').replaceAll('PHONES_', 'NC_AUTH_').replaceAll('phones', 'ncAuth')
    .replaceAll('P_()', 'PropertiesService.getScriptProperties()')
    .replace('var sheet = SpreadsheetApp.openById(id), people = [], access = {};', 'var sheet = getSheet(), people = [], access = {};')
    .replaceAll('gestão de celulares', 'gestão de carrinhos');
  if (!auth.includes('var sheet = getSheet()')) throw new Error('A origem do diretório de contas mudou.');
  // Since 22/12/2026 the phones login calls PhonesDomain (damage approvers), which this server does not have:
  // shipping it would break every NC login with "PhonesDomain is not defined". Keep the login that is live and say so.
  const notes = [];
  if (/\bPhonesDomain\./.test(auth)) {
    const live = files.find(file => file.name === 'NcGoogleAuth' && file.type === 'SERVER_JS');
    if (!live || /\bPhonesDomain\./.test(live.source)) throw new Error('O login dos celulares depende de PhonesDomain, que o servidor de carrinhos não tem, e não há login em uso para manter.');
    auth = live.source;
    notes.push('NcGoogleAuth mantido como está no ar: o login dos celulares passou a depender de PhonesDomain.');
  }
  const additions = [];
  for (const name of ['NcStockDomain','NcStockApi','NcStockStorage','NcChecklist','CartDevice']) additions.push({name,type:'SERVER_JS',source:await fs.readFile('backend/carrinhos/'+name+'.gs','utf8')});
  additions.push({name:'NcGoogleAuth',type:'SERVER_JS',source:auth});
  additions.push({name:'NcForge',type:'SERVER_JS',source:await fs.readFile('backend/presence/Forge.gs','utf8')});
  const result = files.filter(file => !replacing.has(file.name)).concat(additions);
  // The NC writes call the Sheets REST API with the script token. In the script's default Cloud project
  // that API is only enabled when the Sheets advanced service is declared (28/12: every NC write failed without it).
  const manifestFile = result.find(file => file.type === 'JSON' && file.name === 'appsscript');
  if (!manifestFile) throw new Error('O manifesto do servidor não foi encontrado.');
  const manifest = JSON.parse(manifestFile.source);
  if (!(manifest.oauthScopes || []).includes('https://www.googleapis.com/auth/spreadsheets')) throw new Error('O manifesto perdeu a permissão de planilhas.');
  manifest.dependencies = manifest.dependencies || {};
  const services = manifest.dependencies.enabledAdvancedServices = manifest.dependencies.enabledAdvancedServices || [];
  if (!services.some(service => service.serviceId === 'sheets')) services.push({ userSymbol: 'Sheets', serviceId: 'sheets', version: 'v4' });
  manifestFile.source = JSON.stringify(manifest, null, 2);
  for (const file of result) {
    if (file.type === 'SERVER_JS') new vm.Script(file.source, {filename:file.name+'.gs'});
    if (file.type === 'JSON') JSON.parse(file.source);
  }
  if (result.filter(file => /function doPost\(e\)/.test(file.source)).length !== 1) throw new Error('Dispatcher de gravação duplicado.');
  // The syntax check above does not see a missing global: PhonesDomain exists only on the phones server.
  const orphan = result.find(file => file.type === 'SERVER_JS' && /\bPhonesDomain\./.test(file.source));
  if (orphan) throw new Error(orphan.name + ' chama PhonesDomain, que não existe no servidor de carrinhos.');
  result.notes = notes;
  return result;
}
