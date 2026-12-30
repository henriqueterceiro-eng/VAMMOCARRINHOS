# Treinamento guiado do IAgo

Entrada permanente no chat: **Me ensine a usar o app**. O IAgo pergunta **Qual é a sua dúvida?** e oferece Gestão de celulares, Gestão de carrinhos e Menus laterais.

Cada tema tem passos curtos com a mesma identidade Vammo: avatar existente, azul #007fa8, marinho #123447, cartão branco e exemplo em fundo #eef7fc. O alvo real da tela fica em destaque e o restante recebe uma máscara. O cartão do IAgo se posiciona ao lado, acima ou abaixo do alvo conforme o espaço disponível; no celular mantém os controles de navegação acessíveis.

O tour usa Anterior, Próximo, Concluir e Sair. A leitura em voz alta é opcional e usa a voz em português oferecida pelo navegador; o texto sempre continua disponível. A preferência de voz não contém dados pessoais.

O tour navega pelas áreas e explica os controles. Não preenche formulários, confirma transferências, movimenta estoque ou inicia análises pagas. Exemplos são identificados como treinamento. Menus escondidos para o perfil não entram no roteiro. Um formulário modal aberto precisa ser concluído ou fechado antes de iniciar o tour.

Usar um diálogo nativo para manter teclado e foco dentro da explicação. Alvos são destacados por uma camada visual, sem alterar o cadastro ou habilitar controles restritos. Sair restaura a área e a posição anteriores e volta à conversa. Logout ou renovação de login interrompe o tour e remove as camadas, sem reabrir o guia sobre a entrada. Alvos removidos por atualizações têm alternativa na própria área; telas sem dados continuam com explicação e exemplo.

O conteúdo é local e determinístico: esta função não faz inferência de IA nem consome o orçamento mensal. As consultas normais da tela continuam sujeitas à sessão e às permissões existentes.

## Validação e entrega

- `iago-tour.test.cjs`: os três temas, conteúdo explicativo com exemplos/alvos alternativos, filtros de menus por perfil e roteiros sem operações executáveis.
- Navegador: 38 verificações do tour, percorrendo os três roteiros, com conclusão, Anterior, saída, voz opcional, ausência de voz, teclado, 360/390 px, formulário já aberto, renovação de login, logout, lista vazia e menus do supervisor. A narração foi validada com um dublê da API de voz; a voz real depende do navegador.
- Regressão do chat: 19 verificações aprovadas, incluindo investigação, autorização por base, limite de análises e descarte de respostas após troca de conta. Suítes Node de chat, controles e orçamento aprovadas.
- Chamadas que executam transferências, movimentações de estoque e análises pagas não foram acionadas pelo tour. IDs pendentes de operações foram preservados.
- Sintaxe, dependências, IDs, hashes dos assets e pacote oficial de 66 arquivos conferidos. Nenhuma mudança no backend.

Prévias com dados simulados: `output/iago-training-menu.png`, `output/iago-training-phones-desktop.png`, `output/iago-training-carts-desktop.png` e `output/iago-training-mobile.png`. Versão preparada: `2026.12.30.3`.

Para repetir: executar os setups de browser, celulares, agente e chat, depois `browser-iago-training.js`. Manter as identidades e todos os serviços de produção interceptados durante os testes.
