# Demonstração offline antes da substituição do app

Após a revisão de 15/12, o usuário escolheu integrar os dois estudos: panorama 3D de toda a base e painel compacto. Eles usam a mesma seleção, filtros e detalhe lateral. O visual anterior com grandes modelos em cada card foi substituído. O modelo segue a referência fornecida: estrutura azul, duas gavetas claras, prateleiras e rodízios.

## Pacote para revisão

`node local/build-demo.mjs` gera `output/Vammo-Carrinhos-Demo-Offline/`. O ZIP entregue contém somente o aplicativo de demonstração e seus arquivos locais. O app oficial não carrega `demo-runtime.js`, e o pacote não contém backend Apps Script, chave, credencial ou histórico real.

No Windows, `INICIAR-DEMO.cmd` abre um servidor local em `127.0.0.1:8837`. O servidor usa PowerShell/.NET, sem instalação de Node ou Python. `PARAR-DEMO.cmd` encerra somente esse servidor de demonstração. O pacote também tem um cache próprio para recarregar e navegar com o navegador offline.

Todos os perfis e registros são fictícios. Há acesso de gestor, líder da Mooca, mecânico e acompanhamento do encarregado; casos de ferramenta ausente, lacuna visual, bateria baixa, comunicação antiga, cadastro duplicado e pessoa inativa. Transferências, histórico, conferências e um novo check-in ficam gravados só no armazenamento da demonstração.

## Validação

- 19 cenários passaram em Chrome com a internet do navegador desativada, sem interceptações externas de Playwright.
- Login fictício, grade 3D, transferência João → Pedro, histórico, confirmação incerta e reconciliação sem duplicar passaram.
- Investigação MC 03/Alicate de corte e suas seis imagens locais, conferência do líder, identidade por perfil e bloqueio de outra equipe passaram.
- Registro completo do mecânico com QR por imagem, checklist, três fotos, assinatura e confirmação no armazenamento local passou. O acompanhamento da base recebeu o novo registro.
- A página inicial recarregou offline. A tentativa de fetch para outro domínio foi bloqueada. Foram observadas zero requisições externas e zero exceções de JavaScript.
- Uma chave de armazenamento criada fora da demonstração permaneceu intacta. Dados locais e bancos IndexedDB da demonstração têm prefixo próprio.
- A grade real passou em 21 verificações de 3D e interação, 12 painéis em 48 layouts, e na regressão do mecânico, scanner, fila e offline. O agente passou em 41 verificações de evidências/autorização e 13 de fila/limite/lease. Os 45 testes de celulares e 20 de domínio também passaram.

## Limites da demonstração

O login, o Headwind e as respostas da IA são simulados. A janela de investigação é calculada pelas mesmas regras de evidência, usando fatos visuais fictícios. Nenhuma inferência real foi feita nas fotos da oficina. A versão oficial ainda precisa da chave OpenAI no servidor, validação de qualidade nas fotos reais e autorização posterior de publicação.

O pacote de demonstração não deve ser publicado como app oficial. A publicação deve usar os arquivos de produção, sem o simulador. A câmera física e a lanterna dos aparelhos que apresentaram problema continuam dependendo de teste no equipamento real. A demo oferece foto de exemplo e QR por imagem para revisar o fluxo no computador.

## Complemento de 15/12/2026

O pacote ganhou `design-fleet.html`, com dois estudos isolados para aprovação visual: panorama 3D de 40–60 unidades e matriz compacta com detalhe sob seleção. Nenhum deles substitui a tela final antes da escolha do usuário. As posições são ilustrativas, sem localização física real.

O botão Investigar do gestor passou a abrir o dossiê do carrinho clicado: NCs abertas, ferramentas envolvidas, fotos e histórico específico. Na demo, MC 03 mostra Alicate de corte e MC 06 mostra Combinada 10mm. O fluxo permanece simulado e offline. No código preparado para produção, a consulta é autenticada e lê as pendências diretamente da planilha.

Validação adicional: 14 verificações do dossiê/autorização e 19 cenários no navegador passaram, incluindo seleção entre carrinhos, ausência de problemas, troca rápida de seleção, 40 identificações sem sobreposição, escala de 60 unidades, filtros, celular e navegação sem internet. A regressão completa da demo também passou nos 19 cenários anteriores, com zero requisições externas e zero exceções de JavaScript. As 41 verificações de evidências, 13 de fila e verificação do pacote também passaram.
## Estoque, aceite e orientação de foto — 15/12/2026

Na demonstração, a nova tela do carrinho mãe substitui os ajustes livres por saldo registrado, reservas, saídas aguardando aceite e conferências independentes. O líder continua responsável pela entrega; o colaborador solicitante confirma o recebimento no próprio app. O saldo é debitado uma única vez na entrega, e apenas o aceite encerra a ocorrência vinculada. Recusa não devolve saldo automaticamente. O retorno físico distingue material utilizável de quarentena. Divergência de contagem exige aprovação central por pessoa diferente e não pode sobrescrever movimentações posteriores.

O fluxo está ativo apenas no simulador (`VAMMO_NC_FLOW`). Para produção, ainda falta o adaptador autenticado/atômico no servidor de carrinhos e a proteção conjunta dos caminhos antigos de fechamento e ajuste. A versão de origem foi verificada com o sinalizador desativado; o pacote offline simula as duas identidades e bloqueia os atalhos antigos. Não houve publicação.

A câmera recebeu uma guia discreta e opcional de enquadramento. O vídeo inteiro é mostrado e a foto salva não contém a guia. O padrão físico das ferramentas ainda será definido; não há silhueta aprovada nem IA executada durante a captura. Um quadro já decodificado também libera a captura caso não chegue outro callback de vídeo, mantendo a verificação de estado e tamanho da imagem.

Validação: 31 testes das regras de estoque/entrega/aceite, 22 cenários novos no navegador, regressão offline dos 19 cenários anteriores e os 32 da tela integrada de carrinhos passaram. A demo não fez requisições externas nem gerou exceções de JavaScript. O cache próprio do app do mecânico passou com 17 arquivos locais e preservação de registros fora de ordem para conferência.
