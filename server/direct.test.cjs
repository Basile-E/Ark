const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {Readable}=require('node:stream');
const {download,target,publicAddress}=require('./direct.cjs');
const remote=require('../hub/remote.cjs');
async function directory(t){
  const dir=await fs.realpath(await fs.mkdtemp(path.join(require('node:os').tmpdir(),'ark8-')));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  return dir;
}
test('Téléchargement direct après validation, sans écrasement ni fichier incomplet',async t=>{
  const dir=await directory(t),url='https://example.com/jeu.zip';
  for(const raw of ['http://example.org/a','https://127.0.0.1/a','https://a.com/%2Ftest','https://a.com/file?secret=1'])assert.throws(()=>target(raw));
  for(const ip of ['10.0.0.1','127.0.0.1','169.254.169.254','192.168.1.1','::1'])assert.equal(publicAddress(ip),false);
  assert.equal(publicAddress('8.8.8.8'),true);
  const approve=async()=>true;
  const open=async()=>Object.assign(Readable.from([Buffer.from('test')]),{headers:{'content-length':'4'}});
  await assert.rejects(download(dir,url,async()=>false,open),/Refusé/);
  await download(dir,url,approve,open);
  await assert.rejects(download(dir,url,approve,open),/EEXIST/);
  await assert.rejects(download(dir,url+'2',approve,async()=>Object.assign(await open(),{headers:{'content-length':'5'}})),/incomplet/);
  assert.deepEqual(await fs.readdir(dir),['jeu.zip']);
  assert.equal(await fs.readFile(path.join(dir,'jeu.zip'),'utf8'),'test');
});
test('Favoris et sections partagés entre les appareils puis restaurés au redémarrage',async t=>{
  const dir=await directory(t),root=path.join(dir,'Games');
  await fs.mkdir(root);await fs.writeFile(path.join(root,'Démo.gba'),'rom');
  assert.equal((await require('../hub/catalog.cjs').scan(root))[0].kind,'GBA');
  let api=await require('./api.cjs').create(dir,0);
  t.after(()=>api.close());
  const s=await api.change('add',root);
  await api.change('automatic',s.folders[0]);
  const [game]=(await remote.catalogue(s.urls[0],s.key)).games;
  const send=(route,body,key=s.key)=>remote.request(new URL(s.urls[0]),key,{route,body:JSON.stringify(body)});
  const body={id:game.id,favorite:true,section:'recomp'};
  assert.equal((await send('/api/organize',body,'bad')).status,401);
  assert.equal((await send('/api/organize',{...body,section:'unsupported'})).status,400);
  assert.equal((await send('/api/organize',body)).status,200);
  assert.equal((await send('/api/direct',{url:'https://example.org/jeu.zip'})).status,403);
  const read=async state=>(await remote.catalogue(state.urls[0],state.key)).games[0].organize;
  assert.deepEqual(await read(s),{favorite:true,section:'recomp'});
  await api.close();
  api=await require('./api.cjs').create(dir,0);
  assert.deepEqual(await read(await api.change('scan')),{favorite:true,section:'recomp'});
});
