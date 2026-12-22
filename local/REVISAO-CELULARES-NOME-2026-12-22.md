# Nome do dispositivo pelo e-mail

Correção do fluxo de celulares: o usuário confirmou que o código provisório aparecia no campo Número do dispositivo do Headwind. A entrega agora atualiza responsável e número legível. A publicação faz parte da continuidade do fluxo de celulares autorizado.

`nome.sobrenome@vammo.com` gera `Nome Sobrenome`. Se outro cadastro usar esse nome como número atual ou alias anterior de migração, é acrescentado o ID numérico fixo. O patrimônio, o ID do MDM e o histórico físico não são recriados. A reserva sem entrega permanece com número e responsável anteriores.

Para um aparelho que já foi atribuído, Atualizar nome pelo e-mail usa o responsável atual do servidor; um destinatário enviado pelo navegador não substitui esse vínculo. A ação preserva equipe, situação e data anterior de atribuição, sem outra confirmação de entrega. O histórico mostra nome anterior e novo.

## Integração

A atualização usa o mesmo payload editável do painel Headwind: `id`, `number`, `description`, `configurationId`, `imei`, `phone`, `groups`, `custom1`, `custom2`, `custom3`, `oldNumber`. Valores vêm de leitura fresca do aparelho; IMEI configurado não é substituído pelo IMEI observado em `info`. A permissão exigida é `edit_devices`, além da permissão de descrição já utilizada. Permissão negada ou configuração incompleta não confirma a operação.

O número antigo permanece em `oldNumber` para a sincronização do agente. O aplicativo distingue confirmação do servidor e sincronização no celular, e bloqueia uma nova migração de nome antes da anterior terminar. Erro depois do PUT invalida o cache antigo e permite reconciliar a mesma operação sem outra escrita. Os vínculos legados de carrinho são migrados somente após confirmar o novo número. Leituras não renomeiam aparelhos em lote, e operações antigas já pendentes continuam com o contrato original.

Referências públicas consultadas: [fluxo de renomeação Headwind](https://qa.h-mdm.com/17086/cannot-rename-the-device), [controlador do painel](https://github.com/h-mdm/hmdm-server/blob/master/server/src/main/webapp/app/components/main/controller/devices.controller.js), [recurso da API](https://github.com/h-mdm/hmdm-server/blob/master/server/src/main/java/com/hmdm/rest/resource/DeviceResource.java). Cópias de consulta ficaram somente no diretório ignorado `output/headwind-reference/`.

## Validação

- `node local/phones-naming.test.cjs`: 15 cenários de geração do nome, colisão, migração, confirmação, resposta perdida e correção sem troca de responsável.
- `node local/phones-naming-adapters.test.cjs`: 11 cenários de preservação dos campos do Headwind, permissões, cache, lookup e vínculos legados.
- `node local/phones-lifecycle-api.test.cjs`: 15 cenários, incluindo renomear apenas na entrega e atualizar o nome preservado no inventário físico.
- Regressões de domínio, adaptadores, ciclo físico e desempenho existentes aprovadas.
- `local/browser-phones-naming.js`: 10 cenários com gateway fictício, incluindo resposta perdida, histórico, nome já ocupado, celular, nome pendente de sincronização e atualização sem outra entrega.
- `local/browser-phones-lifecycle.js`: 21 cenários com nomes automáticos habilitados, incluindo nome preservado na reserva e alterado uma vez na entrega; conserto, formatação e patrimônio continuam funcionando.
- Fonte, referências por hash, build oficial e pacote da demonstração verificados. Pacote oficial: 58 arquivos. A demonstração atual mantém as transferências anteriores; os testes específicos usam o servidor local fictício.

Os testes não alteraram números, responsáveis, reservas ou aparelhos reais. Uma consulta de leitura ao caso informado confirmou que o cadastro provisório já tinha o responsável esperado. A mudança retroativa deve passar pela ação autenticada de atualizar nome, não por uma nova entrega nem por uma alteração automática durante a listagem.

## Publicação

Frontend identificado como `2026.12.22.5`. Antes da atualização, a implantação fixa 32 foi comparada à fonte publicada no Git; os 14 arquivos coincidiam após normalização dos fins de linha. O ensaio aprovou o bundle `d20cc71fa1e5e0fb7d217b08f52712e60d2051d647fff58ecab0c7f32ea7a690`. O portão de publicação exige também `automaticDeviceNames` na saúde e autenticação nas rotas de transferência e conferência. Backups e reversão permanecem ativos.

Backend publicado da versão 32 para 33 com o mesmo hash do ensaio. Saúde, nomes automáticos, autenticação nas rotas privadas e continuidade do ciclo físico confirmadas; zero escritas em aparelhos reais para testar. O frontend segue pelo GitHub Pages, com conferência dos 58 arquivos públicos contra o commit. A regressão anterior de navegador passou em 15 cenários; o teste foi ajustado para iniciar na largura desktop antes de navegar pelo menu.
