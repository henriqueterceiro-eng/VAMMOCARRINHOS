const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
function plan(){
  const context=vm.createContext({window:{}});vm.runInContext(fs.readFileSync('assets/js/iago-tour-content.js','utf8'),context);
  const lessons=context.window.VammoIagoLessons;
  return lessons.topics.flatMap(topic=>lessons.steps(topic.id).map(step=>{
    const text=step.title+'. '+step.text+' Exemplo: '+step.example;
    const spoken=text.replace(/NCs\b/g,'não conformidades').replace(/NC\b/g,'não conformidade').replace(/IAgo/g,'Iago').replace(/QR/g,'quê érre').replace(/IMEI/g,'imei').replace(/colaborador@vammo\.com/g,'colaborador, arroba Vammo, ponto com').replace(/MC 03/g,'eme cê zero três').replace(/\bMooca\b/gi,'Móca');
    const words=spoken.split(/\s+/).length;
    return {id:step.audioId,text,spoken,seconds:Math.max(18,Math.ceil((words/2.55+2)*10)/10),scriptHash:crypto.createHash('sha256').update(spoken).digest('hex').slice(0,12)};
  }));
}
module.exports={plan};
if(require.main===module)console.log(JSON.stringify(plan()));
