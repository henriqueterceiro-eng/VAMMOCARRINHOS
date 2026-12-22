# Resolver NC pelo líder — revisão de 22/12/2026

Status: implementação concluída e ensaio aprovado. Publicação autorizada pelo usuário em 22/12/2026.

Cada ocorrência do carrinho ganhou o botão Resolver NC. A reposição pode começar ali, sem uma solicitação anterior do mecânico. O líder escolhe um destinatário ativo, confirma a entrega física e o servidor registra uma única baixa no carrinho mãe da própria base da NC. Solicitação ou reserva anterior é reaproveitada, protegendo as reservas de outras entregas. A ocorrência permanece aberta.

O app do mecânico apresenta um aviso com os recebimentos pendentes e abre diretamente a conferência. Apenas o destinatário pode aceitar ou informar divergência. O aceite encerra a ocorrência exata e não gera outra baixa. O aviso funciona dentro do app aberto, com consulta ao entrar/retomar/conectar e a cada 30 segundos enquanto visível; não é uma notificação do sistema operacional com o app fechado.

Ferramenta faltante encontrada tem ação própria com foto e confirmação física. Avaria não oferece o atalho de encontrada. Os envios de fotos e as solicitações automáticas do checklist foram preservados; uma pendência não impede check-in ou checkout.

## Verificação

- `node local/nc-stock.test.cjs`: 49 cenários de domínio, incluindo reposição direta, isolamento por base, reservas, identidade e aceite.
- `node local/nc-stock-adapters.test.cjs`: 49 cenários de persistência, autorização, atomicidade, recibo e caixa de recebimentos.
- `node local/nc-evidence.test.cjs` e `node local/carrinhos-bundle.test.mjs`: aprovados.
- `local/browser-nc-leader.js`: 18 cenários, incluindo cada botão do carrinho, foto, falta de saldo, falha antes da entrega, resposta perdida depois da entrega, repetição com a mesma chave, aviso e aceite.
- `local/browser-nc-checklist.js`: 17 cenários de fotos, fila, solicitação automática, troca de identidade e conclusão do checklist.
- `local/browser-nc-source.js`: 9 cenários de regressão do caminho anterior e do destino autenticado das chamadas.
- `local/browser-demo-nc-leader.js`: 4 cenários da reposição direta e aceite na demonstração, sem chamadas externas.
- `node local/check-source.cjs`, `node local/build-site.mjs` e `git diff --check`: aprovados. Pacote oficial com 56 arquivos públicos, sem código do servidor ou simulador.
- `node local/build-demo.mjs` e `node local/demo-package.test.cjs`: aprovados, pacote com dados fictícios.

Os testes funcionais usaram serviços, identidades e imagens fictícias; não alteraram NCs, estoque ou celulares reais. As duas telas foram inspecionadas visualmente: contexto claro no desktop, formulário sem transbordamento horizontal em 390 px, rolagem interna e confirmação física legível. Evidências locais em `output/playwright/nc-lider-aguardando-aceite.png` e `output/playwright/nc-lider-encontrada-mobile.png`.

## Ensaio e publicação

A fonte remota foi comparada por conteúdo à última versão publicada no Git e à implantação fixa 51. Os oito arquivos coincidiram, sem alteração concorrente detectada. Após a conferência, a cópia local ignorada foi atualizada por `local/pull-carrinhos.mjs`.

`node local/deploy-carrinhos.mjs` passou com `release:false`, origem 51 e hash do bundle `61d5acbc8357ab322bfdbf2709c71e84a6fac4b67ba3c08c2364ea7cefa735ca`. O ensaio não cria versão nem atualiza a implantação. A verificação de publicação passou a exigir também `leaderResolution` e `mechanicInbox` na saúde do servidor.

O backend foi publicado com `node local/deploy-carrinhos.mjs --release`, da versão 51 para 52, mantendo o mesmo hash do ensaio. Saúde, reposição pelo líder, caixa de recebimentos, exigência de autenticação e bloqueio das rotas antigas foram confirmados. Backup e implantação anterior foram preservados; nenhuma movimentação real foi feita para testar.

O frontend recebeu identificação `2026.12.22.3` e referências dos arquivos atualizadas por conteúdo. O pacote oficial de 56 arquivos passou pela conferência de fonte e build. A publicação segue pelo GitHub Pages na branch `main`, com verificação posterior de correspondência dos arquivos públicos ao commit. A validação em produção deve ser somente de leitura; a entrega e o aceite funcionais foram testados no ambiente isolado.

Na revisão de NCs, o fluxo de avaria/substituição de celulares ficou como proposta separada. A implementação posterior está documentada em `local/REVISAO-CELULARES-CONSERTO-2026-12-22.md`. O caso informado foi preservado como rascunho privado ignorado pelo Git; a publicação do fluxo não registra uma entrega física automaticamente.
