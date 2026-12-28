# Auditoria integrada independente 004

## Escopo

- **Data:** 2026-12-28 (America/Sao_Paulo)
- **Branch e commit avaliados:** `main` em `9b691e262c0ac10fcf4c3d7cc795494859eec8b4` — `docs: record independent feature re-evaluations`
- **Evidência de execução:** `npm run fluxo`, executado após o commit de teste `76b90e008c0a848f87f14e9c31ac2e8cf153aa0f` (`test: cover cancelled event check-in`)
- **Limite da auditoria:** esta auditoria registra a execução fornecida; não iniciou containers nem repetiu a execução.

Entre `76b90e0` e o HEAD de `main` acima, os arquivos alterados são exclusivamente documentação e estado de relatórios. Não houve alteração posterior da implementação ou da suíte de fluxo; portanto, a evidência executada inclui a cobertura adicionada em `76b90e0` e permanece aplicável ao código no commit atual.

## Evidência de execução integrada

`npm run fluxo` foi concluído com sucesso em **78,718 s**, com **4 de 4 grupos aprovados**.

| Grupo verificado | Evidência registrada | Resultado |
| --- | --- | --- |
| Publicação e API parceira | Fluxo de evento, disponibilidade e respostas esperadas da API foram validados. | Passou |
| Gateway, painel e check-in | Confirmação/recusa assíncrona do gateway, preço histórico no painel e regras de check-in foram validados. | Passou |
| Propriedade, cancelamento e resposta tardia | Restrições de organizador, efeitos do cancelamento e proteção contra retorno tardio do gateway foram validados. | Passou |
| Concorrência | Duas rodadas de 30 compras validaram a capacidade sem excedê-la. | Passou |

O terceiro grupo inclui a asserção introduzida em `76b90e0`: o check-in de ticket de evento cancelado é recusado. A execução bem-sucedida confirma essa cobertura integrada, que a auditoria 003 havia deixado pendente de execução.

## Veredito

**APROVADO** — a suíte integrada passou integralmente após a inclusão do cenário de check-in em evento cancelado. Como o HEAD de `main` contém somente alterações documentais posteriores, a evidência é aplicável ao commit atual `9b691e262c0ac10fcf4c3d7cc795494859eec8b4`.
