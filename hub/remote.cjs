const http=require('node:http');
function normalize(address){
  address=address.trim();if(!address.includes("://"))address="http://"+address;
  const url=new URL(address);
  if(url.protocol!=='http:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)
    throw Error('Saisis uniquement l’adresse HTTP du serveur');
  if(!url.port&&!/:80\/?$/.test(address))url.port='47821';
  return url;
}
function request(url,key,{connectMs=6000,responseMs=30000,body,route='/api/games'}={}){
  return new Promise((resolve,reject)=>{
    const req=http.request(new URL(route,url),{method:body?'POST':'GET',
      agent:false,headers:key?{Authorization:'Bearer '+key.trim()}:{}
    });
    if(body)req.setHeader('Content-Length',Buffer.byteLength(body));
    req.end(body);
    let connected=false;
    const fail=msg=>{clearTimeout(timer);reject(Error(url.host+' · '+msg));req.destroy()};
    let timer=setTimeout(()=>fail('Connexion impossible dans le délai prévu. Vérifie l’adresse du serveur, le mode réseau et le pare-feu Windows du PC serveur.'),connectMs);
    req.once('socket',socket=>socket.once('connect',()=>{
      connected=true;
      clearTimeout(timer);
      timer=setTimeout(()=>fail('Port joignable, mais réponse HTTP trop lente. Vérifie l’état de Ark Server.'),responseMs);
    }));
    req.on('error',e=>{
      if(e.code==='ECONNREFUSED')return fail('Connexion refusée. Vérifie que Ark Server est ouvert et le réseau activé sur ce port.');
      if(e.code==='ENOTFOUND')return fail('Nom du serveur introuvable.');
      fail((connected?'Réponse interrompue':'Serveur inaccessible')+' ('+e.code+')');
    });
    req.on('response',res=>{
      const chunks=[];
      let size=0;
      res.on('error',()=>fail('Réponse interrompue.'));
      res.on('data',buf=>{
        size+=buf.length;
        if(size>64*1024*1024)return fail('Catalogue supérieur à 64 Mio.');
        chunks.push(buf);
      });
      res.on('end',()=>{
        clearTimeout(timer);
        let data;
        try{data=JSON.parse(Buffer.concat(chunks).toString())}catch{return fail('Réponse incompatible avec Ark. Vérifie le port.')}
        resolve({status:res.statusCode,data});
      });
    });
  });
}
async function probe(address){
  const url=normalize(address);
  const {status,data}=await request(url,null,{responseMs:6000});
  if(status===401&&data?.error==='Clé requise')return url.host+' · Ark répond. Vérifie ensuite la clé avec « Voir le catalogue ».';
  throw Error(url.host+' · Réponse inattendue. Vérifie le port.');
}
async function catalogue(address,key){
  const url=normalize(address);
  const {status,data}=await request(url,key);
  if(status!==200)throw Error(status===401?'Serveur joignable. Clé incorrecte. Copie la clé actuelle du serveur.':'Serveur indisponible (HTTP '+status+')');
  if(data?.version!==1||!Array.isArray(data.games))throw Error('Catalogue incompatible');
  return {folder:url.host,scanning:!!data.scanning,games:data.games.map(({name,kind,review,library,id,shared,arkGameId,externalIds,organize})=>({id,organize,arkGameId,externalIds,shared,name,kind,review,files:['Bibliothèque : '+library]}))};
}
async function browse(address,key,id=''){
  if(id&&!/^[a-f0-9]{64}$/.test(id))throw Error('Dossier non valide');
  const {status,data}=await request(normalize(address),key,{route:'/api/files'+(id?'/'+id:'')});
  if(status!==200||!Array.isArray(data?.items))throw Error('Dossier indisponible. Vérifie la connexion et la version du serveur.');
  return data.items;
}
module.exports={catalogue,normalize,probe,request,browse};
