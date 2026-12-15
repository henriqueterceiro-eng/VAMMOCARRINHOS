# Reposição com aceite e controle do carrinho mãe

Estado desta entrega: protótipo funcional offline. `NcStockDomain.gs` contém as regras compartilháveis com o servidor; a ativação real ainda está bloqueada. `VAMMO_NC_FLOW` é habilitado apenas pelo simulador. O app oficial mantém seu comportamento até a integração de servidor passar pela revisão.

O colaborador solicita uma unidade para uma NC aberta. O líder separa (reserva), confirma a entrega física (uma única baixa), e o solicitante aceita no próprio app. O aceite fecha exclusivamente a ocorrência vinculada, sem outra baixa. Recusa mantém NC e pendência abertas; não devolve saldo automaticamente. Um retorno exige confirmação física e distingue ferramenta utilizável de quarentena. Nenhum prazo encerra uma NC automaticamente.

O líder informa uma contagem física com justificativa; divergência exige aprovação da gestão central por pessoa diferente de quem contou. Uma movimentação posterior invalida a contagem antiga. Saldo negativo e consumo de unidades já reservadas são bloqueados. O histórico identifica os dois participantes e cada etapa.

Antes de produção, implementar a persistência atômica das operações no serviço que possui `Estoque` e `Nao_Conformidades`, com validação criptográfica do Google ID token e escopo de colaborador/líder no servidor. As regras devem ser executadas sob transação/bloqueio, com chaves de operação duráveis, versões de estoque e da ocorrência e recuperação de resposta perdida. A identidade, base, quantidade e ocorrência nunca devem ser aceitas apenas da tela.

É obrigatório retirar as rotas antigas de escrita que permitem contornar o fluxo (`reporNC`, reaberturas, ajustes diretos, resoluções em massa e fechamento por checklist). Uma trava somente no navegador não protege o estoque contra apps antigos. Não ativar o sinalizador em produção enquanto esses caminhos não estiverem protegidos e testados no mesmo projeto de Apps Script. O protótipo bloqueia essas rotas no simulador.
