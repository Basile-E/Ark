const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const local=require('./catalog.cjs');
const server=require('../server/scanner.cjs');
const {catalogue}=require('./remote.cjs');
async function fixture(t){
  const root=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'ark-id-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  return {root,async write(name,data=''){
    const file=path.join(root,name);
    await fs.mkdir(path.dirname(file),{recursive:true});
    await fs.writeFile(file,data);
  }};
}
test('AppID identique dans les deux scanners et le catalogue après modification du paquet',async t=>{
  const {root,write}=await fixture(t);
  await write('steamapps/common/Code/game.exe');
  await write('steamapps/appmanifest_620.acf','"appid" "620" "name" "Portal 2" "installdir" "Code"');
  const dir=path.join(root,'steamapps/common');
  const [g]=await local.scan(dir);
  assert.equal(g.externalIds.steam,'620');
  const api=await require('../server/api.cjs').create(root,0);
  try{
    const {urls:[url],key,folders}=await api.change('add',dir);
    await api.change('automatic',folders[0]);
    const [before]=(await catalogue(url,key)).games;
    assert.equal(before.arkGameId,g.arkGameId);
    assert.equal(before.externalIds.steam,'620');
    await write('steamapps/common/Code/data.bin');
    await api.change('scan');
    const [after]=(await catalogue(url,key)).games;
    assert.notEqual(after.id,before.id);
    assert.equal(after.arkGameId,g.arkGameId);
  }finally{await api.close()}
});
test('Identifiants Epic, GOG, steam_appid et homonymes sans manifeste',async t=>{
  const {root,write}=await fixture(t);
  for(const name of ['Alpha','Bravo','Charlie','D/Delta','E/Delta'])await write(name+'/Play.exe');
  await write('Alpha/goggame-123.info',JSON.stringify({name:'Alpha',gameId:123}));
  await write('Bravo/.egstore/game.item',JSON.stringify({DisplayName:'Bravo',CatalogItemId:'abc'}));
  await write('Charlie/steam_appid.txt','730\n');
  for(const scanner of [server,local]){
    const games=await scanner.scan(root);
    assert.equal(games.find(g=>g.name==='Alpha').externalIds.gog,'123');
    assert.equal(games.find(g=>g.name==='Bravo').externalIds.epic,'abc');
    assert.equal(games.find(g=>g.name==='Charlie').externalIds.steam,'730');
    assert.equal(new Set(games.map(g=>g.arkGameId)).size,5);
  }
});
test('AppID direct, dédoublonnage, cache par jeu et correction persistante',async t=>{
  const {root}=await fixture(t);
  let fn;
  require('./meta.cjs').register(root,{handle:(_,handler)=>{fn=handler}});
  const original=global.fetch;
  t.after(()=>{global.fetch=original});
  let calls=0;
  global.fetch=async url=>{
    calls++;
    if(String(url).includes('steamstatic.com'))return new Response('image');
    const id=new URL(url).searchParams.get('appids');
    assert.ok(id);
    return Response.json({[id]:{data:{type:'game',name:'Demo',header_image:'https://cdn.steamstatic.com/image.jpg'}}});
  };
  await Promise.all([1,2].map(()=>fn(null,'Demo','auto','620','A')));
  assert.equal(calls,2);
  assert.equal((await fn(null,'Renommé','cache','620','A')).id,'620');
  assert.equal(await fn(null,'Demo','cache','730','B'),null);
  await fn(null,'Demo','manual','730','A');
  assert.equal((await fn(null,'Demo','auto','620','A')).id,'730');
  assert.equal(calls,4);
});
test('Liens IGDB persistants, transmis par le serveur sans modifier arkGameId',async t=>{
  const {root,write}=await fixture(t);
  await write('Jeux/Portal/Portal.exe');
  await write('Jeux/Portal/steam_appid.txt','620');
  const create=require('../server/api.cjs').create;
  let api=await create(root,0);
  const old=global.fetch;
  t.after(async()=>{global.fetch=old;await api.close()});
  let calls=0;
  global.fetch=async url=>{
    calls++;
    assert.equal(url.hostname,'query.wikidata.org');
    assert.ok(!url.href.includes('Portal'));
    return Response.json({results:{bindings:[{key:{value:'P1733:620'},game:{value:'http://www.wikidata.org/entity/Q279446'},igdb:{value:'portal-2'},num:{value:'72'}}]}});
  };
  const s=await api.change('add',path.join(root,'Jeux'));
  await api.change('automatic',s.folders[0]);
  assert.equal((await api.change('database')).linked,1);
  await api.close();
  api=await create(root,0);
  await api.change('scan');
  const state=await api.change('database');
  const [game]=(await catalogue(state.urls[0],state.key)).games;
  assert.equal(calls,1);
  assert.equal(game.arkGameId,s.games[0].arkGameId);
  assert.deepEqual(game.externalIds,{steam:'620',wikidata:'Q279446',igdb:'portal-2',igdbId:'72'});
});
test('IGDB manuel, GOG et refus des résultats ambigus',async t=>{
  const db=require('./database.cjs');
  assert.equal(db.manual('https://www.igdb.com/games/portal-2'),'P5794:portal-2');
  assert.equal(db.manual('72'),'P9043:72');
  assert.throws(()=>db.manual('https://example.org/'));
  const key=db.source({gog:'123'});
  assert.equal(key,'P12727:123');
  const old=global.fetch;
  t.after(()=>{global.fetch=old});
  global.fetch=async()=>Response.json({results:{bindings:['Q1','Q2'].map(value=>({key:{value:key},game:{value}}))}});
  assert.equal((await db.resolve([key])).size,0);
});
