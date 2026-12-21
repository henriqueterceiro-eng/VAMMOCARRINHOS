async(page)=>{
  const errors=[],blocked=[],origin='https://henriqueterceiro-eng.github.io/VAMMOCARRINHOS/';
  page.on('pageerror',e=>errors.push(e.message));await page.context().setOffline(false);
  const reads=new Set(['acessosGet','colabGet','cartsGet','perfisGet','manualQrGet','ping','sync','allOpenNCs','ncsResolvidasGet','estoqueGet','gameStartGet','precosGet','registrosRange','tempoReparoGet','flagIotGet','cartstatus','logsGet']);
  await page.route('https://script.google.com/**',route=>{const r=route.request(),action=new URL(r.url()).searchParams.get('action');if(r.method()!=='GET'||!reads.has(action)){blocked.push({method:r.method(),action});return route.abort()}return route.continue()});
  await page.setViewportSize({width:390,height:844});await page.goto(origin+'vammo_cart_gestor.html');
  await page.waitForFunction(()=>!!window.VammoPhones&&!!window.VammoNCFlow&&!!window.VammoCarts);
  await page.waitForTimeout(1500);
  const result=await page.evaluate(()=>({loginVisible:getComputedStyle(document.getElementById('login-gate')).display!=='none',backgroundInert:document.querySelector('.layout').inert,hasGoogle:!!window.google?.accounts?.id,overflow:document.documentElement.scrollWidth>innerWidth,localFonts:!!document.querySelector('link[href^="assets/fonts/fonts.css"]'),demoRuntime:typeof VammoDemo!=='undefined'}));
  await page.screenshot({path:'output/playwright/publicacao-login-oficial-mobile.png'});
  if(errors.length||!result.loginVisible||!result.backgroundInert||result.overflow||!result.localFonts||result.demoRuntime)throw new Error(JSON.stringify({result,errors}));
  return {site:origin,...result,errors,blockedWrites:blocked,productionTestWrites:0};
}
