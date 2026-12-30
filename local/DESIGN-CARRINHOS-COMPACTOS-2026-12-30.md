# Revisão dos cards: leitura do status em primeiro lugar

Correção do feedback: os cards publicados ficaram grandes e não permitiam identificar rapidamente os carrinhos logados.

Grade com cards de aproximadamente 200–230 px no computador e duas colunas no celular. Faixa verde escrita Logado, faixa cinza escrita Deslogado e estado próprio Sem registro. O estado do carrinho vem do último check-in/check-out; o estado de conexão do celular aparece em outra linha, escrito Celular online/offline.

Na grade: código, NCs, nome do responsável, horário, conexão do celular e ações curtas. E-mail completo, perfil, evidências de acesso e histórico continuam nos detalhes. QR manual, fotos, resolução de NCs e a flag de acesso são preservados. Botões continuam com pelo menos 44 px de altura.

Manter a identidade Vammo (Barlow/Barlow Condensed, azul #007fa8, marinho #123447). Usar verde #18734b com texto branco para o carrinho logado, cinza #e3e9ee com texto #344c60 para deslogado. A cor da faixa do carrinho não muda por causa da bateria ou da conexão do celular.

```
┌──── Logado ─────────┐  ┌─── Deslogado ──────┐
│ MC 03          2 NC│  │ MC 04              │
│ João Silva         │  │ Maria Lima         │
│ Retirada 08:25     │  │ Devolução 08:40     │
│ Celular online     │  │ Sem retirada ativa │
│ Fotos | QR | Acesso│  │ Fotos | QR manual  │
└────────────────────┘  └────────────────────┘
```

Conferir densidade por dimensões reais no navegador, leitura dos três estados, atualização do celular, larguras 360/390/768/1440 e preservação dos fluxos de conferência e NCs. A revisão é somente de frontend.

Validação: cards medidos em 219 × 194 px a 1440 px, com cinco por linha; duas colunas em 360/390 px e ações de 44 px. As 20 verificações novas de densidade/estados, 16 de cards/conferência e 18 de reposição até o aceite do mecânico passaram com APIs e identidades simuladas. Sintaxe, dependências, hashes de assets e pacote oficial de 61 arquivos conferidos. Sem erro de execução no navegador nem operação real durante os testes.

O e-mail completo está visível nos detalhes. A conexão do celular não redefine o estado Logado/Deslogado do carrinho, e uma consulta pendente ou desatualizada não aparece como uma confirmação de offline/online. O backend e a flag de divergência já publicados não precisam de alteração.
