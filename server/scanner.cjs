const path=require('node:path');
const fs=require('node:fs/promises');
const {cleanTitle}=require('../electron/modules/downloads/privateSourceCore.js');
const tools=/^(?:unins(?:tall)?\d*|uninstaller|crash(?:pad|report|handler)|unitycrash|dxsetup|vcredist|vc_redist|dotnet|ue[45]prereq|easyanticheat|config(?:uration)?|updater|patcher|helper|repair|7z(?:a|g|fm)?|pythonw?|cefsubprocess|steamwebhelper|unrealcefsubprocess|benchmark|editor|shadercompileworker|cleanup|installscript|prereq|redist)(?:[._ -]|\d|$)|(?:crashreportclient|crashpad_handler|unitycrashhandler|uninstall|^unins\d|^vc_redist|^easyanticheat|^vcredist)/i;
const excluded=/^(?:_?commonredist|_?redist|redistributables|support|prerequisites|directx|engine|__macosx|tools|thirdparty|_installer|extras|dotnet|easyanticheat|crashreporter)$/i;
const generic=/^(?:bin(?:aries)?|bin32|bin64|x86(?:_64)?|x64|win(?:32|64|gdk)|windows(?:noeditor|64)?|release|shipping|retail|game|games|jeux|steamapps|common|pc|library|build|data|content|program files|portable|app|setup|install|downloads)$/i;
const key=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const title=s=>cleanTitle(s.replace(/[-_. ](?:win64|win32|x64|x86|shipping|windows|v\d+)(?:[-_. ].*)?$/i,''))||s;
function playable(rel){
  const parts=rel.split(/[\\/]/);
  const name=parts.pop();
  return /\.exe$/i.test(name)&&!tools.test(name)&&!(/^(?:setup|install)(?:[._ -]|$)/i.test(name))&&!parts.some(p=>excluded.test(p));
}
function rank(files,label){
  const score=f=>{
    const stem=path.parse(f).name;
    return (key(title(stem))===key(label)?100:0)+(/-shipping$/i.test(stem)?35:0)
      -(/launcher|server|debug|settings|helper|tool/i.test(stem)?70:0)-f.split(/[\\/]/).length;
  };
  return files.filter(playable).sort((a,b)=>score(b)-score(a)||a.localeCompare(b));
}
async function inspect(file){
  // Read the central directory only. Never unpack or execute files during a scan.
  const yauzl=require(require.resolve('yauzl',{paths:[path.join(__dirname,'../hub')]}));
  return new Promise(resolve=>yauzl.open(file,{lazyEntries:true},(err,zip)=>{
    if(err)return resolve([]);
    const names=[];
    const fail=()=>{zip.close();resolve([])};
    zip.on('error',fail);
    zip.on('entry',e=>{
      if(playable(e.fileName))names.push(e.fileName);
      zip.readEntry();
    });
    zip.once('end',()=>resolve(names));
    if(zip.entryCount>100000)fail();else zip.readEntry();
  }));
}
async function scan(root){
  const all=[],games=[],hints=new Set(),manifests=new Map();
  async function visit(dir){
    for(const e of await fs.readdir(path.join(root,dir),{withFileTypes:true})){
      const rel=path.join(dir,e.name);
      if(e.isFile())all.push(rel);
      if(e.isDirectory()){
        if(/_Data$|^(?:Engine|Content|Binaries)$/i.test(e.name))hints.add(dir);
        await visit(rel);
      }
    }
  }
  await visit('');
  all.sort();
  // Steam libraries scanned from steamapps or a parent contain local title metadata.
  for(const file of all.filter(f=>/^appmanifest_\d+\.acf$/i.test(path.basename(f)))){
    try{
      const absolute=path.join(root,file);
      if((await fs.stat(absolute)).size>1048576)continue;
      const text=await fs.readFile(absolute,'utf8');
      const install=text.match(/"installdir"\s+"([^"]+)"/i)?.[1];
      const name=text.match(/"name"\s+"([^"]+)"/i)?.[1];
      if(name&&install&&!/[\\/]/.test(install))
        manifests.set(path.join(path.dirname(file),'common',install).toLowerCase(),name);
    }catch{}
  }
  const grouped=new Map(),loose=[];
  const base=path.basename(root);
  for(const exe of all.filter(playable)){
    const parts=exe.split(path.sep);parts.pop();
    const marker=parts.findIndex(p=>/^(?:binaries|bin(?:32|64)?|win(?:32|64|gdk)|x64|x86(?:_64)?|windowsnoeditor)$/i.test(p));
    if(marker>=0){
      parts.length=marker;
      if(parts.length>1&&hints.has(parts.slice(0,-1).join(path.sep))&&/binaries/i.test(exe))parts.pop();
    }
    const dir=parts.join(path.sep);
    if(!dir&&(generic.test(base)||(!hints.has('')&&key(title(path.parse(exe).name))!==key(base)))){
      loose.push(exe);continue;
    }
    if(!grouped.has(dir))grouped.set(dir,[]);
    grouped.get(dir).push(exe);
  }
  const covered=new Set();
  // Assign each file once to the outermost detected game directory.
  for(const file of all){
    let dir=path.dirname(file),owner=grouped.has('')?'':null;
    while(dir!=='.'&&owner!==''){
      if(grouped.has(dir))owner=dir;
      dir=path.dirname(dir);
    }
    if(owner!==null){
      const bucket=grouped.get(owner);
      (bucket.members??=[]).push(file);
    }
  }
  for(const dir of [...grouped.keys()].sort((a,b)=>a.length-b.length)){
    if(covered.has(grouped.get(dir)[0]))continue;
    const label=path.basename(dir||root);
    const members=grouped.get(dir).members;
    if(!members)continue;
    const choices=rank(members,label);
    const exe=choices[0];
    const stem=title(path.parse(exe).name);
    const name=manifests.get(dir.toLowerCase())||(generic.test(label)&&!generic.test(stem)?stem:title(label));
    const ambiguous=choices.length>1&&key(stem)!==key(label)&&!/-shipping\.exe$/i.test(exe);
    games.push({name,kind:'Dossier portable',files:members,prefix:dir?dir.split(path.sep).length:0,
      exe,choices,review:ambiguous,uncertain:ambiguous});
    members.forEach(f=>covered.add(f));
  }
  for(const exe of loose){
    if(covered.has(exe))continue;
    games.push({name:title(path.parse(exe).name),files:[exe],kind:'EXE',exe,choices:[exe],review:true,uncertain:true});
    covered.add(exe);
  }
  const byDir=new Map();
  for(const rel of all){
    if(covered.has(rel))continue;
    const dir=path.dirname(rel);
    if(dir.split(path.sep).some(p=>excluded.test(p)))continue;
    if(!byDir.has(dir))byDir.set(dir,[]);
    byDir.get(dir).push(rel);
  }
  for(const [dir,files] of byDir){
    const used=new Set();
    const label=path.basename(path.resolve(root,dir));
    for(const f of files){
      if(used.has(f))continue;
      const filename=path.basename(f),ext=path.extname(f).slice(1).toLowerCase();
      const stem=path.parse(f).name;
      if(ext==='exe'){
        if(!/^(setup|install)([._ -]|$)/i.test(filename))continue;
        const single=files.filter(v=>/^(setup|install)([._ -]|$).*\.exe$/i.test(path.basename(v))).length<=1;
        const bins=files.filter(v=>/\.bin$/i.test(v)&&!used.has(v)&&(single||path.basename(v).toLowerCase().startsWith(stem.toLowerCase()+'-')));
        const bare=/^(setup|install)$/i.test(stem);
        games.push({name:bare?label:title(stem),kind:'Installation Windows',files:[f,...bins],exe:f,choices:[f],review:true,uncertain:!bins.length||generic.test(label)});
        bins.forEach(v=>used.add(v));continue;
      }
      if(!['zip','rar','7z','iso','msi','dmg','appimage'].includes(ext))continue;
      const split=filename.match(/^(.*?)\.part\d+\.rar$/i);
      const members=split?files.filter(v=>path.basename(v).match(/^(.*?)\.part\d+\.rar$/i)?.[1]===split[1]):[f];
      members.forEach(v=>used.add(v));
      const name=title(split?.[1]||stem);
      const inside=ext==='zip'?rank(await inspect(path.join(root,f)),name):[];
      const uncertain=!inside.length||inside.length>1&&key(title(path.parse(inside[0]).name))!==key(name);
      games.push({name,kind:split?'RAR multivolume':ext.toUpperCase(),files:members,
        archiveExe:inside[0],review:uncertain,uncertain});
    }
  }
  return games;
}
module.exports={scan,rank,playable};
