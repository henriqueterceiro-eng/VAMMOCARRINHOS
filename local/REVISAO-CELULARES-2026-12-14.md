# Gestão de celulares — 14/12/2026

Integração ao conector Headwind já existente. Menu renomeado de **Frota Vammo** para **Gestão de celulares**. A revisão também inclui a nova estrutura visual e as correções de QR e envio descritas em `REVISAO-2026-12-11.md`.

## Entrega

- Lista por equipe e responsável, busca por nome, e-mail, ID, serial ou IMEI e filtros de situação.
- Última posição com data, horário e origem GPS/rede; aviso quando a posição é antiga.
- Troca de responsável com confirmação física e motivo; solicitação de devolução e recebimento da devolução.
- Atualização do e-mail do responsável no Headwind, preservando ID, serial, nome do cadastro e outras observações.
- Histórico persistente, controle de concorrência e reconciliação após falha de rede. Nenhuma confirmação antecipada ou transferência duplicada.
- Autenticação Google verificada no servidor e equipe baseada em `Acessos`, `Colaboradores`, configuração/grupos MDM e vínculo formal. Não depende de check-in em carrinho.

## Evidências

- `phones.test.cjs`: 29 verificações de domínio, transferência, serial e validação RSA real de tokens de teste.
- `phones-adapters.test.cjs`: 16 verificações dos formatos Headwind, atualização restrita da descrição, autorização da API e leitura da planilha sem repetição por aparelho.
- `browser-phones.js`: 15 cenários passaram, sem exceções de JavaScript, com Headwind simulado.
- `browser-phones-scope.js`: 3 cenários passaram para equipe do supervisor, destinatários permitidos e renovação de autenticação.
- Regressão: 20 verificações de QR/domínio; 11 painéis em 44 layouts sem overflow; fluxo de mecânico, scanner normal/invertido, outbox e offline passaram novamente. Supervisor e encarregado também passaram.
- Ensaio do conector conferiu o código atual remoto contra o baseline e a implantação fixa anterior, versão 23, sem alterações concorrentes.
- Capturas em `output/playwright/gestao-celulares-desktop.png` e `gestao-celulares-mobile.png`, com pessoas e aparelhos fictícios.

## Limites

Não foram transferidos aparelhos reais durante os testes. O login web e a primeira troca real precisam ocorrer com a conta do gestor; a sessão do terminal serve para publicar, não para substituir a identidade Google do app. A conta Headwind precisa poder editar a descrição. O app apresenta a recusa se faltar essa permissão.

Localização depende dos registros enviados pelo agente Headwind e pode estar antiga. Desligamento no RH não foi conectado automaticamente: o gestor solicita a devolução e registra a entrega ao novo colaborador. O vínculo anterior permanece até o recebimento ou transferência confirmado. As câmeras físicas que apresentaram problemas ainda precisam de conferência na oficina.
