async(page)=>{
  const base='http://127.0.0.1:8837/',report=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));await page.context().setOffline(false);await page.setViewportSize({width:390,height:844});
  await page.goto(base);await page.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update();const w=r.installing||r.waiting;if(w&&w.state!=='activated')await new Promise(resolve=>w.addEventListener('statechange',()=>{if(['activated','redundant'].includes(w.state))resolve()}))});
  async function audit(name){
    await page.addScriptTag({path:'output/quality-tools/node_modules/axe-core/axe.min.js'});
    const data=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return {violations:r.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary})).slice(0,8)})),incomplete:r.incomplete.length}});
    report.push({name,...data});
  }
  async function login(route){await page.goto(base+route);const b=page.getByRole('button',{name:'Entrar na demonstração',exact:true}),resume=page.getByRole('button',{name:'Sou eu, continuar'});if(await b.isVisible())await b.click();else if(await resume.isVisible())await resume.click()}
  await page.goto(base+'vammo_cart_gestor.html');await audit('gestor login ou sessão');await login('vammo_cart_gestor.html');
  for(const panel of ['dashboard','carrinhos','nc','estoque','frota','agente']){await page.evaluate(id=>showPanel(id),panel);await page.waitForTimeout(200);await audit('gestor '+panel)}
  await page.evaluate(()=>showPanel('estoque'));await page.locator('#stock-control-root tbody button').first().click();await audit('formulário de conferência');await page.getByRole('button',{name:'Voltar',exact:true}).click();
  await login('vammo_cart_checkin.html');await audit('mecânico início');await page.getByRole('button',{name:'Reposições e recebimentos'}).click();await page.locator('#ncf-dialog h2').waitFor();await audit('mecânico recebimentos');
  return {report,errors};
}
