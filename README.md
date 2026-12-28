# Catraca

MVP de ingressos com vitrine, operação de organizador, gateway simulado e API de parceiros.

## Como rodar

Pré-requisitos: Docker com Compose v2, Git e Node.js LTS (Node é necessário só para os gates).

```sh
npm run up
npm run down
npm run gates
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

- [PRD](docs/PRD.md), [estado](docs/state.json), [guia de agentes](AGENTS.md).
- Cada feature tem spec, plano, contrato e avaliação em `docs/features/F01` a `docs/features/F07`.
- Wave paralela: F04, F05 e F06 — PRs: serão vinculados após a publicação.

## Decisões

Node HTTP mantém produto e HTML simples no mesmo processo; Docker torna a subida reproduzível. R07 é atômica neste MVP de instância única: a checagem de disponibilidade e a criação do ticket executam sem `await`, portanto não há interleaving entre requisições. O gateway grava resultado e horário no ticket e um loop aplica apenas tickets ainda pendentes; cancelamento substitui os estados antes de uma resposta tardia. Em produção multi-instância, a evolução necessária seria PostgreSQL com `SELECT … FOR UPDATE`/update condicional.

Os relatórios foram produzidos por um contexto avaliador separado e são imutáveis: correções exigem relatório novo.
