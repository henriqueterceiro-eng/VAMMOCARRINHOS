# Sessão única no gestor — 23/12/2026

O gestor aceitava o perfil salvo sem conferir se a credencial Google ainda existia e estava válida. Cada módulo tentava corrigir essa situação com outro botão Google e reinicializava o mesmo SDK, substituindo o callback da entrada.

Agora a entrada é a única responsável pelo Google Sign-In. Celulares, IAgo e NCs usam a credencial da mesma conta. O perfil salvo sozinho não libera a entrada. Uma credencial válida da mesma aba é reaproveitada ao recarregar. A identidade e as permissões continuam verificadas pelo servidor em cada operação; não há ampliação do prazo dos tokens.

Se faltar autenticação ou o servidor exigir renovação, a confirmação fica na entrada. Formulários em diálogos são mantidos e reabertos na mesma conta. Consultas podem ser retomadas; entregas, baixas e análises não são repetidas automaticamente. Pedidos de NC interrompidos pela autenticação conservam o mesmo identificador. Respostas atrasadas de uma credencial anterior não invalidam uma entrada nova. Falta de permissão não abre outro login. Troca de conta limpa os módulos antes de recarregar, e logout em outra aba bloqueia a sessão local.

## Validação

- `check-source.cjs` e `build-site.mjs`: sintaxe, IDs, dependências e pacote oficial de 61 arquivos.
- Suítes Node de domínio, celulares, avaria/conserto, estoque/NCs e chat aprovadas.
- Navegador com Google e servidores simulados: 25 verificações de sessão, 19 do chat, 18 do líder até o aceite do mecânico e 15 de celulares. Sem erros de execução.
- A sessão foi conferida em entrada, recarga, expiração local e no servidor, credencial de outra conta, erro de permissão, renovação com formulário aberto, teclado, IDs pendentes e troca de conta.
- Regressões de NCs e celulares cobrem estoque debitado uma vez, reconciliação de resposta perdida, foto de ferramenta encontrada e aceite explícito do mecânico.

Pacote `2026.12.23.2`. Alteração somente no frontend; nenhuma publicação dos servidores, ativação de base ou inferência paga foi necessária. O teto e as liberações existentes do IAgo não são modificados.

Para repetir o teste de sessão, usar `browser-setup.js`, `browser-phones-setup.js`, `browser-agent-setup.js` e `browser-iago-chat-setup.js` e então `browser-session.js`. As identidades e APIs precisam permanecer interceptadas. A documentação do Google recomenda uma única inicialização por página: https://developers.google.com/identity/gsi/web/reference/js-reference.
