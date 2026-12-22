/* Deliveries and receipts use the authenticated cart API. The backend blocks
 * legacy stock/NC writers and commits each stage with its durable receipt. */
(function(){
  if(window.VAMMO_NC_FLOW===false)return;
  const mechanic=document.body.classList.contains('app-checkin'),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const state={data:null,base:'Mooca',history:false,historyCart:'',historyPerson:'',loading:null,busy:false,generation:0,pending:new Map()};
  const labels={requested:'Solicitada',reserved:'Separada',delivered:'Aguardando seu aceite',accepted:'Recebimento confirmado · NC resolvida',disputed:'Entrega em divergência',returned:'Retorno conferido · NC aberta',cancelled:'Solicitação cancelada'};
  const eventLabels={request:'Solicitação',reserve:'Separação',deliver:'Saída para entrega',accept:'Aceite do colaborador',reject:'Divergência no recebimento',return:'Retorno físico',cancel:'Cancelamento',count:'Contagem informada',approveCount:'Ajuste aprovado'};
  const tokenKey='vammo_nc_credential';
  const ncKey=nc=>[nc.carrinho,nc.ferramenta,nc.recId||nc.id||'',nc.ts||''].join('|');
  function claims(token){try{return JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))}catch(_){return null}}
  function credential(){if(!mechanic)return VammoPhones.credential();const token=sessionStorage.getItem(tokenKey)||'',p=claims(token);return p&&p.exp*1000>Date.now()+10000&&p.email===getStoredUser()?.email?token:''}
  function setCredential(token){if(mechanic)sessionStorage.setItem(tokenKey,token)}
  function date(at){return new Date(at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}
  function button(label,kind,id='',extra=''){return '<button type="button" data-ncf="'+kind+'" data-id="'+esc(id)+'" '+extra+'>'+esc(label)+'</button>'}
  function message(text,error=false){document.querySelectorAll('.ncf-status').forEach(node=>{node.textContent=text;node.dataset.error=String(error)})}
  async function api(action,payload={}){
    const token=credential();if(!token)throw Object.assign(new Error('Confirme sua conta para acessar solicitações e recebimentos.'),{code:'AUTH_REQUIRED'});
    if(getConfig().webhookUrl!==DEFAULT_WEBHOOK_URL)throw Object.assign(new Error('O servidor de recebimentos difere da integração oficial. Restaure a configuração do app antes de continuar.'),{code:'UNTRUSTED_SERVER'});
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
    try{const response=await fetch(getConfig().webhookUrl,{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...payload,_action:'ncFlow.'+action,credential:token,audience:mechanic?'mechanic':'leader'}),signal:controller.signal});
      if(!response.ok)throw new Error('O servidor não respondeu. Tente atualizar a consulta.');
      const result=await response.json();if(!result.ok)throw Object.assign(new Error(result.error?.message||'A consulta não foi concluída.'),{code:result.error?.code});return result;
    }catch(error){if(error.name==='AbortError')throw new Error('A confirmação demorou. Atualize a consulta antes de repetir a etapa.');if(error instanceof TypeError)throw new Error('Sem conexão com o servidor. A etapa só será confirmada quando a conexão voltar.');throw error;
    }finally{clearTimeout(timer)}
  }
  function auth(root){
    root.innerHTML='<h2>Confirme sua conta</h2><p>Solicitar e aceitar uma entrega exige identificar quem recebeu.</p><div class="ncf-google"></div><p class="ncf-status" role="status"></p>';
    if(!mechanic){VammoPhones.authorize(root.querySelector('.ncf-google'),refresh);return;}
    google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,callback:response=>{if(claims(response.credential)?.email!==getStoredUser()?.email){message('Use a mesma conta aberta no app.',true);return}setCredential(response.credential);refresh()}});
    google.accounts.id.renderButton(root.querySelector('.ncf-google'),{theme:'outline',size:'large'});
  }
  async function refresh(){
    if(!credential()){if(mechanic&&document.getElementById('ncf-dialog')?.open)auth(document.getElementById('ncf-dialog-body'));else if(!mechanic&&(document.querySelector('#panel-nc.active')||document.querySelector('#panel-estoque.active')))auth(document.querySelector('#panel-nc.active')?document.getElementById('nc-workflow-root'):document.getElementById('stock-control-root'));return;}
    if(state.loading)return state.loading;const generation=state.generation;
    state.loading=(async()=>{try{const data=await api('list');if(generation!==state.generation)return;const {serverTime,...content}=data,snapshot=JSON.stringify(content),changed=snapshot!==state.lastSnapshot;state.data=data;state.lastSnapshot=snapshot;if(!Object.keys(data.inventory).includes(state.base))state.base=Object.keys(data.inventory)[0]||'';if(changed)render()}catch(e){if(generation===state.generation){if(e.code==='AUTH_REQUIRED'){if(mechanic)sessionStorage.removeItem(tokenKey);auth(mechanic?document.getElementById('ncf-dialog-body'):document.querySelector('#panel-nc.active')?document.getElementById('nc-workflow-root'):document.getElementById('stock-control-root'))}message(e.message,true)}}finally{if(generation===state.generation)state.loading=null}})();return state.loading;
  }
  async function execute(kind,props){
    if(state.busy)return false;state.busy=true;message('Registrando a etapa…');const generation=state.generation,key=JSON.stringify({kind,...props});
    if(!state.pending.has(key))state.pending.set(key,window.crypto?.randomUUID?.()||'op_'+Date.now().toString(36)+'_'+Array.from(window.crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join(''));
    try{
      const data=await api('execute',{command:{kind,...props,operationId:state.pending.get(key)}});if(generation!==state.generation)return false;
      state.pending.delete(key);state.data=data;render();
      if(kind==='accept'&&mechanic&&S.carrinho===data.result.cart&&S.ferramentas[data.result.tool]?._persistent){S.ferramentas[data.result.tool]={status:'ok',motivo:null,_receiptId:data.result.id};updateStats();updateClProgress();renderCurrentCategory();updateNextBtn();salvaRascunho()}
      if(!mechanic){syncNCsComServidor(true);syncEstoqueFromGAS()}
      message(kind==='accept'?'Recebimento registrado. A ocorrência vinculada foi resolvida.':kind==='deliver'?'Entrega registrada. A NC continua aberta até o aceite do colaborador.':'Etapa registrada.');return true;
    }catch(e){if(e.code&&!['COMMIT_UNCONFIRMED','SERVICE_UNAVAILABLE','BUSY','AUTH_UNAVAILABLE'].includes(e.code))state.pending.delete(key);if(generation===state.generation){if(e.code==='STALE_ORDER'||e.code==='STALE_COUNT')await refresh();message(e.message,true)}return false}
    finally{if(generation===state.generation)state.busy=false;}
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
  function ledger(){return '<details class="ncf-ledger"><summary>Histórico de movimentações</summary><ol>'+state.data.events.filter(e=>e.base===state.base).map(e=>'<li><strong>'+esc(eventLabels[e.kind])+'</strong> · '+esc(e.tool||'')+(e.cart?' · '+esc(e.cart):'')+'<small>'+esc(date(e.at))+' · '+esc(e.actorEmail)+(Number.isInteger(e.delta)?' · variação: '+(e.delta>0?'+':'')+e.delta:'')+'</small></li>').join('')+'</ol></details>'}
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
    if(mechanic){const root=document.getElementById('ncf-dialog-body');if(!document.getElementById('ncf-dialog').open)return;const ncs=state.data.ncs,orders=state.data.orders;root.innerHTML='<h2>Reposições e recebimentos</h2><p>Peça uma ferramenta para uma NC aberta e confirme o que recebeu.</p><p class="ncf-status" role="status"></p><h3>Minhas solicitações</h3>'+orders.slice().reverse().map(orderCard).join('')+(!orders.length?'<p class="ncf-muted">Você ainda não tem solicitações.</p>':'')+'<h3>Solicitar para uma NC</h3><div class="ncf-open-ncs">'+ncs.map(nc=>{const key=ncKey(nc),active=orders.find(o=>o.ncKey===key&&['requested','reserved','delivered','disputed'].includes(o.status));return '<article class="ncf-open-nc"><strong>'+esc(nc.carrinho)+' · '+esc(nc.ferramenta)+'</strong><p>'+(nc.motivo==='faltando'?'Em falta':'Avaria registrada')+'</p>'+(active?'<small>Reposição em andamento nesta solicitação.</small>':button('Solicitar 1 unidade','request',key))+'</article>'}).join('')+(!ncs.length?'<p>Sem NC aberta na sua base.</p>':'')+'</div><p class="ncf-muted">Uma NC nova aparece aqui depois de o registro do checklist ser confirmado. A solicitação identifica quem vai receber e o carrinho de destino.</p>';return;}
    const scoped=state.data.orders.filter(o=>o.base===state.base&&(!state.history||(!state.historyCart||o.cart===state.historyCart)&&(!state.historyPerson||o.requesterEmail===state.historyPerson))),active=scoped.filter(o=>['requested','reserved','delivered','disputed'].includes(o.status));
    document.getElementById('nc-workflow-root').innerHTML='<div class="ncf-heading"><div><h1>Reposições com aceite</h1><p>O líder entrega. O colaborador confere. A NC fecha no aceite.</p></div>'+baseControl()+'</div><p class="ncf-status" role="status"></p><ol class="ncf-steps"><li>Solicitação</li><li>Separação</li><li>Entrega</li><li>Aceite e resolução</li></ol><div class="ncf-toolbar"><strong>'+active.length+' em andamento</strong>'+button(state.history?'Ver em andamento':'Ver histórico','history')+button('Atualizar','refresh')+'</div><div class="ncf-orders">'+(state.history?scoped.filter(o=>!active.includes(o)):active).slice().reverse().map(orderCard).join('')+'</div>'+(!active.length&&!state.history?'<div class="ncf-empty">Nenhuma reposição em andamento. O mecânico pode solicitar no próprio app.</div>':'')+'<h2>Ocorrências abertas</h2><div class="ncf-open-ncs">'+state.data.ncs.filter(n=>n.base===state.base).map(n=>'<article class="ncf-open-nc"><strong>'+esc(n.carrinho)+' · '+esc(n.ferramenta)+'</strong><p>'+(n.motivo==='faltando'?'Em falta':'Avaria registrada')+'</p><small>'+(active.some(o=>o.ncKey===ncKey(n))?'Reposição em andamento.':'Aguardando solicitação do colaborador.')+'</small>'+button('Investigar NC','investigate',n.carrinho)+'</article>').join('')+'</div>'+ledger();
    const rows=state.data.inventory[state.base]||[],pending=state.data.adjustments.filter(a=>a.base===state.base&&a.status==='pending');
    document.getElementById('stock-control-root').innerHTML='<div class="ncf-heading"><div><h1>Carrinho mãe</h1><p>Cada saída tem destino e recebimento. Ajustes exigem outra pessoa.</p></div>'+baseControl()+'</div><p class="ncf-status" role="status"></p><p class="ncf-stock-help">Separar reserva o saldo. Entregar dá uma única baixa. O aceite resolve a NC. Nenhuma recusa devolve saldo sem conferência física.</p><div class="ncf-table-scroll"><table><thead><tr><th>Ferramenta</th><th>Saldo registrado</th><th>Separado</th><th>Disponível</th><th>Aguardando aceite</th><th>Conferência</th></tr></thead><tbody>'+rows.map(row=>'<tr><th>'+esc(row.tool)+(row.quarantine?'<small>'+row.quarantine+' em quarentena</small>':'')+'</th><td>'+row.physical+'</td><td>'+row.reserved+'</td><td class="'+(row.available<=0?'ncf-zero':'')+'">'+row.available+'</td><td>'+row.pending+'</td><td>'+button('Informar contagem','count',row.tool,'data-base="'+esc(state.base)+'"')+'</td></tr>').join('')+'</tbody></table></div><h2>Divergências aguardando conferência</h2>'+pending.map(a=>'<article class="ncf-open-nc"><strong>'+esc(a.tool)+'</strong><p>Saldo no momento: '+a.previous+' · contado: '+a.counted+'</p><p>'+esc(a.note)+'</p><small>Informado por '+esc(a.requestedBy)+'</small>'+(state.data.actor.central&&state.data.actor.email!==a.requestedBy?button('Conferir e aprovar ajuste','approveCount',a.id):'<p class="ncf-muted">A gestão central deve conferir. Quem contou não pode aprovar o próprio ajuste.</p>')+'</article>').join('')+(!pending.length?'<p class="ncf-muted">Nenhuma divergência aguardando conferência.</p>':'')+ledger();
  }
  async function open(){const dialog=document.getElementById('ncf-dialog');if(!dialog.open)dialog.showModal();await refresh();render()}
  function form(kind,id,base){
    const order=state.data.orders.find(o=>o.id===id),nc=state.data.ncs.find(n=>ncKey(n)===id),adjustment=state.data.adjustments.find(a=>a.id===id);
    const title={request:'Solicitar reposição',deliver:'Registrar entrega física',accept:'Confirmar recebimento',reject:'Informar divergência',return:'Conferir retorno físico',cancel:'Cancelar solicitação',count:'Contar ferramenta',approveCount:'Aprovar conferência'}[kind];
    const info=order?order.cart+' · '+order.tool+' · '+order.qty+' unidade':nc?nc.carrinho+' · '+nc.ferramenta+' · 1 unidade':kind==='count'?base+' · '+id:adjustment?.tool||'';
    const checks={request:'Vou receber esta ferramenta para o carrinho indicado.',deliver:'Entreguei fisicamente a ferramenta indicada ao solicitante.',accept:'Recebi 1 unidade, conferi a ferramenta e ela está em condição de uso.',return:'Conferi fisicamente o retorno da ferramenta indicada ao carrinho mãe.',approveCount:'Conferi a divergência antes de autorizar o ajuste.'};
    const modal=document.getElementById('ncf-action');modal.querySelector('.ncf-action-body').innerHTML='<h2>'+esc(title)+'</h2><p>'+esc(info)+'</p><form id="ncf-form"><p class="ncf-status" role="status"></p>'+(checks[kind]?'<label class="ncf-check"><input type="checkbox" id="ncf-physical" required>'+checks[kind]+'</label>':'')+(kind==='count'?'<label>Quantidade contada fisicamente<input type="number" id="ncf-count" min="0" step="1" required></label>':'')+(['reject','cancel','count'].includes(kind)?'<label>'+ (kind==='reject'?'O que aconteceu?':'Motivo da conferência')+'<textarea id="ncf-note" required minlength="5" maxlength="600"></textarea></label>':'')+(kind==='return'?'<label>Condição da ferramenta devolvida<select id="ncf-condition" required><option value="">Selecione</option><option value="usable">Correta e utilizável</option><option value="damaged">Danificada · separar em quarentena</option></select></label>':'')+'<button type="submit" class="ncf-primary">'+esc(title)+'</button></form>';
    document.getElementById('ncf-form').onsubmit=async event=>{event.preventDefault();if(state.busy)return;const props=order?{orderId:id,expectedVersion:order.version}:nc?{ncKey:id,qty:1}:kind==='count'?{base,tool:id,counted:Number(document.getElementById('ncf-count').value)}:{adjustmentId:id};const physical=document.getElementById('ncf-physical'),note=document.getElementById('ncf-note');if(physical)props.physicalConfirmed=physical.checked;if(note)props.note=note.value;if(kind==='return')props.condition=document.getElementById('ncf-condition').value;const submit=event.target.querySelector('button');submit.disabled=true;try{if(await execute(kind,props))modal.close()}finally{submit.disabled=false}};
    modal.showModal();
  }
  function clearSession(){state.generation++;state.data=null;state.lastSnapshot='';state.loading=null;state.busy=false;state.pending.clear();sessionStorage.removeItem(tokenKey);document.getElementById('ncf-action')?.close();document.getElementById('ncf-dialog')?.close();document.querySelectorAll('#nc-workflow-root,#stock-control-root,#ncf-dialog-body').forEach(root=>root.replaceChildren())}
  function init(){
    document.body.classList.add('nc-flow-enabled');
    document.body.insertAdjacentHTML('beforeend','<dialog class="ncf-dialog" id="ncf-dialog"><div class="ncf-dialog-close">'+button('Fechar reposições','close')+'</div><div id="ncf-dialog-body"></div></dialog><dialog class="ncf-dialog ncf-action-dialog" id="ncf-action"><div class="ncf-dialog-close">'+button('Voltar','close-action')+'</div><div class="ncf-action-body"></div></dialog>');
    document.getElementById('ncf-dialog').setAttribute('aria-label','Reposições e recebimentos');document.getElementById('ncf-action').setAttribute('aria-label','Confirmação de etapa');
    if(mechanic){const home=document.getElementById('screen-tipo');home.insertAdjacentHTML('beforeend','<button type="button" class="ncf-entry" data-ncf="open">Reposições e recebimentos <span>Solicitar ferramenta ou confirmar uma entrega</span></button>');
      const oldSet=window.setTool;window.setTool=function(key,status){if(status==='ok'&&S.ferramentas[decodeURIComponent(key)]?._persistent){open();return}return oldSet(key,status)};
      ['doLogout','trocarUsuario'].forEach(name=>{const original=window[name];window[name]=function(...args){clearSession();return original(...args)}});
    }else{
      document.getElementById('panel-nc').insertAdjacentHTML('afterbegin','<section class="ncf-root" id="nc-workflow-root"></section>');document.getElementById('panel-estoque').insertAdjacentHTML('afterbegin','<section class="ncf-root" id="stock-control-root"></section>');
      const oldShow=window.showPanel;window.showPanel=function(id){const result=oldShow(id);if(id==='nc'||id==='estoque')refresh();return result};
      window.abrirHistoricoNCs=function(cart='',person=''){state.history=true;state.historyCart=cart;state.historyPerson=person;if(cart)state.base=getCartBase(cart);showPanel('nc');refresh().then(render)};
      ['reporFerramenta','confirmRepor','executaRepor'].forEach(name=>{window[name]=()=>{showPanel('nc');message('A reposição agora exige solicitação e aceite do colaborador.')}});
      ['resetNCsOnly','resetTestData'].forEach(name=>{window[name]=()=>{showPanel('nc');message('O histórico é preservado. Resolva a ocorrência pelo recebimento da reposição.')}});
    }
    document.addEventListener('click',async event=>{const b=event.target.closest('[data-ncf]');if(!b||b.disabled)return;const kind=b.dataset.ncf,id=b.dataset.id;if(kind==='investigate'&&!mechanic){VammoAgent.investigateCart(id);return}if(kind==='open'){open();return}if(kind==='close'){document.getElementById('ncf-dialog').close();return}if(kind==='close-action'){if(!state.busy)document.getElementById('ncf-action').close();return}if(kind==='refresh'){refresh();return}if(kind==='history'){state.history=!state.history;state.historyCart='';state.historyPerson='';render();return}if(kind==='reserve'){const o=state.data.orders.find(o=>o.id===id);if(o)await execute('reserve',{orderId:id,expectedVersion:o.version});return}if(state.data)form(kind,id,b.dataset.base)});
    document.addEventListener('change',event=>{if(event.target.matches('.ncf-base')){state.base=event.target.value;render()}});
    document.addEventListener('vammo:logout',clearSession);
    setInterval(()=>{if(!document.getElementById('ncf-action').open&&(document.getElementById('ncf-dialog').open||document.querySelector('#panel-nc.active')||document.querySelector('#panel-estoque.active')))refresh()},10000);
  }
  window.VammoNCFlow={open,refresh,setCredential};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
