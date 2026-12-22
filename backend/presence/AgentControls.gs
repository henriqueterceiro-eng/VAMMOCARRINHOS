/* Visual NC analysis is opt-in for each base. Missing configuration is OFF. */
function iagoBaseControls_() {
  var parsed;
  try{parsed=JSON.parse(P_().getProperty('IAGO_BASE_CONTROLS_V1')||'{}');}catch(_){PhonesDomain.fail('AI_BASE_SETTINGS_INVALID','As liberações do IAgo precisam de conferência. Novas análises de NC estão bloqueadas.');}
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))PhonesDomain.fail('AI_BASE_SETTINGS_INVALID','As liberações do IAgo precisam de conferência.');
  Object.keys(parsed).forEach(function(base){if(!parsed[base]||typeof parsed[base].ncEnabled!=='boolean')PhonesDomain.fail('AI_BASE_SETTINGS_INVALID','Uma liberação de base do IAgo precisa de conferência.');});
  return parsed;
}
function iagoNcEnabled_(base) { return iagoBaseControls_()[base]?.ncEnabled===true; }
function iagoRequireNc_(base) { if(!iagoNcEnabled_(base))PhonesDomain.fail('BASE_NC_DISABLED','As análises de NC do IAgo estão desativadas nesta base. A gestão central libera quando os carrinhos estiverem prontos. Fotos e histórico continuam disponíveis.'); }
function iagoPublicControls_(actor) {
  var saved=iagoBaseControls_(),out={};
  (actor?.bases||[]).forEach(function(base){var entry=saved[base];out[base]={ncEnabled:entry?.ncEnabled===true,changedAt:entry?.changedAt||'',changedBy:actor.central?entry?.changedBy||'':''};});
  return out;
}
function iagoSaveBase_(actor,request) {
  if(!actor.central)PhonesDomain.fail('FORBIDDEN','Somente a gestão central libera análises de NC por base.');
  var base=String(request.base||'');
  if(!base||actor.bases.indexOf(base)<0)PhonesDomain.fail('INVALID_BASE','Escolha uma base válida.');
  if(typeof request.ncEnabled!=='boolean')PhonesDomain.fail('INVALID_SETTINGS','Informe se as análises de NC devem ficar ativadas ou desativadas.');
  return agentWithLock_(function(){
    var controls=iagoBaseControls_(),entry={ncEnabled:request.ncEnabled,changedAt:new Date().toISOString(),changedBy:actor.email};
    // Persist the audit before changing the switch; a failed audit cannot enable AI.
    agentStore_().put('Agente_Auditoria',Utilities.getUuid(),{type:'base_nc_setting',base:base,actorEmail:actor.email,at:entry.changedAt,previous:controls[base]?.ncEnabled===true,ncEnabled:entry.ncEnabled});
    controls[base]=entry;P_().setProperty('IAGO_BASE_CONTROLS_V1',JSON.stringify(controls));
    return {ok:true,base:base,ncEnabled:entry.ncEnabled};
  });
}
