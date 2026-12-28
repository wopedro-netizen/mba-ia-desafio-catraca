const test=require('node:test'),assert=require('node:assert');
const base='http://127.0.0.1:3000', key={'X-Api-Key':'catraca-parceiro-local'};
test('partner API protects every route',async()=>{let r=await fetch(base+'/api/partner/events');assert.equal(r.status,401);assert.deepEqual(await r.json(),{error:'unauthorized'});r=await fetch(base+'/api/partner/tickets/x',{headers:key});assert.equal(r.status,404)});
test('invalid purchase is rejected before lookup',async()=>{let r=await fetch(base+'/api/partner/events/x/purchases',{method:'POST',headers:{...key,'Content-Type':'application/json'},body:'{"buyerEmail":"a@b.com","cardNumber":"123"}'});assert.equal(r.status,422);assert.deepEqual(await r.json(),{error:'invalid_request'})});
