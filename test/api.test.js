const test=require('node:test'),assert=require('node:assert'),{spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const data=path.join(os.tmpdir(),'catraca-test-'+Date.now()+'.json'), child=spawn(process.execPath,['src/server.js'],{cwd:process.cwd(),env:{...process.env,PORT:'3219',DATA_FILE:data}});
const base='http://127.0.0.1:3219', key={'X-Api-Key':'catraca-parceiro-local'}; const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('partner API protects every route',async()=>{await sleep(300);let r=await fetch(base+'/api/partner/events');assert.equal(r.status,401);assert.deepEqual(await r.json(),{error:'unauthorized'});r=await fetch(base+'/api/partner/tickets/x',{headers:key});assert.equal(r.status,404)});
test('invalid purchase is rejected before lookup',async()=>{let r=await fetch(base+'/api/partner/events/x/purchases',{method:'POST',headers:{...key,'Content-Type':'application/json'},body:'{"buyerEmail":"a@b.com","cardNumber":"123"}'});assert.equal(r.status,422);assert.deepEqual(await r.json(),{error:'invalid_request'})});
test.after(()=>{child.kill();try{fs.unlinkSync(data)}catch{}});
