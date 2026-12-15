/* A framing aid only. No tool positions are inferred; the guide is never drawn
 * into the evidence canvas. A per-profile 5S template needs an approved layout. */
(function(){
  const video=document.getElementById('cam-video'),guide=document.getElementById('cam-photo-guide'),hint=document.getElementById('cam-guide-hint'),toggle=document.getElementById('cam-guide-toggle');
  let enabled=true;try{enabled=localStorage.getItem('vammo_camera_guide')!=='off'}catch(_){}
  function layout(){const box=video.parentElement;if(!video.videoWidth||!box.clientWidth)return;const scale=Math.min(box.clientWidth/video.videoWidth,box.clientHeight/video.videoHeight),w=video.videoWidth*scale,h=video.videoHeight*scale;Object.assign(guide.style,{width:w+'px',height:h+'px',left:(box.clientWidth-w)/2+'px',top:(box.clientHeight-h)/2+'px'})}
  function render(){guide.toggleAttribute('hidden',!enabled);hint.hidden=!enabled;toggle.setAttribute('aria-pressed',String(enabled));toggle.textContent='Guia de foto: '+(enabled?'ligada':'desligada');layout()}
  toggle.onclick=()=>{enabled=!enabled;try{localStorage.setItem('vammo_camera_guide',enabled?'on':'off')}catch(_){}render()};
  const original=window.abrirCamApp;window.abrirCamApp=function(slot,event){hint.textContent=slot==='elv'?'Enquadre toda a área do elevador. Deixe os itens visíveis.':'Enquadre toda a gaveta, de frente. Evite cobrir as ferramentas.';render();return original(slot,event)};
  video.addEventListener('loadedmetadata',layout);video.addEventListener('resize',layout);new ResizeObserver(layout).observe(video.parentElement);render();
})();
