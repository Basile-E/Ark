const fs=require('node:fs/promises');
const path=require('node:path');
async function tree(root,prefix=''){
  const files=[];
  for(const entry of await fs.readdir(path.join(root,prefix),{withFileTypes:true})){
    const rel=path.join(prefix,entry.name);
    if(entry.isFile())files.push(rel);
    if(entry.isDirectory())for(const child of await tree(root,rel))files.push(child);
  }
  return files.sort();
}
function candidates(files,title){
  const clean=s=>s.toLowerCase().replace(/\.exe$/,'').replace(/[^a-z0-9]/g,'');
  const rank=f=>Number(clean(path.basename(f))!==clean(title));
  return files.filter(f=>/\.exe$/i.test(f)&&!/(setup|install|unins|redist|crashreport|dxsetup|config|repair|updater)/i.test(f)).sort((a,b)=>rank(a)-rank(b)||a.length-b.length);
}
async function parent(root,name){
  let dir=root;
  for(const segment of name.split('/').slice(0,-1)){
    dir=path.join(dir,segment);
    await fs.mkdir(dir).catch(e=>{if(e.code!=='EEXIST')throw e});
    if(!(await fs.lstat(dir)).isDirectory())throw Error('Dossier non valide');
  }
}
// The filenames are not URLs. '#' and '%' are valid in games and ROM names.
function portablePath(name){
  if(typeof name!=='string'||name.length>4096||name.split('/').some(s=>!s||s==='.'||s==='..'||
    /[\\:*?"<>|\x00-\x1f]|[. ]$/.test(s)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s)))throw Error('Chemin incompatible avec Windows');
  return name;
}
module.exports={tree,candidates,parent,portablePath};
