const slug=/^[a-z0-9][a-z0-9-]{0,179}$/;
function source(ids={}){
  if(/^[1-9]\d{0,9}$/.test(ids.steam))return 'P1733:'+ids.steam;
  if(/^[1-9]\d{0,15}$/.test(ids.gog))return 'P12727:'+ids.gog;
}
function manual(value){
  const id=value.trim().replace(/^https:\/\/(www\.)?igdb\.com\/games\//,'').replace(/\/$/,'');
  if(/^\d{1,10}$/.test(id))return 'P9043:'+id;
  if(!slug.test(id))throw Error('Indique le lien de la fiche IGDB ou son numéro.');
  return 'P5794:'+id;
}
async function resolve(keys){
  const result=new Map();
  for(let i=0;i<keys.length;i+=40){
    const batch=keys.slice(i,i+40);
    const groups=[];
    for(const prop of ['P1733','P12727','P5794','P9043']){
      const values=batch.filter(k=>k.startsWith(prop+':')).map(k=>k.split(':')[1]);
      if(!values.length)continue;
      if(values.some(v=>!slug.test(v)))throw Error('Identifiant invalide');
      const predicate=prop==='P9043'?'p:P5794/pq:P9043':'wdt:'+prop;
      groups.push('{ VALUES ?v { '+values.map(v=>'"'+v+'"').join(' ')+' } ?game '+predicate+' ?v . BIND(CONCAT("'+prop+':", ?v) AS ?key) }');
    }
    if(!groups.length)continue;
    const url=new URL('https://query.wikidata.org/sparql');
    url.searchParams.set('format','json');
    url.searchParams.set('query','SELECT DISTINCT ?key ?game ?igdb ?num WHERE { '+groups.join(' UNION ')+' OPTIONAL { ?game p:P5794 ?link . ?link ps:P5794 ?igdb . OPTIONAL { ?link pq:P9043 ?num } } }');
    const res=await fetch(url,{headers:{'User-Agent':'Ark/0.7.5 (https://github.com/Basile-E/Ark)'},signal:AbortSignal.timeout(20000),redirect:'error'});
    if(!res.ok)throw Error('Wikidata HTTP '+res.status);
    const matches=new Map();
    for(const row of (await res.json()).results.bindings){
      const key=row.key.value,wikidata=row.game.value.split('/').pop(),igdb=row.igdb?.value,igdbId=row.num?.value;
      if(!batch.includes(key)||!/^Q\d+$/.test(wikidata))continue;
      if(!matches.has(key))matches.set(key,new Map());
      const ids={wikidata};
      if(igdb&&slug.test(igdb))ids.igdb=igdb;
      if(igdbId&&/^\d+$/.test(igdbId))ids.igdbId=igdbId;
      matches.get(key).set(JSON.stringify(ids),ids);
    }
    for(const [key,items] of matches)if(items.size===1)result.set(key,[...items.values()][0]);
  }
  return result;
}
module.exports={source,manual,resolve};
