import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const token=JSON.parse(await fs.readFile(path.join(os.homedir(),'.clasprc.json'),'utf8')).tokens?.default?.access_token;
const id='14c4TbMQhHTFjhJbR5xz_FsFuivqyCVLAXsNbpHKqhpk',ranges=['Colaboradores!A1:F','Acessos!A1:B','Carrinhos!A1:B','Estoque!A1:D','Nao_Conformidades!A1:I'];
const query=new URLSearchParams({fields:'valueRanges(values)',valueRenderOption:'UNFORMATTED_VALUE'});for(const r of ranges)query.append('ranges',r);
const response=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+id+'/values:batchGet?'+query,{headers:{Authorization:'Bearer '+token}});
if(!response.ok){
  const base='https://script.google.com/macros/s/AKfycbx9npOLbFbx0rqiimfhMO35MHf9GMp7sgQX5D4SpDf_wm4jl88vi1CsI_7q0ZXNujeBBg/exec';
  const data=await Promise.all(['colabGet','estoqueRaw','allOpenNCs','cartsGet'].map(async action=>{const r=await fetch(base+'?action='+action);if(!r.ok)throw new Error('Consulta indisponível: '+action);const d=await r.json();if(d.error)throw new Error('Consulta recusada: '+action);return d}));
  const people=data[0].emails||[],stock=data[1].rows||[];
  console.log(JSON.stringify({readOnly:true,source:'existing-app-read-api',sheetsHttp:response.status,counts:{people:people.length,peopleWithoutBase:people.filter(p=>!p.base).length,stockRows:stock.length,invalidStockQuantities:stock.filter(p=>!Number.isSafeInteger(Number(p.qtd))).length,openNCs:(data[2].ncs||[]).length,carts:(data[3].carts||[]).length}}));
}else{
  const data=await response.json(),[people,access,carts,stock,ncs]=data.valueRanges.map(r=>(r.values||[]).slice(1));
  const counts={people:people.length,peopleWithoutBase:people.filter(r=>!r[2]).length,access:access.length,carts:carts.length,stockRows:stock.length,invalidStockQuantities:stock.filter(r=>!Number.isSafeInteger(Number(r[2]))).length,openNCs:ncs.filter(r=>r[1]&&!r[7]).length};
  console.log(JSON.stringify({readOnly:true,sheetsAccess:true,counts}));
}
