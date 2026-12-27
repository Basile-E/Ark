const {app,dialog}=require('electron');
const path=require('node:path');
const fs=require('node:fs/promises');
const root=require('node:fs').mkdtempSync(path.join(app.getPath('temp'),'gh04-'));
const set=app.setPath.bind(app);
app.setPath=(k,v)=>set(k,k==='userData'?root:v);
const incoming=path.join(root,'Envoi.pkg');
dialog.showOpenDialog=async(_,options)=>({canceled:false,filePaths:[options.title?.startsWith('Envoyer vers')?incoming:root]});
dialog.showMessageBox=async()=>({response:1});
let peak=0,inflight=0;
global.fetch=async url=>{
  peak=Math.max(peak,++inflight);
  await new Promise(resolve=>setTimeout(resolve,80));
  inflight--;
  const u=new URL(url);
  if(u.pathname.includes('storesearch'))return Response.json({items:[{type:'app',name:u.searchParams.get('term'),id:620}]});
  if(u.pathname.includes('appdetails'))return Response.json({620:{data:{type:'game',name:'Demo',header_image:'https://cdn.steamstatic.com/demo.jpg'}}});
  return new Response('fixture');
};
const deadline=setTimeout(()=>app.exit(2),25000);
app.once('browser-window-created',(_,win)=>{
  win.webContents.once('did-finish-load',async()=>{
    try{
      const api=await require('../server/api.cjs').create(root,0);
      const dir=path.join(root,'Test');
      await fs.mkdir(dir);
      await fs.writeFile(path.join(dir,'Demo.exe'),'fichier inerte');
      await fs.writeFile(path.join(dir,'Archive.zip'),'non extrait');
      await fs.writeFile(path.join(dir,'Autre.pkg'),'données');
      const s=await api.change('add',dir);
      await api.change('automatic',s.folders[0]);
      await api.change('inbox',s.folders[0]);
      await fs.writeFile(incoming,'envoi');
      const result=await win.webContents.executeJavaScript(`(async()=>{
        const wait=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,40))}throw Error(document.body.innerText)};
        const click=selector=>document.querySelector(selector).click();
        if(document.querySelectorAll('#dock button').length!==9)throw Error('Navigation');
        click('[data-tab=prefs]');
        click('#themes [data-theme=midnight]');
        if(document.documentElement.dataset.theme!=='midnight')throw Error('Thème');
        click('[data-tab=home]');
        document.querySelector('#start').click();
        document.querySelector('#address').value='${s.urls[0]}';
        document.querySelector('#key').value='${s.key}';
        document.querySelector('#probe').click();
        await wait(()=>document.querySelector('#feedback').textContent.includes('répond'));
        document.querySelector('#auto').checked=true;
        document.querySelector('#connect').click();
        await wait(()=>!document.querySelector('#network').open);
        document.querySelector('#review').click();
        await wait(()=>document.querySelectorAll('.card').length===2);
        await wait(()=>document.querySelectorAll('.card .art img').length===2);
        click('.card');
        const section=document.querySelector('#detail select');
        section.value='recomp';section.dispatchEvent(new Event('change'));
        await wait(()=>document.querySelector('#detail select')!==section);
        click('#detail .x');
        click('[data-tab=recomp]');
        if(document.querySelectorAll('.card').length!==1)throw Error('Section');
        click('[data-tab=all]');click('#review');
        for(const n of ['Archive','Demo']){
          Array.from(document.querySelectorAll('.card')).find(el=>el.title===n).click();
          document.querySelector('#detail .accent').click();
          await wait(()=>!document.querySelector('#detail').open);
        }
        document.querySelector('#everything').click();
        await wait(()=>document.querySelector('#explorer p button'));
        document.querySelector('#explorer p button').click();
        await wait(()=>document.querySelector('#explorer').textContent.includes('Autre.pkg'));
        Array.from(document.querySelectorAll('#explorer p')).find(el=>el.textContent.includes('Autre.pkg')).querySelector('button').click();
        document.querySelector('[data-tab=queue]').click();
        await wait(()=>document.querySelectorAll('article span').length===3&&Array.from(document.querySelectorAll('article span')).every(el=>el.textContent==='Terminé'));
        document.querySelector('#send').click();
        document.querySelector('#sendFile').click();
        await wait(()=>document.querySelector('#uploadInfo').textContent.includes('reçu et vérifié'));
        document.querySelector('[data-tab=local]').click();
        return Array.from(document.querySelectorAll('.caption small'),el=>el.textContent);
      })()`);
      if(await fs.readFile(path.join(dir,'Envoi.pkg'),'utf8')!=='envoi')throw Error('Envoi incomplet');
      if(peak!==2)throw Error('Chargement concurrent attendu');
      console.log(result,'Envoi OK, fiches simultanées',peak);
      if(result.length!==2||!result.some(s=>s.includes('Installé'))||!result.some(s=>s.includes('Téléchargé')))throw Error('État incohérent');
      await api.close();clearTimeout(deadline);app.exit(0);
    }catch(e){console.error(e.message);app.exit(1)}
  });
});
require('./main.cjs');
