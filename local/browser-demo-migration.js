async(page)=>{
  const base='http://127.0.0.1:8837/';await page.context().setOffline(false);await page.goto(base+'vammo_cart_gestor.html');
  const before=await page.evaluate(()=>{
    const state=VammoDemo.getState(),extra=c=>c.base==='Mooca'&&Number(c.nome.split(' ')[1])>8,names=new Set(state.carts.filter(extra).map(c=>c.nome));
    const ids=state.records.filter(r=>names.has(r.carrinho)).map(r=>r.id);state.carts=state.carts.filter(c=>!extra(c));state.records=state.records.filter(r=>!names.has(r.carrinho));ids.forEach(id=>delete state.facts[id]);state.profiles.cartList=state.carts;state.version=1;
    state.reviews.push({alertId:'migration-test',note:'Conferência de teste preservada',actor:'gestor.demo@vammo.com'});
    localStorage.setItem('server',JSON.stringify(state));localStorage.setItem('vammo_carts',JSON.stringify(state.carts));
    return {links:state.links,operations:state.operations,recordIds:state.records.map(r=>r.id)};
  });
  await page.reload();const after=await page.evaluate(()=>VammoDemo.getState());
  const checks={fortyCarts:after.carts.filter(c=>c.base==='Mooca').length===40,version:after.version===2,reviews:after.reviews.some(r=>r.alertId==='migration-test'),links:JSON.stringify(before.links)===JSON.stringify(after.links),operations:JSON.stringify(before.operations)===JSON.stringify(after.operations),records:before.recordIds.every(id=>after.records.some(r=>r.id===id))};
  if(Object.values(checks).some(v=>!v))throw new Error('Migration failed: '+JSON.stringify(checks));return {passed:Object.keys(checks).length,checks};
}
