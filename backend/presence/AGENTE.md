# Agente da operação

A central do app reúne alertas de celulares e investigações de ferramentas. Os endpoints `agent.*` usam a mesma verificação Google e o mesmo escopo de equipes da gestão de celulares. Não há envio de e-mail ou WhatsApp. O agente não altera vínculos Headwind, estoque, checklist ou NCs.

## Ferramentas e fotos

O servidor lê `Registros`, `JSON_Completo` e `Carrinhos` da planilha oficial. A consulta legada `registrosRange` não contém fotos nem o checklist completo e não é usada como fonte visual. IDs, carrinho, tipo e horários conflitantes geram lacunas; esses registros não determinam os limites de uma investigação.

Cada análise compara até três fotos atuais com as fotos disponíveis do registro anterior do mesmo carrinho. A OpenAI recebe somente imagens e os nomes das ferramentas esperadas. Não recebe assinatura, e-mail ou uma solicitação de identificar pessoas. A resposta estruturada informa presença visível, área sem ferramenta visível ou situação inconclusiva. Ferramentas parecidas, medidas ilegíveis e áreas cobertas exigem abstenção. Um grau de confiança interno não é apresentado como probabilidade de acerto.

A janela temporal é calculada pelo código a partir da última presença visual identificável e do primeiro sinal posterior de ausência. Uma declaração de falta no checklist fica identificada como declaração. Sem evidência anterior, não há data inicial. NCs herdadas de registros anteriores não iniciam uma nova perda depois de uma reaparição visual. A linha do tempo mantém lacunas e eventual reaparição; nenhuma pessoa é apontada como responsável por uma perda.

Fotos são obtidas somente pelos IDs Drive já publicados nos registros do servidor. URLs arbitrárias do navegador não entram na análise. As observações só podem citar ferramentas e posições de fotos efetivamente enviadas. Respostas recusadas, incompletas, inválidas ou falhas de rede não viram evidência.

## Fila e monitoramento

O monitoramento roda a cada 15 minutos quando ativado. Cada execução processa até dois registros visuais, e o limite inicial é de 40 tentativas por dia no fuso de São Paulo. O limite diário é reservado antes da chamada ao provedor, inclusive nas falhas. A central mostra cobertura, fila e falhas; uma solicitação na fila não é apresentada como análise concluída.

Uma descoberta automática adiciona registros dos últimos sete dias; uma investigação solicitada pelo líder prioriza o histórico daquele carrinho. O período de leitura é de 90 dias por padrão, configurável entre 7 e 365. A fila insere no máximo 200 registros por chamada, sem duplicar a mesma versão. Fotos que chegam depois e alterações na fonte geram outro fingerprint. Análises anteriores são preservadas e não são reutilizadas para uma fonte diferente.

Há lease da execução e lease por registro para evitar sobreposição; as chamadas externas não seguram o lock compartilhado com transferências Headwind. Falhas transitórias tentam novamente com espera crescente, no máximo três vezes. Após corrigir uma falha de configuração, o líder pode solicitar nova análise. Falha no Headwind não resolve alertas de celulares por ausência de dados.

Dados do agente ficam nas abas `Agente_Analises`, `Agente_Alertas`, `Agente_Revisoes` e `Agente_Auditoria` da mesma planilha de estado dos celulares. As análises completas incluem uma cópia da fonte e sua versão. Conferências do líder exigem nota e versão atual do alerta, mantendo autor e horário. Uma condição agravada ou que volta a ocorrer reabre a atenção; uma atualização sem mudança preserva a conferência.

## Alertas de celulares

Regras verificáveis detectam equipe/responsável ausentes, pessoa inativa ou fora do cadastro, divergência com Headwind, troca de serial, identificadores duplicados e múltiplos aparelhos por responsável. Múltiplos aparelhos são um pedido de conferência, pois podem ser uma entrega válida.

