function agentScopedRecords_(source, actor, selectedBase) {
  if (selectedBase && !PhonesDomain.canSee(actor, selectedBase)) PhonesDomain.fail('FORBIDDEN', 'Você não tem acesso a esta equipe.');
  return source.records.filter(function (record) { return PhonesDomain.canSee(actor, record.base) && (!selectedBase || record.base === selectedBase); });
}
// Phone alerts of every base, computed now; writes nothing. Shared by the IAgo and the read-only
// RDR summary (RdrDesvios.gs, 29/12/2026). services: optional phonesServices_() already built.
function agentPhoneAlertsNow_(services) {
  var directory = services ? services.directory : phonesPeopleDirectory_(), repository = services ? services.repository : phonesRepository_();
  var gateway = services ? services.gateway : phonesGateway_(directory.people), records = repository.records();
  var devices = gateway.list().map(function (raw) { return PhonesDomain.view(raw, records[String(raw.id)]); });
  return { devices: devices, alerts: AgentDomain.phoneAlerts(devices, directory.people, Date.now(), agentConfig_().limits), register: directory.register || null };
}
function agentInvestigatePhones_(actor,selectedBase) {
  if(selectedBase&&!PhonesDomain.canSee(actor,selectedBase))PhonesDomain.fail('FORBIDDEN','Esta base não está no seu acesso.');
  var current = agentPhoneAlertsNow_(), devices = current.devices;
  function permitted(base){return PhonesDomain.canSee(actor,base)&&(!selectedBase||selectedBase===base);}
  var alerts = current.alerts.filter(function (alert) { return permitted(alert.base); });
  agentSyncAlerts_('phones', alerts, permitted);
  return {devices:devices.filter(function(device){return permitted(device.base);}).length,devicesWithAlerts:Object.keys(alerts.reduce(function(out,alert){out[alert.entityId]=true;return out;},{})).length,alerts:alerts,checkedAt:new Date().toISOString()};
}
function agentScanPhones_(actor){return agentInvestigatePhones_(actor,'').alerts.length;}
function agentToolAlerts_(source, facts) {
  var alerts = [], now = Date.now(), wait = agentConfig_().limits.photoWaitHours * 3600000, latest = {}, groups = {};
  source.records.forEach(function (record) {
    if (record.integrityIssue) return;
    Object.keys(record.ferramentas).forEach(function (tool) { var key = record.carrinho + '|' + tool; latest[key] = record; groups[key] = { cart: record.carrinho, tool: tool, base: record.base }; });
    var images = ['sup', 'inf', 'elv'].filter(function (slot) { return !!record.fotos[slot]; });
    if (images.length < 3 && now - Date.parse(record.ts) >= wait) alerts.push({ id: 'photo:' + record.id, category: 'tools', base: record.base, entityId: record.carrinho, recordId: record.id, code: 'photo_missing', severity: record.forced ? 'info' : 'warning', title: 'Registro sem todas as fotos', detail: record.carrinho + ': ' + images.length + ' de 3 fotos publicadas. A comparação deste registro fica limitada.', action: 'Conferir o registro e os arquivos com o líder.', evidenceKey: record.sourceHash });
    var fact = facts[record.id], previous = fact?.referenceRecordId && facts[fact.referenceRecordId];
    if (fact?.images?.length === 3 && previous?.images?.length === 3 && fact.images.every(function (image) { return previous.images.some(function (other) { return other.slot === image.slot && other.hash === image.hash; }); })) alerts.push({ id: 'repeat:' + record.id, category: 'tools', base: record.base, entityId: record.carrinho, recordId: record.id, code: 'photos_reused', severity: 'warning', title: 'Conferir fotos repetidas', detail: 'As três imagens de ' + record.carrinho + ' são idênticas às do registro anterior analisado.', action: 'Abrir os registros e conferir se representam a operação realizada.', evidenceKey: record.sourceHash });
  });
  Object.keys(groups).forEach(function (key) {
    var group = groups[key], report = AgentDomain.investigate(source.records, facts, group.cart, group.tool), interval = report.interval;
    if (interval && !interval.seenAgainAt) alerts.push({ id: 'loss:' + phonesHash_(key + '|' + interval.firstSignalRecordId).slice(0, 32), category: 'tools', base: group.base, entityId: group.cart, tool: group.tool, recordId: interval.firstSignalRecordId,
      code: 'tool_absence', severity: 'warning', title: 'Investigar ausência: ' + group.tool, detail: group.cart + '. ' + report.explanation, action: 'Comparar as evidências e conferir fisicamente a ferramenta.', evidenceKey: [interval.lastVisibleRecordId || '', interval.firstSignalRecordId, interval.signal].join('|'), interval: interval });
    var record = latest[key], state = AgentDomain.observation(facts[record.id], group.tool), declared = record.ferramentas[group.tool];
    if (state === 'visible' && declared?.status === 'nao_ok' && declared?.motivo === 'faltando' || state === 'not_visible' && declared?.status === 'ok') alerts.push({ id: 'divergence:' + phonesHash_(key).slice(0, 32), category: 'tools', base: group.base, entityId: group.cart, tool: group.tool, recordId: record.id,
      code: 'checklist_divergence', severity: 'warning', title: 'Foto e checklist pedem conferência', detail: group.tool + ' no ' + group.cart + ': a observação visual difere da declaração do checklist.', action: 'Conferir as fotos e a ferramenta. A IA não altera o checklist.', evidenceKey: record.sourceHash });
  });
  return alerts;
}
function agentQueue_(records, manual) {
  return agentWithLock_(function () {
    var store = agentStore_(), cfg = agentConfig_(), saved = store.all('Agente_Analises'), count = 0, additions = {};
    records.forEach(function (record) {
      var key = agentAnalysisKey_(record, cfg);
      if (saved[key]) {
        if (manual && (saved[key].state === 'failed' || saved[key].state === 'queued' && saved[key].priority !== 1)) {
          var job = Object.assign({}, saved[key], { state: 'queued', priority: 1, attempts: saved[key].state === 'failed' ? 0 : saved[key].attempts, leaseUntil: null, retryAt: null });
          store.put('Agente_Analises', key, job); count++;
        }
        return;
      }
      if (count >= 200 || record.integrityIssue || !Object.keys(record.ferramentas).length) return;
      var job = { id: key, recordId: record.id, sourceHash: record.sourceHash, base: record.base, cart: record.carrinho, ts: record.ts, state: 'queued', priority: manual ? 1 : 0, attempts: 0, createdAt: new Date().toISOString() };
      additions[key] = job; count++;
    });
    store.appendMany('Agente_Analises', additions);
    return count;
  });
}
function agentPublicConfig_(actor) {
  var cfg = agentConfig_(), run = null;
  try { run = JSON.parse(P_().getProperty('AGENT_LAST_RUN') || 'null'); } catch (_) {}
  return {name:'IAgo',mode:'manual',enabled:false,visionReady:cfg.keyReady,keyReady:cfg.keyReady,visionEnabled:false,perClickLimit:2,dailyRemaining:agentManualBudget_(cfg).remaining,budget:iagoPublicBudget_(actor),baseControls:iagoPublicControls_(actor),limits:cfg.limits,dailyLimit:cfg.dailyLimit,lookbackDays:cfg.lookbackDays,lastRun:run};
}
function agentDispatch_(request) {
  try {
    var actor = phonesActor_(request.credential), action = request._action, selectedBase = String(request.base || '');
    if (selectedBase && !PhonesDomain.canSee(actor, selectedBase)) PhonesDomain.fail('FORBIDDEN', 'Você não tem acesso a esta equipe.');
    if(action==='agent.base.settings')return iagoSaveBase_(actor,request);
    if(action==='agent.chat')return agentChat_(request,actor);
    if (action === 'agent.settings') {
      if (!actor.central) PhonesDomain.fail('FORBIDDEN', 'Somente a gestão central altera os limites do agente.');
      var limits = AgentDomain.settings(request.limits);
      if (request.dailyLimit !== undefined && (!Number.isInteger(request.dailyLimit) || request.dailyLimit < 1 || request.dailyLimit > 100)) PhonesDomain.fail('INVALID_SETTINGS', 'O limite diário precisa estar entre 1 e 100 registros.');
      if (request.enabled !== undefined && typeof request.enabled !== 'boolean' || request.visionEnabled !== undefined && typeof request.visionEnabled !== 'boolean') PhonesDomain.fail('INVALID_SETTINGS', 'Configuração de monitoramento inválida.');
      if(request.enabled===true||request.visionEnabled===true)PhonesDomain.fail('MANUAL_ONLY','O agente funciona somente por solicitação nas NCs de cada carrinho. Não há monitoramento automático.');
      agentWithLock_(function () {
        var props = P_(); props.setProperty('AGENT_ALERT_SETTINGS', JSON.stringify(limits));
        if (request.dailyLimit !== undefined) props.setProperty('AGENT_MANUAL_DAILY_LIMIT', String(request.dailyLimit));
        props.setProperty('AGENT_ENABLED','false');props.setProperty('AGENT_VISION_ENABLED','false');
        ScriptApp.getProjectTriggers().filter(function(trigger){return trigger.getHandlerFunction()==='agentRunScheduled';}).forEach(function(trigger){ScriptApp.deleteTrigger(trigger);});
        agentStore_().put('Agente_Auditoria', Utilities.getUuid(), { actorEmail: actor.email, at: new Date().toISOString(), type: 'settings', limits: limits, enabled: agentConfig_().enabled, visionEnabled: agentConfig_().visionEnabled });
      });
      return { ok: true, config: agentPublicConfig_(actor) };
    }
    if(action==='agent.queue'||action==='agent.cart.queue')PhonesDomain.fail('MANUAL_ONLY','Abra as NCs deste carrinho no app atualizado e use Acionar IA. A fila automática foi desativada.');
    if (action === 'agent.review') return agentWithLock_(function () {
      var store = agentStore_(), alert = store.get('Agente_Alertas', String(request.alertId || ''));
      if (!alert || !PhonesDomain.canSee(actor, alert.base)) PhonesDomain.fail('FORBIDDEN', 'Este alerta não pertence à sua equipe.');
      if (alert.version !== Number(request.expectedVersion)) PhonesDomain.fail('STALE_ALERT', 'Este alerta mudou. Atualize a central antes de salvar a conferência.');
      if (['in_review', 'checked'].indexOf(request.reviewStatus) < 0 || String(request.note || '').trim().length < 3 || String(request.note).length > 1000) PhonesDomain.fail('INVALID_REVIEW', 'Informe a situação e uma nota da conferência.');
      var audit = { alertId: alert.id, base: alert.base, actorEmail: actor.email, at: new Date().toISOString(), reviewStatus: request.reviewStatus, note: String(request.note).trim() };
      store.put('Agente_Revisoes', Utilities.getUuid(), audit);
      Object.assign(alert, audit, { id: alert.id, version: alert.version + 1 }); store.put('Agente_Alertas', alert.id, alert);
      return { ok: true, alert: alert };
    });
    if (action === 'agent.scan') { var count = agentScanPhones_(actor); return { ok: true, phoneAlerts: count, scannedAt: new Date().toISOString() }; }
    var source, sourceError = '';
    try { source = agentSource_(); } catch (error) { if (action !== 'agent.list') throw error; source = { records: [], malformed: 0, timestampConflicts: 0 }; sourceError = 'O histórico de carrinhos não pôde ser atualizado. Os alertas salvos continuam disponíveis.'; }
    var records = agentScopedRecords_(source, actor, selectedBase), store = agentStore_(), cfg = agentConfig_();
    if (['agent.cart','agent.cart.analyze','agent.cart.status'].indexOf(action)>=0) {
      var target = AgentDomain.cart(request.cart), cartRecords = records.filter(function (r) { return r.carrinho === target; });
      var targetBase = source.cartBases?.[target] || cartRecords[0]?.base || AgentDomain.base(target);
      if (!targetBase || !PhonesDomain.canSee(actor, targetBase) || selectedBase && targetBase !== selectedBase) PhonesDomain.fail('NOT_FOUND', 'Este carrinho não está na equipe autorizada.');
      if(action!=='agent.cart')return agentManualDispatch_(request,actor,cartRecords,store,cfg,target,targetBase);
      var cartFacts = agentFacts_(cartRecords, store, cfg), ncs = [], ncWarning = '';
      try { ncs = agentOpenCartNCs_(target); } catch (_) { ncWarning = 'Não foi possível consultar as pendências abertas. Esta investigação está incompleta.'; }
      var selectedTool=String(request.tool||'');
      if(selectedTool&&!ncs.some(function(nc){return nc.ferramenta===selectedTool;}))PhonesDomain.fail('NO_OPEN_NC','Não há NC aberta desta ferramenta neste carrinho.');
      if (!cartRecords.length && !source.cartBases?.[target] && !ncs.length && !ncWarning) PhonesDomain.fail('NOT_FOUND', 'Não há cadastro, pendências ou histórico deste carrinho nas fontes consultadas.');
      var cartAlerts = agentToolAlerts_({ records: cartRecords }, cartFacts);
      var dossier = AgentDomain.investigateCart(cartRecords, cartFacts, target, ncs, cartAlerts);
      return { ok: true, dossier: dossier, analysisPlan:agentManualPlan_(cartRecords,cartFacts,ncWarning?[]:ncs.filter(function(nc){return !selectedTool||nc.ferramenta===selectedTool;}),cfg,targetBase),selectedTool:selectedTool,base: targetBase, ncWarning: ncWarning, lookbackDays: cfg.lookbackDays, config: agentPublicConfig_(actor) };
    }
    if (action === 'agent.investigate' || action === 'agent.queue') {
      var cart = AgentDomain.cart(request.cart), scoped = records.filter(function (record) { return record.carrinho === cart; });
      if (!scoped.length) PhonesDomain.fail('NOT_FOUND', 'Não há registros deste carrinho no período e na equipe autorizados.');
      var tool = String(request.tool || '');
      if (!scoped.some(function (record) { return Object.prototype.hasOwnProperty.call(record.ferramentas, tool); })) PhonesDomain.fail('INVALID_TOOL', 'Selecione uma ferramenta presente no histórico deste carrinho.');
      if (action === 'agent.queue') return { ok: true, queued: agentQueue_(scoped, true), config: agentPublicConfig_(actor) };
      var facts = agentFacts_(scoped, store, cfg),openNC=agentOpenCartNCs_(cart).find(function(nc){return nc.ferramenta===tool;}),report = openNC?AgentDomain.investigateNc(scoped,facts,openNC):AgentDomain.investigate(scoped, facts, cart, tool);
      return { ok: true, report: report, coverage: { records: scoped.length, analyzed: Object.keys(facts).length, lookbackDays: source.lookbackDays }, sourceWarnings: source.malformed + source.timestampConflicts };
    }
    if (action === 'agent.list') {
      try { agentScanCartAccess_(source, actor, selectedBase); }
      catch (_) { sourceError = [sourceError, 'A conferência de login e aparelho não pôde ser atualizada. As pendências salvas continuam disponíveis.'].filter(Boolean).join(' '); }
      var alerts = store.all('Agente_Alertas'), analyses = store.all('Agente_Analises'), catalog = {}, visibleAlerts = [];
      records.forEach(function (record) { if (!catalog[record.carrinho]) catalog[record.carrinho] = { cart: record.carrinho, base: record.base, tools: [] }; Object.keys(record.ferramentas).forEach(function (tool) { if (catalog[record.carrinho].tools.indexOf(tool) < 0) catalog[record.carrinho].tools.push(tool); }); });
      Object.keys(alerts).forEach(function (id) { var alert = alerts[id]; if (PhonesDomain.canSee(actor, alert.base) && (!selectedBase || alert.base === selectedBase)) visibleAlerts.push(alert); });
      var jobs = Object.keys(analyses).map(function (key) { return analyses[key]; }).filter(function (job) { return PhonesDomain.canSee(actor, job.base) && (!selectedBase || job.base === selectedBase); });
      return { ok: true, actor: actor, bases: actor.bases, alerts: visibleAlerts, accessChecks: true, catalog: Object.keys(catalog).sort().map(function (key) { return catalog[key]; }), config: agentPublicConfig_(actor), sourceWarnings: source.malformed + source.timestampConflicts,
        coverage: { records: records.length, analyzed: Object.keys(agentFacts_(records, store, cfg)).length, queued: jobs.filter(function (job) { return job.state === 'queued' || job.state === 'processing' || job.state === 'retry'; }).length, failed: jobs.filter(function (job) { return job.state === 'failed'; }).length }, sourceError: sourceError, serverTime: new Date().toISOString() };
    }
    PhonesDomain.fail('INVALID_ACTION', 'Operação do agente desconhecida.');
  } catch (error) { return { ok: false, error: { code: error.code || 'AGENT_UNAVAILABLE', message: error.code ? error.message : 'A central de alertas não pôde concluir esta consulta. Tente novamente.' } }; }
}

/* Compatibility entry points are inert: existing triggers cannot call the AI. */
function agentRunScheduled() {}
function agentProcessOne_() { return false; }
