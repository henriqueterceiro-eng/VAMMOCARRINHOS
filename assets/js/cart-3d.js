/* Every card gets a live 3D view. One lazy renderer shares the model across
 * visible cards, with independent rotation/drawers and a static fallback. */
(function () {
  const state = { engine:null, loading:null, visible:false, failed:false };
  function update() { state.engine?.bind(); if (state.visible) ensure(); }
  function visibility(visible) { state.visible=visible; state.engine?.active(visible&&!state.failed); if(visible)ensure(); }
  async function ensure() {
    if(state.engine||state.loading||state.failed||!document.querySelector('.cart-model-preview'))return state.loading;
    state.loading=(async()=>{
      try { const T=await import('../vendor/three/three.module.min.js'); state.engine=build(T);state.engine.bind();state.engine.active(state.visible); }
      catch (_) { state.failed=true;document.querySelectorAll('.cart-model-preview').forEach(node=>delete node.dataset.live); }
      finally {state.loading=null;}
    })();return state.loading;
  }
  function build(T) {
    const canvas=document.createElement('canvas');canvas.id='cart-fleet-canvas';canvas.className='cart-fleet-canvas';canvas.setAttribute('aria-hidden','true');document.body.appendChild(canvas);
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));renderer.setClearColor(0x000000,0);renderer.autoClear=false;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
    const scene = new T.Scene(), cart = new T.Group(); scene.add(cart);
    const camera = new T.OrthographicCamera(-2,2,1.7,-1.7,.1,40); camera.position.set(4.4,3.9,6.5); camera.lookAt(0,1.38,0);
    scene.add(new T.HemisphereLight(0xe9f5ff,0x778c9a,3.0));
    const key = new T.DirectionalLight(0xffffff,3.0); key.position.set(-3,7,5); scene.add(key);
    const fill = new T.DirectionalLight(0xc5e6ff,1.5); fill.position.set(5,3,-3); scene.add(fill);
    const materials = {
      blue:new T.MeshStandardMaterial({color:0x2b5d85,metalness:.35,roughness:.38}),
      tray:new T.MeshStandardMaterial({color:0x3b7096,metalness:.25,roughness:.48}),
      white:new T.MeshStandardMaterial({color:0xe8e5dc,metalness:.12,roughness:.42}),
      steel:new T.MeshStandardMaterial({color:0xbcc4c5,metalness:.55,roughness:.28}),
      rubber:new T.MeshStandardMaterial({color:0x252d31,metalness:.02,roughness:.76}),
      inside:new T.MeshStandardMaterial({color:0x173b51,metalness:.15,roughness:.65})
    };
    const boxGeometry = new T.BoxGeometry(1,1,1), cylinder = new T.CylinderGeometry(1,1,1,28), batches = new Map(), dummy = new T.Object3D();
    function staticBox(material, x,y,z,w,h,d) { if (!batches.has(material)) batches.set(material,[]); batches.get(material).push([x,y,z,w,h,d]); }
    function meshBox(parent,material,x,y,z,w,h,d) { const mesh = new T.Mesh(boxGeometry,materials[material]); mesh.position.set(x,y,z); mesh.scale.set(w,h,d); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh; }
    // Four uprights and three open trays match the supplied two-drawer cart.
    for (const x of [-.78,.78]) for (const z of [-.5,.5]) staticBox('blue',x,1.47,z,.085,2.35,.085);
    for (const y of [.40,1.16,2.58]) {
      staticBox('tray',0,y,0,1.57,.035,1.03);
      for (const z of [-.5,.5]) staticBox('blue',0,y+.06,z,1.64,.13,.035);
      for (const x of [-.78,.78]) staticBox('blue',x,y+.06,0,.035,.13,1.03);
    }
    // Sheet metal housing around the two drawers, with an open lower section.
    staticBox('blue',0,2.15,-.49,1.53,.84,.04);
    for (const x of [-.75,.75]) staticBox('blue',x,2.15,0,.035,.84,1.0);
    staticBox('blue',0,1.73,0,1.54,.035,1.01);
    staticBox('blue',0,2.14,.5,1.5,.035,.04);
    staticBox('blue',0,2.55,.5,1.5,.035,.04);
    // Side push handle, fasteners and hooks.
    for (const z of [-.36,.36]) staticBox('steel',.84,2.48,z,.12,.07,.07);
    const handle = new T.Mesh(cylinder,materials.rubber); handle.rotation.x=Math.PI/2; handle.position.set(.93,2.48,0); handle.scale.set(.045,.81,.045); cart.add(handle); handle.castShadow=true;
    for (let i=0;i<3;i++) { const z=-.28+i*.25; staticBox('blue',.798,2.26,z,.025,.035,.10); staticBox('blue',.83,2.23,z+.04,.08,.035,.025); }
    // Instanced stationary parts keep the single model inexpensive to draw.
    batches.forEach((parts,material)=>{ const mesh=new T.InstancedMesh(boxGeometry,materials[material],parts.length); parts.forEach(([x,y,z,w,h,d],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)}); mesh.castShadow=true;mesh.receiveShadow=true;cart.add(mesh); });
    const drawers = [];
    for (const y of [2.36,1.95]) {
      const group = new T.Group(); group.position.set(0,y,0); cart.add(group);
      meshBox(group,'inside',0,-.135,0,1.40,.025,.88);
      meshBox(group,'white',0,0,.535,1.45,.345,.035);
      meshBox(group,'white',0,.14,.566,1.40,.045,.075);
      meshBox(group,'inside',0,-.01,-.43,1.40,.25,.025);
      for(const x of [-.69,.69]) meshBox(group,'inside',x,-.01,.01,.025,.25,.90);
      // Lip is a folded strip, like the full-width pull on the photographed cart.
      const lip = meshBox(group,'white',0,.125,.59,1.37,.025,.075); lip.rotation.x=-.24;
      drawers.push({group,target:0});
    }
    // Four swivel casters: dark tire, metal hub and sheet-metal fork.
    const wheels = new T.Group(); cart.add(wheels);
    for (const x of [-.70,.70]) for (const z of [-.43,.43]) {
      const caster=new T.Group();caster.position.set(x,.14,z);caster.rotation.y=(x*z>0?.34:-.25);wheels.add(caster);
      const tire = new T.Mesh(cylinder,materials.rubber); tire.rotation.z=Math.PI/2;tire.scale.set(.125,.075,.125);caster.add(tire);tire.castShadow=true;
      const hub = new T.Mesh(cylinder,materials.steel);hub.rotation.z=Math.PI/2;hub.scale.set(.067,.08,.067);caster.add(hub);
      for(const side of [-1,1])meshBox(caster,'steel',side*.06,.11,0,.022,.20,.085);
      meshBox(caster,'steel',0,.23,0,.17,.035,.17);
    }
    const casterParts=new Map();
    wheels.updateWorldMatrix(true,true);
    wheels.traverse(object=>{if(!object.isMesh)return;const id=object.geometry.uuid+'|'+object.material.uuid;if(!casterParts.has(id))casterParts.set(id,{geometry:object.geometry,material:object.material,transforms:[]});casterParts.get(id).transforms.push(object.matrixWorld.clone())});
    cart.remove(wheels);
    casterParts.forEach(parts=>{const mesh=new T.InstancedMesh(parts.geometry,parts.material,parts.transforms.length);parts.transforms.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));cart.add(mesh)});
    const badgeCanvas=document.createElement('canvas');badgeCanvas.width=512;badgeCanvas.height=200;
    const texture=new T.CanvasTexture(badgeCanvas);texture.colorSpace=T.SRGBColorSpace;
    const badge = new T.Mesh(new T.PlaneGeometry(.39,.15),new T.MeshBasicMaterial({map:texture}));badge.position.set(-.42,.015,.557);drawers[0].group.add(badge);
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=256;shadowCanvas.height=256;
    const shadowContext=shadowCanvas.getContext('2d'),gradient=shadowContext.createRadialGradient(128,128,25,128,128,125);gradient.addColorStop(0,'rgba(20,48,66,.35)');gradient.addColorStop(.5,'rgba(20,48,66,.14)');gradient.addColorStop(1,'rgba(20,48,66,0)');shadowContext.fillStyle=gradient;shadowContext.fillRect(0,0,256,256);
    const shadowTexture=new T.CanvasTexture(shadowCanvas);
    const floor = new T.Mesh(new T.PlaneGeometry(3.4,2.1),new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,opacity:.7}));floor.rotation.x=-Math.PI/2;floor.position.y=.007;scene.add(floor);

    const memory=new Map();let nodes=[],frame=0,enabled=false,disposed=false,pointer=null,rendered=0,drawCalls=0,triangles=0;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    function view(name){if(!memory.has(name))memory.set(name,{name,yaw:-.15,targetYaw:-.15,pitch:0,drawers:[0,0],open:false,suppressUntil:0});return memory.get(name)}
    function request(){if(!frame&&enabled&&!document.hidden&&!state.failed)frame=requestAnimationFrame(draw)}
    function draw(){
      frame=0;if(disposed||!enabled||document.hidden||state.failed)return;
      const width=innerWidth,height=innerHeight;let moving=false;rendered=0;drawCalls=0;triangles=0;
      renderer.setScissorTest(false);renderer.setViewport(0,0,width,height);renderer.clear(true,true,true);renderer.setScissorTest(true);
      for(const node of nodes){
        const rect=node.getBoundingClientRect();if(rect.width<1||rect.height<1||rect.bottom<=0||rect.top>=height||rect.right<=0||rect.left>=width)continue;
        const item=view(node.dataset.cart),delta=item.targetYaw-item.yaw;
        if(Math.abs(delta)>.001){item.yaw=reduced.matches?item.targetYaw:item.yaw+delta*.24;moving=true}
        for(let i=0;i<2;i++){const target=item.open?(i ? .48 : .66):0,gap=target-item.drawers[i];if(Math.abs(gap)>.001){item.drawers[i]=reduced.matches?target:item.drawers[i]+gap*.24;moving=true}drawers[i].group.position.z=item.drawers[i]}
        cart.rotation.set(item.pitch,item.yaw,0);
        const half=1.73;camera.left=-half*rect.width/rect.height;camera.right=-camera.left;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
        const left=Math.max(0,rect.left),right=Math.min(width,rect.right),top=Math.max(0,rect.top),bottom=Math.min(height,rect.bottom);
        renderer.setViewport(rect.left,height-rect.bottom,rect.width,rect.height);renderer.setScissor(left,height-bottom,right-left,bottom-top);renderer.clearDepth();renderer.render(scene,camera);
        drawCalls+=renderer.info.render.calls;triangles+=renderer.info.render.triangles;rendered++;if(node.dataset.live!=='true')node.dataset.live='true';
      }
      renderer.setScissorTest(false);if(moving)request();
    }
    function resize(){if(disposed)return;renderer.setSize(innerWidth,innerHeight,false);request()}
    function bind(){nodes=Array.from(document.querySelectorAll('.cart-model-preview'));nodes.forEach(node=>node.setAttribute('aria-pressed',String(view(node.dataset.cart).open)));request()}
    function active(value){enabled=value;canvas.hidden=!value;if(!value){if(frame)cancelAnimationFrame(frame);frame=0}else{resize();request()}}
    function toggle(name){const item=view(name);if(Date.now()<item.suppressUntil)return;item.open=!item.open;const node=nodes.find(node=>node.dataset.cart===name);node?.setAttribute('aria-pressed',String(item.open));request()}
    function rotate(name,amount){view(name).targetYaw+=amount;request()}
    function reset(name){const item=view(name);item.targetYaw=-.15;item.pitch=0;item.open=false;nodes.find(node=>node.dataset.cart===name)?.setAttribute('aria-pressed','false');request()}
    function modelTarget(event){return event.target.closest?.('.cart-model-preview')}
    document.addEventListener('pointerdown',event=>{const node=modelTarget(event);if(!node)return;pointer={node,id:event.pointerId,x:event.clientX,startX:event.clientX};if(event.pointerType==='mouse')node.setPointerCapture(event.pointerId)});
    document.addEventListener('pointermove',event=>{if(!pointer||pointer.id!==event.pointerId)return;const dx=event.clientX-pointer.x;if(Math.abs(event.clientX-pointer.startX)>5){view(pointer.node.dataset.cart).targetYaw+=dx*.014;view(pointer.node.dataset.cart).suppressUntil=Date.now()+300;pointer.x=event.clientX;request()}});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,()=>pointer=null);
    document.addEventListener('keydown',event=>{const node=modelTarget(event);if(!node)return;if(['ArrowLeft','ArrowRight','Home'].includes(event.key)){event.preventDefault();if(event.key==='Home')reset(node.dataset.cart);else rotate(node.dataset.cart,event.key==='ArrowLeft'?-.35:.35)}});
    const onScroll=()=>request();document.addEventListener('scroll',onScroll,true);window.addEventListener('resize',resize);
    const observer=new ResizeObserver(request);observer.observe(document.getElementById('cart-base-sections'));
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();state.failed=true;active(false);nodes.forEach(node=>delete node.dataset.live)});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)request();else if(frame){cancelAnimationFrame(frame);frame=0}});
    function dispose(){disposed=true;active(false);observer.disconnect();document.removeEventListener('scroll',onScroll,true);window.removeEventListener('resize',resize);const geometries=new Set(),mats=new Set();scene.traverse(object=>{if(object.geometry)geometries.add(object.geometry);if(object.material)mats.add(object.material)});geometries.forEach(geometry=>geometry.dispose());mats.forEach(material=>material.dispose());texture.dispose();shadowTexture.dispose();renderer.dispose();canvas.remove()}
    window.addEventListener('pagehide',event=>{if(event.persisted)active(false);else dispose()});window.addEventListener('pageshow',()=>{if(!disposed)active(state.visible&&!state.failed)});
    const ctx=badgeCanvas.getContext('2d');ctx.fillStyle='#e8e5dc';ctx.fillRect(0,0,512,200);ctx.fillStyle='#245375';ctx.font='700 76px sans-serif';ctx.fillText('vammo',15,120);texture.needsUpdate=true;
    resize();return{bind,active,toggle,stats:()=>({views:nodes.length,rendered,drawCalls,triangles,frameScheduled:!!frame,enabled,items:[...memory.values()].map(item=>({name:item.name,yaw:item.yaw,drawers:item.drawers,open:item.open}))})};
  }
  window.VammoCart3D={update,visibility,select:name=>state.engine?.toggle(name),stats:()=>state.engine?.stats()||{loading:!!state.loading,failed:state.failed}};
})();
