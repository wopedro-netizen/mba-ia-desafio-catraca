const test = require('node:test');
const assert = require('node:assert/strict');
const { body, createEvent, login, partner, publish, purchase, registerParticipant, request, ticket, unique, waitForTicket } = require('./helpers');

test('fluxo público: cadastro, compra, painel, check-in e cancelamento', async () => {
  const organizer = await login('organizador.a@catraca.test', 'catraca-org-a');
  const otherOrganizer = await login('organizador.b@catraca.test', 'catraca-org-b');
  const participant = await registerParticipant();

  const eventId = await createEvent(organizer, { capacity: '3', price: '30.00' });
  await publish(organizer, eventId);
  assert.match(await body(await request('/')), /Eventos/);
  assert.match(await body(await request(`/eventos/${eventId}`)), /Entre como participante/);

  const participantPurchase = await request(`/eventos/${eventId}/comprar`, {
    method: 'POST',
    headers: { cookie: participant.cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: 'cardNumber=4111111111110001',
  });
  assert.equal(participantPurchase.status, 303);
  assert.match(await body(await request('/tickets', { headers: { cookie: participant.cookie } })), /pending/);

  const confirmed = await purchase(eventId, `${unique('confirmed')}@catraca.test`);
  assert.equal(confirmed.response.status, 202);
  const confirmedTicket = await waitForTicket(confirmed.json.ticketId, 'confirmed');

  const foreign = await request(`/organizador/eventos/${eventId}/checkin`, {
    method: 'POST', headers: { cookie: otherOrganizer, 'content-type': 'application/x-www-form-urlencoded' }, body: `code=${confirmedTicket.code}`,
  });
  assert.equal(foreign.status, 404, 'outro organizador não pode fazer check-in');

  const accepted = await request(`/organizador/eventos/${eventId}/checkin`, {
    method: 'POST', headers: { cookie: organizer, 'content-type': 'application/x-www-form-urlencoded' }, body: `code=${confirmedTicket.code}`,
  });
  assert.match(await body(accepted), /Entrada liberada/);
  const duplicate = await request(`/organizador/eventos/${eventId}/checkin`, {
    method: 'POST', headers: { cookie: organizer, 'content-type': 'application/x-www-form-urlencoded' }, body: `code=${confirmedTicket.code}`,
  });
  assert.match(await body(duplicate), /já utilizado/);

  const dashboard = await request(`/organizador/eventos/${eventId}`, { headers: { cookie: organizer } });
  const dashboardHtml = await body(dashboard);
  assert.match(dashboardHtml, /Confirmados 2/);
  assert.match(dashboardHtml, /Check-ins 1/);
  assert.match(dashboardHtml, /Receita R\$ 60\.00/);

  const pending = await purchase(eventId, `${unique('pending')}@catraca.test`, '4111111111110003');
  assert.equal(pending.response.status, 202);
  const cancelled = await request(`/organizador/eventos/${eventId}/cancelar`, { method: 'POST', headers: { cookie: organizer } });
  assert.equal(cancelled.status, 303);
  assert.equal((await ticket(confirmed.json.ticketId)).status, 'refunded');
  assert.equal((await ticket(pending.json.ticketId)).status, 'cancelled');
  const afterCancel = await body(await request(`/organizador/eventos/${eventId}`, { headers: { cookie: organizer } }));
  assert.match(afterCancel, /Evento cancelado/);
  assert.match(afterCancel, /Estornados 2/);
  assert.match(afterCancel, /Receita R\$ 0\.00/);
  assert.equal((await partner('/api/partner/events')).status, 200);
  const events = await (await partner('/api/partner/events')).json();
  assert.equal(events.some((item) => item.id === eventId), false, 'evento cancelado não pode permanecer na vitrine parceira');

  const retryCancel = await request(`/organizador/eventos/${eventId}/cancelar`, { method: 'POST', headers: { cookie: organizer } });
  assert.equal(retryCancel.status, 404, 'cancelamento é irreversível');
});
