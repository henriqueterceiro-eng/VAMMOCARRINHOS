async (page) => {
  // Damage approval, per-base board, approver register, searchable selects and the
  // coordinator login. Fictitious API on 127.0.0.1:8797; no production calls.
  const base='http://127.0.0.1:8796/',mock='http://127.0.0.1:8797',results=[],errors=[];
  await page.setViewportSize({width:1440,height:1000});
  const check=(name,ok)=>{if(!ok)throw new Error(name);results.push(name);};
  page.on('pageerror',error=>errors.push(error.message));
  const control=async input=>(await page.request.post(mock+'/control',{data:input})).json();
  const stats=async()=>(await page.request.get(mock+'/stats')).json();
  const token=(email,name,sub)=>'x.'+Buffer.from(JSON.stringify({email,name,sub,hd:'vammo.com',email_verified:true,exp:Math.floor(Date.now()/1000)+3600})).toString('base64')+'.x';
  await page.request.post(mock+'/reset',{data:{naming:true,approvers:false}});
  await control({addPeople:[{email:'maria.souza@vammo.com',name:'maria.souza@vammo.com',base:'Mooca',active:true},{email:'joao.pereira@vammo.com',name:'João Pereira',base:'Mooca',active:true},{email:'mariana.lima@vammo.com',name:'Mariana Lima',base:'Mooca',active:true}]});
  await page.route('https://script.google.com/**',async route=>{
    if(route.request().method()!=='POST')return route.fallback();
    const input=JSON.parse(route.request().postData());if(!String(input._action).startsWith('phones.'))return route.fallback();
    const response=await page.request.post(mock+'/api',{data:input});
    return route.fulfill({status:response.status(),contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:await response.text()});
  });
  const openPhones=async()=>{
    const login=page.getByRole('button',{name:'Entrar para teste',exact:true}),resume=page.getByRole('button',{name:'Sou eu, continuar'});
    if(await login.isVisible())await login.click();else if(await resume.isVisible())await resume.click();
    await page.getByRole('button',{name:'Gestão de celulares',exact:true}).click();
    await page.locator('.phone-card').first().waitFor();
  };
  await page.goto(base+'vammo_cart_gestor.html');await openPhones();
  const card=id=>page.locator('.phone-card').filter({has:page.getByRole('heading',{name:'Celular '+id,exact:true})});
  const dialog=page.locator('#phones-lifecycle-dialog'),board=page.locator('#phones-base-board');
  const tile=name=>board.locator('.phones-board-tile').filter({has:page.getByRole('heading',{name,exact:true})});
  const refresh=async()=>{await page.locator('#phones-refresh').click();await page.waitForFunction(()=>!document.getElementById('phones-refresh').disabled);};

  check('board warns when nobody is registered to approve damage',(await board.textContent()).includes('Ninguém cadastrado para aprovar')&&await board.locator('.phones-board-tile').count()===2);

  // Searchable recipient in Alterar responsável (accent-insensitive, single match auto-selects).
  await card('1').getByRole('button',{name:'Alterar responsável',exact:true}).click();
  const recipientBox=page.locator('#phone-recipient-wrap .phone-picker');
  await recipientBox.fill('joao');
  check('typing part of a name selects the only matching recipient, ignoring accents',await page.locator('#phone-recipient').inputValue()==='joao.pereira@vammo.com');
  await recipientBox.fill('mari');
  check('several matches stay listed for the person to choose',await page.locator('#phone-recipient').inputValue()===''&&await page.locator('#phone-recipient option').count()===3&&(await page.locator('#phone-recipient option').first().textContent()).startsWith('2 encontrado'));
  check('recipients without a registered name show the name derived from the e-mail',(await page.locator('#phone-recipient').innerHTML()).includes('Maria Souza · maria.souza@vammo.com'));
  await page.locator('#phone-transfer-form').getByRole('button',{name:'Cancelar',exact:true}).click();

  // Register a base coordinator (central management only).
  await page.locator('#phones-approvers > summary').click();
  await page.locator('#phones-approver-role').selectOption('coordenador');await page.locator('#phones-approver-base').selectOption('Mooca');
  await page.locator('#phones-approver-email').fill('Coord.Demo@vammo.com');
  await page.locator('#phones-approver-form').getByRole('button',{name:'Cadastrar',exact:true}).click();
  await page.locator('#phones-approvers li').filter({hasText:'coord.demo@vammo.com'}).waitFor();
  let s=await stats();check('central management registers a coordinator for one base',s.approvers.length===1&&s.approvers[0][0]==='coordenador'&&s.approvers[0][1]==='Mooca'&&s.approvers[0][2]==='coord.demo@vammo.com');
  check('the board warning disappears once someone approves',!(await board.textContent()).includes('Ninguém cadastrado'));

  // Central management reports: the damage waits for the coordinator.
  const report=async(note)=>{
    await card('1').getByRole('button',{name:'Avaria e conserto',exact:true}).click();
    const fresh=dialog.getByRole('button',{name:'Registrar nova avaria',exact:true});
    await page.locator('#pl-defect').or(fresh).first().waitFor();if(await fresh.isVisible())await fresh.click();
    await page.locator('#pl-defect').selectOption('screen');await page.locator('#pl-note').fill(note);
    await dialog.getByRole('button',{name:'Registrar avaria',exact:true}).click();
    await dialog.locator('.pl-approval').waitFor();
  };
  await report('Tela trincada no canto');
  check('a report by central management alone waits for approval',(await dialog.textContent()).includes('Aguardando aprovação do coordenador de Mooca ou da gerência')&&await dialog.getByRole('button',{name:'Receber aparelho avariado',exact:true}).count()===0);
  await page.screenshot({path:'output/playwright/celulares-avaria-aguardando-aprovacao.png'});
  await dialog.getByRole('button',{name:'Fechar',exact:true}).click();
  check('the base board counts the report as waiting for approval',(await tile('Mooca').locator('[data-phone-board=approval] strong').textContent())==='1'&&(await tile('Mooca').locator('[data-phone-board=awaiting_repair] strong').textContent())==='0');

  // The coordinator rejects, central reports again, and the coordinator approves.
  await control({asRole:'coord'});await refresh();
  check('the coordinator sees only the own base and is told the approval is theirs',await board.locator('.phones-board-tile').count()===1&&(await tile('Mooca').textContent()).includes('aguardando sua aprovação')&&await page.locator('#phones-approver-form').count()===0);
  await tile('Mooca').locator('[data-phone-board=approval]').click();
  check('the board opens the list filtered to approvals',await page.locator('#phones-filter').inputValue()==='life:approval'&&await page.locator('.phone-card').count()===1);
  await card('1').getByRole('button',{name:'Avaria e conserto',exact:true}).click();
  await dialog.getByRole('button',{name:'Recusar avaria',exact:true}).click();
  await page.locator('#pl-note').fill('Tela apenas suja, aparelho funcionando');
  await dialog.getByRole('button',{name:'Recusar avaria',exact:true}).click();
  await dialog.getByRole('button',{name:'Registrar nova avaria',exact:true}).waitFor();
  s=await stats();check('a rejected damage returns the phone to use and keeps the reason',(await dialog.textContent()).includes('Avaria recusada')&&s.devices.find(d=>d.deviceId==='1').lifecycle.status==='normal'&&s.writes===0);
  await dialog.getByRole('button',{name:'Fechar',exact:true}).click();await page.locator('#phones-filter').selectOption('');
  await control({asRole:'admin'});await refresh();
  await report('Tela trincada, toque falhando');
  await dialog.getByRole('button',{name:'Fechar',exact:true}).click();
  await control({asRole:'coord'});await refresh();
  await card('1').getByRole('button',{name:'Avaria e conserto',exact:true}).click();
  await dialog.getByRole('button',{name:'Aprovar avaria',exact:true}).click();
  await page.locator('#pl-note').fill('Conferido com o líder');
  await dialog.getByRole('button',{name:'Aprovar avaria',exact:true}).click();
  await dialog.locator('.pl-approval[data-state=approved]').waitFor();
  check('the coordinator approval is recorded with author and note',(await dialog.locator('.pl-approval').textContent()).includes('coord.demo@vammo.com')&&(await dialog.locator('.pl-approval').textContent()).includes('Conferido com o líder'));
  await dialog.getByRole('button',{name:'Fechar',exact:true}).click();
  check('after approval the base shows one phone waiting for repair',(await tile('Mooca').locator('[data-phone-board=awaiting_repair] strong').textContent())==='1'&&(await tile('Mooca').getAttribute('class')).includes('has-waiting'));

  // Central management receives and reserves a substitute using the search boxes.
  await control({asRole:'admin'});await refresh();
  await card('1').getByRole('button',{name:'Avaria e conserto',exact:true}).click();
  await dialog.getByRole('button',{name:'Receber aparelho avariado',exact:true}).click();await page.locator('#pl-physical').check();
  await dialog.getByRole('button',{name:'Receber aparelho avariado',exact:true}).click();
  await dialog.getByRole('button',{name:'Reservar substituto',exact:true}).click();
  await page.locator('label:has(#pl-replacement) .phone-picker').fill('reserva');
  check('typing the device name selects the only matching substitute',await page.locator('#pl-replacement').inputValue()==='2');
  const people=page.locator('label:has(#pl-recipient) .phone-picker');
  await people.fill('zzz');
  check('a search without results says so and clears the choice',await page.locator('#pl-recipient').inputValue()===''&&(await page.locator('#pl-recipient option').first().textContent()).includes('Nenhum resultado'));
  await people.fill('mariana');
  check('typing part of a name selects the matching recipient',await page.locator('#pl-recipient').inputValue()==='mariana.lima@vammo.com');
  await page.screenshot({path:'output/playwright/celulares-busca-substituto.png'});
  await page.locator('#pl-physical').check();
  await dialog.getByRole('button',{name:'Reservar substituto',exact:true}).click();
  await dialog.getByRole('button',{name:'Confirmar entrega do substituto',exact:true}).waitFor();
  s=await stats();check('the reservation keeps the recipient chosen through the search',s.devices.find(d=>d.deviceId==='1').lifecycle.incident.toEmail==='mariana.lima@vammo.com');
  await dialog.getByRole('button',{name:'Fechar',exact:true}).click();

  // Phone viewport.
  await page.setViewportSize({width:390,height:844});
  await board.scrollIntoViewIfNeeded();
  check('board and register fit a phone viewport',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:'output/playwright/celulares-placar-base-mobile.png',fullPage:false});
  await page.setViewportSize({width:1440,height:1000});

  // Coordinator login through the base supervisor link, granted by the register.
  const loginAs=async(email,name,sub)=>{
    await page.goto(base+'vammo_cart_gestor.html?role=supervisor&base=Mooca');
    await page.evaluate(()=>{localStorage.removeItem('vammo_auth');localStorage.removeItem('vammo_approval_grant');sessionStorage.clear();});
    await page.reload();await page.getByRole('button',{name:'Entrar para teste',exact:true}).waitFor();
    await page.evaluate(credential=>window.__qaLogin({credential}),token(email,name,sub));
  };
  await control({asRole:'outsider'});await loginAs('outsider.demo@vammo.com','Pessoa sem cadastro','out-1');
  await page.waitForFunction(()=>document.getElementById('login-status').textContent.includes('❌'));
  check('an account outside Acessos and the approval register stays out',await page.locator('#login-gate').isVisible());
  await control({asRole:'coord'});await loginAs('coord.demo@vammo.com','Coord Demo','coord-1');
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('login-gate')).display==='none');
  check('a registered coordinator enters through the base supervisor link',(await page.locator('#role-badge').textContent()).includes('Mooca'));
  await page.reload();
  check('the coordinator session survives a reload',await page.evaluate(()=>getComputedStyle(document.getElementById('login-gate')).display==='none'));
  await control({asRole:'admin'});
  check('the approval flow raises no JavaScript errors',errors.length===0);
  return {passed:results.length,results,errors,productionWrites:0};
}
