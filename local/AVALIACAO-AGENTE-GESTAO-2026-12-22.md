# Avaliação do assistente de gestão de carrinhos e celulares

Data: 22/12/2026. Avaliação e acompanhamento do piloto IAgo; este documento não ativa chamadas pagas, agendamentos ou novas ações no sistema.

Decisões posteriores do usuário: nome **IAgo**, orçamento mensal de **US$ 43** para a operação e análises de NCs **desativadas por padrão em todas as bases**. A gestão central deve ter controle de ativação/desativação e consumo por base. A ativação das NCs fica para quando os líderes tiverem completado os carrinhos. O código local implementa esses controles e o avatar; nenhum teste desta implementação efetuou inferência real. Os demais novos cruzamentos abaixo permanecem escopo proposto, identificado separadamente dos recursos existentes.

## Recomendação

Priorizar cinco funções definidas pelo Terceiro: investigar NCs e seu intervalo de ocorrência, alertar acessos aos carrinhos sem aparelho Vammo confirmado, cruzar a presença do Mechanics com a comunicação do celular, ajudar a localizar aparelhos e alertar estoque baixo. A fonte da presença foi confirmada pelo usuário como **Mechanics**; check-in aberto em carrinho não substitui essa presença.

Evoluir a central existente para reunir os casos e as evidências dentro do próprio app. O líder recebe um alerta com base, carrinho/aparelho, horário, motivo, fonte e próxima ação. A conversa em português pode complementar essa central. Reutilizar a autenticação, as permissões por base e os fluxos atuais de estoque, recebimento, avaria e conserto.

Calcular os alertas de presença, conexão e estoque por regras no servidor, sem inferência paga por verificação. Concentrar a IA na análise visual das NCs e na explicação das evidências. Usar GPT-6.2 Sol em eventuais perguntas e orientações de gestão e avaliar GPT-6.3 Astra nas investigações visuais, comparando qualidade e custo com fotos reais antes de definir o modelo visual definitivo.

## O que já existe no código

- Central com alertas de celulares e investigação das NCs de um carrinho.
- Alertas calculados por regras: divergência de responsável ou cadastro, duplicidade de identificadores, bateria e comunicação antigas, entre outros.
- Consulta do histórico e das fotos sem inferência paga.
- Análise visual manual de um registro por chamada, com até três fotos atuais e três do registro anterior; um clique pode analisar até dois registros.
- Reutilização de análises concluídas, recibos para evitar duplicação e limite inicial de dez tentativas de registros por dia para toda a operação.
- Restrições por base e verificação da conta Google.

O modelo padrão no código é `gpt-6.3-astra`, substituível pela propriedade `AGENT_OPENAI_MODEL`. O código não informa qual substituição está configurada em produção nem comprova saldo da conta. Não foi feita chamada paga nesta avaliação. O limite diário atual mede tentativas, sem representar um orçamento em dólares.

Também foram localizadas fontes úteis para o novo escopo:

- `daily_supervisores_gas/Code.js`, constante `SQL_PRESENCA`: consulta `mechanics_r.attendance`, `attendance_status`, `employee` e a relação com turno/base por meio do Metabase. A consulta considera o dia em São Paulo e exclui desligados. É uma referência de integração; não foi executada nem copiada nesta avaliação.
- `backend/presence/PhonesOffboarding.gs`: já há uma integração de leitura do cadastro de empregados do Mechanics via Metabase. Ela não consulta a presença diária atualmente.
- `backend/presence/PhonesApi.gs`, ação `phones.location`: consulta de localização autenticada e limitada à base, com conferência de vínculo e identidade do cadastro antes e depois da consulta.
- `assets/js/checkin.js`, função `submit`: o registro atual contém mecânico, carrinho, horário, ferramentas e fotos, sem identificação validada do aparelho de origem.
- `assets/js/gestor.js`: o cruzamento de mecânico/celular é feito por e-mail. Os mínimos de estoque estão em `localStorage`, sem um cadastro central que sustente alertas para toda a base.
- `backend/carrinhos/NcStockDomain.gs`: o fluxo já distingue estoque físico, reservado, disponível, entregas pendentes e quarentena.

Ainda precisam ser implementados: cruzamento com a presença do Mechanics, identificação confiável do aparelho usado na sessão, mínimos de estoque no servidor, execução recorrente e ciclo dos novos alertas, controle monetário das análises e avaliação com casos reais. A conversa de gestão pode ser entregue depois desses recursos. O código atual mantém a inferência visual manual; alertas recorrentes e análises automáticas de novas NCs são mudanças propostas, ainda sem ativação.

