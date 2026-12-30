const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('assets/js/iago-tour-audio.js','utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture({noContext=false,noAudio=false,deny=false}={}){
  const statuses=[],sources=[],calls=[],elements=[];let pending=null;
  class Context{
    constructor(){this.state='suspended';this.destination={};}
    resume(){calls.push('resume');this.state='running';return Promise.resolve();}
    decodeAudioData(data){return Promise.resolve({data});}
    createBufferSource(){const node={start(){calls.push('start');},stop(){calls.push('stop');},connect(){},disconnect(){calls.push('disconnect');}};sources.push(node);return node;}
    close(){calls.push('close');this.state='closed';return Promise.resolve();}
  }
  class Media{
    constructor(){elements.push(this);}
    play(){calls.push('media-play');return deny?Promise.reject(Object.assign(new Error(),{name:'NotAllowedError'})):Promise.resolve();}
    pause(){calls.push('media-pause');}removeAttribute(){this.src='';}load(){}
  }
  const root={AudioContext:noContext?undefined:Context,Audio:noAudio?undefined:Media,VammoIagoVoice:{clips:{one:{src:'assets/audio/iago-training/one-aabb.mp3'},two:{src:'assets/audio/iago-training/two-ccdd.mp3'},external:{src:'https://external.invalid/voice.mp3'}}}};
  const sandbox={window:root,AbortController,fetch:(url,options)=>{calls.push(url);if(pending)return pending.promise;return Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(8))});}};
  vm.runInNewContext(code,sandbox);
  return {player:root.VammoIagoAudio.create({onStatus:s=>statuses.push(s)}),statuses,sources,calls,elements,defer(){let resolve;const promise=new Promise(r=>resolve=r);pending={promise,resolve};return pending;}};
}
(async()=>{
  const f=fixture();f.player.unlock();f.player.prepare('one');await f.player.play('one');
  assert.equal(f.statuses.at(-1),'playing');assert.equal(f.calls.filter(c=>c.includes('.mp3')).length,1,'preparation and playback reuse the same download');
  await f.player.play('two');assert.ok(f.calls.includes('stop'),'changing steps stops previous speech');
  f.sources.at(-1).onended();assert.equal(f.statuses.at(-1),'ended');f.player.close();assert.ok(f.calls.includes('close'));
  const stale=fixture(),deferred=stale.defer();const pending=stale.player.play('one');stale.player.stop();deferred.resolve({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(8))});await pending;
  assert.equal(stale.sources.length,0,'stopping while loading cannot start speech late');stale.player.close();
  const exiting=fixture(),waiting=exiting.defer();const queued=exiting.player.play('one');exiting.player.close();waiting.resolve({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(8))});await queued;assert.equal(exiting.sources.length,0,'exiting prevents a late decoded response from speaking');
  const invalid=fixture();await invalid.player.play('external');assert.equal(invalid.statuses.at(-1),'error');assert.ok(!invalid.calls.some(c=>c.startsWith('https:')),'only packaged narration is requested');invalid.player.close();
  const fallback=fixture({noContext:true});await fallback.player.play('one');assert.equal(fallback.statuses.at(-1),'playing');fallback.player.close();assert.equal(fallback.elements[0].src,'');
  const blocked=fixture({noContext:true,deny:true});await blocked.player.play('one');assert.equal(blocked.statuses.at(-1),'blocked');blocked.player.close();
  const unsupported=fixture({noContext:true,noAudio:true});await unsupported.player.play('one');assert.equal(unsupported.statuses.at(-1),'unavailable');unsupported.player.close();
  await flush();console.log('IAgo audio: prepared playback, cancellation, delayed downloads, logout cleanup, packaged sources and browser fallback passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
