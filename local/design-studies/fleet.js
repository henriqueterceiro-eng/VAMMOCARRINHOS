// Isolated design study. Every person, fault and position below is fictitious.
const $=id=>document.getElementById(id);
const names=['Pedro','Ana','Lucas','Júlia','Bruno','Carla','Diego','Elisa'];
let count=40,selected=3,mode=innerWidth<800?'compact':'map',engine=null,loading=null;
const carts=()=>Array.from({length:count},(_,i)=>{const n=i+1,fault=n===3||n%9===0,used=n%3!==0;return {n,id:'MC '+String(n).padStart(2,'0'),used,fault,person:names[i%names.length],issues:n===3?['Alicate de corte em falta']:fault?[n%2?'Foto do checkout incompleta':'Combinada 10 mm com avaria']:[]}});
const visible=()=>carts().filter(c=>(!$('study-attention').checked||c.fault)&&(!$('study-search').value||[c.id,c.person].join(' ').toLowerCase().includes($('study-search').value.trim().toLowerCase())));
function render(){
  const shown=visible();$('study-total').textContent=count+' carrinhos';$('study-visible').textContent=shown.length+' visíveis';$('study-empty').hidden=shown.length>0;
  $('study-map').setAttribute('aria-pressed',mode==='map');$('study-compact').setAttribute('aria-pressed',mode==='compact');$('study-scene').hidden=mode!=='map';$('study-grid').hidden=mode!=='compact';
  $('study-explainer').textContent=mode==='map'?'A · Uma cena para toda a base. Posições ilustrativas; os detalhes aparecem ao selecionar.':'B · Identificações, situação e pendências em pouco espaço. Mais rápido para localizar uma unidade e usar no celular.';
  $('study-grid').innerHTML=shown.map(c=>'<button class="study-cell" data-cart="'+c.n+'" data-selected="'+(selected===c.n)+'" data-status="'+(c.used?'used':'free')+'" data-fault="'+c.fault+'" aria-label="'+c.id+', '+(c.used?'em uso':'disponível')+(c.fault?', com pendência':'')+'"><strong>'+c.id+'</strong><span><i></i>'+(c.used?'Em uso':'Disponível')+'</span>'+(c.fault?'<small>1 pendência</small>':'')+'</button>').join('');
  $('study-labels').innerHTML=shown.map(c=>'<button class="study-pin" data-cart="'+c.n+'" data-selected="'+(selected===c.n)+'" data-fault="'+c.fault+'" aria-label="'+c.id+', '+(c.used?'em uso':'disponível')+(c.fault?', com pendência':'')+'">'+c.id+(c.fault?'<b>!</b>':'')+'</button>').join('');
  renderDetail();if(mode==='map')ensure().then(()=>engine?.render());
}
function renderDetail(){const c=carts().find(c=>c.n===selected)||carts()[0];selected=c.n;$('study-detail').innerHTML='<h2>'+c.id+'</h2><p class="study-selected-sub">Carrinho selecionado · Mooca</p><span class="study-state">'+(c.used?'Em uso':'Disponível')+'</span><dl><dt>'+(c.used?'Com quem está':'Último responsável')+'</dt><dd>'+c.person+' · pessoa fictícia</dd><dt>Último registro</dt><dd>Hoje, '+(c.used?'07:12 · retirada':'11:35 · devolução')+'</dd><dt>Celular do responsável</dt><dd>'+(c.n===3?'Sem comunicação há 2 dias':'Comunicação recente · 76%')+'</dd></dl><h3>Pendências deste carrinho</h3>'+(c.issues.length?c.issues.map(i=>'<div class="study-problem">'+i+'</div>').join(''):'<p class="study-ok">Sem pendências neste exemplo.</p>')+'<button id="study-investigate">Investigar '+c.id+'</button><p class="study-small">O detalhe muda com sua seleção. Neste estudo, os dados e os horários são apenas exemplos.</p>';$('study-investigate').onclick=()=>investigate(c);}
function investigate(c){$('study-investigation-content').innerHTML='<p>Prévia com dados fictícios</p><h2>Investigação do '+c.id+'</h2>'+(c.issues.length?'<p><strong>'+c.issues[0]+'</strong></p><p>O fluxo parte desta pendência e reúne somente os registros, fotos e ferramentas do '+c.id+'.</p><p>'+(c.n===3?'Exemplo de resultado: última presença visível → primeiro sinal de ausência, com fotos comparadas e lacunas indicadas.':'A investigação deve conferir o registro da avaria ou da foto incompleta. Uma avaria não determina uma data de perda.')+'</p>':'<p>Nenhuma pendência neste exemplo. O sistema deve mostrar a cobertura do histórico sem inventar uma perda.</p>')+'<p>Para testar o fluxo funcional com evidências simuladas, abra o gestor da demo e clique em Investigar no MC 03.</p>';$('study-investigation').showModal()}
document.addEventListener('click',e=>{const cart=e.target.closest('[data-cart]');if(cart){selected=Number(cart.dataset.cart);render()}const camera=e.target.closest('[data-camera]');if(camera)engine?.move(camera.dataset.camera)});
$('study-close').onclick=()=>$('study-investigation').close();$('study-count').onchange=()=>{count=Number($('study-count').value);engine?.rebuild();render()};$('study-search').oninput=render;$('study-attention').onchange=render;$('study-map').onclick=()=>{mode='map';render()};$('study-compact').onclick=()=>{mode='compact';render()};
async function ensure(){if(engine)return;if(loading)return loading;loading=(async()=>{try{const T=await import('./assets/vendor/three/three.module.min.js');engine=build(T);engine.render()}catch(e){$('study-webgl').hidden=false;$('study-labels').replaceChildren();console.warn('Panorama indisponível; painel compacto disponível.')}})();return loading}
function build(T){
  const canvas=$('study-canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0xe6edf1);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-20,20,16,-16,.1,150),group=new T.Group();scene.add(group);scene.add(new T.HemisphereLight(0xffffff,0x7b8e9d,3));const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(-10,25,15);scene.add(sun);
  const box=new T.BoxGeometry(1,1,1),wheel=new T.CylinderGeometry(1,1,1,10),dummy=new T.Object3D(),positions=new Map();let angle=.24,zoom=1;
  const mats={blue:new T.MeshStandardMaterial({color:0x2c6089,roughness:.55,metalness:.2}),white:new T.MeshStandardMaterial({color:0xe5e7e7,roughness:.6}),rubber:new T.MeshStandardMaterial({color:0x354047,roughness:.8}),handle:new T.MeshStandardMaterial({color:0x263a49,roughness:.7}),green:new T.MeshBasicMaterial({color:0x478e7c}),used:new T.MeshBasicMaterial({color:0x6d97b7}),red:new T.MeshBasicMaterial({color:0xbf615b})};
  let visibleKey='';
  function rebuild(){while(group.children.length){const child=group.children[0];group.remove(child);child.dispose?.();if(child.userData.floor)child.material.dispose()}positions.clear();const cols=count===60?10:8,rows=Math.ceil(count/cols),parts={},shown=new Set(visible().map(c=>c.n));visibleKey=[...shown].join(',');
    function add(key,x,y,z,w,h,d,geo=box,rx=0,rz=0){if(!parts[key])parts[key]={geo,list:[]};parts[key].list.push([x,y,z,w,h,d,rx,rz])}
    carts().forEach((c,i)=>{const x=(i%cols-(cols-1)/2)*3.4,z=(Math.floor(i/cols)-(rows-1)/2)*4.2;positions.set(c.n,new T.Vector3(x,0,z));if(!shown.has(c.n))return;
      // A compact version of the supplied blue steel cart: two light drawers,
      // three trays, an open lower frame and four casters.
      for(const dx of [-.76,.76])for(const dz of [-.5,.5])add('blue',x+dx,1.52,z+dz,.08,2.35,.08);
      for(const y of [.4,1.18,2.65]){add('blue',x,y,z,1.6,.06,1.1);for(const dz of [-.53,.53])add('blue',x,y+.07,z+dz,1.6,.14,.04)}
      for(const dx of [-.75,.75])add('blue',x+dx,2.17,z,.04,.85,1.04);add('blue',x,2.17,z-.52,1.5,.85,.04);
      for(const y of [1.96,2.38]){add('white',x,y,z+.54,1.45,.35,.04);add('white',x,y+.12,z+.6,1.39,.045,.1)}
      add('handle',x+.91,2.56,z,.08,.08,1.1);
      for(const dx of [-.65,.65])for(const dz of [-.43,.43])add('rubber',x+dx,.21,z+dz,.19,.1,.19,wheel,Math.PI/2,0);
      add(c.fault?'red':c.used?'used':'green',x,.035,z+.87,1.76,.035,.2);
    });
    Object.entries(parts).forEach(([key,part])=>{const mesh=new T.InstancedMesh(part.geo,mats[key],part.list.length);part.list.forEach(([x,y,z,w,h,d,rx,rz],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,0,rz);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});group.add(mesh)});
    for(let row=0;row<=rows;row++){const lane=new T.Mesh(box,new T.MeshBasicMaterial({color:0xcbd7df}));lane.userData.floor=true;lane.position.set(0,-.015,(row-rows/2)*4.2);lane.scale.set(cols*3.4+.8,.02,.03);group.add(lane)}
  }
  function render(){if(mode!=='map')return;if(visibleKey!==visible().map(c=>c.n).join(','))rebuild();const el=$('study-scene'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);const cols=count===60?10:8,rows=Math.ceil(count/cols),aspect=w/h,span=Math.max(rows*4.2*.86,cols*3.4/aspect*.63)+5;camera.left=-span*aspect/2;camera.right=span*aspect/2;camera.top=span/2;camera.bottom=-span/2;camera.zoom=zoom;camera.position.set(Math.sin(angle)*46,48,Math.cos(angle)*36);camera.lookAt(0,.4,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();renderer.render(scene,camera);
    $('study-labels').querySelectorAll('[data-cart]').forEach(node=>{const position=positions.get(Number(node.dataset.cart)).clone();position.y=-.15;position.z+=1.15;position.project(camera);node.style.left=((position.x+1)*w/2)+'px';node.style.top=((-position.y+1)*h/2)+'px';node.hidden=Math.abs(position.x)>1||Math.abs(position.y)>1});
  }
  function move(action){if(action==='left')angle-=.12;if(action==='right')angle+=.12;if(action==='in')zoom=Math.min(1.55,zoom+.12);if(action==='out')zoom=Math.max(.7,zoom-.12);if(action==='reset'){zoom=1;angle=.24}render()}
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();$('study-webgl').hidden=false;$('study-labels').replaceChildren()});new ResizeObserver(render).observe($('study-scene'));rebuild();return {render,rebuild,move};
}
render();
