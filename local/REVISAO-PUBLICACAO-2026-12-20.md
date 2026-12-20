# Revisão para publicação — 20/12/2026

Publicação autorizada pelo usuário nesta data, após a revisão da demonstração. Não há registros fictícios na aplicação oficial. A demonstração permanece isolada em `output/Vammo-Carrinhos-Demo-Offline/`.

## Alterações finais

- Reposição e estoque conectados ao Apps Script de carrinhos, com identidade Google verificada no servidor, escopo por base/posse atual, recibo durável e gravação atômica. O líder entrega; o destinatário confirma no próprio app. A baixa ocorre uma vez e a NC fecha no aceite.
- Rotas antigas de baixa, ajuste e limpeza bloqueadas no servidor. O salvamento de checklist passa a falhar explicitamente quando não consegue o lock. Registro atrasado anterior a uma reposição não reabre aquela ocorrência; o histórico do checklist continua preservado.
- Cadastro legado sem base continua utilizável: o colaborador ativo recebe acesso às NCs de carrinhos com retirada recente registrada em seu nome. A consulta não confia em base enviada pelo navegador e preserva o direito de conferir uma entrega pendente depois do checkout. Não houve atribuição automática de base aos cadastros.
- Corrigida dependência de `NcStockDomain` que existia apenas na demo; a interface oficial usa o contrato de identificação da ocorrência e chama o servidor correto.
- Removidos da configuração os controles antigos de apagar histórico e o código de instalação obsoleto. Os antigos handlers de reset também redirecionam para as reposições sem limpar o cache local.
- Corrigidos contraste do login, legendas e informações secundárias, foco após atualização, repetição de etapa após falha de rede e identificador de operação em navegadores sem `randomUUID`.
- Fontes WOFF2 locais com licença, imagens de marca com dimensões explícitas e scripts adiados mantendo a ordem de execução. Cache do mecânico atualizado para v4 com 27 arquivos próprios. Removido o botão de gravação de registro fictício da configuração do mecânico.
- GitHub Pages exclui ferramentas de servidor e simulador pelo `_config.yml`. O build do Netlify monta `output/site` com arquivos estáticos oficiais; não copia código Apps Script, ferramentas locais nem runtime da demo.

## Verificação

Passaram as suítes de domínio/QR, celulares/autorização, adaptadores Headwind, evidências e alertas, fila do agente, investigação por carrinho, regras de estoque e adaptador atômico. O adaptador tem 21 verificações, incluindo repetição, falha de batch, recorrência, posse do carrinho sem cadastro de base e registro atrasado. O bundle verifica as alterações nos pontos esperados e mantém o manifesto e o restante do código remoto.

No navegador passaram o fluxo oficial de pedido/entrega/aceite com APIs simuladas, QR invertido por foto, checklist, três fotos, assinatura, erro de armazenamento, sincronização, preservação da fila e recarga offline. O cache serviu o documento e o decodificador sem rede. A regressão da demo passou em 19 cenários; a grade/panorama passou em 32, incluindo 40/60 unidades, cinco larguras, teclado, filtros e recuperação de perda de contexto WebGL. A cena de 40 carrinhos utilizou 13 draw calls e 17.800 triângulos, sem animação contínua quando parada.

Auditoria automatizada com axe-core 4.14.1: zero violações nos dez estados cobertos de login, operação, carrinhos, NCs, estoque, celulares, agente, formulário e recebimento. Resultados inconclusivos da ferramenta exigem inspeção humana; a auditoria não substitui a revisão completa de acessibilidade.

Três coletas Lighthouse 13.9.1 da entrada oficial local, sem login, durante a revisão: viewport 412×823, CPU 4× e rede móvel simulada (RTT 150 ms; 1.638,4 Kbps). Desempenho: 94/97/83; LCP: 2,04/2,04/3,48 s; CLS: 0/0/0,0015; acessibilidade automática: 100 nas três. São medições de laboratório da entrada, com variabilidade do carregamento do Google. Não representam dados de campo nem o desempenho de todos os fluxos autenticados. CrUX e INP de campo não foram aferidos. Relatórios completos ficam apenas no diretório ignorado `output/`.

Os testes funcionais usaram APIs simuladas ou a demo. As verificações da produção são de saúde, autenticação e leitura: não houve entrega de ferramenta, transferência de celular nem inferência OpenAI de teste contra a operação real.

## Operação e limites

No carrinho mãe, entradas e divergências passam pela contagem justificada e aprovação central por outra pessoa. O saldo mostrado é o registrado no sistema; não é uma leitura física automática. As posições do panorama são ilustrativas. O mapa de celular mostra a última posição recebida, com data e origem.

A central de alertas e o comparativo visual dependem de ativação nas configurações do agente. A análise de fotos exige `OPENAI_API_KEY` no servidor e revisão de qualidade com fotos reais. Nenhuma chave foi colocada no navegador e não foram feitas chamadas pagas de validação. A guia da câmera orienta enquadramento; o padrão físico e as silhuetas de ferramentas ainda precisam ser definidos e aprovados.

Os comandos de publicação dos serviços são `node local/deploy-presence.mjs --release` e `node local/deploy-carrinhos.mjs --release`. Sem `--release`, fazem ensaio. As cópias anteriores e os relatórios de versão ficam em diretórios ignorados `local/presence-remote/release-backup/` e `local/carrinhos-remote/release-backup/`. O endereço fixo de cada web app é mantido. Em falha de verificação, o script restaura a implantação anterior.

## Publicação confirmada

Apps Script de carrinhos atualizado da versão 49 para 50, com saúde, autenticação e bloqueio dos atalhos antigos confirmados. Conector de celulares/alertas atualizado de 23 para 24, com exigência de autenticação confirmada. Nenhuma movimentação real de estoque ou celular foi utilizada como teste.

O conteúdo funcional do commit `231e9eb` foi publicado no GitHub Pages e os 53 arquivos públicos corresponderam exatamente aos blobs do Git. Os endereços do simulador e das ferramentas de servidor retornaram 404 no site. `local/verify-release.mjs` repete essa verificação de leitura e grava o relatório somente em `output/release-verification.json`.
