# Vammo Carrinhos

Apps de gestão, conferência do mecânico e acompanhamento do encarregado. HTML, CSS e JavaScript; integração com carrinhos, Google Workspace e Headwind MDM. Revisão de publicação: `local/REVISAO-PUBLICACAO-2026-12-20.md`.

## Estrutura

- `vammo_cart_*.html`: estrutura e formulários dos três apps, com os mesmos endereços públicos.
- `assets/js/{checkin,gestor,encarregado}.js`: controladores existentes, extraídos dos HTMLs para permitir manutenção e revisão.
- `assets/js/domain.js`: normalização de carrinhos, interpretação dos QR e exportação CSV.
- `assets/js/qr-scanner.js`: câmera, leitura ao vivo, leitura por foto e liberação dos recursos.
- `assets/js/interface.js`: navegação, etapas, estados de sincronização e componentes comuns.
- `assets/js/phones.js`: gestão de celulares, última posição, troca de responsável, devolução e histórico.
- `assets/js/phones-lifecycle.js`: avaria, recebimento, reserva sem entrega, substituição, conserto e retorno formatado no mesmo patrimônio.
- `assets/js/nc-checklist.js`: foto de ferramenta encontrada ou quebrada e envio automático das solicitações de itens faltantes após o registro, com fila própria no celular.
- `assets/js/nc-leader.js`: Resolver NC no próprio carrinho, com foto de encontrada ou reposição pelo carrinho mãe da base e destinatário confirmado.
- `assets/js/nc-inbox.js`: aviso de ferramentas entregues no app do mecânico; abrir o aviso não aceita o recebimento.
- `assets/js/carts-ui.js` e `assets/css/carts.css`: panorama e painel compacto da base, com seleção, filtros e detalhe do carrinho compartilhados. A preferência é lembrada por computador/celular.
- `assets/js/cart-3d.js`: uma cena WebGL com carrinhos instanciados, carregamento sob demanda, enquadramento e seleção por rótulo ou pelo modelo. Posições ilustrativas; falha de GPU mantém o painel compacto disponível.
- `assets/js/agent.js`: central de alertas e investigação de ferramentas por histórico e evidências.
- `backend/presence`: conector Apps Script do Headwind e API autenticada de celulares; ver o README dessa pasta.
- `backend/carrinhos`: regras, autenticação e persistência atômica de estoque, reposição e aceite; ver `NC-ESTOQUE.md`.
- `assets/css/interface.css`: identidade visual comum e responsividade. Os arquivos por app preservam os componentes específicos.
- `assets/vendor`: jsQR 1.4.0, qrcodejs 1.0.0 e Three.js 0.187.0, com licenças. Leitor e visualização não dependem de CDN.
- `sw.js`: cache somente dos arquivos do mecânico; rede primeiro, cache em falha. Não intercepta Google login nem Apps Script.
- `local`: scripts de validação; não são dependências dos apps.

## Rodar localmente

Para revisar sem tocar no app oficial, use o pacote separado de demonstração:

```powershell
node local/build-demo.mjs
```

Ele é gerado em `output/Vammo-Carrinhos-Demo-Offline/`. No Windows, abrir `INICIAR-DEMO.cmd` inicia a demonstração em `http://127.0.0.1:8837/`, com todos os arquivos locais, dados fictícios, login simulado e armazenamento separado. Não requer Node/Python para usar o pacote pronto. `PARAR-DEMO.cmd` encerra o servidor. A demo inclui gestor, líder, mecânico e encarregado e pode ser reiniciada pelo próprio app. Nunca publicar esse pacote como versão oficial.

As fontes WOFF2 do app e da demo estão em `assets/fonts/`, com licenças OFL. Para conferir o pacote: `node local/demo-package.test.cjs`. O teste de navegação sem internet está em `local/browser-demo.js`; ele usa o servidor local do pacote e não instala mocks de rede do Playwright. Evidências e limites em `local/REVISAO-OFFLINE-2026-12-14.md`.

Para desenvolvimento com os serviços existentes:

```powershell
python -m http.server 8796 --bind 127.0.0.1
```

Abrir `http://127.0.0.1:8796/vammo_cart_checkin.html` ou `vammo_cart_gestor.html`. O login real do Google depende de uma origem autorizada. Os testes de navegador interceptam login e backend para não registrar operações reais.

## Conferir antes de publicar

