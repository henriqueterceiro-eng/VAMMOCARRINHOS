async(page)=>{
  await page.evaluate(async()=>{await window.__qaChatMode('leader');await window.__qaAgentMode('reset_manual');await window.__qaAgentMode('nc_disabled');});
  await page.setViewportSize({width:1440,height:980});await page.reload();
  if(await page.getByRole('button',{name:'Entrar para teste'}).isVisible())await page.getByRole('button',{name:'Entrar para teste'}).click();
  await page.getByRole('button',{name:'Visão geral',exact:true}).click();await page.getByRole('button',{name:'Conversar com IAgo',exact:true}).click();
  await page.locator('#iago-chat').getByText('Sou o IAgo.',{exact:false}).waitFor();const input=page.getByRole('textbox',{name:'Mensagem para o IAgo',exact:true});
  await input.fill('me mostre todas as NCs da minha base');await input.press('Enter');await page.locator('#iago-chat').getByText('Encontrei 2 NC(s) aberta(s) em Mooca.',{exact:true}).waitFor();
  await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'output/playwright/iago-chat-desktop.png'});
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(400);await page.screenshot({path:'output/playwright/iago-chat-mobile.png'});
  await input.fill('investigue os celulares da minha base');await input.press('Enter');await page.locator('#iago-chat').getByText('Sem comunicação recente',{exact:true}).waitFor();
  await page.screenshot({path:'output/playwright/iago-chat-celulares-mobile.png'});
  return{preview:'Only synthetic data and mocked APIs.',productionInferenceCalls:0};
}
