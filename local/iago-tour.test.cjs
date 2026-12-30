const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({window:{}});vm.runInContext(fs.readFileSync('assets/js/iago-tour-content.js','utf8'),context);
const lessons=context.window.VammoIagoLessons;
assert.deepEqual(JSON.parse(JSON.stringify(lessons.topics.map(topic=>topic.label))),['Gestão de celulares','Gestão de carrinhos','Menus laterais']);
assert.equal(lessons.steps('phones').length,8);assert.equal(lessons.steps('carts').length,8);
assert.equal(lessons.steps('missing').length,0);
const menus=lessons.steps('menus',selector=>!selector.includes('perfis')&&!selector.includes('config'));
assert.equal(menus.find(step=>step.target.includes('frota')).audioId,lessons.steps('menus').find(step=>step.target.includes('frota')).audioId,'role filtering preserves the correct narration ID');
assert.ok(menus.length>=10);assert.ok(!menus.some(step=>/perfis|config/.test(step.target)));
assert.equal(lessons.steps('menus',()=>false).length,0);
for(const topic of lessons.topics){
  const steps=lessons.steps(topic.id);
  assert.ok(steps.length>0);
  for(const step of steps){assert.ok(step.target&&step.fallback&&step.title&&step.text&&step.example,'every step has a target, explanation, example and fallback');assert.ok(!Object.values(step).some(value=>typeof value==='function'),'lessons are data, not executable operations');if(step.panel)assert.ok(['frota','carrinhos'].includes(step.panel));}
}
const copy=lessons.steps('phones');copy[0].title='Changed in a caller';assert.notEqual(lessons.steps('phones')[0].title,copy[0].title);
assert.ok(lessons.steps('carts').some(step=>step.text.includes('aceitar')),'replenishment teaching retains mechanic acceptance');
assert.ok(lessons.steps('phones').some(step=>step.text.includes('coordenador')&&step.text.includes('gerente')),'damage teaching retains approval hierarchy');
console.log('IAgo lessons: three topics, complete examples/fallbacks, role-filtered menus and read-only content passed.');
if(fs.existsSync('assets/js/iago-tour-voice.js')){
  vm.runInContext(fs.readFileSync('assets/js/iago-tour-voice.js','utf8'),context);
  const voice=context.window.VammoIagoVoice,plan=require('./iago-narration.cjs').plan();assert.equal(voice.language,'pt-BR');assert.equal(Object.keys(voice.clips).length,plan.length);
  const mooca=plan.filter(item=>item.text.includes('Mooca'));assert.ok(mooca.length>0);for(const item of mooca){assert.ok(item.spoken.includes('Móca'));assert.ok(!item.spoken.includes('Mooca'),'the pronunciation guide applies only to speech');assert.ok(voice.clips[item.id].text.includes('Mooca'),'the official base spelling stays unchanged');}
  for(const item of plan){const clip=voice.clips[item.id];assert.equal(clip.text,item.text,'recordings match the current lesson text');assert.equal(clip.scriptHash,item.scriptHash);assert.ok(fs.statSync(clip.src).size>1000,'every narration has a packaged recording');}
  console.log('Recorded narration: all 29 lessons match their scripts, roles and MP3 files.');
}
