const {createHash}=require('node:crypto');
const {pipeline}=require('node:stream/promises');
const {createWriteStream}=require('node:fs');
const fs=require('node:fs/promises');
const path=require('node:path');
const update=require('./update.cjs');
const repository='Basile-E/Ark';
const base='https://api.github.com/repos/'+repository+'/releases/';
const page='https://github.com/'+repository+'/releases/latest';
async function github(resource,token,asset=false){
  if(!token||!/^[a-zA-Z0-9_]+$/.test(token))throw Error('Indique un jeton GitHub valide pour ce dépôt privé.');
  const signal=AbortSignal.timeout(asset?1200000:25000);
  const headers={'User-Agent':'Ark-Server/'+update.version,Authorization:'Bearer '+token,
    Accept:asset?'application/octet-stream':'application/vnd.github+json'};
  let res=await fetch(base+resource,{headers,redirect:'manual',signal});
  if(asset&&res.status===302){
    const target=new URL(res.headers.get('location'));
    if(target.protocol!=='https:'||target.username||target.password||target.port||
      !target.hostname.endsWith('.githubusercontent.com'))throw Error('Destination de téléchargement inattendue.');
    // Never forward the private repository credential to the asset CDN.
    res=await fetch(target,{redirect:'error',signal});
  }
  if([401,403,404].includes(res.status))throw Error('Accès GitHub indisponible. Vérifie le jeton et le droit de lecture Contents sur Basile-E/Ark.');
  if(!res.ok)throw Error('GitHub HTTP '+res.status);
  return res;
}
function validate(release,m){
  if(!/^\d+\.\d+\.\d+$/.test(m.version)||m.schema!==1||m.channel!=='stable'||m.repository!==repository||
    m.tag!=='v'+m.version||release.tag_name!==m.tag||release.prerelease||release.draft||
    m.arch!=='x64'||m.platform!=='win32'||!/^([a-f0-9]{64})$/.test(m.sha256)||
    !Number.isSafeInteger(m.size)||m.size<1||m.size>2**31||!(/^(Ark|GameHub)-[0-9.]+-Windows-x64\.zip$/).test(m.asset))
      throw Error('Manifeste incompatible avec Ark Server.');
  const zip=release.assets.find(a=>a.name===m.asset);
  if(!Number.isSafeInteger(zip?.id)||zip.state!=='uploaded'||zip.size!==m.size||
      (zip.digest&&zip.digest!=='sha256:'+m.sha256))throw Error('Le ZIP publié ne correspond pas au manifeste.');
  return {...m,assetId:zip.id,available:update.newer(m.version)};
}
async function check(token){
  const release=await (await github('latest',token)).json();
  const file=release.assets.find(a=>a.name==='windows-x64.json');
  if(!Number.isSafeInteger(file?.id)||file.size>65536)throw Error('Manifeste de mise à jour absent.');
  const m=await (await github('assets/'+file.id,token,true)).json();
  return validate(release,m);
}
async function verified(body,file,m,progress){
  const hash=createHash('sha256');
  let done=0,last=-1;
  await pipeline(body,async function*(chunks){
    for await(const buf of chunks){
      done+=buf.length;
      if(done>m.size)throw Error('Archive trop volumineuse.');
      hash.update(buf);
      const n=Math.floor(100*done/m.size);
      if(last!==n){progress(n);last=n}
      yield buf;
    }
  },createWriteStream(file,{flags:'wx',mode:0o600}));
  if(done!==m.size||hash.digest('hex')!==m.sha256)throw Error('Vérification SHA-256 échouée. Mise à jour abandonnée.');
}
async function download(token,m,folder,progress){
  if(!m.available)throw Error('Aucune mise à jour nécessaire.');
  const temp=await fs.mkdtemp(path.join(folder,'.ark-'));
  try{
    const archive=path.join(temp,'release.zip');
    const res=await github('assets/'+m.assetId,token,true);
    await verified(res.body,archive,m,progress);
    progress('extract');
    return await update.stage(archive,folder,update.version,m.version);
  }finally{await fs.rm(temp,{recursive:true,force:true})}
}
module.exports={page,check,download,validate,verified};
