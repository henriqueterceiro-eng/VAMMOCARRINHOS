// Situação do card na Gestão de celulares (30/12/2026): uma palavra e uma cor, do pior para o melhor.
// Os LIMITES (24 h sem sinal, 7 dias, bateria baixa) não moram aqui: chegam do servidor em item.alerts,
// os mesmos alertas do IAgo (AgentDomain.phoneAlerts). Aqui só se escolhe texto, cor, ordem e próximo passo.
(function (root) {
  'use strict';
  const RANK = { danger: 0, warning: 1, info: 2, neutral: 3, ok: 4 };
  // Filtros rápidos, na ordem da tela.
  const GROUPS = [
    { key: 'lost', label: 'Pode estar perdido', tone: 'danger' },
    { key: 'collect', label: 'Recolher de desligado', tone: 'danger' },
    { key: 'offline', label: 'Sem sinal', tone: 'warning' },
    { key: 'check', label: 'Conferir', tone: 'warning' },
    { key: 'damage', label: 'Avaria', tone: 'warning' },
    { key: 'away', label: 'Fora de uso', tone: 'info' },
    { key: 'ok', label: 'Em uso', tone: 'ok' }
  ];
  const AWAY = { repair: 'Em conserto', configuring: 'Aguardando configuração', reserved: 'Reservado para entrega', retired: 'Baixado', offboarding: 'Recolhido, aguardando reset' };
  const CUSTODY = { employee: 'com o colaborador', base: 'na base', central: 'com a gestão central', repair: 'na assistência', retired: 'retirado de uso' };
  // Divergências de cadastro, da mais grave para a mais leve: código do IAgo, título curto, explicação.
  const CHECK = [
    ['owner_conflict', 'Conferir responsável', 'O responsável registrado é diferente do que está no Headwind.'],
    ['hardware_changed', 'Conferir aparelho', 'O serial deste cadastro mudou: pode ser outro aparelho.'],
    ['duplicate_hardware', 'Cadastro duplicado', 'O mesmo serial ou IMEI aparece em mais de um cadastro.'],
    ['owner_directory', 'Conferir responsável', 'O responsável não está ativo no cadastro de colaboradores.'],
    ['owner_missing', 'Sem responsável', 'Ninguém está registrado como responsável por este celular.'],
    ['team_missing', 'Sem equipe', 'O celular não está vinculado a nenhuma base.'],
    ['team_conflict', 'Conferir equipe', 'A base do celular é diferente da base do responsável.']
  ];
  function since(ts, now) {
    const t = Number(ts); if (!t) return '';
    const minutes = Math.max(0, Math.floor((now - t) / 60000));
    if (minutes < 1) return 'há menos de 1 min';
    if (minutes < 60) return 'há ' + minutes + ' min';
    const hours = Math.floor(minutes / 60); if (hours < 24) return 'há ' + hours + ' h';
    const days = Math.floor(hours / 24); return 'há ' + days + (days === 1 ? ' dia' : ' dias');
  }
  // context: { now, stage (lifeStage do phones.js), pending, canApprove }
  function status(item, context) {
    const ctx = context || {}, now = ctx.now || Date.now();
    const alerts = Array.isArray(item.alerts) ? item.alerts : null; // null = servidor sem alertas: não inventa alarme
    const has = code => (alerts && alerts.find(alert => alert.code === code)) || null;
    const life = item.lifecycle && item.lifecycle.status, seen = since(item.lastUpdate, now);
    const signal = item.online ? 'Conectado agora' : seen ? 'Última conexão ' + seen : 'Nunca conectou';
    const make = (key, tone, icon, label, note, extra) => Object.assign({ key, tone, icon, label, note, next: '', primary: '', extras: [] }, extra || {});
    let st, check = null;
    if (ctx.stage === 'collect') st = make('collect', 'danger', 'userX', item.offboarding && item.offboarding.overdue ? 'Recolher: prazo vencido' : 'Recolher: desligado', signal);
    else if (AWAY[life]) st = make('away', 'info', 'box', AWAY[life], 'Aparelho ' + (CUSTODY[item.lifecycle.custody] || 'fora de uso') + '.');
    else if (ctx.stage === 'approval') st = make('damage', 'warning', 'wrench', 'Avaria aguardando aprovação', 'O conserto só segue depois da aprovação.',
      ctx.canApprove ? { primary: 'lifecycle', next: 'Aprove ou recuse em Avaria e conserto.' } : { next: 'Aguardando o coordenador da base ou a gerência aprovar.' });
    else if (life === 'damaged') st = make('damage', 'info', 'wrench', 'Avariado: aguardando conserto', 'Avaria aprovada; falta enviar para a assistência.', { primary: 'lifecycle' });
    else if (has('never_seen')) st = make('lost', 'danger', 'alert', 'Nunca conectou', 'O Headwind não tem nenhuma conexão deste aparelho.',
      { primary: 'help', next: 'Confira se o celular foi configurado e com quem ele está. Se ele não existe mais, peça a baixa à gestão central.' });
    else if (has('inactive')) st = make('lost', 'danger', 'alert', 'Pode estar perdido', 'Sem sinal ' + seen + '.',
      { primary: 'map', next: 'Pergunte ao responsável onde está o celular. Localizar mostra o último ponto recebido; o IAgo mostra quem usou por último.' });
    else if (has('offline')) st = make('offline', 'warning', 'wifiOff', 'Sem sinal', 'Última conexão ' + seen + '.',
      { primary: 'map', next: 'Peça para ligar o celular e conectar no Wi-Fi da base.' });
    else if ((check = alerts && CHECK.find(entry => has(entry[0])))) st = make('check', 'warning', 'help', check[1], check[2], { primary: 'help', next: has(check[0]).action || '' });
    else if (!alerts && (item.syncStatus === 'conflict' || item.syncStatus === 'hardware_changed')) st = make('check', 'warning', 'help', item.syncStatus === 'conflict' ? 'Conferir responsável' : 'Conferir aparelho',
      item.syncStatus === 'conflict' ? 'O responsável registrado é diferente do que está no Headwind.' : 'O serial deste cadastro mudou: pode ser outro aparelho.', { primary: 'help' });
    else if (ctx.pending) st = make('check', 'info', 'clock', 'Troca em conferência', 'A alteração de responsável aguarda confirmação.');
    else if (item.responsibilityStatus === 'awaiting_return') st = make('check', 'info', 'clock', 'Aguardando devolução', signal);
    else if (item.responsibilityStatus === 'available') st = make('away', 'neutral', 'box', 'Disponível na base', signal);
    else if (!alerts && !item.online) st = make('offline', 'neutral', 'wifiOff', 'Sem conexão recente', signal);
    else st = make('ok', 'ok', 'check', 'Em uso', signal);
    // A frase de baixo já fala do sinal? Então o card não repete a última conexão.
    st.signalInNote = st.note === signal || st.key === 'lost' || st.key === 'offline';
    const battery = has('battery');
    st.batteryTone = battery ? (battery.severity === 'critical' ? 'danger' : 'warning') : '';
    // A cor sozinha não diz nada a quem não sabe a regra: a bateria colorida leva palavra.
    st.batteryWord = battery ? (battery.severity === 'critical' ? 'acabando' : 'baixa') : '';
    if (alerts) {
      // Outros avisos do mesmo aparelho, em etiquetas menores; nada repete o título.
      const texts = new Set([st.label]), add = (tone, text) => { if (!texts.has(text)) { texts.add(text); st.extras.push({ tone, text }); } };
      if (has('battery_before_offline') && typeof item.battery === 'number') add('neutral', 'Sumiu com ' + item.battery + '% de bateria: pode só ter descarregado');
      // "Sem responsável" já está na linha do responsável; celular de desligado ou fora de uso não tem dono ativo por definição.
      const ownerKnown = st.key === 'collect' || st.key === 'away';
      CHECK.forEach(entry => {
        if (!has(entry[0]) || entry === check || entry[0] === 'owner_missing' || (ownerKnown && /^owner_|^team_/.test(entry[0]))) return;
        add('warning', entry[1]);
      });
      if (has('multiple_devices')) add('neutral', 'O responsável tem outro celular');
      if (has('clock_invalid')) add('neutral', 'Relógio do celular adiantado');
    }
    return st;
  }
  root.VammoPhoneStatus = { status, since, RANK, GROUPS };
})(typeof window !== 'undefined' ? window : globalThis);
