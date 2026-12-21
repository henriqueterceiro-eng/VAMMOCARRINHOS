async (page) => {
  const staleRequests=[];
  // Model a browser/CDN retaining the old, unversioned agent bundle.
  await page.route('**/assets/js/agent.js*',route=>{
    const url=new URL(route.request().url());
    if(url.searchParams.has('v'))return route.continue();
    staleRequests.push(url.pathname);
    return route.fulfill({contentType:'application/javascript',body:'window.__qaStaleAgent=true;'});
  });
  await page.reload();
  await page.waitForFunction(()=>!!window.VammoAgent);
  const result=await page.evaluate(()=>({agentLoaded:!!window.VammoAgent,staleBundleExecuted:!!window.__qaStaleAgent,release:document.querySelector('meta[name="vammo-release"]')?.content,versionedScript:!!document.querySelector('script[src^="assets/js/agent.js?v="]'),versionedStyles:!!document.querySelector('link[href^="assets/css/operations.css?v="]')}));
  if(staleRequests.length||result.staleBundleExecuted||!result.agentLoaded||!result.versionedScript||!result.versionedStyles)throw new Error('A versão antiga foi reutilizada: '+JSON.stringify(result));
  return {oldBundleReused:false,...result};
}
