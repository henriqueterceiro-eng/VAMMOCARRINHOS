async (page) => {
  // Every backend call is intercepted before the local app opens. No live writes.
  const records = [
    { id: 'QA-IN-1', ts: new Date(Date.now() - 3600000).toISOString(), tipo: 'checkin', carrinho: 'MC 01', mecanico: 'Mecânico de teste', ferramentas: {}, fotos: {}, nc_count: 0 },
    { id: 'QA-OUT-1', ts: new Date(Date.now() - 7200000).toISOString(), tipo: 'checkout', carrinho: 'MC 02', mecanico: 'Mecânico de teste', ferramentas: {}, fotos: {}, nc_count: 0 }
  ];
  const ncs = [{ carrinho: 'MC 01', ferramenta: 'Alicate de corte', motivo: 'faltando', mecanico: 'Mecânico de teste', ts: new Date().toISOString() }];
  const calls = [];
  await page.unroute('https://script.google.com/**').catch(() => {});
  await page.route('https://script.google.com/**', async route => {
    const url = new URL(route.request().url());
    const action = url.searchParams.get('action');
    const callback = url.searchParams.get('callback') || url.searchParams.get('cb');
    calls.push({ action, method: route.request().method() });
    if (route.request().method() === 'POST') {
      const body = JSON.parse(route.request().postData());
      if (/^(phones|agent|ncFlow)\./.test(body._action || '')) return route.fulfill({ status:200,contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'NOT_CONFIGURED',message:'Instale a fixture privada deste cenário.'}}) });
      records.push({ ...body, fotos: { sup: 'https://example.invalid/sup.jpg', inf: 'https://example.invalid/inf.jpg', elv: 'https://example.invalid/elv.jpg' } });
      return route.fulfill({ status: 200, contentType: 'text/plain', body: JSON.stringify({ success: true }) });
    }
    let data = { ok: true, success: true, records: [], ncs: [], carts: [], logs: [], baixas: [], estornos: [], devices: [], estoque: {}, precos: {}, acessos: {}, supervisores: {}, grants: [] };
    if (action === 'sync') data = { success: true, records };
    if (action === 'registrosRange') data = { ok: true, regs: records };
    if (action === 'allOpenNCs' || action === 'openNCs') data = { ok: true, ncs: action === 'openNCs' && url.searchParams.get('cart') !== 'MC 01' ? [] : ncs };
    if (action === 'cartstatus') data = { status: 'free' };
    if (action === 'perfisGet') data = { ok: true, config: { cartPerfis: {}, perfis: {}, cartList: [] } };
    if (action === 'reporNC') { ncs.splice(0); data = { ok: true, success: true, updated: 1 }; }
    if (action === 'colabGet') data = { ok: true, emails: ['henrique.terceiro@vammo.com'] };
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: callback ? callback + '(' + JSON.stringify(data) + ');' : JSON.stringify(data) });
  });
  await page.route('https://accounts.google.com/**', route => {
    if (!route.request().url().includes('/gsi/client')) return route.abort();
    return route.fulfill({ contentType: 'application/javascript', body: `window.google={accounts:{id:{initialize(o){window.__qaGsiInitializations=(window.__qaGsiInitializations||0)+1;window.__qaLogin=o.callback},renderButton(el){const b=document.createElement('button');b.textContent='Entrar para teste';b.onclick=()=>window.__qaLogin({credential:'x.'+btoa(JSON.stringify({email:'henrique.terceiro@vammo.com',name:'Pessoa de teste',sub:'qa-actor',hd:'vammo.com',email_verified:true,exp:Math.floor(Date.now()/1000)+3600}))+'.x'});el.appendChild(b)},disableAutoSelect(){},prompt(){}}}};` });
  });
  await page.goto('http://127.0.0.1:8796/vammo_cart_gestor.html');
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.reload();
  console.log('Mock backend installed. All GAS and identity requests intercepted.');
}
