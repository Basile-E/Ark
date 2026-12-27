const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const clean=s=>s.replace(/[™®©]/g,'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function match(items,name){
  const hits=items.filter(i=>i.type==='app'&&clean(i.name)===clean(name));
  return hits.length===1?hits[0].id:null;
}
async function read(url,max){
  const response=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error'});
  if(!response.ok)throw Error('Steam HTTP '+response.status);
  const chunks=[];let n=0;
  for await(const buf of response.body){
    n+=buf.length;
    if(n>max)throw Error('Réponse trop volumineuse');
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}
async function lookup(name,id){
  const store=async route=>JSON.parse(await read('https://store.steampowered.com/api/'+route,6000000));
  if(!id){
    const search=await store('storesearch/?term='+encodeURIComponent(name)+'&l=french&cc=FR');
    id=match(search.items,name);
    if(!id)return null;
  }
  if(!/^\d{1,10}$/.test(String(id)))throw Error('Identifiant Steam numérique attendu');
  const data=(await store('appdetails?appids='+id+'&l=french'))[id]?.data;
  if(!data||data.type!=='game')throw Error('Fiche Steam indisponible');
  const url=new URL(data.header_image);
  if(url.protocol!=='https:'||!url.hostname.endsWith('.steamstatic.com')||url.port)throw Error('Image non reconnue');
  const image=await read(url,2500000);
  return {id,title:data.name,description:data.short_description,developer:data.developers?.join(', '),
    date:data.release_date?.date,genres:data.genres?.map(g=>g.description).join(' · '),
    image:'data:image/jpeg;base64,'+image.toString('base64')};
}
function register(dir,ipc){
  ipc.handle('hub:meta',async(_,name,mode,id)=>{
    const file=path.join(dir,createHash('sha256').update(name).digest('hex')+'.json');
    if(mode==='clear'){await fs.rm(file,{force:true});return null}
    if(mode!=='manual'){
      try{
        const cached=JSON.parse(await fs.readFile(file,'utf8'));
        if(cached.value||mode==='cache'||Date.now()-cached.time<86400000)return cached.value;
      }catch{}
      if(mode==='cache')return null;
    }
    const value=await lookup(name,id);
    if(!value&&mode==='manual')return null;
    await fs.mkdir(dir,{recursive:true});
    await fs.writeFile(file,JSON.stringify({value,time:Date.now()}));
    return value;
  });
}
module.exports={register,match,lookup};
