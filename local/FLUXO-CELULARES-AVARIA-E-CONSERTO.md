# Celulares: avaria, substituição e retorno de conserto

Status: implementado, com publicação autorizada em 22/12/2026. A entrada fica em Gestão de celulares → Avaria e conserto, no aparelho selecionado.

## Premissas confirmadas

- O aparelho substituto já tem outro cadastro no Headwind.
- O aparelho avariado é devolvido ao Terceiro, segue para conserto e pode retornar formatado.
- É necessário contar os aparelhos avariados por base e consultar motivos e histórico.

## Identificação dos aparelhos

Cada aparelho físico terá uma identificação própria, por exemplo `CEL-0017`, vinculada ao serial e IMEI. Ela acompanha o aparelho durante toda a vida útil, inclusive após formatação ou novo cadastro no Headwind. A identificação do cadastro no Headwind continua registrada como vínculo atual ou anterior desse patrimônio.

Uma substituição envolve dois aparelhos físicos e dois cadastros distintos. O novo recebe o vínculo operacional com colaborador e base; o antigo conserva seu histórico e o registro da avaria. A volta do mesmo aparelho com outro cadastro do Headwind não cria outra unidade no estoque. A correspondência de serial/IMEI precisa de conferência física; divergências ou identificadores duplicados exigem revisão.

## Fluxo na Gestão de celulares

| Etapa | Ação na tela | Resultado |
| --- | --- | --- |
| 1. Registrar avaria | Selecionar o aparelho, informar defeito, descrever o ocorrido e anexar foto opcional | Abre uma ocorrência e preserva base, responsável, serial/IMEI e data do relato. Enquanto não houver recebimento, a responsabilidade continua identificada. |
| 1a. Aprovar ou recusar | Coordenador da base ou gerência abre a avaria e aprova (observação opcional) ou recusa (motivo obrigatório) | Aprovada: a avaria passa a contar como **aguardando conserto** na base e libera as etapas físicas. Recusada: o aparelho volta ao uso com o mesmo responsável e a recusa fica no histórico. Quem registra e já aprova aquela base deixa a avaria aprovada no próprio registro. |
| 2. Receber aparelho avariado | Confirmar o recebimento físico e o local onde ficou | Aparelho passa para a custódia central e fica indisponível para entrega. O responsável e a base anteriores permanecem na ocorrência. |
| 3. Substituir aparelho | Escolher um substituto disponível, conferir serial/IMEI, colaborador e base e confirmar a entrega física | Novo aparelho assume o vínculo operacional. A substituição liga os dois patrimônios e a ocorrência de avaria. Pode ser concluída depois se não houver substituto. |
| 4. Enviar ao conserto | Informar assistência, observação e confirmar envio físico | Aparelho aparece como Em conserto, com data automática do envio. Sua base de origem continua no histórico de avaria. |
| 5. Receber do conserto | Conferir o aparelho físico, registrar o serviço e se voltou formatado | Aparelho entra em Aguardando configuração/testes. Continua indisponível para entrega. |
| 6. Configurar e liberar | Conferir ou refazer o cadastro no Headwind, associá-lo ao patrimônio e registrar os testes | Somente após a conferência o aparelho fica Disponível. Se o defeito persistir, retorna ao conserto com novo registro no mesmo histórico. |

A troca não depende de o aparelho avariado ligar ou transmitir posição. O envio à assistência e a entrega do substituto são etapas independentes: podem acontecer em ordens diferentes e em datas diferentes.

## Informações registradas

- Aparelho: patrimônio, modelo, serial, IMEI, cadastros atuais/anteriores do Headwind e situação.
- Avaria: tipo de defeito, descrição, foto, data, base de origem, último responsável e quem registrou/recebeu. O relato do defeito não atribui automaticamente culpa ao colaborador.
- Substituição: aparelho antigo, aparelho novo, colaborador, base, data, quem entregou e confirmação da entrega física.
- Conserto: assistência, envio, recebimento, serviço realizado, retorno formatado e resultado dos testes. Datas e autores de cada confirmação ficam no histórico.
- Local atual: na base, na custódia central ou na assistência. É separado da base onde ocorreu a avaria.

