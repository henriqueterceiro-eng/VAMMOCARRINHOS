(function () {
  window.makeDemoData = function (root) {
    const now=Date.now(),ago=hours=>new Date(now-hours*3600000).toISOString();
    const names=['Pedro','Ana','Lucas','Júlia','Bruno','Carla','Diego','Elisa'];
    const bases=['Mooca','Osasco','SBC','São Mateus','Campinas'],prefixes=['MC','OC','SC','SM','CP'];
    const people=names.map((name,i)=>({email:name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()+'.demo@vammo.com',name:name+' (demonstração)',base:'Mooca',active:true}));
    bases.slice(1).forEach((base,i)=>people.push({email:'pessoa.'+prefixes[i+1].toLowerCase()+'.demo@vammo.com',name:'Colaborador de teste '+base,base,active:true}));
    people.push({email:'gestor.demo@vammo.com',name:'Gestor de demonstração',base:'Mooca',active:true},{email:'lider.demo@vammo.com',name:'Líder de demonstração',base:'Mooca',active:true},{email:'joao.demo@vammo.com',name:'João (demonstração)',base:'Mooca',active:false});
    const carts=bases.flatMap((base,index)=>Array.from({length:index===0?8:index===1?4:3},(_,i)=>({nome:prefixes[index]+' '+String(i+1).padStart(2,'0'),base})));
    carts.push(...Array.from({length:32},(_,i)=>({nome:'MC '+String(i+9).padStart(2,'0'),base:'Mooca'})));
    const tools=window.DEMO_TOOLS.flatMap(category=>category.items);
    const photos=kind=>Object.fromEntries(['sup','inf','elv'].map(slot=>[slot,new URL('demo-images/'+kind+'.svg',root).href]));
    const checklist=missing=>Object.fromEntries(tools.map(tool=>[tool,{status:tool===missing?'nao_ok':'ok',motivo:tool===missing?'faltando':null}]));
    const records=carts.map((cart,index)=>({id:'DEMO-REG-'+index,ts:ago(.15+index*.1),tipo:index>=21||index%3===1?'checkout':'checkin',carrinho:cart.nome,turno:'Manhã',mecanico:(cart.base==='Mooca'?people[index%8]:people[8+bases.indexOf(cart.base)-1]).email,ferramentas:checklist(index===2?'Alicate de corte':index===5?'Combinada 10mm':null),fotos:photos(index===2?'after':'before'),assinatura:true,nc_count:index===2||index===5?1:0}));
    const investigation=[
      {id:'DEMO-ANTES',ts:ago(54),tipo:'checkin',carrinho:'MC 03',mecanico:people[2].email,ferramentas:checklist(null),fotos:photos('before'),nc_count:0},
      {id:'DEMO-LACUNA',ts:ago(48),tipo:'checkout',carrinho:'MC 03',mecanico:people[2].email,ferramentas:checklist(null),fotos:photos('uncertain'),nc_count:0},
      {id:'DEMO-SINAL',ts:ago(30),tipo:'checkin',carrinho:'MC 03',mecanico:people[3].email,ferramentas:checklist('Alicate de corte'),fotos:photos('after'),nc_count:1}
    ];
    records.push(...investigation);records.sort((a,b)=>Date.parse(b.ts)-Date.parse(a.ts));
    const facts={};
    records.forEach(record=>{facts[record.id]={state:'complete',images:['sup','inf','elv'].map(slot=>({slot,url:record.fotos[slot]})),observations:tools.map(tool=>({tool,state:record.id==='DEMO-LACUNA'?'uncertain':record.ferramentas[tool]?.motivo==='faltando'?'not_visible':'visible',confidence:.96,slots:['sup'],note:record.id==='DEMO-LACUNA'?'Cenário simulado: área coberta, análise inconclusiva.':'Observação simulada para testar o fluxo. Nenhuma IA foi executada.'}))}});
    const ncs=records.filter(record=>record.id==='DEMO-SINAL'||record.id==='DEMO-REG-5').map(record=>({id:'NC-'+record.id,recId:record.id,carrinho:record.carrinho,ferramenta:record.carrinho==='MC 03'?'Alicate de corte':'Combinada 10mm',motivo:'faltando',mecanico:record.mecanico,ts:record.ts}));
    const devices=Array.from({length:9},(_,i)=>({id:String(101+i),deviceId:String(101+i),number:'CEL-DEMO-'+String(i+1).padStart(2,'0'),description:(people[i].email)+'\nAparelho fictício para testes',serial:i===7?'SERIAL-DEMO-103':'SERIAL-DEMO-'+(101+i),imei:'0000000000'+String(101+i),base:i===8?'Osasco':'Mooca',lastUpdate:now-(i===2?35*86400000:i===3?36*3600000:60000),battery:i===1?3:i===3?8:88-i*5,online:i!==2&&i!==3,lat:i===0?-23.55:null,lon:i===0?-46.63:null,locTs:i===0?now-40*60000:null,locFonte:i===0?'Rede':''}));
    devices[6].description='joao.demo@vammo.com\nAparelho fictício para teste de devolução';
    devices[8].description='cadastro.incorreto.demo@vammo.com\nExemplo de cadastro inconsistente';
    const estoque=Object.fromEntries([...bases,'Estoque Mooca'].map(base=>[base,Object.fromEntries(tools.map((tool,i)=>[tool,i%7===0?2:8+i%4]))]));
    return {version:2,createdAt:ago(0),people,carts,records,facts,ncs,devices,links:{},operations:{},alerts:{},reviews:[],logs:[],grants:[],estoque,precos:Object.fromEntries(tools.map((tool,i)=>[tool,25+i*3])),profiles:{perfis:{'Diagnóstico':tools.slice(0,6),'Qualidade':tools.slice(0,4)},carrinhos:{'SC 01':'Diagnóstico'},cartList:carts},config:{enabled:true,visionEnabled:true,visionReady:true,keyReady:true,dailyLimit:40,lookbackDays:90,limits:AgentDomain.settings({}),lastRun:{at:ago(0),phones:'ok',vision:'ok'}}};
  };
})();
