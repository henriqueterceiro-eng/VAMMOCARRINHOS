/* Physical custody, repair and replacement live next to the existing phone list. */
(function () {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const states = {normal:'Operacional',damaged:'Avariado',repair:'Em conserto',configuring:'Aguardando configuração/testes',reserved:'Reservado — aguardando entrega',retired:'Baixado',offboarding:'Recolhido de desligado — aguardando reset'};
  const defects = {screen:'Tela/toque',battery:'Bateria/carga',connector:'Conector',no_power:'Não liga',liquid:'Líquido',housing:'Carcaça',other:'Outro'};
  const actions = {report:'Registrar avaria',approve:'Aprovar avaria',reject:'Recusar avaria',receive:'Receber aparelho avariado',reserve:'Reservar substituto',deliverReplacement:'Confirmar entrega do substituto',cancelReservation:'Cancelar reserva',sendRepair:'Enviar ao conserto',receiveRepair:'Receber do conserto',release:'Configurar, testar e liberar',retire:'Registrar baixa definitiva',collect:'Recolher celular de desligado',receiveCollected:'Receber celular recolhido',wipe:'Zerar o celular (reset de fábrica)',cancelOffboarding:'Cancelar recolhimento'};
  const context = {deviceId:'',item:null,detail:null,busy:false,generation:0,start:''};
  const day = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?value.slice(8,10)+'/'+value.slice(5,7)+'/'+value.slice(0,4):'';
  const offboardingCase = () => context.item?.lifecycle?.incident?.type==='offboarding';
  const pending = new Map(); let dialog, root;
  const data = () => VammoPhones.data();
  const api = (action, payload) => VammoPhones.request('phones.lifecycle.' + action, payload);
  const date = value => value ? new Date(value).toLocaleString('pt-BR') : '';
  const button = (label, action, attrs='') => '<button type="button" data-pl="'+action+'" '+attrs+'>'+esc(label)+'</button>';
  const field = (text, element) => '<label>'+esc(text)+element+'</label>';
  const physical = text => '<label class="pl-check"><input type="checkbox" id="pl-physical" required><span>'+esc(text)+'</span></label>';
  function message(text, error=false) { const node=root.querySelector('[role=status]');if(node){node.textContent=text;node.dataset.error=String(error);} }
  function frame(html) { const off=context.start==='collect'||offboardingCase();root.innerHTML='<h2 id="phone-life-title">'+(off?'Recolhimento por desligamento':'Avaria e conserto')+'</h2><p class="pl-identity">'+esc(context.item?.number||context.deviceId)+' · '+esc(context.item?.lifecycle?.id||(off?'Novo recolhimento':'Novo registro de avaria'))+'</p><p role="status" class="pl-message"></p>'+html; }
  function itemNow() { context.item=data().devices.find(item=>item.deviceId===context.deviceId);return context.item; }
  async function open(id, start='') {
    if(context.busy)return;context.generation++;context.deviceId=id;context.detail=null;context.start=start;
    const item=itemNow();if(!item)return;if(!dialog.open)dialog.showModal();
    // From the dismissal warning on the card: straight to the collection form.
    if(start==='collect'&&item.ownerEmail&&(!item.lifecycle||item.lifecycle.status==='normal')&&!item.lifecyclePending&&!pending.has(item.deviceId))return collectForm();
    await load();
  }
  async function load() {
    const generation=context.generation,item=itemNow();if(!item)return frame('<p>Atualize a lista para conferir este aparelho.</p>');
    if(!item.lifecycle){if(item.lifecyclePending||pending.has(item.deviceId))return render();if(context.start==='collect'&&item.ownerEmail)collectForm();else reportForm();return;}
    frame('<p>Conferindo o histórico físico do aparelho…</p>');
    try { const result=await api('detail',{assetId:item.lifecycle.id});if(generation!==context.generation||!dialog.open)return;context.detail=result;render(); }
    catch(error){if(generation===context.generation&&dialog.open){frame('<p>Não foi possível conferir o histórico.</p>'+button('Tentar novamente','reload'));message(error.message,true);}}
  }
  function render() {
    const item=context.item,a=item?.lifecycle,c=a?.incident,central=!!data().actor?.central,uncertain=item?.lifecyclePending||pending.get(item?.deviceId);
    if(uncertain){frame('<h3>Etapa em conferência</h3><p>A entrega ou o recebimento ainda precisa de confirmação do servidor. Confira a mesma etapa antes de iniciar outra.</p>'+(uncertain.canReconcile===false?'<p>A gestão central ou o autor precisa conferir esta etapa.</p>':button('Conferir etapa pendente','reconcile')));return;}
    if(!a)return reportForm();
    let html='<div class="pl-situation"><strong>'+esc(states[a.status])+'</strong><span>'+esc(({employee:'Com o colaborador',base:'Na base',central:'Com a gestão central',repair:'Na assistência',retired:'Retirado de uso'})[a.custody])+'</span></div>';
    html+='<dl class="pl-details"><div><dt>Base</dt><dd>'+esc(a.base)+'</dd></div><div><dt>Serial</dt><dd>'+esc(a.serial||'Não informado')+'</dd></div><div><dt>IMEI</dt><dd>'+esc(a.imei||'Não informado')+'</dd></div></dl>';
    if(!a.serial&&!a.imei)html+='<p>Identifique fisicamente este aparelho com a etiqueta <strong>'+esc(a.id)+'</strong>. Ela será necessária para conferir o retorno quando não houver serial ou IMEI.</p>';
    const off=c?.type==='offboarding';
    if(off)html+='<section class="pl-case"><h3>Desligamento</h3><p>Colaborador: '+esc(c.originOwner)+'</p><p>'+(c.terminatedAt?'Desligado em '+esc(day(c.terminatedAt))+' no cadastro da manutenção.':'Recolhido sem o desligamento no cadastro da manutenção.')+'</p><p>'+esc(c.note)+'</p><p>Recolhido em '+esc(date(c.reportedAt))+' por '+esc(c.reportedBy)+'</p>'+(c.receivedAt?'<p>Recebido pela gestão central em '+esc(date(c.receivedAt))+'</p>':'')+(c.wipedAt?'<p>Reset de fábrica confirmado em '+esc(date(c.wipedAt))+' por '+esc(c.wipedBy)+(c.wipeNote?': '+esc(c.wipeNote):'')+'</p>':'')+(c.status==='canceled'?'<p class="pl-approval" data-state="rejected"><strong>Recolhimento cancelado</strong>: '+esc(c.cancelReason)+'</p>':'')+(c.provider?'<p>Assistência: '+esc(c.provider)+'</p>':'')+'</section>';
    else if(c)html+='<section class="pl-case"><h3>'+esc(defects[c.defect]||'Avaria')+'</h3><p>'+esc(c.note)+'</p><p>Responsável na avaria: '+esc(c.originOwner||'Sem responsável identificado')+'</p><p>Registrada em '+esc(date(c.reportedAt))+(c.reportedBy?' por '+esc(c.reportedBy):'')+'</p>'+approvalNote(c)+(c.provider?'<p>Assistência: '+esc(c.provider)+'</p>':'')+(c.service?'<p>Serviço: '+esc(c.service)+(c.formatted?' · Retornou formatado':'')+'</p>':'')+'</section>';
    html+='<div class="pl-actions">';
    if(a.status==='normal'){html+=button('Registrar nova avaria','report','class="phone-primary"');if(item.ownerEmail)html+=button(actions.collect,'collect');}
    if(a.status==='reserved'){
      html+='<p>Este substituto está reservado e ainda não foi entregue.</p>'+button('Abrir aparelho avariado','original');
    }else if(c&&a.status==='damaged'&&c.approval==='pending'){
      if((data().actor?.approverBases||[]).includes(c.base))html+=button(actions.approve,'approve','class="phone-primary"')+button(actions.reject,'reject');
      else html+='<p>Depois da aprovação, a gestão central recebe o aparelho e encaminha ao conserto.</p>';
    }else if(central&&c){
      if((a.status==='damaged'||off&&a.status==='offboarding')&&!c.receivedAt)html+=button(off?actions.receiveCollected:actions.receive,'receive','class="phone-primary"');
      if(off&&a.status==='offboarding'&&c.receivedAt)html+=button(actions.wipe,'wipe','class="phone-primary"');
      if(!off&&c.receivedAt&&c.status==='open'&&c.replacementStatus==='none')html+=button(actions.reserve,'reserve','class="phone-primary"');
      if(c.replacementStatus==='reserved')html+='<p>Substituto reservado para <strong>'+esc(c.toEmail)+'</strong>. Ainda está com a gestão.</p>'+button(actions.deliverReplacement,'deliverReplacement','class="phone-primary"')+button(actions.cancelReservation,'cancelReservation');
      if(c.replacementStatus==='delivered')html+='<p>Substituto entregue a '+esc(c.toEmail)+' em '+esc(date(c.deliveredAt))+'.</p>';
      if(c.receivedAt&&['damaged','configuring','offboarding'].includes(a.status))html+=button(actions.sendRepair,'sendRepair');
      if(a.status==='repair')html+=button(actions.receiveRepair,'receiveRepair','class="phone-primary"');
      // A wiped or formatted phone goes back to the same Headwind registration through its own QR.
      if(a.status==='configuring'&&data().enrollment&&!item.missingRegistration)html+=button('QR para reativar no Headwind','qr');
      if(a.status==='configuring')html+=button(actions.release,'release','class="phone-primary"');
      if(c.receivedAt&&['damaged','configuring','offboarding'].includes(a.status)&&c.replacementStatus!=='reserved')html+=button(actions.retire,'retire');
      if(off&&a.status==='offboarding')html+=button(actions.cancelOffboarding,'cancelOffboarding');
    }else if(off&&a.status==='offboarding')html+='<p>O celular já saiu do nome do colaborador. A gestão central recebe, zera, reativa no Headwind e devolve ao estoque da base.</p>';
    else if(a.status!=='normal'&&a.status!=='retired')html+='<p>A gestão central confirma recebimento, substituição e conserto.</p>';
    html+='</div>';
    if(context.detail?.events?.length){html+='<details class="pl-history"><summary>Histórico do aparelho ('+context.detail.incidents.length+' ocorrência(s))</summary>'+context.detail.events.slice().reverse().map(event=>'<article><strong>'+esc(eventLabel(event))+'</strong><p>'+esc(date(event.at))+' · '+esc(event.actorEmail)+'</p><p>'+esc(eventText(event))+'</p>'+(event.photo?'<img alt="Foto da avaria registrada" src="'+esc(event.photo)+'">':'')+'</article>').join('')+'</details>';}
    frame(html);
  }
  function approvalNote(c){
    if(c.status==='rejected')return '<p class="pl-approval" data-state="rejected"><strong>Avaria recusada</strong> por '+esc(c.rejectedBy)+' em '+esc(date(c.rejectedAt))+': '+esc(c.rejectReason)+'</p>';
    if(c.approval==='pending')return '<p class="pl-approval" data-state="pending"><strong>Aguardando aprovação</strong> do coordenador de '+esc(c.base||'base')+' ou da gerência.</p>';
    if(c.approval==='approved')return '<p class="pl-approval" data-state="approved"><strong>Aprovada</strong> por '+esc(c.approvedBy)+' em '+esc(date(c.approvedAt))+(c.approvalNote?': '+esc(c.approvalNote):'')+'</p>';
    return '';
  }
  function eventText(event){const c=event.incident||{};return event.kind==='receiveRepair'&&c.service?c.service:event.kind==='sendRepair'&&c.repairNote?c.repairNote:event.kind==='reject'?c.rejectReason||'':event.kind==='approve'?c.approvalNote||'':event.kind==='wipe'?c.wipeNote||'Reset de fábrica confirmado.':event.kind==='cancelOffboarding'?c.cancelReason||'':c.note||'';}
  function eventLabel(event){return event.kind==='receive'&&event.incident?.type==='offboarding'?actions.receiveCollected:actions[event.kind]||'Movimentação do aparelho';}
  const newId=()=>crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
  // Offboarding: the leader (or central management) takes the phone back from a dismissed owner.
  function collectForm(){
    const item=context.item;context.start='collect';
    if(!item?.ownerEmail||item.lifecycle&&item.lifecycle.status!=='normal')return render();
    const flag=item.offboarding,person=data().people.find(p=>p.email===item.ownerEmail);
    frame('<h3>'+esc(actions.collect)+'</h3><p>Colaborador: <strong>'+esc(person?.name||item.ownerEmail)+'</strong> · '+esc(item.ownerEmail)+'</p>'+
      (flag?'<p>Desligado em <strong>'+esc(day(flag.terminatedAt))+'</strong> no cadastro da manutenção. Prazo de recolhimento: '+esc(day(flag.deadline))+(flag.overdue?' (atrasado '+flag.daysLate+' dia(s))':'')+'.</p>':'<p class="phone-warning">O cadastro da manutenção ainda não mostra o desligamento desta pessoa. Informe o motivo do recolhimento.</p>')+
      '<form>'+field(flag?'Observação (opcional)':'Motivo do recolhimento','<textarea id="pl-note" maxlength="500"'+(flag?'':' minlength="3" required')+'></textarea>')+physical('Recebi fisicamente este celular do colaborador desligado.')+
      '<p>O celular sai do nome do colaborador e fica indisponível até a gestão central receber, zerar e testar.</p><button type="submit" class="phone-primary">Recolher celular</button>'+(item.lifecycle?button('Voltar ao aparelho','back'):'')+'</form>');
    root.querySelector('form').onsubmit=event=>{event.preventDefault();execute({kind:'collect',deviceId:item.deviceId,expectedDeviceVersion:item.version,expectedOwnerEmail:item.ownerEmail,expectedSerial:item.serial||'',physicalConfirmed:!!root.querySelector('#pl-physical')?.checked,note:root.querySelector('#pl-note').value.trim()});};
  }
  // QR with the same registration name: the wiped phone returns to its own Headwind record.
  async function showQr(){
    if(context.busy)return;const generation=context.generation,item=context.item;context.busy=true;
    frame('<h3>QR para reativar no Headwind</h3><p>Gerando o QR deste cadastro…</p>');
    try{const result=(await VammoPhones.request('phones.enroll',{operationId:newId(),mode:'reenroll',deviceId:item.deviceId})).enrolled;if(generation!==context.generation||!dialog.open)return;
      frame('<h3>QR para reativar no Headwind</h3>'+VammoPhones.qrHtml(result,true)+'<div class="pl-actions">'+button(actions.release,'release','class="phone-primary"')+button('Voltar ao aparelho','back')+'</div>');}
    catch(error){if(generation===context.generation&&dialog.open){frame('<h3>QR para reativar no Headwind</h3><div class="pl-actions">'+button('Tentar novamente','qr')+button('Voltar ao aparelho','back')+'</div>');message(error.message,true);}}
    finally{context.busy=false;}
  }
  function reportForm() {
    const item=context.item;
    if(item?.lifecycle&&item.lifecycle.status!=='normal')return render();
    frame('<h3>Registrar avaria</h3><p>Informe o defeito deste aparelho. A avaria segue para aprovação do coordenador da base ou da gerência; o responsável é preservado até o recebimento físico pela gestão.</p><form>'+field('Defeito','<select id="pl-defect" required><option value="">Selecione</option>'+Object.entries(defects).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select>')+field('O que aconteceu?','<textarea id="pl-note" minlength="3" maxlength="500" required></textarea>')+(!item.base?field('Base de origem','<select id="pl-base" required><option value="">Selecione</option>'+data().bases.map(base=>'<option>'+esc(base)+'</option>').join('')+'</select>'):'')+field('Foto da avaria (opcional)','<input type="file" id="pl-photo" accept="image/*" capture="environment"><img id="pl-preview" alt="Foto da avaria" hidden>')+'<button type="submit" class="phone-primary">Registrar avaria</button></form>'+(item.ownerEmail?'<div class="pl-actions pl-alt"><p>O colaborador foi desligado? Recolha o celular em vez de registrar avaria.</p>'+button(actions.collect,'collect')+'</div>':''));
    const form=root.querySelector('form'),generation=context.generation;let photo='',photoReady=true,photoGeneration=0;
    root.querySelector('#pl-photo').onchange=async event=>{
      const current=++photoGeneration;photo='';photoReady=false;root.querySelector('#pl-preview').hidden=true;form.querySelector('[type=submit]').disabled=true;
      try{if(!event.target.files[0])return;const result=await resizePhoto(event.target.files[0]);if(generation!==context.generation||current!==photoGeneration||!form.isConnected)return;photo=result;const preview=root.querySelector('#pl-preview');preview.src=result;preview.hidden=false;message('Foto pronta para registrar.');}
      catch(error){if(form.isConnected)message(error.message,true);}
      finally{if(form.isConnected&&current===photoGeneration){photoReady=true;form.querySelector('[type=submit]').disabled=false;}}
    };
    form.onsubmit=event=>{event.preventDefault();if(!photoReady)return;execute({kind:'report',deviceId:item.deviceId,expectedDeviceVersion:item.version,expectedOwnerEmail:item.ownerEmail||'',expectedSerial:item.serial||'',base:item.base||root.querySelector('#pl-base')?.value,defect:root.querySelector('#pl-defect').value,note:root.querySelector('#pl-note').value.trim(),photo});};
  }
  async function resizePhoto(file){
    if(!file.type.startsWith('image/')||file.size>25*1024*1024)throw new Error('Escolha uma foto de até 25 MB.');
    const url=URL.createObjectURL(file),image=new Image();
    try{image.src=url;await image.decode();for(const size of [640,480,320,240]){const scale=Math.min(1,size/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);const result=canvas.toDataURL('image/jpeg',0.55);canvas.width=canvas.height=0;if(result.length<=28000)return result;}throw new Error('A foto ficou grande. Aproxime a câmera do defeito e tire outra.');}finally{URL.revokeObjectURL(url);}
  }
  const deviceSearch=device=>[device.imei,device.ownerEmail,device.deviceId,device.lifecycle?.id,device.model].filter(Boolean).join(' ');
  function candidates(incident, repair=false){return data().devices.filter(device=>!device.ownerEmail&&!device.pending&&!device.lifecyclePending&&device.syncStatus==='confirmed'&&(repair?(!device.registrationCandidateFor||device.registrationCandidateFor===context.item.lifecycle.id)&&(!device.lifecycle||device.lifecycle.id===context.item.lifecycle.id):!device.registrationCandidateFor&&device.deviceId!==context.deviceId&&(!device.lifecycle||device.lifecycle.status==='normal'))&&(data().actor?.central||!device.base||device.base===incident.base));}
  function stageForm(kind){
    const item=context.item,a=item.lifecycle,c=a.incident,off=c?.type==='offboarding',title=kind==='receive'&&off?actions.receiveCollected:actions[kind];let html='<h3>'+esc(title)+'</h3><form>';
    if(kind==='approve')html+='<p>Defeito relatado: <strong>'+esc(defects[c.defect]||'Avaria')+'</strong>. '+esc(c.note)+'</p>'+field('Observação (opcional)','<textarea id="pl-note" maxlength="500"></textarea>')+'<p>Com a aprovação, a gestão central pode receber o aparelho e encaminhá-lo ao conserto. Ele passa a contar como aguardando conserto em '+esc(c.base)+'.</p>';
    if(kind==='reject')html+=field('Motivo da recusa','<textarea id="pl-note" minlength="3" maxlength="500" required></textarea>')+'<p>O aparelho volta a ficar operacional com o mesmo responsável. A recusa fica no histórico do aparelho.</p>';
    if(kind==='receive')html+=off?'<p>O celular recolhido do colaborador desligado fica com a gestão central até ser zerado, reativado e testado.</p>'+physical('Recebi e conferi fisicamente este celular recolhido.'):'<p>O responsável anterior fica no histórico. O aparelho recebido fica indisponível, com a gestão central.</p>'+physical('Recebi e conferi fisicamente este aparelho avariado.');
    if(kind==='wipe')html+='<p>O Headwind deste servidor não apaga celulares à distância: o reset é feito no próprio aparelho.</p><ol class="pl-steps"><li>Em Configurações › Contas, confira se há conta Google. Se houver, remova antes do reset; senão o celular pede a conta do ex-colaborador ao religar.</li><li>As configurações do Headwind bloqueiam a restauração pelo menu. Toque longo no ícone de chave do Headwind, digite a senha de administrador da configuração e remova as restrições, ou use o modo de recuperação pelos botões.</li><li>Restaure os dados de fábrica pelo menu de Configurações do Android.</li></ol>'+
      '<label class="pl-check"><input type="checkbox" id="pl-account" required><span>Conferi que não havia conta Google no aparelho, ou removi antes do reset.</span></label>'+field('Observação (opcional)','<textarea id="pl-note" maxlength="500"></textarea>')+physical('Fiz a restauração de fábrica neste celular.')+'<p>Depois do reset, o celular fica aguardando reativação e testes, sem ser oferecido para entrega.</p>';
    if(kind==='cancelOffboarding')html+='<p>Use quando o recolhimento foi um engano. O celular volta ao estoque da base, sem responsável; para devolver à mesma pessoa, use Alterar responsável.</p>';
    if(kind==='reserve'){
      const choices=candidates(c),people=data().people.filter(p=>p.active!==false&&(!p.base||p.base===c.base));
      html+=field('Aparelho substituto','<select id="pl-replacement" required><option value="">Selecione</option>'+choices.map(device=>'<option value="'+esc(device.deviceId)+'" data-search="'+esc(deviceSearch(device))+'">'+esc(device.number+' · '+(device.serial||'serial não informado')+' · '+(device.base||'Sem equipe'))+'</option>').join('')+'</select>')+field('Destinatário após a entrega','<select id="pl-recipient" required><option value="">Selecione</option>'+people.map(p=>'<option value="'+esc(p.email)+'" '+(p.email===c.originOwner?'selected':'')+'>'+esc(VammoPhones.personLabel(p))+'</option>').join('')+'</select>')+physical('Conferi a identificação física do substituto e ele está sob minha custódia, aguardando entrega.')+'<p>A reserva não entrega o celular ao colaborador. Na entrega, o vínculo será atribuído à base '+esc(c.base)+'.</p>';
      if(!choices.length)html+='<p>Nenhum substituto disponível nesta base. Cadastre e confira um aparelho sem responsável.</p>';
    }
    if(kind==='deliverReplacement')html+='<p>Substituto: <strong>'+esc(data().devices.find(d=>d.lifecycle?.id===c.replacementId)?.number||c.replacementId)+'</strong></p><p>Destinatário: <strong>'+esc(c.toEmail)+'</strong></p>'+physical('Entreguei fisicamente o aparelho substituto ao colaborador indicado.');
    if(['sendRepair','receiveRepair','release','cancelReservation','retire','cancelOffboarding'].includes(kind))html+=field(kind==='receiveRepair'?'Serviço realizado':kind==='release'?'Configuração e testes realizados':kind==='cancelOffboarding'?'Motivo do cancelamento':'Motivo ou observação','<textarea id="pl-note" minlength="3" maxlength="500" required></textarea>');
    if(kind==='sendRepair')html+=field('Assistência ou responsável pelo conserto','<input id="pl-provider" minlength="3" maxlength="500" required>')+physical('Conferi o aparelho físico e seu envio para a assistência indicada.');
    if(kind==='receiveRepair')html+='<label class="pl-check"><input type="checkbox" id="pl-formatted"><span>O aparelho retornou formatado.</span></label>'+physical('Recebi e conferi fisicamente o aparelho que voltou do conserto.')+'<p>Ele ficará aguardando configuração e testes, sem ser oferecido para entrega.</p>';
    if(kind==='release')html+=field('Cadastro atual no Headwind','<select id="pl-current-device" required><option value="">Selecione o cadastro após o conserto</option>'+candidates(c,true).map(device=>'<option value="'+esc(device.deviceId)+'" data-search="'+esc(deviceSearch(device))+'" '+(device.deviceId===item.deviceId?'selected':'')+'>'+esc(device.number+' · '+(device.serial||'serial não informado'))+'</option>').join('')+'</select>')+'<div id="pl-tag-wrap">'+field('Patrimônio conferido na etiqueta física','<input id="pl-tag" placeholder="'+esc(a.id)+'" autocomplete="off">')+'<p>Sem serial ou IMEI comparáveis, confira a etiqueta no aparelho e digite '+esc(a.id)+'.</p></div><label class="pl-check"><input type="checkbox" id="pl-tests" required><span>Configurei o aparelho e conferi tela, toque, carga e comunicação com o Headwind.</span></label>'+physical(off?'Conferi que este é o mesmo celular recolhido e que ele pode voltar ao estoque disponível.':'Conferi que o aparelho reparado é este mesmo patrimônio e pode voltar ao estoque disponível.')+(off&&data().enrollment?'<p>Depois do reset, reative o celular pelo QR (botão QR para reativar no Headwind) antes dos testes.</p>':'');
    if(kind==='retire')html+='<p>A baixa retira este aparelho definitivamente do uso e mantém suas avarias no histórico.</p>'+physical('Conferi o aparelho e autorizo sua retirada definitiva de uso.');
    html+='<button type="submit" class="phone-primary">'+esc(title)+'</button>'+button('Voltar ao aparelho','back')+'</form>';frame(html);
    VammoPhones.searchable(root.querySelector('#pl-replacement'),'Buscar por nome, serial, IMEI ou código');
    VammoPhones.searchable(root.querySelector('#pl-recipient'),'Buscar por nome ou e-mail');
    VammoPhones.searchable(root.querySelector('#pl-current-device'),'Buscar por nome, serial, IMEI ou código');
    if(kind==='release'){
      const updateIdentity=()=>{const selected=data().devices.find(device=>device.deviceId===root.querySelector('#pl-current-device').value),norm=value=>String(value||'').trim().toUpperCase(),matched=selected&&(a.serial&&selected.serial&&norm(a.serial)===norm(selected.serial)||a.imei&&selected.imei&&norm(a.imei)===norm(selected.imei));root.querySelector('#pl-tag-wrap').hidden=!!matched;root.querySelector('#pl-tag').required=!matched;};
      root.querySelector('#pl-current-device').onchange=updateIdentity;updateIdentity();
    }
    root.querySelector('form').onsubmit=event=>{
      event.preventDefault();const cmd={kind,assetId:a.id,expectedVersion:a.version,physicalConfirmed:!!root.querySelector('#pl-physical')?.checked};
      if(root.querySelector('#pl-note'))cmd.note=root.querySelector('#pl-note').value.trim();
      if(kind==='reserve'){const replacement=data().devices.find(d=>d.deviceId===root.querySelector('#pl-replacement').value);if(!replacement)return;Object.assign(cmd,{replacementDeviceId:replacement.deviceId,replacementVersion:replacement.version,replacementSerial:replacement.serial||'',toEmail:root.querySelector('#pl-recipient').value});}
      if(kind==='deliverReplacement')cmd.replacementAssetVersion=data().devices.find(d=>d.lifecycle?.id===c.replacementId)?.lifecycle.version;
      if(kind==='sendRepair')cmd.provider=root.querySelector('#pl-provider').value.trim();
      if(kind==='receiveRepair')cmd.formatted=root.querySelector('#pl-formatted').checked;
      if(kind==='wipe')cmd.accountChecked=root.querySelector('#pl-account').checked;
      if(kind==='release')Object.assign(cmd,{testsConfirmed:root.querySelector('#pl-tests').checked,currentDeviceId:root.querySelector('#pl-current-device').value,confirmAssetTag:root.querySelector('#pl-tag').value.trim()});
      execute(cmd);
    };
  }
  function savePending(){try{sessionStorage.setItem('vammo_phone_lifecycle_pending',JSON.stringify({email:data().actor?.email,entries:[...pending].map(([deviceId,p])=>[deviceId,{id:p.id,canReconcile:true}])}));}catch(_){}}
  function restorePending(){try{const saved=JSON.parse(sessionStorage.getItem('vammo_phone_lifecycle_pending')||'null');if(saved?.email===data().actor?.email)for(const [id,p] of saved.entries||[])if(!pending.has(id))pending.set(id,p);}catch(_){}}
  async function execute(command){
    if(context.busy)return;const id=crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');command={...command,operationId:id};
    pending.set(context.deviceId,{id,command,canReconcile:true});savePending();await submit(()=>api('execute',{command}));
  }
  async function reconcile(){
    const p=context.item?.lifecyclePending||pending.get(context.deviceId);if(!p)return;
    await submit(async()=>{try{return await api('reconcile',{operationId:p.id});}catch(error){const original=pending.get(context.deviceId);if(error.code==='NOT_FOUND'&&original?.command)return api('execute',{command:original.command});throw error;}});
  }
  async function submit(action){
    if(context.busy)return;context.busy=true;const generation=context.generation,controls=[...dialog.querySelectorAll('button,input,select,textarea')].map(node=>[node,node.disabled]);controls.forEach(([node])=>node.disabled=true);message('Registrando e conferindo esta etapa…');
    let error;
    try{const result=await action();if(generation!==context.generation)return;if(!result.confirmed)throw new Error('A etapa ainda não foi confirmada.');const assetId=context.item?.lifecycle?.id;pending.delete(context.deviceId);savePending();await VammoPhones.refresh();if(generation!==context.generation)return;if(!data().devices.some(item=>item.deviceId===context.deviceId)){const current=data().devices.find(item=>item.lifecycle?.id===assetId);if(current)context.deviceId=current.deviceId;}itemNow();await load();message('Etapa registrada e confirmada.');}
    catch(caught){error=caught;if(generation!==context.generation)return;const uncertain=!caught.code||['PENDING_CONFIRMATION','SERVICE_UNAVAILABLE','MDM_UNAVAILABLE','BUSY','REQUEST_TIMEOUT','NETWORK_UNAVAILABLE'].includes(caught.code);if(!uncertain){pending.delete(context.deviceId);savePending();}await VammoPhones.refresh();if(generation!==context.generation)return;itemNow();if(context.item?.lifecyclePending||pending.has(context.deviceId))render();else if(['STALE_ASSET','STALE_DEVICE','NOT_FOUND','INVALID_STATE'].includes(caught.code))await load();message(caught.message,true);}
    finally{if(generation===context.generation){context.busy=false;controls.forEach(([node,disabled])=>{if(node.isConnected)node.disabled=disabled;});if(error)root.querySelectorAll('[type=submit]').forEach(node=>node.disabled=false);}}
  }
  function init(){
    dialog=document.createElement('dialog');dialog.id='phones-lifecycle-dialog';dialog.className='phones-dialog phone-lifecycle-dialog';dialog.setAttribute('aria-labelledby','phone-life-title');dialog.innerHTML='<div class="pl-close">'+button('Atualizar','reload')+button('Fechar','close')+'</div><div id="phone-life-body"></div>';document.body.append(dialog);root=dialog.querySelector('#phone-life-body');
    dialog.addEventListener('cancel',event=>{if(context.busy)event.preventDefault();else context.generation++;});
    document.addEventListener('click',async event=>{
      const entry=event.target.closest('[data-phone-lifecycle]');if(entry&&!entry.disabled){restorePending();return open(entry.dataset.phoneLifecycle,entry.dataset.lifeStart||'');}
      const action=event.target.closest('#phones-lifecycle-dialog [data-pl]');if(!action||action.disabled||context.busy)return;const kind=action.dataset.pl;
      if(kind==='close'){context.generation++;dialog.close();}else if(kind==='reload'){await VammoPhones.refresh();await load();}else if(kind==='back')render();else if(kind==='reconcile')await reconcile();else if(kind==='report')reportForm();else if(kind==='collect')collectForm();else if(kind==='qr')await showQr();else if(kind==='original'){const original=data().devices.find(d=>d.lifecycle?.id===context.item.lifecycle.incident?.assetId);if(original)open(original.deviceId);}else if(actions[kind])stageForm(kind);
    });
    document.addEventListener('vammo:logout',()=>{context.generation++;context.busy=false;context.item=null;context.detail=null;pending.clear();sessionStorage.removeItem('vammo_phone_lifecycle_pending');dialog.close();root.replaceChildren();dialog.querySelectorAll('button').forEach(node=>node.disabled=false);});
  }
  window.VammoPhoneLifecycle={open};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
