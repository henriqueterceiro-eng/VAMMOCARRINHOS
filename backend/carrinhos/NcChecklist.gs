/* Checklist side effects run after the cart record is confirmed. The record,
 * not a browser-supplied base or occurrence key, determines their scope. */
function ncFlowChecklistFields_(data) {
  if (data.ferramentas && typeof data.ferramentas === 'object') return data.ferramentas;
  try { var text=String(data.nc_origins||''); return text.length<=16000 ? JSON.parse(text||'{}') : {}; } catch (_) { return {}; }
}
function ncFlowEvidence_(photo, actor, operationId) {
  if(!/^[A-Za-z0-9_-]{8,100}$/.test(String(operationId||'')))ncFlowFail_('INVALID_OPERATION','Identificação da operação inválida.');
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(String(photo||'')) || photo.length>900000) ncFlowFail_('PHOTO_REQUIRED','Anexe uma foto da ferramenta para registrar esta conferência.');
  var bytes=Utilities.base64Decode(photo.split(',')[1]);
  if (bytes.length<100 || (bytes[0]&255)!==255 || (bytes[1]&255)!==216 || (bytes[2]&255)!==255) ncFlowFail_('INVALID_PHOTO','A foto não pôde ser validada. Tire outra foto da ferramenta.');
  var name='NC_'+ncAuthHash_(actor.email+'|'+operationId)+'.jpg',folder=getFolder(),files=folder.getFilesByName(name),file;
  if (files.hasNext()) file=files.next();
  else { file=folder.createFile(Utilities.newBlob(bytes,'image/jpeg',name)); file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW); }
  return 'https://drive.google.com/uc?id='+file.getId();
}
function ncFlowChecklist_(data, actor) {
  if (actor.role!=='mechanic') ncFlowFail_('FORBIDDEN','Somente o autor do checklist pode confirmar estas ocorrências.');
  var id=String(data.recordId||'');
  if (!/^[A-Za-z0-9_-]{5,100}$/.test(id)) ncFlowFail_('INVALID_RECORD','Identificação do checklist inválida.');
  var book=getSheet(),tab=book.getSheetByName('JSON_Completo'),row=tab&&linhaDoId_(tab,id),record;
  if (!row) ncFlowFail_('RECORD_NOT_CONFIRMED','O checklist ainda está sendo confirmado. A solicitação será tentada novamente.');
  try { record=JSON.parse(tab.getRange(row,2,1,1).getValues()[0][0]); } catch (_) { ncFlowFail_('INVALID_RECORD','O registro do checklist precisa de conferência.'); }
  if (String(record.mecanico||'').trim().toLowerCase()!==actor.email) ncFlowFail_('FORBIDDEN','Este checklist pertence a outra conta.');
  if (!['checkin','checkout'].includes(record.tipo)) ncFlowFail_('INVALID_RECORD','A operação não é um check-in ou checkout.');
  var cart=cartLabel_(record.carrinho),fields=record.ferramentas||{},photos=data.photos||{},prepared=[];
  if(Object.keys(fields).length>50)ncFlowFail_('INVALID_RECORD','O checklist excede o limite de ferramentas.');
  Object.keys(fields).forEach(function(tool){
    var field=fields[tool]; if (!field || typeof field!=='object') return;
    var kind=field._ncAction==='found'?'found':field._ncAction==='damage'?'damage':field.status==='nao_ok'&&field.motivo==='faltando'?'request':'';
    if (!kind) return;
    if(kind==='found'&&field.status!=='ok'||kind==='damage'&&(field.status!=='nao_ok'||field.motivo!=='quebrado'))ncFlowFail_('INVALID_RECORD','A conferência da ferramenta não corresponde ao checklist.');
    var operationId='checklist_'+ncAuthHash_(id+'|'+tool+'|'+kind).slice(0,48);
    var item={tool:tool,field:field,kind:kind,operationId:operationId,photo:''};
    if(kind!=='request')try{item.photo=ncFlowEvidence_(photos[tool],actor,operationId);}catch(error){item.error={code:error.code||'SERVICE_UNAVAILABLE',message:error.code?error.message:'Não foi possível guardar a foto. A ocorrência será tentada novamente.'};}
    prepared.push(item);
  });
  if (prepared.length>50) ncFlowFail_('INVALID_RECORD','O checklist excede o limite de ocorrências.');
  var lock=LockService.getScriptLock(); if (!lock.tryLock(20000)) ncFlowFail_('BUSY','As ocorrências serão enviadas novamente em instantes.');
  var results=[],pending=[];
  try {
    var stored=JSON.parse(tab.getRange(row,2,1,1).getValues()[0][0]);
    prepared.forEach(function(item){if(item.photo&&stored.ferramentas?.[item.tool])stored.ferramentas[item.tool]._ncPhotoUrl=item.photo;});
    if(prepared.some(function(item){return !!item.photo;}))tab.getRange(row,2).setValue(JSON.stringify(stored));
    prepared.forEach(function(item){
      if(item.error){pending.push(Object.assign({tool:item.tool},item.error));return;}
      try{
      var store=ncFlowLoad_(),previous=store.state.operations[actor.email+'|'+item.operationId];
      if (previous) { results.push(previous.result); return; }
      var nc=store.state.ncs.find(function(n){return n.carrinho===cart&&n.ferramenta===item.tool;});
      if (!nc) { results.push({tool:item.tool,status:'already_closed'}); return; }
      if(Date.parse(nc.latestTs||nc.ts)>Date.parse(record.ts))ncFlowFail_('NC_CHANGED','Existe uma ocorrência posterior a este checklist. A supervisão precisa conferir antes de tratar a ferramenta.');
      if(item.kind!=='request'){
        var custody=ncFlowCustody_(store.book,true)[cart];
        if(!custody||custody.id!==id||custody.email!==actor.email)ncFlowFail_('CART_NOT_AUTHORIZED','Existe outra operação neste carrinho. A foto ficou registrada para conferência da supervisão.');
      }
      if (item.kind==='found' && (!item.field._origTs || String(nc.latestTs||nc.ts)!==String(item.field._origTs))) ncFlowFail_('NC_CHANGED','A ocorrência mudou após a conferência. A supervisão precisa revisar a foto; nenhuma ocorrência nova foi encerrada.');
      var scoped=Object.assign({},actor,{bases:[nc.base],carts:[cart],foundCarts:[cart],checklistRecord:id});
      var command={kind:item.kind,ncKey:NcStockDomain.ncKey(nc),operationId:item.operationId};
      if (item.kind==='request') command.qty=1;
      else { command.photo=item.photo; command.physicalConfirmed=true; command.note=(item.kind==='found'?'Ferramenta encontrada':'Ferramenta danificada')+' conferida com foto no checklist '+id; }
      var execution=NcStockDomain.execute(store.state,scoped,command,Date.now());
      if (!execution.replayed) ncFlowCommit_(store,execution,scoped,command);
      results.push(execution.result);
      }catch(error){pending.push({tool:item.tool,code:error.code||'SERVICE_UNAVAILABLE',message:error.code?error.message:'Não foi possível confirmar esta ocorrência. A solicitação será tentada novamente.'});}
    });
  } finally { lock.releaseLock(); }
  return out({ok:pending.length===0,recordId:id,results:results,pending:pending,error:pending[0]||null});
}