Tipos iniciais de defeito: tela/toque, bateria/carga, conector, não liga, dano por líquido, carcaça e outro. Descrição complementa a categoria; a assistência pode acrescentar o diagnóstico confirmado.

## Situações e contagens

Situações apresentadas: **Em uso**, **Avariado**, **Em conserto**, **Aguardando configuração/testes**, **Disponível** e **Baixado**. Baixa exige decisão explícita de retirada definitiva do patrimônio.

O painel mostra as contagens por base de avariados, em conserto, aguardando configuração/testes, reservados aguardando entrega e baixados. Os filtros incluem base, situação, defeito e busca por responsável, patrimônio, cadastro, serial ou IMEI. O histórico de cada aparelho mostra os episódios e suas datas.

**Aparelhos avariados** conta patrimônios únicos na situação atual. **Ocorrências de avaria** conta os episódios: três quebras do mesmo aparelho são três ocorrências de um aparelho. A quantidade em conserto não é somada à quantidade de avariados fisicamente na base.

## Aprovação da avaria (22/12/2026)

- Aprovam: **coordenador** da base (só a sua base) e **gerência** (todas as bases). A gestão central sozinha não aprova; quem precisar aprovar se cadastra como gerência.
- Cadastro em Gestão de celulares → **Aprovação de avarias: coordenadores e gerência**. Só a gestão central cadastra e remove; a lista fica na aba `Celulares_Aprovadores` (Papel, Base, Email, CadastradoPor, CadastradoEm). Linhas digitadas à mão na planilha também valem; papel ou e-mail inválido é ignorado.
- Sem aprovador cadastrado, as avarias novas ficam aguardando aprovação e a tela avisa. Avarias registradas antes desta regra seguem como aprovadas.
- Receber, reservar substituto, enviar ao conserto e as demais etapas recusam com `APPROVAL_REQUIRED` enquanto a avaria estiver pendente.
- O quadro **Celulares defeituosos por base** mostra, por base, quantos aparelhos estão aguardando conserto (avaria aprovada e ainda não enviada à assistência), aguardando aprovação e em conserto. Cada número abre a lista já filtrada.
- Acesso: o coordenador cadastrado entra pelo link de supervisor da sua base; a gerência cadastrada entra pelo link central. O cadastro de aprovador concede acesso à gestão de celulares dessas bases.
- Listas longas (substituto, destinatário, cadastro do Headwind, quem recebeu) têm caixa de busca: digitar parte do nome, e-mail, número ou serial filtra a lista, sem diferenciar acento; com um único resultado ele já fica selecionado.

## Desligamento e cadastro com QR (22/12/2026)

**Como o app sabe do desligamento.** O servidor lê `mechanics_r.employee.terminated_at` (cadastro da manutenção) pelo Metabase. Conta como desligado o e-mail @vammo.com cujas linhas todas têm data de desligamento real e já passada; quem foi recontratado tem uma linha aberta e fica fora. A consulta roda no máximo a cada 2 horas e a resposta fica guardada por 6 horas. Se o Metabase falhar, a tela continua com a última resposta, avisa que ela está desatualizada e mostra a idade; sem nenhuma resposta, avisa que os desligamentos não puderam ser consultados. A falha nunca aparece como "ninguém desligado". Depois de uma falha, o servidor espera 10 minutos antes de consultar de novo. A chave fica na propriedade `METABASE_API_KEY` do servidor.

**Fluxo.**

