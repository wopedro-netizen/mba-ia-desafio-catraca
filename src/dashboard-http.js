const native=require('http'),{Pool}=require('pg');
const db=new Pool({connectionString:process.env.DATABASE_URL});
function esc(x){return String(x||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
async function dashboard(req,res){
  if(req.method!=='GET')return false;
  const m=new URL(req.url,'http://x').pathname.match(/^\/organizador\/eventos\/([^/]+)$/);if(!m)return false;
  const sid=(req.headers.cookie||'').match(/sid=([^;]+)/)?.[1];if(!sid){res.writeHead(403);res.end('Acesso negado');return true}
  const u=(await db.query('select u.* from sessions s join users u on u.id=s.user_id where s.id=$1',[sid])).rows[0];if(!u||u.role!=='organizer'){res.writeHead(403);res.end('Acesso negado');return true}
  const e=(await db.query('select * from events where id=$1 and owner_id=$2',[m[1],u.id])).rows[0];if(!e){res.writeHead(404);res.end('Não encontrado');return true}
  const a=(await db.query("select count(*) filter(where status='confirmed') confirmed,count(*) filter(where status='pending') pending,count(*) filter(where status='confirmed' and checked_in) checkins,count(*) filter(where status='refunded') refunds,coalesce(sum(price_cents) filter(where status='confirmed'),0) revenue,count(*) filter(where status in('pending','confirmed')) occupied from tickets where event_id=$1",[e.id])).rows[0];
  res.writeHead(200,{'content-type':'text/html;charset=utf-8'});res.end(`<h1>${esc(e.name)}</h1><p>${e.cancelled?'Evento cancelado':e.published?'Publicado':'Rascunho'}</p><h2>Painel</h2><p>Confirmados ${a.confirmed} | Pendentes ${a.pending} | Check-ins ${a.checkins} | Vagas disponíveis ${e.cancelled?0:e.capacity-a.occupied} | Receita R$ ${(a.revenue/100).toFixed(2)} | Estornados ${a.refunds}</p>`);return true;
}
module.exports={...native,createServer(handler){return native.createServer(async(req,res)=>{try{if(await dashboard(req,res))return;handler(req,res)}catch(e){console.error(e);res.writeHead(500);res.end('Erro interno')}})}};
