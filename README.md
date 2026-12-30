# Catraca

MVP de venda e controle de ingressos. A entrega usa Node.js, PostgreSQL e um gateway de pagamento simulado; não realiza deploy em nuvem.

## Visão da entrega

| Área | O que está disponível |
| --- | --- |
| Compra pública | vitrine, cadastro, login, compra assíncrona e consulta de ingresso |
| Operação | criação, publicação, gestão de evento, painel e check-in idempotente |
| Integração | catálogo, compra e consulta pela API de parceiros autenticada |
| Confiabilidade | PostgreSQL, transações, locks de linha e teste de concorrência R07 |
| Reprodutibilidade | Docker Compose ou Podman Compose, seed idempotente e testes executáveis |

O escopo, os requisitos R01–R13 e o que ficou deliberadamente fora dele estão no [PRD](docs/PRD.md). Esta página é o ponto de partida para executar e verificar a entrega.

## Executar localmente

Pré-requisitos: Node.js LTS e Docker Compose v2 **ou** Podman Compose. Os comandos detectam um dos dois runtimes.

```sh
npm run up
npm run gates
npm run fluxo
npm run down
npm run up
```

`npm run up` instala as dependências dentro da imagem, inicializa PostgreSQL e aplica a seed idempotente. Não é necessário rodar `npm install` no host.

| Comando | Efeito |
| --- | --- |
| `npm run up` | build, banco, schema, seed e espera do serviço em `localhost:3000` |
| `npm run down` | encerra containers e rede do projeto; o volume de dados é preservado |
| `npm run gates` | testes de API, pagamento e concorrência R07 |
| `npm run fluxo` | roteiro público E1–E5, incluindo cartões lentos; leva cerca de 100 s |

Se a porta 3000 estiver ocupada, encerre o processo/container que a utiliza ou use outra porta em todos os comandos: `CATRACA_PORT=3100 npm run up`, `CATRACA_PORT=3100 CATRACA_URL=http://127.0.0.1:3100 npm run gates` e `CATRACA_PORT=3100 CATRACA_URL=http://127.0.0.1:3100 npm run fluxo`.

Produto: http://localhost:3000. A API de parceiros fica em `http://localhost:3000/api/partner`.

| Superfície | Endereço / origem |
| --- | --- |
| Vitrine e conta do participante | `http://localhost:3000/` |
| Área do organizador | `http://localhost:3000/organizador` |
| Healthcheck | `http://localhost:3000/health` |
| API de parceiros | `http://localhost:3000/api/partner` |
| Serviço HTTP e interface | `src/server.js` |
| Schema e seed | `src/init-db.js` |

| Conta | E-mail | Senha |
| --- | --- | --- |
| Organizador A | organizador.a@catraca.test | catraca-org-a |
| Organizador B | organizador.b@catraca.test | catraca-org-b |
| Participante | participante@catraca.test | catraca-part |

Chave de parceiro: `X-Api-Key: catraca-parceiro-local`. Cartões com final `0001` e `0003` aprovam; `0002`, `0004` e demais recusam. Os finais `0001/0002` respondem após cerca de 3 s e `0003/0004` após cerca de 35 s.

### Primeiro uso

1. Entre como Organizador A e crie um evento futuro; ele nasce como rascunho.
2. Abra a URL de gestão e publique-o. Só então aparece na vitrine e na API parceira.
3. Em outra sessão, crie uma conta de participante, compre com cartão final `0001` e recarregue **Meus ingressos** até o status ficar confirmado.
4. Volte ao organizador para consultar o painel e fazer o check-in com o código exibido.

As páginas não usam atualização em tempo real: recarregar é o comportamento esperado.

### API de parceiros

Todas as rotas exigem `X-Api-Key: catraca-parceiro-local`. Sem chave, ou com chave errada, respondem `401 {"error":"unauthorized"}`.

```sh
KEY=catraca-parceiro-local
API=http://localhost:3000

curl -s -H "X-Api-Key: $KEY" "$API/api/partner/events"
curl -s -X POST "$API/api/partner/events/EVENT_ID/purchases" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"ana@example.com","cardNumber":"4000000000000001"}'
curl -s -H "X-Api-Key: $KEY" "$API/api/partner/tickets/TICKET_ID"
```

| Rota | Sucesso | Erros do contrato |
| --- | --- | --- |
| `GET /api/partner/events` | `200`, eventos publicados com `availableSeats` | `401 unauthorized` |
| `POST /api/partner/events/:id/purchases` | `202`, `ticketId`, `code`, `pending` | `422 invalid_request`, `404 event_not_available`, `409 sold_out` |
| `GET /api/partner/tickets/:id` | `200`, status e `checkedIn` | `401 unauthorized`, `404 ticket_not_found` |

## Arquitetura e decisões

O serviço HTTP e a interface HTML estão em `src/server.js`; PostgreSQL é o armazenamento de eventos, sessões, tickets e jobs de pagamento. A reserva e o cancelamento usam transações e `SELECT ... FOR UPDATE` na linha do evento. Assim, tickets `pending` e `confirmed` nunca ultrapassam a lotação, inclusive com requisições concorrentes. Check-in usa `UPDATE ... WHERE checked_in=false` atômico. O preço é gravado no ticket no momento da compra.

