/* Management uses authenticated, server-scoped data. No GPS or assignment data
 * is persisted in the browser. A retry always keeps the same operation ID. */
(function () {
  const $ = id => document.getElementById(id);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const state = { devices: [], people: [], actor: null, bases: [], allBases: [], credential: '', loading: null, loaded: false, error: '', pending: new Map(), submitting: false, authRendered: false, generation: 0, mapRequest: 0, helpRequest: 0, triage: '', only: null };
  const labels = { assigned: 'Com responsável', awaiting_return: 'Aguardando devolução', available: 'Disponível', unassigned: 'Sem responsável' };
  const kinds = { assign: 'Transferência de responsável', return: 'Devolução solicitada', release: 'Devolução recebida', syncName:'Nome atualizado pelo e-mail', enroll: 'Cadastro de celular novo pelo app', reenroll: 'QR de reativação gerado após o reset' };
  const fold = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const personLabel = person => (person.name && person.name !== person.email ? person.name : person.deviceName || person.email) + ' · ' + person.email;
  /* Type-to-filter for long selects. The select stays the source of truth (forms
   * keep reading select.value); the box only hides the options that do not match.
   * Call again after rebuilding the options to keep the typed filter. */
  function searchable(select, placeholder) {
    if (!select) return;
    let box = select.previousElementSibling?.classList.contains('phone-picker') ? select.previousElementSibling : null;
    if (!box) {
      const name = select.closest('label')?.firstChild?.textContent?.trim();
      if (name && !select.getAttribute('aria-label')) select.setAttribute('aria-label', name);
      box = document.createElement('input');
      box.type = 'search'; box.className = 'phone-picker'; box.autocomplete = 'off'; box.spellcheck = false;
      box.placeholder = placeholder || 'Digite para filtrar'; box.setAttribute('aria-label', 'Filtrar: ' + (name || 'opções'));
      select.before(box);
      box.addEventListener('input', () => filterOptions(select, box));
      box.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); select.focus(); } });
    }
    select._pickerAll = [...select.options].map(option => option.cloneNode(true));
    filterOptions(select, box);
  }
  function filterOptions(select, box) {
    const terms = fold(box.value).split(/\s+/).filter(Boolean), current = select.value, all = select._pickerAll || [];
    const placeholder = all.find(option => option.value === '');
    const matches = all.filter(option => option.value !== '' && terms.every(term => fold(option.textContent + ' ' + (option.dataset.search || '')).includes(term)));
    select.replaceChildren(...[placeholder, ...matches].filter(Boolean).map(option => option.cloneNode(true)));
    if (placeholder && terms.length) select.options[0].textContent = matches.length ? matches.length + ' encontrado(s): escolha na lista' : 'Nenhum resultado para "' + box.value.trim() + '"';
    const keep = matches.some(option => option.value === current) ? current : terms.length && matches.length === 1 ? matches[0].value : '';
    select.value = keep;
    if (keep !== current) select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function claims(token) { try { const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(Array.from(atob(part), c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''))); } catch (_) { return null; } }
  function credential() {
    let saved = ''; try { saved = sessionStorage.getItem('vammo_phones_credential') || ''; } catch (_) {}
    const token = state.credential || saved;
    const payload = claims(token), user = typeof getStoredAuth === 'function' ? getStoredAuth() : null;
    return payload && payload.exp * 1000 > Date.now() + 10000 && payload.email?.toLowerCase() === user?.email?.toLowerCase() ? token : '';
  }
  function setCredential(token) {
    state.credential = token;
    try { sessionStorage.setItem('vammo_phones_credential', token); } catch (_) {}
    state.authRendered = false;
  }
  function clear() {
    state.generation++; state.loading = null;
    state.credential = ''; state.devices = []; state.people = []; state.approvers = []; state.actor = null; state.allBases = []; state.loaded = false; state.pending.clear(); state.enrollment = false; state.offboarding = null; state.only = null;
    if ($('phones-approvers')) $('phones-approvers').replaceChildren();
    if ($('phones-enroll')) $('phones-enroll').hidden = true;
    if (typeof _presDevices !== 'undefined') { _presDevices = []; _presLoaded = false; }
    closeDialog(); closeDialog('phones-map');
    document.dispatchEvent(new Event('vammo:logout'));
    try { sessionStorage.removeItem('vammo_phones_credential'); } catch (_) {}
    state.authRendered = false;
  }
  async function api(action, payload = {}) {
    const token = credential();
    if (!token) { window.VammoSession?.requireLogin(); const error = new Error('Entre no sistema para acessar os dados da equipe.'); error.code = 'AUTH_REQUIRED'; throw error; }
    if (getConfig().presenceUrl !== DEFAULT_PRESENCE_URL) { const error = new Error('O servidor de celulares difere da integração oficial. Restaure a configuração do app antes de continuar.'); error.code = 'UNTRUSTED_SERVER'; throw error; }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), action === 'agent.cart.analyze' ? 180000 : 45000);
    try {
      const response = await fetch(getConfig().presenceUrl, {
        method: 'POST', credentials: 'omit', redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ ...payload, _action: action, credential: token }), signal: controller.signal
      });
      if (!response.ok) throw Object.assign(new Error('O serviço de celulares não respondeu. Tente novamente.'), { code: response.status === 401 ? 'AUTH_REQUIRED' : response.status === 403 ? 'FORBIDDEN' : 'SERVICE_UNAVAILABLE' });
      const data = await response.json();
      if (data.ok !== true || !data.actor && action === 'phones.list' || action === 'phones.list' && !Array.isArray(data.devices)) {
        const error = new Error(data.error?.message || 'A gestão de celulares ainda não está disponível no servidor.');
        error.code = data.error?.code || 'SERVICE_UNAVAILABLE'; throw error;
      }
      return data;
    } catch (error) {
      if (error.code === 'AUTH_REQUIRED') window.VammoSession?.reject(token);
      if(error.name==='AbortError'){const timeout=new Error('A consulta demorou além do esperado. Tente atualizar novamente.');timeout.code='REQUEST_TIMEOUT';throw timeout;}
      if(error instanceof TypeError){const network=new Error('Não foi possível conectar ao serviço de celulares. Confira a conexão e tente novamente.');network.code='NETWORK_UNAVAILABLE';throw network;}
      throw error;
    } finally { clearTimeout(timer); }
  }
  function message(text, type = 'info') {
    const root = $('phones-message'); if (!root) return;
    root.hidden = !text; root.textContent = text; root.dataset.state = type;
  }
  function authPrompt() {
    authorize($('phones-google-button'), refresh);
  }
  function authorize(container, onSuccess) {
    return window.VammoSession?.requireLogin(onSuccess, container?.id || container?.closest('[id]')?.id || onSuccess) || false;
  }
  async function refresh(options = {}) {
    if (!$('phones-content')) return;
    if (!credential()) { if ($('panel-frota').classList.contains('active')) authPrompt(); return; }
    if (state.loading) return state.loading;
    const generation = state.generation;
    state.loading = (async () => {
      const button = $('phones-refresh'); if (button) button.disabled = true;
      if (!options.silent || !state.loaded) message('Consultando os celulares da equipe…');
      try {
        // O líder também recebe, só para ver, os celulares das outras bases (30/12/2026): a lista vem inteira
        // e a tela começa pela equipe do link de supervisor ou pela primeira equipe da pessoa.
        const base = typeof isSupervisor === 'function' && isSupervisor() ? _SUPERVISOR_BASE : '';
        const data = await api('phones.list', { base: '' });
        if (generation !== state.generation) return;
        state.devices = data.devices; state.people = data.people || []; state.actor = data.actor; state.bases = data.bases || []; state.allBases = data.allBases || state.bases; state.approvers = data.approvers || []; state.lifecycleEnabled = !!data.lifecycleEnabled; state.automaticDeviceNames=!!data.automaticDeviceNames; state.offboarding = data.offboarding || null; state.enrollment = !!data.enrollment; state.loaded = true; state.error = '';
        _presDevices = data.devices.map(device => ({ ...device, email: device.ownerEmail, tokens: _nameTokens(device.number) }));
        _presLoaded = true; _presErro = '';
        $('phones-auth').hidden = true; $('phones-content').hidden = false;
        const select = $('phones-base'), previous = select.options.length ? select.value : null;
        const viewOnly = state.actor.central ? [] : state.allBases.filter(value => !state.bases.includes(value) && state.devices.some(item => item.readOnly && item.base === value));
        const choices = state.actor.central ? [''].concat(state.bases) : state.bases.concat(state.bases.length > 1 || viewOnly.length ? [''] : [], viewOnly);
        select.innerHTML = choices.map(value => '<option value="' + escape(value) + '">' + escape(!value ? 'Todas as equipes' : viewOnly.includes(value) ? value + ' · só ver' : value) + '</option>').join('');
        select.value = choices.includes(previous) ? previous : choices.includes(base) ? base : choices[0] || '';
        select.disabled = choices.length === 1;
        $('phones-updated').textContent = 'Consulta confirmada em ' + date(data.serverTime) + '. A localização indica o último ponto recebido e pode levar alguns minutos para atualizar.';
        const enrollButton = $('phones-enroll'); if (enrollButton) enrollButton.hidden = !state.enrollment;
        message(''); render(); renderApprovers(); document.dispatchEvent(new Event('vammo:phones-updated'));
        if ($('panel-carrinhos')?.classList.contains('active')) renderCarrinhos();
      } catch (error) {
        if (generation !== state.generation) return;
        state.error = error.message;
        if (error.code === 'AUTH_REQUIRED') authPrompt();
        else message(state.loaded ? 'Não foi possível atualizar. Os dados abaixo são da última consulta confirmada. ' + error.message : error.message, 'error');
      } finally { if (generation === state.generation) { state.loading = null; if (button) button.disabled = false; } }
    })();
    return state.loading;
  }
  function date(value) {
    const time = new Date(value); return value && Number.isFinite(time.getTime()) ? time.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'Não informado';
  }
  function age(value) {
    const time = new Date(value).getTime();
    if (!value || !Number.isFinite(time)) return 'Não informado';
    const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
    return minutes < 1 ? 'há menos de 1 min' : minutes < 60 ? 'há ' + minutes + ' min' : minutes < 1440 ? 'há ' + Math.floor(minutes / 60) + ' h' : 'há ' + Math.floor(minutes / 1440) + ' dia(s)';
  }
  function device(id) { return state.devices.find(item => String(item.deviceId) === String(id)); }
  function personName(email) { return state.people.find(person => person.email === email)?.name || email; }
  function pendingFor(item) { return state.pending.get(item.deviceId) || item.pending; }
  // Damaged phones split by approval: waiting for the coordinator/manager, or approved and waiting to go to repair.
  function lifeStage(item) {
    // Owner dismissed in the maintenance register and the phone not collected yet.
    if (item.offboarding && (!item.lifecycle || item.lifecycle.status === 'normal')) return 'collect';
    if (item.lifecycle?.status !== 'damaged') return '';
    return item.lifecycle.incident?.approval === 'pending' ? 'approval' : 'awaiting_repair';
  }
  const canApprove = base => (state.actor?.approverBases || []).includes(base);
  const day = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? value.slice(8, 10) + '/' + value.slice(5, 7) + '/' + value.slice(0, 4) : 'data não informada';
  function collectText(flag) {
    return 'Colaborador desligado em ' + day(flag.terminatedAt) + ' no cadastro da manutenção. Recolher o celular até ' + day(flag.deadline) + (flag.overdue ? ' (atrasado ' + flag.daysLate + ' dia' + (flag.daysLate === 1 ? '' : 's') + ').' : '.');
  }
  // Where the dismissal list comes from and how old it is; a failure is shown, never an empty list.
  function registerNote() {
    const source = state.offboarding; if (!source) return '';
    if (!source.checkedAt) return '<p class="phone-warning">Os desligamentos do cadastro da manutenção não puderam ser consultados agora' + (source.error ? ' (' + escape(source.error) + ')' : '') + '. Recolhimentos continuam possíveis informando o motivo.</p>';
    const label = 'Desligamentos conferidos no cadastro da manutenção ' + age(source.checkedAt) + '.';
    if (source.stale) return '<p class="phone-warning">' + escape(label) + ' A consulta mais recente falhou' + (source.error ? ' (' + escape(source.error) + ')' : '') + '; a lista pode estar desatualizada.</p>';
    if (source.incomplete) return '<p class="phone-warning">' + escape(label) + ' A lista veio no limite de linhas do Metabase e pode estar incompleta.</p>';
    return '<p class="phones-board-source">' + escape(label) + '</p>';
  }
  function renderBoard(selectedBase) {
    const board = $('phones-base-board'); if (!board) return;
    // Quadro de avarias e desligamentos: só das equipes que a pessoa altera (as outras bases ela só vê).
    const bases = selectedBase ? [selectedBase].filter(base => state.bases.includes(base)) : state.bases;
    board.hidden = !state.lifecycleEnabled || !bases.length; if (board.hidden) return;
    const tiles = bases.map(base => {
      const here = state.devices.filter(item => !item.registrationCandidateFor && item.base === base);
      const n = stage => here.filter(item => lifeStage(item) === stage).length;
      return { base, waiting: n('awaiting_repair'), approval: n('approval'), repair: here.filter(item => item.lifecycle?.status === 'repair').length,
        collect: n('collect'), late: here.filter(item => lifeStage(item) === 'collect' && item.offboarding.overdue).length, collected: here.filter(item => item.lifecycle?.status === 'offboarding').length };
    });
    const nobody = !state.approvers?.length;
    board.innerHTML = '<div class="phones-board-head"><h2>Celulares por base: avarias e desligamentos</h2><p>Aguardando conserto = avaria aprovada pelo coordenador ou pela gerência e ainda não enviada à assistência. A recolher = celular ainda no nome de colaborador desligado; o prazo é de 48 horas.</p>' + registerNote() + '</div>' +
      (nobody ? '<p class="phone-warning">Ninguém cadastrado para aprovar avarias. As avarias ficam aguardando aprovação até a gestão central cadastrar coordenadores ou gerência abaixo.</p>' : '') +
      '<div class="phones-board-grid">' + tiles.map(tile => {
        const mine = tile.approval && canApprove(tile.base);
        return '<article class="phones-board-tile' + (tile.waiting ? ' has-waiting' : '') + (mine ? ' needs-me' : '') + (tile.late ? ' has-late' : '') + '"><h3>' + escape(tile.base) + '</h3>' +
          '<button type="button" data-phone-board="awaiting_repair" data-base="' + escape(tile.base) + '"><strong>' + tile.waiting + '</strong><span>aguardando conserto</span></button>' +
          '<button type="button" data-phone-board="approval" data-base="' + escape(tile.base) + '"><strong>' + tile.approval + '</strong><span>' + (mine ? 'aguardando sua aprovação' : 'aguardando aprovação') + '</span></button>' +
          '<button type="button" data-phone-board="collect" data-base="' + escape(tile.base) + '"><strong>' + tile.collect + '</strong><span>de desligados a recolher' + (tile.late ? ' · ' + tile.late + ' fora do prazo' : '') + '</span></button>' +
          '<p>' + tile.repair + ' em conserto · ' + tile.collected + ' recolhido(s) aguardando reset</p></article>';
      }).join('') + '</div>';
  }
  function showStage(stage, base) {
    const select = $('phones-base');
    if (!select.disabled && [...select.options].some(option => option.value === base)) select.value = base;
    $('phones-filter').value = 'life:' + stage; $('phones-search').value = ''; if ($('phones-defect')) $('phones-defect').value = ''; state.triage = ''; state.only = null;
    render(); $('phones-list').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // Vindo de outra tela (card do carrinho): abre o card deste aparelho, com Localizar, IAgo e Histórico à mão.
  async function focusDevice(deviceId, origin = {}) {
    if (!$('phones-content')) return false;
    state.only = { id: String(deviceId), cart: origin.cart || '' };
    if (!state.loaded && credential()) { try { await refresh({ silent: true }); } catch (_) {} }
    const item = state.devices.find(entry => String(entry.deviceId) === state.only.id), select = $('phones-base');
    // A equipe escolhida precisa conter o aparelho; senão o card ficaria escondido pelo filtro de equipe.
    if (item && select && !select.disabled && select.value && select.value !== item.base) {
      const options = [...select.options].map(option => option.value);
      select.value = options.includes(item.base) ? item.base : options.includes('') ? '' : select.value;
    }
    state.triage = ''; render();
    const target = $('phones-triage') || $('phones-list');
    if (target) {
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
      // A barra fixa do topo (e a faixa da demonstração) cobre o começo da tela: rolar de novo descontando o que cobre.
      const cover = Math.max(0, ...[...document.querySelectorAll('.top-bar'), ...document.body.children]
        .filter(node => /^(fixed|sticky)$/.test(getComputedStyle(node).position))
        .map(node => node.getBoundingClientRect()).filter(rect => rect.top < innerHeight / 3 && rect.width > innerWidth / 2).map(rect => rect.bottom));
      if (cover > 0) { target.style.scrollMarginTop = Math.ceil(cover + 12) + 'px'; target.scrollIntoView({ behavior: 'instant', block: 'start' }); }
    }
    return !!item;
  }
  const roleLabel = { coordenador: 'Coordenador da base', gerente: 'Gerência (todas as bases)' };
  function renderApprovers() {
    const root = $('phones-approvers'); if (!root) return;
    root.hidden = !state.lifecycleEnabled; if (root.hidden) return;
    const list = state.approvers || [], central = !!state.actor?.central, open = root.open;
    const entry = item => '<li><span><strong>' + escape(item.name || item.email) + '</strong> ' + escape(item.email) + '</span>' + (central ? '<button type="button" data-approver-remove data-role="' + escape(item.role) + '" data-base="' + escape(item.base) + '" data-email="' + escape(item.email) + '">Remover</button>' : '') + '</li>';
    const managers = list.filter(item => item.role === 'gerente'), bases = state.bases;
    let html = '<summary>Aprovação de avarias: coordenadores e gerência (' + list.length + ')</summary><div class="phones-approvers-body">' +
      '<p>A avaria de celular só segue para recebimento e conserto depois da aprovação do coordenador da base ou da gerência. Quem registra e também aprova a base já deixa a avaria aprovada.</p>' +
      '<h3>Gerência: aprova todas as bases</h3><ul>' + (managers.map(entry).join('') || '<li class="phones-approvers-empty">Ninguém cadastrado.</li>') + '</ul>' +
      bases.map(base => '<h3>Coordenação · ' + escape(base) + '</h3><ul>' + (list.filter(item => item.role === 'coordenador' && item.base === base).map(entry).join('') || '<li class="phones-approvers-empty">Sem coordenador cadastrado.</li>') + '</ul>').join('');
    if (central) html += '<form id="phones-approver-form"><h3>Cadastrar</h3><label>Papel<select id="phones-approver-role"><option value="coordenador">Coordenador da base</option><option value="gerente">Gerência (todas as bases)</option></select></label>' +
      '<label id="phones-approver-base-wrap">Base<select id="phones-approver-base">' + state.bases.map(base => '<option>' + escape(base) + '</option>').join('') + '</select></label>' +
      '<label>E-mail<input id="phones-approver-email" type="email" required list="phones-approver-people" autocomplete="off" placeholder="nome.sobrenome@vammo.com"></label><datalist id="phones-approver-people">' + state.people.map(person => '<option value="' + escape(person.email) + '">' + escape(personLabel(person)) + '</option>').join('') + '</datalist>' +
      '<button type="submit" class="phone-primary">Cadastrar</button><p id="phones-approver-message" role="status"></p></form>';
    root.innerHTML = html + '</div>'; root.open = open;
    const role = $('phones-approver-role');
    if (role) role.onchange = () => { $('phones-approver-base-wrap').hidden = role.value === 'gerente'; };
  }
  async function saveApprover(payload, note) {
    if (state.submitting) return;
    state.submitting = true; const node = $('phones-approver-message'); if (node) { node.textContent = 'Salvando o cadastro…'; node.dataset.error = 'false'; }
    try {
      await api('phones.approvers.save', payload);
      await refresh({ silent: true });
      message(note, 'success');
    } catch (error) {
      const current = $('phones-approver-message'); if (current) { current.textContent = error.message; current.dataset.error = 'true'; } else message(error.message, 'error');
    } finally { state.submitting = false; }
  }
  // Login gate fallback: coordinators and management come from the approval register on the server.
  async function access(token) {
    if (getConfig().presenceUrl !== DEFAULT_PRESENCE_URL) throw new Error('Servidor de celulares não oficial.');
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(getConfig().presenceUrl, { method: 'POST', credentials: 'omit', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ _action: 'phones.access', credential: token }), signal: controller.signal });
      const data = await response.json();
      if (data.ok !== true || !data.actor) { const error = new Error(data.error?.message || 'Conta sem acesso.'); error.code = data.error?.code || 'FORBIDDEN'; throw error; }
      return data.actor;
    } finally { clearTimeout(timer); }
  }
  function render() {
    if (!$('phones-content')) return;
    if (!credential()) { authPrompt(); return; }
    if (!state.loaded) { message(state.error || 'Consultando os celulares da equipe…'); return; }
    const query = ($('phones-search').value || '').trim().toLowerCase();
    const base = $('phones-base').value, filter = $('phones-filter').value;
    const scoped = state.devices.filter(item => !item.registrationCandidateFor && (!base || item.base === base));
    const statuses = new Map(scoped.map(item => [item, cardStatus(item)]));
    renderTriage(scoped, statuses);
    const visible = scoped.filter(item => {
      // Aberto pelo card do carrinho: só este aparelho, até a pessoa mexer na busca ou nos filtros.
      if (state.only) return String(item.deviceId) === state.only.id;
      const matches = !query || [item.number, item.ownerEmail, personName(item.ownerEmail), item.serial, item.imei, item.deviceId, item.lifecycle?.id, item.lifecycle?.incident?.originOwner, item.lifecycle?.incident?.note].join(' ').toLowerCase().includes(query);
      const status = !filter || (filter.startsWith('life:') ? lifeStage(item) === filter.slice(5) || item.lifecycle?.status === filter.slice(5) : filter === 'offline' ? !item.online : filter === 'pending' ? !!pendingFor(item) || !!item.lifecyclePending : !item.lifecycleUnavailable && item.responsibilityStatus === filter);
      const defect = $('phones-defect')?.value;
      return matches && status && (!defect || item.lifecycle?.incident?.defect === defect) && (!state.triage || statuses.get(item).key === state.triage);
    }).sort((a, b) => cardOrder(statuses.get(a)) - cardOrder(statuses.get(b)) || Number(a.deviceId) - Number(b.deviceId));
    $('phones-summary').textContent = scoped.length + ' aparelho(s) na equipe · ' + scoped.filter(item => item.online).length + ' com conexão recente · ' + scoped.filter(item => item.responsibilityStatus === 'awaiting_return').length + ' aguardando devolução';
    renderBoard(base);
    if ($('phones-lifecycle-summary')) { const mine = scoped.filter(item => !item.readOnly), count = value => mine.filter(item => item.lifecycle?.status === value).length, stage = value => mine.filter(item => lifeStage(item) === value).length; $('phones-lifecycle-summary').hidden = !state.lifecycleEnabled || !mine.length; const candidates = state.devices.filter(item => item.registrationCandidateFor && (!base || item.base === base)).length; $('phones-lifecycle-summary').textContent = stage('approval') + ' avaria(s) aguardando aprovação · ' + stage('awaiting_repair') + ' aguardando conserto · ' + count('repair') + ' em conserto · ' + stage('collect') + ' de desligados a recolher · ' + count('offboarding') + ' recolhido(s) aguardando reset · ' + count('configuring') + ' aguardando configuração/testes · ' + count('reserved') + ' reservado(s) aguardando entrega · ' + count('retired') + ' baixado(s)' + (candidates ? '. ' + candidates + ' cadastro(s) com identificação já conhecida aguardam conferência no retorno de conserto; não somam outro aparelho.' : ''); }
    $('phones-list').innerHTML = visible.map(item => cardHtml(item, statuses.get(item))).join('') || '<div class="phones-empty"><h2>Nenhum celular encontrado</h2><p>' + (state.devices.length ? (state.only ? 'Este celular pode ser de outra equipe ou ter saído do cadastro. Toque em Ver todos os celulares.' : state.triage ? 'Nenhum celular nesta situação com os filtros atuais. Toque em Todos para ver a equipe inteira.' : 'Revise os filtros de equipe, situação e busca.') : 'Os aparelhos aparecem pela equipe cadastrada, mesmo sem check-in em carrinho. Aparelhos sem equipe definida precisam ser vinculados pela gestão central.') + '</p></div>';
  }
  // Card (30/12/2026): a situação em uma palavra e uma cor no topo; o que fazer; um botão em destaque quando há o que resolver.
  // A situação vem de assets/js/phones-status.js, que só traduz os alertas do servidor (os mesmos do IAgo).
  function cardStatus(item) {
    return window.VammoPhoneStatus.status(item, { now: Date.now(), stage: lifeStage(item), pending: !!pendingFor(item) || !!item.lifecyclePending, canApprove: canApprove(item.base) });
  }
  function cardOrder(st) {
    const groups = window.VammoPhoneStatus.GROUPS.map(group => group.key);
    return window.VammoPhoneStatus.RANK[st.tone] * 10 + groups.indexOf(st.key);
  }
  const ICON_PATHS = {
    check: 'M20 6 9 17l-5-5', alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
    wifiOff: 'M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 4.2-2.4M19 12.9a10 10 0 0 0-2.1-1.6M2 8.8a15 15 0 0 1 4.2-2.7M10.7 5.1A15 15 0 0 1 22 8.8M12 20h.01',
    wifi: 'M5 12.6a10 10 0 0 1 14 0M8.5 16.1a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 20 0M12 20h.01',
    userX: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM17 8l5 5M22 8l-5 5',
    help: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
    wrench: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z',
    box: 'M3 4h18v4H3zM5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4', clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2',
    pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    spark: 'M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2zM19 3v4M21 5h-4',
    swap: 'M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3',
    battery: 'M4 7h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM22 11v2',
    user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'
  };
  const icon = name => '<svg class="phone-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + (ICON_PATHS[name] || ICON_PATHS.help) + '"/></svg>';
  const CUSTODY_LABEL = { employee: 'Com colaborador', base: 'Na base', central: 'Com a gestão central', repair: 'Na assistência', retired: 'Retirado de uso' };
  // Filtros rápidos: quantos celulares da equipe em cada situação. Tocar filtra; tocar de novo volta para todos.
  function renderTriage(scoped, statuses) {
    const root = $('phones-triage'); if (!root) return;
    if (state.only) {
      const found = scoped.some(item => String(item.deviceId) === state.only.id);
      root.innerHTML = '<p class="phones-only" role="status">' + (found ? 'Mostrando só o Celular ' + escape(state.only.id) : 'O Celular ' + escape(state.only.id) + ' não está na sua lista de celulares') + (state.only.cart ? ', aberto pelo carrinho ' + escape(state.only.cart) : '') + '.</p><button type="button" data-phone-only-clear>Ver todos os celulares</button>';
      return;
    }
    const count = key => scoped.filter(item => statuses.get(item).key === key).length;
    if (state.triage && !count(state.triage)) state.triage = '';
    root.innerHTML = '<button type="button" data-phone-triage="" aria-pressed="' + !state.triage + '">Todos <b>' + scoped.length + '</b></button>' +
      window.VammoPhoneStatus.GROUPS.map(group => {
        const n = count(group.key);
        return '<button type="button" class="tone-' + group.tone + '" data-phone-triage="' + group.key + '" aria-pressed="' + (state.triage === group.key) + '"' + (n ? '' : ' disabled') + '><i aria-hidden="true"></i>' + escape(group.label) + ' <b>' + n + '</b></button>';
      }).join('');
  }
  function cardHtml(item, st) {
    const pending = pendingFor(item), hasLocation = Number.isFinite(item.lat) && Number.isFinite(item.lon), id = escape(item.deviceId), life = item.lifecycle;
    const mapOff = item.syncStatus !== 'confirmed' || item.lifecycleUnavailable || item.lifecyclePending, transferOff = pending || mapOff;
    const button = (key, attrs, iconName, label, enabled) => ({ key, enabled, html: primary => '<button type="button"' + (primary ? ' class="phone-primary"' : '') + ' ' + attrs + (enabled ? '' : ' disabled') + '>' + icon(iconName) + escape(label) + '</button>' });
    // Celular de outra equipe (30/12/2026): só ver. Sem Localizar, Histórico ou alteração; o IAgo ajuda a entender
    // e o pedido de transferência vai pelo Slack ao líder da equipe dona.
    const ro = !!item.readOnly;
    const buttons = ro ? [
      button('help', 'data-phone-action="help" data-id="' + id + '"', 'spark', 'IAgo, me ajuda', true),
      button('ask', 'data-phone-action="ask" data-id="' + id + '"', 'swap', 'Pedir transferência', true)
    ] : [
      button('map', 'data-phone-action="map" data-id="' + id + '"', 'pin', 'Localizar', !mapOff),
      button('help', 'data-phone-action="help" data-id="' + id + '"', 'spark', 'IAgo, me ajuda', true),
      button('history', 'data-phone-action="history" data-id="' + id + '"', 'clock', 'Histórico', true),
      button('transfer', 'data-phone-action="transfer" data-id="' + id + '"', 'swap', 'Alterar responsável', !transferOff),
      state.lifecycleEnabled && button('lifecycle', 'data-phone-lifecycle="' + id + '"', 'wrench', 'Avaria e conserto', !pending)
    ].filter(Boolean);
    // O botão em destaque é o próximo passo da situação; se ele estiver bloqueado, o IAgo ajuda a entender.
    const lead = st.primary ? buttons.find(entry => entry.key === st.primary && entry.enabled) || buttons.find(entry => entry.key === 'help') : null;
    const ordered = lead ? [lead].concat(buttons.filter(entry => entry !== lead)) : buttons;
    const owner = item.ownerEmail ? personName(item.ownerEmail) : 'Sem responsável';
    const facts = (st.signalInNote ? '' : '<li class="phone-fact" title="' + escape(date(item.lastUpdate)) + '">' + icon(item.online ? 'wifi' : 'wifiOff') + escape(item.online ? 'Conectado agora' : item.lastUpdate ? 'Visto ' + window.VammoPhoneStatus.since(item.lastUpdate, Date.now()) : 'Nunca conectou') + '</li>') +
      (item.battery == null ? '' : '<li class="phone-fact' + (st.batteryTone ? ' tone-' + st.batteryTone : '') + '" title="Bateria na última conexão">' + icon('battery') + escape(item.battery) + '%' + (st.batteryWord ? ' · bateria ' + st.batteryWord : '') + '</li>') +
      st.extras.map(extra => '<li class="phone-flag tone-' + escape(extra.tone) + '">' + escape(extra.text) + '</li>').join('');
    const lifeBlock = state.lifecycleEnabled && life && (life.status !== 'normal' || item.missingRegistration) ? '<div class="phone-life-state"><span>' + escape(life.id) + ' · ' + escape(CUSTODY_LABEL[life.custody] || '') + '</span>' + (life.incident ? '<span>' + escape(life.incident.note) + '</span>' : '') + (item.missingRegistration ? '<span>Cadastro não encontrado no Headwind. O patrimônio e o histórico foram preservados.</span>' : '') + '</div>' : '';
    const spec = (label, value) => '<div><dt>' + escape(label) + '</dt><dd>' + escape(value) + '</dd></div>';
    const next = ro ? 'Este celular é da equipe ' + (item.base || 'sem equipe') + ': só a gestão ou o líder de lá alteram. Se ele passou a ser usado na sua equipe, toque em Pedir transferência e cole a mensagem no Slack.' : st.next;
    return '<article class="phone-card tone-' + escape(st.tone) + (pending ? ' phone-pending' : '') + (ro ? ' phone-readonly' : '') + '" data-status="' + escape(st.key) + '">' +
      '<div class="phone-state"><span class="phone-state-icon">' + icon(st.icon) + '</span><div><strong>' + escape(st.label) + '</strong>' + (st.note ? '<span>' + escape(st.note) + '</span>' : '') + '</div></div>' +
      '<div class="phone-card-body">' +
      '<div class="phone-card-head"><h2>Celular ' + id + '</h2><span class="phone-base">' + escape(item.base || 'Sem equipe') + (ro ? ' · só ver' : '') + '</span></div>' +
      '<div class="phone-owner">' + icon('user') + '<div><strong>' + escape(owner) + '</strong>' + (item.ownerEmail && owner !== item.ownerEmail ? '<span>' + escape(item.ownerEmail) + '</span>' : '') + '</div></div>' +
      (facts ? '<ul class="phone-facts">' + facts + '</ul>' : '') +
      (lifeStage(item) === 'collect' ? '<div class="phone-offboarding' + (item.offboarding.overdue ? ' is-late' : '') + '"><p>' + escape(collectText(item.offboarding)) + '</p><button type="button" class="phone-primary" data-phone-lifecycle="' + id + '" data-life-start="collect" ' + (pending || item.lifecyclePending ? 'disabled' : '') + '>Recolher celular</button></div>' : '') +
      lifeBlock +
      (pending ? '<div class="phone-pending-note"><p>Atualização em conferência. A entrega não precisa ser repetida.</p>' + (pending.canReconcile !== false ? '<button type="button" data-phone-action="reconcile" data-id="' + id + '">Conferir atualização</button>' : '<p>Aguardando conferência por ' + escape(pending.actorEmail) + '.</p>') + '</div>' : '') +
      (item.nameSyncPending ? '<p class="phone-warning">O nome foi atualizado no Headwind e aguarda sincronização no aparelho. Conecte o celular e atualize o Headwind.</p>' : '') +
      (next ? '<p class="phone-next"><strong>O que fazer:</strong> ' + escape(next) + '</p>' : '') +
      '<div class="phone-actions' + (lead ? ' has-lead' : '') + '">' + ordered.map(entry => entry.html(entry === lead)).join('') + '</div>' +
      (!ro && state.automaticDeviceNames && item.needsNameUpdate && item.ownerEmail && !pending && !item.lifecyclePending && !item.lifecycleUnavailable && item.syncStatus === 'confirmed' ? '<button type="button" class="phone-name-sync" data-phone-action="syncName" data-id="' + id + '">Atualizar nome pelo e-mail</button>' : '') +
      '<details class="phone-specs"><summary>Dados do aparelho</summary><dl>' +
        spec('Nome no Headwind', item.number || 'Cadastro Headwind') + spec('Vínculo', labels[item.responsibilityStatus] || 'Conferir cadastro') +
        spec('Serial', item.serial || 'Não informado') + spec('IMEI', item.imei || 'Não informado') +
        spec('Última conexão', date(item.lastUpdate)) + spec('Bateria', item.battery == null ? 'Não informada' : item.battery + '% na última conexão') +
        (life ? spec('Patrimônio', life.id + ' · ' + (CUSTODY_LABEL[life.custody] || '')) : '') +
        (ro ? '' : spec('Última posição', hasLocation ? date(item.locTs) + ' · ' + (item.locFonte || 'Origem não informada') : 'Consultada ao abrir Localizar')) +
      '</dl></details></div></article>';
  }
  function changeBase() { render(); }
  function closeDialog(id = 'phones-dialog') { const dialog = $(id); if (dialog?.open) dialog.close(); if (id === 'phones-map') {state.mapRequest++;$('phones-map-content').replaceChildren();} }
  async function map(id) {
    const item=device(id);if(!item)return;
    // Celular de outra equipe: a posição fica com a equipe dona e a gestão (o servidor também recusa).
    if(item.readOnly){$('phones-map-content').innerHTML='<div class="phone-dialog-heading"><h2 id="phones-map-title">Celular '+escape(id)+'</h2><button type="button" data-close="phones-map" aria-label="Fechar">×</button></div><p role="status">Este celular é da equipe '+escape(item.base||'sem equipe')+'. Localizar fica com a equipe dele e com a gestão.</p>';if(!$('phones-map').open)$('phones-map').showModal();return;}
    const request=++state.mapRequest;
    if(Number.isFinite(item.lat)&&Number.isFinite(item.lon)){renderMap(item);return;}
    const generation=state.generation,dialog=$('phones-map'),root=$('phones-map-content');
    const heading='<div class="phone-dialog-heading"><h2 id="phones-map-title">Última posição do celular '+escape(id)+'</h2><button type="button" data-close="phones-map" aria-label="Fechar mapa">×</button></div>';
    root.innerHTML=heading+'<p role="status">Consultando a última posição deste aparelho…</p>';if(!dialog.open)dialog.showModal();
    try{const data=await api('phones.location',{deviceId:id});if(generation!==state.generation||request!==state.mapRequest||!dialog.open)return;
      const current=device(id),fresh=data.device;
      if(!current||!fresh||current.version!==fresh.version||current.ownerEmail!==fresh.ownerEmail||current.serial!==fresh.serial)throw new Error('O cadastro mudou durante a consulta. Atualize a lista antes de localizar.');
      Object.assign(current,{lat:fresh.lat,lon:fresh.lon,locTs:fresh.locTs,locFonte:fresh.locFonte});render();
      if(!Number.isFinite(current.lat)||!Number.isFinite(current.lon)){root.innerHTML=heading+'<p role="status">O Headwind ainda não recebeu uma localização válida deste aparelho. Confira a permissão de localização e a comunicação do celular.</p>';return;}
      renderMap(current);
    }catch(error){if(generation===state.generation&&request===state.mapRequest&&dialog.open)root.innerHTML=heading+'<p role="status" class="phone-form-error">'+escape(error.message)+'</p>';}
  }
  function renderMap(item) {
    const id=item.deviceId;
    const lat = item.lat, lon = item.lon, box = [lon - .004, lat - .004, lon + .004, lat + .004].join(',');
    const stale = Date.now() - Number(item.locTs) > 15 * 60000;
    $('phones-map-content').innerHTML = '<div class="phone-dialog-heading"><h2 id="phones-map-title">Última posição do celular ' + escape(id) + '</h2><button type="button" data-close="phones-map" aria-label="Fechar mapa">×</button></div><p><strong>' + escape(date(item.locTs)) + '</strong> · ' + escape(age(item.locTs)) + '</p><p>' + (item.locFonte === 'Rede' ? 'Posição aproximada por rede; a precisão pode ser menor.' : 'Posição informada pelo GPS do aparelho.') + '</p>' + (stale ? '<p class="phone-warning">Esta posição é antiga. Ela não confirma onde o aparelho está agora.</p>' : '') + '<iframe title="Última posição recebida do celular" referrerpolicy="no-referrer" src="https://www.openstreetmap.org/export/embed.html?bbox=' + box + '&amp;layer=mapnik&amp;marker=' + lat + ',' + lon + '"></iframe><p>Aparelhos sem sinal ou desligados mantêm a última posição recebida.</p><a class="btn-primary" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&amp;query=' + lat + ',' + lon + '">Abrir no Google Maps</a>';
    if(!$('phones-map').open)$('phones-map').showModal();
  }
  async function history(id) {
    const item = device(id); if (!item || item.readOnly) return;
    const root = $('phones-dialog-content');
    root.innerHTML = '<div class="phone-dialog-heading"><h2 id="phones-dialog-title">Histórico do celular ' + escape(id) + '</h2><button type="button" data-close="phones-dialog" aria-label="Fechar histórico">×</button></div><div id="phone-history-content" role="status">Consultando histórico…</div>';
    $('phones-dialog').showModal();
    try {
      const data = await api('phones.history', { deviceId: id });
      if (!$('phone-history-content')) return;
      $('phone-history-content').innerHTML = (data.history || []).map(event => {
        const responsibility=event.kind==='syncName'?'Responsável mantido: '+escape(event.fromEmail):escape(event.fromEmail||'Sem responsável')+' → '+escape(event.toEmail||'Disponível');
        const numbering=event.numberBefore&&event.numberAfter&&event.numberBefore!==event.numberAfter?'<p>Número no Headwind: '+escape(event.numberBefore)+' → '+escape(event.numberAfter)+'</p>':'';
        return '<article class="phone-history-event"><h3>'+escape(kinds[event.kind]||'Alteração de vínculo')+'</h3><p>'+responsibility+'</p>'+numbering+'<p>'+escape(event.fromBase||'Sem equipe')+' → '+escape(event.toBase||'Sem equipe')+'</p><p>'+escape(event.reason)+'</p><p class="phone-history-meta">'+escape(date(event.createdAt))+' · '+escape(event.actorEmail)+'</p><strong>'+(event.state==='confirmed'?'Confirmado em '+escape(date(event.confirmedAt)):event.state==='pending'?'Em conferência':'Não concluído')+'</strong></article>';
      }).join('') || '<p>Nenhuma transferência registrada neste sistema. O responsável atual veio do cadastro do Headwind.</p>';
    } catch (error) { if ($('phone-history-content')) $('phone-history-content').textContent = error.message; }
  }
  // "IAgo, me ajuda" (29/12/2026): quem está usando este celular. Pelo IMEI dos check-ins quando o celular já
  // tem o ícone novo; senão, só pistas, ditas como pistas. Só leitura: a troca continua no fluxo de sempre.
  async function help(id) {
    const item = device(id); if (!item) return;
    const root = $('phones-dialog-content'), request = ++state.helpRequest;
    root.innerHTML = '<div class="phone-dialog-heading"><h2 id="phones-dialog-title">IAgo, me ajuda · Celular ' + escape(id) + '</h2><button type="button" data-close="phones-dialog" aria-label="Fechar">×</button></div><div id="phone-help-content" class="phone-help" role="status">Procurando nos check-ins dos carrinhos quem usou este celular…</div>';
    if (!$('phones-dialog').open) $('phones-dialog').showModal();
    try {
      const data = await api('phones.investigate', { deviceId: id });
      if (request !== state.helpRequest || !$('phone-help-content')) return;
      $('phone-help-content').innerHTML = helpHtml(item, data);
    } catch (error) { if (request === state.helpRequest && $('phone-help-content')) $('phone-help-content').innerHTML = '<p class="phone-form-error">' + escape(error.message) + '</p>'; }
  }
  function helpHtml(item, data) {
    const d = data.device || {}, by = data.byDevice || {}, clues = data.clues || {}, owner = clues.owner;
    const who = person => '<strong>' + escape(person.name || person.email) + '</strong>';
    const when = ts => escape(date(ts)) + ' (' + escape(age(ts)) + ')';
    const list = rows => '<ul class="phone-help-list">' + rows.map(row => '<li>' + row + '</li>').join('') + '</ul>';
    let html = '<p>' + escape(d.number || item.number || '') + ' · responsável no cadastro: ' + (d.ownerEmail ? who({ name: d.ownerName, email: d.ownerEmail }) : '<strong>sem responsável</strong>') + '. Última conexão ' + escape(age(d.lastSeen || item.lastUpdate)) + (d.wifiBase ? ', pelo Wi-Fi de ' + escape(d.wifiBase) : '') + '.</p>';
    if (data.checkinsError) return html + '<p class="phone-warning">' + escape(data.checkinsError) + ' Sem os check-ins não dá para dizer quem usou o celular. Tente de novo em instantes.</p>';
    html += '<h3>Pelo próprio celular (IMEI)</h3>';
    if (!by.hasImei) html += '<p class="phone-location-note">Este cadastro não tem IMEI no Headwind; a busca usa o nome do aparelho.</p>';
    if (by.uses?.length) {
      const s = by.suggestion;
      if (s) html += '<div class="phone-help-found"><p>' + who(s) + ' fez check-in com este celular em ' + when(s.ts) + ', no carrinho ' + escape(s.cart) + '.</p>' +
        (s.phones ? '<p>Essa pessoa já tem outro celular no nome. Confira com ela qual dos dois está usando.</p>' : '') +
        (s.active === false ? '<p>Essa pessoa está inativa no cadastro de colaboradores.</p>' : '') +
        (item.readOnly ? '<p>Se for isso, peça ao líder de ' + escape(item.base || 'outra equipe') + ' para alterar o responsável (botão Pedir transferência no card).</p></div>' :
        '<p>Confirme com a pessoa e, se for isso, altere o responsável.</p>' +
        '<div class="phone-actions"><button type="button" class="phone-primary" data-phone-help-assign="' + escape(item.deviceId) + '" data-email="' + escape(s.email) + '" data-base="' + escape(s.base || '') + '" data-when="' + escape(date(s.ts)) + '" data-cart="' + escape(s.cart) + '"' + (pendingFor(item) || item.syncStatus !== 'confirmed' || item.lifecycleUnavailable || item.lifecyclePending ? ' disabled' : '') + '>Alterar responsável para ' + escape((s.name || s.email).split(' ')[0]) + '</button></div></div>');
      else if (by.lastIsOwner) html += '<p class="phone-help-ok">O último check-in com este celular foi do próprio responsável. Não há divergência.</p>';
      html += '<p>Últimos registros com este celular:</p>' + list(by.uses.map(use => escape(date(use.ts)) + ' · ' + (use.tipo === 'checkout' ? 'checkout' : 'check-in') + ' · ' + escape(use.cart) + ' · ' + who(use)));
    } else if (by.collecting) html += '<p>Nenhum check-in com este celular nos últimos ' + escape(data.window?.days || 30) + ' dias. Ou ninguém fez check-in com ele, ou o ícone de check-in com IMEI ainda não chegou a este aparelho.</p>';
    else html += '<p>Os check-ins ainda não trazem o IMEI do celular: o ícone novo está em teste. Por enquanto, veja as pistas abaixo.</p>';
    html += '<h3>Pistas</h3><p class="phone-location-note">Pistas não confirmam quem está com o celular. Servem para saber com quem conversar.</p>';
    if (owner) {
      html += owner.lastCheckin ? '<p>Último check-in de ' + who(owner) + ': ' + when(owner.lastCheckin.ts) + ', no carrinho ' + escape(owner.lastCheckin.cart) + '.</p>' : '<p>' + who(owner) + ' não fez check-in em carrinho nos últimos ' + escape(data.window?.days || 30) + ' dias.</p>';
      if (owner.active === false) html += '<p>' + who(owner) + ' está inativo no cadastro de colaboradores.</p>';
      if (clues.heirs?.length) html += '<p>Usaram os carrinhos de ' + who(owner) + ' depois disso:</p>' + list(clues.heirs.map(h => who(h) + ' · ' + h.count + ' check-in' + (h.count === 1 ? '' : 's') + ' · último em ' + escape(date(h.last)) + ' no ' + escape(h.cart)));
      else if (owner.lastCheckin) html += '<p>Ninguém mais usou os carrinhos de ' + who(owner) + ' depois disso.</p>';
    }
    if (clues.base) {
      if (clues.noPhone?.length) html += '<p>Check-in em ' + escape(clues.base) + ' nas últimas 48 h, sem celular no nome:</p>' + list(clues.noPhone.map(p => who(p) + ' · ' + escape(date(p.last)) + ' no ' + escape(p.cart)));
      if (clues.stalePhone?.length) html += '<p>Check-in em ' + escape(clues.base) + ' nas últimas 48 h, com o próprio celular sem conexão há 7 dias ou mais:</p>' + list(clues.stalePhone.map(p => who(p) + ' · celular ' + escape(p.phone) + ' sem conexão ' + escape(age(p.phoneLastSeen))));
      if (!clues.noPhone?.length && !clues.stalePhone?.length) html += '<p>Nas últimas 48 h, todos que fizeram check-in em ' + escape(clues.base) + ' têm celular no nome, conectado.</p>';
    }
    const w = data.window || {};
    return html + '<p class="phones-board-source">Com base em ' + escape(w.records || 0) + ' registros de carrinho' + (w.from ? ' de ' + escape(date(w.from)) + ' a ' + escape(date(w.to)) : '') + '.</p>';
  }
  function assignFromHelp(button) {
    const id = button.dataset.phoneHelpAssign, email = button.dataset.email, base = button.dataset.base;
    closeDialog(); transfer(id);
    if (!$('phone-transfer-form')) return;
    const teams = $('phone-transfer-base');
    if (base && [...teams.options].some(option => option.value === base)) { teams.value = base; updateRecipients(); }
    const select = $('phone-recipient');
    if ([...select.options].some(option => option.value === email)) { select.value = email; select.dispatchEvent(new Event('change', { bubbles: true })); }
    else $('phone-transfer-error').textContent = 'A pessoa indicada não está entre os colaboradores ativos desta equipe. Escolha na lista.';
    $('phone-transfer-reason').value = 'IAgo: ' + email + ' fez check-in com este celular em ' + button.dataset.when + ' (carrinho ' + button.dataset.cart + ').';
  }
  // Pedir transferência (30/12/2026): o líder não altera celular de outra equipe; copia uma mensagem pronta
  // para colar no Slack do líder dono. Sem integração nova: quem transfere continua sendo a equipe dona.
  function askText(item) {
    const cart = state.only && state.only.id === String(item.deviceId) ? state.only.cart : '';
    const cartBase = cart && typeof getCartBase === 'function' ? getCartBase(cart) : '';
    const target = state.bases.includes(cartBase) ? cartBase : state.bases.length === 1 ? state.bases[0] : '';
    const name = item.ownerEmail ? personName(item.ownerEmail) : '';
    const owner = !item.ownerEmail ? 'sem responsável' : name !== item.ownerEmail ? name + ' (' + item.ownerEmail + ')' : item.ownerEmail;
    return ['Pedido de transferência de celular',
      'Celular ' + item.deviceId + (item.number ? ' (' + item.number + ')' : '') + ', da equipe ' + (item.base || 'sem equipe') + ', no nome de ' + owner + '.',
      cart && item.ownerEmail ? (name || item.ownerEmail) + ' fez check-in no carrinho ' + cart + (cartBase ? ' (' + cartBase + ')' : '') + '.' : '',
      'Pode transferir para a equipe ' + (target || 'de quem pede') + '? No app dos carrinhos: Celulares > Celular ' + item.deviceId + ' > Alterar responsável' + (target ? ' > Equipe ' + target : '') + '.',
      'Pedido por ' + (state.actor?.email || 'líder') + '.'].filter(Boolean).join('\n');
  }
  function askTransfer(id) {
    const item = device(id); if (!item) return;
    $('phones-dialog-content').innerHTML = '<div class="phone-dialog-heading"><h2 id="phones-dialog-title">Pedir transferência · Celular ' + escape(id) + '</h2><button type="button" data-close="phones-dialog" aria-label="Fechar">×</button></div>' +
      '<p id="phone-ask-status" role="status">Copiando a mensagem…</p><label class="phone-ask">Mensagem para o Slack<textarea id="phone-ask-text" readonly rows="7" data-base="' + escape(item.base || '') + '">' + escape(askText(item)) + '</textarea></label>' +
      '<div class="phone-form-actions"><button type="button" data-phone-ask-copy>Copiar de novo</button><button type="button" class="phone-primary" data-close="phones-dialog">Fechar</button></div>';
    if (!$('phones-dialog').open) $('phones-dialog').showModal();
    copyAsk();
  }
  async function copyAsk() {
    const box = $('phone-ask-text'); if (!box) return;
    box.style.height = 'auto'; box.style.height = (box.scrollHeight + 2) + 'px'; // a mensagem inteira à vista, sem rolar
    let copied = false;
    try { await navigator.clipboard.writeText(box.value); copied = true; }
    catch (_) { box.focus(); box.select(); try { copied = document.execCommand('copy'); } catch (__) {} }
    const note = $('phone-ask-status'); if (!note) return;
    note.textContent = copied ? 'Mensagem copiada. Cole no Slack para o líder de ' + (box.dataset.base || 'outra equipe') + ' ou para a gestão.' : 'Não deu para copiar sozinho. Selecione o texto abaixo e copie.';
    note.dataset.copied = String(copied);
  }
  function transfer(id, initialKind='assign') {
    const item = device(id); if (!item || item.readOnly || pendingFor(item) || item.syncStatus !== 'confirmed' || item.lifecycleUnavailable || item.lifecyclePending) return;
    const root = $('phones-dialog-content');
    root.innerHTML = '<div class="phone-dialog-heading"><h2 id="phones-dialog-title">Alterar responsável</h2><button type="button" data-close="phones-dialog" aria-label="Fechar alteração">×</button></div><p>Celular ' + escape(id) + ' · Serial ' + escape(item.serial || 'não informado') + '</p><p>Responsável atual: <strong>' + escape(item.ownerEmail || 'Sem responsável') + '</strong></p><form id="phone-transfer-form"><label>O que aconteceu?<select id="phone-transfer-kind"><option value="assign">Entregue a outro colaborador</option>' + (item.ownerEmail ? '<option value="return">Solicitar devolução</option><option value="release">' + (state.automaticDeviceNames ? 'Recebi a devolução: vai ao estoque como Reserva' : 'Recebi a devolução: disponível') + '</option>' : '') + '</select></label><label>Equipe<select id="phone-transfer-base">' + (state.allBases.length ? state.allBases : state.bases).map(base => '<option value="' + escape(base) + '"' + (base === item.base ? ' selected' : '') + '>' + escape(base) + '</option>').join('') + '</select></label><label id="phone-recipient-wrap">Quem recebeu?<select id="phone-recipient" required></select></label><label>Motivo<textarea id="phone-transfer-reason" minlength="3" maxlength="500" required placeholder="Ex.: troca de responsável após devolução do aparelho"></textarea></label><label class="phone-receipt" id="phone-receipt-wrap"><input id="phone-receipt" type="checkbox" required><span>Confirmo a entrega física ao colaborador ou o recebimento da devolução deste aparelho.</span></label><p class="phone-warning" id="phone-return-help" hidden>O aparelho continua vinculado ao responsável anterior até a devolução ser recebida.</p><p id="phone-transfer-error" class="phone-form-error" role="status"></p><div class="phone-form-actions"><button type="button" data-close="phones-dialog">Cancelar</button><button type="submit" class="phone-primary" id="phone-transfer-submit">Confirmar alteração</button></div></form>';
    const form = $('phone-transfer-form');
    form.dataset.deviceId=item.deviceId;
    if(state.automaticDeviceNames&&item.ownerEmail)$('phone-transfer-kind').insertAdjacentHTML('beforeend','<option value="syncName">Atualizar nome pelo e-mail</option>');
    if(state.automaticDeviceNames)$('phone-recipient-wrap').insertAdjacentHTML('afterend','<p id="phone-name-preview" class="phone-location-note" aria-live="polite"></p>');
    if(initialKind==='syncName'){$('phone-transfer-kind').value='syncName';$('phone-transfer-reason').value='Atualização do nome no Headwind pelo e-mail do responsável';}
    form.addEventListener('submit', event => { event.preventDefault(); submitTransfer(item); });
    $('phone-transfer-kind').addEventListener('change', updateTransferFields);
    $('phone-transfer-base').addEventListener('change', updateRecipients);
    $('phone-recipient').addEventListener('change',()=>updateNamePreview(item));
    updateTransferFields(); $('phones-dialog').showModal();
  }
  function updateRecipients() {
    const base = $('phone-transfer-base').value, select = $('phone-recipient'), previous = select.value;
    select.innerHTML = '<option value="">Selecione o colaborador</option>' + state.people.filter(person => person.active !== false && (!person.base || person.base === base)).map(person => '<option value="' + escape(person.email) + '">' + escape(personLabel(person)) + '</option>').join('');
    if ([...select.options].some(option => option.value === previous)) select.value = previous;
    searchable(select, 'Buscar por nome ou e-mail');
    const item=device($('phone-transfer-form')?.dataset.deviceId);if(item)updateNamePreview(item);
  }
  function updateNamePreview(item){const node=$('phone-name-preview');if(!node)return;const kind=$('phone-transfer-kind').value,name=kind==='syncName'?item.ownerName:state.people.find(person=>person.email===$('phone-recipient').value)?.deviceName;node.hidden=!['assign','syncName'].includes(kind)||!name;node.textContent=name?'Nome no Headwind: '+name+'. Se já houver outro igual, o código do aparelho será acrescentado.':'';}
  function updateTransferFields() {
    const kind = $('phone-transfer-kind').value;
    $('phones-dialog-title').textContent=kind==='syncName'?'Atualizar nome pelo e-mail':'Alterar responsável';
    $('phone-transfer-submit').textContent=kind==='syncName'?'Atualizar nome no Headwind':'Confirmar alteração';
    $('phone-transfer-base').disabled=kind==='syncName';
    $('phone-recipient-wrap').hidden = kind !== 'assign'; $('phone-recipient').required = kind === 'assign';
    $('phone-receipt-wrap').hidden = ['return','syncName'].includes(kind); $('phone-receipt').required = !['return','syncName'].includes(kind);
    $('phone-return-help').hidden = kind !== 'return';
    updateRecipients();
    const item=device($('phone-transfer-form')?.dataset.deviceId);if(item)updateNamePreview(item);
  }
  async function submitTransfer(item) {
    if (state.submitting || !$('phone-transfer-form').reportValidity()) return;
    state.submitting = true; $('phone-transfer-submit').disabled = true; $('phone-transfer-error').textContent = '';
    const payload = {
      operationId: crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join(''), deviceId: item.deviceId,
      expectedVersion: item.version, expectedOwnerEmail: item.ownerEmail || '', expectedSerial: item.serial || '',
      kind: $('phone-transfer-kind').value, toBase: $('phone-transfer-base').value, toEmail: $('phone-recipient').value,
      reason: $('phone-transfer-reason').value.trim(), receiptConfirmed: $('phone-receipt').checked
    };
    const pending = { id: payload.operationId, actorEmail: state.actor.email, canReconcile: true, payload };
    state.pending.set(item.deviceId, pending);
    try {
      const result = await api('phones.transfer', payload);
      if (result.confirmed !== true) throw new Error('O servidor ainda não confirmou a atualização.');
      state.pending.delete(item.deviceId); closeDialog();
      await refresh();
      message((payload.kind === 'syncName' ? 'Nome atualizado no Headwind pelo e-mail. O responsável foi preservado.' : payload.kind === 'return' ? 'Devolução solicitada. O responsável foi mantido até o recebimento do aparelho.' : payload.kind === 'release' ? 'Devolução recebida e confirmada no Headwind. O aparelho está disponível' + (result.device?.number ? ' como ' + result.device.number : '') + '.' : state.automaticDeviceNames ? 'Responsável e nome atualizados no Headwind. O histórico foi preservado.' : 'Responsável atualizado e confirmado no Headwind. O histórico foi preservado.')+(result.device?.nameSyncPending?' O nome no celular será atualizado quando ele sincronizar.':''), 'success');
    } catch (error) {
      const uncertain = !error.code || ['PENDING_CONFIRMATION', 'SERVICE_UNAVAILABLE', 'MDM_UNAVAILABLE', 'BUSY', 'REQUEST_TIMEOUT', 'NETWORK_UNAVAILABLE'].includes(error.code);
      if (uncertain) {
        closeDialog(); message('A atualização ainda não foi confirmada. Use Conferir atualização neste aparelho; não repita a entrega.', 'warning'); render();
      } else {
        state.pending.delete(item.deviceId);
        if ($('phone-transfer-error')) $('phone-transfer-error').textContent = error.message;
        if ($('phone-transfer-submit')) $('phone-transfer-submit').disabled = false;
      }
    } finally { state.submitting = false; }
  }
  async function reconcile(id) {
    const item = device(id), pending = item && pendingFor(item); if (!pending || state.submitting) return;
    state.submitting = true; message('Conferindo a atualização com o Headwind…');
    try {
      let result;
      try { result = await api('phones.reconcile', { operationId: pending.id }); }
      catch (error) { if (error.code !== 'NOT_FOUND' || !pending.payload) throw error; result = await api('phones.transfer', pending.payload); }
      if (result.confirmed !== true) throw new Error('O Headwind ainda não confirmou a alteração.');
      state.pending.delete(id); await refresh(); message('Atualização confirmada. A entrega não foi duplicada.', 'success');
    } catch (error) { message(error.message, 'warning'); }
    finally { state.submitting = false; render(); }
  }
  // Central management creates a stock registration in Headwind and gets the activation QR for it.
  const operationId = () => crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  const uncertainCodes = ['PENDING_CONFIRMATION', 'SERVICE_UNAVAILABLE', 'MDM_UNAVAILABLE', 'BUSY', 'REQUEST_TIMEOUT', 'NETWORK_UNAVAILABLE'];
  const enrollState = { configs: [], operationId: '' };
  function qrHtml(result, reactivation) {
    return '<div class="phone-qr"><img alt="QR de ativação do celular ' + escape(result.number) + '" src="' + escape(result.qr) + '" width="260" height="260"><div><p class="phone-qr-name">' + escape(result.number) + '</p><p>' + escape(result.base) + ' · configuração ' + escape(result.configName) + '</p></div></div>' +
      '<ol class="phone-qr-steps"><li>' + (reactivation ? 'Ligue o celular já zerado.' : 'Ligue o celular novo ou zerado (restaurado de fábrica).') + ' Na primeira tela de boas-vindas, toque 6 vezes no mesmo ponto da tela até abrir a leitura de QR.</li>' +
      '<li>Conecte ao Wi-Fi quando o Android pedir e aponte a câmera para este QR.</li>' +
      '<li>Aguarde o Headwind instalar e aplicar a configuração. O aparelho entra como <strong>' + escape(result.number) + '</strong>' + (reactivation ? ', no mesmo cadastro de antes.' : ', sem responsável e disponível em ' + escape(result.base) + '.') + '</li></ol>' +
      '<p class="phone-warning">Use este QR em um único celular. Lido em outro aparelho, os dois passam a disputar o mesmo cadastro no Headwind.</p>';
  }
  function enrollHeading(title) { return '<div class="phone-dialog-heading"><h2 id="phones-dialog-title">' + escape(title) + '</h2><button type="button" data-close="phones-dialog" aria-label="Fechar cadastro">×</button></div>'; }
  async function enrollForm() {
    if (!state.enrollment || state.submitting) return;
    const root = $('phones-dialog-content'), heading = enrollHeading('Cadastrar celular no Headwind');
    root.innerHTML = heading + '<p role="status">Consultando as configurações do Headwind…</p>';
    if (!$('phones-dialog').open) $('phones-dialog').showModal();
    try {
      enrollState.configs = (await api('phones.enroll.options')).configurations || []; enrollState.operationId = '';
      if (!$('phones-dialog').open) return;
      const selected = $('phones-base').value || state.bases[0] || '';
      root.innerHTML = heading + '<form id="phones-enroll-form" class="phone-enroll-form"><p>Cria o cadastro no Headwind, sem responsável e disponível na base escolhida, e mostra o QR para ativar o celular zerado. O nome segue o padrão <strong>Reserva &lt;base&gt; &lt;número&gt;</strong> e muda para o nome da pessoa na entrega.</p>' +
        '<label>Base<select id="phones-enroll-base" required>' + state.bases.map(base => '<option' + (base === selected ? ' selected' : '') + '>' + escape(base) + '</option>').join('') + '</select></label>' +
        '<label>Configuração do Headwind<select id="phones-enroll-config" required></select></label>' +
        '<p id="phones-enroll-message" role="status"></p><button type="submit" class="phone-primary">Criar cadastro e gerar QR</button></form>';
      const fill = () => {
        const base = $('phones-enroll-base').value, preferred = enrollState.configs.find(config => config.base === base && config.activation);
        $('phones-enroll-config').innerHTML = '<option value="">Selecione</option>' + enrollState.configs.map(config => '<option value="' + escape(config.id) + '"' + (config.activation ? '' : ' disabled') + (preferred && config.id === preferred.id ? ' selected' : '') + '>' + escape(config.name + (config.activation ? '' : ' (sem QR de ativação)')) + '</option>').join('');
        enrollState.operationId = '';
      };
      $('phones-enroll-base').onchange = fill; $('phones-enroll-config').onchange = () => { enrollState.operationId = ''; }; fill();
    } catch (error) { root.innerHTML = heading + '<p role="status" class="phone-form-error">' + escape(error.message) + '</p>'; }
  }
  async function submitEnroll() {
    if (state.submitting) return;
    const form = $('phones-enroll-form'), node = $('phones-enroll-message'), base = $('phones-enroll-base').value, configurationId = Number($('phones-enroll-config').value);
    if (!base || !configurationId) { node.textContent = 'Escolha a base e a configuração.'; node.dataset.error = 'true'; return; }
    // A retry after a lost reply keeps the same ID: the server confirms the registration instead of creating another.
    if (!enrollState.operationId) enrollState.operationId = operationId();
    state.submitting = true; form.querySelectorAll('button,select').forEach(control => control.disabled = true);
    node.textContent = 'Criando o cadastro no Headwind…'; node.dataset.error = 'false';
    try {
      const result = (await api('phones.enroll', { operationId: enrollState.operationId, mode: 'new', base, configurationId })).enrolled;
      enrollState.operationId = '';
      $('phones-dialog-content').innerHTML = enrollHeading('Celular cadastrado: ' + result.number) + qrHtml(result, false) + '<div class="phone-actions"><button type="button" data-phone-enroll>Cadastrar outro celular</button></div>';
      refresh({ silent: true });
    } catch (error) {
      if (!uncertainCodes.includes(error.code)) enrollState.operationId = '';
      if (form.isConnected) { form.querySelectorAll('button,select').forEach(control => control.disabled = false); node.textContent = error.message + (enrollState.operationId ? ' Toque de novo em Criar cadastro: o mesmo cadastro será conferido, sem duplicar.' : ''); node.dataset.error = 'true'; }
    } finally { state.submitting = false; }
  }
  document.addEventListener('click', event => {
    const close = event.target.closest('[data-close]'); if (close) { if (!state.submitting) closeDialog(close.dataset.close); return; }
    const enroll = event.target.closest('[data-phone-enroll]'); if (enroll) { if (!enroll.disabled) enrollForm(); return; }
    const tile = event.target.closest('[data-phone-board]'); if (tile) { showStage(tile.dataset.phoneBoard, tile.dataset.base); return; }
    const onlyClear = event.target.closest('[data-phone-only-clear]'); if (onlyClear) { state.only = null; render(); return; }
    const triage = event.target.closest('[data-phone-triage]'); if (triage) { if (!triage.disabled) { state.triage = state.triage === triage.dataset.phoneTriage ? '' : triage.dataset.phoneTriage; render(); } return; }
    const remove = event.target.closest('[data-approver-remove]');
    if (remove && !remove.disabled) { saveApprover({ role: remove.dataset.role, base: remove.dataset.base, email: remove.dataset.email, remove: true }, 'Cadastro removido. ' + remove.dataset.email + ' deixa de aprovar avarias.'); return; }
    const action = event.target.closest('[data-phone-action]');
    const assign = event.target.closest('[data-phone-help-assign]'); if (assign) { if (!assign.disabled) assignFromHelp(assign); return; }
    if (event.target.closest('[data-phone-ask-copy]')) { copyAsk(); return; }
    if (action && !action.disabled) ({ map, history, transfer, reconcile, help, ask: askTransfer, syncName:id=>transfer(id,'syncName') })[action.dataset.phoneAction]?.(action.dataset.id);
  });
  document.addEventListener('submit', event => {
    if (event.target.id === 'phones-enroll-form') { event.preventDefault(); submitEnroll(); return; }
    if (event.target.id !== 'phones-approver-form') return;
    event.preventDefault();
    const role = $('phones-approver-role').value, email = $('phones-approver-email').value.trim().toLowerCase();
    saveApprover({ role, base: role === 'gerente' ? '' : $('phones-approver-base').value, email }, 'Cadastro salvo: ' + email + (role === 'gerente' ? ' aprova avarias de todas as bases.' : ' aprova avarias de ' + $('phones-approver-base').value + '.'));
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && state.submitting) event.preventDefault(); });
  // Mexeu na busca, na equipe ou nos filtros: sai do "só este celular" antes do render da própria barra.
  ['input', 'change'].forEach(type => document.addEventListener(type, event => { if (state.only && event.target.closest?.('.phones-toolbar')) state.only = null; }, true));
  // Entrar pelo menu lateral é ver a equipe inteira, não o último celular aberto pelo carrinho.
  document.addEventListener('click', event => { if (state.only && event.target.closest?.('.nav-item[data-panel]')) state.only = null; }, true);
  window.VammoPhones = { setCredential, clear, render, refresh, changeBase, focusDevice, closeDialog, map, request: api, credential, authorize, searchable, personLabel, access, qrHtml, data:()=>({devices:state.devices,people:state.people,actor:state.actor,bases:state.bases,approvers:state.approvers||[],lifecycleEnabled:state.lifecycleEnabled,enrollment:!!state.enrollment}) };
})();
