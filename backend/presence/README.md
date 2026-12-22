# Conector de gestão de celulares

Apps Script existente Vammo Presence. Reutiliza as propriedades de conexão com Headwind; senhas e tokens ficam no servidor. Os gatilhos e relatórios existentes em `Frota.gs` continuam funcionando.

## API

POST JSON com `Content-Type: text/plain;charset=UTF-8` na mesma URL `/exec` existente. `_action` aceita `phones.list`, `phones.location`, `phones.history`, `phones.transfer` e `phones.reconcile`. `credential` recebe o ID token Google do login do gestor. O servidor verifica a assinatura RSA com os certificados públicos do Google, audiência, emissor, validade e domínio Workspace. A biblioteca node-forge 1.4.5 está incluída em `Forge.gs`, com licença, para a verificação no runtime V8.

O papel e as equipes são definidos no servidor. A planilha de carrinhos fornece `Acessos` (Base, Email) e `Colaboradores` (Email, Nome, Base). Gestores centrais vêm de `CELULARES_ADMIN_EMAILS`, ou da lista inicial dos quatro administradores já usados pelo app. A coluna opcional `Ativo` dos colaboradores exclui destinatários marcados como inativos; ela não é uma integração automática com o RH.

Os supervisores recebem somente aparelhos de suas bases, incluindo aparelhos sem histórico de carrinho. A equipe inicial vem do colaborador cadastrado ou da configuração/grupo do Headwind. Após uma atribuição, o vínculo formal passa a ser a referência. Aparelhos sem equipe ficam disponíveis para regularização pela gestão central. A localização mantém o horário original recebido do agente, com cache de cinco minutos. Não é rastreamento em tempo real.

A configuração ou grupo **Mecânicos - São Bernardo** corresponde à base **SBC**, mesmo quando o colaborador não tem base preenchida. O reconhecimento ignora diferenças de acentuação, maiúsculas e espaços repetidos; o cadastro de equipe do colaborador e os vínculos formais existentes mantêm prioridade.

Desde a revisão de 21/12, a abertura da lista usa apenas posições já disponíveis no cache, sem aguardar os logs de GPS. `phones.location` consulta o aparelho escolhido, com filtro por número, limite de 50 eventos e cache de um minuto por ID/serial/número. A equipe, o responsável e a identidade física são conferidos antes e depois da busca. A configuração é lida uma vez por instância do gateway; não há leitura de propriedades para cada linha da lista.

## Transferência e devolução

O vínculo usa ID fixo do MDM, serial e versão. A alteração de responsável usa `POST /rest/private/devices/{id}/description`; preserva as observações. Ao confirmar uma atribuição, o número legível do dispositivo também é gerado pelo e-mail: `nome.sobrenome@vammo.com` vira `Nome Sobrenome`. O ID numérico fixo e o patrimônio são preservados. Se o nome estiver ocupado como número atual ou anterior de outro aparelho, recebe o sufixo do ID fixo. A reserva não altera número ou responsável; a entrega confirmada aplica ambos.

**Atualizar nome pelo e-mail** corrige um aparelho já atribuído, usando exclusivamente seu responsável atual verificado no servidor. Essa ação não registra outra entrega, não troca equipe/responsável, preserva a data anterior de atribuição e pode manter uma solicitação de devolução já aberta. O histórico registra número anterior e novo. Consultar a lista não renomeia aparelhos em lote.

A atualização do número usa o mesmo `PUT /rest/private/devices` do painel Headwind, com uma leitura fresca de configuração, grupos, IMEI configurado, telefone e campos personalizados para preservá-los. `oldNumber` mantém o caminho de comunicação até o aparelho sincronizar, e a tela indica essa pendência; não há outra renomeação durante uma migração anterior. O cache é invalidado inclusive após uma resposta perdida. Os vínculos legados de carrinho que usam esse número também são atualizados na confirmação. A conta do conector precisa das permissões `edit_device_desc` e `edit_devices`. Falta de permissão não aparece como sucesso; o app confere novamente responsável, serial e novo número antes de confirmar a operação.

