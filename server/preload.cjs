const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('server',{uploaded:fn=>ipcRenderer.on('uploaded',()=>fn()),online:()=>ipcRenderer.invoke('online'),page:()=>ipcRenderer.invoke('release-page'),progress:fn=>ipcRenderer.on('update-progress',(_,n)=>fn(n)),run:(a,v)=>ipcRenderer.invoke('control',a,v),ready:()=>ipcRenderer.send('ready-test')});
