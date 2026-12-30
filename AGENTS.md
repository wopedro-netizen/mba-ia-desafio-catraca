# Guia de contribuição

## Comandos

- `npm run up`: constrói e inicia aplicação/PostgreSQL, aguardando saúde.
- `npm run down`: encerra os serviços.
- `npm run gates`: executa os gates automatizados.
- `npm run fluxo`: executa o fluxo público ponta a ponta.

O compose deve continuar funcional tanto em Docker Compose como em Podman Compose. Não introduza serviços externos nem um gateway de pagamento real.

## Regras de implementação

R07 depende de PostgreSQL, não da execução em processo único: reserva, alteração concorrente de capacidade e cancelamento devem manter transação e lock da linha do evento (`SELECT ... FOR UPDATE`). `pending` também ocupa vaga. Jobs tardios só podem alterar ticket ainda pendente de evento não cancelado. Check-in deve permanecer atômico.

## Documentação

`docs/PRD.md` é o mapa de requisitos e dependências. Cada `docs/features/F0*/` contém `spec.md`, `plano.md`, `contrato.md` e relatórios imutáveis em `relatorios/`. Atualize `docs/state.json` apenas com o relatório aprovado mais recente; não transforme relatório anterior em aprovação retroativa.

## Sequência obrigatória antes de entrega

1. `npm run up`
2. `npm run gates`
3. `npm run fluxo`
4. `npm run down`
5. `npm run up` novamente

Use a mesma sequência em um clone limpo ao fechar uma integração. O fluxo completo usa os atrasos reais do gateway e por isso pode levar cerca de 100 segundos.

## Mapa de código

- `src/server.js`: UI HTML, autenticação, API parceira, reserva, check-in, painel e cancelamento.
- `src/init-db.js`: schema e seed idempotente.
- `compose.yaml`: aplicação e PostgreSQL.
- `test/api.test.js`: gates rápidos e concorrência.
- `test/flow.test.js`: roteiro público E1–E5.

Não guarde cartão completo, segredo externo ou resultado de gateway somente em memória. Qualquer mudança em compra, capacidade, cancelamento ou check-in deve preservar as transações e os `WHERE` condicionais existentes.