A atribuição exige motivo, destinatário cadastrado e confirmação da entrega física. `return` solicita a devolução e mantém o responsável. `release` confirma o recebimento da devolução e remove o e-mail do responsável. `syncName` atualiza somente o nome a partir do responsável existente, sem solicitar uma nova entrega. Nenhum desligamento de pessoa provoca transferência automática: o app aponta o celular a recolher e o responsável só sai com o recolhimento registrado (ver Desligamento e cadastro com QR).

Antes de qualquer escrita no Headwind, a intenção é registrada com um ID de operação. Uma falha de rede fica pendente; `phones.reconcile` confere a mesma operação sem repetir uma escrita já aceita. Alterações concorrentes, mudança de serial e falta de permissão não viram confirmação de sucesso. O histórico mantém responsável anterior, novo responsável, motivo, autor, data e estado.

As abas `Celulares_Vinculos` e `Celulares_Historico` são criadas na primeira alteração na planilha indicada por `CELULARES_SHEET_ID` ou na planilha de relatórios `FROTA_SHEET_ID`. Se nenhuma existir, o conector cria uma planilha própria. Consultar a lista não cria registros nem altera aparelhos. Não ordenar ou editar manualmente os campos JSON dessas abas.

## Avaria, substituição e conserto

O botão **Avaria e conserto** de cada aparelho permite registrar defeito e foto opcional. Receber o avariado mantém a origem e o último responsável na ocorrência e retira o vínculo ativo, sem torná-lo disponível. A gestão central pode reservar um substituto sem atribuí-lo, inclusive vindo de outra base. Só **Confirmar entrega do substituto**, com conferência física, atribui o novo cadastro ao destinatário e à base da ocorrência.

Envio à assistência e entrega do substituto são independentes. O retorno fica em Aguardando configuração/testes, inclusive se formatado. **Configurar, testar e liberar** associa o cadastro atual do Headwind ao mesmo patrimônio após conferência de serial/IMEI ou etiqueta física quando não houver identificadores comparáveis. Identificadores divergentes não podem ser sobrepostos. Cadastros antigos vinculados deixam de contar como outra unidade e avarias de aparelhos removidos do MDM permanecem visíveis.

`PhonesLifecycle.gs` mantém o diário `Celulares_Patrimonio`, criado na primeira operação válida. Cada etapa local é uma linha confirmada; etapas com escrita no MDM registram antes uma intenção pendente e reutilizam os recibos de responsabilidade. O mesmo ScriptLock protege a etapa física e a alteração de responsável, com reentrada somente dentro da mesma execução. Falha de resposta ou confirmação local mantém o bloqueio e permite **Conferir etapa pendente** sem repetir a entrega. Transferência e localização comuns respeitam esses bloqueios.

Rotas privadas: `phones.lifecycle.execute`, `phones.lifecycle.reconcile` e `phones.lifecycle.detail`. A lista autenticada inclui situação física, avaria atual, custódia e etapa pendente. Supervisores registram e consultam suas bases; a gestão central confirma custódia, reservas, entregas, conserto e baixa definitiva. Fotos JPEG pequenas ficam no próprio diário autenticado, sem links públicos nem novos escopos do Drive. O GET `phones.health` fornece apenas capacidades do serviço.

Validação: `node local/phones-lifecycle.test.cjs` e `node local/phones-lifecycle-api.test.cjs`. Para o navegador, servir o app em 8796, iniciar `node local/browser-phones-lifecycle-server.cjs` (somente dados fictícios, escuta em `127.0.0.1:8797`), executar `local/browser-setup.js` e depois `local/browser-phones-lifecycle.js`. O cenário encaminha as chamadas privadas à fixture local e não acessa o Headwind real. O novo fluxo não é simulado pelo pacote offline atual; sua validação funcional usa esse servidor isolado.

## Aprovação da avaria

Avaria nova nasce `approval: 'pending'`; só coordenador da base ou gerência cadastrados em `Celulares_Aprovadores` executam `approve`/`reject` (`PhonesDomain.canApprove`). As outras etapas recusam com `APPROVAL_REQUIRED` enquanto a avaria estiver pendente. Ocorrências antigas sem o campo seguem aprovadas. `phones.access` devolve o ator (bases, `approverBases`, `manager`) para o login do gestor; `phones.approvers.save` cadastra ou remove (`remove: true`) e só aceita a gestão central. O diretório usa o cache `phones_directory_v2`, apagado a cada alteração do cadastro. `phones.health` informa `damageApproval`. Fluxo completo em `local/FLUXO-CELULARES-AVARIA-E-CONSERTO.md`; navegador: `local/browser-phones-approval.js`.

