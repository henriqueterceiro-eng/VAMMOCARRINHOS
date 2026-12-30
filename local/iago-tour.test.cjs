const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({window:{}});vm.runInContext(fs.readFileSync('assets/js/iago-tour-content.js','utf8'),context);
const lessons=context.window.VammoIagoLessons;
assert.deepEqual(JSON.parse(JSON.stringify(lessons.topics.map(topic=>topic.label))),['Gestão de celulares','Gestão de carrinhos','Menus laterais']);
assert.equal(lessons.steps('phones').length,8);assert.equal(lessons.steps('carts').length,8);
assert.equal(lessons.steps('missing').length,0);
const menus=lessons.steps('menus',selector=>!selector.includes('perfis')&&!selector.includes('config'));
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
