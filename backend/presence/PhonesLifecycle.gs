/* Physical inventory survives MDM re-enrolment. One append-only journal commits
 * each local transition; external responsibility changes reuse their receipts. */
var PhonesLifecycle = (function () {
  var defects = ['screen','battery','connector','no_power','liquid','housing','other'];
  function fail(code, text) { PhonesDomain.fail(code, text); }
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  function norm(value) { return String(value || '').trim().toUpperCase(); }
  function visible(actor, asset) { return PhonesDomain.canSee(actor, asset.base); }
  function central(actor) { if (!actor.central) fail('FORBIDDEN', 'Esta etapa precisa ser confirmada pela gestão central.'); }
  function physical(cmd) { if (cmd.physicalConfirmed !== true) fail('PHYSICAL_CONFIRMATION', 'Confirme a conferência física do aparelho desta etapa.'); }
  function note(value) { value = String(value || '').trim(); if (value.length < 3 || value.length > 500) fail('INVALID_REASON', 'Descreva o ocorrido ou o serviço realizado (3 a 500 caracteres).'); return value; }
  function optionalNote(value) { value = String(value || '').trim(); if (value.length > 500) fail('INVALID_REASON', 'Use no máximo 500 caracteres na observação.'); return value; }
  // Cases opened before the approval step existed carry no approval field and stay approved.
  function awaitingApproval(incident) { return !!incident && incident.approval === 'pending'; }
  function empty() { return {assets:{},cases:{},operations:{}}; }
  function fold(entries) {
    var state = empty();
    entries.forEach(function (event) {
      if (!event || event.schema !== 1 || !event.id || !['pending','confirmed'].includes(event.phase) || !Array.isArray(event.assets) || !Array.isArray(event.cases) || !Array.isArray(event.transfers) || !Array.isArray(event.deviceIds) || state.operations[event.id] && state.operations[event.id].fingerprint!==event.fingerprint) fail('INVALID_LIFECYCLE_JOURNAL', 'O histórico físico precisa de conferência. Nenhum aparelho foi alterado.');
      state.operations[event.id] = event;
      if (event.phase === 'confirmed') {
        event.assets.forEach(function (asset) { state.assets[asset.id] = asset; });
        event.cases.forEach(function (incident) { state.cases[incident.id] = incident; });
      }
    });
    return state;
  }
  function assetFor(state, deviceId) { return Object.keys(state.assets).map(function (id) { return state.assets[id]; }).find(function (asset) { return asset.deviceIds.includes(String(deviceId)); }); }
  function pendingFor(state, deviceId, assetId) { return Object.keys(state.operations).map(function (id) { return state.operations[id]; }).find(function (op) { return op.phase === 'pending' && (op.deviceIds.includes(String(deviceId)) || op.assets.some(function (asset) { return asset.id === assetId; })); }); }
  function guard(state, deviceId, permittedId) {
    var asset = assetFor(state, deviceId), pending = pendingFor(state, deviceId, asset && asset.id);
    if (pending && pending.id !== permittedId) fail('LIFECYCLE_PENDING', 'Há uma etapa de avaria ou substituição em conferência. Abra Avaria e conserto para retomá-la.');
    if (asset && (asset.deviceId !== String(deviceId) || asset.status !== 'normal') && (!permittedId || !pending || pending.id !== permittedId)) fail('DEVICE_UNAVAILABLE', 'Este aparelho está reservado, avariado, recolhido ou em conserto. Use Avaria e conserto.');
  }
  function create(ports) {
    function allDevices() { return ports.devices(); }
    function load() { return ports.store.load(); }
    function fresh(actor, deviceId) { if(ports.transferPending(String(deviceId)))fail('TRANSFER_PENDING','Confira primeiro a alteração de responsável pendente neste aparelho.');return ports.fresh(actor, String(deviceId)); }
    function identity(state, device, base) {
      var known = assetFor(state, device.deviceId);
      if (known) {
        if (known.deviceId !== device.deviceId) fail('OLD_REGISTRATION', 'Este cadastro já foi substituído. Use o cadastro atual do patrimônio.');
        if (known.serial && device.serial && norm(known.serial) !== norm(device.serial) || known.imei && device.imei && norm(known.imei) !== norm(device.imei)) fail('HARDWARE_CHANGED', 'A identificação física mudou. Confira o serial e o IMEI antes de continuar.');
        return copy(known);
      }
      var duplicate = Object.keys(state.assets).some(function (id) { var asset=state.assets[id];return device.serial && norm(asset.serial) === norm(device.serial) || device.imei && norm(asset.imei) === norm(device.imei); });
      if (duplicate) fail('HARDWARE_ALREADY_TRACKED', 'Este aparelho físico já tem histórico. Associe o cadastro pelo retorno de conserto, sem criar outro patrimônio.');
      return {id:'CEL-'+ports.hash('device|'+device.deviceId).slice(0,10).toUpperCase(),deviceId:device.deviceId,deviceIds:[device.deviceId],number:device.number,serial:device.serial||'',imei:device.imei||'',model:device.model||'',base:base||device.base,status:'normal',custody:device.ownerEmail?'employee':'base',version:0};
    }
    function validateDevice(cmd, device) {
      if (device.syncStatus !== 'confirmed') fail('DEVICE_REQUIRES_REVIEW', 'Confira a divergência do cadastro antes de registrar esta etapa.');
      if (Number(cmd.expectedDeviceVersion) !== device.version || String(cmd.expectedSerial || '') !== String(device.serial || '') || String(cmd.expectedOwnerEmail || '') !== String(device.ownerEmail || '')) fail('STALE_DEVICE', 'O aparelho ou o responsável mudou. Atualize a lista antes de continuar.');
    }
    function transferRequest(device, kind, email, base, reason, id) {
      return {operationId:id,deviceId:device.deviceId,expectedVersion:device.version,expectedOwnerEmail:device.ownerEmail||'',expectedSerial:device.serial||'',kind:kind,toEmail:email||'',toBase:base,reason:reason,receiptConfirmed:true};
    }
    function prepare(state, actor, cmd) {
      var at=ports.now(), assets=[], cases=[], transfers=[], asset, incident, selected;
      if (cmd.kind === 'report') {
        selected=fresh(actor,cmd.deviceId);validateDevice(cmd,selected);
        var base=selected.base||String(cmd.base||'');
        if (!ports.bases.includes(base)||!PhonesDomain.canSee(actor,base)) fail('INVALID_BASE','Confirme a base de origem do aparelho.');
        asset=identity(state,selected,base);guard(state,selected.deviceId);
        if (asset.status!=='normal') fail('INVALID_STATE','Este aparelho já tem uma avaria ou reserva em andamento.');
        if (!defects.includes(cmd.defect)) fail('INVALID_DEFECT','Selecione o defeito encontrado.');
        var description=note(cmd.note);
        incident={id:'AV-'+cmd.operationId,assetId:asset.id,base:base,originOwner:selected.ownerEmail||'',defect:cmd.defect,note:description,reportedAt:at,reportedBy:actor.email,status:'open',replacementId:'',replacementStatus:'none',approval:'pending'};
        // A base coordinator or manager reporting the damage approves it in the same step.
        if(PhonesDomain.canApprove(actor,base)){incident.approval='approved';incident.approvedAt=at;incident.approvedBy=actor.email;incident.approvalNote='Aprovada no registro.';}
        asset.base=base;asset.status='damaged';asset.caseId=incident.id;asset.custody=selected.ownerEmail?'employee':'base';asset.lastOwner=selected.ownerEmail||'';
      } else if (cmd.kind === 'collect') {
        // Offboarding: the base leader (or central management) takes the phone back from a person who left.
        selected=fresh(actor,cmd.deviceId);validateDevice(cmd,selected);
        var collectBase=selected.base;
        if (!selected.ownerEmail) fail('INVALID_STATE','Este aparelho não está com nenhum colaborador.');
        if (!ports.bases.includes(collectBase)||!PhonesDomain.canSee(actor,collectBase)) fail('INVALID_BASE','Este aparelho não pertence à sua base.');
        asset=identity(state,selected,collectBase);guard(state,selected.deviceId);
        if (asset.status!=='normal') fail('INVALID_STATE','Este aparelho já tem uma avaria, reserva ou recolhimento em andamento.');
        physical(cmd);
        var terminatedAt=ports.terminated?String(ports.terminated(selected.ownerEmail)||''):'';
        // Without the register confirming the dismissal, the leader must say why.
        var collectNote=terminatedAt?optionalNote(cmd.note):note(cmd.note);
        incident={id:'DS-'+cmd.operationId,type:'offboarding',assetId:asset.id,base:collectBase,originOwner:selected.ownerEmail,terminatedAt:terminatedAt,source:terminatedAt?'register':'manual',note:collectNote||'Colaborador desligado em '+terminatedAt+' (cadastro da manutenção).',reportedAt:at,reportedBy:actor.email,status:'open',replacementId:'',replacementStatus:'none'};
        if(actor.central){incident.receivedAt=at;incident.receivedBy=actor.email;}
        transfers.push(transferRequest(selected,'release','',collectBase,('Recolhido por desligamento: '+incident.note).slice(0,500),'life-'+cmd.operationId+'-0'));
        asset.base=collectBase;asset.status='offboarding';asset.caseId=incident.id;asset.custody=actor.central?'central':'base';asset.lastOwner=selected.ownerEmail;
      } else {
        asset=state.assets[String(cmd.assetId||'')];
        if (!asset || !visible(actor,asset)) fail('NOT_FOUND','Patrimônio fora do seu acesso.');
        asset=copy(asset);
        if (asset.version!==cmd.expectedVersion) fail('STALE_ASSET','Esta etapa mudou. Atualize o aparelho antes de continuar.');
        if (pendingFor(state,asset.deviceId,asset.id)) fail('LIFECYCLE_PENDING','Confira primeiro a etapa pendente deste aparelho.');
        incident=state.cases[asset.caseId];if(!incident)fail('INVALID_STATE','Nenhuma ocorrência disponível para esta etapa.');incident=copy(incident);
        if (cmd.kind === 'approve' || cmd.kind === 'reject') {
          if(!PhonesDomain.canApprove(actor,incident.base))fail('FORBIDDEN','A avaria precisa ser aprovada pelo coordenador da base ou pela gerência.');
          if(asset.status!=='damaged'||incident.status!=='open'||!awaitingApproval(incident))fail('INVALID_STATE','Esta avaria não está aguardando aprovação.');
          if(cmd.kind==='approve'){incident.approval='approved';incident.approvedAt=at;incident.approvedBy=actor.email;incident.approvalNote=optionalNote(cmd.note);}
          else{incident.approval='rejected';incident.status='rejected';incident.rejectedAt=at;incident.rejectedBy=actor.email;incident.rejectReason=note(cmd.note);incident.closedAt=at;asset.status='normal';}
        } else {
        central(actor);
        if(awaitingApproval(incident))fail('APPROVAL_REQUIRED','Aguarde a aprovação do coordenador da base ou da gerência antes desta etapa.');
        if (cmd.kind === 'receive') {
          var receivable=asset.status==='damaged'||asset.status==='offboarding'&&incident.type==='offboarding';
          physical(cmd);if(!receivable||incident.receivedAt)fail('INVALID_STATE','O recebimento deste aparelho já foi registrado ou não está disponível.');
          var present=allDevices().find(function(device){return device.deviceId===asset.deviceId;});
          if(present){selected=fresh(actor,asset.deviceId);identity(state,selected,asset.base);if(selected.syncStatus!=='confirmed')fail('DEVICE_REQUIRES_REVIEW','Confira a divergência do cadastro antes do recebimento.');
            if(selected.ownerEmail)transfers.push(transferRequest(selected,'release','',asset.base,'Recebimento por avaria: '+incident.note,'life-'+cmd.operationId+'-0'));
          }
          asset.custody='central';incident.receivedAt=at;incident.receivedBy=actor.email;
        } else if (cmd.kind === 'reserve') {
          physical(cmd);if(incident.type==='offboarding')fail('INVALID_STATE','Recolhimento por desligamento não tem substituto. Entregue um celular disponível pela troca de responsável.');
          if(!incident.receivedAt||incident.replacementStatus!=='none'||incident.status!=='open')fail('INVALID_STATE','Receba o avariado e confira se já há substituto antes de reservar.');
          selected=fresh(actor,cmd.replacementDeviceId);validateDevice({expectedDeviceVersion:cmd.replacementVersion,expectedSerial:cmd.replacementSerial,expectedOwnerEmail:''},selected);
          if(selected.ownerEmail||selected.deviceId===asset.deviceId)fail('INVALID_REPLACEMENT','Escolha outro aparelho sem responsável e confirme sua custódia física.');
          guard(state,selected.deviceId);
          if(ports.transferPending(selected.deviceId))fail('TRANSFER_PENDING','O substituto tem uma alteração de responsável pendente.');
          var replacement=identity(state,selected,incident.base);
          if(replacement.status!=='normal')fail('INVALID_REPLACEMENT','Este aparelho não está disponível para reserva.');
          var person=ports.people().find(function(p){return p.active!==false&&p.email===String(cmd.toEmail||'').toLowerCase();});
          if(!person||person.base&&person.base!==incident.base)fail('INVALID_RECIPIENT','Selecione um colaborador ativo da base da avaria.');
          replacement.status='reserved';replacement.custody='central';replacement.reservedCaseId=incident.id;replacement.base=incident.base;replacement.version++;assets.push(replacement);
          incident.replacementId=replacement.id;incident.replacementStatus='reserved';incident.toEmail=person.email;incident.reservedAt=at;
        } else if (cmd.kind === 'deliverReplacement') {
          physical(cmd);if(incident.replacementStatus!=='reserved')fail('INVALID_STATE','Reserve primeiro o aparelho substituto.');
          var replacement=copy(state.assets[incident.replacementId]);
          if(!replacement||replacement.version!==cmd.replacementAssetVersion||replacement.reservedCaseId!==incident.id||pendingFor(state,replacement.deviceId,replacement.id))fail('STALE_ASSET','A reserva do substituto mudou. Atualize antes de entregar.');
          selected=fresh(actor,replacement.deviceId);identity(state,selected,incident.base);
          if(selected.ownerEmail||selected.syncStatus!=='confirmed')fail('INVALID_REPLACEMENT','O substituto já tem responsável ou precisa de conferência no Headwind.');
          transfers.push(transferRequest(selected,'assign',incident.toEmail,incident.base,'Substituição por avaria '+incident.id,'life-'+cmd.operationId+'-0'));
          replacement.status='normal';replacement.custody='employee';replacement.reservedCaseId='';replacement.replacesAssetId=asset.id;replacement.version++;assets.push(replacement);
          incident.replacementStatus='delivered';incident.deliveredAt=at;incident.deliveredBy=actor.email;
        } else if (cmd.kind === 'cancelReservation') {
          if(incident.replacementStatus!=='reserved')fail('INVALID_STATE','Não há reserva pendente para cancelar.');
          var replacement=copy(state.assets[incident.replacementId]);
          if(pendingFor(state,replacement.deviceId,replacement.id))fail('LIFECYCLE_PENDING','Confira a entrega pendente antes de cancelar.');
          incident.cancelReason=note(cmd.note);replacement.status='normal';replacement.custody='central';replacement.reservedCaseId='';replacement.version++;assets.push(replacement);incident.replacementStatus='none';incident.replacementId='';
        } else if (cmd.kind === 'sendRepair') {
          physical(cmd);if(!incident.receivedAt||!['damaged','configuring','offboarding'].includes(asset.status))fail('INVALID_STATE','Receba o aparelho na gestão central antes de enviar ao conserto.');
          incident.provider=note(cmd.provider);incident.repairNote=note(cmd.note);incident.sentAt=at;asset.status='repair';asset.custody='repair';
        } else if (cmd.kind === 'receiveRepair') {
          physical(cmd);if(asset.status!=='repair')fail('INVALID_STATE','Este aparelho não está em conserto.');
          incident.service=note(cmd.note);incident.formatted=cmd.formatted===true;incident.returnedAt=at;asset.status='configuring';asset.custody='central';
        } else if (cmd.kind === 'release') {
          physical(cmd);if(asset.status!=='configuring'||cmd.testsConfirmed!==true)fail('TESTS_REQUIRED','Receba o conserto e confirme a configuração e os testes antes de liberar.');
          if(incident.replacementStatus==='reserved')fail('RESERVATION_OPEN','Entregue ou cancele a reserva do substituto antes de encerrar a avaria.');
          selected=fresh(actor,cmd.currentDeviceId||asset.deviceId);
          if(selected.ownerEmail||selected.syncStatus!=='confirmed')fail('DEVICE_REQUIRES_REVIEW','O cadastro de retorno precisa estar sem responsável e sem divergências.');
          var occupied=assetFor(state,selected.deviceId);if(occupied&&occupied.id!==asset.id)fail('HARDWARE_ALREADY_TRACKED','O cadastro escolhido já pertence a outro patrimônio.');
          var serialMatch=asset.serial&&selected.serial&&norm(asset.serial)===norm(selected.serial),imeiMatch=asset.imei&&selected.imei&&norm(asset.imei)===norm(selected.imei);
          if(asset.serial&&selected.serial&&!serialMatch||asset.imei&&selected.imei&&!imeiMatch)fail('HARDWARE_CHANGED','Serial ou IMEI divergem do aparelho avariado. Não é possível sobrepor o patrimônio.');
          if(!serialMatch&&!imeiMatch&&String(cmd.confirmAssetTag||'').trim()!==asset.id)fail('IDENTITY_CONFIRMATION','Sem serial/IMEI comparáveis: confira a etiqueta física e digite o patrimônio indicado.');
          if(selected.responsibilityStatus!=='available'||selected.base!==asset.base)transfers.push(transferRequest(selected,'release','',asset.base,'Retorno de conserto conferido: '+incident.id,'life-'+cmd.operationId+'-0'));
          if(!asset.deviceIds.includes(selected.deviceId))asset.deviceIds.push(selected.deviceId);
          asset.deviceId=selected.deviceId;asset.number=selected.number;asset.serial=asset.serial||selected.serial||'';asset.imei=asset.imei||selected.imei||'';asset.status='normal';asset.custody='central';
          incident.status='closed';incident.closedAt=at;incident.testNote=note(cmd.note);incident.closedBy=actor.email;
        } else if (cmd.kind === 'retire') {
          physical(cmd);if(!incident.receivedAt||!['damaged','configuring','offboarding'].includes(asset.status)||incident.replacementStatus==='reserved')fail('INVALID_STATE','Receba o aparelho e confira a reserva antes da baixa definitiva.');
          incident.retireReason=note(cmd.note);incident.status='retired';incident.closedAt=at;asset.status='retired';asset.custody='retired';
        } else if (cmd.kind === 'wipe') {
          // The factory reset is done by hand; the remote wipe is not available in this Headwind.
          physical(cmd);if(incident.type!=='offboarding'||asset.status!=='offboarding'||!incident.receivedAt)fail('INVALID_STATE','Receba na gestão central o aparelho recolhido antes de zerar.');
          if(cmd.accountChecked!==true)fail('ACCOUNT_CHECK','Confirme que não havia conta Google no aparelho antes do reset.');
          incident.wipedAt=at;incident.wipedBy=actor.email;incident.wipeNote=optionalNote(cmd.note);asset.status='configuring';asset.custody='central';
        } else if (cmd.kind === 'cancelOffboarding') {
          if(incident.type!=='offboarding'||asset.status!=='offboarding')fail('INVALID_STATE','Não há recolhimento por desligamento para cancelar.');
          incident.cancelReason=note(cmd.note);incident.status='canceled';incident.closedAt=at;incident.closedBy=actor.email;asset.status='normal';asset.custody=incident.receivedAt?'central':'base';
        } else fail('INVALID_ACTION','Etapa de avaria desconhecida.');
        }
      }
      asset.version++;asset.updatedAt=at;asset.updatedBy=actor.email;assets.push(asset);cases.push(incident);
      return {schema:1,id:cmd.operationId,actorSub:actor.sub,actorEmail:actor.email,at:at,kind:cmd.kind,phase:transfers.length?'pending':'confirmed',assets:assets,cases:cases,transfers:transfers,deviceIds:assets.map(function(a){return a.deviceId;}),photo:cmd.kind==='report'?String(cmd.photo||''):''};
    }
    function execute(actor, cmd, recovery) {
      if(!/^[A-Za-z0-9_-]{16,60}$/.test(String(cmd.operationId||'')))fail('INVALID_OPERATION','Atualize a tela e tente novamente.');
      return ports.lock(function(){
        ports.store.refresh();var state=load(),existing=state.operations[cmd.operationId];
        var fingerprint=ports.hash(JSON.stringify({actor:actor.sub,command:cmd}));
        if(existing){
          if(!actor.central&&existing.actorSub!==actor.sub)fail('FORBIDDEN','Somente o autor ou a gestão central pode conferir esta etapa.');
          if(!recovery&&(existing.fingerprint!==fingerprint||existing.actorSub!==actor.sub))fail('OPERATION_CONFLICT','Esta confirmação já foi usada com outros dados. Atualize a tela.');
          if(!existing.assets.every(function(a){return visible(actor,a);}))fail('FORBIDDEN','Etapa fora da sua base.');
          if(existing.phase==='confirmed')return {confirmed:true,replayed:true,operationId:existing.id};
        } else {
          if(recovery)fail('NOT_FOUND','Esta etapa não chegou ao servidor. Atualize e confira o estado antes de confirmar novamente.');
          var blocked=cmd.deviceId&&pendingFor(state,cmd.deviceId);if(blocked)fail('LIFECYCLE_PENDING','Confira a etapa pendente antes de registrar outra avaria.');
          if(cmd.photo&&(!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(cmd.photo)||cmd.photo.length>28000))fail('INVALID_PHOTO','Use uma foto JPEG menor para registrar a avaria.');
          existing=prepare(state,actor,cmd);existing.fingerprint=fingerprint;
          // The pending journal locks both physical assets before any MDM write.
          ports.store.append(existing);ports.store.refresh();
        }
        if(existing.phase==='pending'){
          existing.transfers.forEach(function(input){var result=ports.transfer(actor,input,existing.id);if(result&&result.device)existing.assets.forEach(function(asset){if(asset.deviceId===result.device.deviceId)asset.number=result.device.number;});});
          var confirmed=copy(existing);confirmed.phase='confirmed';confirmed.confirmedAt=ports.now();confirmed.confirmedBy=actor.email;ports.store.append(confirmed);ports.store.refresh();
        }
        return {confirmed:true,operationId:existing.id};
      });
    }
    function reconcile(actor,id){var state=load(),op=state.operations[id];if(!op)fail('NOT_FOUND','Etapa não encontrada. Atualize a lista para conferir o estado atual.');return execute(actor,{operationId:id},true);}
    function decorate(actor, devices) {
      var state=load(),byId={},seen={};devices.forEach(function(device){byId[device.deviceId]=device;});
      var out=devices.filter(function(device){var asset=assetFor(state,device.deviceId);return !asset||asset.deviceId===device.deviceId;}).map(function(device){
        var asset=assetFor(state,device.deviceId),pending=pendingFor(state,device.deviceId,asset&&asset.id);if(asset)seen[asset.id]=true;
        var candidate=!asset&&Object.keys(state.assets).map(function(id){return state.assets[id];}).find(function(known){return device.serial&&norm(known.serial)===norm(device.serial)||device.imei&&norm(known.imei)===norm(device.imei);});
        return Object.assign({},device,{base:asset&&asset.status!=='normal'?asset.base:device.base||asset&&asset.base||candidate&&visible(actor,candidate)&&candidate.base||'',registrationCandidateFor:candidate?(visible(actor,candidate)?candidate.id:'review'):'',lifecycle:asset?publicAsset(asset,state,actor,device.base):null,lifecyclePending:pending?{id:pending.id,kind:pending.kind,canReconcile:actor.central||pending.actorSub===actor.sub}:null});
      });
      Object.keys(state.assets).forEach(function(id){var asset=state.assets[id];if(seen[id]||!visible(actor,asset))return;
        var pending=pendingFor(state,asset.deviceId,asset.id);out.push({deviceId:asset.deviceId,number:asset.number,serial:asset.serial,imei:asset.imei,base:asset.base,ownerEmail:asset.status==='damaged'&&asset.custody==='employee'?asset.lastOwner:'',version:0,responsibilityStatus:'unassigned',syncStatus:'missing_registration',online:false,lat:null,lon:null,lastUpdate:0,lifecycle:publicAsset(asset,state,actor),lifecyclePending:pending?{id:pending.id,kind:pending.kind,canReconcile:actor.central||pending.actorSub===actor.sub}:null,missingRegistration:true});
      });
      // Lifecycle custody has priority over the online status or an old MDM owner.
      out.forEach(function(device){var a=device.lifecycle;if(device.registrationCandidateFor||a&&a.status!=='normal'){device.lat=null;device.lon=null;device.locTs=null;device.lifecycleUnavailable=true;}if(a&&a.status==='normal'){if(device.ownerEmail)a.custody='employee';else if(a.custody==='employee')a.custody='base';if(a.custody==='central'&&!device.ownerEmail&&!device.missingRegistration)device.responsibilityStatus='available';}});
      return out.filter(function(device){return PhonesDomain.canSee(actor,device.base);});
    }
    function publicAsset(asset,state,actor,currentBase){var result=copy(asset),incident=state.cases[asset.reservedCaseId||asset.caseId];if(actor&&!visible(actor,asset))delete result.lastOwner;if(asset.status==='normal'&&currentBase&&(!actor||PhonesDomain.canSee(actor,currentBase)))result.base=currentBase;result.incident=incident&&(!actor||PhonesDomain.canSee(actor,incident.base))?copy(incident):null;return result;}
    function detail(actor,id){
      var state=load(),asset=state.assets[id],current=asset&&asset.status==='normal'&&allDevices().find(function(device){return device.deviceId===asset.deviceId;});if(!asset||!visible(actor,asset)&&!(current&&PhonesDomain.canSee(actor,current.base)))fail('NOT_FOUND','Patrimônio fora do seu acesso.');
      var incidents=Object.keys(state.cases).map(function(k){return state.cases[k];}).filter(function(c){return c.assetId===id&&PhonesDomain.canSee(actor,c.base);});
      var events=Object.keys(state.operations).map(function(k){return state.operations[k];}).filter(function(e){return e.assets.some(function(a){return a.id===id;})&&e.assets.every(function(a){return visible(actor,a);});}).map(function(e){return {id:e.id,kind:e.kind,at:e.at,actorEmail:e.actorEmail,phase:e.phase,photo:e.photo||'',incident:e.cases[0]};});
      return {asset:publicAsset(asset,state,actor,current&&current.base),incidents:incidents,events:events};
    }
    return {execute:execute,reconcile:reconcile,decorate:decorate,detail:detail,guard:function(id,permittedId){guard(load(),id,permittedId);}};
  }
  return {create:create,fold:fold,empty:empty,guard:guard};
})();

function phonesLifecycleRepository_(){
  var state=null;
  return {
    refresh:function(){state=null;},
    load:function(){if(state)return state;var sheet=phonesStateSheet_('Celulares_Patrimonio',false);if(!sheet||sheet.getLastRow()<2)return state=PhonesLifecycle.empty();
      var entries=sheet.getRange(2,1,sheet.getLastRow()-1,6).getValues().map(function(row){try{var event=JSON.parse(row[5]);if(event.id!==String(row[0]))throw new Error();return event;}catch(_){PhonesDomain.fail('INVALID_LIFECYCLE_JOURNAL','O histórico físico precisa de conferência.');}});return state=PhonesLifecycle.fold(entries);},
    append:function(event){var encoded=JSON.stringify(event);if(encoded.length>48000)PhonesDomain.fail('RECORD_TOO_LARGE','A foto ficou grande. Tente uma imagem menor.');var sheet=phonesStateSheet_('Celulares_Patrimonio',true);sheet.getRange(sheet.getLastRow()+1,1,1,6).setValues([[event.id,event.assets[0].id,event.phase,event.actorEmail,event.at,encoded]]);SpreadsheetApp.flush();state=null;}
  };
}
