async(page)=>{
  const results=[],errors=[],check=(name,ok)=>{if(!ok)throw new Error(name);results.push(name)};
  page.on('pageerror',e=>errors.push(e.message));await page.getByRole('button',{name:'Entrar para teste',exact:true}).click();
  await page.evaluate(()=>{
    window.__phoneFault='timeoutList';window.__phoneTransferIds=[];window.__originalPhoneFetch=window.fetch;window.__originalPhoneTimer=window.setTimeout;
    window.setTimeout=function(fn,delay,...args){return window.__originalPhoneTimer(fn,delay===45000&&['timeoutList','timeoutTransfer'].includes(window.__phoneFault)?200:delay,...args)};
    window.fetch=async function(url,options){
      let body={};try{body=JSON.parse(options?.body||'{}')}catch(_){}
      if(body._action==='phones.transfer')window.__phoneTransferIds.push(body.operationId);
      if(body._action==='phones.list'&&window.__phoneFault==='timeoutList'||body._action==='phones.transfer'&&window.__phoneFault==='timeoutTransfer')return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('signal is aborted without reason','AbortError')),{once:true}));
      if(body._action==='phones.location'&&window.__phoneFault==='gpsUnavailable')return new Response(JSON.stringify({ok:false,error:{code:'LOCATION_UNAVAILABLE',message:'Localização temporariamente indisponível.'}}),{headers:{'Content-Type':'application/json'}});
      const response=await window.__originalPhoneFetch(url,options);
      if(body._action==='phones.location'&&window.__phoneFault==='holdLocation'){const text=await response.text();return new Promise(resolve=>window.__releasePhoneLocation=()=>resolve(new Response(text,{headers:{'Content-Type':'application/json'}})))}
      return response;
    };
  });
  await page.getByRole('button',{name:'Gestão de celulares',exact:true}).click();await page.waitForFunction(()=>document.getElementById('phones-message').textContent.includes('demorou'));
  check('a real AbortError is explained without exposing the browser exception',await page.locator('#phones-message').textContent().then(t=>!t.includes('signal is aborted')));
  check('timeout releases the refresh control for recovery',await page.locator('#phones-refresh').isEnabled());
  await page.evaluate(()=>window.__phoneFault='normal');await page.locator('#phones-refresh').click();await page.waitForFunction(()=>document.querySelectorAll('.phone-card').length===3);
  check('retry loads the directory after the failed request',await page.locator('#phones-content').isVisible());
  let second=page.locator('.phone-card').filter({has:page.getByRole('heading',{name:'Celular 102',exact:true})});await second.getByRole('button',{name:'Localizar',exact:true}).click();await page.locator('#phones-map iframe').waitFor();
  check('a phone without cached GPS can request its own last position',await page.locator('#phones-map-title').textContent().then(t=>t.endsWith('102'))&&await page.locator('#phones-map').textContent().then(t=>t.includes('GPS')));await page.getByRole('button',{name:'Fechar mapa',exact:true}).click();
  const third=page.locator('.phone-card').filter({has:page.getByRole('heading',{name:'Celular 201',exact:true})}),first=page.locator('.phone-card').filter({has:page.getByRole('heading',{name:'Celular 101',exact:true})});
  await page.evaluate(()=>window.__phoneFault='holdLocation');await third.getByRole('button',{name:'Localizar',exact:true}).click();await page.waitForFunction(()=>typeof window.__releasePhoneLocation==='function');await page.getByRole('button',{name:'Fechar mapa',exact:true}).click();await first.getByRole('button',{name:'Localizar',exact:true}).click();await page.evaluate(()=>window.__releasePhoneLocation());await page.waitForTimeout(100);
  check('a late GPS response cannot replace another phone map',await page.locator('#phones-map-title').textContent().then(t=>t.endsWith('101')));await page.getByRole('button',{name:'Fechar mapa',exact:true}).click();
  await page.evaluate(()=>window.__phoneFault='gpsUnavailable');await third.getByRole('button',{name:'Localizar',exact:true}).click();await page.getByText('Localização temporariamente indisponível.',{exact:true}).waitFor();check('GPS failure keeps the phone directory usable',await page.locator('.phone-card').count()===3&&await page.locator('#phones-content').isVisible());await page.getByRole('button',{name:'Fechar mapa',exact:true}).click();
  await page.evaluate(()=>window.__phoneFault='timeoutTransfer');await second.getByRole('button',{name:'Alterar responsável',exact:true}).click();await page.locator('#phone-recipient').selectOption('pedro.teste@vammo.com');await page.locator('#phone-transfer-reason').fill('Entrega física no cenário de falha de rede');await page.locator('#phone-receipt').check();await page.getByRole('button',{name:'Confirmar alteração',exact:true}).click();await second.getByRole('button',{name:'Conferir atualização',exact:true}).waitFor();
  check('a transfer timeout remains pending instead of being discarded',await page.evaluate(()=>window.__qaPhonesStats()).then(s=>s.writes===0));
  await page.evaluate(()=>window.__phoneFault='normal');await second.getByRole('button',{name:'Conferir atualização',exact:true}).click();await page.waitForFunction(()=>document.getElementById('phones-message').textContent.includes('não foi duplicada'));
  check('recovery keeps the same operation ID and produces exactly one write',await page.evaluate(async()=>window.__phoneTransferIds.length===2&&window.__phoneTransferIds[0]===window.__phoneTransferIds[1]&&(await window.__qaPhonesStats()).writes===1));
  await page.evaluate(()=>{window.fetch=window.__originalPhoneFetch;window.setTimeout=window.__originalPhoneTimer});check('the timeout and location recovery flows raise no JS errors',errors.length===0);return {passed:results.length,results,errors,productionWrites:0};
}
