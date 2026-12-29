# Catraca

MVP de venda e controle de ingressos. A entrega usa Node.js, PostgreSQL e um gateway de pagamento simulado; não realiza deploy em nuvem.

## Executar localmente

Pré-requisitos: Node.js LTS e Docker Compose v2 **ou** Podman Compose. Os comandos detectam um dos dois runtimes.

```sh
npm ci
npm run up
npm run gates
npm run fluxo
npm run down
npm run up
```

Produto: http://localhost:3000. A API de parceiros fica em `http://localhost:3000/api/partner`.

| Conta | E-mail | Senha |
| --- | --- | --- |
| Organizador A | organizador.a@catraca.test | catraca-org-a |
| Organizador B | organizador.b@catraca.test | catraca-org-b |
| Participante | participante@catraca.test | catraca-part |

Chave de parceiro: `X-Api-Key: catraca-parceiro-local`. Cartões com final `0001` e `0003` aprovam; `0002`, `0004` e demais recusam. Os finais `0001/0002` respondem após cerca de 3 s e `0003/0004` após cerca de 35 s.

## Arquitetura e decisões

O serviço HTTP e a interface HTML estão em `src/server.js`; PostgreSQL é o armazenamento de eventos, sessões, tickets e jobs de pagamento. A reserva e o cancelamento usam transações e `SELECT ... FOR UPDATE` na linha do evento. Assim, tickets `pending` e `confirmed` nunca ultrapassam a lotação, inclusive com requisições concorrentes. Check-in usa `UPDATE ... WHERE checked_in=false` atômico. O preço é gravado no ticket no momento da compra.

`compose.yaml` é intencionalmente compatível com Docker Compose e Podman Compose. A seed SQL é idempotente e cria dois organizadores e um participante. Não há gateway, credencial ou serviço externo real.

## Evidências e rastreabilidade

- [Brief](docs/brief.md), [PRD](docs/PRD.md), [estado vivo](docs/state.json) e [guia de contribuição](AGENTS.md).
- As especificações, planos e contratos ficam em `docs/features/F01` até `F07`; relatórios de avaliação são anexados ao diretório de cada feature e nunca são reescritos.
- A wave paralela real partiu do commit-base `117dcb8`: [PR #4 — F04](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/4), [PR #5 — F05](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/5) e [PR #6 — F06](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/6). [PR #7 — F07](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/7) foi integrada depois da wave.

O `state.json` é deliberadamente conservador: só aponta aprovação quando há relatório independente e execução registrada. A auditoria final e a validação de clone limpo são registradas separadamente quando concluídas.