## Habilidades propostas

| Prioridade | Habilidade | Resultado para o líder |
| --- | --- | --- |
| 1 | Analisar NCs e delimitar o intervalo da ocorrência | Linha do tempo com última presença visual identificável, primeiro sinal posterior do problema, fotos, lacunas e caminho para resolver a NC. |
| 2 | Conferir o aparelho usado para acessar um carrinho | Mostrar carrinho, conta, horário e aparelho confirmado; alertar quando a origem não puder ser confirmada como Vammo ou houver divergência de vínculo. |
| 3 | Cruzar presença no Mechanics com comunicação no Headwind | Identificar pessoa presente durante o turno cujo aparelho vinculado não se comunicou no período esperado; mostrar horários de atualização de ambas as fontes. |
| 4 | Ajudar no rastreio de celulares | Reunir patrimônio/cadastro, custódia, última comunicação, bateria registrada, última posição disponível e histórico relacionado. |
| 5 | Alertar estoque baixo | Comparar saldo disponível do carrinho mãe com mínimo por ferramenta/base, mostrar impacto nas NCs e sugerir reposição. |

### 1. Investigação das NCs

Para falta de ferramenta, comparar os registros anteriores e posteriores ao primeiro sinal de ausência. Exemplo ilustrativo: “Visível às 08h10; às 12h40 há o primeiro registro de falta. Intervalo para investigação: 08h10–12h40.” Cada limite deve apontar para o registro e distinguir observação visual de declaração do checklist. Sem foto anterior válida, informar que o início é desconhecido. Foto ilegível, ferramenta parecida ou registro sem imagem permanece inconclusivo.

NC herdada não vira nova ocorrência em cada check-in. Reaparição, resolução e reposição precisam separar episódios para impedir que uma investigação antiga seja atribuída a uma nova falta. Em avaria, distinguir a data de relato de qualquer sinal visual de quebra; uma foto sem dano aparente não comprova funcionamento.

Análises automáticas podem ser propostas para a abertura de uma NC ou chegada de evidência nova: selecionar inicialmente os registros próximos da ocorrência, reutilizar resultados e ampliar a busca somente se necessário, dentro do orçamento. Não analisar todo o histórico a cada acesso ou a cada consulta. A execução automática ainda precisa de implementação e configuração; o comportamento atual continua manual.

### 2. Aparelho usado no acesso ao carrinho

O e-mail autenticado identifica a conta, sem comprovar o aparelho usado. O celular do colaborador estar offline também não comprova uso de aparelho pessoal.

Adicionar identificação do aparelho à sessão e ao evento de entrada no carrinho, com integração no aparelho gerenciado e validação pelo servidor. O SDK Android do Headwind oferece leitura do ID do dispositivo e verificação de gerenciamento; a integração com o app web atual deve ser validada em um aparelho de teste. Um ID digitado, parâmetro estático de URL ou identificador do navegador isolado não basta para confirmar a origem.

Distinguir aparelho Vammo confirmado, outro aparelho Vammo com vínculo divergente e origem não confirmada. Empréstimo formalizado ou substituição válida devem ser considerados. Para uma sessão sem confirmação, usar “Aparelho não identificado como Vammo — conferir”; não afirmar que é pessoal sem evidência. O alerta registra o evento e direciona à conferência do líder, preservando o fluxo de check-in/check-out solicitado.

### 3. Presença no Mechanics e comunicação do celular

Consultar presença do dia/turno no Mechanics e cruzar por identificação do empregado e e-mail normalizado com o vínculo vigente do patrimônio no Headwind. Validar quais códigos de `attendance_status` significam presença efetiva. Base e turno devem seguir o cadastro vigente, com normalização de “Mecânicos - São Bernardo” para SBC.

Separar “não houve comunicação no turno” de “houve comunicação e depois ficou sem comunicar”. Proposta inicial: conferir a cada 15 minutos e exigir persistência por 30 minutos durante o turno ativo, com tolerância após o início do turno ou a primeira observação válida de presença, o que ocorrer depois. Esses tempos são parâmetros propostos. Se só houver presença por dia, usar a primeira observação pelo monitor; não inventar o horário em que a presença foi lançada.

Pessoa sem celular vinculado, aparelho em conserto e substituto ainda aguardando entrega geram casos específicos de conferência. Ausência de presença, férias, folga ou turno encerrado não entra na mesma regra. Vínculos duplicados ou empréstimos exigem reconciliação. Falha ou atraso da fonte deve gerar aviso de integração desatualizada e suspender novas conclusões dependentes dela, preservando a última leitura com sua idade.

