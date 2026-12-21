# Correção do cancelamento na gestão de celulares

O usuário apresentou a tela oficial sem lista e com a mensagem do navegador `signal is aborted without reason`. O cliente encerra a consulta após 45 segundos. A consulta legada de leitura ao Headwind respondeu com 253 dispositivos, confirmando a disponibilidade básica da integração.

O gateway novo chamava `cfg_()` para normalizar cada aparelho. Cada chamada lê quatro propriedades do Apps Script. Uma regressão com 253 dispositivos reproduziu 1.024 leituras na consulta fria; com a configuração capturada uma única vez, são 16 leituras, duas consultas paginadas ao Headwind e nenhuma consulta de GPS durante a abertura da lista. A execução aquecida teve oito leituras de propriedades.

A busca ao log de posições também saiu do caminho da listagem. Posições já disponíveis no cache continuam visíveis. Ao localizar um aparelho sem posição em cache, a API autenticada consulta apenas o número escolhido. Ela filtra eventos do próprio aparelho, preserva o horário da observação e recarrega o vínculo antes de responder. Troca de base, responsável, serial ou número durante a busca impede anexar a posição ao cadastro anterior.

O cliente explica timeout e falha de conexão em português, libera a atualização para nova tentativa e preserva dados anteriormente recebidos. Um timeout de transferência continua pendente e a recuperação reutiliza o mesmo ID de operação. Uma resposta tardia de GPS não substitui o mapa de outro aparelho. Falha do GPS não esconde a lista de celulares.

Validação: regressão de 253 aparelhos; dez verificações de localização/autorização/concorrência; 29 de domínio e login; 16 de adaptadores; 41 do agente e 13 da fila. No navegador, passaram nove cenários de timeout/recuperação/localização, os 15 anteriores de celulares e três de escopo do supervisor. As escritas desses testes são simuladas. Nenhum aparelho real ou responsável foi alterado durante a validação.

As verificações de produção conferem fonte publicada e exigência de autenticação, sem transferências reais. O teste real da sessão do usuário depende da recarga do app após a publicação. A sessão de publicação Google foi renovada pelo usuário; ferramentas locais agora podem renovar o access token em memória sem gravar nem imprimir credenciais.
