/* Responsibility is tied to the immutable MDM ID, never to a person's name.
 * Ports isolate the workflow from Google Sheets, identity and Headwind. */
var PhonesDomain = (function () {
  function fail(code, message) { var e = new Error(message); e.code = code; throw e; }
  function email(value) { return String(value || '').trim().toLowerCase(); }
  function nameFromEmail(value) {
    value=email(value);if(!/^[a-z0-9._+\-]+@vammo\.com$/.test(value))return '';
    return value.split('@')[0].split('+')[0].split(/[._-]+/).filter(Boolean).map(function(word,index){return index&&['da','das','de','do','dos','e'].includes(word)?word:word.charAt(0).toUpperCase()+word.slice(1);}).join(' ');
  }
  function numberFor(raw,recipient,devices) {
    var name=nameFromEmail(recipient);if(!name)fail('INVALID_RECIPIENT','O e-mail não permite gerar o nome do responsável.');
    function taken(value){value=value.toLowerCase();return devices.some(function(device){return String(device.id)!==String(raw.id)&&[device.number,device.oldNumber].some(function(n){return String(n||'').trim().toLowerCase()===value;});});}
    var nameWithId=name+' - '+raw.id;
    var target=[name.toLowerCase(),nameWithId.toLowerCase()].includes(String(raw.number||'').toLowerCase())?raw.number:taken(name)?nameWithId:name;
    if(taken(target))fail('MDM_NAME_CONFLICT','O nome gerado já está em uso por outro aparelho. Confira os cadastros antes de continuar.');
    if(raw.oldNumber&&raw.number!==target)fail('NAME_SYNC_PENDING','O celular ainda precisa sincronizar a troca anterior de nome. Conecte-o e atualize o Headwind antes de renomear novamente.');
    return target;
  }
  /* A phone that leaves a person goes to stock as "Reserva <base> <n>", without accents (the name
   * travels in the address the phone uses to reach Headwind). Never a person's name in stock and
   * never a name that another registration uses now or used before, in any capitalisation. */
  function plain(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  function stockPrefix(base) { return 'Reserva ' + plain(base) + ' '; }
  function isStockName(number, base) {
    var prefix = stockPrefix(base).toLowerCase(), value = plain(number).toLowerCase();
    return value.indexOf(prefix) === 0 && /^\d+$/.test(value.slice(prefix.length));
  }
  function reserveName(base, devices) {
    var prefix = stockPrefix(base), lower = prefix.toLowerCase(), taken = {}, highest = 0;
    (devices || []).forEach(function (device) {
      [device.number, device.oldNumber].forEach(function (value) {
        value = plain(value).toLowerCase(); if (!value) return; taken[value] = true;
        if (value.indexOf(lower) === 0 && /^\d+$/.test(value.slice(lower.length))) highest = Math.max(highest, Number(value.slice(lower.length)));
      });
    });
    var next = highest + 1;
    while (taken[lower + next]) next++;
    return prefix + next;
  }
  function owner(description) {
    var matches = String(description || '').match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@vammo\.com\b/gi) || [];
    var unique = matches.map(email).filter(function (e, i, a) { return a.indexOf(e) === i; });
    return unique.length === 1 ? unique[0] : '';
  }
  function descriptionFor(description, nextEmail) {
    var raw = String(description || '');
    var previous = owner(raw);
    if (previous) return raw.replace(new RegExp(previous.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), nextEmail).trim();
    return [raw.trim(), nextEmail].filter(Boolean).join('\n');
  }
  // canSee = ALTERAR (e ver tudo): gestão central ou a própria base.
  function canSee(actor, base) { return actor.central || !!base && actor.bases.indexOf(base) >= 0; }
  // canView = só VER (30/12/2026, pedido do Terceiro): todo líder com alguma base vê o celular das outras,
  // sem posição e sem alterar. Alteração, histórico e localização seguem no canSee.
  function canView(actor, base) { return actor.central || !!base && (actor.bases || []).length > 0; }
  /* Damage approval belongs to the base coordinator or to management (every
   * base). Central custody alone never approves: the roles come only from the
   * Celulares_Aprovadores register kept by central management. */
  function approverRole(value) {
    value = String(value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return /^(gerente|gerencia)$/.test(value) ? 'gerente' : /^coordena(dor|dora|cao)$/.test(value) ? 'coordenador' : '';
  }
  function approverEntry(input, bases) {
    var role = approverRole(input && input.role), address = email(input && input.email), base = role === 'gerente' ? '' : String(input && input.base || '').trim();
    if (!role) fail('INVALID_ROLE', 'Escolha coordenador da base ou gerência.');
    if (!/^[^\s@]+@vammo\.com$/.test(address)) fail('INVALID_EMAIL', 'Informe um e-mail @vammo.com.');
    if (role === 'coordenador' && bases.indexOf(base) < 0) fail('INVALID_BASE', 'Escolha a base do coordenador.');
    return { role: role, base: base, email: address };
  }
  function approvalScope(address, approvers, bases) {
    address = email(address);
    var mine = (approvers || []).filter(function (entry) { return entry.email === address; });
    var manager = mine.some(function (entry) { return entry.role === 'gerente'; });
    var own = manager ? bases.slice() : mine.filter(function (entry) { return entry.role === 'coordenador' && bases.indexOf(entry.base) >= 0; })
      .map(function (entry) { return entry.base; }).filter(function (base, i, all) { return all.indexOf(base) === i; });
    return { manager: manager, bases: own };
  }
  function canApprove(actor, base) { return !!base && (actor.approverBases || []).indexOf(base) >= 0; }
  function view(raw, record) {
    var current = owner(raw.description);
    var device = Object.assign({}, raw, {
      deviceId: String(raw.id), ownerEmail: record ? record.ownerEmail : current,
      base: record ? record.base : raw.base || '', version: record ? record.version : 0,
      responsibilityStatus: record ? record.status : current ? 'assigned' : 'unassigned',
      assignedAt: record ? record.updatedAt : null,
      mdmOwnerEmail: current, syncStatus: 'confirmed'
    });
    delete device.description;
    delete device.oldNumber;
    device.ownerName=nameFromEmail(device.ownerEmail);
    device.nameSyncPending=!!raw.oldNumber;
    device.needsNameUpdate=!!device.ownerName&&![device.ownerName.toLowerCase(),(device.ownerName+' - '+raw.id).toLowerCase()].includes(String(raw.number||'').toLowerCase());
    if (record && record.ownerEmail !== current) device.syncStatus = 'conflict';
    if (record && record.serial && raw.serial && record.serial !== raw.serial) device.syncStatus = 'hardware_changed';
    // A changed owner or reused MDM registration cannot disclose a different
    // team's current coordinates through an old responsibility record.
    if (device.syncStatus !== 'confirmed') { device.lat = null; device.lon = null; device.locTs = null; device.locFonte = ''; }
    return device;
  }
  function create(ports) {
    function list(actor) {
      var records = ports.repository.records();
      return ports.gateway.list().map(function (raw) { return view(raw, records[String(raw.id)]); })
        .filter(function (device) { return canSee(actor, device.base); });
    }
    function scopeDevice(actor, id, readOnly) {
      if (!/^\d+$/.test(String(id))) fail('INVALID_DEVICE', 'Identificação do aparelho inválida.');
      var raw = ports.gateway.get(String(id));
      if (!raw) fail('NOT_FOUND', 'Aparelho não encontrado no Headwind.');
      var record = ports.repository.record(String(id));
      var device = view(raw, record);
      if (!(readOnly ? canView : canSee)(actor, device.base)) fail('FORBIDDEN', 'Este aparelho não pertence à sua equipe.');
      return { raw: raw, record: record, device: device };
    }
    // Leitura de celular de outra base (o "IAgo, me ajuda"): nunca serve para alterar.
    function viewDevice(actor, id) { return scopeDevice(actor, id, true); }
    function history(actor, id) {
      scopeDevice(actor, id);
      return ports.repository.history(String(id));
    }
    function transfer(actor, input, recovery) {
      if (!/^[A-Za-z0-9_-]{16,80}$/.test(String(input.operationId || ''))) fail('INVALID_OPERATION', 'Atualize a tela e tente novamente.');
      var request = {
        deviceId: String(input.deviceId), expectedVersion: Number(input.expectedVersion),
        expectedOwnerEmail: email(input.expectedOwnerEmail), expectedSerial: String(input.expectedSerial || ''),
        kind: String(input.kind || ''), toEmail: email(input.toEmail), toBase: String(input.toBase || ''),
        reason: String(input.reason || '').trim(), receiptConfirmed: input.receiptConfirmed === true
      };
      if (['assign', 'return', 'release', 'syncName'].indexOf(request.kind) < 0) fail('INVALID_ACTION', 'Selecione uma operação válida.');
      if (request.reason.length < 3 || request.reason.length > 500) fail('INVALID_REASON', 'Informe o motivo da alteração (3 a 500 caracteres).');
      if (!['return','syncName'].includes(request.kind) && !request.receiptConfirmed) fail('RECEIPT_REQUIRED', 'Confirme a entrega ou a devolução física do celular.');
      if (request.kind === 'assign' && !/^[^\s@]+@vammo\.com$/.test(request.toEmail)) fail('INVALID_RECIPIENT', 'Selecione o colaborador que recebeu o celular.');
      if (request.kind === 'release') request.toEmail = '';
      var hash = ports.hash(JSON.stringify({ actor: actor.sub, request: request }));
      return ports.repository.lock(function () {
        var existing = ports.repository.operation(input.operationId);
        if (existing && !recovery && (existing.hash !== hash || existing.actorSub !== actor.sub)) fail('OPERATION_CONFLICT', 'Esta confirmação já foi usada para outra alteração. Atualize a lista.');
        if (existing && existing.state === 'confirmed') return { confirmed: true, operation: existing, device: existing.result };
        if (existing && existing.state === 'failed') {
          if (recovery && ports.retryFailed && ports.retryFailed(existing)) { existing.state='pending'; ports.repository.saveOperation(existing); }
          else fail(existing.errorCode || 'TRANSFER_FAILED', existing.error || 'A alteração não foi concluída. Atualize a lista antes de tentar novamente.');
        }
        var current = scopeDevice(actor, request.deviceId);
        var raw = current.raw, device = current.device;
        if (ports.guardTransfer) ports.guardTransfer(request.deviceId);
        var blocked = ports.repository.pendingForDevice(request.deviceId);
        if (blocked && blocked.id !== input.operationId) fail('TRANSFER_PENDING', 'Há uma alteração em conferência neste aparelho. Confirme a alteração pendente antes de iniciar outra.');
        if (!existing) {
          if (!Number.isInteger(request.expectedVersion) || device.version !== request.expectedVersion || device.ownerEmail !== request.expectedOwnerEmail) fail('STALE_DEVICE', 'O responsável mudou desde que você abriu a tela. Atualize a lista.');
          if (device.syncStatus === 'hardware_changed' || request.expectedSerial !== String(raw.serial || '')) fail('HARDWARE_CHANGED', 'O serial deste cadastro mudou. Confira o aparelho com a gestão central antes de transferir.');
          if(request.kind==='syncName'){
            if(!device.ownerEmail||device.syncStatus!=='confirmed')fail('NAME_REQUIRES_OWNER','Confira o responsável atual antes de atualizar o nome pelo e-mail.');
            request.toEmail=device.ownerEmail;request.toBase=device.base;
            if(!ports.gateway.rename)fail('MDM_UNSUPPORTED','A atualização de nome ainda não está disponível nesta integração.');
          // O aparelho precisa ser da equipe de quem altera (scopeDevice acima); o destino pode ser outra base:
          // o líder dono transfere o celular que passou a ser usado lá (30/12/2026, pedido via Slack).
          }else if (ports.bases.indexOf(request.toBase) < 0) fail('FORBIDDEN', 'Você não pode atribuir celulares a esta equipe.');
          if (request.kind === 'assign') {
            var person = ports.directory().find(function (p) { return email(p.email) === request.toEmail && p.active !== false; });
            if (!person) fail('INVALID_RECIPIENT', 'O colaborador não está no cadastro autorizado. Atualize o cadastro antes de transferir.');
            if (person.base && person.base !== request.toBase) fail('RECIPIENT_TEAM_MISMATCH', 'O colaborador está cadastrado em outra base. Confira a equipe antes de transferir.');
          }
          if (request.kind === 'return') request.toEmail = device.ownerEmail;
          if (request.kind === 'return' && !device.ownerEmail) fail('INVALID_ACTION', 'Este aparelho não tem responsável para solicitar a devolução.');
          var status = request.kind === 'syncName' ? device.responsibilityStatus : request.kind === 'return' ? 'awaiting_return' : request.kind === 'release' ? 'available' : 'assigned';
          var rename=null;
          if(ports.gateway.rename){
            if(['assign','syncName'].includes(request.kind))rename=numberFor(raw,request.toEmail,ports.gateway.list());
            // Return received: stock name of the base. A rename still waiting for the phone to sync
            // never blocks the physical return; the name then changes at the next delivery.
            else if(request.kind==='release'&&!raw.oldNumber&&!isStockName(raw.number,request.toBase))rename=reserveName(request.toBase,ports.gateway.list());
          }
          var automaticName=rename!==null,numberAfter=automaticName?rename:raw.number;
          if (device.ownerEmail === request.toEmail && device.base === request.toBase && device.responsibilityStatus === status && device.syncStatus === 'confirmed' && numberAfter===raw.number) fail('NO_CHANGE', 'O aparelho já está com este responsável, nome e situação.');
          existing = {
            id: input.operationId, hash: hash, actorSub: actor.sub, actorEmail: actor.email,
            deviceId: request.deviceId, deviceNumber: raw.number, serial: raw.serial || '',
            fromEmail: device.ownerEmail, fromBase: device.base, toEmail: request.toEmail, toBase: request.toBase,
            previousVersion: device.version, status: status, kind: request.kind, reason: request.reason,
            numberBefore:raw.number,numberAfter:numberAfter,automaticName:automaticName,previousAssignedAt:current.record&&current.record.updatedAt||null,
            descriptionBefore: String(raw.description || ''), descriptionAfter: ['return','syncName'].includes(request.kind) ? String(raw.description || '') : descriptionFor(raw.description, request.toEmail),
            createdAt: ports.now(), state: 'pending', originalRequest: Object.assign({}, request)
          };
          // Journal precedes every external write. Retrying the same ID reconciles it.
          ports.repository.saveOperation(existing);
        }
        try {
          if (existing.serial && raw.serial && existing.serial !== raw.serial) fail('HARDWARE_CHANGED', 'O serial mudou durante a conferência. A alteração precisa de revisão.');
          if (String(raw.description || '') !== existing.descriptionAfter) {
            if (String(raw.description || '') !== existing.descriptionBefore) fail('MDM_CONFLICT', 'O cadastro foi alterado diretamente no Headwind. Atualize a lista e confira o responsável.');
            if (!['return','syncName'].includes(existing.kind)) ports.gateway.setDescription(existing.deviceId, existing.descriptionAfter);
          }
          if(existing.automaticName){
            var beforeRename=ports.gateway.get(existing.deviceId);
            if(!beforeRename||existing.serial&&existing.serial!==String(beforeRename.serial||'')||String(beforeRename.description||'')!==existing.descriptionAfter)fail('MDM_CONFLICT','O aparelho ou o responsável mudou antes de atualizar o nome. Confira o cadastro.');
            if(beforeRename.number!==existing.numberAfter)ports.gateway.rename(existing.deviceId,existing.numberAfter,{numberBefore:existing.numberBefore,serial:existing.serial,description:existing.descriptionAfter});
          }
          var confirmed = ports.gateway.get(existing.deviceId);
          if (confirmed && existing.serial && existing.serial !== String(confirmed.serial || '')) fail('HARDWARE_CHANGED', 'O serial mudou durante a confirmação. Confira o aparelho antes de concluir a transferência.');
          if (!confirmed || String(confirmed.description || '') !== existing.descriptionAfter) fail('PENDING_CONFIRMATION', 'O Headwind ainda não confirmou. A alteração está guardada; toque em Conferir atualização sem repetir a entrega.');
          if(existing.automaticName&&confirmed.number!==existing.numberAfter)fail('PENDING_CONFIRMATION','O Headwind ainda não confirmou o novo nome. Confira a mesma atualização antes de repetir.');
          if(existing.automaticName&&ports.gateway.confirmNumber)ports.gateway.confirmNumber(existing.numberBefore,existing.numberAfter);
          var record = {
            deviceId: existing.deviceId, serial: existing.serial, ownerEmail: existing.toEmail,
            base: existing.toBase, status: existing.status, version: existing.previousVersion + 1,
            updatedAt: existing.kind==='syncName'&&existing.previousAssignedAt||ports.now(), updatedBy: actor.email, operationId: existing.id
          };
          ports.repository.saveRecord(record);
          existing.state = 'confirmed'; existing.confirmedAt = ports.now(); existing.confirmedBy = actor.email; existing.result = view(confirmed, record);
          ports.repository.saveOperation(existing);
          ports.gateway.invalidate();
          return { confirmed: true, operation: existing, device: existing.result };
        } catch (error) {
          // A timeout can occur after Headwind accepted the change. Keep the journal.
          existing.errorCode = error.code || 'PENDING_CONFIRMATION';
          existing.error = error.message || 'Não foi possível confirmar a alteração.';
          if (['MDM_PERMISSION_DENIED', 'MDM_UNSUPPORTED', 'MDM_CONFLICT', 'HARDWARE_CHANGED'].indexOf(error.code) >= 0) existing.state = 'failed';
          ports.repository.saveOperation(existing);
          if (existing.state !== 'failed') fail('PENDING_CONFIRMATION', 'A alteração está guardada, mas o Headwind ainda não confirmou. Use Conferir atualização.');
          throw error;
        }
      });
    }
    function reconcile(actor, operationId) {
      var operation = ports.repository.operation(operationId);
      if (!operation || !operation.originalRequest) fail('NOT_FOUND', 'Alteração pendente não encontrada.');
      if (!actor.central && operation.actorSub !== actor.sub) fail('FORBIDDEN', 'A conferência deve ser feita por quem iniciou a alteração ou pela gestão central.');
      scopeDevice(actor, operation.deviceId);
      return transfer(actor, Object.assign({}, operation.originalRequest, { operationId: operationId }), true);
    }
    return { list: list, history: history, transfer: transfer, reconcile: reconcile, scopeDevice: scopeDevice, viewDevice: viewDevice };
  }
  return { create: create, owner: owner, canSee: canSee, canView: canView, view: view, fail: fail, nameFromEmail:nameFromEmail,numberFor:numberFor,reserveName:reserveName,isStockName:isStockName,
    approverRole: approverRole, approverEntry: approverEntry, approvalScope: approvalScope, canApprove: canApprove };
})();
