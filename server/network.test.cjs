const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {catalogue,normalize,request,probe}=require('../hub/remote.cjs');
async function fixture(t,respond){
  const server=http.createServer(respond);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  return new URL('http://127.0.0.1:'+server.address().port);
}
test('Test sans clé et port par défaut',async t=>{
  assert.equal(normalize('192.0.2.25').port,'47821');
  const url=await fixture(t,(req,res)=>{
    assert.equal(req.headers.authorization,undefined);
    res.writeHead(401);res.end(JSON.stringify({error:'Clé requise'}));
  });
  assert.match(await probe(url.href),/répond/);
});
test('Serveur joignable mais réponse bloquée',async t=>{
  const url=await fixture(t,()=>{});
  await assert.rejects(request(url,'x',{responseMs:80}),/Port joignable/);
});
test('Catalogue reçu après les 8 secondes de la v0.3',async t=>{
  const url=await fixture(t,(_,res)=>setTimeout(()=>res.end(JSON.stringify({version:1,games:[],scanning:true})),8500));
  assert.equal((await catalogue(url.href,'test')).scanning,true);
});
