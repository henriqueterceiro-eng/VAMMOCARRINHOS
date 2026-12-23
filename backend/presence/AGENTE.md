# IAgo — assistente da operação

A central do app reúne alertas de celulares e investigações de ferramentas. Os endpoints `agent.*` usam a mesma verificação Google e o mesmo escopo de equipes da gestão de celulares. Não há envio de e-mail ou WhatsApp. O agente não altera vínculos Headwind, estoque, checklist ou NCs.

## Conversa com o IAgo

O avatar flutuante abre uma conversa em qualquer aba do gestor/líder. A rota autenticada `agent.chat` atende pedidos como “me mostre todas as NCs da minha base”, “investigue os celulares da minha base” e “onde se perdeu o Alicate no MC 01”. Quando há várias bases no acesso ou mais de uma ocorrência possível, o IAgo oferece as opções autorizadas para escolher. Não adivinha qual ferramenta ou medida o líder quis dizer.

Listar NCs, conferir celulares, consultar fotos e ler análises salvas não executam inferência paga. A conferência de celulares usa as regras de alerta existentes e só atualiza os alertas da base pedida. A conversa fica em memória da página; logout e troca de conta descartam dados anteriores e respostas que chegarem tarde.

Um pedido explícito de investigação, com NC e base já identificadas, pode iniciar um lote de até dois registros se a base estiver liberada e houver saldo. O chat usa as mesmas solicitações manuais, recibos, limites, bloqueios e conciliação financeira da central. A resposta aparece na conversa, sem obrigar o líder a navegar até o relatório. Abertura do chat, consulta de pendências, escolha de base e leitura de resultado não disparam análise paga. Pedidos sem confirmação oferecem consulta de status; não há repetição automática de inferência.

Para falta de ferramenta, a âncora é a **primeira ocorrência ainda aberta** da NC, consolidando repetições do mesmo carrinho/ferramenta. O plano busca os registros imediatamente anteriores, inclui o registro da ocorrência quando disponível e retrocede nos próximos lotes até encontrar presença visual identificável. Registros posteriores não entram na seleção paga nem mudam o intervalo histórico. Reaparição posterior fica como observação separada para conferir eventual reposição.

O servidor rejeita registros fora dessa janela antes de consultar o provedor. A data registrada da NC, uma ausência observada em foto e uma falta declarada no checklist são fontes distintas. Sem foto anterior identificável, o início permanece desconhecido. Ferramenta visível no próprio registro da NC gera divergência; avaria não gera uma data de perda por ausência. Datas inconsistentes bloqueiam a estimativa. A busca respeita o período de histórico disponível, de 90 dias por padrão.

## Liberação por base e consumo do piloto

As análises de NCs começam **desativadas em todas as bases**, inclusive quando propriedades antigas de monitoramento ainda existem. Em **IAgo · Alertas → IAgo por base**, somente a gestão central pode ativar ou desativar NCs por base. Ativar uma base não inicia inferências e não libera as demais; cada lote exige um pedido do líder no chat ou o botão no carrinho. Alertas de celulares, consulta de localização, fotos e evidências salvas independem dessa liberação.

`agent.base.settings` valida a identidade e a base no servidor, grava auditoria e persiste a liberação em `IAGO_BASE_CONTROLS_V1`. O servidor verifica a liberação antes de aceitar uma nova análise e novamente antes de reservar o custo. Desativar impede novos pedidos; um pedido já enviado pode concluir. Consultar recibos existentes continua permitido. O usuário solicitou manter NCs desligadas até os líderes completarem os carrinhos; não habilitar bases como parte de teste ou publicação.

O teto do piloto é **US$ 43 por mês para toda a operação**, no calendário de São Paulo. O painel exibe consumo calculado e reservas totais e por base. A contabilidade de novas chamadas fica em `Agente_Consumo`; alternar uma base ou ajustar o limite diário não apaga gastos nem reservas. O teto é do IAgo nesta versão, não um controle de outras aplicações da conta OpenAI nem uma leitura da fatura do provedor.

Antes da inferência, o servidor conta os tokens de entrada com as mesmas imagens, instruções e esquema em `POST /v1/responses/input_tokens`. Sob lock, reserva o valor da entrada mais a saída máxima autorizada, com margem de 10%, usando os preços Standard conferidos em 22/12/2026. Modelos sem tabela de preços, contagens inválidas e livros de consumo inconsistentes bloqueiam a inferência. O pedido usa `service_tier:default`, sem ferramentas pagas adicionais ou escrita explícita de cache.

