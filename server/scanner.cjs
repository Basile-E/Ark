const path=require('node:path');
const fs=require('node:fs/promises');
const {promisify}=require('node:util');
const execFile=promisify(require('node:child_process').execFile);
const {members}=require('../hub/seven.cjs');
const {cleanTitle}=require('../electron/modules/downloads/privateSourceCore.js');
const sep=path.sep;
const base=f=>f.split(/[\\/]/).pop();
const stem=f=>base(f).replace(/\.[^.]+$/,'');
const key=s=>s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const installer=/^(?:setup|install(?:er)?)(?:[._ -]|$)/i;
const excludeDir=/^(?:_?commonredist|_?redist|redistributables|support|prerequisites|directx|engine|__macosx|tools|thirdparty|_installer|extras|dotnet|easyanticheat|crashreporter|battlEye|prereqs|dependencies|monoBleedingEdge|plugins|cef|\.egstore)$/i;
const util=/^(?:unins(?:tall)?\d*|uninstaller|crash(?:pad|report|handler)|unitycrash|dxsetup|vcredist|vc_redist|dotnet|ue[45]prereq|easyanticheat|config(?:uration)?|updater|patcher|helper|repair|7z(?:a|g|fm)?|pythonw?|cefsubprocess|steamwebhelper|unrealcefsubprocess|benchmark|editor|shadercompileworker|cleanup|installscript|prereq|redist|settings|diagnostics|dxwebsetup|nvngx_update|dotnetfx|ndp\d+|unrealversionselector)(?:[._ -]|\d|$)|crashreportclient|crashpad_handler|unitycrashhandler|uninstall|^unins\d|^vc_redist|^easyanticheat|^vcredist|^ue[45]prereq|^goggame-|^goggalaxy|^oalinst|^dxsetup|^installscript|^directx|^unitybugreporter|^dotnet-runtime|^windowsdesktop-runtime|^install_battlEye/i;
const bin=/^(?:bin(?:aries|32|64)?|win(?:32|64|gdk)|x64|x86(?:_64)?|windows(?:noeditor|64)?|release|shipping|retail|linux64|gamefiles|game files)$/i;
const generic=/^(?:game|games|jeux|steamapps|common|pc|library|build|data|content|program files|portable|app|setup|install|downloads|archives|windows|windowsnoeditor|win64|bin|x64|x86|jeu|roms|gog|steam|epic|collection|backup)$/i;
const aux=/launcher|dedicated|server$|debug|settings|helper|tool$|_be$|anticheat|benchmark/i;
const title=s=>cleanTitle(s.replace(/\s*[\[(](?:gog|steam|portable|repack|build[ ._-]?\d+|v\d[^)\]]*|multi\d+|windows|x64|win64|64bit)[\])]/gi,' ')
 .replace(/[-_. ](?:win64|win32|x64|x86|shipping|windows|v\d+|build[._ -]?\d+)(?:[-_. ].*)?$/i,''))||s;
