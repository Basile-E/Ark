const test=require('node:test');
const assert=require('node:assert/strict');
const Transfers=require('./queue.js');
const {match}=require('./meta.cjs');
test('Correspondances uniques, sans confondre suites et jeux',()=>{
  const games=[{type:'app',name:'Hades II',id:2},{type:'app',name:'Hades',id:1}];
  assert.equal(match(games,'HADES'),1);
  assert.equal(match(games,'Hade'),null);
  assert.equal(match([...games,...games],'Hades'),null);
});
test('File séquentielle, pause, erreur, reprise et dédoublonnage',async()=>{
  const log=[];
  const q=new Transfers(async j=>{
    log.push(j.id);
    if(log.length===1)return false;
    if(log.length===2)throw Error('Erreur');
    return 'ok';
  },()=>{});
  q.add({id:1});q.add({id:2});q.add({id:3});
  assert.throws(()=>q.add({id:3}));
  await new Promise(setImmediate);
  assert.deepEqual(q.jobs.map(j=>j.state),['En pause','Erreur','Terminé']);
  q.resume(q.jobs[0]);await new Promise(setImmediate);
  assert.deepEqual(log,[1,2,3,1]);
});
