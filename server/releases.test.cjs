const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {validate,verified,check}=require('./releases.cjs');
const sha256=createHash('sha256').update('abc').digest('hex');
const m={schema:1,version:'99.0.0',tag:'v99.0.0',repository:'Basile-E/Ark',channel:'stable',platform:'win32',arch:'x64',asset:'Ark-0.7-Windows-x64.zip',size:3,sha256};
const release={tag_name:m.tag,assets:[{name:m.asset,id:10,state:'uploaded',size:3,digest:'sha256:'+sha256},{name:'windows-x64.json',id:11,size:400}]};
test('Release stable et contrôle du canal, du tag, du dépôt et du SHA-256',()=>{
  assert.equal(validate(release,m).available,true);
  for(const diff of [{platform:'linux'},{tag:'v0.8.0'},{repository:'Other/Ark'},{sha256:'0'.repeat(64)},{channel:'beta'}])
    assert.throws(()=>validate(release,{...m,...diff}));
});
test('Release, manifeste et CDN sans authentification',async t=>{
  const original=global.fetch;
  t.after(()=>{global.fetch=original});
  global.fetch=async (url,options)=>{
    if(String(url).includes('githubusercontent.com')){
      assert.equal(options.headers,undefined);
      return Response.json(m);
    }
    assert.equal(new Headers(options.headers).has('authorization'),false);
    return url.endsWith('latest')?Response.json(release):Response.redirect('https://release-assets.githubusercontent.com/asset',302);
  };
  assert.equal((await check()).assetId,10);
});
test('Contrôle avant extraction des octets reçus',async t=>{
  const root=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'ark-test-'));
  t.after(()=>fs.rm(root,{recursive:true}));
  for(const input of ['abc','abd','ab','abcd']){
    const done=verified([Buffer.from(input)],path.join(root,input),m,()=>{});
    if(input==='abc')await done;else await assert.rejects(done);
  }
});
test('Le ZIP est téléchargé sans clé puis vérifié avant préparation',async t=>{
  const original=global.fetch;
  const update=require('./update.cjs');
  const stage=update.stage;
  const root=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'ark-public-'));
  t.after(async()=>{global.fetch=original;update.stage=stage;await fs.rm(root,{recursive:true})});
  global.fetch=async (url,options)=>{
    assert.equal(url,'https://api.github.com/repos/Basile-E/Ark/releases/assets/10');
    assert.equal(new Headers(options.headers).has('authorization'),false);
    return new Response('abc');
  };
  update.stage=async(file,dir,current,expected)=>{
    assert.equal(await fs.readFile(file,'utf8'),'abc');
    assert.equal(expected,m.version);
    return expected;
  };
  assert.equal(await require('./releases.cjs').download(validate(release,m),root,()=>{}),m.version);
});
