class Transfers{
  constructor(run,draw){
    this.jobs=[];this.run=run;this.draw=draw;this.active=null;
  }
  add(job){
    if(this.jobs.some(j=>j.id===job.id&&j.state!=='Terminé'))throw Error('Ce jeu figure déjà dans les transferts.');
    this.jobs=this.jobs.filter(j=>j.id!==job.id);
    this.jobs.push({...job,state:'En attente'});this.next();
  }
  remove(job){
    if(job===this.active)return;
    this.jobs=this.jobs.filter(j=>j!==job);this.draw();
  }
  resume(job){job.state='En attente';job.error='';this.next()}
  async next(){
    if(this.active){this.draw();return}
    const job=this.jobs.find(j=>j.state==='En attente');
    if(!job){this.draw();return}
    job.state='En cours';this.active=job;this.draw();
    try{
      const result=await this.run(job);
      job.state=result===false?'En pause':'Terminé';
      if(result)job.output=result;
    }catch(e){job.state='Erreur';job.error=e.message}
    finally{this.active=null;this.next()}
  }
}
if(typeof module!=='undefined')module.exports=Transfers;
