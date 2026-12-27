const share=require('./share.cjs');
const http = require('node:http');
const {randomBytes} = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {scan} = require('./scanner.cjs');

async function create(dir,port=47821) {
  await fs.mkdir(dir,{recursive:true});
  const file=path.join(dir,'server.json');
  let cfg;
  try {cfg=JSON.parse(await fs.readFile(file,'utf8'))}
  catch(e) {
    if(e.code!=='ENOENT')throw e;
    cfg={folders:[],lan:false,key:randomBytes(24).toString('hex')};
  }
  cfg.approved??={};cfg.edits??={};
  let index=new Map(),games=[],errors=[],server,busy=false,scanning=false;
  async function save(){
    await fs.writeFile(file+'.tmp',JSON.stringify(cfg),{mode:0o600});
    await fs.rename(file+'.tmp',file);
  }
  function publicGames(){
    return games.map(g=>({...g,name:cfg.edits[g.id]?.name||g.name,shared:!!index.get(g.id)?.ready}));
  }
  function state(){
    const addresses=['127.0.0.1'];
    if(cfg.lan)for(const nic of Object.values(os.networkInterfaces()).flat())
      if(nic.family==='IPv4'&&!nic.internal)addresses.push(nic.address);
    return {folders:cfg.folders,lan:cfg.lan,key:cfg.key,errors,games:publicGames().map(g=>{
      const e=index.get(g.id);
      const full=f=>path.join(e.dir,f);
      return {...g,members:e.files,choices:e.choices.map(full),executable:e.selected?full(e.selected):null,
        source:full(e.files[0]),archiveExe:e.archiveExe,uncertain:!!e.uncertain&&!cfg.edits[g.id]&&!e.ready};
    }),urls:addresses.map(ip=>'http://'+ip+':'+server.address().port)};
  }
  async function refresh(){
    const next=[],issues=[],pending=new Map();
    for(const dir of cfg.folders){
      try{
        for(const g of await scan(dir))
          next.push(share.register(pending,dir,g));
      }catch(e){issues.push(dir+' · '+(e.code||e.message))}
    }
    for(const [id,entry] of pending){
      const saved=cfg.edits[id]?.exe;
      entry.selected=entry.choices.includes(saved)?saved:entry.exe;
      if(!cfg.approved[id])continue;
      try{
        await share.prepare(entry);
        if(JSON.stringify(entry.ready)!==JSON.stringify(cfg.approved[id]))throw Error('Contenu modifié');
      }catch(e){
        delete entry.ready;
        issues.push(path.basename(entry.files[0])+' · partage à confirmer');
      }
    }
    cfg.approved=Object.fromEntries([...pending].filter(([,e])=>e.ready).map(([id,e])=>[id,e.ready]));
    await save();
    index=pending;games=next;
    errors=issues;
  }
  async function listen(){
    server=http.createServer((req,res)=>{
      const reply=(status,data)=>{
        res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
        res.end(JSON.stringify(data));
      };
      if(req.headers.authorization!=='Bearer '+cfg.key)return reply(401,{error:'Clé requise'});
      if(req.method==='GET'&&req.url.startsWith('/api/packages/'))
        return share.serve(index,req,res,reply).catch(()=>res.headersSent?res.destroy():reply(409,{}));
      if(req.method!=='GET'||req.url!=='/api/games')return reply(404,{error:'Route inconnue'});
      reply(200,{version:1,scanning,games:publicGames().filter(g=>!index.get(g.id).uncertain||cfg.edits[g.id]||g.shared)});
    });
    await new Promise((ok,fail)=>server.once('error',fail).listen(port,cfg.lan?'0.0.0.0':'127.0.0.1',ok));
  }
  const close=()=>new Promise(resolve=>server.close(resolve));
  async function change(action,value){
    if(busy)throw Error('Analyse en cours');
    busy=true;
    const before=structuredClone(cfg);
    try {
      if(action==='edit'){
        const entry=index.get(value.id);
        const name=value.name.trim();
        if(!entry||!name||name.length>250)throw Error('Titre non valide');
        const exe=entry.choices.find(f=>path.join(entry.dir,f)===value.exe);
        if(entry.choices.length&&!exe)throw Error('Choisis un exécutable de ce jeu');
        cfg.edits[value.id]={name,exe};
        await save();
        entry.selected=exe;
        return state();
      }
      if(action==='share'){
        const entry=index.get(value);
        if(!entry)throw Error('Jeu introuvable');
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
      if(action==='remove')cfg.folders=cfg.folders.filter(f=>f!==value);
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
  return {change,state,close};
}
module.exports={create};
