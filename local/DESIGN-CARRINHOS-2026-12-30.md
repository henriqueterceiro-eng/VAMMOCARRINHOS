# Carrinhos e conferência de acesso

Referência escolhida pelo usuário: cards do encarregado. Levar essa leitura ao gestor e supervisor, com as ações já existentes da operação.

Paleta: marinho `#123447`, azul Vammo `#007fa8`, fundo `#f2f6f8`, branco `#ffffff`, verde `#18734b` e âmbar `#946000` para atenção. Barlow da aplicação, códigos dos carrinhos em Barlow Condensed. Texto alinhado à esquerda, títulos em caixa normal.

Cada card é um carrinho: código e perfil no topo, situação escrita, responsável, registro e celular. Rodapé com fotos/histórico e QR manual. NCs e divergências recebem botões próprios. Cards são a visualização inicial, inclusive para quem tinha o panorama antigo salvo; o panorama permanece disponível por escolha.

Detalhes abrem sob demanda, sem dividir permanentemente a área de cards. A grade usa a largura disponível, cai para uma coluna no celular e mantém alvos de 44 px. Não reduzir os cards a uma matriz de códigos.

```
[ Base ]     [Em uso] [Devolvidos] [Com NC] [Conferir acesso]
[ Buscar responsável ou carrinho ] [Situação] [Ordem]

┌ MC 03               Mecânico ┐  ┌ MC 04                 ┐
│ Em uso                      │  │ Devolvido             │
│ Nome do responsável         │  │ Último responsável    │
│ Registro 30/12, 08:20        │  │ Registro ...          │
│ Celular · contato e horário │  │                       │
│ [2 NCs] [Conferir acesso]    │  │ Sem pendência         │
│ [Fotos e histórico] [QR]     │  │ [Fotos...] [QR]       │
└─────────────────────────────┘  └───────────────────────┘
```

Conferência determinística do IMEI informado no registro contra o cadastro dos aparelhos, sem inferência paga. Uma divergência gera uma pendência persistente da base do carrinho. O supervisor registra situação e nota com autoria e horário. Cada registro é avaliado uma vez, evitando que uma transferência posterior crie um alerta retroativo. Sem identificação ou sem histórico confiável não há afirmação de uso de aparelho pessoal. Falha na consulta preserva pendências salvas e informa indisponibilidade. A conferência não bloqueia retirada ou devolução e não altera NCs de ferramentas.
