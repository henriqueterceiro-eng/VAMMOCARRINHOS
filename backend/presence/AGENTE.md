# Agente da operação

A central do app reúne alertas de celulares e investigações de ferramentas. Os endpoints `agent.*` usam a mesma verificação Google e o mesmo escopo de equipes da gestão de celulares. Não há envio de e-mail ou WhatsApp. O agente não altera vínculos Headwind, estoque, checklist ou NCs.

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
3. Abrir **Pendências → Investigar NC** e conferir o plano. Somente clicar em **Acionar IA para as NCs** inicia a análise paga; não há interruptor de monitoramento automático.
4. Conferir o resultado com o líder e solicitar outro lote somente se as evidências continuarem insuficientes. A conclusão mostra registros efetivamente analisados e não representa uma revisão integral do histórico.

Antes de inferir, o servidor consulta `GET /v1/models/{modelo}`. Essa consulta não envia fotos nem gera análise paga: valida chave/acesso ao modelo, sem comprovar saldo ou cota de inferência. O limite manual fica em `AGENT_MANUAL_DAILY_LIMIT` (dez por padrão, entre 1 e 100); `AGENT_LOOKBACK_DAYS` e `AGENT_ALERT_SETTINGS` continuam disponíveis. Não é necessário ativar as antigas propriedades `AGENT_ENABLED` ou `AGENT_VISION_ENABLED`.

Os testes locais simulam o provedor; não validam a precisão nas fotos da oficina. Requisições à OpenAI usam `store:false`. Referências: [entrada de imagens](https://developers.openai.com/api/docs/guides/images-vision) e [saídas estruturadas](https://developers.openai.com/api/docs/guides/structured-outputs).

## Investigação específica do carrinho

O botão **Investigar** da operação consulta `agent.cart` com a identificação do carrinho. O servidor verifica a base autorizada, lê as NCs ainda abertas de `Nao_Conformidades` (exclui `Reposta_TS` preenchido), reúne os alertas de fotos e inconsistências do próprio histórico e devolve um dossiê. Cada ferramenta envolvida recebe sua própria linha do tempo; não é necessário escolher uma ferramenta para iniciar. Fotos de problemas de registro ficam ligadas ao respectivo registro. Uma avaria é apresentada separadamente da investigação de ausência.

O resultado inclui a cobertura visual e avisa quando a consulta de pendências falha ou não há histórico. Abrir a tela não chama a OpenAI nem altera NCs. `agent.cart.analyze` exige autenticação, escopo da base, evidência atual e NC aberta no carrinho. `agent.cart.status` só retorna solicitações da própria conta. A investigação não determina o momento exato de uma perda ou responsabilidade pessoal.

O dossiê também devolve `photoHistory`, com os registros que possuem links de fotos, ordenados do mais recente ao mais antigo e restritos ao carrinho autorizado. A galeria mostra seis registros inicialmente e permite expandir os anteriores. As fotos podem ser consultadas sem ativar a IA ou configurar sua chave. A cobertura distingue registros com arquivos vinculados, registros sem links e análises da IA concluídas; a existência de um link não confirma a disponibilidade do arquivo no Drive. Registros sem links ficam agrupados para conferência. Falhas de prévia preservam a opção de abrir o arquivo original, sem alterar suas permissões ou reescrever o histórico.
