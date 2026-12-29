/* The same project lock as salvar() protects the stock, occurrence and journal.
 * A Sheets batch commits all of them together, including the idempotency receipt. */
function ncFlowFail_(code, message) { var error = new Error(message); error.code = code; throw error; }
function ncFlowActor_(credential, audience) {
  var identity = ncAuthVerifyGoogle_(credential), directory = ncAuthDirectory_();
  var central = directory.admins.indexOf(identity.email) >= 0;
  var bases = central ? NC_AUTH_BASES.slice() : directory.access[identity.email] || [];
  if (audience === 'mechanic') {
    bases = directory.people.filter(function (p) { return p.active && p.email === identity.email; })
      .map(function (p) { return p.base; }).filter(function (base, i, all) { return NC_AUTH_BASES.indexOf(base) >= 0 && all.indexOf(base) === i; });
    if (!directory.people.some(function (p) { return p.active && p.email === identity.email; })) ncFlowFail_('FORBIDDEN', 'Sua conta não possui um cadastro ativo de colaborador.');
    return { sub: identity.sub, email: identity.email, central: false, bases: bases, role: 'mechanic', unassigned: !bases.length };
  }
  if (!bases.length) ncFlowFail_('FORBIDDEN', 'Sua conta não tem acesso à gestão desta base.');
  return { sub: identity.sub, email: identity.email, central: central, bases: bases, role: 'leader' };
}
function ncFlowDispatch_(data) {
  try {
    var actor = ncFlowActor_(data.credential, data.audience), action = data._action;
    if (action === 'ncFlow.checklist') return ncFlowChecklist_(data,actor);
    if (action === 'ncFlow.inbox') return ncFlowInbox_(actor);
    if (['ncFlow.list', 'ncFlow.execute','ncFlow.operation'].indexOf(action) < 0) ncFlowFail_('INVALID_ACTION', 'Etapa não reconhecida.');
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(20000)) ncFlowFail_('BUSY', 'Outra movimentação está sendo registrada. Tente novamente em instantes.');
    try {
      var store = ncFlowLoad_(), next = store.state, result = null, replayed = false;
      actor = ncFlowScope_(actor, store,data.freshCustody===true||action==='ncFlow.execute');
      var confirmed=false;
      if(action==='ncFlow.operation'){
        if(!/^[A-Za-z0-9_-]{8,100}$/.test(String(data.operationId||'')))ncFlowFail_('INVALID_OPERATION','Identificação da operação inválida.');
        var receipt=store.state.operations[actor.email+'|'+data.operationId];
        if(receipt){result=receipt.result;replayed=true;confirmed=true;}
      }
      if (action === 'ncFlow.execute') {
        if (!data.command || typeof data.command !== 'object' || Array.isArray(data.command) || JSON.stringify(data.command).length > (['found','damage'].includes(data.command.kind)?910000:4000)) ncFlowFail_('INVALID_COMMAND', 'Revise os dados desta etapa.');
        data.command=Object.assign({},data.command);
        if(data.command.kind==='deliverForNC'&&!store.state.operations[actor.email+'|'+data.command.operationId]){
          var recipientEmail=String(data.command.toEmail||'').trim().toLowerCase();
          var recipient=ncAuthDirectory_().people.find(function(person){return person.active&&person.email===recipientEmail;});
          if(!recipient)ncFlowFail_('INVALID_RECIPIENT','Selecione um colaborador ativo no cadastro.');
          actor=Object.assign({},actor,{deliveryRecipient:{email:recipient.email,base:recipient.base||'',active:true}});
        }
        if(['found','damage'].includes(data.command.kind))actor=ncFlowFoundActor_(actor,store,data.command);
        if(['found','damage'].includes(data.command.kind))data.command.photo=ncFlowEvidence_(data.command.photo,actor,data.command.operationId);
        var execution = NcStockDomain.execute(store.state, actor, data.command, Date.now());
        next = execution.state; result = execution.result; replayed = execution.replayed;
        if (!replayed) ncFlowCommit_(store, execution, actor, data.command);
        confirmed=true;
      }
      var recipients=actor.role==='mechanic'?[]:ncAuthDirectory_().people.filter(function(person){return person.active&&(actor.central||!person.base||actor.bases.includes(person.base));}).map(function(person){return {email:person.email,name:person.name||person.email,base:person.base||''};});
      return out(Object.assign({ ok: true, result: result, confirmed:confirmed,replayed: replayed, serverTime: new Date().toISOString(), warnings: store.warnings, recipients:recipients, leaderResolution:true, scopeNotice: actor.unassigned && !actor.carts.length ? 'Seu cadastro ainda não tem base definida. Confirme a retirada do carrinho para resolver uma ferramenta encontrada. Entregas já solicitadas continuam disponíveis para conferência.' : '' }, NcStockDomain.read(next, actor)));
    } finally { lock.releaseLock(); }
  } catch (error) {
    return out({ ok: false, error: { code: error.code || 'SERVICE_UNAVAILABLE', message: error.code ? error.message : 'Não foi possível confirmar a operação. Atualize a consulta antes de tentar novamente.' } });
  }
}
function ncFlowBlocked_(action) {
  return ['reporNC','undoReporNC','clearNCs','resetTest','estoqueSet','estoqueAdjust','estoqueDedupe','estoqueZerarBase','estoqueTransfer','pedidoAdd','pedidosDeleteByTs','inventarioRegistrar','limparNCsResolvidas','setSheetId','importFrom','gameReset'].indexOf(action) >= 0;
}
function doGet(e) {
  var p = e && e.parameter || {}, action = p.action || '';
  if (ncFlowBlocked_(action)) return out({ ok: false, error: 'Use a reposição com aceite ou a conferência com aprovação no app atualizado.', code: 'RECEIPT_REQUIRED' }, p.callback);
  if (action === 'ncFlow.health') {
    // The NC writes depend on the Sheets API: report whether this project may call it, never hide the reason.
    var sheetsApi; try { sheetsApi = ncFlowSheetsApi_(); } catch (error) { sheetsApi = 'erro ' + String(error && error.message || error).split('\n')[0].slice(0, 120); }
    return out({ ok: true, version: 5, leaderResolution:true,mechanicInbox:true,foundResolution:true,toolPhotoRequired:true,automaticMissingRequests:true,authenticated: true, atomic: true, legacyStockWrites: false, sheetsApi: sheetsApi, deviceFields: typeof ncDeviceOf_ === 'function' }, p.callback);
  }
  if (action.indexOf('ncFlow.') === 0) return out({ ok: false, error: { code: 'AUTH_REQUIRED', message: 'Confirme sua conta no app atualizado.' } }, p.callback);
  return ncLegacyDoGet_(e);
}
function doPost(e) {
  try {
    var data = JSON.parse(e && e.postData && e.postData.contents || '{}');
    if (String(data._action || '').indexOf('ncFlow.') === 0) return ncFlowDispatch_(data);
    if (ncFlowBlocked_(String(data._action || data.action || ''))) return out({ ok: false, code: 'RECEIPT_REQUIRED', error: 'Use o fluxo de entrega e aceite no app atualizado.' });
    return ncLegacyDoPost_(e);
  } catch (_) { return out({ ok: false, error: { code: 'INVALID_JSON', message: 'Os dados enviados não são válidos.' } }); }
}