Limites iniciais: bateria baixa até 20%, crítica até 5%, carga considerada recente por duas horas; comunicação ausente por 24 horas; inatividade por 7 dias e prioridade alta por 30 dias. Uma bateria antiga não é a carga atual. Um aparelho sem conexão não é declarado automaticamente perdido ou desligado. Sem horário válido, o alerta pede conferência da comunicação, sem inventar duração da inatividade.

## Ativação

1. Publicar o conector e o frontend revisados somente com autorização de publicação.
2. Nas propriedades do conector Apps Script, configurar `OPENAI_API_KEY`. Não colocar a chave no HTML, no repositório ou na conversa. O modelo inicial é `gpt-6.3-astra`, ajustável por `AGENT_OPENAI_MODEL`; a conta precisa ter acesso ao modelo escolhido.
3. Entrar com a conta central no app, abrir **Central de alertas → Configurar monitoramento e limites**, marcar **Monitorar a operação a cada 15 minutos** e **Processar a fila de análise visual**, manter o limite inicial de 40 registros/dia e clicar em **Salvar configuração**. A ativação visual consulta `GET /v1/models/{modelo}` antes de alterar as propriedades ou criar o gatilho. A chave precisa ter permissão de leitura de modelos e de escrita em Responses. A consulta não envia fotos nem gera uma análise paga; confirma a chave e o acesso ao modelo, sem comprovar saldo, cota de inferência ou qualidade visual. A criação do gatilho é confirmada antes de marcar o monitoramento como ativo. Desativar o monitoramento continua disponível mesmo com chave inválida.
4. Conferir a primeira execução com fotos reais representativas e revisar as observações com o líder. Os testes locais simulam o provedor; não houve inferência real nem validação de qualidade nas fotos da oficina.

Propriedades opcionais: `AGENT_DAILY_LIMIT`, `AGENT_LOOKBACK_DAYS` e `AGENT_ALERT_SETTINGS`. A chave nunca é devolvida pela API. Requisições à OpenAI usam `store:false`; o app mantém seu próprio histórico de análise.

Referências usadas na implementação: [entrada de imagens](https://developers.openai.com/api/docs/guides/images-vision) e [saídas estruturadas](https://developers.openai.com/api/docs/guides/structured-outputs). A precisão depende da qualidade, enquadramento e identificação das ferramentas nas fotos; a revisão humana é parte do fluxo.

## Investigação específica do carrinho

O botão **Investigar** da operação consulta `agent.cart` com a identificação do carrinho. O servidor verifica a base autorizada, lê as NCs ainda abertas de `Nao_Conformidades` (exclui `Reposta_TS` preenchido), reúne os alertas de fotos e inconsistências do próprio histórico e devolve um dossiê. Cada ferramenta envolvida recebe sua própria linha do tempo; não é necessário escolher uma ferramenta para iniciar. Fotos de problemas de registro ficam ligadas ao respectivo registro. Uma avaria é apresentada separadamente da investigação de ausência.

O resultado inclui a cobertura visual e avisa quando a consulta de pendências falha ou não há histórico no período. A abertura não chama a OpenAI nem altera as NCs. **Analisar fotos deste carrinho** usa `agent.cart.queue`, com fila idempotente, escopo do servidor e os limites de processamento já configurados. Não determina o momento exato da perda ou responsabilidade pessoal.

O dossiê também devolve `photoHistory`, com os registros que possuem links de fotos, ordenados do mais recente ao mais antigo e restritos ao carrinho autorizado. A galeria mostra seis registros inicialmente e permite expandir os anteriores. As fotos podem ser consultadas sem ativar a IA ou configurar sua chave. A cobertura distingue registros com arquivos vinculados, registros sem links e análises da IA concluídas; a existência de um link não confirma a disponibilidade do arquivo no Drive. Registros sem links ficam agrupados para conferência. Falhas de prévia preservam a opção de abrir o arquivo original, sem alterar suas permissões ou reescrever o histórico.