```powershell
node local/domain.test.cjs
node local/check-source.cjs
node local/phones.test.cjs
node local/phones-adapters.test.cjs
node local/phones-lifecycle.test.cjs
node local/phones-lifecycle-api.test.cjs
node local/phones-naming.test.cjs
node local/phones-naming-adapters.test.cjs
node local/agent.test.cjs
node local/agent-worker.test.cjs
node local/nc-stock.test.cjs
node local/nc-stock-adapters.test.cjs
node local/nc-evidence.test.cjs
node local/carrinhos-bundle.test.mjs
node local/build-site.mjs
```

Para os cenários de navegador, abrir uma sessão do Playwright CLI, executar primeiro `local/browser-setup.js` com `run-code` e fazer login usando **Entrar para teste**. Depois executar os cenários de `browser-panels.js`, `browser-mechanic.js`, `browser-scanner.js`, `browser-resilience.js` e `browser-supervisor.js` na mesma sessão. Os arquivos são funções aceitas por `playwright-cli run-code`; as chamadas externas são interceptadas pelo setup.

Os testes usam registros fictícios. Nunca executar a suíte funcional contra o endereço de produção. Para detalhes dos resultados e limites, ver `local/REVISAO-2026-12-11.md`.

Para celulares, executar `browser-setup.js`, depois `browser-phones-setup.js`, `browser-phones.js` e `browser-phones-scope.js`, nessa ordem. As chamadas de leitura e escrita ao Headwind ficam simuladas. Os testes exercitam transferência, histórico, equipe do supervisor, confirmação física e recuperação após timeout.

Para o agente, instalar também `browser-agent-setup.js` antes do login e executar `browser-agent.js`. Para a tela integrada de carrinhos, gerar a demo com `node local/build-demo.mjs`, iniciar o servidor local em 8837 e executar `browser-fleet-3d.js` nessa demonstração, sem mocks de rede. São 32 cenários: modos compacto/3D, 40–60 unidades, seleção e filtros compartilhados, bases, investigação específica, QR, persistência da preferência, celular e perda/recuperação de contexto. A cena não mantém animação quando está parada. `browser-demo.js` cobre a regressão dos demais fluxos offline; `browser-demo-migration.js` verifica a preservação do histórico fictício na atualização de 8 para 40 carrinhos na Mooca.

`browser-agent-photos.js` usa os mesmos setups, em sessão nova, para conferir a galeria sem chave/ativação da IA, o histórico expansível, os avisos de arquivos não vinculados, a recuperação de falha da prévia, a troca de carrinho e quatro larguras de tela. Não executa inferência real. As regras de cobertura e isolamento ficam em `node local/cart-investigation.test.cjs`.

O modelo foi construído a partir da foto fornecida: estrutura azul, duas gavetas claras, prateleiras e rodízios. Ele é ilustrativo; a análise das ferramentas usa as fotos reais publicadas. O bundle Three.js foi preparado com esbuild 0.28.2; a fonte temporária fica ignorada em `local/three-build/`.

O agente funciona somente por solicitação: **Pendências → Investigar NC → Acionar IA para as NCs**. Cada clique analisa até dois registros do carrinho, com dez tentativas diárias como limite inicial da operação. A prévia não chama a OpenAI; consultar um pedido pendente não repete inferência. Não há monitoramento periódico. Configuração e limites: `backend/presence/AGENTE.md`. Validação: `node local/agent-manual.test.cjs`, `node local/agent-activation.test.cjs`, `node local/agent-worker.test.cjs` e `local/browser-agent-manual.js` após os setups de navegador. Os testes simulam o provedor e não comprovam precisão visual real.

## Publicação e atualização

O frontend é servido pelo GitHub Pages a partir de `main`. A publicação inclui os três HTMLs, `assets/`, manifests e `sw.js`. Não copiar somente os HTMLs: os arquivos externos são obrigatórios.

No gestor, a entrada, os celulares, as NCs e o IAgo compartilham a mesma credencial Google por aba. O perfil lembrado em `localStorage` não libera a entrada sem uma credencial válida da mesma conta. Somente a entrada inicializa o Google Sign-In; quando o servidor exigir renovação, todos os módulos retornam a essa entrada. Na mesma conta, os formulários abertos são restaurados e as consultas podem ser retomadas; operações não são repetidas automaticamente. Trocar de conta limpa o estado dos módulos antes de recarregar. Expiração e falta de permissão são tratadas separadamente; a verificação da identidade e do escopo continua no servidor.

Antes de publicar uma alteração em JavaScript/CSS, executar `node local/version-assets.mjs --write`. Os três HTMLs referenciam cada arquivo local por uma URL com a versão do seu conteúdo, evitando reutilizar um bundle antigo quando a página é atualizada. `check-source.cjs` e `build-site.mjs` impedem o pacote se as referências estiverem desatualizadas. Isso não substitui o código que já está em execução numa aba aberta: nesses casos, reabrir a página. O rodapé do gestor e a meta `vammo-release` identificam a versão da tela para o suporte.

