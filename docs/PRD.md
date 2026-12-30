# PRD — Catraca

Fonte normativa: [brief](brief.md). O produto permite vitrine pública, compra por participante, operação por organizador e compra/consulta por parceiro autenticado.

## Features, interfaces e waves

| ID | Feature | Provê | Consome | Wave |
| --- | --- | --- | --- | --- |
| F01 | Fundação e identidade | banco, seed, sessão e papéis | — | W1 |
| F02 | Eventos | CRUD, propriedade, publicação e vitrine | F01 | W2 |
| F03 | Compra | reserva, ticket, gateway simulado e concorrência | F01, F02 | W3 |
| F04 | Parceiros | contrato HTTP externo | F02, F03 | W4 paralela |
| F05 | Check-in | validação por código e entrada única | F02, F03 | W4 paralela |
| F06 | Painel | agregados operacionais do evento | F02, F03 | W4 paralela |
| F07 | Cancelamento | transição irreversível e bloqueios | F02–F06 | W5 |

Grafo: `F01 → F02 → F03 → {F04, F05, F06} → F07`.

W4 foi implementada em worktrees independentes a partir de `117dcb8`, nos PRs públicos [#4](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/4), [#5](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/5) e [#6](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/6). F07 foi integrada pelo [#7](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/7). Esses links são evidência de histórico; aprovação é controlada pelos relatórios e pelo estado.

## Rastreabilidade dos requisitos

| Requisito | Feature responsável | Critério observável |
| --- | --- | --- |
| R01 | F02 | valida nome, futuro, local, lotação e preço |
| R02 | F02/F04 | somente publicado e não cancelado lista/vende |
| R03 | F02/F03/F06 | capacidade respeita ocupação; preço congelado |
| R04 | F02 | gestão em URL própria |
| R05 | F03/F04 | vagas = capacidade − pending − confirmed; cancelado = zero |
| R06 | F03 | compra cria pending e responde antes do gateway |
| R07 | F03 | lock transacional impede ultrapassar capacidade; 409 para esgotado |
| R08 | F03 | gateway confirma/recusa; recusa libera vaga |
| R09 | F03/F04 | código único e ticket visível/consultável |
| R10 | F05 | inválido, cancelado, não confirmado, usado e liberado |
| R11 | F07 | cancelamento é irreversível e bloqueia job tardio |
| R12 | F06 | estados, check-ins, vagas, receita confirmada e estornados |
| R13 | F01/F02 | papel e proprietário restringem operação |

## Critérios cross-feature

| ID | Critério |
| --- | --- |
| X01 | sessão, papel e dono impedem acesso cruzado entre organizadores/participantes |
| X02 | rascunho/cancelado não chega à reserva; publicado calcula vagas corretamente |
| X03 | ticket da API compartilha reserva, estado e disponibilidade com compra web |
| X04 | check-in observa estado final do ticket e aceita uma única entrada |
| X05 | painel usa preço congelado e tickets de ambos os canais |
| X06 | cancelamento repercute em API, check-in, vagas, painel e jobs atrasados |

## Fora de escopo

Gateway real, e-mail/notificações, cadastro de organizador, app mobile, mapa de assentos, transferência, cancelamento pelo participante, atualização em tempo real e deploy fora do GitHub.

## Critérios de aceite por feature

| Feature | Aceite executável |
| --- | --- |
| F01 | seed idempotente, login e isolamento de papéis/dono |
| F02 | data futura, campos válidos, rascunho invisível e publicação controlada |
| F03 | ticket pending, resposta assíncrona, código único, preço congelado e rajadas concorrentes |
| F04 | três rotas, chave obrigatória e ordem de erros do contrato |
| F05 | cinco mensagens de R10, prioridade fixa e check-in atômico |
| F06 | painel com ambos os canais, vagas, estados, receita confirmada e estornos |
| F07 | transições atômicas, irreversibilidade e job tardio inócuo |

`test/api.test.js` prova gates rápidos e concorrência; `test/flow.test.js` percorre E1–E5 e é a evidência integrada dos critérios cruzados X01–X06.

## Decisões do MVP

- IDs são textos com prefixos (`usr_`, `evt_`, `tkt_`); códigos de ticket são únicos.
- Sessões usam cookie HttpOnly e são persistidas no PostgreSQL.
- A data é armazenada como `timestamptz`; toda validação compara contra o instante atual.
- O painel não inclui tickets recusados, cancelados ou estornados em Receita; Estornados é uma contagem distinta.
- Sem atualização em tempo real: o avaliador recarrega a página para observar o gateway.
