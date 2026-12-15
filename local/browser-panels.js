async (page) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const overflow = [];
  for (const id of ['carrinhos', 'agente', 'nc', 'registros', 'estoque', 'perfis', 'frota', 'colab', 'links', 'logs', 'config', 'dashboard']) {
    await page.evaluate(id => showPanel(id), id);
    await page.waitForTimeout(80);
    for (const width of [360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 820 });
      const size = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
      if (size.scroll > width) overflow.push({ panel: id, ...size });
    }
  }
  const dimensions = [];
  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    dimensions.push(await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, body: document.body.scrollWidth })));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'output/playwright/carrinhos-gestor-mobile.png' });
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'output/playwright/carrinhos-gestor-desktop.png' });
  await page.evaluate(() => showPanel('carrinhos'));
  await page.screenshot({ path: 'output/playwright/carrinhos-gestor-carrinhos.png' });
  await page.evaluate(() => openCartQR('MC 01'));
  const qr = await page.evaluate(async () => {
    const image = document.querySelector('#qr-cart-box img');
    await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
    // jsQR belongs to the mechanics app; inspect white margin without adding a dependency here.
    const pixel = [...ctx.getImageData(0, 0, 1, 1).data];
    return { width: canvas.width, whiteMargin: pixel.slice(0, 3).every(value => value === 255) };
  });
  if (!qr.whiteMargin || qr.width <= 240) throw new Error('QR label is missing the quiet zone');
  await page.evaluate(() => closeCartQR());
  return { errors, dimensions, overflow, qr, panels: 12, layouts: 48 };
}
