const {app,BrowserWindow,dialog,ipcMain,clipboard}=require('electron');
const path=require('node:path');
app.setName('Ark Server');
app.setPath('userData',path.join(app.getPath('appData'),'GameHub-Server'));
if(!app.requestSingleInstanceLock())app.quit();
else app.whenReady().then(async()=>{
  const smoke=process.argv.includes('--smoke');
  const api=await require('./api.cjs').create(smoke?require('node:fs').mkdtempSync(path.join(app.getPath('temp'),'gh-test-')):app.getPath('userData'),smoke?0:47821,()=>{if(!win.isDestroyed())win.webContents.send('uploaded')},async(url,name,folder)=>{
    const result=await dialog.showMessageBox(win,{type:'question',buttons:['Refuser','Télécharger'],defaultId:0,cancelId:0,
      message:'Télécharger '+name+' sur ce serveur ?',detail:url+'\n\nDestination · '+folder+'\nVérifie la source. Le fichier peut être partagé automatiquement après le scan.'});
    return result.response===1;
  });
  const win=new BrowserWindow({width:1060,height:760,minWidth:760,minHeight:520,autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  const releases=require('./releases.cjs');
  let updating=false;
  ipcMain.handle('online',async()=>{
    if(updating)throw Error('Vérification déjà en cours.');
    updating=true;
    try{
      const m=await releases.check();
      if(!m.available)return 'Ark Server '+require('./update.cjs').version+' est à jour.';
      const answer=await dialog.showMessageBox(win,{buttons:['Annuler','Télécharger'],defaultId:0,cancelId:0,
        message:'Ark '+m.version+' est disponible',detail:'Télécharger Ark Server et Ark ('+Math.ceil(m.size/1048576)+' Mio) et les préparer dans le dossier '+require('./update.cjs').folderName(m.version)+' ? La version actuelle sera conservée.'});
      if(answer.response!==1)return 'Téléchargement annulé.';
      const target=await dialog.showOpenDialog(win,{title:'Choisir le dossier parent de la mise à jour',properties:['openDirectory','createDirectory']});
      if(target.canceled)return 'Téléchargement annulé.';
      const next=await releases.download(m,target.filePaths[0],n=>win.webContents.send('update-progress',n));
      await require('electron').shell.openPath(next.root);
      return 'Version '+next.version+' vérifiée. Ferme les applications puis ouvre Ark Server.exe et Ark.exe dans '+next.root;
    }finally{updating=false}
  });
  ipcMain.handle('release-page',()=>require('electron').shell.openExternal(releases.page));
  ipcMain.handle('control',async(_,action,value)=>{
    if(action==='state')return api.state();
    if(action==='browse')return api.browse(value);
    if(action==='update'){
      const d=await dialog.showOpenDialog(win,{title:'Choisir une archive Ark Windows plus récente',properties:['openFile'],filters:[{name:'Ark ZIP',extensions:['zip']}]});
      if(d.canceled)return api.state();
      const confirmation=await dialog.showMessageBox(win,{type:'question',buttons:['Annuler','Préparer la mise à jour'],defaultId:0,cancelId:0,message:'Utilise uniquement une archive Ark de confiance. La version portable est non signée.',detail:'La nouvelle version sera extraite dans un dossier séparé. Aucun programme ne sera lancé.'});
      if(confirmation.response!==1)return api.state();
      const target=await dialog.showOpenDialog(win,{title:'Choisir le dossier parent de la mise à jour',properties:['openDirectory','createDirectory']});
      if(target.canceled)return api.state();
      const next=await require('./update.cjs').stage(d.filePaths[0],target.filePaths[0]);
      await dialog.showMessageBox(win,{message:'Version '+next.version+' prête',detail:'Ferme le serveur et ouvre Ark Server.exe dans '+next.root});
      await require('electron').shell.openPath(next.root);
      return api.state();
    }
    if(action==='pin'){
      const d=await dialog.showOpenDialog(win,{title:'Choisis le dossier de ce jeu dans une bibliothèque',properties:['openDirectory']});
      if(d.canceled)return api.state();
      const f=await dialog.showOpenDialog(win,{title:'Choisis son programme principal',defaultPath:d.filePaths[0],properties:['openFile'],filters:[{name:'Exécutable',extensions:['exe']}]});
      if(f.canceled)return api.state();
      const answer=await dialog.showMessageBox(win,{buttons:['Annuler','Associer'],defaultId:0,cancelId:0,message:'Regrouper tout ce dossier en un seul jeu ?',detail:d.filePaths[0]+'\n'+f.filePaths[0]+'\nLes sous-dossiers seront inclus. Choisis uniquement le dossier du jeu.'});
      if(answer.response!==1)return api.state();
      value={folder:d.filePaths[0],exe:f.filePaths[0]};
    }
    if(action==='add'){
      const d=await dialog.showOpenDialog(win,{properties:['openDirectory']});
      if(d.canceled)return api.state();
      value=d.filePaths[0];
    }
    if(action==='copy'){clipboard.writeText(api.state().key);return api.state()}
    return api.change(action,value);
  });
  ipcMain.once('ready-test',()=>{if(smoke){console.log('Server UI OK');app.exit(0)}});
  await win.loadFile(path.join(__dirname,'index.html'));
}).catch(e=>{dialog.showErrorBox('Ark Server',e.message);app.quit()});
app.on('window-all-closed',()=>app.quit());
