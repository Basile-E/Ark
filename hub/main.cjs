const {app,BrowserWindow,dialog,ipcMain}=require('electron');
const path=require('node:path');
const {scan}=require('./catalog.cjs');
app.setName('Ark');
app.setPath('userData',path.join(app.getPath('appData'),'GameHub-Personal'));
app.whenReady().then(async()=>{
  const win=new BrowserWindow({width:1240,height:820,minWidth:750,minHeight:500,backgroundColor:'#10141c',webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  ipcMain.handle('hub:scan',async()=>{
    const choice=await dialog.showOpenDialog(win,{properties:['openDirectory']});
    if(choice.canceled)return null;
    const root=choice.filePaths[0];
    return {folder:path.basename(root),games:await scan(root)};
  });
  const personal=await require('./personal.cjs').setup(win);
  require('./meta.cjs').register(path.join(app.getPath('userData'),'covers'),ipcMain);
  const db=require('./database.cjs');
  ipcMain.handle('hub:database',async(_,value,ids)=>{
    const key=value?db.manual(value):db.source(ids);
    if(!key)throw Error('Indique le lien IGDB ou son numéro.');
    const match=(await db.resolve([key])).get(key);
    if(!match?.igdb)throw Error('Aucune fiche IGDB unique dans Wikidata. Vérifie le lien ou le numéro.');
    return match;
  });
  ipcMain.handle('hub:openIGDB',(_,id)=>{
    if(typeof id!=='string'||!/^[a-z0-9][a-z0-9-]{0,179}$/.test(id))throw Error('Lien IGDB invalide');
    return require('electron').shell.openExternal('https://www.igdb.com/games/'+id);
  });
  ipcMain.handle('hub:discover',(_,group)=>require('./meta.cjs').discover(group));
  ipcMain.handle('hub:store',(_,id)=>{
    if(!Number.isSafeInteger(id)||id<1)throw Error('Identifiant incorrect');
    return require('electron').shell.openExternal('https://store.steampowered.com/app/'+id+'/');
  });
  let session,active;
  const destinations=new Map();
  ipcMain.handle('hub:destination',async()=>{
    const choice=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory']});
    if(choice.canceled)return null;
    const token=require('node:crypto').randomUUID();
    destinations.set(token,choice.filePaths[0]);
    return {token,path:choice.filePaths[0]};
  });
  const remote=require('./remote.cjs');
  const releases=require('../server/releases.cjs');
  let updating=false,upload;
  const report=(type,value)=>{if(!win.isDestroyed())win.webContents.send('hub:activity',type,value)};
  ipcMain.handle('hub:update',async()=>{
    if(updating)throw Error('Mise à jour en cours');
    if(!['darwin-arm64','win32-x64'].includes(process.platform+'-'+process.arch))throw Error('Cette plateforme ne dispose pas encore de paquet Ark.');
    updating=true;
    try{
      const m=await releases.check(process.platform);
      if(!m.available)return 'Ark '+require('../server/update.cjs').version+' est à jour.';
      const answer=await dialog.showMessageBox(win,{buttons:['Annuler','Télécharger'],cancelId:0,defaultId:0,
        message:'Ark '+m.version+' est disponible',detail:Math.ceil(m.size/1048576)+' Mio · La version actuelle sera conservée.'});
      if(answer.response!==1)return 'Mise à jour annulée';
      const target=await dialog.showOpenDialog(win,{title:'Choisis le dossier parent de la nouvelle version',properties:['openDirectory','createDirectory']});
      if(target.canceled)return 'Mise à jour annulée';
      const next=await releases.download(m,target.filePaths[0],n=>report('update',n));
      await require('electron').shell.openPath(next.root);
      return 'Ferme Ark puis ouvre '+(process.platform==='darwin'?'Ark.app':'Ark.exe')+' dans '+next.root;
    }finally{updating=false}
  });
  ipcMain.handle('hub:cancelUpload',()=>upload?.abort());
  ipcMain.handle('hub:upload',async(_,folder)=>{
    if(!session)throw Error('Connecte Ark Server avant l’envoi.');
    if(upload)throw Error('Envoi en cours');
    const current=session;
    const controller=upload=new AbortController();
    try{
      const {status,data}=await remote.request(new URL(current.address),current.key,{route:'/api/upload'});
      if(status!==200)throw Error(data.error||'Installe Ark Server 0.7.3 et active « Recevoir ici ».');
      const source=await dialog.showOpenDialog(win,{title:'Envoyer vers '+data.name,properties:[folder?'openDirectory':'openFile']});
      if(source.canceled)return 'Envoi annulé';
      const file=source.filePaths[0];
      const answer=await dialog.showMessageBox(win,{buttons:['Annuler','Envoyer'],defaultId:0,cancelId:0,
        message:'Envoyer '+path.basename(file)+' vers '+new URL(current.address).host+' / '+data.name+' ?',
        detail:folder?'Tous les fichiers du dossier et de ses sous-dossiers seront envoyés, y compris les fichiers cachés.':'Le fichier sera copié sans extraction.'});
      if(answer.response!==1||current!==session)return 'Envoi annulé';
      const result=await require('./upload.cjs').send(current,file,p=>report('upload',p),controller.signal);
      return result.name+' reçu et vérifié · '+result.count+' fichier(s). Recharge le catalogue après le scan.';
    }catch(e){if(controller.signal.aborted)return 'Envoi annulé';throw e}
    finally{upload=null}
  });
  ipcMain.handle('hub:command',async(_,type,payload)=>{
    const current=session;
    if(!current)throw Error('Connecte Ark Server avant de continuer.');
    if(type==='sync'){
      const data=await remote.catalogue(current.address,current.key);
      if(current!==session)throw Error('Connexion modifiée');
      current.games=data.games;
      return data;
    }
    if(!['direct','organize','progress'].includes(type))throw Error('Commande inconnue');
    const {status,data}=await remote.request(new URL(current.address),current.key,{
      route:type==='organize'?'/api/organize':'/api/direct',body:type==='progress'?undefined:JSON.stringify(payload)});
    if(status!==200&&status!==202)throw Error(data.error||'Mets à jour Ark Server.');
    return data;
  });
  ipcMain.handle('hub:probe',(_,address)=>remote.probe(address));
  ipcMain.handle('hub:remote',async(_,address,key,remember)=>{
    address=remote.normalize(address).href;
    key=key.trim()||personal.key(address);
    if(!key)throw Error('Saisis la clé du serveur');
    const data=await remote.catalogue(address,key);
    if(remember)await personal.remember(address,key);
    session={address:remote.normalize(address).href,key:key.trim(),games:data.games};
    return data;
  });
  ipcMain.handle('hub:browse',async(_,id)=>{
    if(!session)throw Error('Connecte Ark Server pour parcourir les fichiers.');
    const current=session;
    const items=await remote.browse(current.address,current.key,id);
    if(current!==session)throw Error('Connexion modifiée');
    current.items??=new Map();
    for(const item of items)current.items.set(item.id,item);
    return items;
  });
  ipcMain.handle('hub:pause',()=>active?.abort());
  ipcMain.handle('hub:download',async(_,id,unzip,token)=>{
    const raw=session?.items?.get(id);
    if(active||(!raw&&!session?.games.some(g=>g.id===id&&g.shared)))throw Error('Actualise le catalogue');
    active=new AbortController();
    try{
      const dest=destinations.get(token);
      if(!dest)throw Error('Choisis un dossier de destination');
      let preferred;
      const folder=await require('./download.cjs').download({...session,onExecutable:exe=>{preferred=exe},id,unzip,folder:dest,signal:active.signal,
        progress:data=>win.webContents.send('progress',data)});
      if(raw)return folder;
      const game=session.games.find(g=>g.id===id);
      await personal.add(folder,game.name,id,game.kind,game.kind==='Dossier portable'||game.kind==='EXE'||(unzip&&path.basename(folder).startsWith('Extrait-')),preferred,game);
      return folder;
    }catch(e){if(active.signal.aborted)return false;throw e}
    finally{active=null}
  });
  await win.loadFile(path.join(__dirname,'index.html'));
  if(process.argv.includes('--smoke')){
    const ok=await win.webContents.executeJavaScript("typeof window.hub.scan==='function' && !!document.querySelector('#choose').onclick");
    console.log('Ark renderer',ok);
    app.exit(ok?0:1);
  }
});
app.on('window-all-closed',()=>app.quit());
