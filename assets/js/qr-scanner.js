/* Camera lifecycle and QR decoding are independent of the operation wizard. */
(function () {
  const messages = {
    NotAllowedError: 'Permita o uso da câmera nas configurações deste site e toque em Tentar câmera. No iPhone, use o Safari; no Android, o Chrome.',
    SecurityError: 'Abra o link do app no Chrome ou Safari para permitir a câmera.',
    NotFoundError: 'Nenhuma câmera foi encontrada. Você pode fotografar o QR com outro aparelho ou pedir a liberação ao supervisor.',
    NotReadableError: 'A câmera está em uso. Feche a câmera de outros apps e tente novamente.',
    OverconstrainedError: 'Esta câmera não aceitou a configuração. Tente trocar de câmera.',
    AbortError: 'A abertura da câmera foi interrompida. Toque em Tentar câmera.'
  };

  function create(options) {
    const video = options.video;
    const canvas = options.canvas;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let stream = null, generation = 0, timer = null, deviceId = null;
    let detector = null, torch = false, canSwitch = false, lastInvalid = '', lastInvalidAt = 0;
    const status = (message, state = 'info') => options.status(message, state);
    const active = () => !options.active || options.active();

    function stop() {
      generation++;
      clearTimeout(timer);
      timer = null;
      if (stream) stream.getTracks().forEach(track => track.stop());
      stream = null;
      video.srcObject = null;
      torch = false;
      options.controls?.({ torch: false, canTorch: false, canSwitch: false });
    }

    async function prepareDetector() {
      detector = null;
      if (!window.BarcodeDetector) return;
      try {
        const formats = BarcodeDetector.getSupportedFormats ? await BarcodeDetector.getSupportedFormats() : ['qr_code'];
        if (formats.includes('qr_code')) detector = new BarcodeDetector({ formats: ['qr_code'] });
      } catch (_) { /* jsQR is bundled locally for browsers without native QR. */ }
    }

    async function start() {
      stop();
      const token = generation;
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        status('Abra o app pelo link HTTPS no Chrome ou Safari. Se a câmera não estiver disponível, use Fotografar QR.', 'error');
        return;
      }
      status('Abrindo câmera… Permita o acesso quando o navegador pedir.');
      let acquired = null;
      try {
        await prepareDetector();
        if (token !== generation || !active()) return;
        if (!detector && typeof window.jsQR !== 'function') {
          status('O leitor não carregou. Reabra o app com internet para atualizar os arquivos.', 'error');
          return;
        }
        const constraints = { audio: false, video: {
          ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }),
          width: { ideal: 1280 }, height: { ideal: 720 }
        } };
        try { acquired = await navigator.mediaDevices.getUserMedia(constraints); }
        catch (error) {
          if (!['OverconstrainedError', 'NotFoundError'].includes(error.name) || token !== generation || !active()) throw error;
          deviceId = null;
          acquired = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } });
        }
        if (token !== generation || !active()) {
          acquired.getTracks().forEach(track => track.stop());
          return;
        }
        stream = acquired;
        video.srcObject = stream;
        video.muted = true;
        video.setAttribute('playsinline', '');
        await video.play();
        if (token !== generation || !active()) { acquired.getTracks().forEach(track => track.stop()); return; }
        const track = stream.getVideoTracks()[0];
        let capabilities = {};
        try { capabilities = track.getCapabilities?.() || {}; } catch (_) {}
        if (capabilities.focusMode?.includes('continuous')) {
          track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        }
        const cameras = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (token !== generation) return;
        canSwitch = cameras.filter(d => d.kind === 'videoinput').length > 1;
        options.controls?.({ canTorch: !!capabilities.torch, canSwitch, torch });
        status('Enquadre o QR inteiro. Afaste um pouco o celular até a imagem ficar nítida.');
        loop(token);
      } catch (error) {
        if (acquired) acquired.getTracks().forEach(track => track.stop());
        if (token !== generation) return;
        stop();
        status(messages[error.name] || 'Não foi possível abrir a câmera. Tente novamente ou use Fotografar QR.', 'error');
      }
    }

    async function decode(source, width, height, crop = false) {
      if (detector) {
        try {
          const codes = await detector.detect(source);
          if (codes[0]?.rawValue) return codes[0].rawValue;
        } catch (_) { detector = null; }
      }
      if (typeof window.jsQR !== 'function') return null;
      const size = crop ? Math.min(width, height) * .75 : 0;
      const sw = size || width, sh = size || height;
      const scale = Math.min(1, 960 / Math.max(sw, sh));
      const w = Math.max(1, Math.round(sw * scale)), h = Math.max(1, Math.round(sh * scale));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.drawImage(source, (width - sw) / 2, (height - sh) / 2, sw, sh, 0, 0, w, h);
      const frame = ctx.getImageData(0, 0, w, h);
      const code = window.jsQR(frame.data, w, h, { inversionAttempts: 'attemptBoth' });
      return code?.data || null;
    }

    function accept(raw) {
      if (!raw) return false;
      if (options.result(raw) !== false) return true;
      if (raw !== lastInvalid || Date.now() - lastInvalidAt > 3000) {
        lastInvalid = raw; lastInvalidAt = Date.now();
        status('Este QR não identifica um carrinho. Aponte para a etiqueta com o código do carrinho.', 'warning');
      }
      return false;
    }

    async function loop(token) {
      if (token !== generation || !stream || !active()) return;
      try {
        if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
          const raw = await decode(video, video.videoWidth, video.videoHeight);
          if (token !== generation) return;
          if (raw && accept(raw)) return;
          if (!raw) {
            const cropped = await decode(video, video.videoWidth, video.videoHeight, true);
            if (token !== generation) return;
            if (cropped && accept(cropped)) return;
          }
        }
      } catch (_) { /* A camera frame can disappear while switching devices. */ }
      if (token === generation) timer = setTimeout(() => loop(token), 140);
    }

    async function switchCamera() {
      if (!stream) return start();
      const current = stream.getVideoTracks()[0].getSettings?.().deviceId;
      const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
      if (cameras.length < 2) return;
      const next = (cameras.findIndex(d => d.deviceId === current) + 1) % cameras.length;
      deviceId = cameras[next].deviceId;
      return start();
    }

    async function toggleTorch() {
      const track = stream?.getVideoTracks()[0];
      if (!track) return;
      try {
        await track.applyConstraints({ advanced: [{ torch: !torch }] });
        torch = !torch;
        options.controls?.({ canTorch: true, canSwitch, torch });
      } catch (_) { status('A lanterna não está disponível nesta câmera. Procure um local mais iluminado.', 'warning'); }
    }

    async function readFile(file) {
      stop();
      const token = generation;
      let source, objectURL;
      status('Lendo o QR da foto…');
      try {
        await prepareDetector();
        if (window.createImageBitmap) {
          source = await createImageBitmap(file, { resizeWidth: 1800, resizeQuality: 'high' });
        } else {
          objectURL = URL.createObjectURL(file);
          source = await new Promise((resolve, reject) => {
            const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = objectURL;
          });
        }
        if (token !== generation || !active()) return;
        const w = source.width || source.naturalWidth, h = source.height || source.naturalHeight;
        const raw = await decode(source, w, h) || await decode(source, w, h, true);
        if (token !== generation || !active()) return;
        if (raw && accept(raw)) return;
        status(raw ? 'A foto contém um QR que não identifica um carrinho.' : 'O QR não ficou legível. Fotografe a etiqueta inteira, de frente e sem reflexo, ou tente a câmera ao vivo.', 'warning');
      } catch (_) {
        if (token === generation) status('Não foi possível ler esta imagem. Escolha outra foto ou tente a câmera ao vivo.', 'error');
      } finally {
        source?.close?.();
        if (objectURL) URL.revokeObjectURL(objectURL);
      }
    }
    return { start, stop, switchCamera, toggleTorch, readFile };
  }
  window.VammoScanner = { create };
})();
