const http = require("http"),
  crypto = require("crypto"),
  { Pool } = require("pg");
const db = new Pool({ connectionString: process.env.DATABASE_URL }),
  port = process.env.PORT || 3000,
  id = (p) => p + "_" + crypto.randomBytes(6).toString("hex"),
  code = () =>
    crypto.randomBytes(6).toString("base64url").toUpperCase().slice(0, 8);
const out = (s, n, x) => {
    s.writeHead(n, { "content-type": "text/html;charset=utf-8" });
    s.end(x);
  },
  go = (s, p) => {
    s.writeHead(303, { location: p });
    s.end();
  },
  esc = (x) =>
    String(x || "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
async function form(q) {
  let x = "";
  for await (const b of q) x += b;
  return Object.fromEntries(new URLSearchParams(x));
}
async function jsonBody(q) {
  let x = "";
  for await (const b of q) x += b;
  try { return JSON.parse(x); } catch { return null; }
}
function api(s, status, value) {
  s.writeHead(status, { "content-type": "application/json" });
  s.end(JSON.stringify(value));
}
async function me(q) {
  let m = (q.headers.cookie || "").match(/sid=([^;]+)/);
  if (!m) return null;
  return (
    (
      await db.query(
        "select u.* from sessions s join users u on u.id=s.user_id where s.id=$1",
        [m[1]],
      )
    ).rows[0] || null
  );
}
async function dashboard(eventId) {
  const metrics = (
    await db.query(
      `select
         count(*) filter(where status='confirmed') confirmed,
         count(*) filter(where status='pending') pending,
         count(*) filter(where status='declined') declined,
         count(*) filter(where status='cancelled') cancelled,
         count(*) filter(where status='refunded') refunded,
         count(*) filter(where status='confirmed' and checked_in) checkins,
         coalesce(sum(price_cents) filter(where status='confirmed'), 0) revenue,
         count(*) filter(where status in ('pending','confirmed')) occupied
       from tickets where event_id=$1`,
      [eventId],
    )
  ).rows[0];
  return metrics;
}
function page(s, u, x) {
  out(
    s,
    200,
    `<!doctype html><title>Catraca</title><nav><a href="/">Vitrine</a>${u ? ` <a href="/tickets">Meus ingressos</a>${u.role === "organizer" ? ' <a href="/organizador">Organizador</a>' : ""} <a href="/logout">Sair</a>` : ' <a href="/entrar">Entrar</a> <a href="/cadastro">Criar conta</a>'}</nav><hr>${x}`,
  );
}
async function reserve(eventId, email, card, userId) {
  let c = await db.connect();
  try {
    await c.query("begin");
    let e = (
      await c.query("select * from events where id=$1 for update", [eventId])
    ).rows[0];
    if (!e || !e.published || e.cancelled) {
      await c.query("rollback");
      return null;
    }
    let n = +(
      await c.query(
        "select count(*) n from tickets where event_id=$1 and status in('pending','confirmed')",
        [eventId],
      )
    ).rows[0].n;
    if (n >= e.capacity) {
      await c.query("rollback");
      return "soldout";
    }
    let l = card.slice(-4),
      ok = ["0001", "0003"].includes(l),
      slow = ["0003", "0004"].includes(l),
      t = { id: id("tkt"), code: code() };
    await c.query(
      "insert into tickets(id,code,event_id,user_id,email,status,price_cents)values($1,$2,$3,$4,$5,'pending',$6)",
      [t.id, t.code, eventId, userId, email, e.price_cents],
    );
    await c.query(
      "insert into payment_jobs(ticket_id,outcome,due_at)values($1,$2,now()+($3||' milliseconds')::interval)",
      [t.id, ok ? "confirmed" : "declined", slow ? 35000 : 3000],
    );
    await c.query("commit");
    return t;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
setInterval(
  () =>
    db
      .query(
        "update tickets t set status=j.outcome from payment_jobs j,events e where j.ticket_id=t.id and e.id=t.event_id and t.status='pending' and not e.cancelled and j.due_at<=now()",
      )
      .catch(() => {}),
  200,
).unref();
function eventForm(e = {}) {
  return `<form method=post><input name=name required placeholder=Nome value="${esc(e.name)}"><input name=startsAt type=datetime-local required value="${e.starts_at ? new Date(e.starts_at).toISOString().slice(0, 16) : ""}"><input name=location required placeholder=Local value="${esc(e.location)}"><input name=capacity type=number min=1 required value="${e.capacity || 1}"><input name=price type=number min=.01 step=.01 required value="${e.price_cents ? e.price_cents / 100 : ""}"><button>Salvar</button></form>`;
}
http
  .createServer(async (q, s) => {
    try {
      let p = new URL(q.url, "http://x").pathname,
        u = await me(q),
        m;
      if (p === "/health") {
        s.writeHead(200, { "content-type": "application/json" });
        return s.end('{"ok":true}');
      }
      if (p.startsWith("/api/partner/")) {
        if (q.headers["x-api-key"] !== "catraca-parceiro-local")
          return api(s, 401, { error: "unauthorized" });
        if (q.method === "GET" && p === "/api/partner/events") {
          let r = await db.query(
            "select e.id,e.name,e.starts_at,e.price_cents,e.capacity-count(t.id) filter(where t.status in('pending','confirmed')) available from events e left join tickets t on t.event_id=e.id where e.published and not e.cancelled group by e.id order by e.id",
          );
          return api(s, 200, r.rows.map((e) => ({ id:e.id, name:e.name, startsAt:e.starts_at, priceCents:e.price_cents, availableSeats:+e.available })));
        }
        let pm = p.match(/^\/api\/partner\/events\/([^/]+)\/purchases$/);
        if (q.method === "POST" && pm) {
          let b = await jsonBody(q);
          if (!b || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.buyerEmail || "") || !/^\d{16}$/.test(b.cardNumber || ""))
            return api(s, 422, { error: "invalid_request" });
          let t = await reserve(pm[1], b.buyerEmail, b.cardNumber, null);
          if (t === "soldout") return api(s, 409, { error: "sold_out" });
          if (!t) return api(s, 404, { error: "event_not_available" });
          return api(s, 202, { ticketId:t.id, code:t.code, status:"pending" });
        }
        let tm = p.match(/^\/api\/partner\/tickets\/([^/]+)$/);
        if (q.method === "GET" && tm) {
          let r = await db.query("select id,code,event_id,status,checked_in from tickets where id=$1", [tm[1]]);
          if (!r.rowCount) return api(s, 404, { error:"ticket_not_found" });
          let t = r.rows[0];
          return api(s, 200, { ticketId:t.id, code:t.code, eventId:t.event_id, status:t.status, checkedIn:t.checked_in });
        }
        return api(s, 404, { error:"not_found" });
      }
      if (p === "/") {
        let r = await db.query(
          "select e.*,e.capacity-count(t.id) filter(where t.status in('pending','confirmed')) available from events e left join tickets t on t.event_id=e.id where e.published and not e.cancelled group by e.id",
        );
        return page(
          s,
          u,
          "<h1>Eventos</h1>" +
            r.rows
              .map(
                (e) =>
                  `<p><a href="/eventos/${e.id}">${esc(e.name)}</a> R$ ${(e.price_cents / 100).toFixed(2)} — ${e.available} vagas</p>`,
              )
              .join(""),
        );
      }
      if (p === "/entrar" && q.method === "GET")
        return page(
          s,
          u,
          "<h1>Entrar</h1><form method=post><input name=email type=email required><input name=password type=password required><button>Entrar</button></form>",
        );
      if (p === "/entrar" && q.method === "POST") {
        let b = await form(q),
          r = await db.query(
            "select * from users where email=$1 and password=$2",
            [b.email, b.password],
          );
        if (!r.rowCount) return page(s, null, "Credenciais inválidas");
        let sid = id("ses");
        await db.query("insert into sessions values($1,$2)", [
          sid,
          r.rows[0].id,
        ]);
        s.writeHead(303, {
          location: "/",
          "set-cookie": `sid=${sid};HttpOnly;Path=/`,
        });
        return s.end();
      }
      if (p === "/cadastro" && q.method === "GET")
        return page(
          s,
          u,
          "<h1>Criar conta</h1><form method=post><input name=name required><input name=email required><input name=password required><button>Criar</button></form>",
        );
      if (p === "/cadastro" && q.method === "POST") {
        let b = await form(q);
        try {
          await db.query(
            "insert into users values($1,$2,$3,$4,'participant')",
            [id("usr"), b.name, b.email, b.password],
          );
          return go(s, "/entrar");
        } catch {
          return page(s, null, "Dados inválidos");
        }
      }
      if (p === "/logout") {
        s.writeHead(303, {
          location: "/",
          "set-cookie": "sid=;Max-Age=0;Path=/",
        });
        return s.end();
      }
      m = p.match(/^\/eventos\/([^/]+)$/);
      if (m && q.method === "GET") {
        let e = (
          await db.query(
            "select e.*,e.capacity-count(t.id) filter(where t.status in('pending','confirmed')) available from events e left join tickets t on t.event_id=e.id where e.id=$1 and e.published and not e.cancelled group by e.id",
            [m[1]],
          )
        ).rows[0];
        if (!e) return out(s, 404, "Não encontrado");
        return page(
          s,
          u,
          `<h1>${esc(e.name)}</h1>${+e.available ? (u?.role === "participant" ? `<form method=post action="/eventos/${e.id}/comprar"><input name=cardNumber required><button>Comprar</button></form>` : "Entre como participante") : "<b>Ingressos esgotados</b>"}`,
        );
      }
      m = p.match(/^\/eventos\/([^/]+)\/comprar$/);
      if (m && q.method === "POST") {
        if (!u || u.role !== "participant") return out(s, 403, "Acesso negado");
        let b = await form(q);
        if (!/^\d{16}$/.test(b.cardNumber || ""))
          return page(s, u, "Cartão inválido");
        let t = await reserve(m[1], u.email, b.cardNumber, u.id);
        return t === "soldout"
          ? page(s, u, "Ingressos esgotados")
          : t
            ? go(s, "/tickets")
            : out(s, 404, "Não encontrado");
      }
      if (p === "/tickets") {
        if (!u || u.role !== "participant") return out(s, 403, "Acesso negado");
        let r = await db.query(
          "select t.*,e.name from tickets t join events e on e.id=t.event_id where t.user_id=$1",
          [u.id],
        );
        return page(
          s,
          u,
          "<h1>Meus ingressos</h1>" +
            r.rows
              .map((t) => `<p>${esc(t.name)}: ${t.status} — ${t.code}</p>`)
              .join(""),
        );
      }
      if (p === "/organizador") {
        if (!u || u.role !== "organizer") return out(s, 403, "Acesso negado");
        let r = await db.query("select * from events where owner_id=$1", [
          u.id,
        ]);
        return page(
          s,
          u,
          '<h1>Meus eventos</h1><a href="/organizador/novo">Criar evento</a>' +
            r.rows
              .map(
                (e) =>
                  `<p><a href="/organizador/eventos/${e.id}">${esc(e.name)}</a></p>`,
              )
              .join(""),
        );
      }
      if (p === "/organizador/novo" && q.method === "GET") {
        if (!u || u.role !== "organizer") return out(s, 403, "Acesso negado");
        return page(s, u, eventForm());
      }
      if (p === "/organizador/novo" && q.method === "POST") {
        if (!u || u.role !== "organizer") return out(s, 403, "Acesso negado");
        let b = await form(q),
          d = new Date(b.startsAt),
          capacity = +b.capacity,
          priceCents = Math.round(+b.price * 100);
        if (
          !b.name?.trim() ||
          !b.location?.trim() ||
          Number.isNaN(d.getTime()) ||
          d <= new Date() ||
          !Number.isSafeInteger(capacity) ||
          capacity < 1 ||
          capacity > 2147483647 ||
          !Number.isFinite(+b.price) ||
          priceCents < 1 ||
          priceCents > 2147483647
        )
          return page(s, u, "Dados inválidos" + eventForm(b));
        let e = id("evt");
        await db.query(
          "insert into events values($1,$2,$3,$4,$5,$6,$7,false,false)",
          [
            e,
            u.id,
            b.name,
            d,
            b.location,
            capacity,
            priceCents,
          ],
        );
        return go(s, "/organizador/eventos/" + e);
      }
      m = p.match(/^\/organizador\/eventos\/([^/]+)$/);
      if (m && q.method === "GET") {
        if (!u || u.role !== "organizer") return out(s, 403, "Acesso negado");
        let e = (
          await db.query("select * from events where id=$1 and owner_id=$2", [
            m[1],
            u.id,
          ])
        ).rows[0];
        if (!e) return out(s, 404, "Não encontrado");
        let a = await dashboard(e.id);
        let available = e.cancelled
          ? 0
          : Math.max(0, Number(e.capacity) - Number(a.occupied));
        return page(
          s,
          u,
          `<h1>${esc(e.name)}</h1><h2>Painel</h2><p>Confirmados ${a.confirmed} | Pendentes ${a.pending} | Recusados ${a.declined} | Cancelados ${a.cancelled} | Check-ins ${a.checkins} | Vagas disponíveis ${available} | Receita R$ ${(Number(a.revenue) / 100).toFixed(2)} | Estornados ${a.refunded}</p>${e.cancelled ? "<p><b>Evento cancelado</b></p>" : `<h2>Gerenciar evento</h2>${eventForm(e)}${!e.published ? `<form method=post action="/organizador/eventos/${e.id}/publicar"><button>Publicar</button></form>` : ""}${e.published ? `<h2>Check-in</h2><form method=post action="/organizador/eventos/${e.id}/checkin"><input name=code required placeholder="Código do ingresso"><button>Validar ingresso</button></form><form method=post action="/organizador/eventos/${e.id}/cancelar"><button>Cancelar evento</button></form>` : ""}`}`,
        );
      }
      if (m && q.method === "POST") {
        if (!u || u.role !== "organizer") return out(s, 403, "Acesso negado");
        let b = await form(q);
        let startsAt = new Date(b.startsAt),
          capacity = +b.capacity,
          priceCents = Math.round(+b.price * 100);
        if (
          !b.name?.trim() ||
          !b.location?.trim() ||
          Number.isNaN(startsAt.getTime()) ||
          startsAt <= new Date() ||
          !Number.isSafeInteger(capacity) ||
          capacity < 1 ||
          capacity > 2147483647 ||
          !Number.isFinite(+b.price) ||
          priceCents < 1 ||
          priceCents > 2147483647
        )
          return page(s, u, "Dados inválidos");
        let c = await db.connect();
        try {
          await c.query("begin");
          let e = (
            await c.query(
              "select * from events where id=$1 and owner_id=$2 for update",
              [m[1], u.id],
            )
          ).rows[0];
          if (!e || e.cancelled) {
            await c.query("rollback");
            return out(s, 404, "Não encontrado");
          }
          let n = +(
            await c.query(
              "select count(*) n from tickets where event_id=$1 and status in('pending','confirmed')",
              [e.id],
            )
          ).rows[0].n;
          if (capacity < n) {
            await c.query("rollback");
            return page(s, u, "Dados inválidos");
          }
          await c.query(
            "update events set name=$1,starts_at=$2,location=$3,capacity=$4,price_cents=$5 where id=$6",
            [
              b.name,
              startsAt,
              b.location,
              capacity,
              priceCents,
              e.id,
            ],
          );
          await c.query("commit");
          return go(s, p);
        } catch (e) {
          await c.query("rollback");
          throw e;
        } finally {
          c.release();
        }
      }
      m = p.match(/^\/organizador\/eventos\/([^/]+)\/checkin$/);
      if (m && q.method === "POST") {
        if (!u || u.role !== "organizer") return out(s, 403, "Acesso negado");
        let b = await form(q);
        let e = (
          await db.query("select * from events where id=$1 and owner_id=$2", [
            m[1],
            u.id,
          ])
        ).rows[0];
        if (!e) return out(s, 404, "Não encontrado");
        let t = (
          await db.query("select * from tickets where code=$1 and event_id=$2", [
            b.code,
            e.id,
          ])
        ).rows[0];
        let message = !t
          ? "Ingresso inválido para este evento"
          : e.cancelled
            ? "Evento cancelado"
            : t.status !== "confirmed"
              ? "Ingresso não confirmado"
              : "";
        if (!message) {
          let marked = await db.query(
            "update tickets set checked_in=true where id=$1 and checked_in=false returning id",
            [t.id],
          );
          message = marked.rowCount ? "Entrada liberada" : "Ingresso já utilizado";
        }
        return page(
          s,
          u,
          `<p>${message}</p><a href="/organizador/eventos/${e.id}">Voltar</a>`,
        );
      }
      m = p.match(/^\/organizador\/eventos\/([^/]+)\/publicar$/);
      if (m && q.method === "POST") {
        if (!u || u.role !== "organizer") return out(s, 403, "Acesso negado");
        let r = await db.query(
          "update events set published=true where id=$1 and owner_id=$2 and not cancelled returning id",
          [m[1], u.id],
        );
        return r.rowCount
          ? go(s, "/organizador/eventos/" + m[1])
          : out(s, 404, "Não encontrado");
      }
      m = p.match(/^\/organizador\/eventos\/([^/]+)\/cancelar$/);
      if (m && q.method === "POST") {
        if (!u || u.role !== "organizer") return out(s, 403, "Acesso negado");
        let c = await db.connect();
        try {
          await c.query("begin");
          let e = (
            await c.query(
              "select * from events where id=$1 and owner_id=$2 for update",
              [m[1], u.id],
            )
          ).rows[0];
          if (!e || !e.published || e.cancelled) {
            await c.query("rollback");
            return out(s, 404, "Não encontrado");
          }
          await c.query("update events set cancelled=true where id=$1", [e.id]);
          await c.query(
            "update tickets set status=case when status='pending' then 'cancelled' when status='confirmed' then 'refunded' end where event_id=$1 and status in('pending','confirmed')",
            [e.id],
          );
          await c.query("commit");
          return go(s, "/organizador/eventos/" + e.id);
        } catch (e) {
          await c.query("rollback");
          throw e;
        } finally {
          c.release();
        }
      }
      out(s, 404, "Não encontrado");
    } catch (e) {
      console.error(e);
      out(s, 500, "Erro interno");
    }
  })
  .listen(port);
