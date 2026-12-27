const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('server',{run:(a,v)=>ipcRenderer.invoke('control',a,v),ready:()=>ipcRenderer.send('ready-test')});
