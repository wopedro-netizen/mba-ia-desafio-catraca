const test = require('node:test');
const assert = require('node:assert/strict');
const { body, createEvent, login, partner, publish, purchase, ticket, unique, waitForTicket } = require('./helpers');

test('API de parceiro exige chave, lista eventos e acompanha pagamento', async () => {
  const unauthorized = await fetch('http://127.0.0.1:3000/api/partner/events');
  assert.equal(unauthorized.status, 401);

  const organizer = await login('organizador.a@catraca.test', 'catraca-org-a');
  const eventId = await createEvent(organizer, { capacity: '2', price: '19.90' });
  await publish(organizer, eventId);

  const eventsResponse = await partner('/api/partner/events');
  assert.equal(eventsResponse.status, 200);
  const event = (await eventsResponse.json()).find((item) => item.id === eventId);
  assert.equal(event.priceCents, 1990);
  assert.equal(event.availableSeats, 2);

  const invalid = await partner(`/api/partner/events/${eventId}/purchases`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ buyerEmail: 'inválido', cardNumber: '1' }),
  });
  assert.equal(invalid.status, 422);

  const bought = await purchase(eventId, `${unique('buyer')}@catraca.test`);
  assert.equal(bought.response.status, 202);
  assert.equal(bought.json.status, 'pending');
  assert.equal((await ticket(bought.json.ticketId)).status, 'pending');
  assert.equal((await waitForTicket(bought.json.ticketId, 'confirmed')).checkedIn, false);
});

test('reserva concorrente nunca ultrapassa a capacidade (R07)', async () => {
  const organizer = await login('organizador.a@catraca.test', 'catraca-org-a');
  const eventId = await createEvent(organizer, { capacity: '1' });
  await publish(organizer, eventId);
  const attempts = await Promise.all(Array.from({ length: 12 }, (_, index) =>
    purchase(eventId, `parallel-${index}-${unique('buyer')}@catraca.test`),
  ));
  assert.equal(attempts.filter((item) => item.response.status === 202).length, 1);
  assert.equal(attempts.filter((item) => item.response.status === 409).length, 11);
  const listing = await partner('/api/partner/events');
  const event = (await listing.json()).find((item) => item.id === eventId);
  assert.equal(event.availableSeats, 0);
});

test('eventos não publicados não podem ser comprados pela API', async () => {
  const organizer = await login('organizador.a@catraca.test', 'catraca-org-a');
  const eventId = await createEvent(organizer);
  const result = await purchase(eventId, `${unique('buyer')}@catraca.test`);
  assert.equal(result.response.status, 404);
  assert.match(await body(await fetch(`http://127.0.0.1:3000/eventos/${eventId}`)), /Não encontrado/);
});
