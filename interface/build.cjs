const fs=require('node:fs');
const path=require('node:path');
const esbuild=require('esbuild');
const colors=Object.fromEntries('primary secondary background foreground muted muted-foreground accent accent-foreground card card-foreground border input ring'.split(' ').map(k=>[k,'rgb(var(--color-'+k+') / <alpha-value>)']));
colors['primary-foreground']='white';
async function build(){
  const {metafile}=await esbuild.build({metafile:true,entryPoints:['entry.jsx'],bundle:true,minify:true,jsx:'automatic',alias:{'@':__dirname},outfile:'../hub/ascendara.js',legalComments:'eof'});
  const packages=new Set(['tailwindcss','tailwindcss-animate']);
  for(const file of Object.keys(metafile.inputs)){
    const match=file.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/);
    if(match)packages.add(match[1]);
  }
  const notices=[];
  for(const name of [...packages].sort()){
    const root=path.join('node_modules',name);
    const file=fs.readdirSync(root).find(f=>/^licen[cs]e(\..*)?$/i.test(f));
    if(!file)throw Error('Missing license for '+name);
    notices.push(name+'\n'+fs.readFileSync(path.join(root,file),'utf8').trim());
  }
  fs.writeFileSync('../hub/NOTICE.txt',notices.join('\n\n').replace(/[ \t]+$/gm,'')+'\n');
  const tailwind=require('tailwindcss')({content:['./*.jsx','./ui/*.jsx'],theme:{extend:{colors}},plugins:[require('tailwindcss-animate')]});
  const result=await require('postcss')([tailwind]).process(fs.readFileSync('base.css','utf8'),{from:'base.css'});
  fs.writeFileSync('../hub/ascendara.css',esbuild.transformSync(result.css,{loader:'css',minify:true}).code);
}
build().catch(e=>{console.error(e);process.exitCode=1});
