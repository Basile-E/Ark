const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const update=require('./update.cjs');
test('Dossier sans préfixe, correctif affiché seulement si différent de zéro',()=>{
  assert.equal(update.folderName('0.5.0'),'0.5');
  assert.equal(update.folderName('0.6.1'),'0.6.1');
  assert.equal(update.folderName('0.7.10'),'0.7.10');
  assert.throws(()=>update.folderName('../0.7.1'));
});
test('Version du paquet, conservation des dossiers existants et nettoyage des échecs',async t=>{
  const folder=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'ark-version-'));
  const unzip=require('../hub/unzip.cjs');
  const original=unzip.extract;
  t.after(async()=>{unzip.extract=original;await fs.rm(folder,{recursive:true})});
  unzip.extract=async(_,temp)=>{
    const root=await fs.mkdtemp(path.join(temp,'Extrait-'));
    await fs.mkdir(path.join(root,'resources/app/server'),{recursive:true});
    await fs.writeFile(path.join(root,'resources/app/package.json'),JSON.stringify({name:'ark',version:'0.7.1',main:'server/portable.cjs'}));
    for(const file of ['Ark.exe','Ark Server.exe','resources/app/server/portable.cjs','resources/app/server/main.cjs'])
      await fs.writeFile(path.join(root,file),'test');
    return root;
  };
  await assert.rejects(update.stage('',folder,'0.7.0','0.7.2'),/incompatible/);
  assert.deepEqual(await fs.readdir(folder),[]);
  const result=await update.stage('',folder,'0.7.0');
  assert.equal(result.root,path.join(folder,'0.7.1'));
  await fs.writeFile(path.join(result.root,'keep'),'ok');
  await assert.rejects(update.stage('',folder,'0.7.0','0.7.1'),/existe déjà/);
  assert.equal(await fs.readFile(path.join(result.root,'keep'),'utf8'),'ok');
  assert.deepEqual(await fs.readdir(folder),['0.7.1']);
});
