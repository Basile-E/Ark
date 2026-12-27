const {app,safeStorage,ipcMain,dialog}=require('electron');
const fs=require('node:fs/promises');
const path=require('node:path');
const {tree,candidates}=require('./tree.cjs');
async function setup(win){
  const file=path.join(app.getPath('userData'),'personal.json');
  const data=await fs.readFile(file,'utf8').then(JSON.parse).catch(e=>{if(e.code==='ENOENT')return {games:[]};throw e});
  let pending=Promise.resolve();
  function save(){
    pending=pending.catch(()=>{}).then(async()=>{
    await fs.writeFile(file+'.tmp',JSON.stringify(data),{mode:0o600});
    await fs.rename(file+'.tmp',file);
    });
    return pending;
  }
  function secure(){
    return safeStorage.isEncryptionAvailable()&&(process.platform!=='linux'||safeStorage.getSelectedStorageBackend()!=='basic_text');
  }
  ipcMain.handle('personal:list',()=>({games:data.games,address:data.address,stored:!!data.secret}));
  ipcMain.handle('personal:forget',async()=>{delete data.secret;delete data.address;await save()});
  ipcMain.handle('personal:import',async()=>{
    const result=await dialog.showOpenDialog(win,{title:'Choisir le jeu installé',properties:['openFile'],filters:[{name:'Jeu Windows',extensions:['exe']}]});
    if(result.canceled)return false;
    const exe=await fs.realpath(result.filePaths[0]);
    if(!/\.exe$/i.test(exe))throw Error('Choisis un EXE');
    if(data.games.some(g=>g.root===path.dirname(exe)&&g.exe!==exe))throw Error('Ce dossier est déjà enregistré. Utilise Associer un EXE sur sa fiche.');
    if(!data.games.some(g=>g.exe===exe)){
      const root=path.dirname(exe);
      const game={root,exe,kind:'Windows',name:path.parse(exe).name,files:[path.basename(exe)]};
      const {metadata,identify}=require('./identity.cjs');
      const files=(await fs.readdir(root,{withFileTypes:true})).filter(f=>f.isFile()).map(f=>f.name);
      identify(root,[game],await metadata(root,files));
      delete game.files;
      data.games.push(game);
      await save();
    }
    return true;
  });
  ipcMain.handle('personal:manage',async(_,root,action)=>{
    const game=data.games.find(g=>g.root===root);
    if(!game)throw Error('Jeu introuvable');
    if(action==='open'){
      if(!(await fs.stat(game.root)).isDirectory())throw Error('Dossier introuvable');
      const err=await require('electron').shell.openPath(game.root);
      if(err)throw Error(err);
      return;
    }
    if(action==='remove')data.games=data.games.filter(g=>g!==game);
    if(action==='select'){
      const result=await dialog.showOpenDialog(win,{title:'Associer un jeu installé',defaultPath:game.root,properties:['openFile'],filters:[{name:'Jeu Windows',extensions:['exe']}]});
      if(result.canceled)return;
      const exe=await fs.realpath(result.filePaths[0]);
      if(!/\.exe$/i.test(exe))throw Error('Choisis un EXE');
      game.exe=exe;game.installRoot=path.dirname(exe);
    }
    await save();
  });
  ipcMain.handle('personal:play',async(_,index)=>{
    const game=data.games[index];
    if(!game)throw Error('Jeu introuvable');
    const result=await dialog.showOpenDialog(win,{title:'Confirmer le programme à lancer',defaultPath:game.exe,properties:['openFile'],filters:[{name:'Jeu Windows',extensions:['exe']}]});
    if(result.canceled)return;
    const exe=await fs.realpath(result.filePaths[0]);
    const rel=path.relative(game.installRoot||game.root,exe);
    if(path.isAbsolute(rel)||rel.startsWith('..')||!exe.toLowerCase().endsWith('.exe'))throw Error('Choisis un EXE dans le dossier du jeu');
    if(process.platform!=='win32')throw Error('Le lancement des EXE nécessite Windows');
    const proc=require('node:child_process').spawn(exe,[],{cwd:path.dirname(exe),detached:true,stdio:'ignore'});
    await require('node:events').once(proc,'spawn');
    proc.unref();
    game.exe=exe;game.lastPlayed=Date.now();await save();
  });
  return {
    key(address){return data.address===address&&data.secret&&secure()?safeStorage.decryptString(Buffer.from(data.secret,'base64')):''},
    async remember(address,key){
      data.address=address;
      data.secret=secure()?safeStorage.encryptString(key).toString('base64'):undefined;
      await save();
    },
    async add(root,name,id,kind,detect,preferred,identity={}){
      const [best]=preferred?[preferred]:detect?candidates(await tree(root),name):[];
      const existing=data.games.find(g=>g.root===root);
      data.games=data.games.filter(g=>g.root!==root);
      data.games.push({root,name,exe:best?path.join(root,best):undefined,...existing,id,kind,arkGameId:identity.arkGameId,externalIds:identity.externalIds});
      await save();
    }
  };
}
module.exports={setup};