Quando o provedor retorna uso válido, a reserva é conciliada com o custo calculado; toda a saída faturável, inclusive raciocínio, entra na conta. Falha de rede ou resposta sem uso confirmado mantém a reserva, sem liberação automática. Respostas incompletas ou inválidas podem ter consumo e continuam sem gerar evidência visual. Os valores usam a tabela Standard, sem desconto de cache, e não representam câmbio, tributos ou infraestrutura. A contabilidade começa nas chamadas desta versão; o histórico de análises antigo é preservado.

Nome e avatar: `IAgo`, com imagem do projeto em `assets/img/iago-avatar.png`. A geração do avatar pela ferramenta integrada desta conversa é separada do consumo da API do aplicativo.

## Ferramentas e fotos

O servidor lê `Registros`, `JSON_Completo` e `Carrinhos` da planilha oficial. A consulta legada `registrosRange` não contém fotos nem o checklist completo e não é usada como fonte visual. IDs, carrinho, tipo e horários conflitantes geram lacunas; esses registros não determinam os limites de uma investigação.

Cada análise compara até três fotos atuais com as fotos disponíveis do registro anterior do mesmo carrinho. A OpenAI recebe somente imagens e os nomes das ferramentas esperadas. Não recebe assinatura, e-mail ou uma solicitação de identificar pessoas. A resposta estruturada informa presença visível, área sem ferramenta visível ou situação inconclusiva. Ferramentas parecidas, medidas ilegíveis e áreas cobertas exigem abstenção. Um grau de confiança interno não é apresentado como probabilidade de acerto.

A janela temporal é calculada pelo código a partir da última presença visual identificável e do primeiro sinal posterior de ausência. Uma declaração de falta no checklist fica identificada como declaração. Sem evidência anterior, não há data inicial. NCs herdadas de registros anteriores não iniciam uma nova perda depois de uma reaparição visual. A linha do tempo mantém lacunas e eventual reaparição; nenhuma pessoa é apontada como responsável por uma perda.

Fotos são obtidas somente pelos IDs Drive já publicados nos registros do servidor. URLs arbitrárias do navegador não entram na análise. As observações só podem citar ferramentas e posições de fotos efetivamente enviadas. Respostas recusadas, incompletas, inválidas ou falhas de rede não viram evidência.

## Investigações por solicitação

Não há monitoramento periódico nem execução automática da IA. Os antigos `agentRunScheduled` e `agentProcessOne_` são inertes, inclusive quando propriedades antigas continuam marcadas como ativas. As antigas filas `agent.queue` e `agent.cart.queue` retornam `MANUAL_ONLY`. Salvar os limites remove apenas os gatilhos antigos de `agentRunScheduled` e mantém outros gatilhos do projeto.

O líder abre **Pendências → Investigar NC** ou a investigação do carrinho. `agent.cart` retorna fotos, evidências já existentes e um plano gratuito de até dois registros próximos às NCs abertas. A escolha prioriza o registro anterior ao sinal e o registro da ocorrência, depois outras evidências ainda não analisadas. Registros inconsistentes, sem fotos ou com análise já concluída ficam fora do novo plano. O histórico cobre 90 dias por padrão e mantém visíveis as lacunas.

Somente **Acionar IA para as NCs** autoriza o envio. O navegador faz até duas solicitações sequenciais `agent.cart.analyze`; cada uma executa no máximo uma análise do carrinho autorizado e revalida a existência de NC aberta. O limite inicial é de dez tentativas por dia para toda a operação, no fuso de São Paulo, ajustável pela gestão central em **Limites das investigações**. O contador é reservado sob lock antes da inferência, inclusive nas falhas, e não pode ser alterado pelo cliente da análise. O limite mede tentativas de registros, não reais ou dólares.

Cada solicitação possui um identificador estável e um recibo em `Agente_Solicitacoes`. Reenvios do mesmo pedido e consultas `agent.cart.status` não repetem a inferência. Uma análise concluída da mesma versão é reutilizada. Há lease por registro para evitar duplicação entre usuários; chamadas externas não seguram o lock dos celulares. Falhas não têm retentativa automática. Se a resposta ficar sem confirmação, **Consultar análise pendente** verifica o recibo sem enviar novas fotos. Trocar de carrinho, sair da tela ou fazer logout interrompe as próximas chamadas do lote; uma chamada já recebida pelo servidor pode terminar e salvar o resultado.

Os identificadores pendentes são preservados no `sessionStorage` da própria conta para recuperar uma página recarregada, sem armazenar fotos ou a chave da OpenAI. Logout limpa esses identificadores. Depois de expirar o prazo de confirmação, uma nova tentativa exige **Autorizar nova tentativa**, com aviso de possível consumo adicional. A nova tentativa continua sujeita ao limite diário.

