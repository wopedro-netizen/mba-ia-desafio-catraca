# PRD — Catraca

## Features, contratos e waves

| ID | Feature | Provê | Consome | Wave |
|---|---|---|---|---|
| F01 | Fundação e acesso | contas, sessões e seed | — | W1 |
| F02 | Eventos | CRUD, publicação e propriedade | F01 | W2 |
| F03 | Compra e gateway | tickets, vagas, status | F02, F01 | W3 |
| F04 | API parceira | contrato HTTP externo | F02, F03 | W4 paralela |
| F05 | Check-in | validação de código | F02, F03 | W4 paralela |
| F06 | Painel | métricas financeiras | F02, F03, F05 | W4 paralela |
| F07 | Cancelamento | reversão irreversível | F02, F03, F04, F05, F06 | W5 |

Grafo: F01 → F02 → F03 → {F04, F05, F06} → F07. Cross-feature: C01 F01/F02 restringe gestão ao dono (R13); C02 F02/F03 só publicado compra (R02,R05–R08); C03 F03/F04 espelha ticket, vagas e erros (R05–R09); C04 F03/F05 aplica prioridade de check-in (R10); C05 F03/F06 calcula preço congelado e estados (R03,R12); C06 F07/{F03–F06} cancela tickets, API, check-in e painel (R11).

## Aceite rastreável

F01: A01 seed idempotente e login/isolamento (R13). F02: A02 valida futuro, capacidade, preço e rascunho/publicação (R01–R04). F03: A03 pending ocupa, gateway confirma/recusa, código único e concorrência não excede lotação (R05–R09). F04: A04 três rotas, chave, ordem de erros e compras externas integradas (R02,R05–R09). F05: A05 as cinco mensagens exatas, em prioridade (R10). F06: A06 confirmados, pendentes, check-ins, vagas, receita histórica e estornos (R03,R05,R12). F07: A07 cancelamento irreversível, sem edição/venda e resposta tardia inócua (R11). Assim R01–R13 são todos citados.

## Fora de escopo

Deploy, gateway real, e-mail, mobile, mapa de assentos, transferência/cancelamento pelo participante, atualização em tempo real e cadastro de organizador.
