async (page) => {
  const results = await page.evaluate(async () => {
    const results = [];
    const assert = (name, ok) => { if (!ok) throw new Error(name); results.push(name); };
    const originalGum = navigator.mediaDevices.getUserMedia;
    const originalDetector = window.BarcodeDetector;
    const originalDevices = navigator.mediaDevices.enumerateDevices;
    window.BarcodeDetector = undefined;
    navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'videoinput', deviceId: 'qa-camera' }];
    function image(inverted) {
      const box = document.createElement('div');
      new QRCode(box, { text: 'MC 03', width: 220, height: 220 });
      const source = document.createElement('canvas'); source.width = 1280; source.height = 720;
      const ctx = source.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1280, 720); ctx.drawImage(box.querySelector('canvas'), 530, 250);
      if (inverted) {
        const pixels = ctx.getImageData(0, 0, 1280, 720);
        for (let i = 0; i < pixels.data.length; i += 4) for (let c = 0; c < 3; c++) pixels.data[i + c] = 255 - pixels.data[i + c];
        ctx.putImageData(pixels, 0, 0);
      }
      return source;
    }
    async function liveTest(inverted, fallback) {
      const source = image(inverted);
      const stream = source.captureStream(10);
      let calls = 0;
      navigator.mediaDevices.getUserMedia = async () => {
        calls++;
        if (fallback && calls === 1) throw new DOMException('QA constraints', 'OverconstrainedError');
        return stream;
      };
      const video = document.createElement('video'); video.muted = true; video.playsInline = true;
      const canvas = document.createElement('canvas');
      const statuses = [];
      let resolve;
      const found = new Promise(res => resolve = res);
      const scanner = VammoScanner.create({ video, canvas, active: () => true, status: message => statuses.push(message), result: raw => { scanner.stop(); resolve(raw); return true; } });
      const expired = new Promise((_, reject) => setTimeout(() => reject(new Error('Live QR timeout: ' + statuses.join('; '))), 8000));
      try {
        await scanner.start();
        const raw = await Promise.race([found, expired]);
        assert((inverted ? 'inverted' : 'normal') + ' live QR is decoded', raw === 'MC 03');
        assert('frame is bounded to 960 pixels', Math.max(canvas.width, canvas.height) <= 960);
        assert('camera tracks stop on successful scan', stream.getTracks().every(track => track.readyState === 'ended'));
        if (fallback) assert('unsupported constraints fall back to basic camera', calls === 2);
      } finally { scanner.stop(); }
    }
    try {
      await liveTest(false, false);
      await liveTest(true, true);
      let release;
      navigator.mediaDevices.getUserMedia = () => new Promise(resolve => { release = resolve; });
      const stream = image(false).captureStream(1);
      const scanner = VammoScanner.create({ video: document.createElement('video'), canvas: document.createElement('canvas'), active: () => true, status() {}, result() {} });
      const pending = scanner.start();
      await new Promise(resolve => setTimeout(resolve, 0));
      scanner.stop(); release(stream); await pending;
      assert('late camera permission cannot leave an orphan stream', stream.getTracks().every(track => track.readyState === 'ended'));
      return results;
    } finally {
      navigator.mediaDevices.getUserMedia = originalGum;
      navigator.mediaDevices.enumerateDevices = originalDevices;
      window.BarcodeDetector = originalDetector;
    }
  });
  return { results };
}
