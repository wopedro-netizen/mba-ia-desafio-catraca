# Brief versionado

Fonte rastreável do enunciado. Visitante vê a vitrine; participante cria conta, compra e vê tickets; organizador vem da seed e opera somente eventos próprios; parceiro autentica por chave.

| Regra | Síntese verificável |
|---|---|
| R01 | Evento tem nome, início futuro, local, lotação >=1 e preço >0. |
| R02 | Rascunho não lista/vende; somente publicado e não cancelado lista/vende. |
| R03 | Lotação não fica abaixo de pending+confirmed; preço é congelado na compra. |
| R04 | Gestão tem URL própria. |
| R05 | Ocupadas = pending + confirmed; cancelado tem zero vagas. |
| R06 | Cada compra cria ticket pending e responde sem esperar gateway. |
| R07 | Sem vaga: esgotado/409 sold_out; concorrência não excede capacidade. |
| R08 | Gateway aprova/recusa e recusa libera vaga. |
| R09 | Ticket tem código único e aparece para o participante. |
| R10 | Check-in: inválido, cancelado, não confirmado, usado, liberado. |
| R11 | Cancelamento irreversível converte pending/cancelled e confirmed/refunded; resposta tardia não altera. |
| R12 | Painel mostra estados, check-ins, vagas, receita histórica e estornos. |
| R13 | Organizador só acessa eventos próprios; participante/visitante não gerem. |

Cartões de 16 dígitos: 0001/0002 respondem em 2–5s; 0003/0004 em 30–40s; 0001/0003 aprovam. API parceira exige `X-Api-Key` e expõe listagem, compra e consulta de ticket.