`browser-cached-gallery.js` simula a retenção do bundle antigo e verifica que a página usa a nova URL. Executar após `browser-setup.js`, antes dos setups privados do agente. `browser-live-photos.js` é uma conferência somente de leitura: verifica links e carregamento das três fotos de um registro recente do OC 16 sem login, inferência, alteração de permissões ou exposição dos links no resultado. `browser-existing-ncs.js`, com o backend isolado por `browser-setup.js`, reproduz a retirada com duas NCs herdadas sem encerrar ocorrências nem movimentar ferramentas.

A gestão de celulares também depende da versão atualizada do conector em `backend/presence`, mantendo a URL já configurada. O serviço principal de registros de carrinhos é outro projeto e não faz parte dessa publicação. `node local/deploy-presence.mjs` realiza o ensaio; `--release` publica uma versão fixa no conector, preserva a implantação anterior para reversão e verifica a exigência de autenticação. A leitura de origem para conferir alterações concorrentes é feita por `node local/pull-presence.mjs`. Os backups ficam ignorados pelo Git.

Ao modificar dependências do modo offline, atualizar a lista e a versão do cache em `sw.js`. Só os caches com prefixo `vammo-cart-sw-` podem ser removidos. Preservar as chaves existentes de login, rascunhos e fila no IndexedDB. Os dados reais não entram nas fixtures de teste.

## Direção de UX

Paleta: azul Vammo para ações (`#007ca8`), marinho para orientação (`#102b40`), fundo frio (`#f3f6f8`), branco (`#ffffff`), verde para confirmação (`#18734b`) e vermelho para problemas (`#bb343b`). Barlow no conteúdo, títulos em caixa normal, números com alinhamento consistente. Cores de estado sempre acompanhadas de texto.

O gestor abre com a operação: carrinhos em uso, devolvidos e pendências. Custos ficam em uma seção expansível. O cadastro de carrinhos fica separado da consulta diária. No celular, o menu fica recolhido. O mecânico escolhe **Pegar carrinho** ou **Devolver carrinho** e segue cinco etapas: identificação, conferência, fotos, assinatura e revisão. O fluxo apresenta instruções para recuperar a câmera e mantém a liberação manual vinculada ao supervisor.

O desenho foi revisto para a rotina da oficina: removidos splash de quatro segundos, fundos com fotos, efeitos de vidro e avisos automáticos que interrompiam o início da operação. A informação de uso, as pendências e a próxima ação têm prioridade sobre os indicadores financeiros.

## Reposição com aceite e guia de foto

`assets/js/nc-workflow.js` e `backend/carrinhos/NcStockDomain.gs` implementam solicitação pelo mecânico, separação, entrega pelo líder, aceite individual e fechamento da ocorrência exata. O líder também pode iniciar a reposição diretamente em Resolver NC, sem solicitação anterior. A baixa ocorre uma vez na entrega, no carrinho mãe da base da ocorrência. O mecânico recebe um aviso no app aberto e precisa aceitar para encerrar a NC. Recusa mantém a NC aberta; retorno físico separa ferramenta utilizável de quarentena. Contagem divergente exige aprovação central independente e não sobrepõe movimentos posteriores.

O app oficial usa a API autenticada e atômica, com proteção dos escritores antigos. A demonstração usa as mesmas regras com dados fictícios locais. Ver [NC-ESTOQUE.md](backend/carrinhos/NC-ESTOQUE.md). Não publicar o simulador como app oficial. O ensaio do servidor é `node local/deploy-carrinhos.mjs`; somente `--release` publica, preservando backup e reversão.

`camera-guide.js` oferece somente enquadramento e mantém a guia fora da foto capturada. O padrão de posições por ferramenta ainda precisa ser definido e aprovado em um carrinho real; ver [PADRAO-5S.md](local/PADRAO-5S.md). O cache do mecânico inclui os módulos de NC e o aviso de recebimentos.

Validação: `node local/nc-stock.test.cjs` e `node local/nc-stock-adapters.test.cjs` para regras, autorização e persistência; `local/browser-nc-leader.js`, após `local/browser-setup.js` no servidor 8796, para a reposição direta e o aviso/aceite. `local/browser-demo-nc-leader.js` confere o mesmo fluxo no pacote gerado, servido em `8796/output/Vammo-Carrinhos-Demo-Offline/`.
