# Vammo Carrinhos

Apps de gestão, conferência do mecânico e acompanhamento do encarregado. HTML, CSS e JavaScript sem build; integração com os serviços existentes de carrinhos, Google Workspace e Headwind MDM.

## Estrutura

- `vammo_cart_*.html`: estrutura e formulários dos três apps, com os mesmos endereços públicos.
- `assets/js/{checkin,gestor,encarregado}.js`: controladores existentes, extraídos dos HTMLs para permitir manutenção e revisão.
- `assets/js/domain.js`: normalização de carrinhos, interpretação dos QR e exportação CSV.
- `assets/js/qr-scanner.js`: câmera, leitura ao vivo, leitura por foto e liberação dos recursos.
- `assets/js/interface.js`: navegação, etapas, estados de sincronização e componentes comuns.
- `assets/js/phones.js`: gestão de celulares, última posição, troca de responsável, devolução e histórico.
- `backend/presence`: conector Apps Script do Headwind e API autenticada de celulares; ver o README dessa pasta.
- `assets/css/interface.css`: identidade visual comum e responsividade. Os arquivos por app preservam os componentes específicos.
- `assets/vendor`: jsQR 1.4.0 e qrcodejs 1.0.0, com licenças. O leitor funciona sem consultar CDN.
- `sw.js`: cache somente dos arquivos do mecânico; rede primeiro, cache em falha. Não intercepta Google login nem Apps Script.
- `local`: scripts de validação; não são dependências dos apps.

## Rodar localmente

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
```

Para os cenários de navegador, abrir uma sessão do Playwright CLI, executar primeiro `local/browser-setup.js` com `run-code` e fazer login usando **Entrar para teste**. Depois executar os cenários de `browser-panels.js`, `browser-mechanic.js`, `browser-scanner.js`, `browser-resilience.js` e `browser-supervisor.js` na mesma sessão. Os arquivos são funções aceitas por `playwright-cli run-code`; as chamadas externas são interceptadas pelo setup.

Os testes usam registros fictícios. Nunca executar a suíte funcional contra o endereço de produção. Para detalhes dos resultados e limites, ver `local/REVISAO-2026-12-11.md`.

Para celulares, executar `browser-setup.js`, depois `browser-phones-setup.js`, `browser-phones.js` e `browser-phones-scope.js`, nessa ordem. As chamadas de leitura e escrita ao Headwind ficam simuladas. Os testes exercitam transferência, histórico, equipe do supervisor, confirmação física e recuperação após timeout.

## Publicação e atualização

O frontend é servido pelo GitHub Pages a partir de `main`. A publicação inclui os três HTMLs, `assets/`, manifests e `sw.js`. Não copiar somente os HTMLs: os arquivos externos são obrigatórios.

A gestão de celulares também depende da versão atualizada do conector em `backend/presence`, mantendo a URL já configurada. O serviço principal de registros de carrinhos é outro projeto e não faz parte dessa publicação. `node local/deploy-presence.mjs` realiza o ensaio; `--release` publica uma versão fixa no conector, preserva a implantação anterior para reversão e verifica a exigência de autenticação. A leitura de origem para conferir alterações concorrentes é feita por `node local/pull-presence.mjs`. Os backups ficam ignorados pelo Git.

Ao modificar dependências do modo offline, atualizar a lista e a versão do cache em `sw.js`. Só os caches com prefixo `vammo-cart-sw-` podem ser removidos. Preservar as chaves existentes de login, rascunhos e fila no IndexedDB. Os dados reais não entram nas fixtures de teste.

## Direção de UX

Paleta: azul Vammo para ações (`#007ca8`), marinho para orientação (`#102b40`), fundo frio (`#f3f6f8`), branco (`#ffffff`), verde para confirmação (`#18734b`) e vermelho para problemas (`#bb343b`). Barlow no conteúdo, títulos em caixa normal, números com alinhamento consistente. Cores de estado sempre acompanhadas de texto.

O gestor abre com a operação: carrinhos em uso, devolvidos e pendências. Custos ficam em uma seção expansível. O cadastro de carrinhos fica separado da consulta diária. No celular, o menu fica recolhido. O mecânico escolhe **Pegar carrinho** ou **Devolver carrinho** e segue cinco etapas: identificação, conferência, fotos, assinatura e revisão. O fluxo apresenta instruções para recuperar a câmera e mantém a liberação manual vinculada ao supervisor.

O desenho foi revisto para a rotina da oficina: removidos splash de quatro segundos, fundos com fotos, efeitos de vidro e avisos automáticos que interrompiam o início da operação. A informação de uso, as pendências e a próxima ação têm prioridade sobre os indicadores financeiros.
