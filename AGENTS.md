# Catraca — guia dos agentes

## Comandos

- `npm run up`: constrói, sobe o Docker e inicializa a seed automaticamente.
- `npm run down`: encerra os containers do projeto.
- `npm run gates`: executa testes automatizados.

Não introduza gateway real. R07 é protegido no único processo Node pela operação síncrona de validar vaga e inserir o ticket; uma implantação multi-réplica exigiria transação com lock no banco.

## Mapa

- `docs/PRD.md`: requisitos, dependências e waves.
- `docs/features/F0*`: spec, plano, contrato e relatórios imutáveis.
- `docs/state.json`: estado de entrega.
- `src/server.js`: produto e gateway simulado.
