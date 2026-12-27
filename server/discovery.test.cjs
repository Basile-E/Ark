const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {scan}=require('./scanner.cjs');
const {create}=require('./api.cjs');
const {catalogue}=require('../hub/remote.cjs');
async function fixture(t,files){
  const dir=await fs.realpath(await fs.mkdtemp(path.join(require('node:os').tmpdir(),'ark7-')));
  t.after(()=>fs.rm(dir,{recursive:true}));
  const root=path.join(dir,'Jeux');
  for(const [rel,data] of Object.entries(files)){
    const file=path.join(root,rel);
    await fs.mkdir(path.dirname(file),{recursive:true});
    await fs.writeFile(file,data);
  }
  return {dir,root};
}
test('AC Black Flag en racine et sous-dossier, SP prioritaire et MP sélectionnable',async t=>{
  const {root}=await fixture(t,{'AC Black Flag/AC4BFMP.exe':'','AC Black Flag/AC4BFSP.exe':'',
    'AC Black Flag/Support/UbisoftGameLauncherInstaller.exe':'','AC Black Flag/DataPC.forge':'','AC Black Flag/patch.zip':''});
  for(const folder of [root,path.join(root,'AC Black Flag')]){
    const games=await scan(folder);
    assert.equal(games.length,1);
    const game=games[0];
    assert.match(game.name,/Black Flag/);
    assert.equal(game.uncertain,false);
    assert.equal(path.join(folder,game.exe),path.join(root,'AC Black Flag','AC4BFSP.exe'));
    assert.equal(game.files.length,5);
    assert.equal(game.choices.length,2);
  }
});
test('Un seul EXE abrégé dans le dossier AC Black Flag directement sélectionné',async t=>{
  const {root}=await fixture(t,{'AC Black Flag/AC4BFSP.exe':'','AC Black Flag/a.forge':''});
  const [g]=await scan(path.join(root,'AC Black Flag'));
  assert.equal(g.uncertain,false);assert.equal(g.files.length,2);
});
test('Manifeste GOG, Epic, Steam common, Unity et dossier parent avec un launcher',async t=>{
  const {root}=await fixture(t,{
    'Pack/Launcher.exe':'','Pack/Foo/other.exe':'','Pack/Foo/sub/Play.exe':'',
    'Pack/Foo/goggame-1.info':JSON.stringify({name:'Test GOG',playTasks:[{isPrimary:true,path:'sub/Play.exe'}]}),
    'Pack/City/City_Data/data':'','Pack/City/City.exe':'','Pack/City/settings.exe':'',
    'Pack/Beta/.egstore/a.item':JSON.stringify({DisplayName:'Test Epic',LaunchExecutable:'bin/Beta.exe'}),
    'Pack/Beta/bin/Beta.exe':'','steamapps/appmanifest_123.acf':'"name" "Titre Steam" "installdir" "Codename"',
    'steamapps/common/Codename/run.exe':''});
  const games=await scan(root);
  assert.deepEqual(games.filter(g=>!g.uncertain).map(g=>g.name).sort(),['City','Test Epic','Test GOG','Titre Steam']);
  assert.equal(games.find(g=>g.name==='Test GOG').exe,path.normalize('Pack/Foo/sub/Play.exe'));
  assert.equal((await scan(path.join(root,'steamapps/common')))[0].name,'Titre Steam');
});
test('Association du dossier, correction après ajout, masquage, restauration sans repartage',async t=>{
  const {root,dir}=await fixture(t,{'Espace/Tools/Start.exe':'','Espace/Data/a.dat':'','Autre/jeu.exe':''});
  const api=await create(dir,0);
  try{
    await api.change('add',root);
    const folder=path.join(root,'Espace'),exe=path.join(folder,'Tools/Start.exe');
    await assert.rejects(api.change('pin',{folder,exe:path.join(root,'Autre/jeu.exe')}));
    const s=await api.change('pin',{folder,exe});
    const g=s.games.find(g=>g.pinned);
    assert.equal(g.executable,exe);
    assert.equal(g.uncertain,false);
    assert((await catalogue(s.urls[0],s.key)).games.some(game=>game.id===g.id));
    await api.change('edit',{id:g.id,name:'Mon jeu',exe});
    await api.change('share',g.id);
    await fs.writeFile(path.join(folder,'extra.dat'),'data');
    const changed=(await api.change('scan')).games.find(g=>g.name==='Mon jeu');
    assert.equal(changed.shared,false);
    await api.change('share',changed.id);
    await api.change('hide',changed.id);
    const names=async()=> (await catalogue(s.urls[0],s.key)).games.map(x=>x.name);
    assert(!(await names()).includes('Mon jeu'));
    assert((await api.change('scan')).games.find(x=>x.name==='Mon jeu').hidden);
    assert(!(await api.change('hide',changed.id)).games.find(x=>x.name==='Mon jeu').shared);
    assert((await names()).includes('Mon jeu'));
    await api.change('unpin',changed.id);
  }finally{await api.close()}
});
test('RAR incomplet, archives annexes, détection solo générique et deux installateurs',async t=>{
  const {root}=await fixture(t,{'Setups/setup_One.exe':'','Setups/setup_One-1.bin':'','Setups/setup_Two.exe':'','Setups/setup_Two-1.bin':'','Saga.part2.rar':'','Aventure/FooSP.exe':'','Aventure/FooMP.exe':'','Aventure/lang.zip':''});
  const games=await scan(root);
  assert(games.find(g=>g.name==='Aventure').exe.endsWith('FooSP.exe'));
  assert.equal(games.filter(g=>g.kind==='Installation Windows'&&g.files.length===2).length,2);
  assert.match(games.find(g=>g.name==='Saga').reason,/manquants/);
  assert.equal(games.length,4);
});
test('Le client reçoit Black Flag avec le programme SP et les données du jeu',async t=>{
  const {root,dir}=await fixture(t,{'AC Black Flag/AC4BFSP.exe':'inert','AC Black Flag/AC4BFMP.exe':'inert','AC Black Flag/DataPC.forge':'data'});
  const api=await create(dir,0);
  try{
    const s=await api.change('add',root);
    const url=s.urls[0];
    const {games}=await catalogue(url,s.key);
    assert.equal(games.length,1);
    assert.match(games[0].name,/Black Flag/);
    await api.change('share',games[0].id);
    const res=await fetch(url+'/api/packages/'+games[0].id,{headers:{Authorization:'Bearer '+s.key}});
    const manifest=await res.json();
    assert.equal(manifest.executable,'AC4BFSP.exe');
    assert.equal(manifest.files.length,3);
  }finally{await api.close()}
});
