const {app,BrowserWindow,dialog,ipcMain,clipboard}=require('electron');
const path=require('node:path');
app.setName('GameHub Server');
app.setPath('userData',path.join(app.getPath('appData'),'GameHub-Server'));
if(!app.requestSingleInstanceLock())app.quit();
else app.whenReady().then(async()=>{
  const smoke=process.argv.includes('--smoke');
  const api=await require('./api.cjs').create(smoke?require('node:fs').mkdtempSync(path.join(app.getPath('temp'),'gh-test-')):app.getPath('userData'),smoke?0:47821);
  const win=new BrowserWindow({width:1060,height:760,minWidth:760,minHeight:520,autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  ipcMain.handle('control',async(_,action,value)=>{
    if(action==='update'){
      const d=await dialog.showOpenDialog(win,{title:'Choisir une archive GameHub Windows plus récente',properties:['openFile'],filters:[{name:'GameHub ZIP',extensions:['zip']}]});
      if(d.canceled)return api.state();
      const confirmation=await dialog.showMessageBox(win,{type:'question',buttons:['Annuler','Préparer la mise à jour'],defaultId:0,cancelId:0,message:'Utilise uniquement une archive GameHub de confiance. La version portable est non signée.',detail:'La nouvelle version sera extraite dans un dossier séparé. Aucun programme ne sera lancé.'});
      if(confirmation.response!==1)return api.state();
      const target=await dialog.showOpenDialog(win,{title:'Choisir le dossier de destination',properties:['openDirectory','createDirectory']});
      if(target.canceled)return api.state();
      const next=await require('./update.cjs').stage(d.filePaths[0],target.filePaths[0]);
      await dialog.showMessageBox(win,{message:'Version '+next.version+' prête',detail:'Ferme le serveur et ouvre GameHub Server.exe dans '+next.root});
      await require('electron').shell.openPath(next.root);
      return api.state();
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
}).catch(e=>{dialog.showErrorBox('GameHub Server',e.message);app.quit()});
app.on('window-all-closed',()=>app.quit());