function playable(rel){
  const parts=rel.split(/[\\/]/),name=parts.pop();
  return /\.(exe|x86_64|AppImage)$/i.test(name)&&!util.test(name)&&!installer.test(name)&&!parts.some(p=>excludeDir.test(p)||/_Data$/i.test(p));
}
// Prefer the single-player entry when a publisher ships separate SP / MP binaries.
function singlePlayer(files){
  const stems=new Set(files.map(f=>key(stem(f))));
  return files.find(f=>{
    const id=key(stem(f));
    return (id.endsWith('sp')&&stems.has(id.slice(0,-2)+'mp'))||
      (id.endsWith('singleplayer')&&stems.has(id.replace(/singleplayer$/,'multiplayer')));
  });
}
function knownTitle(exe){
  if(/^ac4bf(?:sp|mp)\.exe$/i.test(base(exe)))return "Assassin's Creed IV Black Flag";
}
function score(f,label){
  const file=stem(f);
  return (key(title(file))===key(label)?85:0)+(/-shipping$/i.test(file)?60:0)
    +(/(?:^|[\\/])(?:x64|win64|bin64)[\\/]/i.test(f)?10:0)
    -(aux.test(file)?95:0)-f.split(/[\\/]/).length;
}
function rank(files,label){
  return files.filter(playable).sort((a,b)=>score(b,label)-score(a,label)||a.localeCompare(b));
}
async function inspect(file){
  const yauzl=require(require.resolve('yauzl',{paths:[path.join(__dirname,'../hub')]}));
  return new Promise(resolve=>yauzl.open(file,{lazyEntries:true},(err,zip)=>{
    if(err)return resolve(null);
    const names=[];
    const fail=()=>{zip.close();resolve(null)};
    zip.on('error',fail);
    zip.on('entry',e=>{
      if(/\.(exe|x86_64|AppImage)$/i.test(e.fileName))names.push(e.fileName);
      zip.readEntry();
    });
    zip.once('end',()=>resolve(names));
    if(zip.entryCount>100000)fail();else zip.readEntry();
  }));
}
async function archiveFiles(file,ext){
  if(ext==='zip')return inspect(file);
  const exe=path.join(process.env.ProgramW6432||process.env.ProgramFiles||'C:\\Program Files','7-Zip','7z.exe');
  try{
    await fs.access(exe);
    const {stdout}=await execFile(exe,['l','-ba','-slt','-sccUTF-8','-p-','--',file],
      {windowsHide:true,timeout:30000,maxBuffer:32*1024**2});
    return members(stdout).map(f=>f.name);
  }catch{return null}
}
async function readInfo(file){
  if((await fs.stat(file)).size>1048576)throw Error('Métadonnées trop volumineuses');
  return (await fs.readFile(file,'utf8')).replace(/^\uFEFF/,'');
}
async function metadata(root,files){
  const records=new Map();
  const acfs=files.filter(f=>/^appmanifest_\d+\.acf$/i.test(base(f))).map(f=>[path.join(root,f),path.join(path.dirname(f),'common')]);
  // Users commonly select steamapps/common itself, rather than steamapps.
  if(/^common$/i.test(base(root))&&/^steamapps$/i.test(base(path.dirname(root)))){
    const parent=path.dirname(root);
    for(const f of await fs.readdir(parent,{withFileTypes:true}).catch(()=>[]))
      if(f.isFile()&&/^appmanifest_\d+\.acf$/i.test(f.name))acfs.push([path.join(parent,f.name),'']);
  }
  for(const [file,dir] of acfs){
    try{
      const text=await readInfo(file);
      const install=text.match(/"installdir"\s+"([^"]+)"/i)?.[1];
      const name=text.match(/"name"\s+"([^"]+)"/i)?.[1];
      if(name&&install&&!/[\\/]/.test(install)&&install!=='.'&&install!=='..')
        records.set(path.join(dir,install).toLowerCase(),{name,reason:'Manifeste Steam'});
    }catch{}
  }
  for(const f of files.filter(f=>/^goggame-\d+\.info$/i.test(base(f))||/\.egstore[\\/][^\\/]+\.item$/i.test(f))){
    try{
      const data=JSON.parse(await readInfo(path.join(root,f)));
      const gog=/\.info$/i.test(f);
      if(gog&&data.rootGameId&&String(data.rootGameId)!==String(data.gameId))continue;
      const task=data.playTasks?.find(t=>t.isPrimary&&t.path)||data.playTasks?.find(t=>t.path);
      const exe=gog?task?.path:data.LaunchExecutable;
      const name=gog?data.name:data.DisplayName;
      const dir=path.dirname(gog?f:path.dirname(f));
      if(typeof name==='string'&&name.trim())records.set(dir==='.'?'':dir.toLowerCase(),{name,reason:gog?'Manifeste GOG':'Manifeste Epic',exe:typeof exe==='string'?path.join(dir,exe.replace(/[\\/]/g,sep)):null});
    }catch{}
  }
  return records;
}
async function scan(root,options={}){
  const all=[],games=[],hints=new Set(),dirs=new Set();
  async function visit(dir){
    let entries;
    try{entries=await fs.readdir(path.join(root,dir),{withFileTypes:true})}
    catch(e){
      if(!dir)throw e;
      options.warn?.(path.join(root,dir)+' · '+e.code);return;
    }
    for(const e of entries){
      const rel=path.join(dir,e.name);
      if(e.name.startsWith('.ark-upload-'))continue;
      if(options.privateDir&&path.resolve(root,rel)===options.privateDir)continue;
      if(e.isFile())all.push(rel);
      if(e.isDirectory()&&!/^(?:\$RECYCLE\.BIN|System Volume Information|\.git|\.Trash.*|@eaDir|#recycle|\.snapshot)$/i.test(e.name)){
        if(/_Data$|^(?:Engine|Content|Binaries)$/i.test(e.name))hints.add(dir);
        dirs.add(rel.toLowerCase());
        await visit(rel);
      }
    }
  }
  await visit('');
  all.sort();
  options.inventory?.(all);
  const records=await metadata(root,all);
  const groups=new Map(),loose=[],remaining=new Map();
  const label=dir=>base(dir||root);
  const parent=f=>path.dirname(f)==='.'?'':path.dirname(f);
  function addGroup(dir,exe){
    if(!groups.has(dir))groups.set(dir,{files:[],candidates:[]});
    groups.get(dir).candidates.push(exe);
  }
  const programs=all.filter(playable);
  const localPrograms=programs.filter(f=>!parent(f));
  const rootMatch=singlePlayer(localPrograms)||localPrograms.some(f=>knownTitle(f)&&/black[ ._-]*flag|ac4bf/i.test(label('')));
  const forced=new Map();
  for(const [folder,exe] of Object.entries(options.pins||{})){
    if(all.includes(exe)&&(!folder||exe.startsWith(folder+sep))){
      forced.set(folder,exe);addGroup(folder,exe);
    }else options.warn?.('Programme introuvable · '+path.join(root,exe));
  }
  for(const exe of programs){
    let forcedDir=parent(exe);
    while(forcedDir&&!forced.has(forcedDir))forcedDir=parent(forcedDir);
    if(forced.has(forcedDir))continue;
    const parts=exe.split(sep);parts.pop();
    let dir=parts.join(sep);
    const marker=parts.findIndex((p,i)=>bin.test(p)&&(i>0||parts.slice(1).every(q=>bin.test(q))));
    if(marker>=0){
      const prefix=parts.slice(0,marker);
      if(marker>1&&/^binaries$/i.test(parts[marker])&&hints.has(prefix.slice(0,-1).join(sep)))prefix.pop();
      dir=prefix.join(sep);
    }
    for(let i=parts.length;i>=0;i--){
      const ancestor=parts.slice(0,i).join(sep);
      if(records.has(ancestor.toLowerCase())){dir=ancestor;break}
    }
    const unity=dirs.has(exe.slice(0,-4).toLowerCase()+'_data');
    if(!dir&&!rootMatch&&!records.has('')&&!unity&&!hints.has('')&&key(title(stem(exe)))!==key(label(''))){
      loose.push(exe);continue;
    }
    if(!dir&&generic.test(label(''))&&!unity&&!records.has('')){loose.push(exe);continue}
    addGroup(dir,exe);
  }
  // Prefer a distinct game directory over an unrelated launcher in its parent.
  const nested=new Set();
  for(const dir of groups.keys()){
    let p=dir;
    while(p){
      p=parent(p);
      if(groups.has(p))nested.add(p);
    }
  }
  for(const dir of nested){
    const group=groups.get(dir);
    if(!forced.has(dir)&&!records.has(dir.toLowerCase())&&!hints.has(dir)&&group.candidates.every(e=>aux.test(stem(e))||generic.test(label(dir)))){
      loose.push(...group.candidates);groups.delete(dir);
    }
  }
  // Keep nested utilities inside strong game roots unless a child has its own manifest.
  for(const dir of [...groups.keys()]){
    if(forced.has(dir)||records.has(dir.toLowerCase()))continue;
    let p=dir;
    while(p){
      p=parent(p);
      if(groups.has(p)&&hints.has(p)&&!generic.test(label(p))&&
        groups.get(dir).candidates.every(e=>aux.test(stem(e)))){
        groups.delete(dir);break;
      }
    }
  }
  const isolated=new Set(loose);
  for(const file of all){
    let dir=parent(file);
    while(dir&&!groups.has(dir))dir=parent(dir);
    if(groups.has(dir)){groups.get(dir).files.push(file);continue}
    if(isolated.has(file)){
      games.push({name:title(stem(file)),kind:'EXE',files:[file],exe:file,choices:[file],review:true,uncertain:true,reason:'Programme isolé sans dossier de jeu identifiable'});
      continue;
    }
    const folder=parent(file);
    if(folder.split(sep).some(p=>excludeDir.test(p)))continue;
    if(!remaining.has(folder))remaining.set(folder,[]);
    remaining.get(folder).push(file);
  }
  for(const [dir,group] of groups){
    const files=group.files,record=records.get(dir.toLowerCase());
    const choices=rank(files,label(dir));
    if(forced.has(dir)&&!choices.includes(forced.get(dir)))choices.unshift(forced.get(dir));
    if(!choices.length)continue;
    const solo=singlePlayer(choices);
    const preferred=forced.get(dir)||choices.find(f=>f.toLowerCase()===record?.exe?.toLowerCase())||
      choices.find(f=>dirs.has(f.slice(0,-4).toLowerCase()+'_data'))||solo||choices.find(f=>/^ac4bfsp[.]exe$/i.test(base(f)));
    const exe=preferred||choices[0];
    const unity=dirs.has(exe.slice(0,-4).toLowerCase()+'_data');
    const unreal=/-shipping\.exe$/i.test(exe);
    const name=record?.name||knownTitle(exe)||(generic.test(label(dir))?title(stem(exe)):title(label(dir)));
    const ambiguous=!preferred&&!unreal&&(aux.test(stem(exe))||
      (choices.length>1&&score(exe,label(dir))-score(choices[1],label(dir))<20&&key(title(stem(exe)))!==key(label(dir))));
    const reason=forced.has(dir)?'EXE sélectionné manuellement':solo===exe?'Programme solo détecté':ambiguous?'Plusieurs programmes possibles ou lanceur secondaire':record?.reason||
      (unity?'Jeu Unity et dossier de données associé':unreal?'Programme Unreal Engine Shipping':'Programme principal du dossier');
    games.push({name,pinned:forced.has(dir),kind:'Dossier portable',files,prefix:dir?dir.split(sep).length:0,exe,choices,review:ambiguous,uncertain:ambiguous,reason});
  }
  for(const [dir,files] of remaining){
    const used=new Set();
    const setups=files.filter(f=>installer.test(base(f))&&/\.exe$/i.test(f));
    for(const f of files){
      if(used.has(f))continue;
      const filename=base(f),ext=path.extname(f).slice(1).toLowerCase();
      if(ext==='exe'){
        if(!installer.test(filename))continue;
        const bins=files.filter(v=>/\.bin$/i.test(v)&&!used.has(v)&&(setups.length===1||stem(v).replace(/[-_.]\d+$/,'').toLowerCase()===stem(f).toLowerCase()));
        const bare=/^(setup|install|installer)$/i.test(stem(f));
        const name=bare?title(label(dir)):title(stem(f).replace(/^(?:setup|installer|install)[._ -]+/i,'').replace(/_\d+(?:\.\d+)+.*$/,''));
        const uncertain=!bins.length||(bare&&generic.test(label(dir)));
        games.push({name,kind:'Installation Windows',files:[f,...bins],exe:f,choices:[f],review:uncertain,uncertain,
          reason:bins.length?'Installateur et '+bins.length+' fichier(s) BIN':'Installateur seul à confirmer'});
        bins.forEach(v=>used.add(v));continue;
      }
      if(!['zip','rar','7z','iso','msi','dmg','appimage'].includes(ext))continue;
      const split=filename.match(/^(.*?)\.part\d+\.rar$/i);
      const pieces=split?files.filter(v=>base(v).match(/^(.*?)\.part\d+\.rar$/i)?.[1]===split[1]).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})):[f];
      pieces.forEach(v=>used.add(v));
      const missing=split&&pieces.some((v,i)=>Number(v.match(/\.part(\d+)\.rar$/i)[1])!==i+1);
      const name=title(split?.[1]||stem(f));
      const contents=!missing&&['zip','7z','rar'].includes(ext)?await archiveFiles(path.join(root,pieces[0]),ext):null;
      const inside=rank(contents||[],name);
      const setup=contents?.find(v=>installer.test(base(v))&&/\.exe$/i.test(v));
      const solo=singlePlayer(inside);
      const candidate=solo||inside[0]||setup;
      const uncertain=ext!=='appimage'&&(!candidate||aux.test(stem(candidate))||
        (!solo&&inside.length>1&&score(inside[0],name)-score(inside[1],name)<20&&!/-shipping\.exe$/i.test(candidate)));
      const reason=missing?'Volumes RAR manquants':ext==='appimage'?'Application Linux':!contents?
        (['7z','rar'].includes(ext)?'Archive non lue · vérifier 7-Zip sur le serveur':'Contenu non identifié'):
        !candidate?'Aucun programme reconnu dans l’archive':uncertain?'Programme à confirmer dans l’archive':setup&&!inside.length?'Installateur dans l’archive':'Jeu trouvé dans l’archive';
      games.push({name:candidate&&knownTitle(candidate)||name,kind:split?'RAR multivolume':ext.toUpperCase(),files:pieces,archiveExe:candidate,review:uncertain,uncertain,reason});
    }
  }
  return games.sort((a,b)=>a.name.localeCompare(b.name,'fr',{numeric:true}));
}
module.exports={scan,rank,playable,archiveFiles};
