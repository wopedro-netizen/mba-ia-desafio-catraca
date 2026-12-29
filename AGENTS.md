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
