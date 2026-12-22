# NCs com foto e celulares de SBC — 22/12/2026

Publicação autorizada pelo usuário nesta conversa. Pacote de tela `2026.12.22.2`.

No checklist, marcar uma falta anterior como encontrada exige foto e confirmação física. O encerramento é confirmado após o registro do check-in ou checkout, com a evidência vinculada ao registro e ao histórico. Avaria também exige foto e mantém a NC aberta para tratamento. Item faltante cria solicitação à supervisão depois da confirmação do checklist, reaproveitando uma solicitação ativa sem duplicar nem alterar o destinatário. Essas pendências não impedem concluir a operação do carrinho.

O envio das ocorrências tem fila durável por autor no IndexedDB, sem credenciais persistidas na fila. Uma falha de rede, arquivo do app indisponível ou ocorrência em revisão não descarta a foto nem impede o processamento dos outros itens. A foto não segue pelo fallback JSONP. O servidor confere autoria do registro, ocorrência observada e operação atual do carrinho antes de fechar uma falta; fotos antigas não encerram episódios posteriores.

No Headwind, o nome exato de configuração ou grupo `Mecânicos - São Bernardo` corresponde a `SBC`, preservando a prioridade do cadastro do colaborador e dos vínculos formais. O reconhecimento tolera acentuação, maiúsculas e espaços repetidos. O acesso do supervisor continua limitado à equipe autorizada.

Validação local: 42 regras de domínio de NC/estoque, 43 verificações do adaptador, validação de foto/reutilização de upload/isolamento por autor, bundle do servidor, sintaxe e pacote estático. No navegador, 17 cenários do novo checklist e nove de regressão de pedido/entrega/aceite passaram com serviços e fotos fictícios. A regressão de celulares e escopo também passou. O teste funcional não usa operações reais de estoque ou aparelhos.

Serviços publicados: carrinhos **50 → 51**, com saúde, foto obrigatória, solicitação automática, autenticação e bloqueio dos atalhos antigos confirmados; celulares **29 → 30**, com autenticação confirmada. Os backups ficam nos diretórios ignorados `local/carrinhos-remote/release-backup/` e `local/presence-remote/release-backup/`.

As telas e os recursos versionados são publicados pelo GitHub Pages a partir de `main`. `local/verify-release.mjs` compara os arquivos públicos com o commit e verifica que servidor e simulador continuam excluídos. O fluxo real exige reabrir a página após a publicação; não são fechadas NCs reais nem transferidos aparelhos como teste de publicação.
