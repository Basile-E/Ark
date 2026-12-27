const fs=require('node:fs/promises');
const path=require('node:path');
const {execFile,spawn}=require('node:child_process');
const {pipeline}=require('node:stream/promises');
const {once}=require('node:events');
const {relativePath}=require('../electron/modules/downloads/privateSourceCore.js');
function members(list){
  const files=[];
  for(const block of list.trim().split(/\r?\n\r?\n/)){
    const info=Object.fromEntries(block.split(/\r?\n/).map(line=>{
      const i=line.indexOf(' = ');
      return [line.slice(0,i),line.slice(i+3)];
    }));
    if(info.Folder==='+'||info.Attributes?.startsWith('D'))continue;
    const raw=info.Path;
    if(!raw||raw.startsWith('@')||info.Encrypted==='+'||info['Symbolic Link']||info['Hard Link'])throw Error('Archive non prise en charge');
    const name=relativePath(raw.replaceAll('\\','/'));
    const size=Number(info.Size);
    if(!Number.isSafeInteger(size)||size<0)throw Error('Taille non valide');
    files.push({raw,name,size});
  }
  return files;
}
async function extract(file,folder,signal,progress){
  const exe=path.join(process.env.ProgramW6432||process.env.ProgramFiles||'C:\\Program Files','7-Zip','7z.exe');
  try{await fs.access(exe)}catch{throw Error('Transfert vérifié. Installe 7-Zip x64 dans Program Files puis relance la vérification avec extraction.')}
  const {stdout}=await require('node:util').promisify(execFile)(exe,['l','-ba','-slt','-sccUTF-8','-p-','--',file],{signal,windowsHide:true,maxBuffer:32*1024**2});
  const files=members(stdout);
  const root=await fs.mkdtemp(path.join(folder,'Extrait-'));
  const total=files.reduce((n,f)=>n+f.size,0);
  if(total>512*1024**3||!files.length)throw Error('Volume non pris en charge');
  let done=0;
  for(const f of files){
    await require('./tree.cjs').parent(root,f.name);
    const child=spawn(exe,['x','-so','-spd','-p-','--',file,f.raw],{windowsHide:true,signal,stdio:['ignore','pipe','ignore']});
    let size=0;
    progress({label:'Extraction · '+f.name,total,done,speed:0});
    try{
      const [[code]]=await Promise.all([once(child,'close'),pipeline(child.stdout,async function*(stream){
        for await(const buf of stream){
          size+=buf.length;
          if(size>f.size)throw Error('Taille inattendue');
          yield buf;
        }
      },require('node:fs').createWriteStream(path.join(root,f.name),{flags:'wx'}),{signal})]);
      if(code!==0||size!==f.size)throw Error('Extraction incomplète');
    }catch(e){child.kill();throw e}
    done+=size;
  }
  return root;
}
module.exports={members,extract};