1. O celular de quem foi desligado aparece com o aviso **Colaborador desligado em DD/MM no cadastro da manutenção. Recolher o celular até DD/MM**. O prazo é de 48 horas; depois dele, o aviso fica vermelho e mostra os dias de atraso. O quadro por base ganhou a coluna de desligados a recolher, com quantos estão fora do prazo.
2. **Recolher celular** (no cartão, ou em Avaria e conserto → Recolher celular de desligado): o líder da base ou a gestão central registra que o celular saiu da mão da pessoa. A nota é opcional quando o cadastro confirma o desligamento e obrigatória quando não confirma. O vínculo com a pessoa é encerrado na hora; o celular fica **Recolhido por desligamento**. Se quem recolhe é a gestão central, já conta como recebido na central.
3. **Receber celular recolhido** (gestão central): confirma que o aparelho chegou à central.
4. **Zerar celular** (gestão central): o reset é feito à mão no aparelho; o Headwind gratuito não zera remotamente. As configurações bloqueiam o reset pelo menu: liberar pelo painel de administrador do aparelho (toque longo no ícone de chave e senha da configuração) ou usar o modo recovery. A tela exige confirmar que não havia conta Google no aparelho (senão a proteção de fábrica trava o próximo uso). O celular vai para **Aguardando configuração/testes**.
5. **QR para reativar no Headwind**: na etapa de configuração, gera o QR do mesmo cadastro, com o mesmo nome. O celular zerado lê o QR (tocar 6 vezes no mesmo ponto da tela de boas-vindas) e volta ao mesmo cadastro.
6. **Configurar, testar e liberar** (etapa que já existia): devolve o celular ao estoque disponível.

- **Cancelar recolhimento** (gestão central, com nota): para o caso de desligamento registrado por engano. O celular volta ao estoque, sem responsável; a pessoa precisa receber de novo pela atribuição comum.
- Recolhimento por desligamento não tem substituto: reservar e entregar substituto ficam fora desse caso.
- **Nome no estoque:** toda devolução recebida (comum, recolhimento de desligado, recebimento da avaria, retorno de conserto) troca o nome do aparelho no Headwind para **Reserva <base> <n>**, sem acento (ex.: Reserva Sao Mateus 1). O nome do colaborador só volta a aparecer na próxima entrega. O nome nunca se repete: é a próxima numeração livre da base, pulando nomes atuais e anteriores de outros cadastros. No aparelho, o nome muda quando o Headwind sincroniza.

**Cadastro de celular novo com QR (gestão central).** Botão **Cadastrar celular (QR)** no topo de Gestão de celulares: escolher a base e a configuração do Headwind (só aparecem as que têm QR de ativação). O app cria o cadastro no Headwind com o nome **Reserva <base> <n>**, sem repetir nome atual ou anterior, e mostra o QR com os passos. Na entrega, o nome passa a ser o da pessoa, como já acontece hoje. Se a resposta do Headwind se perder, tocar em Gerar QR de novo confere o mesmo cadastro, sem duplicar.

- **Cada QR serve a um único celular.** O Headwind identifica o aparelho só pelo nome do cadastro: dois celulares lidos com o mesmo QR passam a brigar pelo mesmo cadastro.
- Cadastro e QR de reativação ficam no histórico (`Celulares_Historico`), com autor, data e configuração.

## Regras da troca e do retorno

- Supervisores registram e acompanham ocorrências de suas bases. A gestão central confirma recebimento, envio/retorno de assistência, substituição entre bases e liberação após testes.
- O substituto precisa estar disponível, com identificação física conferida. A gestão central pode reservar um aparelho sem responsável vindo de outra base; a reserva registra a base de destino e a atribuição no Headwind só ocorre após entrega física. Um aparelho avariado, em conserto, ainda sem configuração ou com outro responsável não é oferecido como reserva disponível.
- O recebimento encerra o vínculo ativo do colaborador com o aparelho quebrado, preservando a fotografia desse vínculo na ocorrência. O novo só passa a constar como entregue após a confirmação da atribuição e da entrega física.
- As alterações dos dois cadastros são acompanhadas pela mesma operação de substituição. Falha parcial mostra Substituição em conferência e permite retomar sem repetir a entrega, duplicar registros ou apresentar sucesso antecipado.
- A formatação não encerra a avaria nem libera o aparelho por si só. O retorno precisa de recebimento, configuração e testes.
- Ao associar um novo cadastro do Headwind ao aparelho reparado, o cadastro anterior fica no histórico e deixa de contar como outra unidade ativa. Os dois aparelhos de uma substituição mantêm histórias próprias.
- Troca de serial é tratada como substituição do aparelho físico ou revisão de identificação. A mudança não sobrepõe silenciosamente o histórico existente.
- Histórico, posições e evidências do aparelho antigo não são transferidos para o substituto. A ocorrência e a substituição permitem navegar entre os registros relacionados.
- Os aparelhos avariados continuam no patrimônio e nos relatórios mesmo que o cadastro anterior desapareça do Headwind ou nunca mais se comunique.

