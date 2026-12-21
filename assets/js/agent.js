(function () {
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const state = { data: null, report: null, dossier: null, investigation: 0, pendingCart: null, loading: null, generation: 0, busy: false, authRendered: false };
  const api = (action, payload) => VammoPhones.request('agent.' + action, payload);
  const labels = { critical: 'Prioridade alta', warning: 'Conferir', info: 'Informação', open: 'Novo', in_review: 'Em conferência', checked: 'Conferido' };
  function date(value) { return value ? new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'Sem evidência anterior'; }
  function message(text, type = 'info') { $('agent-message').textContent = text; $('agent-message').hidden = !text; $('agent-message').dataset.state = type; }
  function auth() {
    $('agent-auth').hidden = false; $('agent-content').hidden = true;
    if (!state.authRendered) state.authRendered = VammoPhones.authorize($('agent-google-button'), () => { state.authRendered = false; refresh().then(() => { if (state.pendingCart) investigateCart(state.pendingCart); }); });
  }
  async function refresh() {
    if (!VammoPhones.credential()) { auth(); return; }
    if (state.loading) return state.loading;
    const generation = state.generation;
    state.loading = (async () => {
      $('agent-refresh').disabled = true;
      try {
        const base = isSupervisor() ? _SUPERVISOR_BASE : '';
        const data = await api('list', { base });
        if (generation !== state.generation) return;
        if (!data.actor || !Array.isArray(data.alerts) || !Array.isArray(data.catalog) || !data.config || !data.coverage) throw new Error('O servidor ainda precisa receber a central de alertas.');
        state.data = data; $('agent-auth').hidden = true; $('agent-content').hidden = false;
        const select = $('agent-base'), previous = select.value;
        const choices = data.actor.central ? [''].concat(data.bases) : data.bases;
        select.innerHTML = choices.map(base => '<option value="' + esc(base) + '">' + esc(base || 'Todas as equipes') + '</option>').join('');
        select.value = isSupervisor() ? _SUPERVISOR_BASE : choices.includes(previous) ? previous : choices[0]; select.disabled = isSupervisor() || choices.length === 1;
        render(); renderCatalog(); renderSettings();
        const config = data.config, run = config.lastRun;
        $('agent-health').innerHTML = '<span class="agent-health-dot ' + (config.enabled ? 'active' : '') + '"></span><div><strong>' + (config.enabled ? 'Monitoramento programado' : 'Monitoramento aguardando ativação') + '</strong><p>' + (run ? 'Última execução: ' + esc(date(run.at)) + (run.phones !== 'ok' || run.vision === 'unavailable' ? ' · Há consultas pendentes de recuperação.' : '') : 'Ainda não há execução confirmada do agente.') + '</p></div>';
        $('agent-coverage').textContent = data.coverage.analyzed + ' de ' + data.coverage.records + ' registros analisados no período de ' + config.lookbackDays + ' dias · ' + data.coverage.queued + ' na fila · ' + data.coverage.failed + ' com falha.';
        $('agent-vision-status').textContent = config.visionReady ? 'Análise visual configurada · até ' + config.dailyLimit + ' registros por dia.' : 'Análise visual aguardando configuração. Os avisos de celulares e as declarações do checklist ficam separados das conclusões visuais.';
        if (data.sourceError || data.sourceWarnings) message(data.sourceError || 'Há registros com dados incompletos ou horários inconsistentes. Eles não serão tratados como evidência visual confirmada.', 'warning');
      } catch (error) { if (generation !== state.generation) return; if (error.code === 'AUTH_REQUIRED') auth(); else message((state.data ? 'Não foi possível atualizar. Exibindo a última consulta. ' : '') + error.message, 'error'); }
      finally { if (generation === state.generation) { state.loading = null; $('agent-refresh').disabled = false; } }
    })();
    return state.loading;
  }
  function render() {
    if (!state.data) return;
    const base = $('agent-base').value, category = $('agent-category').value, status = $('agent-status').value, query = $('agent-search').value.toLowerCase().trim();
    const scoped = state.data.alerts.filter(alert => !base || alert.base === base), active = scoped.filter(alert => alert.active && alert.reviewStatus !== 'checked');
    const summaries = [ { value: active.length, label: 'Pedem atenção', detail: 'Avisos para o líder conferir' }, { value: active.filter(a => a.severity === 'critical').length, label: 'Prioridade alta', detail: 'Posse e cadastro dos aparelhos' }, { value: active.filter(a => a.category === 'tools').length, label: 'Ferramentas', detail: 'Evidências para investigação' }, { value: active.filter(a => a.category === 'phones').length, label: 'Celulares', detail: 'Conexão, carga e responsáveis' } ];
    $('agent-stats').innerHTML = summaries.map(item => '<div class="agent-stat"><span>' + item.label + '</span><strong>' + item.value + '</strong><small>' + item.detail + '</small></div>').join('');
    $('nav-agent-count').textContent = active.length || '';
    const visible = scoped.filter(alert => (!category || alert.category === category) && (status === 'all' || status === 'cleared' ? status === 'all' || !alert.active : alert.active && (status === 'active' ? alert.reviewStatus !== 'checked' : alert.reviewStatus === status)) && (!query || [alert.title, alert.entityId, alert.tool, alert.detail, alert.base].join(' ').toLowerCase().includes(query)));
    const rank = { critical: 0, warning: 1, info: 2 };
    visible.sort((a, b) => rank[a.severity] - rank[b.severity] || Date.parse(b.lastSeen) - Date.parse(a.lastSeen));
    $('agent-alerts').innerHTML = visible.map(alert => '<article class="agent-alert ' + esc(alert.severity) + '"><div class="agent-alert-symbol" aria-hidden="true">' + (alert.category === 'phones' ? '▯' : '!') + '</div><div class="agent-alert-body"><div class="agent-alert-meta"><span>' + esc(alert.base || 'Equipe não definida') + ' · ' + esc(alert.entityId) + '</span><span class="agent-tag ' + esc(alert.severity) + '">' + esc(labels[alert.severity]) + '</span><span>' + (alert.active ? esc(labels[alert.reviewStatus]) : 'Sinal não persiste') + '</span></div><h2>' + esc(alert.title) + '</h2><p>' + esc(alert.detail) + '</p><p class="agent-next-step">' + esc(alert.action) + '</p><small>Primeiro aviso: ' + esc(date(alert.firstSeen)) + ' · Conferido pelo agente: ' + esc(date(alert.lastSeen)) + '</small>' + (alert.note ? '<p class="agent-review-note">Conferência de ' + esc(alert.actorEmail) + ': ' + esc(alert.note) + '</p>' : '') + '</div><div class="agent-alert-actions">' + (alert.tool ? '<button type="button" class="btn-primary" data-agent="investigate" data-id="' + esc(alert.id) + '">Ver investigação</button>' : alert.category === 'phones' ? '<button type="button" data-agent="phones" data-id="' + esc(alert.entityId) + '">Ver celular</button>' : '') + '<button type="button" data-agent="review" data-id="' + esc(alert.id) + '">Registrar conferência</button></div></article>').join('') || '<div class="agent-empty"><span aria-hidden="true">✓</span><h2>Nenhum alerta neste filtro</h2><p>' + (state.data.config.enabled ? 'Confira a cobertura e o horário da última execução do agente.' : 'O monitoramento ainda precisa ser ativado pela gestão central.') + '</p></div>';
  }
  function renderCatalog() {
    const select = $('agent-cart'), previous = select.value, base = $('agent-base').value;
    select.innerHTML = '<option value="">Selecione o carrinho</option>' + state.data.catalog.filter(item => !base || item.base === base).map(item => '<option value="' + esc(item.cart) + '">' + esc(item.cart) + ' · ' + esc(item.base) + '</option>').join('');
    if ([...select.options].some(option => option.value === previous)) select.value = previous;
    renderTools();
  }
  function renderTools() {
    const item = state.data?.catalog.find(item => item.cart === $('agent-cart').value), select = $('agent-tool'), previous = select.value;
    select.innerHTML = '<option value="">Selecione a ferramenta</option>' + (item?.tools || []).map(tool => '<option>' + esc(tool) + '</option>').join('');
    if ([...select.options].some(option => option.value === previous)) select.value = previous;
    $('agent-investigate').disabled = !item;
  }
  async function investigate(cart, tool) {
    cart = cart || $('agent-cart').value; tool = tool || $('agent-tool').value;
    if (!cart || !tool || state.busy) { if (!cart || !tool) message('Selecione o carrinho e a ferramenta para investigar.', 'warning'); return; }
    const generation = state.generation, investigation = ++state.investigation; state.busy = true; $('agent-investigate').disabled = true;
    if (state.dossier?.dossier.cart !== cart) { state.dossier = null; $('agent-cart-report').hidden = true; }
    try {
      message('Consultando o histórico e as evidências já analisadas…');
      const data = await api('investigate', { cart, tool }); if (generation !== state.generation || investigation !== state.investigation) return;
      state.report = data; renderReport(); message(''); $('agent-report').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) { if (generation === state.generation && investigation === state.investigation) message(error.message, 'error'); }
    finally { if (generation === state.generation) { state.busy = false; $('agent-investigate').disabled = false; } }
  }
  function evidence(entry, heading) {
    return '<section class="agent-evidence"><h3>' + esc(heading) + '</h3>' + (!entry ? '<p>Não há foto anterior com presença identificável no período consultado.</p>' : '<strong>' + esc(date(entry.ts)) + ' · ' + (entry.tipo === 'checkin' ? 'Retirada' : 'Devolução') + '</strong><p>Registro por ' + esc(entry.mechanic || 'Não informado') + '</p>'+(entry.integrityIssue?'<p class="agent-cart-warning">Os dados deste registro precisam de conferência.</p>':'')+'<div class="agent-photo-grid">' + ['sup', 'inf', 'elv'].map(slot => {
      const raw=entry.photos?.[slot],available=typeof raw==='string'&&raw.trim(),thumb=available&&typeof fotoSrc==='function'?fotoSrc(raw,'w640'):raw,open=available&&typeof fotoOpenInTab==='function'?fotoOpenInTab(raw):raw;
      return '<figure>'+(available?'<a href="'+esc(open)+'" target="_blank" rel="noopener noreferrer"><img data-agent-photo src="'+esc(thumb)+'" loading="lazy" referrerpolicy="no-referrer" alt="Foto '+({sup:'superior',inf:'inferior',elv:'do elevador'}[slot])+'"><span class="agent-photo-failure" hidden>Prévia indisponível · Abrir foto</span></a>':'<div class="agent-no-photo">Sem arquivo vinculado</div>')+'<figcaption>'+({sup:'Superior',inf:'Inferior',elv:'Elevador'}[slot])+'</figcaption></figure>';
    }).join('')+'</div>')+'</section>';
  }
  function renderReport() {
    const { report, coverage } = state.report, interval = report.interval;
    const before = report.timeline.find(event => event.recordId === interval?.lastVisibleRecordId), after = report.timeline.find(event => event.recordId === interval?.firstSignalRecordId);
    $('agent-report').hidden = false;
    $('agent-report').innerHTML = '<div class="agent-report-heading"><div><span class="agent-eyebrow">Investigação assistida</span><h2>' + esc(report.tool) + ' <span>· ' + esc(report.cart) + '</span></h2></div><button type="button" data-agent="queue">Solicitar análise das fotos</button></div><div class="agent-interval"><span>' + (report.status === 'possible_interval' ? 'Janela provável para investigar' : report.status === 'seen_again' ? 'A ferramenta voltou a aparecer' : 'Evidência ainda incompleta') + '</span><strong>' + (interval ? esc(date(interval.from)) + ' <span>→</span> ' + esc(date(interval.to)) : 'Sem intervalo definido') + '</strong><p>' + esc(report.explanation) + '</p></div><p class="agent-coverage">' + coverage.analyzed + ' de ' + coverage.records + ' registros com análise visual. Horários dos registros; não são horários determinados pela IA.</p><div class="agent-comparison">' + evidence(before, 'Última presença visual identificável') + evidence(after, interval?.signal === 'declared_missing' ? 'Primeira ausência declarada no checklist' : 'Primeiro sinal posterior na foto') + '</div><details class="agent-timeline" open><summary>Linha do tempo e lacunas</summary><ol>' + report.timeline.map(event => '<li><time>' + esc(date(event.ts)) + '</time><div><strong>' + (event.tipo === 'checkin' ? 'Retirada' : 'Devolução') + ' · ' + esc(event.visual === 'visible' ? 'Visível na foto' : event.visual === 'not_visible' ? 'Não visível na área fotografada' : 'Visual inconclusivo') + '</strong><p>Checklist: ' + esc({ missing: 'falta declarada', ok: 'marcado como OK', damaged: 'danificado', unknown: 'sem informação' }[event.declared]) + ' · Registro por ' + esc(event.mechanic || 'Não informado') + '</p><p>' + esc(event.note || (event.analyzed ? 'Sem evidência visual suficiente.' : 'Fotos ainda não analisadas ou indisponíveis.')) + '</p></div></li>').join('') + '</ol></details>';
  }
  async function scan() { if (state.busy) return; state.busy = true; try { message('Conferindo os cadastros e a comunicação dos celulares…'); await api('scan'); await refresh(); message('Celulares conferidos. As análises de fotos seguem a fila e o limite configurado.', 'success'); } catch (error) { message(error.message, 'error'); } finally { state.busy = false; } }
  async function queue() { if (!state.report || state.busy) return; state.busy = true; try { const result = await api('queue', { cart: state.report.report.cart, tool: state.report.report.tool }); await refresh(); message(result.queued + ' registro(s) adicionado(s) à fila. ' + (result.config.visionReady && result.config.enabled ? 'O agente analisará as fotos nas próximas execuções.' : 'A gestão central precisa ativar a análise visual para processar a fila.'), 'info'); } catch (error) { message(error.message, 'error'); } finally { state.busy = false; } }
  function review(id) {
    const alert = state.data.alerts.find(item => item.id === id); if (!alert) return;
    $('agent-dialog-content').innerHTML = '<div class="phone-dialog-heading"><h2 id="agent-dialog-title">Registrar conferência</h2><button type="button" data-agent="close" aria-label="Fechar conferência">×</button></div><p>' + esc(alert.title) + '</p><form id="agent-review-form"><label>Situação<select id="agent-review-status"><option value="in_review">Estou conferindo</option><option value="checked">Conferência realizada</option></select></label><label>O que foi conferido?<textarea id="agent-review-note" required minlength="3" maxlength="1000" placeholder="Ex.: aparelho localizado no armário e colocado para carregar"></textarea></label><p id="agent-review-error" role="status"></p><button class="btn-primary" type="submit">Salvar conferência</button></form>';
    $('agent-review-form').addEventListener('submit', async event => {
      event.preventDefault(); if (state.busy) return; state.busy = true; const button = event.target.querySelector('button'); button.disabled = true;
      try { await api('review', { alertId: id, expectedVersion: alert.version, reviewStatus: $('agent-review-status').value, note: $('agent-review-note').value.trim() }); $('agent-dialog').close(); await refresh(); message('Conferência registrada com seu nome e horário.', 'success'); }
      catch (error) { $('agent-review-error').textContent = error.message; } finally { state.busy = false; button.disabled = false; }
    });
    $('agent-dialog').showModal();
  }
  function renderSettings() {
    $('agent-settings').hidden = !state.data.actor.central;
    if (!state.data.actor.central || $('agent-settings').open && $('agent-settings-form').contains(document.activeElement)) return;
    const cfg = state.data.config;
    $('agent-enabled').checked = cfg.enabled; $('agent-vision-enabled').checked = cfg.visionEnabled;
    const fields = { batteryLow: 'Bateria baixa (%)', batteryCritical: 'Bateria crítica (%)', batteryFreshHours: 'Bateria recente (horas)', offlineHours: 'Avisar sem comunicação (horas)', inactiveDays: 'Inatividade prolongada (dias)', longInactiveDays: 'Prioridade alta após (dias)', photoWaitHours: 'Aguardar publicação de fotos (horas)' };
    $('agent-limit-fields').innerHTML = Object.keys(fields).map(key => '<label>' + fields[key] + '<input type="number" min="1" step="1" required data-limit="' + key + '" value="' + cfg.limits[key] + '"></label>').join('');
    $('agent-daily-limit').value = cfg.dailyLimit;
  }
  async function saveSettings(event) {
    event.preventDefault(); if (state.busy) return; state.busy = true;
    try { const limits = {}; document.querySelectorAll('[data-limit]').forEach(input => { limits[input.dataset.limit] = Number(input.value); }); await api('settings', { limits, dailyLimit: Number($('agent-daily-limit').value), enabled: $('agent-enabled').checked, visionEnabled: $('agent-vision-enabled').checked }); await refresh(); message('Monitoramento e limites atualizados.', 'success'); } catch (error) { message(error.message, 'error'); } finally { state.busy = false; }
  }
  function renderCartReport() {
    const { dossier, base, ncWarning, lookbackDays } = state.dossier;
    $('agent-cart-report').hidden = false;
    const photos=Array.isArray(dossier.photoHistory)?dossier.photoHistory:[],coverage=dossier.coverage;
    const gallery=entries=>entries.map(entry=>'<div class="agent-gallery-card">'+evidence(entry,'Fotos do registro')+'</div>').join('');
    const photoIssues=dossier.issues.map((issue,index)=>({issue,index})).filter(({issue})=>issue.code==='photo_missing');
    function issueCard(issue,index){return '<article class="agent-cart-issue"><h3>'+esc(issue.title)+'</h3><p>'+esc(issue.detail)+'</p><p class="agent-next-step">'+esc(issue.action)+'</p>'+(issue.tool?'<button type="button" data-agent="cart-evidence" data-id="'+index+'">Ver evidências de '+esc(issue.tool)+'</button>':issue.evidence?evidence(issue.evidence,'Fotos do registro relacionado'):'<p>Não há fotos deste registro disponíveis no período consultado.</p>')+'</article>';}
    const photoGallery=Array.isArray(dossier.photoHistory)?'<section class="agent-cart-photos" aria-label="Fotos do carrinho"><h3>Fotos do carrinho</h3><p>'+coverage.recordsWithPhotos+' de '+coverage.records+' registros com fotos vinculadas · '+coverage.recordsWithoutPhotos+' sem arquivo vinculado.</p><p>As fotos podem ser conferidas antes da análise da IA. Clique para abrir o arquivo.</p>'+(photos.length?'<div class="agent-gallery-grid">'+gallery(photos.slice(0,6))+'</div>'+(photos.length>6?'<details class="agent-gallery-more"><summary>Ver mais '+(photos.length-6)+' registros com fotos</summary><div class="agent-gallery-grid">'+gallery(photos.slice(6))+'</div></details>':''):'<p>Nenhum arquivo de foto está vinculado aos registros consultados.</p>')+'</section>':'';
    const missingHistory=photoIssues.length?'<details class="agent-photo-gaps"><summary>Registros com fotos incompletas ('+photoIssues.length+')</summary><p>Estes avisos se referem aos arquivos que faltam nos registros indicados.</p><div class="agent-cart-issues">'+photoIssues.map(({issue,index})=>{
      const hasPhotos=Object.values(issue.evidence?.photos||{}).some(value=>typeof value==='string'&&value.trim());
      return hasPhotos?issueCard(issue,index):'<article class="agent-cart-issue"><h3>'+esc(issue.title)+'</h3><strong>'+esc(date(issue.evidence?.ts))+'</strong><p>'+esc(issue.detail)+'</p><p>Sem arquivos de foto vinculados a este registro.</p></article>';
    }).join('')+'</div></details>':'';
    $('agent-cart-report').innerHTML = '<div class="agent-report-heading"><div><h2>Investigação do '+esc(dossier.cart)+'</h2><p>'+esc(base)+' · '+dossier.issues.length+' ponto(s) para conferir</p></div><button type="button" data-agent="cart-queue">Analisar fotos deste carrinho</button></div>'+(ncWarning?'<p class="agent-cart-warning" role="status">'+esc(ncWarning)+'</p>':'')+'<p>Histórico deste carrinho nos últimos '+lookbackDays+' dias. Análises da IA concluídas: '+coverage.analyzed+' de '+coverage.records+' registros.</p>'+photoGallery+'<h3>Pendências para conferir</h3><div class="agent-cart-issues">'+dossier.issues.map((issue,index)=>issue.code==='photo_missing'?'':issueCard(issue,index)).join('')+'</div>'+missingHistory+(!dossier.issues.length?'<p>'+(ncWarning?'A consulta incompleta não permite concluir se há pendências.':'Nenhuma pendência encontrada nas fontes consultadas. A ausência de alerta não confirma que todas as ferramentas estejam presentes.')+'</p>':'')+(!coverage.records?'<p>Sem histórico no período. As pendências cadastradas continuam visíveis; não há evidências para estimar uma data.</p>':'');
  }
  function cartEvidence(index, scroll = true) {
    const data = state.dossier, issue = data?.dossier.issues[Number(index)], report = data?.dossier.reports.find(r => r.tool === issue?.tool);
    if (!report) return;
    $('agent-cart').value = data.dossier.cart; renderTools(); $('agent-tool').value = report.tool;
    state.report = { report, coverage: data.dossier.coverage }; renderReport();
    if (issue.code === 'damaged') $('agent-report').insertAdjacentHTML('afterbegin', '<p class="agent-cart-warning">Esta pendência é uma avaria. Uma janela de ausência, se houver no histórico, não determina quando o dano ocorreu.</p>');
    if (scroll) $('agent-report').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function investigateCart(cart) {
    cart = String(cart || '').trim(); if (!cart) return;
    const generation = state.generation, investigation = ++state.investigation;
    state.pendingCart = cart; state.report = null; state.dossier = null; $('agent-report').hidden = true; $('agent-cart-report').hidden = true;
    showPanel('agente'); await refresh();
    if (!state.data || !VammoPhones.credential() || generation !== state.generation || investigation !== state.investigation) return;
    state.pendingCart = null; message('Investigando as pendências do ' + cart + '…');
    try {
      const data = await api('cart', { cart, base: isSupervisor() ? _SUPERVISOR_BASE : '' });
      if (generation !== state.generation || investigation !== state.investigation) return;
      if (!data.dossier || !Array.isArray(data.dossier.issues)) throw new Error('A investigação por carrinho ainda precisa ser atualizada no servidor.');
      state.dossier = data;
      $('agent-base').value = data.base; render(); renderCatalog(); $('agent-cart').value = data.dossier.cart; renderTools();
      renderCartReport(); const primary = data.dossier.issues.findIndex(issue => !!issue.tool); if (primary >= 0) cartEvidence(primary, false);
      message(''); $('agent-cart-report').focus({ preventScroll: true }); $('agent-cart-report').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) { if (generation === state.generation && investigation === state.investigation) message(error.message, 'error'); }
  }
  async function queueCart() {
    const cart = state.dossier?.dossier.cart; if (!cart || state.busy) return; state.busy = true;
    try { const result = await api('cart.queue', { cart }); message(result.queued + ' registro(s) deste carrinho adicionado(s) à fila. ' + (result.config.visionReady && result.config.enabled ? 'A análise respeita o limite diário configurado.' : 'A análise visual ainda precisa ser ativada pela gestão central.'), 'info'); }
    catch (error) { message(error.message, 'error'); } finally { state.busy = false; }
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-agent]'); if (!button || button.disabled) return;
    const action = button.dataset.agent, id = button.dataset.id;
    if (action === 'review') review(id);
    if (action === 'investigate') { const alert = state.data.alerts.find(item => item.id === id); if (alert) investigate(alert.entityId, alert.tool); }
    if (action === 'phones') { showPanel('frota'); VammoPhones.refresh().then(() => { $('phones-search').value = id; VammoPhones.render(); }); }
    if (action === 'queue') queue();
    if (action === 'cart-evidence') cartEvidence(id);
    if (action === 'cart-queue') queueCart();
    if (action === 'close' && !state.busy) $('agent-dialog').close();
  });
  document.addEventListener('error',event=>{const img=event.target;if(img?.matches?.('img[data-agent-photo]')){img.hidden=true;const fallback=img.parentElement.querySelector('.agent-photo-failure');if(fallback)fallback.hidden=false;}},true);
  document.addEventListener('vammo:logout', () => { state.generation++; state.investigation++; state.data = null; state.report = null; state.dossier = null; state.pendingCart = null; state.busy = false; state.loading = null; state.authRendered = false; $('agent-content').hidden = true; $('agent-auth').hidden = false; $('agent-alerts').replaceChildren(); $('agent-report').replaceChildren(); $('agent-report').hidden = true; $('agent-cart-report').hidden = true; if ($('agent-dialog').open) $('agent-dialog').close(); });
  window.VammoAgent = { refresh, render, scan, investigate, investigateCart, renderTools, changeBase() { state.investigation++; state.dossier = null; state.report = null; $('agent-report').hidden = true; $('agent-cart-report').hidden = true; render(); renderCatalog(); }, saveSettings };
})();
