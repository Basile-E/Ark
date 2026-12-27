const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {send}=require('../hub/upload.cjs');
const {create}=require('./api.cjs');

test('Réception authentifiée, dossier, doublons, données invalides et fichier seul',async t=>{
  const dir=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'ark-'));
  let scanned;
  const api=await create(dir,0,()=>scanned?.());
  t.after(async()=>{await api.close();await fs.rm(dir,{recursive:true})});
  const lib=path.join(dir,'Jeux'),game=path.join(dir,'Démo');
  await fs.mkdir(lib);
  await fs.mkdir(path.join(game,'data'),{recursive:true});
  const contents=Buffer.alloc(5000000,35);
  await fs.writeFile(path.join(game,'data','test.bin'),contents);
  await fs.writeFile(path.join(game,'vide'),'');
  await fs.writeFile(path.join(game,'Démo.exe'),'test');
  const {urls:[address],key,folders:[folder]}=await api.change('add',lib);
  const post=async(name,token=key)=>{
    const header=Buffer.from(JSON.stringify({name,folder:false,files:[{name,size:0}]}));
    return (await fetch(address+'/api/upload',{method:'POST',headers:{Authorization:'Bearer '+token,'X-Ark-Manifest':String(header.length)},body:Buffer.concat([header,Buffer.alloc(32)])})).status;
  };
  assert.equal(await post('x'),403);
  await api.change('inbox',folder);
  assert.equal(await post('x','bad'),401);
  assert.equal(await post('../x'),400);
  assert.equal(await post('corrupt'),400);
  assert.deepEqual(await fs.readdir(lib),[]);
  const cancel=new AbortController();
  await assert.rejects(send({address,key},game,()=>cancel.abort(),cancel.signal));
  for(let i=0;i<100;i++){
    await new Promise(resolve=>setTimeout(resolve,10));
    if(!(await fs.readdir(lib)).length)break;
  }
  assert.deepEqual(await fs.readdir(lib),[]);
  const ready=()=>new Promise(resolve=>{scanned=resolve});
  const done=ready();
  assert.equal((await send({address,key},game)).count,3);
  await done;
  assert.ok(contents.equals(await fs.readFile(path.join(lib,'Démo','data','test.bin'))));
  assert.equal(api.state().games.length,1);
  await assert.rejects(send({address,key},game));
  const pkg=path.join(dir,'Autre.pkg');
  await fs.writeFile(pkg,'test');
  const next=ready();
  await send({address,key},pkg);
  await next;
  assert.equal(await fs.readFile(path.join(lib,'Autre.pkg'),'utf8'),'test');
  await api.change('inbox',folder);
  assert.equal(await post('x'),403);
});
test('Mise à jour Apple Silicon vérifiable',()=>{
  const {macManifest}=require('./releases.cjs');
  const asset={name:'Ark-9.0.0-macOS-arm64.zip',id:1,state:'uploaded',size:10,digest:'sha256:'+'1'.repeat(64)};
  const release={tag_name:'v9.0.0',assets:[asset]};
  assert.equal(macManifest(release).available,true);
  assert.throws(()=>macManifest({...release,draft:true}));
  assert.throws(()=>macManifest({...release,assets:[{...asset,digest:null}]}));
});
