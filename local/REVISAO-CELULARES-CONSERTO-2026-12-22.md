# Celulares: avaria, substituição e conserto

Implementação validada e publicação autorizada pelo usuário em 22/12/2026. Frontend identificado como `2026.12.22.4`. A entrada fica em Gestão de celulares → Avaria e conserto, no aparelho selecionado.

## Comportamento

- Registrar avaria preserva defeito, explicação, foto opcional, responsável e base de origem. O recebimento físico pela gestão é uma etapa independente e mantém o aparelho indisponível.
- Reservar substituto registra a custódia central e o destinatário pretendido, sem atribuir o cadastro no Headwind. Somente a entrega física confirmada atribui responsável e base. A gestão central pode reservar um aparelho disponível que veio de outra base; os supervisores continuam limitados ao próprio escopo.
- Enviar ao conserto e entregar o substituto são independentes. O retorno, inclusive formatado, fica aguardando configuração e testes. A liberação exige conferência física e identificação compatível, associando o cadastro atual ao patrimônio existente. Identificadores divergentes não podem ser sobrepostos.
- O diário físico mantém os aparelhos quando o cadastro desaparece do MDM. Cadastros com identificação já conhecida aguardam conferência e não somam outro aparelho na lista. Situação, base, defeito e busca filtram o inventário; cada aparelho mantém os episódios e datas no histórico.
- A intenção da operação é persistida antes da alteração externa. O mesmo lock protege patrimônio e responsabilidade. Resposta perdida ou falha da confirmação final mantém uma etapa retomável, sem repetir a entrega. A transferência comum respeita os bloqueios de avaria, reserva e conserto.

## Verificação

- `node local/phones-lifecycle.test.cjs`: 41 cenários de identidade física, custódia, conserto, reserva, entrega, permissão, versões, recuperação e reutilização de aparelho já reparado.
- `node local/phones-lifecycle-api.test.cjs`: 14 cenários com adaptadores de planilha e gateway fictícios, incluindo lock sem reentrada do ScriptLock, perda de resposta, falha da gravação final e alteração de permissão no MDM.
- `node local/phones.test.cjs`: 29 cenários existentes de responsabilidade e verificação funcional da identidade.
- `node local/phones-adapters.test.cjs`: 22 cenários de integração e autorização.
- `node local/phones-performance.test.cjs`: aprovado, 253 aparelhos, duas consultas Headwind, nenhuma busca de localização ao abrir a lista.
- `local/browser-phones-lifecycle.js`: 19 cenários do fluxo completo, usando as regras e adaptadores reais contra a fixture local; inclui recarga durante pendência, nova inscrição MDM, foto, contagem, formulário móvel, entrega separada e logout.
- `local/browser-phones.js`: 15 cenários de regressão de consulta, transferência, devolução, histórico, erro e tela móvel.
- `local/browser-phones-scope.js`: três cenários de escopo do supervisor e ocultação após limpar credenciais.
- `node local/check-source.cjs`, `git diff --check` e `node local/build-site.mjs`: aprovados. Pacote oficial de 58 arquivos sem runtime fictício ou código do servidor.
- `node local/build-demo.mjs` e `node local/demo-package.test.cjs`: aprovados para as funcionalidades anteriores da demonstração. O novo ciclo físico é validado no servidor de teste separado, não simulado pelo runtime offline atual.

As telas foram inspecionadas em desktop e 390 px. A próxima ação tem destaque, a reserva informa que o aparelho ainda está com a gestão, e os formulários usam rolagem interna, foco visível e confirmação física. Evidências em `output/playwright/celulares-substituto-aguardando-entrega.png` e `output/playwright/celulares-retorno-formatado-mobile.png`.

Todos os testes funcionais usam identidades, aparelhos e serviços fictícios. O servidor da fixture escuta somente em `127.0.0.1:8797`. Nenhuma transferência, reserva, ocorrência ou conserto real foi criado como teste. O caso informado pelo usuário permanece no rascunho privado ignorado pelo Git; publicar o fluxo não registra automaticamente a entrega de um substituto.

## Publicação

Antes da atualização, os 13 arquivos remotos da implantação fixa 30 foram comparados com a última fonte publicada no Git (`902b30b`). Cinco apresentaram somente diferenças de fim de linha; não havia diferenças de código. A cópia de comparação foi atualizada por `local/pull-presence.mjs` após essa revisão.

O ensaio final de `local/deploy-presence.mjs` aprovou 14 arquivos, com hash `915de6d2787de1c4254f2bf954c401ee7aa1cf41b2fb0f2f584943c44b3cc705`. A publicação utiliza o mesmo portão com `--release`, mantendo o endereço do conector, backup e reversão automática. O portão exige autenticação nas três rotas de ciclo físico e confere as capacidades por `phones.health`, sem criar registros reais.

Backend publicado da versão 30 para 31, com o mesmo hash do ensaio. Autenticação, inventário físico e retorno de conserto confirmados pelo portão; zero escritas em aparelhos reais para validação. A cópia anterior e o resultado estão no diretório privado ignorado `local/presence-remote/release-backup/`.

A revisão final publicou a versão 32, hash `13885f41b9737b0cd4c45152d85220c95dd5b79b98cf02935e15ca5a32e6ce70`, para priorizar a reserva atual quando o substituto já tiver uma avaria encerrada no próprio histórico. O teste adicional confirmou que o botão abre a ocorrência que aguarda a reposição, preservando o episódio anterior. A fonte 31 foi conferida contra o commit publicado antes da atualização, e o portão confirmou novamente saúde e autenticação. Os arquivos públicos do frontend permaneceram iguais.

O frontend segue pelo GitHub Pages na branch `main`. A verificação posterior compara os 58 arquivos públicos aos blobs do commit e confere a exclusão das ferramentas internas. A API mantém os escopos OAuth existentes; fotos pequenas são preservadas no diário autenticado, sem links públicos ou novos escopos do Drive.
