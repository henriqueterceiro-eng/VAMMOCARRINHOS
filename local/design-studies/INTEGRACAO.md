# Integração aprovada em 15/12/2026

O usuário escolheu os dois modos. A tela Gestão de carrinhos usa uma única seleção, base e filtros para o panorama 3D e o painel compacto. A preferência é lembrada separadamente para computador e celular; a entrada padrão no celular é compacta. Fotos, QR, liberação manual e investigação ficam no detalhe do carrinho selecionado.

A cena usa o catálogo e a situação operacional da base autorizada; não usa os dados fixos do estudo visual. Posições são ilustrativas, com ordem derivada da ordenação escolhida e sem alegar localização física. Filtros mantêm as posições dos carrinhos que continuam visíveis. Uma única cena WebGL usa instâncias e só desenha quando necessário. Falha de GPU abre o painel compacto e mantém as ações disponíveis.

A demonstração passou a incluir 40 carrinhos fictícios na Mooca. A atualização do simulador adiciona esses carrinhos ao armazenamento exclusivo da demo, preservando transferências, conferências e registros já criados. O pacote continua sem consultas externas. Não houve publicação.

Validação: 32 cenários da integração passaram no navegador, sem chamadas externas e sem exceções de JavaScript. Foram conferidos 40 identificações sem sobreposição, 60 carrinhos, filtros/seleção compartilhados, investigação MC 03/MC 06, QR, preferências, cinco larguras, teclado e fallback/recuperação da GPU. A cena de 40 unidades usou 13 chamadas de desenho e 17.800 triângulos. O cabeçalho da demo passou a respeitar a altura real do aviso de dados fictícios.
