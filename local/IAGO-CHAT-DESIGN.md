# IAgo em conversa

O líder abre um chat pelo avatar flutuante, pede as NCs ou a conferência dos celulares e recebe dados da base autorizada. A conversa trabalha sobre os mesmos registros e ações do sistema; consultas simples usam regras verificáveis, sem inferência paga. Investigar fotos continua dependendo de liberação por base, orçamento e ação explícita do líder.

## Direção visual

Preservar Barlow e a identidade Vammo. Paleta: navy `#122f43`, ciano `#00b9dc`, azul de ação `#007fa3`, fundo `#f4f8fb` e branco `#ffffff`. Texto alinhado à esquerda, avatar original como elemento de identidade. A conversa fica em uma janela lateral discreta, acessível em qualquer aba do gestor/líder; em telas pequenas ocupa a largura disponível sem encobrir o campo de mensagem pelo teclado.

```text
                           [avatar IAgo]
                   +--------------------------+
                   | avatar IAgo       Fechar |
                   | Base selecionada         |
                   |                          |
                   | conversa e resultados    |
                   | NCs / alertas / evidência |
                   |                          |
                   | pedido em texto   Enviar |
                   +--------------------------+
```

A janela é uma conversa, com respostas e ações específicas sobre carrinhos e celulares. Sem gráficos decorativos ou nova página de apresentação. O avatar existente é reutilizado, sem nova geração de imagens. Revisão: essa escolha atende ao pedido de chatbot e conserva a navegação do produto; cards pequenos só entram quando agrupam a ferramenta, o carrinho e sua ação.

## Dados e permissões

- Toda mensagem chega a uma rota autenticada. O servidor aplica o escopo de base e não aceita privilégios enviados pelo cliente.
- Se “minha base” for ambíguo, o IAgo pede a seleção entre as bases permitidas.
- A conversa fica em memória, vinculada à conta, e é limpa no logout. Nenhum texto do usuário entra como HTML.
- Pedidos suportados: listar NCs abertas, conferir celulares e investigar uma NC/ferramenta. Pedidos ambíguos recebem opções, sem inventar dados ou executar movimentações.
- O chat não habilita bases nem altera estoque, vínculo ou encerramento de NC. Ações operacionais usam as telas autorizadas existentes.

## Investigação anterior à NC

Usar a primeira ocorrência aberta da NC como âncora. Priorizar fotos imediatamente anteriores e, quando necessário, retroceder até a última presença visual identificável. Não selecionar fotos posteriores à abertura para estimar quando começou a falta. Reaparição posterior não apaga esse intervalo histórico.

Mostrar uma janela, suas fotos e lacunas. Sem presença anterior válida, o início permanece desconhecido. Foto que mostra a ferramenta no próprio registro da NC gera divergência para conferência. Avaria não é tratada como ausência. Cada chamada continua limitada e conciliada no orçamento do IAgo, sem ativação de bases reais durante testes.
