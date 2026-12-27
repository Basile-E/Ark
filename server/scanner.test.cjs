const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {create}=require('./api.cjs');
const {catalogue}=require('../hub/remote.cjs');
test('Un titre par dossier, chemin précis, ZIP et choix EXE persistants',async t=>{
  const dir=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'gh5-'));
  const api=await create(dir,0);
  t.after(async()=>{await api.close();await fs.rm(dir,{recursive:true})});
  const lib=await fs.realpath(dir).then(d=>path.join(d,'Jeux'));
  const exe='Nova/Project/Binaries/Win64/Nova-Win64-Shipping.exe';
  for(const name of [exe,'Nova/Engine/Binaries/Win64/CrashReportClient.exe','Nova/Launcher.exe','Nova/Data/test.zip','Nova/unins000.exe','Nova/_CommonRedist/vcredist.exe','Soleil/bin/x64/Soleil.exe','Soleil/support/tool.exe','config.exe','patch.zip','Notes.zip']){
    const file=path.join(lib,name);await fs.mkdir(path.dirname(file),{recursive:true});
    await fs.writeFile(file,'test');
  }
  await fs.writeFile(path.join(lib,'Lune.zip'),Buffer.from('UEsDBBQAAAAAAHcem12LxYSNBQAAAAUAAAAMAAAAYmluL0x1bmUuZXhlaW5lcnRQSwECFAMUAAAAAAB3Hptdi8WEjQUAAAAFAAAADAAAAAAAAAAAAAAAgAEAAAAAYmluL0x1bmUuZXhlUEsFBgAAAAABAAEAOgAAAC8AAAAAAA==','base64'));
  const {games,urls,key}=await api.change('add',lib);
  const nova=games.find(g=>g.name==='Nova');
  assert.equal(nova.executable,path.join(lib,exe));
  assert.equal(nova.members.length,6);
  assert.equal(games.find(g=>g.name==='Soleil').executable,path.join(lib,'Soleil/bin/x64/Soleil.exe'));
  assert.equal(games.find(g=>g.name==='Lune').archiveExe,'bin/Lune.exe');
  const publicData=await catalogue(urls[0],key);
  assert.deepEqual(publicData.games.map(g=>g.name).sort(),['Lune','Nova','Soleil']);
  assert(!JSON.stringify(publicData).includes(lib));
  const selected=path.join(lib,'Nova/Launcher.exe');
  await api.change('edit',{id:nova.id,name:'Nova édition',exe:selected});
  await api.change('share',nova.id);
  const rescan=await api.change('scan');
  assert.equal(rescan.games.find(g=>g.name==='Nova édition').executable,selected);
  const response=await fetch(urls[0]+'/api/packages/'+nova.id,{headers:{Authorization:'Bearer '+key}});
  assert.equal((await response.json()).executable,'Launcher.exe');
});
test('Titre Steam local et séparation par dossier dans une collection',async t=>{
  const dir=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'steam-'));
  t.after(()=>fs.rm(dir,{recursive:true}));
  await fs.mkdir(path.join(dir,'common','CodeName'),{recursive:true});
  await fs.writeFile(path.join(dir,'common','CodeName','game.exe'),'demo');
  await fs.writeFile(path.join(dir,'appmanifest_12.acf'),'"name" "Grand Jeu"\n"installdir" "CodeName"');
  const games=await require('./scanner.cjs').scan(dir);
  assert.equal(games[0].name,'Grand Jeu');
});
