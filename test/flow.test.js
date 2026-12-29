// Executed by `npm run fluxo`: ordered evaluator steps 2--16, using E1--E5.
const test = require('node:test');
const assert = require('node:assert/strict');
const { body, createEvent, login, partner, publish, purchase, registerParticipant, request, ticket, unique, waitForTicket } = require('./helpers');

const formHeaders = (cookie) => ({ cookie, 'content-type': 'application/x-www-form-urlencoded' });
const future = () => '2035-12-30T20:00';
const form = (name, capacity, price, startsAt = future()) => new URLSearchParams({ name, startsAt, location: 'Local de fluxo', capacity: String(capacity), price: String(price) }).toString();
const getEvents = async () => (await (await partner('/api/partner/events')).json());
const apiEvent = async (id) => (await getEvents()).find((e) => e.id === id);
const checkin = (cookie, id, code) => request(`/organizador/eventos/${id}/checkin`, { method: 'POST', headers: formHeaders(cookie), body: new URLSearchParams({ code }).toString() }).then(body);
const panel = (cookie, id) => request(`/organizador/eventos/${id}`, { headers: { cookie } }).then(body);
const edit = (cookie, id, name, capacity, price, startsAt = future()) => request(`/organizador/eventos/${id}`, { method: 'POST', headers: formHeaders(cookie), body: form(name, capacity, price, startsAt) });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('fluxo completo do avaliador: E1--E5, API, cancelamento e concorrência', { timeout: 180000 }, async () => {
  const organizer = await login('organizador.a@catraca.test', 'catraca-org-a');
  const otherOrganizer = await login('organizador.b@catraca.test', 'catraca-org-b');
  const participant = await registerParticipant();
  const e1Name = unique('E1 fluxo');

  // 2--4: rascunho invisível, data inválida e publicação com capacidade/preço corretos.
  const e1 = await createEvent(organizer, { name: e1Name, capacity: '2', price: '100.00' });
  assert.doesNotMatch(await body(await request('/')), new RegExp(e1Name));
  assert.equal(await apiEvent(e1), undefined);
  assert.match(await body(await request('/organizador/novo', { method: 'POST', headers: formHeaders(organizer), body: form(unique('passado'), 2, 10, '2020-01-01T10:00') })), /Dados inválidos/);
  assert.match(await body(await edit(organizer, e1, e1Name, 2, 100, '2020-01-01T10:00')), /Dados inválidos/);
  await publish(organizer, e1);
  assert.match(await body(await request('/')), new RegExp(e1Name));
  const e1Api = await apiEvent(e1);
  assert.equal(e1Api.priceCents, 10000); assert.equal(e1Api.availableSeats, 2);

  // 5: compra UI C1, pendente e confirmação.
  const uiBuy = await request(`/eventos/${e1}/comprar`, { method: 'POST', headers: formHeaders(participant.cookie), body: 'cardNumber=4111111111110001' });
  assert.equal(uiBuy.status, 303);
  let myTickets = await body(await request('/tickets', { headers: { cookie: participant.cookie } }));
  assert.match(myTickets, new RegExp(`${e1Name}: pending`));
  const c1Code = myTickets.match(/pending — ([^<\s]+)/)[1];
  // O gateway padrão responde entre 2 e 5 segundos; aguarda acima do limite.
  await sleep(5200);
  assert.match(await body(await request('/tickets', { headers: { cookie: participant.cookie } })), new RegExp(`${e1Name}: confirmed`));

  // 6--8: pendente ocupa vaga, lotação, recusa lenta e liberação.
  const t2 = await purchase(e1, `${unique('t2')}@catraca.test`, '4111111111110004');
  assert.equal(t2.response.status, 202); assert.equal((await ticket(t2.json.ticketId)).status, 'pending');
  assert.equal((await purchase(e1, `${unique('lotado')}@catraca.test`)).response.status, 409);
  assert.match(await body(await request(`/eventos/${e1}`)), /Ingressos esgotados/);
  await waitForTicket(t2.json.ticketId, 'declined', 42000);
  const t3 = await purchase(e1, `${unique('t3')}@catraca.test`);
  const t3Ticket = await waitForTicket(t3.json.ticketId, 'confirmed');

  // 9: limite de capacidade e preço histórico no painel.
  assert.match(await body(await edit(organizer, e1, e1Name, 1, 100)), /Dados inválidos/);
  assert.equal((await edit(organizer, e1, e1Name, 3, 150)).status, 303);
  const t4 = await purchase(e1, `${unique('t4')}@catraca.test`);
  const t4Ticket = await waitForTicket(t4.json.ticketId, 'confirmed');
  let e1Panel = await panel(organizer, e1);
  assert.match(e1Panel, /Confirmados 3/); assert.match(e1Panel, /Pendentes 0/);
  assert.match(e1Panel, /Vagas disponíveis 0/); assert.match(e1Panel, /Receita R\$ 350\.00/);

  // 10: check-in confirmado, duplicado, pendente recusado e código inválido.
  assert.match(await checkin(organizer, e1, c1Code), /Entrada liberada/);
  assert.match(await checkin(organizer, e1, c1Code), /já utilizado/);
  assert.match(await checkin(organizer, e1, t2.json.code), /não confirmado/);
  assert.match(await checkin(organizer, e1, 'codigo-inexistente'), /inválido/);
  assert.equal((await ticket(t3Ticket.ticketId)).checkedIn, false);
  assert.match(await panel(organizer, e1), /Check-ins 1/);

  // 11: ownership e isolamento entre organizadores, participante e visitante.
  const e2Name = unique('E2 isolamento');
  const e2 = await createEvent(otherOrganizer, { name: e2Name, capacity: '1', price: '20.00' });
  await publish(otherOrganizer, e2);
  const c3 = await purchase(e2, `${unique('c3')}@catraca.test`);
  const c3Ticket = await waitForTicket(c3.json.ticketId, 'confirmed');
  const foreign = await request(`/organizador/eventos/${e1}`, { headers: { cookie: otherOrganizer } });
  assert.equal(foreign.status, 404); assert.doesNotMatch(await body(foreign), new RegExp(e1Name));
  assert.match(await checkin(organizer, e1, c3Ticket.code), /inválido/);
  assert.equal((await request(`/organizador/eventos/${e1}`, { headers: { cookie: participant.cookie } })).status, 403);
  assert.equal((await request(`/organizador/eventos/${e1}`)).status, 403);

  // 12--14: E3 com callback lento; cancelamento é irreversível e impede ressuscitar ingresso.
  const e3Name = unique('E3 cancelar');
  const e3 = await createEvent(organizer, { name: e3Name, capacity: '5', price: '50.00' });
  await publish(organizer, e3);
  const t5 = await purchase(e3, `${unique('t5')}@catraca.test`, '4111111111110003');
  const t6 = await purchase(e3, `${unique('t6')}@catraca.test`);
  assert.equal(t5.response.status, 202); assert.equal(t6.response.status, 202);
  await waitForTicket(t6.json.ticketId, 'confirmed');
  assert.equal((await request(`/organizador/eventos/${e3}/cancelar`, { method: 'POST', headers: { cookie: organizer } })).status, 303);
  assert.equal((await request(`/eventos/${e3}`)).status, 404); assert.equal(await apiEvent(e3), undefined);
  assert.equal((await purchase(e3, `${unique('apos-cancelar')}@catraca.test`)).response.status, 404);
  assert.equal((await ticket(t6.json.ticketId)).status, 'refunded'); assert.equal((await ticket(t5.json.ticketId)).status, 'cancelled');
  await sleep(37000);
  assert.equal((await ticket(t5.json.ticketId)).status, 'cancelled');
  assert.equal((await edit(organizer, e3, e3Name, 6, 60)).status, 404);
  assert.match(await checkin(organizer, e3, t6.json.code), /Evento cancelado/);
  const e3Panel = await panel(organizer, e3);
  assert.match(e3Panel, /Evento cancelado/); assert.match(e3Panel, /Receita R\$ 0\.00/); assert.match(e3Panel, /Estornados 1/);

  // 15: duas rodadas de 30 requisições concorrentes, com capacidade cinco.
  for (const round of [1, 2]) {
    const e = await createEvent(organizer, { name: unique(`E${round + 3} concorrente`), capacity: '5', price: '10.00' });
    await publish(organizer, e);
    const results = await Promise.all(Array.from({ length: 30 }, (_, i) => purchase(e, `${unique(`r${round}-${i}`)}@catraca.test`)));
    assert.equal(results.filter((r) => r.response.status === 202).length, 5);
    assert.equal(results.filter((r) => r.response.status === 409).length, 25);
    await Promise.all(results.filter((r) => r.response.status === 202).map((r) => waitForTicket(r.json.ticketId, 'confirmed')));
    const html = await panel(organizer, e);
    assert.match(html, /Confirmados 5/); assert.match(html, /Vagas disponíveis 0/); assert.match(html, /Receita R\$ 50\.00/);
  }

  // 16: todas as rotas parceiras exigem chave; contrato inválido e ticket ausente.
  for (const headers of [{}, { 'x-api-key': 'chave-errada' }]) {
    assert.equal((await request('/api/partner/events', { headers })).status, 401);
    assert.equal((await request(`/api/partner/events/${e1}/purchases`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ buyerEmail: 'x@y.test', cardNumber: '4111111111110001' }) })).status, 401);
    assert.equal((await request('/api/partner/tickets/inexistente', { headers })).status, 401);
  }
  assert.equal((await partner(`/api/partner/events/${e1}/purchases`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ buyerEmail: 'invalido', cardNumber: 'x' }) })).status, 422);
  assert.equal((await partner('/api/partner/tickets/inexistente')).status, 404);
});
