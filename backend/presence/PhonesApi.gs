// One construction of the phone services, shared by the phones screen and the read-only RDR
// summary (RdrDesvios.gs, 29/12/2026), so both see the same devices.
function phonesServices_() {
  var directory = phonesPeopleDirectory_();
  var repository = phonesRepository_(), gateway = phonesGateway_(directory.people), lifecycle, permittedLifecycleId = '';
  var app = PhonesDomain.create({ repository: repository, gateway: gateway, directory: function () { return directory.people; },
    bases: PHONES_BASES, now: function () { return new Date().toISOString(); }, hash: phonesHash_,
    guardTransfer:function(id){if(lifecycle)lifecycle.guard(id,permittedLifecycleId);},
    retryFailed:function(operation){return !!permittedLifecycleId&&['MDM_PERMISSION_DENIED','MDM_UNSUPPORTED'].includes(operation.errorCode);} });
  if(typeof PhonesLifecycle!=='undefined')lifecycle=PhonesLifecycle.create({store:phonesLifecycleRepository_(),lock:repository.lock,hash:phonesHash_,bases:PHONES_BASES,now:function(){return new Date().toISOString();},people:function(){return directory.people;},
    devices:function(){return app.list({central:true,bases:PHONES_BASES});},fresh:function(user,id){return app.scopeDevice(user,id).device;},transferPending:repository.pendingForDevice,
    terminated:function(email){return (phonesTerminated_().map||{})[String(email||'').toLowerCase()]||'';},
    transfer:function(user,input,lifeId){permittedLifecycleId=lifeId;try{return repository.operation(input.operationId)?app.reconcile(user,input.operationId):app.transfer(user,input);}finally{permittedLifecycleId='';}}});
  return { directory: directory, repository: repository, gateway: gateway, app: app, lifecycle: lifecycle };
}
// Card da Gestão de celulares (30/12/2026): os MESMOS alertas do IAgo (AgentDomain.phoneAlerts, limites do
// agentConfig_), por aparelho. Sem o módulo do IAgo devolve null e a lista segue sem alertas (o card não inventa).
function phonesCardAlerts_(devices, people) {
  if (typeof AgentDomain === 'undefined' || typeof AgentDomain.phoneAlertsByDevice !== 'function') return null;
  var limits;
  try { limits = agentConfig_().limits; }
  catch (error) { console.error('phonesCardAlerts_: limites do IAgo ilegíveis, usando o padrão: ' + String(error && error.message || error).split('\n')[0]); }
  return AgentDomain.phoneAlertsByDevice(devices, people, Date.now(), limits);
}
// Owners dismissed in the maintenance register: the phone must be collected within 48 hours.
// Marks the devices in place and returns the register reading (age, failure, incompleteness).
function phonesFlagOffboarding_(devices) {
  var offboarding = phonesTerminated_(), today = phonesToday_();
  devices.forEach(function (device) {
    var terminatedAt = device.ownerEmail && (offboarding.map || {})[device.ownerEmail];
    if (terminatedAt && (!device.lifecycle || device.lifecycle.status === 'normal')) device.offboarding = PhonesOffboarding.flag(terminatedAt, today);
  });
  return offboarding;
}
// Celulares de outras bases para um líder (30/12/2026): só leitura. Sem posição (o Localizar é da própria
// base), sem detalhe de avaria, sem desligamento (dado de RH) e sem pendência; o servidor recusa qualquer
// alteração, histórico ou localização deles (scopeDevice usa o canSee).
// Função, não constante: PHONES_BASES vem de outro arquivo e a ordem de carga do GAS não é garantida.
function phonesViewAllActor_() { return { sub: '', email: '', central: true, bases: PHONES_BASES.slice(), approverBases: [] }; }
function phonesReadOnlyView_(device) {
  var view = Object.assign({}, device), life = device.lifecycle;
  ['lat', 'lon', 'locTs', 'locFonte', 'pending', 'lifecyclePending', 'offboarding', 'publicIp'].forEach(function (key) { delete view[key]; });
  view.lifecycle = life ? { id: life.id, status: life.status, custody: life.custody } : null;
  view.readOnly = true;
  return view;
}
function phonesReadOnlyDevices_(actor, everyDevice, lifecycle, mine) {
  var own = {};
  mine.forEach(function (device) { own[device.deviceId] = true; });
  var all = lifecycle ? lifecycle.decorate(phonesViewAllActor_(), everyDevice) : everyDevice;
  return all.filter(function (device) {
    return !own[device.deviceId] && !device.missingRegistration && !device.registrationCandidateFor &&
      PhonesDomain.canView(actor, device.base) && !PhonesDomain.canSee(actor, device.base);
  }).map(phonesReadOnlyView_);
}
function phonesDispatch_(request) {
  try {
    var actor = phonesActor_(request.credential), services = phonesServices_(), directory = services.directory;
    var repository = services.repository, gateway = services.gateway, app = services.app, lifecycle = services.lifecycle;
    var action = request._action;
    if (action === 'phones.access') return { ok: true, actor: actor };
    if (action === 'phones.approvers.save') {
      var saved = phonesSaveApprover_(actor, request, repository.lock);
      return { ok: true, saved: saved, approvers: phonesVisibleApprovers_(actor, phonesDirectory_()) };
    }
    if (action === 'phones.enroll.options') return { ok: true, configurations: PhonesOffboarding.options(actor, { configurations: phonesMdmConfigurations_, bases: PHONES_BASES }), bases: PHONES_BASES };
    if (action === 'phones.enroll') {
      var enrolled = PhonesOffboarding.enroll(actor, request, { lock: repository.lock, repository: repository, bases: PHONES_BASES, now: function () { return new Date().toISOString(); },
        configurations: phonesMdmConfigurations_, devices: function (fresh) { return phonesRawDevices_(fresh === true); }, findByNumber: phonesMdmFindByNumber_, create: phonesMdmCreate_, qr: phonesMdmQr_,
        lifecycleItem: function (user, id) { if (!lifecycle) return null; return lifecycle.decorate(user, app.list({ central: true, bases: PHONES_BASES })).find(function (device) { return device.deviceId === id; }) || null; } });
      gateway.invalidate();
      return { ok: true, enrolled: enrolled };
    }
    var selectedBase = String(request.base || '');
    var mayRead = action === 'phones.list' ? PhonesDomain.canView : PhonesDomain.canSee;
    if (selectedBase && (!mayRead(actor, selectedBase) || PHONES_BASES.indexOf(selectedBase) < 0)) PhonesDomain.fail('FORBIDDEN', 'Você não tem acesso a esta base.');
    if(action.indexOf('phones.lifecycle.')===0){
      if(!lifecycle)PhonesDomain.fail('NOT_CONFIGURED','O fluxo de avaria ainda não está disponível.');
      if(action==='phones.lifecycle.detail')return Object.assign({ok:true},lifecycle.detail(actor,String(request.assetId||'')));
      if(action==='phones.lifecycle.reconcile')return Object.assign({ok:true},lifecycle.reconcile(actor,String(request.operationId||'')));
      if(action==='phones.lifecycle.execute'){
        if(!request.command||typeof request.command!=='object'||Array.isArray(request.command)||JSON.stringify(request.command).length>34000)PhonesDomain.fail('INVALID_COMMAND','Revise os dados desta etapa.');
        return Object.assign({ok:true},lifecycle.execute(actor,request.command));
      }
      PhonesDomain.fail('INVALID_ACTION','Etapa de avaria desconhecida.');
    }
    if (action === 'phones.list') {
      var everyDevice = app.list({central:true,bases:PHONES_BASES});
      var devices = lifecycle?lifecycle.decorate(actor,everyDevice):everyDevice.filter(function (device) { return PhonesDomain.canSee(actor, device.base); });
      // Outras bases (30/12/2026): o líder vê, só leitura. Ver phonesReadOnlyView_.
      if (!actor.central) devices = devices.concat(phonesReadOnlyDevices_(actor, everyDevice, lifecycle, devices));
      devices=devices.filter(function (device) { return !selectedBase || device.base === selectedBase; });
      // Alertas do IAgo por aparelho (duplicado se vê entre todas as bases); só seguem os dos aparelhos visíveis.
      var cardAlerts = phonesCardAlerts_(everyDevice, directory.people);
      devices.forEach(function (device) {
        if (cardAlerts) device.alerts = cardAlerts[device.deviceId] || [];
        if (device.readOnly) return;
        var pending = repository.pendingForDevice(device.deviceId);
        if (pending && !device.lifecyclePending) device.pending = { id: pending.id, actorEmail: pending.actorEmail, canReconcile: actor.central || pending.actorSub === actor.sub };
      });
      // Owners dismissed in the maintenance register: the phone must be collected within 48 hours.
      // Só nos celulares que a pessoa altera: desligamento é dado de RH da outra base.
      var offboarding = lifecycle ? phonesFlagOffboarding_(devices.filter(function (device) { return !device.readOnly; })) : null;
      // Todos os ativos: o líder dono pode entregar o celular a alguém de outra base (transferência entre bases).
      var recipients = directory.people.filter(function (person) {
        return person.active && (!selectedBase || !person.base || person.base === selectedBase);
      }).map(function(person){return Object.assign({},person,{deviceName:PhonesDomain.nameFromEmail(person.email)});});
      return { ok: true, devices: devices, people: recipients, actor: actor, bases: actor.bases, allBases: PHONES_BASES.slice(), approvers: phonesVisibleApprovers_(actor, directory),
        automaticDeviceNames:typeof gateway.rename==='function',lifecycleEnabled:!!lifecycle,locationCacheSeconds: LOC_CACHE_S, serverTime: new Date().toISOString(),
        offboarding: offboarding ? { checkedAt: offboarding.checkedAt || '', stale: !!offboarding.stale, error: offboarding.error || '', incomplete: !!offboarding.incomplete } : null,
        enrollment: !!actor.central && !!lifecycle };
    }
    if (action === 'phones.history') return { ok: true, history: app.history(actor, request.deviceId) };
    // "IAgo, me ajuda": quem está usando este celular (PhonesInvestigate.gs). Só leitura.
    if (action === 'phones.investigate') return Object.assign({ ok: true }, phonesInvestigate_(actor, services, String(request.deviceId || '')));
    if (action === 'phones.location') {
      if(lifecycle)lifecycle.guard(String(request.deviceId||''));
      var before = app.scopeDevice(actor,request.deviceId);
      if (before.device.syncStatus!=='confirmed') PhonesDomain.fail('LOCATION_REQUIRES_REVIEW','Confira a divergência de responsável ou de aparelho antes de consultar a posição.');
      var position = gateway.location(before.raw);
      if (repository.refresh) repository.refresh();
      var after = app.scopeDevice(actor,request.deviceId);
      if (after.device.syncStatus!=='confirmed' || before.device.version!==after.device.version || before.device.ownerEmail!==after.device.ownerEmail || before.raw.serial!==after.raw.serial || before.raw.number!==after.raw.number) PhonesDomain.fail('STALE_DEVICE','O cadastro mudou durante a consulta. Atualize a lista antes de localizar.');
      return {ok:true,device:Object.assign({},after.device,position)};
    }
    if (action === 'phones.transfer' || action === 'phones.reconcile') {
      var result = action === 'phones.transfer' ? app.transfer(actor, request) : app.reconcile(actor, String(request.operationId || ''));
      return { ok: true, confirmed: result.confirmed, device: result.device, operation: phonesPublicOperation_(result.operation) };
    }
    PhonesDomain.fail('INVALID_ACTION', 'Operação de celulares desconhecida.');
  } catch (error) {
    var code = error.code || 'SERVICE_UNAVAILABLE';
    var known = !!error.code;
    return { ok: false, error: { code: code, message: known ? error.message : 'Não foi possível concluir a consulta. Nenhuma confirmação foi apresentada. Tente novamente.' } };
  }
}

/* Everyone sees who approves damage in their own bases; central management sees
 * and edits the whole register. Names come from the directory when known. */
function phonesVisibleApprovers_(actor, directory) {
  var names = {};
  (directory.people || []).forEach(function (person) { names[person.email] = person.name; });
  return (directory.approvers || []).filter(function (entry) { return actor.central || entry.role === 'gerente' || actor.bases.indexOf(entry.base) >= 0; })
    .map(function (entry) { return { role: entry.role, base: entry.base, email: entry.email, name: names[entry.email] && names[entry.email] !== entry.email ? names[entry.email] : PhonesDomain.nameFromEmail(entry.email) }; });
}

/* Read-only deployment check. Never performs a device write. */
function phonesDiagnostics() {
  var directory = phonesPeopleDirectory_(), devices = phonesRawDevices_(true);
  var info = { ok: true, devices: devices.length, directory: directory.people.length,
    withStableId: devices.filter(function (d) { return !!d.id; }).length,
    withBase: devices.filter(function (d) { return !!phonesBase_(d, directory.people); }).length };
  console.log(JSON.stringify(info));
  return info;
}