`Agente_Analises`, `Agente_Alertas`, `Agente_Revisoes` e `Agente_Auditoria` preservam o histórico existente. Alterações nas fotos ou na fonte geram outra versão. Conferências do líder exigem nota e a versão atual do alerta. Nenhuma investigação fecha NC, muda estoque ou atribui responsabilidade pessoal.

## Alertas de celulares

Regras verificáveis detectam equipe/responsável ausentes, pessoa inativa ou fora do cadastro, divergência com Headwind, troca de serial, identificadores duplicados e múltiplos aparelhos por responsável. Múltiplos aparelhos são um pedido de conferência, pois podem ser uma entrega válida.

Limites iniciais: bateria baixa até 20%, crítica até 5%, carga considerada recente por duas horas; comunicação ausente por 24 horas; inatividade por 7 dias e prioridade alta por 30 dias. Uma bateria antiga não é a carga atual. Um aparelho sem conexão não é declarado automaticamente perdido ou desligado. Sem horário válido, o alerta pede conferência da comunicação, sem inventar duração da inatividade.

## Configuração e primeiro uso

1. Configurar `OPENAI_API_KEY` nas propriedades do conector Apps Script. A chave nunca entra no HTML, no repositório ou nas respostas da API.
2. O modelo inicial é `gpt-6.3-astra`, ajustável em `AGENT_OPENAI_MODEL`. A chave precisa de acesso ao modelo, leitura de modelos e escrita em Responses.
3. Quando os carrinhos estiverem prontos e a gestão autorizar, liberar a base em **IAgo por base**. Pedir a investigação ao chat do IAgo ou abrir **Pendências → Investigar NC** e conferir o plano. O pedido de investigação identificado no chat ou o botão **Acionar IA para as NCs** inicia o lote pago; a liberação da base não dispara monitoramento automático.
4. Conferir o resultado com o líder e solicitar outro lote somente se as evidências continuarem insuficientes. A conclusão mostra registros efetivamente analisados e não representa uma revisão integral do histórico.

Antes de inferir, o servidor consulta `GET /v1/models/{modelo}`. Essa consulta não envia fotos nem gera análise paga: valida chave/acesso ao modelo, sem comprovar saldo ou cota de inferência. O limite manual fica em `AGENT_MANUAL_DAILY_LIMIT` (dez por padrão, entre 1 e 100); `AGENT_LOOKBACK_DAYS` e `AGENT_ALERT_SETTINGS` continuam disponíveis. Não é necessário ativar as antigas propriedades `AGENT_ENABLED` ou `AGENT_VISION_ENABLED`.

Os testes locais simulam o provedor; não validam a precisão nas fotos da oficina. Requisições à OpenAI usam `store:false`. Referências: [entrada de imagens](https://developers.openai.com/api/docs/guides/images-vision) e [saídas estruturadas](https://developers.openai.com/api/docs/guides/structured-outputs).

## Investigação específica do carrinho

O botão **Investigar** da operação consulta `agent.cart` com a identificação do carrinho. O servidor verifica a base autorizada, lê as NCs ainda abertas de `Nao_Conformidades` (exclui `Reposta_TS` preenchido), reúne os alertas de fotos e inconsistências do próprio histórico e devolve um dossiê. Cada ferramenta envolvida recebe sua própria linha do tempo; não é necessário escolher uma ferramenta para iniciar. Fotos de problemas de registro ficam ligadas ao respectivo registro. Uma avaria é apresentada separadamente da investigação de ausência.

O resultado inclui a cobertura visual e avisa quando a consulta de pendências falha ou não há histórico. Abrir a tela não chama a OpenAI nem altera NCs. `agent.cart.analyze` exige autenticação, escopo da base, evidência atual e NC aberta no carrinho. `agent.cart.status` só retorna solicitações da própria conta. A investigação não determina o momento exato de uma perda ou responsabilidade pessoal.

O dossiê também devolve `photoHistory`, com os registros que possuem links de fotos, ordenados do mais recente ao mais antigo e restritos ao carrinho autorizado. A galeria mostra seis registros inicialmente e permite expandir os anteriores. As fotos podem ser consultadas sem ativar a IA ou configurar sua chave. A cobertura distingue registros com arquivos vinculados, registros sem links e análises da IA concluídas; a existência de um link não confirma a disponibilidade do arquivo no Drive. Registros sem links ficam agrupados para conferência. Falhas de prévia preservam a opção de abrir o arquivo original, sem alterar suas permissões ou reescrever o histórico.