## Desligamento e cadastro com QR

`PhonesOffboarding.gs`. O servidor lê os desligados de `mechanics_r.employee` (ClickHouse, banco 137) pelo `POST /api/dataset` do Metabase, com a chave da propriedade `METABASE_API_KEY`. Entra o e-mail @vammo.com cujas linhas todas (última versão por `_peerdb_version`) têm `terminated_at` real (depois de 2000-01-01, data sentinela fica fora) e não futuro. A resposta fica no cache `phones_terminated_v1` (6 h), renovada depois de 2 h. Falha é registrada no log com a primeira linha do erro e devolve a última resposta com `stale: true` e `error`; sem resposta guardada, devolve `checkedAt` vazio. Depois de uma falha, `phones_terminated_wait` segura novas consultas por 10 min. Perto do teto de 2.000 linhas (≥ 1.990), a resposta vem com `incomplete: true` e é registrada no log.

`phones.list` marca `device.offboarding` (`terminatedAt`, prazo de 48 h, `overdue`, `daysLate`) quando o responsável está na lista e o aparelho não está em outra etapa física, e devolve `offboarding: {checkedAt, stale, error, incomplete}`. Etapas novas em `phones.lifecycle.execute`: `collect` (líder da base ou central; nota obrigatória sem confirmação do cadastro; libera o responsável; estado `offboarding`), `wipe` (central; exige recebido e `accountChecked: true`; vai para `configuring`) e `cancelOffboarding` (central, com nota; volta a `normal`, sem responsável). `receive`, `sendRepair` e `retire` aceitam `offboarding`; `reserve` recusa.

`phones.enroll.options` lista as configurações do Headwind com a base deduzida do nome e se têm QR. `phones.enroll` (só central) com `mode: 'new'` cria o cadastro `Reserva <base> <n>` por `PUT /rest/private/devices`, com a operação gravada antes; repetir o mesmo `operationId` confere o cadastro pelo nome, sem duplicar. `mode: 'reenroll'` só vale em `configuring` e gera o QR do mesmo cadastro. O PNG vem de `GET /rest/public/qr/{qrKey}?deviceId=<nome>` buscado pelo servidor e devolvido como imagem; o navegador recebe só a imagem, não o endereço com a chave da configuração. O Headwind identifica o aparelho só pelo nome: cada QR serve a um único celular. `phones.health` informa `offboarding`, `enrollment` e `offboardingSource` (`ok`, `stale` ou `unavailable`, sem nomes nem texto de erro).

Validação: `node local/phones-offboarding.test.cjs`, `node local/phones-lifecycle-api.test.cjs`; navegador: `local/browser-phones-offboarding.js` com o servidor de testes em 8797.

## Configuração e manutenção

As propriedades existentes `HMDM_URL`, `HMDM_LOGIN`, `HMDM_PASSWORD` e `ONLINE_MIN` continuam válidas. Propriedades opcionais: `CARRINHOS_SHEET_ID`, `CELULARES_SHEET_ID`, `CELULARES_ADMIN_EMAILS`. `METABASE_API_KEY` é necessária para a lista de desligados, único uso do Metabase neste conector (o status de moto por mecânico, `osStatus`, foi desligado em 22/12/2026 e responde `ok: false`); sem ela, a tela avisa que os desligamentos não puderam ser consultados e o recolhimento continua possível com motivo. A conta do conector no Headwind precisa poder criar cadastros (`PUT /rest/private/devices`) para o cadastro com QR. Os escopos Apps Script são os mesmos da implantação anterior.

O GET legado `devices` mantém somente presença, bateria, e-mail, nome do cadastro e última conexão para o encarregado. Coordenadas, serial e IMEI são fornecidos pela API autenticada e filtrada por equipe.

`phonesDiagnostics()` é uma função de leitura para execução no editor Apps Script: informa apenas contagens e não transfere aparelhos. Os testes locais não usam credenciais Headwind nem dados reais.
