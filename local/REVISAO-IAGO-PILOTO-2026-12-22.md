# IAgo — piloto, liberação por base e consumo

Publicação autorizada em 22/12/2026. Interface `2026.12.22.10` e conector de celulares versão 37, preservando a URL existente. Nenhuma base foi habilitada e os testes não fizeram chamadas pagas.

## Comportamento entregue no código

- Nome IAgo e avatar original com fundo transparente na central. O arquivo do projeto é `assets/img/iago-avatar.png`; ferramenta e prompt estão em `local/IAGO-AVATAR.md`.
- Painel **IAgo por base** com ativação/desativação de análises de NCs somente para a gestão central. Todas as bases começam desligadas quando não há liberação explícita. Ativar uma base não aciona inferência nem habilita as outras.
- Validação no servidor antes de aceitar o pedido e novamente antes do envio/reserva. Consultar fotos e recibos existentes continua disponível. Desativação não cancela uma requisição já enviada.
- Teto compartilhado de US$ 43 por mês para as novas chamadas do IAgo, com consumo calculado, reservas e saldo global. Consumo e reservas aparecem separados por base; desligar ou reativar preserva a contabilidade.
- Contagem prévia da entrada, incluindo imagens e esquema; reserva do custo máximo de entrada/saída com margem de 10%, sob lock; conciliação pelo uso retornado. Falha de rede ou uso desconhecido mantém a reserva. Modelos sem preço conferido e contabilidade inválida impedem novas inferências.
- Alertas de celulares e consulta de rastreio existentes não dependem da liberação de NCs. Os novos cruzamentos de presença Mechanics, origem do aparelho no check-in e mínimos de estoque permanecem escopo posterior, conforme a avaliação; esta alteração não os apresenta como implementados.

## Validação

- `node local/iago-budget.test.cjs`: 12 verificações de cobrança, concorrência, timeout, persistência, modelos, conciliação e virada de mês.
- `node local/iago-controls.test.cjs`: 8 verificações de liberação, autorização, bloqueio padrão, histórico e consumo por base.
- Regressões de NCs manuais, autorização, evidência visual, histórico e trabalhador legado.
- Playwright: 11 verificações do avatar, controles, consumo e telas de 360, 390, 768 e 1440 px; mais 19 verificações de recuperação de pedidos, limite por clique e ausência de inferência ao consultar o histórico.
- Dados, identidades, imagens e respostas externas dos testes são simulados. Não foram usados tokens de produção para inferência.
- Capturas inspecionadas: `output/playwright/iago-controles-desktop.png` e `output/playwright/iago-controles-mobile.png`.
- Pacote público gerado com 59 arquivos, sem código do servidor ou runtime de demonstração; sintaxe, referências, identificadores HTML e manifests conferidos.
- Ensaio `node local/deploy-presence.mjs` concluído com `release:false`, partindo da versão remota 36. Nenhuma publicação foi efetuada e nenhuma base foi habilitada.
- Publicação do servidor com `node local/deploy-presence.mjs --release --expect-nc-off`: versão 37, autenticação exigida inclusive em `agent.base.settings`, orçamento de US$43 e `iagoNcEnabledBaseCount:0`, sem movimentar aparelhos reais. Backup e resultado ficam no diretório ignorado `local/presence-remote/release-backup/` do checkout de publicação.
- Checkout isolado para esta publicação: `output/iago-publish-2026-12-22`. A base remota da versão 36 foi preservada; alterações de celulares em andamento no checkout principal não entraram no pacote.

## Limites do piloto

O orçamento é calculado pela aplicação com os preços Standard conferidos em 22/12/2026, sem descontos de cache. Não controla gastos de outras aplicações na mesma conta, câmbio, tributos ou infraestrutura. O livro começa nas chamadas desta versão; não reconstitui a fatura histórica. A chave, o acesso real ao modelo e a compatibilidade do endpoint de contagem precisam ser confirmados no primeiro teste autorizado da base, que continua sujeito ao orçamento e à liberação. Não habilitar uma base para fazer essa confirmação sem autorização do usuário.
