async (page) => {
  // Offboarding (dismissed owner → collect → receive → wipe → reactivation QR → release) and
  // Headwind registration with QR. Fictitious API on 127.0.0.1:8797; no production calls.
  const base='http://127.0.0.1:8796/',mock='http://127.0.0.1:8797',results=[],errors=[];
  const check=(name,ok)=>{if(!ok)throw new Error(name);results.push(name);};
  page.on('pageerror',error=>errors.push(error.message));
  const control=async input=>(await page.request.post(mock+'/control',{data:input})).json();
  const stats=async()=>(await page.request.get(mock+'/stats')).json();
  await page.request.post(mock+'/reset',{data:{naming:true,terminated:{'pessoa.demo@vammo.com':'2026-12-18'}}});
  await control({configOf:{'1':7}});
  await page.route('https://script.google.com/**',async route=>{
    if(route.request().method()!=='POST')return route.fallback();
    const input=JSON.parse(route.request().postData());if(!String(input._action).startsWith('phones.'))return route.fallback();
    const response=await page.request.post(mock+'/api',{data:input});
    return route.fulfill({status:response.status(),contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:await response.text()});
  });
  const openPhones=async(mobile=false)=>{
    const login=page.getByRole('button',{name:'Entrar para teste',exact:true}),resume=page.getByRole('button',{name:'Sou eu, continuar'});
    await page.waitForLoadState('networkidle');if(await login.isVisible())await login.click();else if(await resume.isVisible())await resume.click();
    if(mobile){await page.locator('button.hamburger').click();await page.evaluate(()=>showPanel('frota'));}
    else await page.getByRole('button',{name:'Gestão de celulares',exact:true}).click();
    await page.locator('.phone-card').first().waitFor();
  };
  await page.setViewportSize({width:1440,height:1000});
  await page.goto(base+'vammo_cart_gestor.html');await openPhones();
  const card=id=>page.locator('.phone-card').filter({has:page.getByRole('heading',{name:'Celular '+id,exact:true})});
  const dialog=page.locator('#phones-lifecycle-dialog'),board=page.locator('#phones-base-board'),enroll=page.locator('#phones-dialog');
  const tile=name=>board.locator('.phones-board-tile').filter({has:page.getByRole('heading',{name,exact:true})});
  const refresh=async()=>{await page.locator('#phones-refresh').click();await page.waitForFunction(()=>!document.getElementById('phones-refresh').disabled);};
  const close=async()=>{await dialog.getByRole('button',{name:'Fechar',exact:true}).click();};
  // The fictitious API returns placeholder bytes; for the screenshots only, draw a real QR in their place.
  const realQr=async selector=>{await page.evaluate(selector=>new Promise(resolve=>{const img=document.querySelector(selector),box=document.createElement('div');new QRCode(box,{text:'https://exemplo.invalid/qr-ficticio',width:320,height:320});img.onload=resolve;img.src=box.querySelector('canvas').toDataURL('image/png');}),selector);};

  // 1. The dismissed owner is flagged on the card and counted on the board.
  const warning=card('1').locator('.phone-offboarding');
  check('the card shows the dismissal date and the overdue 48-hour deadline',(await warning.textContent()).includes('Colaborador desligado em 18/12/2026')&&(await warning.textContent()).includes('Recolher o celular até 20/12/2026 (atrasado 2 dias)')&&await warning.evaluate(node=>node.classList.contains('is-late')));
  check('the board counts phones to collect and those past the deadline',(await tile('Mooca').locator('[data-phone-board=collect] strong').textContent())==='1'&&(await tile('Mooca').locator('[data-phone-board=collect]').textContent()).includes('1 fora do prazo'));
  check('the board says where the dismissals come from and how old the check is',(await board.locator('.phones-board-source').textContent()).startsWith('Desligamentos conferidos no cadastro da manutenção há'));
  check('the summary line counts phones to collect',(await page.locator('#phones-lifecycle-summary').textContent()).includes('1 de desligados a recolher'));
  check('central management sees the registration button',await page.locator('#phones-enroll').isVisible());
  await card('1').screenshot({path:'output/playwright/celulares-cartao-desligado.png'});
  await tile('Mooca').locator('[data-phone-board=collect]').click();
  check('the board opens the list filtered to phones to collect',await page.locator('#phones-filter').inputValue()==='life:collect'&&await page.locator('.phone-card').count()===1);
  await page.screenshot({path:'output/playwright/celulares-desligado-a-recolher.png',fullPage:false});
  await page.locator('#phones-filter').selectOption('');

  // 2. The base leader collects the phone.
  await control({asRole:'leader'});await refresh();
  check('a base leader does not see the registration button',!(await page.locator('#phones-enroll').isVisible()));
  await card('1').getByRole('button',{name:'Recolher celular',exact:true}).click();
  await dialog.locator('#pl-physical').waitFor();
  check('the warning opens straight into the collection form',(await dialog.locator('h2').textContent())==='Recolhimento por desligamento'&&(await dialog.textContent()).includes('Desligado em 18/12/2026 no cadastro da manutenção'));
  await dialog.getByRole('button',{name:'Recolher celular',exact:true}).click();
  check('the physical confirmation is required before collecting',await dialog.locator('#pl-physical').evaluate(node=>!node.validity.valid)&&(await stats()).writes===0);
  await dialog.locator('#pl-physical').check();await dialog.getByRole('button',{name:'Recolher celular',exact:true}).click();
  await dialog.locator('.pl-situation').waitFor();
  let s=await stats(),phone=s.devices.find(d=>d.deviceId==='1');
  check('collecting removes the owner and holds the phone for central management',phone.ownerEmail===''&&phone.lifecycle.status==='offboarding'&&phone.lifecycle.custody==='base'&&s.writes===1);
  check('the leader is told what happens next and cannot receive it',(await dialog.textContent()).includes('A gestão central recebe, zera, reativa no Headwind')&&await dialog.getByRole('button',{name:'Receber celular recolhido',exact:true}).count()===0);
  await close();
  check('the card no longer asks to collect and the board counts it as collected',await card('1').locator('.phone-offboarding').count()===0&&(await tile('Mooca').textContent()).includes('1 recolhido(s) aguardando reset'));
  check('the transfer is blocked while the phone is in the offboarding flow',await card('1').getByRole('button',{name:'Alterar responsável',exact:true}).isDisabled());

  // 3. Central management receives, wipes, reactivates with the QR and releases.
  await control({asRole:'admin'});await refresh();
  await card('1').getByRole('button',{name:'Avaria e conserto',exact:true}).click();
  await dialog.getByRole('button',{name:'Receber celular recolhido',exact:true}).click();
  await dialog.locator('#pl-physical').check();await dialog.getByRole('button',{name:'Receber celular recolhido',exact:true}).click();
  await dialog.getByRole('button',{name:'Zerar o celular (reset de fábrica)',exact:true}).waitFor();
  check('receiving keeps the reservation step out of an offboarding case',await dialog.getByRole('button',{name:'Reservar substituto',exact:true}).count()===0&&await dialog.getByRole('button',{name:'Cancelar recolhimento',exact:true}).count()===1);
  await dialog.getByRole('button',{name:'Zerar o celular (reset de fábrica)',exact:true}).click();
  check('the wipe form explains the manual reset and the Google account check',(await dialog.textContent()).includes('não apaga celulares à distância')&&(await dialog.textContent()).includes('bloqueiam a restauração pelo menu')&&await dialog.locator('#pl-account').count()===1);
  await page.screenshot({path:'output/playwright/celulares-zerar-formulario.png'});
  await dialog.locator('#pl-physical').check();await dialog.getByRole('button',{name:'Zerar o celular (reset de fábrica)',exact:true}).click();
  check('the account check is required',await dialog.locator('#pl-account').evaluate(node=>!node.validity.valid));
  await dialog.locator('#pl-account').check();await dialog.getByRole('button',{name:'Zerar o celular (reset de fábrica)',exact:true}).click();
  await dialog.getByRole('button',{name:'QR para reativar no Headwind',exact:true}).waitFor();
  check('after the wipe the phone waits for reactivation and tests',(await dialog.locator('.pl-situation').textContent()).includes('Aguardando configuração/testes')&&(await dialog.textContent()).includes('Reset de fábrica confirmado'));
  await dialog.getByRole('button',{name:'QR para reativar no Headwind',exact:true}).click();
  const reQr=dialog.locator('.phone-qr img');await reQr.waitFor();
  check('the reactivation QR uses the stock name the phone received when it was collected',/^QR de ativação do celular Reserva Mooca \d+$/.test(await reQr.getAttribute('alt'))&&(await reQr.getAttribute('src')).startsWith('data:image/png;base64,')&&(await dialog.textContent()).includes('no mesmo cadastro de antes'));
  check('the QR warns it is for one phone only',(await dialog.textContent()).includes('Use este QR em um único celular'));
  await realQr('#phones-lifecycle-dialog .phone-qr img');await page.screenshot({path:'output/playwright/celulares-qr-reativar.png'});
  await dialog.getByRole('button',{name:'Configurar, testar e liberar',exact:true}).click();
  await page.locator('#pl-note').fill('Reativado pelo QR e testado');await page.locator('#pl-tests').check();await dialog.locator('#pl-physical').check();
  check('the release text speaks of the collected phone',(await dialog.textContent()).includes('Conferi que este é o mesmo celular recolhido'));
  await dialog.getByRole('button',{name:'Configurar, testar e liberar',exact:true}).click();
  await dialog.getByRole('button',{name:'Registrar nova avaria',exact:true}).waitFor();
  s=await stats();phone=s.devices.find(d=>d.deviceId==='1');
  check('the released phone is available in the base stock',phone.lifecycle.status==='normal'&&phone.responsibilityStatus==='available'&&phone.base==='Mooca'&&phone.ownerEmail===''&&s.writes===1);
  await dialog.locator('.pl-history summary').click();
  const historyText=await dialog.locator('.pl-history').textContent();
  check('the history names collect, receive, wipe and release',['Recolher celular de desligado','Receber celular recolhido','Zerar o celular (reset de fábrica)','Configurar, testar e liberar'].every(text=>historyText.includes(text)));
  await close();

  // 4. Registration of a new stock phone with QR, including a lost reply.
  await page.locator('#phones-enroll').click();
  await enroll.locator('#phones-enroll-config').waitFor();
  check('the configuration of the chosen base comes preselected and configurations without QR are disabled',await enroll.locator('#phones-enroll-base').inputValue()==='Mooca'&&await enroll.locator('#phones-enroll-config').inputValue()==='7'&&await enroll.locator('#phones-enroll-config option[value="8"]').isDisabled());
  await enroll.getByRole('button',{name:'Criar cadastro e gerar QR',exact:true}).click();
  const newQr=enroll.locator('.phone-qr img');await newQr.waitFor();
  s=await stats();
  check('a new registration is created once, with the next free stock name of the base (the collected phone already holds Reserva Mooca 1)',(await enroll.locator('h2').textContent())==='Celular cadastrado: Reserva Mooca 2'&&s.devices.find(d=>d.deviceId==='1').number==='Reserva Mooca 1'&&s.mdmCreates===1&&(await newQr.getAttribute('src')).startsWith('data:image/png;base64,'));
  await realQr('#phones-dialog .phone-qr img');await page.screenshot({path:'output/playwright/celulares-cadastro-qr.png'});
  await enroll.getByRole('button',{name:'Cadastrar outro celular',exact:true}).click();
  await enroll.locator('#phones-enroll-config').waitFor();
  await control({createReplyLoss:true});
  await enroll.getByRole('button',{name:'Criar cadastro e gerar QR',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('phones-enroll-message')?.dataset.error==='true');
  check('a lost reply tells the person to retry without duplicating',(await enroll.locator('#phones-enroll-message').textContent()).includes('o mesmo cadastro será conferido, sem duplicar'));
  await control({createReplyLoss:false});
  await enroll.getByRole('button',{name:'Criar cadastro e gerar QR',exact:true}).click();
  await newQr.waitFor();
  s=await stats();
  check('the retry confirms the same registration instead of creating another',(await enroll.locator('h2').textContent())==='Celular cadastrado: Reserva Mooca 3'&&s.mdmCreates===2);
  await enroll.getByRole('button',{name:'Fechar cadastro'}).click();
  await page.waitForFunction(()=>[...document.querySelectorAll('.phone-card h2')].some(node=>node.textContent==='Celular 102'));
  check('the new registrations appear in the list as available stock',(await card('101').textContent()).includes('Reserva Mooca 2')&&(await card('101').textContent()).includes('Disponível'));

  // 5. Manual collection when the register does not show the dismissal, and register warnings.
  await page.request.post(mock+'/reset',{data:{naming:true}});await control({asRole:'leader'});await refresh();
  await card('1').getByRole('button',{name:'Avaria e conserto',exact:true}).click();
  await dialog.getByRole('button',{name:'Recolher celular de desligado',exact:true}).click();
  check('without the register the reason is required',(await dialog.textContent()).includes('ainda não mostra o desligamento desta pessoa')&&await dialog.locator('#pl-note').evaluate(node=>node.required));
  await dialog.locator('#pl-note').fill('RH avisou o desligamento hoje');await dialog.locator('#pl-physical').check();
  await dialog.getByRole('button',{name:'Recolher celular',exact:true}).click();await dialog.locator('.pl-case').waitFor();
  check('a manual collection keeps the stated reason',(await dialog.locator('.pl-case').textContent()).includes('Recolhido sem o desligamento no cadastro da manutenção')&&(await dialog.locator('.pl-case').textContent()).includes('RH avisou o desligamento hoje'));
  await close();
  await control({register:{stale:true,error:'HTTP 500'}});await refresh();
  check('a failed refresh of the register is shown with its reason',(await board.locator('.phone-warning').first().textContent()).includes('A consulta mais recente falhou (HTTP 500)'));
  await control({register:{checkedAt:'',stale:true,error:'A chave do Metabase não está configurada no servidor de celulares.'}});await refresh();
  check('an unavailable register is never shown as an empty list',(await board.textContent()).includes('não puderam ser consultados agora'));

  // 6. Phone width: card warning, board and the QR dialog.
  await page.request.post(mock+'/reset',{data:{naming:true,terminated:{'pessoa.demo@vammo.com':'2026-12-21'}}});await control({asRole:'admin'});
  await page.setViewportSize({width:390,height:844});await page.goto(base+'vammo_cart_gestor.html');await openPhones(true);
  await card('1').locator('.phone-offboarding').scrollIntoViewIfNeeded();
  const fits=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
  check('the 390px screen does not scroll sideways',fits);
  check('a phone within the deadline is not marked late',!(await card('1').locator('.phone-offboarding').evaluate(node=>node.classList.contains('is-late')))&&(await card('1').locator('.phone-offboarding').textContent()).includes('até 23/12/2026.'));
  await page.screenshot({path:'output/playwright/celulares-desligado-390.png'});
  await page.locator('#phones-enroll').click();await enroll.locator('#phones-enroll-config').waitFor();
  await enroll.getByRole('button',{name:'Criar cadastro e gerar QR',exact:true}).click();await enroll.locator('.phone-qr img').waitFor();
  const qrBox=await enroll.locator('.phone-qr img').boundingBox(),dialogBox=await enroll.boundingBox();
  check('the QR fits inside the dialog on a phone',qrBox&&dialogBox&&qrBox.x>=dialogBox.x&&qrBox.x+qrBox.width<=dialogBox.x+dialogBox.width+1);
  await realQr('#phones-dialog .phone-qr img');await page.screenshot({path:'output/playwright/celulares-cadastro-qr-390.png'});
  return {results,errors};
}
