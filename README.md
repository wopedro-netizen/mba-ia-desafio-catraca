# Catraca

MVP de ingressos com vitrine, operação de organizador, gateway simulado e API de parceiros.

## Como rodar

Pré-requisitos: Docker com Compose v2, Git e Node.js LTS (Node é necessário só para os gates).

```sh
npm run up
npm run down
npm run gates
npm run fluxo
```

`up` constrói e inicia o serviço e a seed no volume; pode ser repetido. Não há gateway ou chave de pagamento real. Para desenvolvimento local com Podman, use `podman compose up --build -d` e `podman compose down`; o mesmo `compose.yaml` é compatível com Docker Compose do avaliador.

## Endereços

Produto e `$WEB`: http://localhost:3000. API e `$API`: http://localhost:3000 (rotas em `/api/partner`).

## Credenciais

| Conta | E-mail | Senha |
|---|---|---|
| Organizador A | organizador.a@catraca.test | catraca-org-a |
| Organizador B | organizador.b@catraca.test | catraca-org-b |
| Participante | participante@catraca.test | catraca-part |

Chave de parceiro (`X-Api-Key`): `catraca-parceiro-local`.

Cartões de 16 dígitos: finais `0001` e `0003` aprovam; `0002`, `0004` e outros recusam. `0001/0002` respondem em 3 s; `0003/0004`, em 35 s.

## Artefatos

- [Brief](docs/brief.md), [PRD](docs/PRD.md), [estado](docs/state.json), [guia de agentes](AGENTS.md) e [auditoria integrada aprovada](docs/integrated-audit-002.md).
- Cada feature tem spec, plano, contrato e avaliação em `docs/features/F01` a `docs/features/F07`.
- Wave paralela: [PR #1 — F04](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/1), [PR #2 — F05](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/2) e [PR #3 — F06](https://github.com/wopedro-netizen/mba-ia-desafio-catraca/pull/3).

## Decisões

Node HTTP mantém produto e HTML simples no mesmo processo; Docker torna a subida reproduzível. R07 usa PostgreSQL: compra, edição de capacidade e cancelamento travam a linha do evento com `SELECT … FOR UPDATE`; contagem e ticket são gravados na mesma transação. O gateway grava resultado/horário no banco e só altera ticket ainda `pending`.

Os relatórios foram produzidos por um contexto avaliador separado e são imutáveis: correções exigem relatório novo.
