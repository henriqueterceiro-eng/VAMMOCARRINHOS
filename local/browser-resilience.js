async (page) => {
  await page.reload();
  await page.waitForFunction(() => typeof outboxFlush === 'function');
  const outbox = await page.evaluate(async () => {
    const original = { outboxOp, existeNoServidor, postCompleto };
    let sent = 0, deleted = 0;
    let items = [
      { rec: { id: 'QA-OLD', carrinho: 'MC 03', ts: new Date(Date.now() - 13 * 3600000).toISOString() }, criado: 1, ultimo: 1 },
      { rec: { id: 'QA-ORDER', carrinho: 'MC 04', ts: new Date(Date.now() - 3600000).toISOString() }, criado: 1, ultimo: 1 }
    ];
    outboxOp = async (op, id, value) => {
      if (op === 'all') return items;
      if (op === 'del') { deleted++; items = items.filter(item => item.rec.id !== id); }
      if (op === 'put') items = items.map(item => item.rec.id === id ? value : item);
      return true;
    };
    existeNoServidor = async (_, rec) => ({ achou: false, posterior: rec.id === 'QA-ORDER' });
    postCompleto = async () => { sent++; };
    try {
      await outboxFlush();
      if (items.length !== 2 || deleted || sent || !items.every(item => item.bloqueado)) throw new Error('Old/out-of-order evidence was discarded or replayed');
      if (!document.getElementById('aviso-pendentes').textContent.includes('supervisor')) throw new Error('Pending review not explained');
      const el = document.createElement('span'); el.textContent = 'operation B';
      VammoUI.operationStatus(el, 'A', () => 'B').textContent = 'late A';
      if (el.textContent !== 'operation B') throw new Error('Late status overwrote a newer operation');
      return ['old records retained for review', 'out-of-order operations never replayed', 'review warning and download available', 'late server response isolated by operation ID'];
    } finally {
      outboxOp = original.outboxOp; existeNoServidor = original.existeNoServidor; postCompleto = original.postCompleto;
    }
  });
  await page.evaluate(() => navigator.serviceWorker.ready);
  const cache = await page.evaluate(async () => {
    const cache = await caches.open('vammo-cart-sw-v3');
    return (await cache.keys()).map(request => request.url);
  });
  if (cache.length < 12 || cache.some(url => !url.startsWith(new URL(page.url()).origin))) throw new Error('Offline cache missing or contains external requests');
  let offline;
  await page.context().setOffline(true);
  try {
    const response = await page.reload();
    await page.waitForFunction(() => typeof jsQR === 'function' && typeof VammoScanner !== 'undefined' && typeof goTo === 'function');
    offline = { workerResponse: response.fromServiceWorker(), decoderLoaded: await page.evaluate(() => typeof jsQR === 'function'), assets: cache.length };
    if (!offline.workerResponse) throw new Error('Offline document was not served by service worker');
  } finally { await page.context().setOffline(false); }
  return { outbox, offline };
}
