const fs=require('node:fs/promises');
const path=require('node:path');
const http=require('node:http');
const {createHash}=require('node:crypto');
const {tree,portablePath}=require('./tree.cjs');
const {Readable}=require('node:stream');
const {pipeline}=require('node:stream/promises');

async function send(session,source,progress=()=>{},signal){
  const name=portablePath(path.basename(source));
  const root=await fs.realpath(source);
  const folder=(await fs.stat(root)).isDirectory();
  const names=folder?await tree(root):[name];
  if(!names.length||names.length>100000)throw Error('Sélection vide ou supérieure à 100 000 fichiers.');
  const files=[];
  let total=0;
  for(const rel of names){
    signal?.throwIfAborted();
    const file=folder?path.join(root,rel):root;
    const {size}=await fs.stat(file);
    total+=size;
    files.push({name:portablePath(rel.split(path.sep).join('/')),size});
  }
  const header=Buffer.from(JSON.stringify({name,folder,files}));
  if(header.length>16777216)throw Error('Liste de fichiers trop longue.');
  async function* content(){
    yield header;
    let done=0,last=0;
    for(const f of files){
      const file=folder?path.join(root,f.name):root;
      if(await fs.realpath(file)!==file)throw Error('Fichier déplacé');
      const hash=createHash('sha256');
      let length=0;
      for await(const buf of require('node:fs').createReadStream(file)){
        length+=buf.length;done+=buf.length;hash.update(buf);
        if(Date.now()-last>150){progress({done,total});last=Date.now()}
        yield buf;
      }
      if(length!==f.size)throw Error('Fichier modifié pendant le transfert');
      yield hash.digest();
    }
    progress({done,total});
  }
  const req=http.request(new URL('/api/upload',session.address),{method:'POST',signal,agent:false,
    headers:{Authorization:'Bearer '+session.key,'Content-Length':header.length+total+32*files.length,'X-Ark-Manifest':header.length}});
  req.setTimeout(300000,()=>req.destroy(Error('Serveur sans réponse')));
  const response=new Promise((resolve,reject)=>{
    req.once('error',reject);
    req.once('response',async res=>{
      try{
        let text='';
        for await(const buf of res){text+=buf;if(text.length>8192)throw Error('Réponse invalide')}
        const data=JSON.parse(text);
        if(res.statusCode!==201)throw Error(data.error||'Envoi refusé');
        resolve(data);
      }catch(e){reject(e)}
    });
  });
  const [result]=await Promise.all([response,pipeline(Readable.from(content()),req,{signal})]);
  return result;
}
module.exports={send};
