# Cards dos carrinhos e conferência de acessos

Versão preparada: `2026.12.30.1`.

## Visual

O gestor e o supervisor passam a abrir a grade de cards baseada no encarregado. Cada carrinho mostra código, perfil, estado escrito, responsável, registro, comunicação do celular vinculado, NCs e ações de fotos/histórico e QR manual. Os detalhes e a resolução de NCs abrem sob demanda. O panorama continua opcional, com retorno aos cards se a GPU não estiver disponível. Preferências antigas do panorama não substituem a nova visualização inicial.

Prévia com dados simulados em `output/cart-cards-desktop.png`, `output/cart-cards-mobile.png` e `output/cart-access-mobile.png`.

## Flag de acesso

Ao atualizar a central já carregada pelo app, o servidor compara os registros identificados por IMEI com o cadastro de celulares. Responsável diferente do login, aparelho não localizado, cadastro duplicado, ausência de responsável, conflito cadastral ou base divergente geram uma flag na base do carrinho. A flag aparece no card, no filtro Conferir acesso e na central de alertas.

O supervisor abre os dados do registro, inicia ou conclui a conferência e informa uma nota. A API existente guarda autor, horário, nota e versão e aplica a autorização por base. Abrir um aviso não resolve a pendência; somente o salvamento confirmado remove a flag ativa do card. Cada registro é avaliado uma vez, e a conferência não é reaberta por uma consulta posterior. Leituras parciais não apagam o alerta já salvo.

O identificador é informado pelo app; não é prova de posse física. Registro sem IMEI válido ou com dados inconsistentes não vira acusação de celular pessoal. Uma atribuição do aparelho posterior ao registro torna a comparação histórica inconclusiva. Dados do responsável de outra base não são expostos na flag. O horário do cadastro consultado fica separado do horário do registro.

Não há análise de IA, consumo do orçamento de US$43, novo agendamento, bloqueio de check-in/check-out, baixa de estoque ou alteração de NC de ferramenta nesse fluxo. A atualização usa a central já consultada pelo app; não há envio de mensagens externas.

## Conferências

- Suíte nova `cart-access.test.cjs`: comparação, falta de evidência, duplicidade, atribuição posterior, privacidade por base, idempotência, falha parcial e preservação do cache das fotos.
- Suítes de domínio, agente, análises manuais, worker, chat, controles/orçamento, estoque, celulares e investigação aprovadas. As 22 verificações da RDR e o teste do IMEI nas leituras GET/POST também passaram.
- Navegador: 16 verificações de cards e conferência; 4 de teclado, filtros, recuperação e fallback do panorama; 18 do fluxo de reposição até o aceite do mecânico. Servidores e identidades simulados, sem operações reais.
- Sintaxe, IDs, versões de assets e pacote oficial de 61 arquivos conferidos.
- Ensaio do servidor sem `--release`, a partir da versão 46. O código lido do servidor foi comparado ao commit de origem; a correção concorrente da investigação de celulares foi incorporada.

## Publicação

Publicar o conector e depois o frontend, somente com autorização para estas mudanças. O publicador preserva orçamento e bases já liberadas e exige `cartAccessChecks:true` no health, além das proteções existentes de autenticação. A branch é `codex/cart-cards-flags`; o código do servidor, fixtures e simuladores continuam fora do site público.

## Skills

Atualizada a skill local `frontend-design` com uma referência específica da operação Vammo, preservando as orientações gerais. A skill `web-design-guidelines` foi conferida contra o upstream; a referência já correspondia ao commit atual. Backups em `output/design-skills/backup`. A skill de responsividade foi aplicada na revisão dos cards.
