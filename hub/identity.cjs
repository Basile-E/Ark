const path=require('node:path');
const fs=require('node:fs/promises');
const sep=path.sep;
const base=f=>f.split(/[\\/]/).pop();
async function readInfo(file){
  if((await fs.stat(file)).size>1048576)throw Error('Métadonnées trop volumineuses');
  return (await fs.readFile(file,'utf8')).replace(/^\uFEFF/,'');
}
async function metadata(root,files){
  const records=new Map();
  const acfs=files.filter(f=>/^appmanifest_\d+\.acf$/i.test(base(f))).map(f=>[path.join(root,f),path.join(path.dirname(f),'common')]);
  // Users commonly select steamapps/common itself, rather than steamapps.
  if(/^common$/i.test(base(root))&&/^steamapps$/i.test(base(path.dirname(root)))){
    const parent=path.dirname(root);
    for(const f of await fs.readdir(parent,{withFileTypes:true}).catch(()=>[]))
      if(f.isFile()&&/^appmanifest_\d+\.acf$/i.test(f.name))acfs.push([path.join(parent,f.name),'']);
  }
  let selected=false;
  if(/^common$/i.test(base(path.dirname(root)))&&/^steamapps$/i.test(base(path.dirname(path.dirname(root))))){
    selected=true;
    const parent=path.dirname(path.dirname(root));
    for(const f of await fs.readdir(parent,{withFileTypes:true}).catch(()=>[]))
      if(f.isFile()&&/^appmanifest_\d+\.acf$/i.test(f.name))acfs.push([path.join(parent,f.name),'']);
  }
  for(const [file,dir] of acfs){
    try{
      const text=await readInfo(file);
      const install=text.match(/"installdir"\s+"([^"]+)"/i)?.[1];
      const name=text.match(/"name"\s+"([^"]+)"/i)?.[1];
      if(selected&&install?.toLowerCase()!==base(root).toLowerCase())continue;
      const steam=base(file).match(/_(\d+)\./)[1];
      const declared=text.match(/"appid"\s+"([^"]+)"/i)?.[1];
      if(declared&&declared!==steam)continue;
      if(install&&!/[\\/]/.test(install)&&install!=='.'&&install!=='..')
        records.set(selected?'':path.join(dir,install).toLowerCase(),{name:name||install,steam,reason:'Manifeste Steam'});
    }catch{}
  }
  for(const f of files.filter(f=>/^goggame-\d+\.info$/i.test(base(f))||/\.egstore[\\/][^\\/]+\.item$/i.test(f))){
    try{
      const data=JSON.parse(await readInfo(path.join(root,f)));
      const gog=/\.info$/i.test(f);
      if(gog&&data.rootGameId&&String(data.rootGameId)!==String(data.gameId))continue;
      const task=data.playTasks?.find(t=>t.isPrimary&&t.path)||data.playTasks?.find(t=>t.path);
      const exe=gog?task?.path:data.LaunchExecutable;
      const name=gog?data.name:data.DisplayName;
      const dir=path.dirname(gog?f:path.dirname(f));
      const key=dir==='.'?'':dir.toLowerCase();
      records.set(key,{...records.get(key),name:typeof name==='string'&&name.trim()?name:records.get(key)?.name,gog:gog?String(data.gameId||base(f).match(/\d+/)[0]):undefined,epic:gog?undefined:data.CatalogItemId||data.AppName,reason:gog?'Manifeste GOG':'Manifeste Epic',exe:typeof exe==='string'?path.join(dir,exe.replace(/[\\/]/g,sep)):null});
    }catch{}
  }
  for(const f of files.filter(f=>/^steam_appid\.txt$/i.test(base(f)))){
    const dir=path.dirname(f),key=dir==='.'?'':dir.toLowerCase();
    try{
      const value=(await readInfo(path.join(root,f))).trim();
      if(validSteam(value)&&!records.get(key)?.steam)
        records.set(key,{...records.get(key),steam:value});
    }catch{}
  }
  return records;
}
function validSteam(value){
  return /^[1-9]\d{0,9}$/.test(value)&&Number(value)<=4294967295&&String(value)!=='480';
}
function identify(root,games,records){
  for(const g of games){
    const rel=g.files[0];
    const portable=g.kind==='Dossier portable';
    const dir=portable?rel.split(sep).slice(0,g.prefix).join(sep):path.dirname(rel);
    const record=portable||['EXE','Windows'].includes(g.kind)?records.get(dir==='.'?'':dir.toLowerCase()):null;
    const ids={};
    if(validSteam(record?.steam))ids.steam=record.steam;
    if(/^\d+$/.test(record?.gog))ids.gog=record.gog;
    if(typeof record?.epic==='string'&&/^[\w.-]{1,128}$/.test(record.epic))ids.epic=record.epic;
    if(record?.name)g.name=record.name;
    const source=Object.keys(ids)[0];
    // Package IDs change with the file inventory. Game identities do not.
    const identity=source?[source,ids[source]]:['local',path.resolve(root,portable?dir:rel)];
    g.arkGameId='ark:'+require('node:crypto').createHash('sha256').update(JSON.stringify(identity)).digest('hex');
    g.externalIds=ids;
  }
}
module.exports={metadata,identify,validSteam};