`compose.yaml` é intencionalmente compatível com Docker Compose e Podman Compose. A seed SQL é idempotente e cria dois organizadores e um participante. Não há gateway, credencial ou serviço externo real.

### Consistência e ciclo de pagamento

Uma compra trava a linha do evento com `SELECT … FOR UPDATE`, conta tickets `pending` e `confirmed`, cria o ingresso e grava o job de pagamento na mesma transação. Por isso duas requisições não vendem a mesma vaga. Edição de capacidade e cancelamento usam o mesmo lock.

O gateway grava a decisão e o horário de resposta no banco. O worker só muda tickets ainda pendentes; cancelamento transforma `pending` em `cancelled` e `confirmed` em `refunded`, portanto uma resposta tardia não reverte o cancelamento. Receita do painel soma apenas tickets confirmados e usa o preço congelado no ticket.

```text
compra (web ou parceiro)
  → transação + lock do evento → ticket pending + job
  → gateway simulado → confirmed | declined
  → check-in atômico, ou cancelamento → cancelled | refunded
```

O fluxo acima explica por que o cancelamento vence uma resposta tardia do gateway e por que a capacidade não é ultrapassada durante compras simultâneas.

## Evidências e rastreabilidade

- [Brief](docs/brief.md), [PRD](docs/PRD.md), [estado vivo](docs/state.json) e [guia de contribuição](AGENTS.md).
- As especificações, planos e contratos ficam em `docs/features/F01` até `F07`; relatórios de avaliação são anexados ao diretório de cada feature e nunca são reescritos.
- [Estado](docs/state.json), [auditoria final](docs/evaluations/final-003.md), [teste de fluxo](test/flow.test.js) e [gates](test/api.test.js) são as evidências executáveis principais.
- Features: [F01](docs/features/F01) · [F02](docs/features/F02) · [F03](docs/features/F03) · [F04](docs/features/F04) · [F05](docs/features/F05) · [F06](docs/features/F06) · [F07](docs/features/F07).
- A wave paralela real partiu do commit-base `117dcb8`: [PR #4 — F04](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/4), [PR #5 — F05](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/5) e [PR #6 — F06](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/6). [PR #7 — F07](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/7) foi integrada depois da wave.

O `state.json` é deliberadamente conservador: só aponta aprovação quando há relatório independente e execução registrada. A auditoria final e a validação de clone limpo são registradas separadamente quando concluídas.

### Mapa por feature

Cada feature tem especificação, plano, contrato e avaliação independente. O link de relatório abaixo aponta para a aprovação mais recente preservada no repositório.

| Feature | Artefatos | Relatório mais recente |
| --- | --- | --- |
| F01 | [spec](docs/features/F01/spec.md) · [plano](docs/features/F01/plano.md) · [contrato](docs/features/F01/contrato.md) | [001](docs/features/F01/relatorios/001.md) |
| F02 | [spec](docs/features/F02/spec.md) · [plano](docs/features/F02/plano.md) · [contrato](docs/features/F02/contrato.md) | [005](docs/features/F02/relatorios/005.md) |
| F03 | [spec](docs/features/F03/spec.md) · [plano](docs/features/F03/plano.md) · [contrato](docs/features/F03/contrato.md) | [001](docs/features/F03/relatorios/001.md) |
| F04 | [spec](docs/features/F04/spec.md) · [plano](docs/features/F04/plano.md) · [contrato](docs/features/F04/contrato.md) | [001](docs/features/F04/relatorios/001.md) |
| F05 | [spec](docs/features/F05/spec.md) · [plano](docs/features/F05/plano.md) · [contrato](docs/features/F05/contrato.md) | [002](docs/features/F05/relatorios/002.md) |
| F06 | [spec](docs/features/F06/spec.md) · [plano](docs/features/F06/plano.md) · [contrato](docs/features/F06/contrato.md) | [003](docs/features/F06/relatorios/003.md) |
| F07 | [spec](docs/features/F07/spec.md) · [plano](docs/features/F07/plano.md) · [contrato](docs/features/F07/contrato.md) | [001](docs/features/F07/relatorios/001.md) |

### Matriz de validação

| Verificação | Comando / evidência | Cobertura |
| --- | --- | --- |
| Gates de contrato | `npm run gates` · [teste](test/api.test.js) | API parceira, autenticação, pagamento e concorrência R07 |
| Fluxo público | `npm run fluxo` · [roteiro](test/flow.test.js) | E1–E5 e passos públicos 2–16, inclusive cartões lentos |
| Auditoria independente | [final-003](docs/evaluations/final-003.md) | estado integrado da `main` e rastreabilidade documental |
| Reinicialização | `up → down → up` | compose, banco, seed e healthcheck após nova subida |

Para revisão do processo de entrega, além da wave #4–#6, consulte [PR #8 — harness e documentação](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/8), [PR #12 — fluxo completo](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/12), [PR #13 — auditoria](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/13) e [PR #14 — documentação](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/14).

### Diagnóstico rápido

| Sintoma | Ação |
| --- | --- |
| Porta 3000 em uso | Pare o container/processo anterior ou use `CATRACA_PORT=3100` |
| Podman não conecta | Inicie `podman machine start` e repita o comando |
| Serviço não responde | Rode `docker compose ps`/`podman ps` e consulte os logs do projeto |
| Dados de teste antigos | `npm run down` preserva dados; recrie o volume apenas se quiser reiniciar deliberadamente |
