const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const clean=s=>s.replace(/[™®©]/g,'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function match(items,name){
  const hits=items.filter(i=>i.type==='app'&&clean(i.name)===clean(name));
  return hits.length===1?hits[0].id:null;
}
let cooldown=0;
async function read(url,max){
  if(Date.now()<cooldown)throw Error('Pause demandée par Steam. Réessaie plus tard.');
  const response=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error'});
  if(response.status===429)cooldown=Date.now()+1000*Math.max(30,Number(response.headers.get('retry-after'))||60);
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
  const pending=new Map(),versions=new Map();
  const fileFor=key=>path.join(dir,createHash('sha256').update(key).digest('hex')+'.json');
  ipc.handle('hub:meta',async(_,name,mode,id,key=name)=>{
    const file=fileFor(key);
    if(mode==='clear'||mode==='manual')versions.set(key,(versions.get(key)||0)+1);
    const version=versions.get(key);
    if(mode==='clear'){await fs.mkdir(dir,{recursive:true});await fs.writeFile(file,JSON.stringify({time:0,value:null}));return null}
    if(mode!=='manual'){
      try{
        const cached=JSON.parse(await fs.readFile(file,'utf8'));
        if(cached.value||mode==='cache'||(cached.name===name&&Date.now()-cached.time<86400000))return cached.value;
      }catch{
        // Only reuse a title-based cache entry when a confirmed AppID agrees.
        if(mode==='cache'&&id&&key!==name){
          try{
            const legacy=JSON.parse(await fs.readFile(fileFor(name),'utf8'));
            if(legacy.value&&String(legacy.value.id)===String(id)){
              await fs.writeFile(file,JSON.stringify(legacy),{flag:'wx'});
              return legacy.value;
            }
          }catch{}
        }
      }
      if(mode==='cache')return null;
    }
    const token=JSON.stringify([key,version,id]);
    if(pending.has(token))return pending.get(token);
    const task=(async()=>{
      const value=await lookup(name,id);
      if(versions.get(key)!==version||(!value&&mode==='manual'))return null;
      await fs.mkdir(dir,{recursive:true});
      const tmp=file+'.'+require('node:crypto').randomUUID();
      await fs.writeFile(tmp,JSON.stringify({name,value,time:Date.now()}));
      if(versions.get(key)!==version){await fs.rm(tmp,{force:true});return null}
      await fs.rename(tmp,file);
      return value;
    })();
    pending.set(token,task);
    try{return await task}finally{pending.delete(token)}
  });
}
module.exports={register,match,lookup};

let storeCache;
async function discover(group){
  if(!['top_sellers','new_releases','specials','coming_soon'].includes(group))throw Error('Sélection Steam inconnue');
  if(!storeCache||storeCache.until<Date.now()){
    const data=JSON.parse(await read('https://store.steampowered.com/api/featuredcategories?cc=FR&l=french',4000000));
    storeCache={until:Date.now()+900000,data,images:new Map()};
  }
  const {data,images}=storeCache;
  const unique=new Map();
  for(const g of data[group]?.items||[]){
    if(g.type!==0||!Number.isSafeInteger(g.id)||typeof g.name!=='string')continue;
    if(!unique.has(clean(g.name)))unique.set(clean(g.name),g);
  }
  const items=[...unique.values()].slice(0,12);
  let next=0;
  async function load(){
    while(next<items.length){
      const game=items[next++];
      if(images.has(game.id))continue;
      try{
        const url=new URL(game.header_image);
        if(url.protocol!=='https:'||url.port||!url.hostname.endsWith('.steamstatic.com'))continue;
        images.set(game.id,'data:image/jpeg;base64,'+(await read(url,1200000)).toString('base64'));
      }catch{}
    }
  }
  await Promise.all([load(),load(),load()]);
  return items.map(g=>({id:g.id,name:g.name,image:images.get(g.id)}));
}
module.exports.discover=discover;