### 4. Rastreio de celulares

Reutilizar a consulta autenticada de localização disponível. Exibir data/hora e fonte da última posição, da comunicação e da bateria; uma posição antiga permanece identificada como antiga. Atualizar localização sob demanda, evitando varrer continuamente os logs de todos os aparelhos.

O último check-in de uma conta é uma pista do histórico daquela conta. Só associar diretamente o aparelho físico ao carrinho quando o evento tiver identificação validada de origem. Antes disso, apresentar essa limitação junto da pista. Histórico de avaria, conserto, reserva e entrega complementa a custódia do patrimônio.

### 5. Estoque baixo

Centralizar mínimos por ferramenta/base no servidor, aproveitando a interface atual como referência. Calcular a regra a partir do saldo **disponível** do fluxo oficial, que já trata reservas; respeitar a separação de quarentena e entregas pendentes sem subtrair o mesmo compromisso duas vezes. Sem mínimo configurado, indicar configuração pendente.

Exemplo ilustrativo: “SBC · Soquete 10 mm · disponível: 1 · mínimo: 3 · repor para atingir o mínimo: 2.” Saldo zero com NC aguardando reposição recebe maior prioridade. Necessidade de compra deve distinguir demanda ainda descoberta de reposição já reservada ou entregue. Pode haver mínimo de celulares reserva em etapa posterior, contando somente aparelhos físicos operacionais e disponíveis.

### Entrega e ciclo dos alertas

Mostrar alertas na central do app, agrupados por base e entidade, com evidência, gravidade, responsável pela conferência e ação sugerida. Uma condição persistente atualiza o mesmo alerta; não cria outra notificação em cada varredura. Guardar primeira/última detecção e mudanças relevantes; permitir assumir a conferência, justificar e acompanhar a normalização. Escalonamento deve respeitar coordenador da base e gerência. Canais externos exigem integração e avaliação próprias.

Coordenador aprova avarias da própria base; gerência aprova todas as bases conforme cadastro. O assistente herda essas permissões. Ações que alteram registros devem apresentar um resumo e exigir a confirmação do usuário autorizado; saldo, disponibilidade e permissão precisam ser revalidados pelo servidor no momento da execução.

Na reposição, preservar a regra solicitada: saída do estoque da própria base, transferência para o mecânico, notificação no app e encerramento da NC após o aceite. A orientação do assistente deve manter check-in e check-out disponíveis conforme as regras do produto.

## Custo estimado da API

Preços consultados nas páginas oficiais em 22/12/2026, modalidade Standard e contexto curto, por milhão de tokens:

| Modelo | Entrada | Saída | Uso proposto |
| --- | ---: | ---: | --- |
| GPT-6.2 Sol | US$ 2,00 | US$ 10,00 | Perguntas e orientação de gestão. |
| GPT-6.3 Astra | US$ 8,00 | US$ 40,00 | Investigação visual mais difícil. |

Hipóteses por tarefa completa, somando as eventuais etapas de consulta e resposta:

- Consulta de gestão: 6.000 tokens de entrada e 800 de saída faturável. Custo estimado: `(6.000 × 2 + 800 × 10) / 1.000.000 = US$ 0,020`.
- Análise visual de um registro: 12.000 tokens de entrada, incluindo imagens, e 3.000 de saída faturável. Custo estimado: `(12.000 × 8 + 3.000 × 40) / 1.000.000 = US$ 0,216`.

As quantidades são hipóteses de planejamento, sem medição de tráfego real. Os tokens de saída faturável incluem o raciocínio cobrado pelo modelo. Quantidade, resolução e detalhe das fotos, tamanho do histórico e número de etapas podem mudar o valor. Um clique que analisa dois registros representa duas análises visuais nesta conta. Os cálculos não incluem descontos por cache, processamento em lote ou janelas de execução diferida.

Com o foco definido pelo usuário, a quantidade de registros analisados nas investigações é a principal variável de custo. Simulação com **dois registros novos por NC**, sem reaproveitamento de análises anteriores:

| NCs investigadas no mês | Análises visuais de registros | Custo visual estimado |
| --- | ---: | ---: |
| 50 | 100 | US$ 21,60 |
| 100 | 200 | US$ 43,20 |
| 300 | 600 | US$ 129,60 |

Uma investigação que precise de quatro registros novos em vez de dois dobra esse componente: 100 NCs seriam aproximadamente US$ 86,40. Uma consulta de gestão adicional mantém a hipótese de US$ 0,020; 1.000 consultas acrescentariam US$ 20,00. Análises reutilizadas reduzem as chamadas novas necessárias. Os cenários são hipóteses, sem garantia de que dois registros serão suficientes para cada NC.

