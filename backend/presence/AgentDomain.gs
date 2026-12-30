/* Evidence rules stay deterministic. The vision model observes images; it does
 * not choose dates, assign blame, modify inventories or change MDM records. */
var AgentDomain = (function () {
  var DEFAULTS = { batteryLow: 20, batteryCritical: 5, batteryFreshHours: 2, offlineHours: 24, inactiveDays: 7, longInactiveDays: 30, photoWaitHours: 24 };
  function cart(value) {
    var raw = String(value || '').toUpperCase().replace(/[\s_-]+/g, '');
    if (/^0C\d+$/.test(raw)) raw = 'OC' + raw.slice(2);
    var match = raw.match(/^(MC|OC|SC|SM|CP)(\d+)$/);
    return match ? match[1] + ' ' + String(Number(match[2])).padStart(2, '0') : raw;
  }
  function base(value) { return { MC: 'Mooca', OC: 'Osasco', SC: 'SBC', SM: 'São Mateus', CP: 'Campinas' }[cart(value).slice(0, 2)] || ''; }
  function settings(input) {
    var out = Object.assign({}, DEFAULTS, input || {});
    Object.keys(DEFAULTS).forEach(function (key) { if (!Number.isFinite(out[key]) || out[key] <= 0) PhonesDomain.fail('INVALID_SETTINGS', 'Informe limites positivos para os alertas.'); });
    if (out.batteryLow > 100 || out.batteryCritical > out.batteryLow || out.offlineHours > out.inactiveDays * 24 || out.longInactiveDays < out.inactiveDays || out.longInactiveDays > 365 || out.photoWaitHours > 168) PhonesDomain.fail('INVALID_SETTINGS', 'Os limites de bateria e inatividade precisam estar em ordem.');
    return out;
  }
  function phoneAlerts(devices, people, now, options) {
    var cfg = settings(options), out = [], serials = {}, imeis = {}, owners = {};
    devices.forEach(function (d) {
      [[serials, d.serial], [imeis, d.imei], [owners, d.ownerEmail]].forEach(function (entry) {
        var key = String(entry[1] || '').trim().toLowerCase();
        if (!key || /^(unknown|null|n\/a|0+)$/.test(key)) return;
        if (!entry[0][key]) entry[0][key] = []; entry[0][key].push(String(d.deviceId));
      });
    });
    devices.forEach(function (d) {
      var id = String(d.deviceId), stamp = Number(d.lastUpdate), age = now - stamp;
      function add(code, severity, title, detail, action) {
        out.push({ id: 'phone:' + id + ':' + code, category: 'phones', entityId: id, base: d.base || '', code: code, severity: severity, title: title, detail: detail, action: action, evidence: { lastUpdate: stamp || null, battery: d.battery == null ? null : d.battery, ownerEmail: d.ownerEmail || '', syncStatus: d.syncStatus } });
      }
      if (!d.base) add('team_missing', 'warning', 'Celular sem equipe definida', 'O cadastro não permite identificar o líder responsável.', 'Vincular uma equipe na Gestão de celulares.');
      if (!d.ownerEmail && d.responsibilityStatus !== 'available') add('owner_missing', 'warning', 'Conferir responsável do celular ' + id, 'O cadastro não tem um único e-mail corporativo identificável.', 'Conferir quem está com o aparelho e registrar a entrega.');
      if (d.ownerEmail) {
        var person = people.find(function (p) { return p.email === d.ownerEmail; });
        if (!person || person.active === false) add('owner_directory', 'warning', 'Responsável precisa de conferência', 'O responsável do celular ' + id + ' não consta como ativo no cadastro de colaboradores.', 'Conferir cadastro, entrega ou necessidade de devolução.');
        if (person && person.base && d.base && person.base !== d.base) add('team_conflict', 'warning', 'Equipe do celular e colaborador divergem', 'O vínculo formal está em uma equipe diferente do cadastro do responsável.', 'Conferir a movimentação com a gestão central.');
      }
      if (d.syncStatus === 'conflict') add('owner_conflict', 'critical', 'Responsável diverge do Headwind', 'O vínculo registrado e o e-mail no Headwind são diferentes.', 'Conferir o aparelho antes de fazer nova transferência.');
      if (d.syncStatus === 'hardware_changed') add('hardware_changed', 'critical', 'Serial do aparelho mudou', 'O cadastro MDM passou a indicar outro serial.', 'Conferir o aparelho físico e o cadastro com a gestão central.');
      if (serials[String(d.serial || '').trim().toLowerCase()]?.length > 1 || imeis[String(d.imei || '').trim().toLowerCase()]?.length > 1) add('duplicate_hardware', 'critical', 'Identificação de aparelho duplicada', 'Este serial ou IMEI aparece em mais de um cadastro MDM.', 'Revisar cadastros duplicados antes de alterar o responsável.');
      if (owners[String(d.ownerEmail || '').trim().toLowerCase()]?.length > 1) add('multiple_devices', 'info', 'Responsável com mais de um celular', 'Há mais de um aparelho com o mesmo responsável. Pode ser uma entrega válida ou um vínculo antigo.', 'Conferir as entregas registradas.');
      if (!Number.isFinite(stamp) || stamp <= 0) add('never_seen', 'warning', 'Celular sem comunicação registrada', 'O Headwind não informou uma última conexão válida.', 'Conferir instalação do agente, rede e cadastro do aparelho.');
      else if (age < -300000) add('clock_invalid', 'warning', 'Data de comunicação no futuro', 'O horário recebido está adiantado em relação ao servidor.', 'Conferir relógio do aparelho e sincronização do Headwind.');
      else {
        if (age >= cfg.longInactiveDays * 86400000) add('inactive', 'critical', 'Celular ' + id + ' há muito tempo sem comunicação', 'Sem comunicação há pelo menos ' + cfg.longInactiveDays + ' dias. Isso não comprova perda ou desligamento.', 'Conferir a posse física, carga, rede e agente Headwind.');
        else if (age >= cfg.inactiveDays * 86400000) add('inactive', 'warning', 'Celular ' + id + ' sem comunicação prolongada', 'Sem comunicação há pelo menos ' + cfg.inactiveDays + ' dias.', 'Conferir o aparelho físico com o responsável.');
        else if (age >= cfg.offlineHours * 3600000) add('offline', 'warning', 'Celular ' + id + ' sem comunicação', 'Nenhuma comunicação recebida há pelo menos ' + cfg.offlineHours + ' horas.', 'Conferir carga, conectividade e posse do aparelho.');
        if (typeof d.battery === 'number' && d.battery >= 0 && d.battery <= cfg.batteryLow) {
          if (age <= cfg.batteryFreshHours * 3600000) add('battery', d.battery <= cfg.batteryCritical ? 'critical' : 'warning', d.battery === 0 ? 'Última carga informada: 0%' : 'Bateria baixa no celular ' + id, 'O aparelho informou ' + d.battery + '% de bateria na última comunicação.', 'Solicitar recarga e conferir a próxima comunicação.');
          else if (age >= cfg.offlineHours * 3600000) add('battery_before_offline', 'warning', 'Celular ficou sem comunicação após carga baixa', 'A última bateria registrada era ' + d.battery + '%. A carga atual e o estado de energia são desconhecidos.', 'Conferir fisicamente o aparelho e colocar para carregar.');
        }
      }
    });
    return out;
  }
  function observation(fact, tool) {
    var value = fact && fact.observations && fact.observations.find(function (o) { return o.tool === tool; });
    if (!value || value.confidence < .85 || !value.slots?.length || value.slots.some(function (slot) { return !fact.images?.some(function (image) { return image.slot === slot; }); })) return 'uncertain';
    return value.state === 'visible' || value.state === 'not_visible' ? value.state : 'uncertain';
  }
  function investigate(records, facts, cartName, tool) {
    var target = cart(cartName), events = [], episodes = [], lastVisible = null, current = null, gaps = 0;
    records.filter(function (r) { return cart(r.carrinho) === target; }).sort(function (a, b) { return Date.parse(a.ts) - Date.parse(b.ts) || a.id.localeCompare(b.id); }).forEach(function (r) {
      var fact = r.integrityIssue ? null : facts[r.id], visual = observation(fact, tool), checklist = !r.integrityIssue && r.ferramentas && r.ferramentas[tool];
      var declaredMissing = checklist?.status === 'nao_ok' && checklist?.motivo === 'faltando';
      var entry = { recordId: r.id, ts: r.ts, tipo: r.tipo, mechanic: r.mecanico || '', visual: visual, declared: declaredMissing ? 'missing' : checklist?.status === 'ok' ? 'ok' : checklist?.status === 'nao_ok' ? 'damaged' : 'unknown', photos: r.fotos || {}, analyzed: !!fact, integrityIssue: !!r.integrityIssue, note: r.integrityIssue ? 'Os dados deste registro estão inconsistentes e não definem os limites do intervalo.' : fact?.observations?.find(function (o) { return o.tool === tool; })?.note || '' };
      events.push(entry);
      if (visual === 'visible') {
        if (current) { current.seenAgainAt = r.ts; current.seenAgainRecordId = r.id; current = null; }
        lastVisible = entry; gaps = 0;
      } else if (visual === 'not_visible' || declaredMissing && (!checklist._persistent || !lastVisible)) {
        if (!current) {
          current = { from: lastVisible?.ts || null, to: r.ts, lastVisibleRecordId: lastVisible?.recordId || null, firstSignalRecordId: r.id, signal: visual === 'not_visible' ? 'visual_not_visible' : 'declared_missing', gaps: gaps, seenAgainAt: null };
          episodes.push(current);
        }
      } else gaps++;
    });
    var latest = episodes[episodes.length - 1] || null;
    return { cart: target, tool: tool, status: !latest ? 'insufficient_evidence' : latest.seenAgainAt ? 'seen_again' : latest.from && Date.parse(latest.from) < Date.parse(latest.to) ? 'possible_interval' : 'no_start_bound', interval: latest, episodes: episodes.slice(-5), timeline: events,
      explanation: !latest ? 'Não há evidência suficiente de ausência no período consultado.' : latest.seenAgainAt ? 'A ferramenta voltou a aparecer depois do sinal de ausência. Confira as evidências e eventual reposição.' : !latest.from ? 'Há um sinal de ausência, mas não há foto anterior com presença identificável. Não é possível determinar quando a perda começou.' : 'Janela para investigação entre a última presença visual identificável e o primeiro sinal posterior de ausência. Não determina o instante da perda nem responsabilidade pessoal.' };
  }
  function mergeAlerts(previous, incoming, now, category, scope) {
    var result = Object.assign({}, previous), ids = {};
    incoming.forEach(function (item) {
      ids[item.id] = true; var old = previous[item.id];
      var changed = old && (old.severity !== item.severity || old.code !== item.code || old.evidenceKey !== item.evidenceKey);
      result[item.id] = Object.assign({}, old || {}, item, { firstSeen: old?.firstSeen || now, lastSeen: now, active: true,
        reviewStatus: !old || old.active === false || changed ? 'open' : old.reviewStatus || 'open', version: (old?.version || 0) + 1 });
    });
    Object.keys(previous).forEach(function (id) { var old = previous[id]; if (old.category === category && scope(old.base) && !ids[id] && old.active) result[id] = Object.assign({}, old, { active: false, clearedAt: now, version: old.version + 1 }); });
    return result;
  }
  function ncAnchor(records,nc) {
    var signal=records.find(function(r){return cart(r.carrinho)===cart(nc.carrinho)&&r.id===nc.recId;}),reported=Date.parse(nc.ts),recorded=Date.parse(signal?.ts);
    var conflict=nc.integrityIssue||signal?.integrityIssue||Number.isFinite(reported)&&Number.isFinite(recorded)&&reported!==recorded;
    var at=Number.isFinite(reported)?reported:!signal?.integrityIssue?recorded:NaN;
    if(conflict||!Number.isFinite(at)||at>Date.now()+300000)return null;
    if(!signal)signal=records.find(function(r){return cart(r.carrinho)===cart(nc.carrinho)&&Date.parse(r.ts)===at&&r.ferramentas?.[nc.ferramenta];});
    return {at:at,ts:new Date(at).toISOString(),recordId:signal?.id||null};
  }
  function investigateNc(records,facts,nc) {
    var target=cart(nc.carrinho),tool=String(nc.ferramenta||''),anchor=ncAnchor(records,nc);
    var before=anchor?records.filter(function(r){return cart(r.carrinho)===target&&Date.parse(r.ts)<=anchor.at;}):[];
    var timeline=investigate(before,facts,target,tool).timeline;
    var out={cart:target,tool:tool,anchor:anchor,timeline:timeline,episodes:[],interval:null,status:'insufficient_evidence',explanation:''};
    if(!anchor){out.status='invalid_nc_anchor';out.explanation='A data original da NC não pôde ser confirmada. Confira a ocorrência antes de estimar um intervalo.';return out;}
    if(nc.motivo!=='faltando'){out.status='damage';out.explanation='Esta NC registra avaria. A data do relato não comprova quando a ferramenta quebrou, e presença visual não comprova funcionamento.';return out;}
    var atNc=timeline.find(function(e){return e.recordId===anchor.recordId;});
    if(atNc?.visual==='visible'){out.status='conflicting_evidence';out.explanation='A ferramenta é identificável na foto do próprio registro da NC. Confira essa divergência antes de estimar uma perda.';return out;}
    var visible=timeline.filter(function(e){return e.visual==='visible'&&Date.parse(e.ts)<anchor.at;}).pop();
    var firstAbsent=timeline.find(function(e){return e.visual==='not_visible'&&(!visible||Date.parse(e.ts)>Date.parse(visible.ts));});
    var interval={from:visible?.ts||null,to:firstAbsent?.ts||anchor.ts,lastVisibleRecordId:visible?.recordId||null,firstSignalRecordId:firstAbsent?.recordId||anchor.recordId,signal:firstAbsent?'visual_not_visible':'declared_missing',gaps:timeline.filter(function(e){return (!visible||Date.parse(e.ts)>Date.parse(visible.ts))&&Date.parse(e.ts)<Date.parse(firstAbsent?.ts||anchor.ts)&&e.visual==='uncertain';}).length,seenAgainAt:null};
    out.interval=interval;out.episodes=[interval];out.status=visible?'possible_interval':'no_start_bound';
    out.explanation=visible?'Intervalo para investigação entre a última presença visual identificável anterior à NC e o primeiro sinal posterior de ausência. As evidências não determinam o instante da perda nem responsabilidade pessoal.':'Não foi encontrada presença visual identificável antes da NC no período consultado. O início da possível perda permanece desconhecido.';
    var later=records.filter(function(r){return cart(r.carrinho)===target&&Date.parse(r.ts)>anchor.at&&!r.integrityIssue&&observation(facts[r.id],tool)==='visible';}).sort(function(a,b){return Date.parse(a.ts)-Date.parse(b.ts);})[0];
    out.seenAgainAfterNcAt=later?.ts||null;
    return out;
  }
  function investigateCart(records, facts, cartName, ncs, alerts) {
    var target = cart(cartName), scoped = records.filter(function (r) { return cart(r.carrinho) === target; }).sort(function (a, b) { return Date.parse(a.ts) - Date.parse(b.ts) || a.id.localeCompare(b.id); });
    var issues = [], reports = {}, ncTools = {};
    (ncs || []).filter(function (nc) { return cart(nc.carrinho) === target; }).forEach(function (nc) {
      var tool = String(nc.ferramenta || ''); if (!tool || ncTools[tool]) return; ncTools[tool] = true;
      reports[tool]=investigateNc(scoped,facts,nc);
      issues.push({ id: 'nc:' + tool, code: nc.motivo === 'faltando' ? 'missing' : 'damaged', severity: 'warning', tool: tool, recordId: nc.recId || '', ts: nc.ts || '', title: tool + (nc.motivo === 'faltando' ? ' em falta' : ' com avaria'), detail: 'Pendência aberta no cadastro de não conformidades.', action: nc.motivo === 'faltando' ? 'Compare a última presença anterior à NC com o primeiro sinal de ausência e confira fisicamente.' : 'Confira a avaria, a foto do registro e a necessidade de reparo ou reposição.' });
    });
    (alerts || []).filter(function (a) { return a.category === 'tools' && a.active !== false && cart(a.entityId) === target; }).forEach(function (a) {
      if (a.code === 'tool_absence' && ncTools[a.tool]) return;
      issues.push({ id: a.id, code: a.code, severity: a.severity, tool: a.tool || '', recordId: a.recordId || '', title: a.title, detail: a.detail, action: a.action });
    });
    scoped.filter(function (r) { return r.integrityIssue; }).forEach(function (r) { issues.push({ id: 'integrity:' + r.id, code: 'record_integrity', severity: 'warning', recordId: r.id, title: 'Dados do registro pedem conferência', detail: 'Há divergência nos dados de identificação ou horário deste registro. Ele não define uma data de perda.', action: 'Conferir o registro original e suas fotos.' }); });
    issues.forEach(function (issue) {
      if (issue.tool && !reports[issue.tool]) reports[issue.tool] = investigate(scoped, facts, target, issue.tool);
      var r = scoped.find(function (r) { return r.id === issue.recordId; });
      if (r) issue.evidence = { ts: r.ts, tipo: r.tipo, mechanic: r.mecanico || '', photos: r.fotos || {} };
    });
    function photoCount(record) { return ['sup','inf','elv'].filter(function (slot) { return typeof record.fotos?.[slot] === 'string' && record.fotos[slot].trim(); }).length; }
    var photoRecords = scoped.filter(function (record) { return photoCount(record)>0; });
    var photoHistory = photoRecords.slice().reverse().map(function (record) {
      var photos={};['sup','inf','elv'].forEach(function (slot) { photos[slot]=typeof record.fotos?.[slot]==='string'?record.fotos[slot]:''; });
      return {recordId:record.id,ts:record.ts,tipo:record.tipo,mechanic:record.mecanico||'',photos:photos,integrityIssue:!!record.integrityIssue};
    });
    return { cart: target, issues: issues, reports: Object.keys(reports).map(function (tool) { return reports[tool]; }), latest: scoped.length ? scoped[scoped.length - 1] : null, photoHistory:photoHistory,
      coverage: { records: scoped.length, analyzed: scoped.filter(function (r) { return !!facts[r.id] && !r.integrityIssue; }).length, recordsWithPhotos:photoRecords.length, recordsWithAllPhotos:photoRecords.filter(function (record) { return photoCount(record)===3; }).length, recordsWithoutPhotos:scoped.length-photoRecords.length, photoCount:photoRecords.reduce(function (sum,record) { return sum+photoCount(record); },0) } };
  }
  function investigationCandidates(records,facts,ncs,limit) {
    var ordered=records.slice().sort(function(a,b){return Date.parse(a.ts)-Date.parse(b.ts)||a.id.localeCompare(b.id);});
    var eligible=ordered.filter(function(r){return !r.integrityIssue&&!facts[r.id]&&Object.keys(r.ferramentas||{}).length&&['sup','inf','elv'].some(function(slot){return typeof r.fotos?.[slot]==='string'&&r.fotos[slot].trim();});}),chosen=[];
    function add(r){if(r&&eligible.indexOf(r)>=0&&chosen.indexOf(r)<0&&chosen.length<limit)chosen.push(r);}
    (ncs||[]).forEach(function(nc){
      if(nc.motivo!=='faltando')return;
      var anchor=ncAnchor(ordered,nc);if(!anchor)return;
      var report=investigateNc(ordered,facts,nc);if(report.status==='conflicting_evidence')return;
      var lower=Date.parse(report.interval?.from),before=eligible.filter(function(r){return cart(r.carrinho)===cart(nc.carrinho)&&r.ferramentas[nc.ferramenta]&&Date.parse(r.ts)<anchor.at&&(!Number.isFinite(lower)||Date.parse(r.ts)>lower);}).reverse();
      add(before[0]);add(eligible.find(function(r){return r.id===anchor.recordId&&r.ferramentas[nc.ferramenta];}));
      before.slice(1).forEach(add);
    });
    return chosen;
  }

  // Os mesmos alertas, agrupados por aparelho, para o card da Gestão de celulares mostrar o pior (30/12/2026).
  // Sem evidence: o card já tem bateria, última conexão e responsável no próprio aparelho.
  function phoneAlertsByDevice(devices, people, now, options) {
    return phoneAlerts(devices, people, now, options).reduce(function (out, alert) {
      (out[alert.entityId] = out[alert.entityId] || []).push({ code: alert.code, severity: alert.severity, detail: alert.detail, action: alert.action });
      return out;
    }, {});
  }
  return { defaults: DEFAULTS, settings: settings, cart: cart, base: base, phoneAlerts: phoneAlerts, phoneAlertsByDevice: phoneAlertsByDevice,observation: observation, investigate: investigate, investigateNc:investigateNc,ncAnchor:ncAnchor,investigateCart: investigateCart, investigationCandidates: investigationCandidates, mergeAlerts: mergeAlerts };
})();
