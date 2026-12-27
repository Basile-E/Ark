const path=require('node:path');
const fs=require('node:fs/promises');
const version='0.5.0';
function newer(candidate,current=version){
  if(!/^\d+\.\d+\.\d+$/.test(candidate))return false;
  const a=candidate.split('.').map(Number),b=current.split('.').map(Number);
  for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
  return false;
}
async function stage(zip,folder,current=version){
  const root=await require('../hub/unzip.cjs').extract(zip,folder,new AbortController().signal);
  const pkg=JSON.parse(await fs.readFile(path.join(root,'resources/app/package.json'),'utf8'));
  if(pkg.name!=='gamehub-personal'||pkg.main!=='server/portable.cjs'||!newer(pkg.version,current))
    throw Error('Archive incompatible ou version déjà installée. Version actuelle '+current);
  for(const file of ['GameHub Server.exe','GameHub Launcher.cmd','resources/app/server/portable.cjs','resources/app/server/main.cjs']){
    if(!(await fs.stat(path.join(root,file))).isFile())throw Error('Archive incomplète');
  }
  return {root,version:pkg.version};
}
module.exports={stage,version,newer};
