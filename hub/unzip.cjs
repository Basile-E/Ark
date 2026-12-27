const fs=require('node:fs/promises');
const {createWriteStream}=require('node:fs');
const path=require('node:path');
const {pipeline}=require('node:stream/promises');
const {crc32}=require('node:zlib');
const {relativePath}=require('../electron/modules/downloads/privateSourceCore.js');
async function extract(file,folder,signal){
  const root=await fs.mkdtemp(path.join(folder,'Extrait-'));
  const zip=await new Promise((ok,no)=>require('yauzl').open(file,{lazyEntries:true,strictFileNames:true},(e,z)=>e?no(e):ok(z)));
  try{
    await new Promise((ok,no)=>{
      let size=0;
      zip.on('error',no);
      zip.once('end',ok);
      zip.on('entry',entry=>{
        (async()=>{
          signal.throwIfAborted();
          const name=relativePath(entry.fileName.replace(/\/$/,''));
          const target=path.join(root,name);
          size+=entry.uncompressedSize;
          if(size>512*1024**3||zip.entryCount>200000||entry.isEncrypted()||((entry.externalFileAttributes>>>16)&0xf000)===0xa000)
            throw Error('ZIP non pris en charge');
          if(entry.fileName.endsWith('/'))await fs.mkdir(target,{recursive:true});
          else{
            await fs.mkdir(path.dirname(target),{recursive:true});
            const input=await new Promise((yes,fail)=>zip.openReadStream(entry,(e,s)=>e?fail(e):yes(s)));
            let crc=0;
            await pipeline(input,async function* (stream){
              for await(const buf of stream){crc=crc32(buf,crc);yield buf}
            },createWriteStream(target,{flags:'wx'}),{signal});
            if(crc!==entry.crc32)throw Error('ZIP corrompu');
          }
          zip.readEntry();
        })().catch(no);
      });
      zip.readEntry();
    });
    return root;
  }finally{zip.close()}
}
module.exports={extract};
