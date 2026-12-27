const share=require('./share.cjs');
const http = require('node:http');
const {randomBytes} = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {scan} = require('./scanner.cjs');

async function create(dir,port=47821,onUpload=()=>{},approve=async()=>false) {
  await fs.mkdir(dir,{recursive:true});
  const file=path.join(dir,'server.json');
  let cfg;
  try {cfg=JSON.parse(await fs.readFile(file,'utf8'))}
  catch(e) {
    if(e.code!=='ENOENT')throw e;
    cfg={folders:[],lan:false,key:randomBytes(24).toString('hex')};
  }
  cfg.approved??={};cfg.edits??={};cfg.preferences??={};cfg.pins??={};cfg.automatic??=[];
  let index=new Map(),games=[],errors=[],server,busy=false,scanning=false;
  const {library}=require('./library.cjs');
  const privateDir=await fs.realpath(dir);
  let direct=null;
  let snapshots=new Map(),browser;
  function rebuild(){browser=library(snapshots,index,allowed,cfg.automatic)}
  rebuild();
  async function save(){
    await fs.writeFile(file+'.tmp',JSON.stringify(cfg),{mode:0o600});
    await fs.rename(file+'.tmp',file);
  }
  function automatic(e){return cfg.automatic.includes(e.dir)}
  function allowed(e){
    if(e.raw)return browser.packages.get(e.id)===e&&automatic(e);
    const prefs=cfg.preferences[e.identity];
    return index.get(e.id)===e&&!prefs?.hidden&&
      (automatic(e)?!prefs?.blocked:!!cfg.approved[e.id]&&!!e.ready);
  }
  function publicGames(){
    return games.map(g=>{
      const e=index.get(g.id);
      return {...g,organize:cfg.groups?.[g.arkGameId],externalIds:{...g.externalIds,...cfg.links?.[g.arkGameId]},name:cfg.preferences[e.identity]?.name||g.name,review:e.uncertain&&!e.confirmed,shared:allowed(e)};
    });
  }
  function state(){
    const addresses=['127.0.0.1'];
    if(cfg.lan)for(const nic of Object.values(os.networkInterfaces()).flat())
      if(nic.family==='IPv4'&&!nic.internal)addresses.push(nic.address);
    return {inbox:cfg.inbox,automatic:cfg.automatic,folders:cfg.folders,lan:cfg.lan,key:cfg.key,errors,games:publicGames().map(g=>{
      const e=index.get(g.id);
      const full=f=>path.join(e.dir,f);
      return {...g,automatic:automatic(e),pinned:e.pinned,hidden:!!cfg.preferences[e.identity]?.hidden,reason:e.confirmed?'Identification manuelle':e.reason,
        members:e.files,choices:e.choices.map(full),executable:e.selected?full(e.selected):null,
        source:full(e.files[0]),archiveExe:e.archiveExe,uncertain:!!e.uncertain&&!e.confirmed};
    }),urls:addresses.map(ip=>'http://'+ip+':'+server.address().port)};
  }
  async function refresh(){
    const next=[],issues=[],pending=new Map(),inventory=new Map();
    for(const dir of cfg.folders){
      try{
        if(dir===privateDir)throw Error('Profil Ark exclu');
        for(const g of await scan(dir,{privateDir,inventory:files=>inventory.set(dir,files),pins:cfg.pins[dir],warn:message=>issues.push(message)}))
          next.push(share.register(pending,dir,g));
      }catch(e){issues.push(dir+' · '+(e.code||e.message))}
    }
    for(const [id,entry] of pending){
      if(cfg.edits[id]&&!cfg.preferences[entry.identity])cfg.preferences[entry.identity]=cfg.edits[id];
      const pref=cfg.preferences[entry.identity];
      const saved=entry.pinned?entry.exe:pref?.exe;
      entry.confirmed=!!pref?.name&&(!saved||entry.choices.includes(saved));
      if(saved&&!entry.choices.includes(saved)){entry.uncertain=true;entry.reason='Programme choisi absent · nouvelle validation nécessaire'}
      entry.selected=entry.choices.includes(saved)?saved:entry.exe;
      if(!cfg.approved[id]||pref?.hidden||automatic(entry))continue;
      try{
        await share.prepare(entry);
        if(JSON.stringify(entry.ready)!==JSON.stringify(cfg.approved[id]))throw Error('Contenu modifié');
      }catch(e){
        delete entry.ready;
        issues.push(path.basename(entry.files[0])+' · partage à confirmer');
      }
    }
    cfg.approved=Object.fromEntries([...pending]
      .filter(([id,e])=>e.ready||(automatic(e)&&cfg.approved[id]&&!cfg.preferences[e.identity]?.hidden))
      .map(([id,e])=>[id,e.ready||cfg.approved[id]]));
    await save();
    index=pending;games=next;snapshots=inventory;rebuild();
    errors=issues;
  }
  async function listen(){
    server=http.createServer((req,res)=>{
      const reply=(status,data)=>{
        res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
        res.end(JSON.stringify(data));
      };
      if(req.headers.authorization!=='Bearer '+cfg.key)return reply(401,{error:'Clé requise'});
      const inbox=cfg.folders.includes(cfg.inbox)&&cfg.inbox!==privateDir?cfg.inbox:null;
      if(req.method==='GET'&&req.url==='/api/direct')return reply(200,{message:direct||'Aucun téléchargement sur le serveur.'});
      if(req.method==='POST'&&['/api/direct','/api/organize'].includes(req.url)){
        if(busy)return reply(409,{error:'Serveur occupé'});
        if(!Number(req.headers['content-length'])||Number(req.headers['content-length'])>4096)return reply(400,{error:'Requête invalide'});
        busy=true;
        return (async()=>{
          let body='';
          req.setEncoding('utf8');
          for await(const part of req)body+=part;
          const data=JSON.parse(body);
          if(req.url==='/api/organize'){
            const game=games.find(g=>g.id===data.id);
            if(!game||cfg.preferences[index.get(game.id).identity]?.hidden||typeof data.favorite!=='boolean'||!['games','emu','recomp'].includes(data.section))
              return reply(400,{error:'Jeu ou section invalide'});
            cfg.groups??={};
            const before=cfg.groups[game.arkGameId];
            cfg.groups[game.arkGameId]={favorite:data.favorite,section:data.section};
            try{await save()}catch(e){cfg.groups[game.arkGameId]=before;throw e}
            return reply(200,{ok:true});
          }
          if(!inbox)return reply(403,{error:'Active Recevoir ici dans Ark Server.'});
          require('./direct.cjs').target(data.url);
          direct='Confirmation requise sur Ark Server…';
          reply(202,{message:direct});
          try{
            const name=await require('./direct.cjs').download(inbox,data.url,approve,undefined,(n,total)=>{
              direct='Sur le serveur · '+(n/1048576).toFixed(1)+' Mio'+(total?' · '+Math.floor(100*n/total)+' %':'');
            });
            direct=name+' · Téléchargé sur Ark Server';
            scanning=true;
            await refresh();
          }catch(e){direct=e.code==='EEXIST'?'Ce fichier existe déjà':e.code?'Échec du téléchargement · '+e.code:e.message}
          finally{scanning=false;onUpload()}
        })().catch(()=>{if(!res.headersSent)reply(400,{error:'Requête refusée'})}).finally(()=>{busy=false});
      }
      if(req.url==='/api/upload'){
        if(!inbox)return reply(403,{error:'Active la réception sur une bibliothèque dans Ark Server.'});
        if(busy)return reply(409,{error:'Serveur occupé. Réessaie après le transfert ou le scan.'});
        if(req.method==='GET')return reply(200,{name:path.basename(inbox)});
        if(req.method!=='POST')return reply(405,{});
        busy=true;
        req.setTimeout(120000,()=>req.destroy());
        return require('./upload.cjs').receive(req,inbox).then(async result=>{
          reply(201,result);
          scanning=true;
          try{await refresh()}finally{scanning=false;onUpload()}
        }).catch(e=>{
          if(!res.headersSent)reply(400,{error:e.code?'Erreur de stockage '+e.code:e.message});
        }).finally(()=>{busy=false});
      }
      if(req.method==='GET'){
        const list=/^\/api\/files(?:\/([a-f0-9]{64}))?$/.exec(req.url);
        if(list){
          const items=browser.browse(list[1]);
          return items?reply(200,{items}):reply(404,{error:'Dossier indisponible'});
        }
        const pkg=/^\/api\/packages\/([a-f0-9]{64})(?:\/\d+)?$/.exec(req.url);
        if(pkg){
          if(!index.has(pkg[1]))browser.prepare(pkg[1]);
          return share.serve(index.has(pkg[1])?index:browser.packages,req,res,reply,allowed)
            .catch(()=>res.headersSent?res.destroy():reply(409,{}));
        }
      }
      if(req.method!=='GET'||req.url!=='/api/games')return reply(404,{error:'Route inconnue'});
      reply(200,{version:1,scanning,games:publicGames().filter(g=>{
        const entry=index.get(g.id);
        return !cfg.preferences[entry.identity]?.hidden&&(!entry.uncertain||entry.confirmed||g.shared);
      })});
    });
    server.requestTimeout=0;
    server.setTimeout(120000);
    await new Promise((ok,fail)=>server.once('error',fail).listen(port,cfg.lan?'0.0.0.0':'127.0.0.1',ok));
  }
  const close=()=>new Promise(resolve=>server.close(resolve));
  async function change(action,value){
    if(busy)throw Error('Analyse en cours');
    busy=true;
    const before=structuredClone(cfg);
    try {
      if(action==='database'){
        const db=require('../hub/database.cjs');
        const targets=games.filter(g=>!cfg.preferences[index.get(g.id).identity]?.hidden&&!cfg.links?.[g.arkGameId]?.igdb);
        const keys=[...new Set(targets.map(g=>db.source(g.externalIds)).filter(Boolean))];
        const found=await db.resolve(keys);
        cfg.links??={};
        for(const game of targets){
          const ids=found.get(db.source(game.externalIds));
          if(ids)cfg.links[game.arkGameId]=ids;
        }
        await save();
        return {...state(),linked:found.size,requested:keys.length};
      }
      if(action==='automatic'){
        if(!cfg.folders.includes(value))throw Error('Bibliothèque inconnue');
        cfg.automatic=cfg.automatic.includes(value)?cfg.automatic.filter(f=>f!==value):[...cfg.automatic,value];
        await refresh();
        return state();
      }
      if(action==='pin'){
        const folder=await fs.realpath(value.folder);
        const exe=await fs.realpath(value.exe);
        const inside=(a,b)=>{const r=path.relative(a,b);return !path.isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+path.sep)};
        const library=cfg.folders.find(f=>inside(f,folder));
        if(!library||!inside(folder,exe)||!exe.toLowerCase().endsWith('.exe')||!(await fs.stat(exe)).isFile())
          throw Error('Choisis un dossier de jeu dans une bibliothèque et un EXE situé dans ce dossier.');
        const part=path.relative(library,folder);
        const pins=cfg.pins[library]??={};
        if(['__proto__','constructor','prototype'].includes(part))throw Error('Nom de dossier réservé');
        if(Object.keys(pins).some(other=>other!==part&&(inside(other,part)||inside(part,other))))
          throw Error('Un dossier de jeu déjà associé recouvre cette sélection.');
        pins[part]=path.relative(library,exe);
        await refresh();
        return state();
      }
      if(action==='unpin'){
        const entry=index.get(value);
        if(!entry||!entry.pinned)throw Error('Dossier introuvable');
        delete cfg.pins[entry.dir][entry.source];
        delete cfg.preferences[entry.identity];
        delete cfg.edits[value];
        await refresh();
        return state();
      }
      if(action==='hide'){
        const entry=index.get(value);
        if(!entry)throw Error('Jeu introuvable');
        const pref=cfg.preferences[entry.identity]??={};
        pref.hidden=!pref.hidden;
        if(pref.hidden){
          delete cfg.approved[value];
          if(automatic(entry))pref.blocked=true;
        }
        await save();
        if(pref.hidden)delete entry.ready;
        rebuild();
        return state();
      }
      if(action==='edit'){
        const entry=index.get(value.id);
        const name=value.name.trim();
        if(!entry||!name||name.length>250)throw Error('Titre non valide');
        const exe=entry.choices.find(f=>path.join(entry.dir,f)===value.exe);
        if(entry.choices.length&&!exe)throw Error('Choisis un exécutable de ce jeu');
        cfg.preferences[entry.identity]={...cfg.preferences[entry.identity],name,exe};
        if(entry.pinned)cfg.pins[entry.dir][entry.source]=exe;
        await save();
        entry.confirmed=true;entry.selected=exe;
        return state();
      }
      if(action==='share'){
        const entry=index.get(value);
        if(!entry)throw Error('Jeu introuvable');
        if(cfg.preferences[entry.identity]?.hidden)throw Error('Restaure le jeu avant de le partager');
        if(automatic(entry)){
          const pref=cfg.preferences[entry.identity]??={};
          pref.blocked=!pref.blocked;
          if(pref.blocked)delete cfg.approved[value];
          await save();
          if(pref.blocked)delete entry.ready;
          rebuild();
          return state();
        }
        if(entry.ready)delete entry.ready;
        else await share.prepare(entry);
        if(entry.ready)cfg.approved[value]=entry.ready;
        else delete cfg.approved[value];
        try{await save()}catch(e){entry.ready=before.approved[value];throw e}
        return state();
      }
      if(action==='add'){
        const real=await fs.realpath(value);
        for(const f of cfg.folders){
          const inside=(a,b)=>{const r=path.relative(a,b);return !path.isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+path.sep)};
          if(inside(real,f)||inside(f,real))throw Error('Dossiers déjà couverts ou imbriqués');
        }
        cfg.folders.push(real);
      }
      if(action==='inbox'){
        if(!cfg.folders.includes(value)||value===privateDir)throw Error('Bibliothèque invalide');
        cfg.inbox=cfg.inbox===value?null:value;
      }
      if(action==='remove'){
        if(cfg.inbox===value)cfg.inbox=null;
        cfg.folders=cfg.folders.filter(f=>f!==value);
        cfg.automatic=cfg.automatic.filter(f=>f!==value);
      }
      if(action==='rotate')cfg.key=randomBytes(24).toString('hex');
      if(action==='lan')cfg.lan=!cfg.lan;
      await save();
      if(action==='lan'){await close();await listen()}
      if(['add','remove','scan'].includes(action)){scanning=true;try{await refresh()}finally{scanning=false}}
      return state();
    }catch(e){
      cfg=before;
      if(!server.listening){await save();await listen()}
      throw e;
    }finally{busy=false}
  }
  await save();
  await listen();
  return {change,state,close,browse:id=>browser.browse(id,true)};
}
module.exports={create};
