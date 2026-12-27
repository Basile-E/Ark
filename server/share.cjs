const fs=require('node:fs/promises');
const path=require('node:path');
const {pipeline}=require('node:stream/promises');
const {createHash}=require('node:crypto');
const core=require('../electron/modules/downloads/privateSourceCore.js');

function register(index,dir,g){
  const id=createHash('sha256').update(JSON.stringify([dir,g.files])).digest('hex');
  // The editable identity follows the game directory. Approval still binds to the full file list.
  const source=g.kind==='Dossier portable'?g.files[0].split(path.sep).slice(0,g.prefix).join(path.sep):g.files[0];
  const identity=createHash('sha256').update(JSON.stringify([dir,g.kind,source])).digest('hex');
  index.set(id,{id,identity,source,pinned:g.pinned,reason:g.reason,dir,files:g.files,kind:g.kind,prefix:g.prefix,exe:g.exe,choices:g.choices||[],uncertain:g.uncertain,archiveExe:g.archiveExe});
  return {id,arkGameId:g.arkGameId,externalIds:g.externalIds,name:g.name,kind:g.kind,review:g.review,library:path.basename(dir)};
}
async function resolveFile(entry,rel){
  const root=await fs.realpath(entry.dir);
  if(root!==entry.dir||path.isAbsolute(rel)||rel.split(path.sep).some(p=>!p||p==='..'||p==='.'))throw Error('Chemin non valide');
  const file=await fs.realpath(path.join(root,rel));
  const st=await fs.stat(file);
  if(!st.isFile()||file!==path.resolve(entry.dir,rel))throw Error('Fichier modifié ou lien symbolique');
  return {file,size:st.size,mtime:st.mtimeMs};
}
async function prepare(entry){

  const files=[];
  for(const rel of entry.files){
    const info=await resolveFile(entry,rel);
    files.push({rel,size:info.size,mtime:info.mtime,name:require('../hub/tree.cjs').portablePath(rel.split(path.sep).slice(entry.raw||entry.kind==='Dossier portable'?entry.prefix:rel.split(path.sep).length-1).join('/')),sha256:await core.checksum(info.file)});
  }
  entry.ready=files;
}
async function serve(index,req,res,reply,allowed=entry=>!!entry.ready){
  const m=/^\/api\/packages\/([a-f0-9]{64})(?:\/(\d+))?$/.exec(req.url);
  const entry=m&&index.get(m[1]);
  if(!entry||!allowed(entry))return reply(404,{error:'Paquet non partagé'});
  if(!entry.ready){
    // Hash only requested packages. Concurrent clients share one job.
    if(!entry.pending)entry.pending=prepare(entry).finally(()=>{delete entry.pending});
    let timer;
    try{
      const ready=await Promise.race([
        entry.pending.then(()=>true),
        new Promise(resolve=>{timer=setTimeout(()=>resolve(false),4000)})
      ]);
      if(!allowed(entry))return reply(404,{error:'Paquet non partagé'});
      if(!ready)return reply(200,{preparing:true});
    }finally{clearTimeout(timer)}
  }
  if(!m[2])return reply(200,{executable:entry.kind==='Dossier portable'?entry.ready.find(f=>f.rel===entry.selected)?.name:undefined,files:entry.ready.map(({name,size,sha256})=>({name,size,sha256}))});
  const item=entry.ready[Number(m[2])];
  if(!item)return reply(404,{});
  const info=await resolveFile(entry,item.rel);
  if(info.size!==item.size||info.mtime!==item.mtime)return reply(409,{error:'Actualiser le partage'});
  const range=req.headers.range;
  const start=range?Number(/^bytes=(\d+)-$/.exec(range)?.[1]):0;
  if(range&&(!Number.isSafeInteger(start)||start>=item.size))return reply(416,{});
  if(!allowed(entry))return reply(404,{});
  const handle=await fs.open(info.file,'r');
  res.writeHead(range?206:200,{'Content-Type':'application/octet-stream','Cache-Control':'no-store',
    'Accept-Ranges':'bytes','Content-Length':item.size-start,
    ...(range?{'Content-Range':'bytes '+start+'-'+(item.size-1)+'/'+item.size}:{})});
  await pipeline(handle.createReadStream({start}),res);
}
module.exports={register,prepare,serve};
