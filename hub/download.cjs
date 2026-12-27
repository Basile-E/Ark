const core=require('../electron/modules/downloads/privateSourceCore.js');
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
async function download({address,key,id,folder,signal,progress,unzip,onExecutable}){
  if(!/^[a-f0-9]{64}$/.test(id))throw Error('Identifiant invalide');
  const location=new URL('/api/packages/'+id+'/',address).href;
  let manifest;
  do{
    signal.throwIfAborted();
    manifest=JSON.parse((await core.fetchBuffer(location.slice(0,-1),{token:key,signal},64*1024*1024)).toString());
    if(manifest.preparing)progress({label:'Préparation des fichiers sur Ark Server',done:0,total:0,speed:0});
  }while(manifest.preparing);
  const {files,executable}=manifest;
  if(!Array.isArray(files)||!files.length)throw Error('Aucun fichier');
  const names=new Set();
  for(const f of files){
    require('./tree.cjs').portablePath(f.name);
    if(!Number.isSafeInteger(f.size)||f.size<0||
       !/^[a-f0-9]{64}$/.test(f.sha256)||names.has(f.name.toLowerCase()))throw Error('Paquet invalide');
    names.add(f.name.toLowerCase());
  }
  for(const name of names)if(names.has(name+'.part'))throw Error('Noms incompatibles');
  const tag=createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0,16);
  const dir=path.join(await fs.realpath(folder),'GameHub-'+tag);
  await fs.mkdir(dir).catch(e=>{if(e.code!=='EEXIST')throw e});
  if((await fs.lstat(dir)).isSymbolicLink()||!(await fs.stat(dir)).isDirectory())throw Error('Dossier non valide');
  const total=files.reduce((n,f)=>n+f.size,0);
  let base=0;
  for(const [i,f] of files.entries()){
    signal.throwIfAborted();
    await require('./tree.cjs').parent(dir,f.name);
    const destination=path.join(dir,f.name);
    const st=await fs.lstat(destination).catch(e=>{if(e.code!=='ENOENT')throw e});
    if(st){
      if(!st.isFile()||st.size!==f.size||await core.checksum(destination)!==f.sha256)
        throw Error('Conflit avec un fichier existant. Choisis un autre emplacement.');
    }else{
      let last=0,bytes=0,speed=0;
      progress({label:f.name,done:base,total,speed});
      // Defer cancellation out of the stream transform, including on the final block.
      const interrupt=new AbortController();
      const stop=()=>setImmediate(()=>interrupt.abort());
      signal.addEventListener('abort',stop,{once:true});
      try{
        signal.throwIfAborted();
        await core.transfer({source:{type:'http',location},game:{...f,path:String(i)},destination,token:key,signal:interrupt.signal,
        onProgress:done=>{
          const now=Date.now();
          if(now-last<200&&done!==f.size)return;
          if(last&&now>last)speed=(done-bytes)*1000/(now-last);
          last=now;bytes=done;
          progress({label:done===f.size?'Vérification SHA-256':f.name,done:base+done,total,speed});
        }});
      }finally{signal.removeEventListener('abort',stop)}
      signal.throwIfAborted();
    }
    base+=f.size;
  }
  if(executable&&files.some(f=>f.name===executable)&&/\.exe$/i.test(executable))onExecutable?.(executable);
  if(unzip&&files.length===1&&/\.zip$/i.test(files[0].name)){
    progress({label:'Extraction ZIP',done:total,total,speed:0});
    return require('./unzip.cjs').extract(path.join(dir,files[0].name),dir,signal);
  }
  if(unzip&&files.every(f=>/\.(7z|rar)$/i.test(f.name))){
    const first=files.map(f=>f.name).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))[0];
    return require('./seven.cjs').extract(path.join(dir,first),dir,signal,progress);
  }
  return dir;
}
module.exports={download};
