const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {validate,verified,check}=require('./releases.cjs');
const sha256=createHash('sha256').update('abc').digest('hex');
const m={schema:1,version:'0.7.0',tag:'v0.7.0',repository:'Basile-E/Ark',channel:'stable',platform:'win32',arch:'x64',asset:'Ark-0.7-Windows-x64.zip',size:3,sha256};
const release={tag_name:m.tag,assets:[{name:m.asset,id:10,state:'uploaded',size:3,digest:'sha256:'+sha256},{name:'windows-x64.json',id:11,size:400}]};
test('Release stable et contrôle du canal, du tag, du dépôt et du SHA-256',()=>{
  assert.equal(validate(release,m).available,true);
  for(const diff of [{platform:'linux'},{tag:'v0.8.0'},{repository:'Other/Ark'},{sha256:'0'.repeat(64)},{channel:'beta'}])
    assert.throws(()=>validate(release,{...m,...diff}));
});
test('La redirection du CDN ne reçoit pas le jeton',async t=>{
  const original=global.fetch;
  t.after(()=>{global.fetch=original});
  global.fetch=async (url,options)=>{
    if(String(url).includes('githubusercontent.com')){
      assert.equal(options.headers,undefined);
      return Response.json(m);
    }
    assert.equal(options.headers.Authorization,'Bearer test');
    return url.endsWith('latest')?Response.json(release):Response.redirect('https://release-assets.githubusercontent.com/asset',302);
  };
  assert.equal((await check('test')).assetId,10);
});
test('Contrôle avant extraction des octets reçus',async t=>{
  const root=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'ark-test-'));
  t.after(()=>fs.rm(root,{recursive:true}));
  for(const input of ['abc','abd','ab','abcd']){
    const done=verified([Buffer.from(input)],path.join(root,input),m,()=>{});
    if(input==='abc')await done;else await assert.rejects(done);
  }
});
