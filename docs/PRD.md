# PRD — Catraca

Fonte de comportamento: [brief](brief.md). Cada critério Axx é mapeado no contrato da feature responsável.

## Features, dependências e waves

| ID | Feature | Provê | Consome | Wave |
|---|---|---|---|---|
| F01 | Fundação e acesso | seed, sessão e papéis | — | W1 |
| F02 | Eventos | CRUD, propriedade, rascunho/publicação | F01 | W2 |
| F03 | Compra e gateway | reserva transacional, ticket e resposta assíncrona | F01,F02 | W3 |
| F04 | API parceira | contrato HTTP externo | F02,F03 | W4 paralela |
| F05 | Check-in | decisão por código e registro de entrada | F02,F03 | W4 paralela |
| F06 | Painel | agregados e receita histórica | F02,F03,F05 | W4 paralela |
| F07 | Cancelamento | transição irreversível integrada | F02–F06 | W5 |

Grafo: `F01 → F02 → F03 → {F04,F05,F06} → F07`.

## Critérios de aceite

| Critério | Feature | Regras | Evidência observável |
|---|---|---|---|
| A01 | F01 | R13 | Seed repetível cria A/B/participante; sessão libera somente seu papel. |
| A02 | F02 | R01–R04,R13 | Dados inválidos/outro dono recusados; rascunho não lista; publicado lista. |
| A03 | F03 | R05–R09 | Pending ocupa; gateway altera; código é único; 30 compras/5 vagas = 5 aceitações. |
| A04 | F04 | R02,R05–R09 | Rotas/campos fixos; 401, 422, 404 e 409 na ordem definida. |
| A05 | F05 | R10 | Cinco mensagens exatas, seguindo prioridade. |
| A06 | F06 | R03,R05,R12 | Métricas usam tickets dos dois canais e preço congelado. |
| A07 | F07 | R11 | Cancelar bloqueia tudo, move estados e descarta gateway tardio. |

## Cross-feature

| ID | Dependência | Critério/prova |
|---|---|---|
| X01 | F01→F02 | A/B/participante não leem URL de evento alheio (A01,A02). |
| X02 | F02→F03 | Rascunho/cancelado não reserva; publicado calcula vaga (A02,A03). |
| X03 | F03→F04 | Ticket criado pela API acompanha status e disponibilidade (A03,A04). |
| X04 | F03→F05 | Código confirmado/pending/usado/alheio produz decisão correta (A03,A05). |
| X05 | F03→F06 | Receita soma preço de cada ticket, não o preço atual (A03,A06). |
| X06 | F07→F03/F04/F05/F06 | Cancelamento reflete em API, check-in, vagas e painel (A07). |

## Fora de escopo

Deploy, gateway real, e-mail/notificações, cadastro de organizador, app mobile, mapa de assentos, múltiplos ingressos por compra, transferência/cancelamento pelo participante e atualização em tempo real.