As varreduras por regras de presença, comunicação e estoque não precisam de tokens de IA a cada verificação. Elas utilizam as integrações e a infraestrutura existentes, cujo consumo e limites precisam ser medidos. São custos de consumo da API compartilhados pela operação, não uma mensalidade por líder. Desenvolvimento, eventuais mudanças de infraestrutura, câmbio e tributos de pagamento não estão incluídos.

O limite atual de dez tentativas por dia permite no máximo 300 tentativas em uma janela de 30 dias; falhas também entram nesse contador e podem gerar consumo. O cenário de 600 análises novas exigiria mudar esse limite e o orçamento. A ativação de processamento recorrente é parte do novo escopo e não ocorreu nesta avaliação.

## Controles propostos para o piloto

1. Teto mensal de US$ 43 para toda a operação, com consumo calculado e reservas visíveis. Alertas percentuais são uma melhoria proposta.
2. Reserva de custo conservadora antes de cada chamada, sob lock e com limites de entrada, saída e número de etapas; conciliar depois com o consumo retornado pelo provedor. Bloquear novas inferências ao esgotar o orçamento, preservando consultas e fluxos determinísticos.
3. Contagem de consumo por usuário, base, modelo e tipo de tarefa. Diferenciar consumo confirmado, reserva pendente e estimativa; custos sem confirmação mantêm reserva até conciliação.
4. Reutilizar resultados por versão dos dados e enviar somente o contexto necessário. Contagens e saldos são calculados no servidor, sem depender da interpretação do modelo.
5. Começar dentro do app, com os dados oficiais já disponíveis. Não há necessidade inicial de busca na internet, banco vetorial ou canal de WhatsApp para essas habilidades.

O código local passou a implementar o teto monetário, reservas e conciliação em `AgentBilling.gs` e os controles de NC por base em `AgentControls.gs`. O limite diário de tentativas continua complementar. A liberação de uma base não inicia chamadas pagas. Antes de ampliar para execução de ações, validar consulta, autorização, confirmação, concorrência e auditoria para cada ferramenta exposta ao assistente.

## Validação e ordem sugerida

Primeiro validar a investigação das NCs com fotos reais e limites de custo. Em paralelo às integrações, entregar alertas por regras de presença Mechanics versus comunicação e estoque disponível versus mínimo. Avançar a identificação do aparelho em um piloto Android/Headwind antes de afirmar detecção de acesso por celular não Vammo. Integrar o rastreio autenticado ao alerta. Conversa ampla, resumos automáticos e canais externos podem vir depois.

Executar um piloto com casos reais revisados pelos líderes: comparar intervalos com evidências e registrar situações inconclusivas, não recriar episódios herdados, verificar isolamento entre bases e respeitar aceite na reposição. Testar fonte desatualizada, presença lançada tarde, virada de dia/turno, empréstimo, substituto reservado, ausência de vínculo e estoque reservado/quarentena. Confirmar que alertas repetidos não geram notificações duplicadas e que o orçamento segura novas chamadas concorrentes. Medir gasto e qualidade por tarefa antes de expandir.

## Fontes e referências

- Preços: https://developers.openai.com/api/docs/pricing
- GPT-6.2 Sol: https://developers.openai.com/api/docs/models/gpt-6.2-sol
- GPT-6.3 Astra: https://developers.openai.com/api/docs/models/gpt-6.3-astra
- Entrada de imagens: https://developers.openai.com/api/docs/guides/images-vision
- SDK Android e identificação no Headwind: https://h-mdm.com/android-developers/
- Estado atual do produto: `backend/presence/AGENTE.md`, `AgentStorage.gs` e `AgentVision.gs`.
- Referência local da presença no Mechanics: `../daily_supervisores_gas/Code.js`, constante `SQL_PRESENCA` (somente consultada, sem alteração).

Decisão para o piloto: teto mensal de US$ 43 e NCs desligadas até liberação por base. Na hipótese de dois registros por caso, 100 NCs novas custariam US$ 43,20 somente em análise visual, acima do teto exato escolhido; portanto, a quantidade não é garantida. O sistema bloqueia novos pedidos sem saldo suficiente para a reserva. Os alertas operacionais ficam em regras auditáveis; o vínculo entre sessão e aparelho precisa de uma integração própria. Usar o consumo e os resultados do piloto para ajustar modelo, limites e expansão das habilidades.
