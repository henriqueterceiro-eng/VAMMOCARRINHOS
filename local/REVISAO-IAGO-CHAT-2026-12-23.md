# IAgo — conversa e investigação anterior à NC

Revisão de 23/12/2026. Desenvolvimento em `output/iago-chat-2026-12-22`, branch `codex/iago-chat`, preservando trabalhos paralelos. Nenhum teste desta alteração ativa bases reais ou chama a API paga.

Versão de interface: `2026.12.23.1`, com 61 arquivos públicos. Conector publicado na versão 40, preservando a implantação e a URL existentes.

## Comportamento

- Avatar flutuante abre chat no gestor/líder, com campo de mensagem, seletor de base e resultados dentro da conversa. Funciona nas demais abas, com fechamento por Escape e foco acessível.
- Pedidos de NCs retornam as ocorrências abertas da base autorizada. Pedidos de conferência de celulares executam as regras existentes e mostram alertas com ação para abrir o aparelho. Essas consultas não usam modelo pago.
- Ambiguidade de base/carrinho/ferramenta recebe opções verificadas. Autorização, escopo e seleção de dados ficam no servidor. Conteúdo do usuário e da fonte é renderizado como texto; links de fotos são restritos ao Drive.
- Um pedido explícito de investigação pode analisar até dois registros, quando a base já foi liberada e o orçamento permitir. Usa o fluxo de recibos existente, sem repetir inferência em consulta de status. Sem liberação, o chat mostra o cadastro e evidências já disponíveis.
- A primeira ocorrência aberta é a âncora da NC, em vez da última repetição. O plano prioriza fotos anteriores e retrocede. Fotos posteriores não autorizam gasto nessa busca nem substituem o intervalo histórico. Reaparição posterior é apresentada separadamente.
- O resultado distingue presença visual, primeiro sinal de ausência, relato no checklist e lacunas. Sem presença anterior válida, o início é desconhecido. Avaria, foto da própria NC com a ferramenta presente e horários conflitantes não produzem uma data de perda inventada.
- Conversa em memória e descarte de respostas após logout ou troca de credencial. Nenhuma transferência, baixa de estoque, resolução de NC ou alteração Headwind é executada pelo chat.

## Validação

- `local/iago-history.test.cjs`: 15 verificações de retrocesso, âncora, repetição de NC, presença posterior, incerteza, avaria e rejeição de registro fora da janela.
- `local/iago-chat.test.cjs`: 15 verificações de intenção, escopo, ambiguidade, fontes indisponíveis, não consumo ao consultar, orçamento e conferência de apenas uma base.
- Regressões de evidência, orçamento, ativação por base, limite diário, recibos e autorização.
- Playwright: 19 verificações do chat, ações, autorização por base, cobrança simulada limitada, conteúdo como texto, tamanhos de tela, troca de conta e logout; 19 verificações do fluxo manual existente.
- Prévia com dados fictícios: `output/playwright/iago-chat-desktop.png`, `iago-chat-mobile.png` e `iago-chat-celulares-mobile.png`.

## Escopo preservado

O teto de US$43 e as liberações por base continuam em vigor. Não habilitar uma base para validar a publicação. A conversa usa os alertas de celulares existentes; os novos cruzamentos de presença Mechanics, identificação física no acesso e estoque mínimo continuam fora desta alteração. Não há interpretação livre de pedidos para executar operações fora das tarefas descritas.

## Publicação

O login Google precisou ser renovado pelo usuário. A primeira tentativa foi revertida automaticamente porque a validação exigia todas as bases desligadas, enquanto uma base já estava liberada no painel. O publicador passou a conferir a configuração anterior antes da escrita e exigir sua preservação; `--expect-nc-off` continua disponível para quando essa condição for requerida.

A publicação concluída do servidor foi da versão 38 para a 40, com `iagoChat:true`, `iagoBackwardNc:true`, autenticação exigida inclusive em `agent.chat`, teto de US$43 e uma base liberada antes/depois. Nenhuma liberação foi alterada nem aparelho real movimentado. O resultado e os backups estão no diretório ignorado `local/presence-remote/release-backup/` deste checkout.
