const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {portablePath,parent}=require('../hub/tree.cjs');

// One bounded manifest followed by each file and its 32-byte SHA-256.
async function receive(req,root){
  if(await fs.realpath(root)!==root)throw Error('Bibliothèque déplacée');
  const iter=req[Symbol.asyncIterator]();
  let buf=Buffer.alloc(0);
  async function take(size){
    if(!buf.length){
      const next=await iter.next();
      if(next.done)throw Error('Transfert incomplet');
      buf=next.value;
    }
    const chunk=buf.subarray(0,size);
    buf=buf.subarray(chunk.length);
    return chunk;
  }
  async function read(size){
    const out=Buffer.alloc(size);
    for(let i=0;i<size;)i+=(await take(size-i)).copy(out,i);
    return out;
  }
  const n=Number(req.headers['x-ark-manifest']);
  if(!Number.isSafeInteger(n)||n<1||n>16777216)throw Error('Manifeste invalide');
  const {name,folder,files}=JSON.parse((await read(n)).toString());
  if(portablePath(name).includes('/')||name.startsWith('.')||typeof folder!=='boolean'||!Array.isArray(files)||!files.length||files.length>100000||
    (!folder&&(files.length!==1||files[0].name!==name)))throw Error('Sélection invalide');
  let total=0;
  const seen=new Set();
  for(const f of files){
    const key=portablePath(f.name).normalize().toLowerCase();
    if(seen.has(key)||!Number.isSafeInteger(f.size)||f.size<0)throw Error('Fichier invalide');
    seen.add(key);total+=f.size;
  }
  if(!Number.isSafeInteger(total)||total+n+files.length*32!==Number(req.headers['content-length']))throw Error('Taille invalide');
  const stat=await fs.statfs(root);
  if(total+104857600>stat.bavail*stat.bsize)throw Error('Espace insuffisant sur le serveur');
  const target=path.join(root,name);
  async function vacant(){
    try{await fs.lstat(target)}catch(e){if(e.code==='ENOENT')return;throw e}
    throw Error('Ce nom existe déjà dans la bibliothèque');
  }
  await vacant();
  const temp=await fs.mkdtemp(path.join(root,'.ark-upload-'));
  try{
    for(const f of files){
      await parent(temp,f.name);
      const handle=await fs.open(path.join(temp,f.name),'wx',0o600);
      const hash=createHash('sha256');
      try{
        for(let left=f.size;left;){
          const chunk=await take(left);
          hash.update(chunk);left-=chunk.length;
          await handle.writeFile(chunk);
        }
      }finally{await handle.close()}
      if(!hash.digest().equals(await read(32)))throw Error('Échec du contrôle SHA-256');
    }
    if(buf.length||!(await iter.next()).done)throw Error('Données inattendues');
    await vacant();
    if(folder)await fs.rename(temp,target);
    else await fs.link(path.join(temp,name),target);
    return {name,count:files.length};
  }finally{await fs.rm(temp,{recursive:true,force:true})}
}
module.exports={receive};
