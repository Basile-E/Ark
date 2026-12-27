const fs=require('node:fs/promises');
const path=require('node:path');
const https=require('node:https');
const {pipeline}=require('node:stream/promises');
const {portablePath}=require('../hub/tree.cjs');

function target(raw){
  const url=new URL(raw);
  if(url.protocol!=='https:'||url.port||url.username||url.password||url.search||url.hash||
     !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname))throw Error('Utilise une URL HTTPS publique sans paramètres ni identifiants.');
  const name=portablePath(decodeURIComponent(url.pathname.split('/').pop()));
  if(name.includes('/')||name.startsWith('.')||/[\u202a-\u202e\u2066-\u2069]/.test(name))throw Error('Nom de fichier invalide');
  return {url,name};
}
function publicAddress(ip){
  const [a,b,c]=ip.split('.').map(Number);
  return require('node:net').isIPv4(ip)&&a>0&&a<224&&a!==10&&a!==127&&
    !(a===100&&b>=64&&b<=127)&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&
    !(a===192&&(b===168||b===0||b===88&&c===99))&&!(a===198&&(b===18||b===19||b===51&&c===100))&&!(a===203&&b===0&&c===113);
}
function get(url){
  return new Promise((ok,fail)=>{
    const req=https.get(url,{agent:false,family:4,lookup:(host,opts,cb)=>{
      require('node:dns').lookup(host,{family:4},(err,ip)=>{
        if(err||!publicAddress(ip))return cb(Error('Adresse non publique'));
        cb(null,ip,4);
      });
    }},res=>{
      if(res.statusCode!==200){res.destroy();return fail(Error('HTTP '+res.statusCode+' · Lien direct requis sans redirection.'))}
      ok(res);
    });
    req.setTimeout(60000,()=>req.destroy(Error('Délai dépassé')));
    req.on('error',fail);
  });
}
async function download(root,raw,approve,open=get,progress=()=>{}){
  const {name,url}=target(raw);
  if(!await approve(url.href,name,root))throw Error('Refusé sur Ark Server');
  if(await fs.realpath(root)!==root)throw Error('Destination modifiée');
  const temp=await fs.mkdtemp(path.join(root,'.ark-upload-'));
  const output=path.join(temp,'file');
  try{
    const stat=await fs.statfs(root);
    const max=stat.bavail*stat.bsize-104857600;
    const stream=await open(url);
    const total=Number(stream.headers['content-length']);
    let size=0;
    await pipeline(stream,async function*(chunks){
      for await(const buf of chunks){
        size+=buf.length;
        if(size>max||total>max)throw Error('Espace insuffisant');
        progress(size,total);yield buf;
      }
    },require('node:fs').createWriteStream(output,{flags:'wx',mode:0o600}));
    if(!size||Number.isFinite(total)&&size!==total)throw Error('Fichier incomplet');
    await fs.link(output,path.join(root,name));
    return name;
  }finally{await fs.rm(temp,{recursive:true,force:true})}
}
module.exports={target,publicAddress,download};
