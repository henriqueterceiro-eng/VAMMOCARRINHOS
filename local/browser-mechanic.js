async (page) => {
  const results = [];
  const errors = [];
  await page.setViewportSize({ width: 390, height: 844 });
  page.on('pageerror', error => errors.push(error.message));
  const check = (name, ok) => { if (!ok) throw new Error(name); results.push(name); };
  await page.goto('http://127.0.0.1:8796/vammo_cart_checkin.html');
  await page.waitForFunction(() => typeof S !== 'undefined');
  await page.evaluate(() => { S.mecanico = 'henrique.terceiro@vammo.com'; goTo(1); });
  await page.screenshot({ path: 'output/playwright/carrinhos-colaborador-mobile.png' });
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Denied in QA', 'NotAllowedError'); };
  });
  await page.getByRole('button', { name: 'Pegar carrinho' }).click();
  await page.waitForFunction(() => document.getElementById('qr-status').textContent.includes('Permita'));
  check('camera permission explains recovery', await page.locator('#qr-status').textContent().then(text => text.includes('configurações')));
  check('unauthorized manual entry stays hidden', !(await page.locator('#qr-manual-wrap').isVisible()));
  await page.screenshot({ path: 'output/playwright/carrinhos-qr-mobile.png' });

  // Read a real, inverted QR from an image through the file-input path.
  const png = await page.evaluate(() => {
    const box = document.createElement('div');
    new QRCode(box, { text: 'https://example.com/?cart=MC02', width: 300, height: 300, correctLevel: QRCode.CorrectLevel.H });
    const image = document.createElement('canvas'); image.width = 420; image.height = 420;
    const ctx = image.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 420, 420); ctx.drawImage(box.querySelector('canvas'), 60, 60);
    const pixels = ctx.getImageData(0, 0, 420, 420);
    for (let i = 0; i < pixels.data.length; i += 4) { pixels.data[i] = 255 - pixels.data[i]; pixels.data[i + 1] = 255 - pixels.data[i + 1]; pixels.data[i + 2] = 255 - pixels.data[i + 2]; }
    ctx.putImageData(pixels, 0, 0);
    return image.toDataURL().split(',')[1];
  });
  await page.locator('#qr-file').setInputFiles({ name: 'qr-invertido.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.waitForFunction(() => S.carrinho === 'MC 02' && !S.cartChecking && !S.ncChecking);
  check('inverted QR photo identifies the cart', await page.locator('#cart-num-display').textContent() === 'MC 02');
  await page.waitForTimeout(650);
  await page.locator('#btn-next').click();
  await page.waitForFunction(() => document.getElementById('screen-checklist').classList.contains('active'));
  check('incomplete checklist blocks next', await page.locator('#btn-next').isDisabled());
  await page.screenshot({ path: 'output/playwright/carrinhos-checklist-mobile.png' });

  // Fill every category via its real bulk action; then record one missing tool.
  await page.evaluate(() => { TOOLS.forEach((cat, index) => { _clIdx = index; marcarTodasOk(); }); _clIdx = 0; renderCurrentCategory(); });
  check('complete checklist enables next', await page.locator('#btn-next').isEnabled());
  await page.evaluate(() => setTool(encodeURIComponent(TOOLS[0].items[0]), 'nao_ok'));
  await page.getByRole('button', { name: 'Faltando', exact: false }).first().click();
  check('missing tool preserves checklist completion', await page.locator('#btn-next').isEnabled());
  await page.waitForTimeout(650);
  await page.locator('#btn-next').click();
  await page.waitForFunction(() => document.getElementById('screen-fotos').classList.contains('active'));
  check('photos required', await page.locator('#btn-next').isDisabled());

  for (const slot of ['sup', 'inf', 'elv']) {
    await page.locator('#file-' + slot).setInputFiles({ name: slot + '.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await page.waitForFunction(slot => !!S.fotos[slot], slot);
  }
  await page.waitForTimeout(650);
  await page.locator('#btn-next').click();
  await page.waitForFunction(() => document.getElementById('screen-assin').classList.contains('active'));
  check('signature required', await page.locator('#btn-next').isDisabled());
  const rect = await page.locator('#sig-canvas').boundingBox();
  await page.mouse.move(rect.x + 30, rect.y + 50); await page.mouse.down();
  await page.mouse.move(rect.x + 170, rect.y + 85, { steps: 12 }); await page.mouse.up();
  check('signature enables review', await page.locator('#btn-next').isEnabled());
  await page.waitForTimeout(650);
  await page.locator('#btn-next').click();
  await page.waitForFunction(() => document.getElementById('screen-resumo').classList.contains('active'));

  const persistence = await page.evaluate(async () => {
    const original = outboxOp;
    const originalAlert = window.alert;
    window.__qaAlerts = [];
    window.alert = message => window.__qaAlerts.push(message);
    outboxOp = async () => null;
    S._enviando = true;
    await submit();
    const failed = { screen: SCREENS[curScreen], sending: S._enviando, photos: !!S.fotos.sup, alerts: window.__qaAlerts.length };
    outboxOp = original; window.alert = originalAlert;
    return failed;
  });
  check('storage failure preserves form and does not report success', persistence.screen === 'screen-resumo' && !persistence.sending && persistence.photos && persistence.alerts === 1);
  await page.waitForTimeout(650);
  await page.locator('#btn-next').click();
  await page.waitForFunction(() => document.getElementById('screen-ok').classList.contains('active'));
  await page.waitForFunction(() => document.querySelector('#screen-ok .s-title').textContent.includes('confirmado'), { timeout: 15000 });
  check('complete operation confirmed by mocked server', (await page.locator('#ok-sync-status').textContent()).includes('Confirmado'));
  await page.screenshot({ path: 'output/playwright/carrinhos-confirmado-mobile.png' });

  const cartReset = await page.evaluate(() => {
    resetApp(); S.tipo = 'checkin'; setCart('MC 02');
    S.fotos.sup = 'previous cart'; S.assinatura = 'previous signature'; sigHasData = true;
    setCart('SC 03');
    return !S.fotos.sup && !S.assinatura && !sigHasData;
  });
  check('changing cart clears earlier photos and signature', cartReset);
  return { results, errors };
}
