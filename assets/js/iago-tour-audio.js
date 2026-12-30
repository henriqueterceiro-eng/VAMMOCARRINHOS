/* Pre-recorded narration only. No speech generation, credentials or paid requests in the browser. */
(function(root){
  'use strict';
  function create({onStatus=()=>{}}={}){
    let context=null,element=null,source=null,closed=false,sequence=0,resuming=null;
    const cache=new Map(),controller=new AbortController();
    const Context=root.AudioContext||root.webkitAudioContext;
    try{if(Context)context=new Context();}catch(_){}
    if(!context&&root.Audio)element=new root.Audio();
    const status=value=>{if(!closed)onStatus(value);};
    function entry(id){
      const clip=root.VammoIagoVoice?.clips[id];
      if(!clip||!/^assets\/audio\/iago-training\/[a-z0-9-]+\.mp3$/.test(clip.src))throw new Error('Narration unavailable');
      return clip;
    }
    function unlock(){
      if(closed||!context||context.state==='running')return;
      try{resuming=Promise.resolve(context.resume()).catch(()=>{});}catch(_){resuming=Promise.resolve();}
    }
    function load(id){
      if(cache.has(id))return cache.get(id);
      const promise=(async()=>{
        const clip=entry(id),response=await fetch(clip.src,{signal:controller.signal});
        if(!response.ok)throw new Error('Narration unavailable');
        return context.decodeAudioData(await response.arrayBuffer());
      })();
      cache.set(id,promise);
      while(cache.size>3)cache.delete(cache.keys().next().value);
      promise.catch(()=>{if(cache.get(id)===promise)cache.delete(id);});
      return promise;
    }
    function stop(){
      sequence++;
      if(source){source.onended=null;try{source.stop();}catch(_){}source.disconnect();source=null;}
      if(element){element.onended=null;element.onerror=null;element.pause();element.removeAttribute('src');element.load();}
    }
    function prepare(id){
      if(closed)return;unlock();
      if(context)load(id).catch(()=>{});
    }
    async function play(id){
      if(closed)return;stop();const current=sequence;status('loading');
      try{
        const clip=entry(id);unlock();
        if(context){
          const buffer=await load(id);await resuming;
          if(closed||current!==sequence)return;
          if(context.state!=='running'){status('blocked');return;}
          const node=context.createBufferSource();node.buffer=buffer;node.connect(context.destination);source=node;
          node.onended=()=>{if(!closed&&current===sequence&&source===node){source=null;node.disconnect();status('ended');}};
          node.start();status('playing');
        }else if(element){
          element.src=clip.src;element.onended=()=>{if(current===sequence)status('ended');};
          element.onerror=()=>{if(current===sequence)status('error');};
          await element.play();if(!closed&&current===sequence)status('playing');
        }else status('unavailable');
      }catch(error){if(!closed&&current===sequence)status(error.name==='NotAllowedError'?'blocked':'error');}
    }
    function close(){
      if(closed)return;stop();closed=true;controller.abort();cache.clear();
      if(context)try{Promise.resolve(context.close()).catch(()=>{});}catch(_){}
    }
    return {unlock,prepare,play,stop,close};
  }
  root.VammoIagoAudio={create};
})(window);
