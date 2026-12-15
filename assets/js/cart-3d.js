/* One lazy, event-driven WebGL scene for the active base. Positions are illustrative. */
(function () {
  const $=id=>document.getElementById(id);
  const state={data:{all:[],visible:[],mode:'compact'},active:false,engine:null,loading:null,failed:false};
  function fallback(){state.failed=true;state.engine?.active(false);delete $('cart-panorama-stage').dataset.ready;$('cart-3d-notice').hidden=false;$('cart-panorama-status').hidden=true;if(window.VammoCarts?.view()==='map')VammoCarts.setView('compact',false)}
  async function ensure(force=false){
    if(state.engine)return true;if(state.loading)return state.loading;
    if(state.failed){if(state.data.mode==='map')fallback();return false}
    if(!force&&(!state.active||state.data.mode!=='map'||!state.data.visible.length))return false;
    state.loading=(async()=>{try{const T=await import('../vendor/three/three.module.min.js');state.engine=build(T);state.engine.data(state.data);state.engine.active(state.active);$('cart-3d-notice').hidden=true;return true}catch(_){fallback();return false}finally{state.loading=null}})();return state.loading;
  }
  function update(data){if(data)state.data=data;state.engine?.data(state.data);if(state.active&&state.data.mode==='map')ensure()}
  function visibility(active){state.active=active;state.engine?.active(active);if(active)ensure()}
  async function retry(){state.engine?.dispose();state.engine=null;state.failed=false;state.loading=null;const canvas=$('cart-fleet-canvas');canvas.replaceWith(canvas.cloneNode(false));delete $('cart-panorama-stage').dataset.ready;return ensure(true)}
  function build(T){
    const stage=$('cart-panorama-stage'),canvas=$('cart-fleet-canvas');
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0xe6edf1);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-20,20,16,-16,.1,150),group=new T.Group();scene.add(group);
    scene.add(new T.HemisphereLight(0xffffff,0x7b8e9d,3));const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(-10,25,15);scene.add(sun);
    const box=new T.BoxGeometry(1,1,1),wheel=new T.CylinderGeometry(1,1,1,10),disc=new T.CircleGeometry(1,18),dummy=new T.Object3D();
    const mats={blue:new T.MeshStandardMaterial({color:0x2c6089,roughness:.55,metalness:.2}),white:new T.MeshStandardMaterial({color:0xe5e7e7,roughness:.6}),rubber:new T.MeshStandardMaterial({color:0x354047,roughness:.8}),handle:new T.MeshStandardMaterial({color:0x263a49,roughness:.7}),returned:new T.MeshBasicMaterial({color:0x478e7c}),used:new T.MeshBasicMaterial({color:0x6d97b7}),attention:new T.MeshBasicMaterial({color:0xbf615b}),unknown:new T.MeshBasicMaterial({color:0x97a7b1}),lane:new T.MeshBasicMaterial({color:0xcbd7df}),shadow:new T.MeshBasicMaterial({color:0x607c8e,transparent:true,opacity:.14,depthWrite:false}),selected:new T.MeshBasicMaterial({color:0x2b729f})};
    const selectedOutline=new T.Group();for(const [x,z,w,d]of [[0,-.82,2.1,.045],[0,.82,2.1,.045],[-1.03,0,.045,1.66],[1.03,0,.045,1.66]]){const part=new T.Mesh(box,mats.selected);part.position.set(x,.055,z);part.scale.set(w,.02,d);selectedOutline.add(part)}scene.add(selectedOutline);
    let data=state.data,geometryKey='',base='',cols=8,rows=5,angle=.24,zoom=1,frame=0,frames=0,enabled=false,intersecting=true,disposed=false,drawCalls=0,triangles=0,rendered=0,bufferWidth=0,bufferHeight=0;
    const positions=new Map(),raycaster=new T.Raycaster(),pointer=new T.Vector2();
    function invalidate(){if(!frame&&enabled&&!disposed&&!document.hidden&&intersecting&&data.mode==='map')frame=requestAnimationFrame(render)}
    function rebuild(){
      while(group.children.length){const child=group.children[0];group.remove(child);child.dispose?.()}
      positions.clear();const n=data.all.length;cols=stage.clientWidth<520?Math.max(1,Math.min(n,5)):n<=4?Math.max(n,1):n<=8?4:n<=24?6:n<=48?8:10;rows=Math.max(1,Math.ceil(n/cols));const shown=new Set(data.visible),parts={};
      function add(key,name,x,y,z,w,h,d,geo=box,rx=0){if(!parts[key])parts[key]={geo,list:[]};parts[key].list.push({name,values:[x,y,z,w,h,d,rx]})}
      data.all.forEach((cart,i)=>{
        const x=(i%cols-(cols-1)/2)*3.4,z=(Math.floor(i/cols)-(rows-1)/2)*4.2;positions.set(cart.name,new T.Vector3(x,0,z));if(!shown.has(cart.name))return;
        const name=cart.name;
        // Two light drawers, blue trays, open lower frame and four casters.
        for(const dx of [-.76,.76])for(const dz of [-.5,.5])add('blue',name,x+dx,1.52,z+dz,.08,2.35,.08);
        for(const y of [.4,1.18,2.65]){add('blue',name,x,y,z,1.6,.06,1.1);for(const dz of [-.53,.53])add('blue',name,x,y+.07,z+dz,1.6,.14,.04)}
        for(const dx of [-.75,.75])add('blue',name,x+dx,2.17,z,.04,.85,1.04);add('blue',name,x,2.17,z-.52,1.5,.85,.04);
        for(const y of [1.96,2.38]){add('white',name,x,y,z+.54,1.45,.35,.04);add('white',name,x,y+.12,z+.6,1.39,.045,.1)}
        add('handle',name,x+.91,2.56,z,.08,.08,1.1);
        for(const dx of [-.65,.65])for(const dz of [-.43,.43])add('rubber',name,x+dx,.21,z+dz,.19,.1,.19,wheel,Math.PI/2);
        add(cart.nc?'attention':cart.status==='logado'?'used':cart.status==='deslogado'?'returned':'unknown',name,x,.06,z+.87,1.76,.035,.2);
        add('shadow','',x,.015,z,1.15,.72,1,disc,-Math.PI/2);
      });
      for(let row=0;row<=rows;row++)add('lane','',0,-.01,(row-rows/2)*4.2,cols*3.4+.8,.02,.03);
      Object.entries(parts).forEach(([key,part])=>{const mesh=new T.InstancedMesh(part.geo,mats[key],part.list.length);mesh.userData.carts=part.list.map(p=>p.name);part.list.forEach(({values:[x,y,z,w,h,d,rx]},i)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,0,0);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh)});
      rendered=data.visible.length;
    }
    function fit(w,h){
      camera.position.set(Math.sin(angle)*46,48,Math.cos(angle)*36);camera.lookAt(0,1.1,0);camera.updateMatrixWorld();
      const extents={xMin:Infinity,xMax:-Infinity,yMin:Infinity,yMax:-Infinity};
      for(const x of [-cols*3.4/2,cols*3.4/2])for(const z of [-rows*4.2/2,rows*4.2/2])for(const y of [0,3]){const p=new T.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);extents.xMin=Math.min(extents.xMin,p.x);extents.xMax=Math.max(extents.xMax,p.x);extents.yMin=Math.min(extents.yMin,p.y);extents.yMax=Math.max(extents.yMax,p.y)}
      const aspect=w/h,height=Math.max(13,(extents.xMax-extents.xMin+3.5)/aspect,extents.yMax-extents.yMin+3.2),center=(extents.yMax+extents.yMin)/2;
      camera.left=-height*aspect/2;camera.right=height*aspect/2;camera.top=center+height/2;camera.bottom=center-height/2;camera.zoom=zoom;camera.updateProjectionMatrix();
    }
    function render(){
      frame=0;if(!enabled||disposed||document.hidden||!intersecting||data.mode!=='map')return;
      const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
      const key=JSON.stringify([data.all,data.visible,data.base,w<520]);if(key!==geometryKey){geometryKey=key;rebuild()}
      if(bufferWidth!==w||bufferHeight!==h){renderer.setSize(w,h,false);bufferWidth=w;bufferHeight=h}fit(w,h);
      const position=positions.get(data.selected);selectedOutline.visible=!!position&&data.visible.includes(data.selected);if(position)selectedOutline.position.copy(position);
      renderer.render(scene,camera);frames++;drawCalls=renderer.info.render.calls;triangles=renderer.info.render.triangles;
      $('cart-panorama-labels').querySelectorAll('[data-cart]').forEach(node=>{const p=positions.get(node.dataset.cart)?.clone();if(!p){node.hidden=true;return}p.y=-.1;p.z+=1.15;p.project(camera);node.style.left=((p.x+1)*w/2)+'px';node.style.top=((-p.y+1)*h/2)+'px';node.hidden=Math.abs(p.x)>1||Math.abs(p.y)>1});
      $('cart-panorama-status').hidden=true;stage.dataset.ready='true';
    }
    function active(value){enabled=value&&!state.failed;if(!enabled&&frame){cancelAnimationFrame(frame);frame=0}if(enabled)invalidate()}
    function setData(value){data=value;if(base!==data.base){base=data.base;angle=.24;zoom=1}if(data.mode!=='map'&&frame){cancelAnimationFrame(frame);frame=0}invalidate()}
    function move(action){if(action==='left')angle=Math.max(-.45,angle-.12);if(action==='right')angle=Math.min(.45,angle+.12);if(action==='in')zoom=Math.min(1.7,zoom+.12);if(action==='out')zoom=Math.max(.7,zoom-.12);if(action==='reset'){zoom=1;angle=.24}invalidate()}
    let down=null;function pointerDown(event){down={x:event.clientX,y:event.clientY}}
    function pointerUp(event){if(!down||Math.hypot(event.clientX-down.x,event.clientY-down.y)>6){down=null;return}down=null;const rect=canvas.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(group.children,false).find(hit=>hit.object.userData.carts?.[hit.instanceId]);if(hit)VammoCarts.select(hit.object.userData.carts[hit.instanceId])}
    const resize=new ResizeObserver(invalidate);resize.observe(stage);const intersection=new IntersectionObserver(entries=>{intersecting=entries[0].isIntersecting;if(intersecting)invalidate()});intersection.observe(stage);
    const onVisibility=()=>{if(document.hidden&&frame){cancelAnimationFrame(frame);frame=0}else invalidate()};
    const lost=event=>{event.preventDefault();fallback()};
    canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointerup',pointerUp);document.addEventListener('visibilitychange',onVisibility);
    function dispose(){disposed=true;if(frame)cancelAnimationFrame(frame);frame=0;resize.disconnect();intersection.disconnect();canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointerup',pointerUp);document.removeEventListener('visibilitychange',onVisibility);group.children.forEach(child=>child.dispose?.());[box,wheel,disc].forEach(g=>g.dispose());Object.values(mats).forEach(m=>m.dispose());renderer.dispose()}
    return {data:setData,active,move,dispose,stats:()=>({views:data.all.length,rendered,drawCalls,triangles,frames,frameScheduled:!!frame,enabled:enabled&&data.mode==='map'&&!state.failed,base:data.base,selected:data.selected,positions:[...positions].map(([name,p])=>({name,x:p.x,z:p.z}))})};
  }
  document.addEventListener('click',event=>{const button=event.target.closest('[data-cart-camera]');if(button)state.engine?.move(button.dataset.cartCamera)});
  window.addEventListener('pagehide',event=>{if(event.persisted)state.engine?.active(false);else state.engine?.dispose()});window.addEventListener('pageshow',()=>state.engine?.active(state.active));
  window.VammoCart3D={update,visibility,retry,stats:()=>state.engine?.stats()||{loading:!!state.loading,failed:state.failed,enabled:false,rendered:0}};
})();
