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
      await personal.add(folder,game.name,id,game.kind,game.kind==='Dossier portable'||game.kind==='EXE'||(unzip&&path.basename(folder).startsWith('Extrait-')),preferred);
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
