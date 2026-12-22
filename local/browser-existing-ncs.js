async (page) => {
  const results=[],writes=[],tools=['Marreta de borracha','Marreta 1kg'];
  const check=(name,ok)=>{if(!ok)throw new Error(name);results.push(name)};
  await page.route('https://script.google.com/**',route=>{
    const request=route.request(),url=new URL(request.url());
    if(request.method()==='POST')writes.push('POST');
    if(url.searchParams.get('action')!=='openNCs'||url.searchParams.get('cart')!=='OC 16')return route.fallback();
    const callback=url.searchParams.get('callback')||url.searchParams.get('cb'),data={ncs:tools.map(ferramenta=>({carrinho:'OC 16',ferramenta,motivo:'faltando',ts:'2026-12-21T09:11:13Z'}))};
    return route.fulfill({contentType:'application/javascript',body:callback?callback+'('+JSON.stringify(data)+');':JSON.stringify(data)});
  });
  await page.goto('http://127.0.0.1:8796/vammo_cart_checkin.html');
  await page.waitForFunction(()=>typeof S!=='undefined');
  await page.evaluate(()=>{S.mecanico='mecanico.teste@vammo.com';S.tipo='checkin';setCart('OC 16')});
  await page.waitForFunction(()=>S.carrinho==='OC 16'&&!S.ncChecking&&!S.cartChecking);
  check('both historical marreta NCs are inherited from the server',await page.evaluate(tools=>tools.every(tool=>S.ferramentas[tool]?._persistent&&S.ferramentas[tool]?.status==='nao_ok'),tools));
  await page.evaluate(()=>{goTo(SCREENS.indexOf('screen-checklist'));TOOLS.forEach((cat,i)=>{_clIdx=i;marcarTodasOk()});_clIdx=0;renderCurrentCategory()});
  check('an otherwise complete checklist can advance with historical NCs open',await page.locator('#btn-next').isEnabled());
  await page.evaluate(()=>setTool(encodeURIComponent('Marreta 1kg'),'ok'));
  check('marking an inherited NC as OK requires a photo of the found tool',await page.locator('#nc-tool-photo').isVisible());
  await page.getByRole('button',{name:'Voltar ao checklist',exact:true}).click();
  await page.waitForTimeout(650);await page.locator('#btn-next').click();
  await page.locator('#screen-fotos').waitFor({state:'visible'});
  check('the mechanic can reach photos without closing or duplicating the NC',await page.evaluate(tools=>tools.every(tool=>S.ferramentas[tool]?._persistent),tools));
  check('the check never submits a checklist, changes stock or closes an NC',writes.length===0);
  return {results,productionWrites:0};
}
