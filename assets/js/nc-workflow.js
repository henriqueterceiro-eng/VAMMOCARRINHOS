/* Deliveries and receipts use the authenticated cart API. The backend blocks
 * legacy stock/NC writers and commits each stage with its durable receipt. */
(function(){
  if(window.VAMMO_NC_FLOW===false)return;
  const mechanic=document.body.classList.contains('app-checkin'),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const state={data:null,base:'Mooca',history:false,historyCart:'',historyPerson:'',loading:null,busy:false,generation:0,pending:new Map(),pendingMeta:new Map(),context:null,freshCustody:false,inbox:false};
  const labels={requested:'Solicitada',reserved:'Separada',delivered:'Aguardando seu aceite',accepted:'Recebimento confirmado · NC resolvida',disputed:'Entrega em divergência',returned:'Retorno conferido · NC aberta',cancelled:'Solicitação cancelada'};
  const eventLabels={found:'Ferramenta encontrada · NC resolvida',damage:'Avaria registrada com foto',request:'Solicitação',reserve:'Separação',deliver:'Saída para entrega',accept:'Aceite do colaborador',reject:'Divergência no recebimento',return:'Retorno físico',cancel:'Cancelamento',count:'Contagem informada',approveCount:'Ajuste aprovado',deliverForNC:'Entrega de reposição'};
  const tokenKey='vammo_nc_credential';
  const ncKey=nc=>[nc.carrinho,nc.ferramenta,nc.recId||nc.id||'',nc.ts||''].join('|');
  const pendingKey='vammo_nc_operations';
  function savePending(){try{sessionStorage.setItem(pendingKey,JSON.stringify({email:state.data?.actor.email,mechanic,entries:[...state.pending].map(([key,id])=>[key,id,state.pendingMeta.get(key)])}));return true}catch(_){return false}}
  function restorePending(){if(state.pending.size)return;try{const saved=JSON.parse(sessionStorage.getItem(pendingKey)||'null');if(saved?.email===state.data.actor.email&&saved.mechanic===mechanic&&Array.isArray(saved.entries))saved.entries.slice(0,100).forEach(([key,id,meta])=>{if(typeof key==='string'&&typeof id==='string'&&meta){state.pending.set(key,id);state.pendingMeta.set(key,meta)}})}catch(_){}}
  function itemSnapshot(item){return JSON.stringify({status:item?.status,motivo:item?.motivo,persistent:!!item?._persistent,originTs:item?._origTs||'',reportedAt:item?._reportedAt||''})}
  function updateChecklist(result,meta,reference){
    if(!mechanic||!result||!['accepted','found'].includes(result.status)||S.carrinho!==result.cart)return;
    const item=S.ferramentas[result.tool];if(!item||item.status!=='nao_ok')return;
    if(state.data.ncs.some(n=>n.carrinho===result.cart&&n.ferramenta===result.tool&&ncKey(n)!==result.ncKey))return;
    if(reference&&(reference.item!==item||reference.cartGeneration!==_cartGeneration))return;
    if(!reference&&(!meta?.itemSnapshot||meta.itemSnapshot!==itemSnapshot(item)))return;
    S.ferramentas={...S.ferramentas,[result.tool]:{status:'ok',motivo:null,_receiptId:result.id,_resolutionKind:result.status}};
    S.openNCs=(S.openNCs||[]).filter(n=>n.ferramenta!==result.tool);
    updateStats();updateClProgress();renderCurrentCategory();updateNextBtn();salvaRascunho();
    const after=document.getElementById('ncf-after-checkin');if(after)after.hidden=!Object.values(S.ferramentas).some(value=>value?.status==='nao_ok'&&value.motivo==='faltando');
    if(state.context?.cart===result.cart&&state.context?.tool===result.tool)state.context.resolved=true;
  }
  async function reconcilePending(){
    for(const [key,id] of [...state.pending].slice(0,5)){
      const meta=state.pendingMeta.get(key);if(!meta||!['found','accept','deliverForNC'].includes(meta.kind))continue;
      const generation=state.generation;
      try{const data=await api('operation',{operationId:id});if(generation!==state.generation)return;
        if(data.confirmed){state.data=data;updateChecklist(data.result,meta);state.pending.delete(key);state.pendingMeta.delete(key);savePending();}
      }catch(_){/* Keep the same operation ID for a later authoritative check. */}
    }
  }
  function operationContext(kind,props){
    const order=state.data?.orders.find(o=>o.id===props.orderId),nc=state.data?.ncs.find(n=>ncKey(n)===(props.ncKey||order?.ncKey));
    const cart=nc?.carrinho||order?.cart,tool=nc?.ferramenta||order?.tool;
    const item=mechanic&&S.carrinho===cart?S.ferramentas[tool]:null;
    return {meta:{kind,props,cart,tool,originTs:item?._origTs||nc?.ts||'',reportedAt:item?._reportedAt||'',itemSnapshot:itemSnapshot(item)},reference:mechanic?{item,cartGeneration:_cartGeneration}:null};
  }
  function claims(token){try{return JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))}catch(_){return null}}
  function credential(){if(!mechanic)return VammoPhones.credential();const token=sessionStorage.getItem(tokenKey)||'',p=claims(token);return p&&p.exp*1000>Date.now()+10000&&p.email===getStoredUser()?.email?token:''}
  function setCredential(token){if(mechanic){sessionStorage.setItem(tokenKey,token);document.dispatchEvent(new Event('vammo:nc-credential'))}}
  function date(at){return new Date(at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}
  function button(label,kind,id='',extra=''){return '<button type="button" data-ncf="'+kind+'" data-id="'+esc(id)+'" '+extra+'>'+esc(label)+'</button>'}
  function message(text,error=false){document.querySelectorAll('.ncf-status').forEach(node=>{node.textContent=text;node.dataset.error=String(error)})}
  async function api(action,payload={}){
    const token=credential();if(!token){if(!mechanic)window.VammoSession?.requireLogin();throw Object.assign(new Error('Confirme sua conta para acessar solicitações e recebimentos.'),{code:'AUTH_REQUIRED'});}
    if(getConfig().webhookUrl!==DEFAULT_WEBHOOK_URL)throw Object.assign(new Error('O servidor de recebimentos difere da integração oficial. Restaure a configuração do app antes de continuar.'),{code:'UNTRUSTED_SERVER'});
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
    try{const response=await fetch(getConfig().webhookUrl,{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...payload,_action:'ncFlow.'+action,credential:token,audience:mechanic?'mechanic':'leader'}),signal:controller.signal});
      if(!response.ok)throw Object.assign(new Error('O servidor não respondeu. Tente atualizar a consulta.'),{code:response.status===401?'AUTH_REQUIRED':response.status===403?'FORBIDDEN':'SERVICE_UNAVAILABLE'});
      const result=await response.json();if(!result.ok)throw Object.assign(new Error(result.error?.message||'A consulta não foi concluída.'),{code:result.error?.code});return result;
    }catch(error){if(!mechanic&&error.code==='AUTH_REQUIRED')window.VammoSession?.reject(token);if(error.name==='AbortError')throw new Error('A confirmação demorou. Atualize a consulta antes de repetir a etapa.');if(error instanceof TypeError)throw new Error('Sem conexão com o servidor. A etapa só será confirmada quando a conexão voltar.');throw error;
    }finally{clearTimeout(timer)}
  }
  function auth(root){
    if(!mechanic){VammoPhones.authorize(root,refresh);return;}
    root.innerHTML='<h2>Confirme sua conta</h2><p>Solicitar e aceitar uma entrega exige identificar quem recebeu.</p><div class="ncf-google"></div><p class="ncf-status" role="status"></p>';
    google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,callback:response=>{if(claims(response.credential)?.email!==getStoredUser()?.email){message('Use a mesma conta aberta no app.',true);return}setCredential(response.credential);refresh()}});
    google.accounts.id.renderButton(root.querySelector('.ncf-google'),{theme:'outline',size:'large'});
  }
  async function refresh(){
    if(!credential()){
      if(mechanic&&document.getElementById('ncf-dialog')?.open)auth(document.getElementById('ncf-dialog-body'));
      else if(!mechanic&&(document.querySelector('#panel-nc.active')||document.querySelector('#panel-estoque.active')))auth(document.querySelector('#panel-nc.active')?document.getElementById('nc-workflow-root'):document.getElementById('stock-control-root'));
      return;
    }
    if(state.loading)return state.loading;const generation=state.generation;
    state.loading=(async()=>{try{
      let data=await api('list',{freshCustody:state.freshCustody});if(generation!==state.generation)return;
      state.freshCustody=false;state.data=data;restorePending();await reconcilePending();if(generation!==state.generation)return;
      data=state.data;const {serverTime,...content}=data,snapshot=JSON.stringify(content),changed=snapshot!==state.lastSnapshot;
      state.lastSnapshot=snapshot;if(!Object.keys(data.inventory).includes(state.base))state.base=Object.keys(data.inventory)[0]||'';
      if(changed)render();
      if(state.pending.size)message('Há etapas sem confirmação. Use Conferir confirmação antes de repetir.',true);
      return state.data;
    }catch(e){if(generation===state.generation){if(e.code==='AUTH_REQUIRED'){if(mechanic)sessionStorage.removeItem(tokenKey);auth(mechanic?document.getElementById('ncf-dialog-body'):document.querySelector('#panel-nc.active')?document.getElementById('nc-workflow-root'):document.getElementById('stock-control-root'))}message(e.message,true)}}finally{if(generation===state.generation)state.loading=null}})();
    return state.loading;
  }
  async function execute(kind,props){
    if(state.busy)return false;state.busy=true;message('Registrando a etapa…');
    const generation=state.generation,key=JSON.stringify({kind,...props}),context=operationContext(kind,props);
    if(!state.pending.has(key))state.pending.set(key,window.crypto?.randomUUID?.()||'op_'+Date.now().toString(36)+'_'+Array.from(window.crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join(''));
    if(!state.pendingMeta.has(key))state.pendingMeta.set(key,context.meta);
    if(!savePending()){state.busy=false;message('Não foi possível guardar a identificação desta etapa no celular. Libere espaço antes de confirmar.',true);return false}
    try{
      const data=await api('execute',{command:{kind,...props,operationId:state.pending.get(key)}});if(generation!==state.generation)return false;
      state.data=data;updateChecklist(data.result,state.pendingMeta.get(key),context.reference);
      state.pending.delete(key);state.pendingMeta.delete(key);savePending();render();
      if(!mechanic){syncNCsComServidor(true);syncEstoqueFromGAS()}
      document.dispatchEvent(new Event('vammo:nc-updated'));
      message(kind==='found'?'Ferramenta encontrada registrada. A NC foi resolvida sem movimentar o estoque.':kind==='accept'?'Recebimento registrado. A ocorrência vinculada foi resolvida.':['deliver','deliverForNC'].includes(kind)?'Entrega registrada. A NC continua aberta até o aceite do colaborador.':'Etapa registrada.');return data;
    }catch(e){
      if(e.code&&!['COMMIT_UNCONFIRMED','SERVICE_UNAVAILABLE','BUSY','AUTH_UNAVAILABLE','AUTH_REQUIRED'].includes(e.code)){state.pending.delete(key);state.pendingMeta.delete(key);savePending()}
      if(generation===state.generation){if(['STALE_ORDER','STALE_COUNT','NC_CHANGED'].includes(e.code))await refresh();message(e.message,true)}return false;
    }finally{if(generation===state.generation)state.busy=false;}
  }
  function baseControl(){return '<label class="ncf-base-label">Base<select class="ncf-base">'+Object.keys(state.data.inventory).map(base=>'<option '+(base===state.base?'selected ':'')+'value="'+esc(base)+'">'+esc(base)+'</option>').join('')+'</select></label>'}
  function orderCard(order){
    const leader=state.data.actor.role!=='mechanic',pending=['requested','reserved','delivered','disputed'].includes(order.status);
    const overdue=order.status==='delivered'&&Date.now()-Date.parse(order.deliveredAt)>4*3600000;
    let actions='';
    if(leader&&order.status==='requested')actions=button('Separar ferramenta','reserve',order.id);
    if(leader&&order.status==='reserved')actions=button('Registrar entrega física','deliver',order.id);
    if(leader&&order.status==='disputed')actions=button('Conferir retorno físico','return',order.id);
    if(!leader&&order.status==='delivered')actions=button('Recebi e conferi','accept',order.id)+button('Não recebi / item incorreto','reject',order.id);
    if(['requested','reserved'].includes(order.status))actions+=button('Cancelar solicitação','cancel',order.id);
    const title=order.status==='delivered'&&leader?'Aguardando aceite do colaborador':labels[order.status];
    return '<article class="ncf-order" data-order="'+esc(order.id)+'"><div class="ncf-order-top"><h3>'+esc(order.tool)+'</h3><span class="ncf-tag '+(order.status==='disputed'?'disputed':'')+'">'+esc(title)+'</span></div><p><strong>'+esc(order.cart)+'</strong> · '+order.qty+' unidade · '+esc(order.base)+'</p><p class="ncf-muted">Solicitado por '+esc(order.requesterEmail)+' em '+esc(date(order.requestedAt))+'</p>'+(order.deliveredAt?'<p class="ncf-muted">Entrega: '+esc(date(order.deliveredAt))+' por '+esc(order.deliveredBy)+'</p>':'')+(order.acceptedAt?'<p class="ncf-muted">Aceite: '+esc(date(order.acceptedAt))+' por '+esc(order.acceptedBy)+'</p>':'')+(order.disputeNote?'<p class="ncf-dispute">'+esc(order.disputeNote)+'</p>':'')+(overdue?'<p class="ncf-dispute">O aceite está pendente há mais de 4 horas. Confira a entrega; a NC permanece aberta.</p>':'')+'<div class="ncf-actions">'+actions+'</div>'+(pending?'<small>NC aberta até o recebimento ser confirmado.</small>':'')+'</article>';
  }
  function ledger(){return '<details class="ncf-ledger"><summary>Histórico de movimentações</summary><ol>'+state.data.events.filter(e=>e.base===state.base).map(e=>'<li><strong>'+esc(eventLabels[e.kind])+'</strong> · '+esc(e.tool||'')+(e.cart?' · '+esc(e.cart):'')+(e.note?'<p>'+esc(e.note)+'</p>':'')+'<small>'+esc(date(e.at))+' · '+esc(e.actorEmail)+(e.photo?'<a href="'+esc(e.photo)+'" target="_blank" rel="noopener noreferrer">Ver foto da ferramenta</a>':'')+(Number.isInteger(e.delta)?' · variação: '+(e.delta>0?'+':'')+e.delta:'')+'</small></li>').join('')+'</ol></details>'}
  function render(){
    const active=document.activeElement,focus=active?.closest('[data-ncf],.ncf-base'),parent=focus?.closest('#nc-workflow-root,#stock-control-root,#ncf-dialog-body');
    const expanded=Array.from(document.querySelectorAll('.ncf-ledger[open]')).map(n=>n.closest('[id]')?.id);
    renderContent();
    expanded.forEach(id=>document.getElementById(id)?.querySelector('.ncf-ledger')?.setAttribute('open',''));
    if(parent&&focus){const next=Array.from(document.getElementById(parent.id)?.querySelectorAll('[data-ncf],.ncf-base')||[]).find(n=>n.dataset.ncf===focus.dataset.ncf&&n.dataset.id===focus.dataset.id&&n.dataset.base===focus.dataset.base);if(next)next.focus({preventScroll:true})}
    if(state.data?.warnings?.length)document.querySelectorAll('.ncf-status').forEach(n=>{n.textContent=state.data.warnings.join(' ');n.dataset.error='true'});
    else if(state.data?.scopeNotice)message(state.data.scopeNotice);
  }
  function renderContent(){
    if(!state.data)return;
    if(mechanic){
      const root=document.getElementById('ncf-dialog-body');if(!document.getElementById('ncf-dialog').open)return;
      if(state.inbox){const deliveries=state.data.orders.filter(order=>order.status==='delivered');root.innerHTML='<h2>Conferir recebimentos</h2><p>Confira a ferramenta entregue. A NC será resolvida quando você aceitar.</p><p class="ncf-status" role="status"></p>'+deliveries.map(orderCard).join('')+(!deliveries.length?'<p>Todos os recebimentos foram conferidos.</p>':'');return;}
      const context=state.context,ncs=state.data.ncs.filter(n=>!context||(n.carrinho===context.cart&&(!context.tool||n.ferramenta===context.tool))),orders=state.data.orders.filter(o=>!context||o.cart===context.cart);
      const scopeBlocked=context&&state.data.actor.unassigned&&!(state.data.actor.carts||[]).includes(context.cart);
      let empty='Sem NC aberta nesta seleção.';
      if(context?.resolved)empty='Ocorrência resolvida. A ferramenta foi marcada como OK no checklist atual.';
      else if(scopeBlocked)empty='Confirme primeiro o check-in de retirada. Depois, use Resolver ferramenta encontrada na tela de confirmação. A NC anterior não impede concluir o checklist.';
      else if(context?.tool)empty='Esta NC não está mais aberta. Volte ao checklist e confira novamente o item.';
      root.innerHTML='<h2>'+(context?'Resolver NC do '+esc(context.cart):'NCs e reposições')+'</h2><p>Encontrou a ferramenta? Registre a conferência. Se recebeu outra unidade, confirme a entrega.</p><p class="ncf-status" role="status"></p>'+(state.pending.size?button('Conferir confirmação','reconcile'):'')+(context?'<p><strong>'+esc(context.tool||'Ocorrências deste carrinho')+'</strong></p>':'')+'<h3>Minhas solicitações</h3>'+orders.slice().reverse().map(orderCard).join('')+(!orders.length?'<p class="ncf-muted">Você ainda não tem solicitações nesta seleção.</p>':'')+'<h3>Ocorrências abertas</h3><div class="ncf-open-ncs">'+ncs.map(nc=>{
        const key=ncKey(nc),active=orders.find(o=>o.ncKey===key&&['requested','reserved','delivered','disputed'].includes(o.status));
        const found=nc.motivo==='faltando'&&nc.foundAllowed!==false;
        return '<article class="ncf-open-nc"><strong>'+esc(nc.carrinho)+' · '+esc(nc.ferramenta)+'</strong><p>'+(nc.motivo==='faltando'?'Em falta':'Avaria registrada')+'</p>'+(found?button('Ferramenta encontrada','found',key):'<p>Uma avaria precisa de reparo ou reposição.</p>')+(active?'<small>Reposição em andamento nesta solicitação.</small>':button('Solicitar 1 unidade','request',key))+'</article>';
      }).join('')+(!ncs.length?'<p>'+esc(empty)+'</p>':'')+'</div>'+(context?button('Voltar ao checklist','back-checklist'):'')+'<p class="ncf-muted">Encontrada fecha a falta após sua confirmação e mantém o saldo do carrinho mãe. Reposição só encerra a NC no aceite da entrega.</p>';return;
    }
    const scoped=state.data.orders.filter(o=>o.base===state.base&&(!state.history||(!state.historyCart||o.cart===state.historyCart)&&(!state.historyPerson||o.requesterEmail===state.historyPerson))),active=scoped.filter(o=>['requested','reserved','delivered','disputed'].includes(o.status));
    document.getElementById('nc-workflow-root').innerHTML='<div class="ncf-heading"><div><h1>Não conformidades</h1><p>Escolha Resolver NC. A reposição só encerra a ocorrência depois do aceite do mecânico.</p></div>'+baseControl()+'</div><p class="ncf-status" role="status"></p><ol class="ncf-steps"><li>Ação do líder</li><li>Entrega ao mecânico</li><li>Aceite e resolução</li></ol><div class="ncf-toolbar"><strong>'+active.length+' em andamento</strong>'+button(state.history?'Ver em andamento':'Ver histórico','history')+button('Atualizar','refresh')+'</div><div class="ncf-orders">'+(state.history?scoped.filter(o=>!active.includes(o)):active).slice().reverse().map(orderCard).join('')+'</div>'+(!active.length&&!state.history?'<div class="ncf-empty">Nenhuma reposição em andamento. Escolha Resolver NC em uma ocorrência abaixo.</div>':'')+'<h2>Ocorrências abertas</h2><div class="ncf-open-ncs">'+state.data.ncs.filter(n=>n.base===state.base).map(n=>'<article class="ncf-open-nc"><strong>'+esc(n.carrinho)+' · '+esc(n.ferramenta)+'</strong><p>'+(n.motivo==='faltando'?'Em falta':'Avaria registrada')+'</p><small>'+(active.some(o=>o.ncKey===ncKey(n))?'Reposição em andamento.':'Use Resolver NC para conferir ou repor esta ferramenta.')+'</small>'+'<button type="button" class="nc-resolve-entry" data-nc-leader-cart="'+esc(n.carrinho)+'" data-nc-leader-tool="'+esc(n.ferramenta)+'">Resolver NC</button>'+button('Investigar NC','investigate',n.carrinho)+'</article>').join('')+'</div>'+ledger();
    const rows=state.data.inventory[state.base]||[],pending=state.data.adjustments.filter(a=>a.base===state.base&&a.status==='pending');
    document.getElementById('stock-control-root').innerHTML='<div class="ncf-heading"><div><h1>Carrinho mãe</h1><p>Cada saída tem destino e recebimento. Ajustes exigem outra pessoa.</p></div>'+baseControl()+'</div><p class="ncf-status" role="status"></p><p class="ncf-stock-help">Separar reserva o saldo. Entregar dá uma única baixa. O aceite resolve a NC. Nenhuma recusa devolve saldo sem conferência física.</p><div class="ncf-table-scroll"><table><thead><tr><th>Ferramenta</th><th>Saldo registrado</th><th>Separado</th><th>Disponível</th><th>Aguardando aceite</th><th>Conferência</th></tr></thead><tbody>'+rows.map(row=>'<tr><th>'+esc(row.tool)+(row.quarantine?'<small>'+row.quarantine+' em quarentena</small>':'')+'</th><td>'+row.physical+'</td><td>'+row.reserved+'</td><td class="'+(row.available<=0?'ncf-zero':'')+'">'+row.available+'</td><td>'+row.pending+'</td><td>'+button('Informar contagem','count',row.tool,'data-base="'+esc(state.base)+'"')+'</td></tr>').join('')+'</tbody></table></div><h2>Divergências aguardando conferência</h2>'+pending.map(a=>'<article class="ncf-open-nc"><strong>'+esc(a.tool)+'</strong><p>Saldo no momento: '+a.previous+' · contado: '+a.counted+'</p><p>'+esc(a.note)+'</p><small>Informado por '+esc(a.requestedBy)+'</small>'+(state.data.actor.central&&state.data.actor.email!==a.requestedBy?button('Conferir e aprovar ajuste','approveCount',a.id):'<p class="ncf-muted">A gestão central deve conferir. Quem contou não pode aprovar o próprio ajuste.</p>')+'</article>').join('')+(!pending.length?'<p class="ncf-muted">Nenhuma divergência aguardando conferência.</p>':'')+ledger();
  }
  async function open(){const dialog=document.getElementById('ncf-dialog');if(!dialog.open)dialog.showModal();await refresh();render()}
  async function openInbox(){state.context=null;state.inbox=true;await open();}
  async function resolveTool(tool){
    state.inbox=false;
    state.context={cart:S.carrinho,tool,cartGeneration:_cartGeneration};state.freshCustody=true;
    await open();render();
  }
  function backToChecklist(){
    const context=state.context;
    if(context?.tool&&!context.resolved&&state.data&&(!state.data.actor.unassigned||state.data.actor.carts?.includes(context.cart))&&!state.data.ncs.some(n=>n.carrinho===context.cart&&n.ferramenta===context.tool)&&S.carrinho===context.cart&&_cartGeneration===context.cartGeneration){
      const current=S.ferramentas[context.tool];if(current?._persistent){S.ferramentas={...S.ferramentas,[context.tool]:{status:null,motivo:null}};updateStats();updateClProgress();renderCurrentCategory();updateNextBtn()}
    }
    document.getElementById('ncf-action').close();document.getElementById('ncf-dialog').close();state.context=null;
  }
  function form(kind,id,base){
    const order=state.data.orders.find(o=>o.id===id),nc=state.data.ncs.find(n=>ncKey(n)===id),adjustment=state.data.adjustments.find(a=>a.id===id);
    const title={found:'Confirmar ferramenta encontrada',request:'Solicitar reposição',deliver:'Registrar entrega física',accept:'Confirmar recebimento',reject:'Informar divergência',return:'Conferir retorno físico',cancel:'Cancelar solicitação',count:'Contar ferramenta',approveCount:'Aprovar conferência'}[kind];
    const info=order?order.cart+' · '+order.tool+' · '+order.qty+' unidade':nc?nc.carrinho+' · '+nc.ferramenta+' · 1 unidade':kind==='count'?base+' · '+id:adjustment?.tool||'';
    const checks={found:'Encontrei a ferramenta indicada, conferi que pertence a este carrinho e está em condição de uso.',request:'Vou receber esta ferramenta para o carrinho indicado.',deliver:'Entreguei fisicamente a ferramenta indicada ao solicitante.',accept:'Recebi 1 unidade, conferi a ferramenta e ela está em condição de uso.',return:'Conferi fisicamente o retorno da ferramenta indicada ao carrinho mãe.',approveCount:'Conferi a divergência antes de autorizar o ajuste.'};
    const modal=document.getElementById('ncf-action');modal.querySelector('.ncf-action-body').innerHTML='<h2>'+esc(title)+'</h2><p>'+esc(info)+'</p><form id="ncf-form"><p class="ncf-status" role="status"></p>'+(kind==='found'?'<label>Foto da ferramenta encontrada<input type="file" id="ncf-evidence-photo" accept="image/*" capture="environment" required></label>':'')+(checks[kind]?'<label class="ncf-check"><input type="checkbox" id="ncf-physical" required>'+checks[kind]+'</label>':'')+(kind==='count'?'<label>Quantidade contada fisicamente<input type="number" id="ncf-count" min="0" step="1" required></label>':'')+(['found','reject','cancel','count'].includes(kind)?'<label>'+ (kind==='found'?'Onde a ferramenta foi encontrada?':kind==='reject'?'O que aconteceu?':'Motivo da conferência')+'<textarea id="ncf-note" required minlength="5" maxlength="600"></textarea></label>':'')+(kind==='return'?'<label>Condição da ferramenta devolvida<select id="ncf-condition" required><option value="">Selecione</option><option value="usable">Correta e utilizável</option><option value="damaged">Danificada · separar em quarentena</option></select></label>':'')+'<button type="submit" class="ncf-primary">'+esc(title)+'</button></form>';
    document.getElementById('ncf-form').onsubmit=async event=>{event.preventDefault();if(state.busy)return;let photo='';if(kind==='found'){const file=document.getElementById('ncf-evidence-photo').files[0];if(!file||file.size>25*1024*1024){message('Anexe uma foto de até 25 MB.',true);return}try{photo=await fileToResizedDataUrl(file,960,0.65)}catch(_){message('Não foi possível preparar a foto.',true);return}}const props=order?{orderId:id,expectedVersion:order.version}:nc?{ncKey:id,...(kind==='found'?{}:{qty:1})}:kind==='count'?{base,tool:id,counted:Number(document.getElementById('ncf-count').value)}:{adjustmentId:id};const physical=document.getElementById('ncf-physical'),note=document.getElementById('ncf-note');if(physical)props.physicalConfirmed=physical.checked;if(note)props.note=note.value;if(photo)props.photo=photo;if(kind==='return')props.condition=document.getElementById('ncf-condition').value;const submit=event.target.querySelector('button');submit.disabled=true;try{if(await execute(kind,props))modal.close()}finally{submit.disabled=false}};
    modal.showModal();
  }
  function clearSession(){state.generation++;state.data=null;state.lastSnapshot='';state.loading=null;state.busy=false;state.pending.clear();state.pendingMeta.clear();state.context=null;state.inbox=false;sessionStorage.removeItem(tokenKey);sessionStorage.removeItem(pendingKey);document.getElementById('ncf-action')?.close();document.getElementById('ncf-dialog')?.close();document.querySelectorAll('#nc-workflow-root,#stock-control-root,#ncf-dialog-body').forEach(root=>root.replaceChildren())}
  function init(){
    document.body.classList.add('nc-flow-enabled');
    document.body.insertAdjacentHTML('beforeend','<dialog class="ncf-dialog" id="ncf-dialog"><div class="ncf-dialog-close">'+button('Fechar reposições','close')+'</div><div id="ncf-dialog-body"></div></dialog><dialog class="ncf-dialog ncf-action-dialog" id="ncf-action"><div class="ncf-dialog-close">'+button('Voltar','close-action')+'</div><div class="ncf-action-body"></div></dialog>');
    document.getElementById('ncf-dialog').setAttribute('aria-label','Reposições e recebimentos');document.getElementById('ncf-action').setAttribute('aria-label','Confirmação de etapa');
    if(mechanic){const home=document.getElementById('screen-tipo');home.insertAdjacentHTML('beforeend','<button type="button" class="ncf-entry" data-ncf="open">Reposições e recebimentos <span>Solicitar ferramenta ou confirmar uma entrega</span></button>');
      document.getElementById('screen-ok').insertAdjacentHTML('beforeend','<section id="ncf-after-checkin" hidden><p>Se encontrou uma ferramenta com NC, confirme agora o encerramento.</p>'+button('Resolver ferramenta encontrada','after-checkin')+'</section>');
      document.addEventListener('vammo:record-confirmed',event=>{if(event.detail.cart===S.carrinho&&event.detail.id===S._saved?.id)document.getElementById('ncf-after-checkin').hidden=event.detail.tipo!=='checkin'||!Object.values(S.ferramentas).some(value=>value?.status==='nao_ok'&&value.motivo==='faltando')});
      ['doLogout','trocarUsuario'].forEach(name=>{const original=window[name];window[name]=function(...args){clearSession();return original(...args)}});
    }else{
      document.getElementById('panel-nc').insertAdjacentHTML('afterbegin','<section class="ncf-root" id="nc-workflow-root"></section>');document.getElementById('panel-estoque').insertAdjacentHTML('afterbegin','<section class="ncf-root" id="stock-control-root"></section>');
      const oldShow=window.showPanel;window.showPanel=function(id){const result=oldShow(id);if(id==='nc'||id==='estoque')refresh();return result};
      window.abrirHistoricoNCs=function(cart='',person=''){state.history=true;state.historyCart=cart;state.historyPerson=person;if(cart)state.base=getCartBase(cart);showPanel('nc');refresh().then(render)};
      ['reporFerramenta','confirmRepor','executaRepor'].forEach(name=>{window[name]=()=>{showPanel('nc');message('A reposição agora exige solicitação e aceite do colaborador.')}});
      ['resetNCsOnly','resetTestData'].forEach(name=>{window[name]=()=>{showPanel('nc');message('O histórico é preservado. Resolva a ocorrência pelo recebimento da reposição.')}});
    }
    document.addEventListener('click',async event=>{const b=event.target.closest('[data-ncf]');if(!b||b.disabled)return;const kind=b.dataset.ncf,id=b.dataset.id;if(kind==='investigate'&&!mechanic){VammoAgent.investigateCart(id);return}if(kind==='reconcile'){await refresh();return}if(kind==='back-checklist'){backToChecklist();return}if(kind==='after-checkin'&&mechanic){if(S._serverConfirmedId!==S._saved?.id)return;state.context={cart:S.carrinho,tool:'',cartGeneration:_cartGeneration};state.freshCustody=true;await open();render();return}if(kind==='open'){state.context=null;state.inbox=false;state.freshCustody=true;open();return}if(kind==='close'){document.getElementById('ncf-dialog').close();return}if(kind==='close-action'){if(!state.busy)document.getElementById('ncf-action').close();return}if(kind==='refresh'){refresh();return}if(kind==='history'){state.history=!state.history;state.historyCart='';state.historyPerson='';render();return}if(kind==='reserve'){const o=state.data.orders.find(o=>o.id===id);if(o)await execute('reserve',{orderId:id,expectedVersion:o.version});return}if(state.data)form(kind,id,b.dataset.base)});
    document.addEventListener('change',event=>{if(event.target.matches('.ncf-base')){state.base=event.target.value;render()}});
    document.addEventListener('vammo:logout',clearSession);
    setInterval(()=>{if(!document.getElementById('ncf-action').open&&(document.getElementById('ncf-dialog').open||document.querySelector('#panel-nc.active')||document.querySelector('#panel-estoque.active')))refresh()},10000);
  }
  function pendingFor(cart,tool){return [...state.pendingMeta.values()].find(meta=>meta.cart===cart&&(!tool||meta.tool===tool));}
  async function retryPending(cart,tool){const pending=pendingFor(cart,tool);return pending?execute(pending.kind,pending.props):false;}
  window.VammoNCFlow={open,openInbox,refresh,setCredential,resolveTool,execute,pendingFor,retryPending,data:()=>state.data};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
