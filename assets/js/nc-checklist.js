/* Tool photos stay in the durable queue until the server records the evidence
 * or creates the replacement request. They never block cart confirmation. */
(function () {
  if (!document.body.classList.contains('app-checkin')) return;
  let flushing = false;
  const key = 'vammo_nc_credential';
  function storage(action, value) {
    return new Promise(resolve => {
      try {
        const request = indexedDB.open('vammo_nc_checklist_outbox', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('records', { keyPath: 'id' });
        request.onerror = () => resolve(action === 'all' ? [] : false);
        request.onsuccess = () => {
          const db = request.result, transaction = db.transaction('records', action === 'all' ? 'readonly' : 'readwrite');
          const store = transaction.objectStore('records');
          const result = action === 'all' ? store.getAll() : action === 'put' ? store.put(value) : store.delete(value);
          transaction.oncomplete = () => { db.close(); resolve(action === 'all' ? result.result : true); };
          transaction.onerror = transaction.onabort = () => { db.close(); resolve(action === 'all' ? [] : false); };
        };
      } catch (_) { resolve(action === 'all' ? [] : false); }
    });
  }
  function email() { return String(getStoredUser()?.email || '').toLowerCase(); }
  function credential() {
    try {
      const token = sessionStorage.getItem(key) || '', claims = decodeJwtPayload(token);
      return claims?.email?.toLowerCase() === email() && claims.exp * 1000 > Date.now() + 10000 ? token : '';
    } catch (_) { return ''; }
  }
  function notify(text, error = false) {
    for (const parent of ['screen-ok', 'screen-tipo']) {
      const root = document.getElementById(parent); if (!root) continue;
      let box = root.querySelector('.nc-checklist-status');
      if (!box) { box = document.createElement('p'); box.className = 'nc-checklist-status'; box.setAttribute('role', 'status'); root.append(box); }
      box.textContent = text; box.dataset.error = String(error); box.hidden = !text;
    }
  }
  async function flush() {
    if (flushing) return;
    flushing = true;
    try {
      const entries = (await storage('all')).filter(entry => entry.email === email());
      if (!entries.length) return;
      if (!credential()) { notify('As ocorrências ficaram guardadas neste celular. Confirme seu login para enviar as fotos e solicitações; a operação do carrinho continua registrada.', true); return; }
      let pendingError = '';
      for (const entry of entries) {
        if (entry.email !== email()) return;
        if (getConfig().webhookUrl !== DEFAULT_WEBHOOK_URL) throw new Error('Restaure o servidor oficial antes de enviar as ocorrências.');
        const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 45000);
        try {
          const response = await fetch(DEFAULT_WEBHOOK_URL, {
            method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
            body: JSON.stringify({ _action: 'ncFlow.checklist', audience: 'mechanic', credential: credential(), recordId: entry.id, photos: entry.photos }), signal: controller.signal
          });
          const result = await response.json();
          if (!response.ok || !result.ok) throw new Error(result.error?.message || 'O servidor ainda não confirmou as ocorrências.');
          if (entry.email !== email()) return;
          await storage('del', entry.id);
        } catch (error) {
          pendingError = error.name === 'AbortError' ? 'A confirmação demorou.' : error.message;
        } finally { clearTimeout(timer); }
      }
      if (pendingError) notify('A operação do carrinho continua registrada. Há ocorrências guardadas para nova tentativa ou conferência da supervisão. ' + pendingError, true);
      else notify('Ocorrências confirmadas: fotos registradas e solicitações de itens faltantes encaminhadas à supervisão.');
    } catch (error) {
      notify('A operação do carrinho continua registrada. Fotos e solicitações ficaram guardadas para nova tentativa. ' + (error.name === 'AbortError' ? 'A confirmação demorou.' : error.message), true);
    } finally { flushing = false; }
  }
  async function recordConfirmed(record) {
    if (!record) return false;
    const relevant = Object.entries(record.ferramentas || {}).filter(([, field]) => field?._ncAction || field?.status === 'nao_ok' && field.motivo === 'faltando');
    if (!relevant.length) return true;
    const photos = Object.fromEntries(relevant.filter(([, field]) => field._ncPhoto).map(([tool, field]) => [tool, field._ncPhoto]));
    const saved = await storage('put', { id: record.id, email: String(record.mecanico || '').toLowerCase(), photos });
    if (!saved) { notify('Não foi possível guardar o envio das ocorrências. O registro completo continua na fila do celular; libere espaço para a nova tentativa.', true); return false; }
    notify('Operação registrada. Enviando as fotos e solicitações de ferramentas…');
    flush(); return true;
  }
  function fieldsForServer(fields) {
    return ncChecklistFieldsForServer(fields);
  }
  function capture(tool, kind) {
    const original = S.ferramentas[tool], cart = S.carrinho, generation = _cartGeneration;
    if (kind === 'found' && original?.motivo !== 'faltando' && original?._ncAction !== 'found') {
      alert('Esta ocorrência é de avaria. Registre a foto da ferramenta quebrada e peça a conferência da supervisão.'); return;
    }
    document.getElementById('modal-nc').classList.add('hidden'); pendingNCtool = null;
    const dialog = document.getElementById('nc-tool-photo');
    dialog.replaceChildren();
    const title = document.createElement('h2'); title.id = 'nc-photo-title'; title.textContent = kind === 'found' ? 'Ferramenta encontrada' : 'Ferramenta quebrada';
    const context = document.createElement('p'); context.textContent = cart + ' · ' + tool;
    const help = document.createElement('p'); help.textContent = kind === 'found' ? 'Fotografe a ferramenta no carrinho. A foto e a resolução serão registradas no envio do checklist.' : 'Fotografe a ferramenta e o dano. A NC permanece aberta para tratamento, e você pode continuar a operação.';
    const form = document.createElement('form'), label = document.createElement('label'); label.textContent = 'Foto da ferramenta (obrigatória)';
    const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.setAttribute('capture', 'environment'); input.required = true; input.id = 'nc-tool-photo-file'; label.append(input);
    const preview = document.createElement('img'); preview.alt = 'Foto da ferramenta selecionada'; preview.hidden = true;
    const status = document.createElement('p'); status.setAttribute('role', 'status');
    const confirmation = document.createElement('label'), check = document.createElement('input'); check.type = 'checkbox'; check.required = true; check.id = 'nc-tool-photo-confirm';
    confirmation.className = 'nc-tool-photo-confirm'; confirmation.append(check, document.createTextNode(kind === 'found' ? 'Encontrei esta ferramenta, ela pertence a este carrinho e está em condição de uso.' : 'Conferi que a foto mostra esta ferramenta e o dano encontrado.'));
    const submit = document.createElement('button'); submit.type = 'submit'; submit.textContent = kind === 'found' ? 'Registrar encontrada e continuar' : 'Registrar avaria e continuar';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Voltar ao checklist'; cancel.onclick = () => dialog.close();
    let photo = '', processing = false, photoGeneration = 0;
    input.onchange = async () => {
      const currentPhoto = ++photoGeneration;
      photo = ''; preview.hidden = true; const file = input.files[0]; if (!file) return;
      if (!file.type.startsWith('image/') || file.size > 25 * 1024 * 1024) { status.textContent = 'Selecione uma foto de até 25 MB.'; input.value = ''; return; }
      processing = true; submit.disabled = true; status.textContent = 'Preparando a foto…';
      try { const resized = await fileToResizedDataUrl(file, 960, 0.65); if (currentPhoto !== photoGeneration) return; if (resized.length > 900000) throw new Error('A foto ficou grande demais. Tire outra foto.'); photo = resized; preview.src = photo; preview.hidden = false; status.textContent = 'Foto pronta para o registro.'; }
      catch (_) { if (currentPhoto === photoGeneration) { photo = ''; input.value = ''; status.textContent = 'Não foi possível preparar a foto. Tire outra foto da ferramenta.'; } }
      finally { if (currentPhoto === photoGeneration) { processing = false; submit.disabled = false; } }
    };
    form.onsubmit = event => {
      event.preventDefault(); if (processing || !photo || !check.checked) { status.textContent = 'Anexe a foto e confirme a conferência física.'; return; }
      if (S.carrinho !== cart || _cartGeneration !== generation || S.ferramentas[tool] !== original) { status.textContent = 'O carrinho ou a ferramenta mudou. Volte ao checklist e confira novamente.'; return; }
      S.ferramentas[tool] = {
        ...original, status: kind === 'found' ? 'ok' : 'nao_ok', motivo: kind === 'found' ? null : 'quebrado',
        _ncAction: kind === 'found' ? 'found' : 'damage', _ncPhoto: photo,
        _origTs: original?._origTs || '', ...(kind === 'damage' ? { _reportedAt: new Date().toISOString() } : {})
      };
      updateStats(); updateClProgress(); renderCurrentCategory(); updateNextBtn(); salvaRascunho(); dialog.close();
    };
    form.append(label, preview, status, confirmation, submit, cancel); dialog.append(title, context, help, form); dialog.showModal();
  }
  function init() {
    const dialog = document.createElement('dialog'); dialog.id = 'nc-tool-photo'; dialog.className = 'nc-tool-photo'; dialog.setAttribute('aria-labelledby', 'nc-photo-title'); document.body.append(dialog);
    for (const name of ['doLogout', 'trocarUsuario']) { const original = window[name]; if (original) window[name] = function (...args) { dialog.close(); dialog.replaceChildren(); notify(''); return original(...args); }; }
    addEventListener('online', flush); document.addEventListener('visibilitychange', () => { if (!document.hidden) flush(); });
    document.addEventListener('vammo:nc-credential', flush); setInterval(flush, 60000); flush();
  }
  window.VammoNCChecklist = { capture, fieldsForServer, recordConfirmed, flush };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
