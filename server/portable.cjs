const client=require('node:path').basename(process.execPath).toLowerCase()==='ark.exe';
if(client||process.argv.includes('--launcher'))require('../hub/main.cjs');
else require('./main.cjs');
