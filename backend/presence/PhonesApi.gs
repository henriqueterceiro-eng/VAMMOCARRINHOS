function phonesDispatch_(request) {
  try {
    var actor = phonesActor_(request.credential), directory = phonesDirectory_();
    var repository = phonesRepository_(), gateway = phonesGateway_(directory.people);
    var app = PhonesDomain.create({ repository: repository, gateway: gateway, directory: function () { return directory.people; },
      bases: PHONES_BASES, now: function () { return new Date().toISOString(); }, hash: phonesHash_ });
    var action = request._action;
    var selectedBase = String(request.base || '');
    if (selectedBase && (!PhonesDomain.canSee(actor, selectedBase) || PHONES_BASES.indexOf(selectedBase) < 0)) PhonesDomain.fail('FORBIDDEN', 'Você não tem acesso a esta base.');
    if (action === 'phones.list') {
      var devices = app.list(actor).filter(function (device) { return !selectedBase || device.base === selectedBase; });
      devices.forEach(function (device) {
        var pending = repository.pendingForDevice(device.deviceId);
        if (pending) device.pending = { id: pending.id, actorEmail: pending.actorEmail, canReconcile: actor.central || pending.actorSub === actor.sub };
      });
      var recipients = directory.people.filter(function (person) {
        return person.active && (actor.central || !person.base || actor.bases.indexOf(person.base) >= 0) && (!selectedBase || !person.base || person.base === selectedBase);
      });
      return { ok: true, devices: devices, people: recipients, actor: actor, bases: actor.bases,
        locationCacheSeconds: LOC_CACHE_S, serverTime: new Date().toISOString() };
    }
    if (action === 'phones.history') return { ok: true, history: app.history(actor, request.deviceId) };
    if (action === 'phones.location') {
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

/* Read-only deployment check. Never performs a device write. */
function phonesDiagnostics() {
  var directory = phonesDirectory_(), devices = phonesRawDevices_(true);
  var info = { ok: true, devices: devices.length, directory: directory.people.length,
    withStableId: devices.filter(function (d) { return !!d.id; }).length,
    withBase: devices.filter(function (d) { return !!phonesBase_(d, directory.people); }).length };
  console.log(JSON.stringify(info));
  return info;
}