## Exemplo

O `CEL-0017` de SBC apresenta tela quebrada. A gestão recebe o aparelho, registra a avaria e entrega o `CEL-0042` ao mesmo colaborador. O primeiro vai à assistência; o segundo fica em uso em SBC.

O `CEL-0017` retorna formatado e recebe outro cadastro no Headwind. Após conferência do serial/IMEI, esse cadastro é associado ao mesmo `CEL-0017`, com sua quebra e conserto anteriores. Ele passa pelos testes e volta ao estoque disponível. Continuam existindo dois aparelhos físicos.

### Substituto já cadastrado, aguardando atribuição

Quando um colaborador devolve um aparelho quebrado e a gestão já cadastrou outro aparelho, a ação começa pelo avariado e permite escolher o cadastro disponível como substituto. A tela mostra lado a lado aparelho antigo, aparelho novo, identificação física e colaborador destinatário.

O rascunho separa duas confirmações: **recebi o aparelho avariado** e **entreguei o substituto ao colaborador**. O recebimento do quebrado pode ser registrado mesmo quando o novo ainda está com a gestão. Nesse intervalo, o substituto fica reservado para aquela substituição, sem aparecer como entregue ou disponível para outra pessoa.

O motivo da avaria precisa ser informado; não é deduzido do status online do Headwind. A base deve vir de vínculo ou configuração/grupo confirmado: nome ou prefixo do cadastro do substituto, isoladamente, não concede acesso a uma equipe.

Ao concluir a entrega, o cadastro do substituto recebe o responsável e a base confirmados. O cadastro anterior conserva a referência ao último responsável no histórico da ocorrência e deixa de representar um aparelho em uso por ele. Recebimento por avaria é uma ação específica: não usa a devolução comum que torna o aparelho disponível.

O número legível do substituto no Headwind também passa a ser gerado pelo e-mail na entrega. Um código provisório não permanece como nome depois da confirmação. Quando houver nome igual em outro aparelho ou em uma migração pendente, o ID fixo é acrescentado para distinguir os cadastros. O ID numérico do MDM e o patrimônio não mudam. Aparelhos já atribuídos podem usar Atualizar nome pelo e-mail, sem registrar outra entrega. A mudança na tela física depende da sincronização do agente.

## Integração com o app atual

`Celulares_Vinculos` e `Celulares_Historico` continuam acompanhando a atribuição pelo ID do Headwind e pelo serial. A nova aba `Celulares_Patrimonio` guarda o histórico físico, as avarias e as substituições em um diário de operações. É criada somente na primeira operação válida; consultar não cria registros. O diário permite listar aparelhos na assistência e conservar seu histórico mesmo quando um cadastro desaparece ou é substituído.

As ações atuais de atribuição, devolução e conferência permanecem disponíveis para aparelhos operacionais. Aparelhos avariados, reservados, em conserto ou aguardando testes usam o fluxo específico. A liberação de um aparelho reparado exige configuração, testes e conferência física. Cadastros adicionais com serial/IMEI já conhecido aguardam associação e não somam outra unidade na lista. Sem identificadores comparáveis, é preciso conferir e informar a etiqueta patrimonial; um serial/IMEI divergente não pode ser sobreposto.

As operações com alteração no Headwind guardam a intenção antes da escrita e podem ser retomadas por Conferir etapa pendente. A confirmação física, o histórico de responsabilidade e o diário do patrimônio compartilham o lock do conector. Se a resposta do Headwind ou a confirmação local falhar, a etapa permanece pendente e bloqueia alterações paralelas, sem apresentar uma entrega como confirmada.

Fotos são opcionais, preparadas como JPEG pequeno no navegador e mantidas somente no histórico autenticado do patrimônio. Não são criados links públicos ou novas permissões do Google Drive. Consultas e testes não realizam movimentações reais.

Critérios de validação: contagem sem duplicar patrimônio; troca preservando responsável/base anteriores; substituto indisponível bloqueado; falha parcial retomável; retorno formatado preservando histórico; conflito de serial exigindo conferência; aparelho removido do Headwind permanecendo no inventário; permissões por base e gestão central.
