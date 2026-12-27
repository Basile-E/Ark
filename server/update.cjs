const path=require('node:path');
const fs=require('node:fs/promises');
const version='0.7.1';
function newer(candidate,current=version){
  if(!/^\d+\.\d+\.\d+$/.test(candidate))return false;
  const a=candidate.split('.').map(Number),b=current.split('.').map(Number);
  for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
  return false;
}
function folderName(value){
  if(typeof value!=='string'||!/^\d+\.\d+\.\d+$/.test(value))throw Error('Numéro de version invalide.');
  return value.replace(/\.0$/,'');
}
async function destination(folder,value){
  const final=path.join(folder,folderName(value));
  try{await fs.lstat(final)}
  catch(e){if(e.code==='ENOENT')return final;throw e}
  throw Error('Ce chemin existe déjà. Choisis un autre dossier parent pour conserver les deux copies. '+final);
}
async function stage(zip,folder,current=version,expected){
  const temp=await fs.mkdtemp(path.join(folder,'.ark-stage-'));
  try{
    const root=await require('../hub/unzip.cjs').extract(zip,temp,new AbortController().signal);
    const pkg=JSON.parse(await fs.readFile(path.join(root,'resources/app/package.json'),'utf8'));
    if((expected&&pkg.version!==expected)||pkg.name!=='ark'||pkg.main!=='server/portable.cjs'||!newer(pkg.version,current))
      throw Error('Archive incompatible ou version déjà installée. Version actuelle '+current);
    for(const file of ['Ark Server.exe','Ark.exe','resources/app/server/portable.cjs','resources/app/server/main.cjs']){
      if(!(await fs.stat(path.join(root,file))).isFile())throw Error('Archive incomplète');
    }
    const final=await destination(folder,pkg.version);
    await fs.rename(root,final);
    return {root:final,version:pkg.version};
  }finally{await fs.rm(temp,{recursive:true,force:true,maxRetries:3})}
}
module.exports={stage,version,newer,folderName,destination};
