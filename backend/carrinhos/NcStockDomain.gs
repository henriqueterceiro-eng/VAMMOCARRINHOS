/* Shared transaction rules for the authenticated API and the isolated demo. */
var NcStockDomain=(function(){
  function fail(code,message){var e=new Error(message);e.code=code;throw e;}
  function canSee(actor,base){return !!actor&&(actor.central||actor.bases?.indexOf(base)>=0);}
  function leader(actor){if(!actor.central&&actor.role!=='leader')fail('FORBIDDEN','Somente a liderança registra a entrega ou confere o carrinho mãe.');}
  function own(actor,order){if(actor.email!==order.requesterEmail)fail('FORBIDDEN','Somente o colaborador que solicitou pode confirmar este recebimento.');}
  function note(value){value=String(value||'').trim();if(value.length<5||value.length>600)fail('INVALID_NOTE','Descreva o motivo com 5 a 600 caracteres.');return value;}
  function held(state,base,tool){return Object.keys(state.orders).reduce(function(total,id){var o=state.orders[id];return total+(o.base===base&&o.tool===tool&&o.status==='reserved'?o.qty:0);},0);}
  function stock(state,base,tool){var n=state.inventory[base]?.[tool];if(!Number.isSafeInteger(n)||n<0)fail('INVALID_STOCK','O saldo desta ferramenta precisa de conferência antes de uma saída.');return n;}
  function snapshot(nc){return [nc.carrinho,nc.ferramenta,nc.recId||nc.id||'',nc.ts||''].join('|');}
  function version(state,base,tool){return state.stockVersions[base+'|'+tool]||0;}
  function changeStock(state,base,tool,delta){var n=stock(state,base,tool)+delta;if(n<held(state,base,tool))fail('INSUFFICIENT_STOCK','O saldo não pode ficar negativo nem consumir ferramentas já separadas.');state.inventory[base][tool]=n;state.stockVersions[base+'|'+tool]=version(state,base,tool)+1;return n;}
  function create(inventory,ncs){return {version:1,inventory:JSON.parse(JSON.stringify(inventory)),ncs:JSON.parse(JSON.stringify(ncs)),orders:{},adjustments:{},stockVersions:{},quarantine:{},events:[],operations:{}};}
  function read(state,actor){
    var ncs=state.ncs.filter(function(n){return canSee(actor,n.base)&&(!Array.isArray(actor.carts)||actor.carts.indexOf(n.carrinho)>=0);}),orders=Object.keys(state.orders).map(function(id){return state.orders[id];}).filter(function(o){return canSee(actor,o.base)&&(actor.role!=='mechanic'||actor.email===o.requesterEmail);});
    var inventory={};Object.keys(state.inventory).forEach(function(base){if(canSee(actor,base))inventory[base]=Object.keys(state.inventory[base]).map(function(tool){var physical=state.inventory[base][tool],reserved=held(state,base,tool);return {tool:tool,physical:physical,reserved:reserved,available:physical-reserved,pending:orders.filter(function(o){return o.base===base&&o.tool===tool&&['delivered','disputed'].indexOf(o.status)>=0;}).reduce(function(n,o){return n+o.qty;},0),quarantine:state.quarantine[base+'|'+tool]||0};});});
    return {actor:actor,ncs:ncs,orders:orders,inventory:inventory,adjustments:actor.role==='mechanic'?[]:Object.keys(state.adjustments).map(function(id){return state.adjustments[id];}).filter(function(a){return canSee(actor,a.base);}),events:state.events.filter(function(e){return canSee(actor,e.base)&&(actor.role!=='mechanic'||e.recipientEmail===actor.email);}).slice(-150).reverse()};
  }
  function execute(input,actor,cmd,now){
    if(!actor?.email||!Array.isArray(actor.bases))fail('AUTH_REQUIRED','Entre com sua conta para continuar.');
    var id=String(cmd.operationId||'');if(!/^[A-Za-z0-9_-]{8,100}$/.test(id))fail('INVALID_OPERATION','Identificação da operação inválida.');
    var opKey=actor.email+'|'+id,fingerprint=JSON.stringify(cmd),previous=input.operations[opKey];
    if(previous){if(previous.fingerprint!==fingerprint)fail('IDEMPOTENCY_CONFLICT','Esta operação já foi usada com outros dados. Atualize a tela.');return {state:input,result:previous.result,replayed:true};}
    var state=JSON.parse(JSON.stringify(input)),kind=cmd.kind,at=new Date(now).toISOString(),order,result,event={id:id,kind:kind,at:at,actorEmail:actor.email};
    function ncFor(o){var nc=state.ncs.find(function(n){return snapshot(n)===o.ncKey;});if(!nc)fail('NC_CHANGED','A ocorrência mudou ou foi encerrada. A entrega precisa de conferência; nenhuma NC nova será fechada.');return nc;}
    if(kind==='deliverForNC'){
      leader(actor);
      var deliveryNC=state.ncs.find(function(n){return snapshot(n)===cmd.ncKey;});
      if(!deliveryNC||!canSee(actor,deliveryNC.base))fail('NOT_FOUND','Esta NC não está aberta em uma base autorizada.');
      if(cmd.physicalConfirmed!==true)fail('PHYSICAL_CONFIRMATION','Confirme que entregou fisicamente uma unidade da ferramenta ao colaborador.');
      var recipient=String(cmd.toEmail||'').trim().toLowerCase(),authorized=actor.deliveryRecipient;
      if(!authorized||authorized.active!==true||authorized.email!==recipient)fail('INVALID_RECIPIENT','Selecione um colaborador ativo no cadastro.');
      if(authorized.base&&authorized.base!==deliveryNC.base)fail('RECIPIENT_TEAM_MISMATCH','O colaborador está cadastrado em outra base. Confira o destinatário.');
      var activeOrders=Object.keys(state.orders).map(function(k){return state.orders[k];}).filter(function(o){return o.ncKey===cmd.ncKey&&['requested','reserved','delivered','disputed'].includes(o.status);});
      if(activeOrders.length>1)fail('INVALID_STATE','Há mais de uma reposição em andamento. Confira as entregas antes de continuar.');
      order=activeOrders[0];
      if((order?.id||'')!==String(cmd.expectedOrderId||'')||order&&order.version!==cmd.expectedVersion)fail('STALE_ORDER','A solicitação mudou. Atualize a NC antes de registrar a entrega.');
      if(order&&order.requesterEmail!==recipient)fail('RECIPIENT_MISMATCH','A solicitação pertence a outro destinatário. Confira ou cancele a solicitação antes de trocar quem recebe.');
      if(order&&['delivered','disputed'].includes(order.status))fail('INVALID_STATE','Já existe entrega para esta NC. Confira o aceite ou o retorno antes de entregar outra unidade.');
      var reservedForThis=order?.status==='reserved'?order.qty:0;
      if(stock(state,deliveryNC.base,deliveryNC.ferramenta)-held(state,deliveryNC.base,deliveryNC.ferramenta)+reservedForThis<1)fail('INSUFFICIENT_STOCK','Sem saldo disponível no carrinho mãe. Confira o estoque antes de entregar.');
      if(!order){order={id:'REQ-'+id,base:deliveryNC.base,cart:deliveryNC.carrinho,tool:deliveryNC.ferramenta,ncKey:cmd.ncKey,requesterEmail:recipient,requestedBy:actor.email,qty:1,status:'requested',version:1,requestedAt:at};state.orders[order.id]=order;}
      order.status='delivered';order.version++;order.deliveredBy=actor.email;order.deliveredAt=at;changeStock(state,order.base,order.tool,-order.qty);result=order;event.delta=-order.qty;
    }else if(kind==='request'){
      if(actor.role!=='mechanic')fail('FORBIDDEN','A solicitação deve ser aberta pelo colaborador que receberá a ferramenta.');
      var nc=state.ncs.find(function(n){return snapshot(n)===cmd.ncKey;});if(!nc||!canSee(actor,nc.base)||Array.isArray(actor.carts)&&actor.carts.indexOf(nc.carrinho)<0)fail('NOT_FOUND','Esta NC não está aberta para um carrinho sob sua responsabilidade.');
      if(cmd.qty!==1)fail('INVALID_QUANTITY','Cada ocorrência solicita uma unidade da ferramenta indicada.');
      var existing=Object.keys(state.orders).map(function(k){return state.orders[k];}).find(function(o){return o.ncKey===cmd.ncKey&&['requested','reserved','delivered','disputed'].indexOf(o.status)>=0;});
      if(existing){if(existing.requesterEmail!==actor.email&&!actor.checklistRecord)fail('REQUEST_EXISTS','Já existe reposição em andamento para esta ocorrência.');result=existing;}
      else{order={id:'REQ-'+id,base:nc.base,cart:nc.carrinho,tool:nc.ferramenta,ncKey:cmd.ncKey,requesterEmail:actor.email,qty:1,status:'requested',version:1,requestedAt:at};state.orders[order.id]=order;result=order;}
      Object.assign(event,{base:nc.base,cart:nc.carrinho,tool:nc.ferramenta,orderId:result.id,recipientEmail:result.requesterEmail,status:result.status,qty:1});
    }else if(kind==='found'){
      if(actor.role!=='mechanic'&&actor.role!=='leader'&&!actor.central)fail('FORBIDDEN','Sua conta não pode registrar esta conferência.');
      var found=state.ncs.find(function(n){return snapshot(n)===cmd.ncKey;});
      if(!found||!canSee(actor,found.base)||Array.isArray(actor.carts)&&actor.carts.indexOf(found.carrinho)<0)fail('NC_CHANGED','Esta ocorrência mudou ou já foi encerrada. Atualize antes de confirmar a ferramenta encontrada.');
      if(actor.role==='mechanic'&&(!Array.isArray(actor.foundCarts)||actor.foundCarts.indexOf(found.carrinho)<0))fail('CART_NOT_AUTHORIZED','Confirme primeiro a retirada deste carrinho ou peça a conferência da supervisão.');
      if(found.motivo!=='faltando'||found.foundAllowed===false)fail('NOT_MISSING','Ferramenta encontrada resolve uma falta. Uma avaria precisa de reparo ou reposição.');
      if(cmd.physicalConfirmed!==true)fail('PHYSICAL_CONFIRMATION','Confirme que encontrou e conferiu a ferramenta em condição de uso.');
      if(!/^https:\/\/drive\.google\.com\/uc\?id=[A-Za-z0-9_-]+$/.test(String(cmd.photo||'')))fail('PHOTO_REQUIRED','Anexe a foto da ferramenta encontrada.');
      var foundNote=note(cmd.note),active=Object.keys(state.orders).map(function(k){return state.orders[k];}).filter(function(o){return o.ncKey===cmd.ncKey&&['requested','reserved','delivered','disputed'].indexOf(o.status)>=0;});
      if(active.length>1)fail('INVALID_STATE','Há mais de uma reposição em andamento. A supervisão precisa conferir antes de encerrar.');
      if(active.some(function(o){return ['delivered','disputed'].indexOf(o.status)>=0;}))fail('DELIVERY_RECONCILIATION_REQUIRED','Há uma entrega registrada para esta NC. Confira o recebimento ou o retorno físico antes de registrar a ferramenta encontrada.');
      var cancelled=active[0];
      if(cancelled){
        if(actor.role==='mechanic'&&cancelled.requesterEmail!==actor.email&&!actor.checklistRecord)fail('REQUEST_EXISTS','Há reposição solicitada por outra pessoa. Peça ao líder que confira ou cancele essa reserva antes de encerrar como encontrada.');
        cancelled.status='cancelled';cancelled.cancelNote='Ferramenta encontrada: '+foundNote;cancelled.cancelledAt=at;cancelled.cancelledBy=actor.email;cancelled.version++;
      }
      result={id:'FOUND-'+id,kind:'found',status:'found',cart:found.carrinho,tool:found.ferramenta,base:found.base,ncKey:cmd.ncKey,foundBy:actor.email,foundAt:at,note:foundNote,photo:cmd.photo,cancelledOrderId:cancelled?.id||''};
      state.ncs=state.ncs.filter(function(n){return snapshot(n)!==cmd.ncKey;});
      Object.assign(event,{base:found.base,cart:found.carrinho,tool:found.ferramenta,ncKey:cmd.ncKey,recipientEmail:actor.email,note:foundNote,photo:cmd.photo,delta:0,resolutionId:result.id,cancelledOrderId:result.cancelledOrderId});
    }else if(kind==='damage'){
      var damaged=state.ncs.find(function(n){return snapshot(n)===cmd.ncKey;});
      if(!damaged||!canSee(actor,damaged.base)||Array.isArray(actor.carts)&&actor.carts.indexOf(damaged.carrinho)<0)fail('FORBIDDEN','Esta ocorrência não pertence ao carrinho autorizado.');
      if(actor.role==='mechanic'&&!actor.foundCarts?.includes(damaged.carrinho))fail('CART_NOT_AUTHORIZED','Confirme a operação do carrinho antes de registrar a avaria.');
      if(cmd.physicalConfirmed!==true||!/^https:\/\/drive\.google\.com\/uc\?id=[A-Za-z0-9_-]+$/.test(String(cmd.photo||'')))fail('PHOTO_REQUIRED','Anexe a foto da ferramenta quebrada.');
      damaged.motivo='quebrado';damaged.foundAllowed=false;damaged.photo=cmd.photo;
      result={id:'DAMAGE-'+id,status:'damage_reported',cart:damaged.carrinho,tool:damaged.ferramenta,base:damaged.base,ncKey:cmd.ncKey,photo:cmd.photo};
      Object.assign(event,{base:damaged.base,cart:damaged.carrinho,tool:damaged.ferramenta,ncKey:cmd.ncKey,recipientEmail:actor.email,photo:cmd.photo,note:note(cmd.note),delta:0});
    }else if(kind==='count'){
      leader(actor);if(!canSee(actor,cmd.base)||!Object.prototype.hasOwnProperty.call(state.inventory[cmd.base]||{},cmd.tool))fail('NOT_FOUND','Ferramenta ou base não autorizada.');
      if(!Number.isSafeInteger(cmd.counted)||cmd.counted<0)fail('INVALID_QUANTITY','Informe uma contagem física inteira e não negativa.');
      var counted=cmd.counted,current=state.inventory[cmd.base][cmd.tool];
      var adjustment={id:'CNT-'+id,base:cmd.base,tool:cmd.tool,counted:counted,previous:current,stockVersion:version(state,cmd.base,cmd.tool),requestedBy:actor.email,at:at,note:note(cmd.note),status:counted===current?'matched':'pending'};
      state.adjustments[adjustment.id]=adjustment;result=adjustment;event.base=cmd.base;event.tool=cmd.tool;
    }else if(kind==='approveCount'){
      if(!actor.central)fail('FORBIDDEN','A gestão central precisa conferir e aprovar a divergência.');
      var adjustment=state.adjustments[cmd.adjustmentId];if(!adjustment||!canSee(actor,adjustment.base))fail('NOT_FOUND','Conferência não encontrada.');
      if(adjustment.requestedBy===actor.email)fail('SELF_APPROVAL','Quem informou a divergência não pode aprovar o próprio ajuste.');
      if(adjustment.status!=='pending')fail('INVALID_STATE','Esta conferência já foi tratada.');
      if(adjustment.stockVersion!==version(state,adjustment.base,adjustment.tool))fail('STALE_COUNT','O estoque teve movimentação após a contagem. Solicite uma nova conferência.');
      if(cmd.physicalConfirmed!==true)fail('PHYSICAL_CONFIRMATION','Confirme que conferiu a diferença antes de aprovar.');
      if(adjustment.counted<held(state,adjustment.base,adjustment.tool))fail('INSUFFICIENT_STOCK','A contagem conflita com unidades separadas. Confira as reservas antes de ajustar.');
      var delta=adjustment.counted-adjustment.previous;state.inventory[adjustment.base][adjustment.tool]=adjustment.counted;state.stockVersions[adjustment.base+'|'+adjustment.tool]=version(state,adjustment.base,adjustment.tool)+1;adjustment.status='approved';adjustment.approvedBy=actor.email;adjustment.approvedAt=at;result=adjustment;event.base=adjustment.base;event.tool=adjustment.tool;event.delta=delta;
    }else{
      order=state.orders[cmd.orderId];if(!order||!canSee(actor,order.base))fail('NOT_FOUND','Solicitação fora da sua equipe.');
      if(['accept','reject'].indexOf(kind)>=0){if(actor.role!=='mechanic')fail('FORBIDDEN','O recebimento precisa ser conferido no app do mecânico destinatário.');own(actor,order);}else if(kind==='cancel'){if(actor.role==='mechanic')own(actor,order);else leader(actor);}else leader(actor);
      if(order.version!==cmd.expectedVersion)fail('STALE_ORDER','Esta solicitação mudou. Atualize antes de continuar.');
      if(kind==='reserve'){
        if(order.status!=='requested')fail('INVALID_STATE','A solicitação não está aguardando separação.');ncFor(order);
        if(stock(state,order.base,order.tool)-held(state,order.base,order.tool)<order.qty)fail('INSUFFICIENT_STOCK','Sem saldo disponível no carrinho mãe. A saída foi bloqueada.');order.status='reserved';order.reservedBy=actor.email;order.reservedAt=at;
      }else if(kind==='deliver'){
        if(order.status!=='reserved')fail('INVALID_STATE','Separe a ferramenta antes de registrar a entrega.');ncFor(order);
        if(cmd.physicalConfirmed!==true)fail('PHYSICAL_CONFIRMATION','Confirme a entrega física da ferramenta ao colaborador.');
        order.status='delivered';changeStock(state,order.base,order.tool,-order.qty);order.deliveredBy=actor.email;order.deliveredAt=at;event.delta=-order.qty;
      }else if(kind==='accept'){
        if(order.status!=='delivered')fail('INVALID_STATE','Esta entrega não está aguardando aceite.');ncFor(order);
        if(cmd.physicalConfirmed!==true)fail('PHYSICAL_CONFIRMATION','Confirme que recebeu e conferiu a ferramenta indicada.');
        order.status='accepted';order.acceptedBy=actor.email;order.acceptedAt=at;state.ncs=state.ncs.filter(function(n){return snapshot(n)!==order.ncKey;});
      }else if(kind==='reject'){
        if(order.status!=='delivered')fail('INVALID_STATE','Esta entrega não está aguardando conferência.');order.status='disputed';order.disputeNote=note(cmd.note);order.disputedAt=at;
      }else if(kind==='return'){
        if(order.status!=='disputed')fail('INVALID_STATE','Somente uma entrega em divergência pode retornar por este fluxo.');
        if(cmd.physicalConfirmed!==true||['usable','damaged'].indexOf(cmd.condition)<0)fail('PHYSICAL_CONFIRMATION','Confirme o retorno físico e informe a condição da ferramenta.');
        order.status='returned';order.returnedAt=at;order.returnedBy=actor.email;order.returnCondition=cmd.condition;
        if(cmd.condition==='usable'){changeStock(state,order.base,order.tool,order.qty);event.delta=order.qty;}else state.quarantine[order.base+'|'+order.tool]=(state.quarantine[order.base+'|'+order.tool]||0)+order.qty;
      }else if(kind==='cancel'){
        if(['requested','reserved'].indexOf(order.status)<0)fail('INVALID_STATE','Uma entrega registrada exige conferência; não pode ser cancelada como solicitação.');order.status='cancelled';order.cancelNote=note(cmd.note);order.cancelledAt=at;
      }else fail('INVALID_ACTION','Operação desconhecida.');
      order.version++;result=order;
    }
    if(order){event.base=order.base;event.tool=order.tool;event.cart=order.cart;event.orderId=order.id;event.recipientEmail=order.requesterEmail;event.status=order.status;event.qty=order.qty;}
    state.events.push(event);state.operations[opKey]={fingerprint:fingerprint,result:JSON.parse(JSON.stringify(result))};return {state:state,result:result,replayed:false};
  }
  return {create:create,read:read,execute:execute,ncKey:snapshot,held:held};
})();
