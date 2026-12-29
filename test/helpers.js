const assert = require('node:assert/strict');

const base = process.env.CATRACA_URL || 'http://127.0.0.1:3000';
const partnerKey = 'catraca-parceiro-local';

function unique(label) {
  return `${label}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function request(path, options = {}) {
  return fetch(base + path, { redirect: 'manual', ...options });
}

async function body(response) {
  return response.text();
}

async function login(email, password) {
  const response = await request('/entrar', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email, password }).toString(),
  });
  assert.equal(response.status, 303, `login de ${email} deve redirecionar`);
  const cookie = response.headers.get('set-cookie');
  assert.ok(cookie, 'login deve criar sessão');
  return cookie.split(';')[0];
}

async function registerParticipant() {
  const email = `${unique('participant')}@catraca.test`;
  const password = 'senha-teste';
  const response = await request('/cadastro', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ name: 'Participante de teste', email, password }).toString(),
  });
  assert.equal(response.status, 303);
  return { email, password, cookie: await login(email, password) };
}

async function createEvent(cookie, overrides = {}) {
  const response = await request('/organizador/novo', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      name: unique('Evento'),
      startsAt: '2035-12-30T20:00',
      location: 'Local de teste',
      capacity: '10',
      price: '25.50',
      ...overrides,
    }).toString(),
  });
  assert.equal(response.status, 303, 'criação de evento deve redirecionar');
  const location = response.headers.get('location');
  const match = location && location.match(/\/organizador\/eventos\/([^/]+)$/);
  assert.ok(match, 'redirecionamento deve conter o id do evento');
  return match[1];
}

async function publish(cookie, eventId) {
  const response = await request(`/organizador/eventos/${eventId}/publicar`, {
    method: 'POST', headers: { cookie },
  });
  assert.equal(response.status, 303, 'publicação deve redirecionar');
}

async function partner(path, options = {}) {
  return request(path, { ...options, headers: { 'x-api-key': partnerKey, ...(options.headers || {}) } });
}

async function purchase(eventId, buyerEmail, cardNumber = '4111111111110001') {
  const response = await partner(`/api/partner/events/${eventId}/purchases`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ buyerEmail, cardNumber }),
  });
  return { response, json: await response.json() };
}

async function ticket(ticketId) {
  const response = await partner(`/api/partner/tickets/${ticketId}`);
  assert.equal(response.status, 200);
  return response.json();
}

async function waitForTicket(ticketId, status, timeout = 8000) {
  const until = Date.now() + timeout;
  let current;
  while (Date.now() < until) {
    current = await ticket(ticketId);
    if (current.status === status) return current;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.fail(`ingresso ${ticketId} não alcançou status ${status}; último: ${current && current.status}`);
}

module.exports = { base, body, createEvent, login, partner, publish, purchase, registerParticipant, request, ticket, unique, waitForTicket };
