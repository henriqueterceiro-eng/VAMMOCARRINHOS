const assert=require('node:assert/strict'),fixture=require('./agent-manual-fixture.cjs');
for(const legacy of [false,true]){
  const f=fixture();f.props.set('AGENT_ENABLED',String(legacy));f.props.set('AGENT_VISION_ENABLED',String(legacy));
  f.ctx.agentSource_=()=>{throw new Error('a timer must not scan history')};
  f.ctx.agentScanPhones_=()=>{throw new Error('a timer must not scan phones')};
  for(let i=0;i<5;i++){assert.equal(f.ctx.agentRunScheduled(),undefined);assert.equal(f.ctx.agentProcessOne_(),false)}
  assert.equal(f.calls.length,0);assert.equal(f.tables.size,0);assert.equal(f.props.has('AGENT_DAILY_USAGE'),false);
}
console.log('Legacy timer and worker stay inert with both old enabled flags: no scans, inference or usage.');
