import fs from 'node:fs/promises';
import vm from 'node:vm';

// Keep the existing, privately pulled application intact. Only the dispatchers
// and the fail-open lock are patched; absence of any anchor stops the release.
export async function carrinhosBundle(remote) {
  const files = structuredClone(remote.files);
  const main = files.find(file => file.type === 'SERVER_JS' && /function (?:ncLegacyDoGet_|doGet)\(e\)/.test(file.source) && /function salvar\(data\)/.test(file.source));
  if (!main) throw new Error('Não foi encontrado o código principal esperado. Revise a versão remota.');
  const replacing = new Set(['NcStockDomain','NcStockApi','NcStockStorage','NcChecklist','NcGoogleAuth','NcForge']);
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
  const auth = (await fs.readFile('backend/presence/PhonesAuth.gs', 'utf8'))
    .replaceAll('PhonesDomain.fail', 'ncFlowFail_').replaceAll('PHONES_', 'NC_AUTH_').replaceAll('phones', 'ncAuth')
    .replaceAll('P_()', 'PropertiesService.getScriptProperties()')
    .replace('var sheet = SpreadsheetApp.openById(id), people = [], access = {};', 'var sheet = getSheet(), people = [], access = {};')
    .replaceAll('gestão de celulares', 'gestão de carrinhos');
  if (!auth.includes('var sheet = getSheet()')) throw new Error('A origem do diretório de contas mudou.');
  const additions = [];
  for (const name of ['NcStockDomain','NcStockApi','NcStockStorage','NcChecklist']) additions.push({name,type:'SERVER_JS',source:await fs.readFile('backend/carrinhos/'+name+'.gs','utf8')});
  additions.push({name:'NcGoogleAuth',type:'SERVER_JS',source:auth});
  additions.push({name:'NcForge',type:'SERVER_JS',source:await fs.readFile('backend/presence/Forge.gs','utf8')});
  const result = files.filter(file => !replacing.has(file.name)).concat(additions);
  for (const file of result) {
    if (file.type === 'SERVER_JS') new vm.Script(file.source, {filename:file.name+'.gs'});
    if (file.type === 'JSON') JSON.parse(file.source);
  }
  if (result.filter(file => /function doPost\(e\)/.test(file.source)).length !== 1) throw new Error('Dispatcher de gravação duplicado.');
  return result;
}
