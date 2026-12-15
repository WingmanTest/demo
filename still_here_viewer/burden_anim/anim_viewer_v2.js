import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const qs=new URLSearchParams(location.search); const $=id=>document.getElementById(id);
window.__errors=[]; window.addEventListener('error',e=>window.__errors.push(String(e.message)));
if(qs.get('ui')==='0') document.body.classList.add('noui');
// authored data (mirrors manifest.json -> animations)
const META={
 Idle_ShoulderHammer:{loop:true,speed:0},Walk:{loop:true,speed:2.1},Run:{loop:true,speed:4.2},
 Dodge_Roll:{loop:false,speed:0,root:3.3},Attack_1:{loop:false,speed:0,root:0.7,hit:0.14},Attack_2:{loop:false,speed:0,root:0.7,hit:0.14},
 Attack_3:{loop:false,speed:0,root:1.0,hit:0.22},Hit_React:{loop:false,speed:0},LastStand_Idle:{loop:true,speed:0},
 LastStand_Crawl:{loop:true,speed:0.9},Death:{loop:false,speed:0}};
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:qs.has('shot')});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,qs.has('dpr')?+qs.get('dpr'):2));
renderer.setClearColor(0,0); renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.3;
$('stage').appendChild(renderer.domElement); const canvas=renderer.domElement;
const scene=new THREE.Scene(); scene.fog=new THREE.FogExp2(0x0b0d12,0.03);
scene.environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),0.04).texture; scene.environmentIntensity=0.35;
const camera=new THREE.PerspectiveCamera(30,1,0.1,80);
const TARGET=new THREE.Vector3(0,0.95,0);
const VIEWS={side:{az:-Math.PI/2,pol:1.5,d:6.2},three:{az:-0.95,pol:1.38,d:5.6},front:{az:0.1,pol:1.42,d:5.4},game:{az:Math.PI+0.3,pol:0.95,d:6.5}};
function setCam(v){const c=VIEWS[v]||VIEWS.side; camera.position.set(TARGET.x+c.d*Math.sin(c.pol)*Math.sin(c.az),TARGET.y+c.d*Math.cos(c.pol),TARGET.z+c.d*Math.sin(c.pol)*Math.cos(c.az)); camera.lookAt(TARGET);}
let camName=qs.get('view')||'side'; setCam(camName);
const controls=new OrbitControls(camera,canvas); controls.target.copy(TARGET); controls.enablePan=false; controls.enableDamping=true; controls.minDistance=2.5; controls.maxDistance=11;
controls.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_ROTATE}; controls.update();
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault()));
document.addEventListener('touchmove',e=>{ if(!e.target.closest('#dock')) e.preventDefault();},{passive:false});
const key=new THREE.DirectionalLight(0xffc48a,3.0); key.position.set(-2.6,4.4,3.4); scene.add(key);
const rim=new THREE.DirectionalLight(0x8ea3d6,1.7); rim.position.set(3.2,2.6,-3.6); scene.add(rim);
scene.add(new THREE.HemisphereLight(0x2b3342,0x15110d,0.6));
// ---- ground + scrolling grid. Character faces +Z. Rungs every 0.25 m (amber each 1 m) scroll at the authored root speed.
const floor=new THREE.Mesh(new THREE.PlaneGeometry(60,60),new THREE.MeshBasicMaterial({color:0x101216})); floor.rotation.x=-Math.PI/2; floor.position.y=-0.002; scene.add(floor);
const grid=new THREE.Group(); scene.add(grid);
(function(){
  const thin=[],thick=[]; const L=14,W=2.2;
  for(let z=-L;z<=L+1e-6;z+=0.25){ const k=Math.round(z/0.25); (k%4===0?thick:thin).push(-W,0,z,W,0,z); }
  for(let x=-W;x<=W+1e-6;x+=0.5){ thin.push(x,0,-L,x,0,L); }
  const mk=(a,c)=>{const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(a,3)); return new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:c}));};
  grid.add(mk(thin,0x4a505c)); const t=mk(thick,0xd9a54a); t.position.y=0.001; grid.add(t);
})();
// ---- model
const ktx2=new KTX2Loader().setTranscoderPath('./vendor/three/addons/libs/basis_v4/').detectSupport(renderer);
const loader=new GLTFLoader().setKTX2Loader(ktx2);
const hasC=!!(renderer.extensions.has('WEBGL_compressed_texture_astc')||renderer.extensions.has('WEBGL_compressed_texture_etc')||renderer.extensions.has('WEBGL_compressed_texture_s3tc'));
const wantKtx=qs.get('tex')==='ktx2'||(qs.get('tex')!=='jpg'&&hasC);
const load=u=>new Promise((res,rej)=>loader.load(u,res,undefined,rej));
let forced=null,nowrap=false,mark=null,mixer,root,clips={},action=null,cur=null,tClip=0,playing=!qs.has('pause'),speedScale=1,gridOn=true,rootOn=false,texMode='jpg',cycles=0,holdT=0;
const cam0=new THREE.Vector3();
function playClip(name,t0=0){
  if(action){action.stop();}
  cur=name; const c=clips[name]; action=mixer.clipAction(c); action.reset(); action.setLoop(META[name].loop?THREE.LoopRepeat:THREE.LoopOnce,Infinity); action.clampWhenFinished=true; action.play(); action.paused=true;
  tClip=t0; holdT=0; applyTime(); document.querySelectorAll('#chips button').forEach(b=>b.classList.toggle('on',b.dataset.n===name));
}
function applyTime(){ const c=clips[cur]; action.time=Math.min(Math.max(tClip,0),c.duration); mixer.update(0); }
function rootPos(t){ const m=META[cur]; if(!rootOn||!m.root) return 0; const T=clips[cur].duration; return m.root*Math.min(1,Math.max(0,t/T)); }
let last=performance.now(), travelled=0;
function frame(now){
  requestAnimationFrame(frame); const dt=Math.min(0.05,(now-last)/1000); last=now;
  if(cur){ const m=META[cur],T=clips[cur].duration;
    if(playing&&!qs.has('t')){ tClip+=dt*speedScale;
      if(m.loop){ while(tClip>=T){tClip-=T;cycles++;} } else if(tClip>=T){ tClip=T; holdT+=dt; if(holdT>0.7){ tClip=0; holdT=0; cycles++; } } }
    if(forced!==null){ tClip=m.loop?(forced%T):Math.min(forced,T); }
    applyTime();
    // grid scroll: ground slides backward at authored speed*timeScale => planted foot must stay on a rung
    const sp=m.speed||0; travelled=(forced!==null?forced:(m.loop?(cycles*T+tClip):tClip))*sp;
    grid.position.z=gridOn?-(nowrap?travelled:(travelled%1.0)):0;
    root.position.z=rootPos(tClip);
    $('read').innerHTML='<i>'+cur+'</i> '+(m.loop?'loop':'one-shot')+' · '+T.toFixed(2)+' s<br>t '+tClip.toFixed(2)+' s · frame '+Math.round(tClip*50)+'/'+Math.round(T*50)
      +(sp?'<br>authored '+sp.toFixed(1)+' m/s · grid '+(gridOn?(sp*speedScale).toFixed(2):'off')+' m/s':'')
      +(m.root?'<br>game root move '+m.root.toFixed(1)+' m'+(rootOn?' (shown)':' (off)'):'')+(m.hit?'<br>hit @ '+m.hit.toFixed(2)+' s'+(Math.abs(tClip-m.hit)<0.011?' ◀ HIT':''):'');
  }
  controls.update(); renderer.render(scene,camera);
}
function resize(){const w=window.innerWidth,h=window.innerHeight; renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();}
window.addEventListener('resize',resize); resize();
async function boot(){
  let g=null; if(wantKtx){ try{ g=await load('./models/burden_anim_v2_ktx2.glb?v=2'); texMode='ktx2'; }catch(e){ console.warn('ktx2 failed',e); } }
  if(!g){ g=await load('./models/burden_anim_v2_jpg.glb?v=2'); texMode='jpg'; }
  root=g.scene; root.traverse(o=>{ if(o.isMesh||o.isSkinnedMesh){ o.frustumCulled=false; const m=o.material; if(m&&m.map) m.map.anisotropy=4; } }); scene.add(root);
  mixer=new THREE.AnimationMixer(root); for(const a of g.animations) clips[a.name]=a;
  const chips=$('chips'); for(const n of Object.keys(META)){ if(!clips[n]) continue; const b=document.createElement('button'); b.textContent=n.replace('_ShoulderHammer','').replace('LastStand_','LS '); b.dataset.n=n; b.onclick=()=>playClip(n); chips.appendChild(b); }
  const start=qs.get('clip')&&clips[qs.get('clip')]?qs.get('clip'):'Walk';
  playClip(start,qs.has('t')?+qs.get('t'):0);
  $('b_play').onclick=()=>{playing=!playing; $('b_play').textContent=playing?'Pause':'Play'; $('b_play').classList.toggle('on',playing);};
  $('b_cam').onclick=()=>{const order=['side','three','game','front']; camName=order[(order.indexOf(camName)+1)%order.length]; setCam(camName); controls.target.copy(TARGET); controls.update(); $('b_cam').textContent={side:'Side',three:'3/4',game:'Game',front:'Front'}[camName];};
  $('b_root').onclick=()=>{rootOn=!rootOn; $('b_root').textContent='Root: '+(rootOn?'on':'off');};
  $('b_grid').onclick=()=>{gridOn=!gridOn; $('b_grid').classList.toggle('on',gridOn);};
  $('s_speed').oninput=e=>{speedScale=+e.target.value; $('spl').textContent=speedScale.toFixed(2)+'×';};
  if(qs.get('grid')==='0'){gridOn=false;} if(qs.has('root')){rootOn=true;}
  $('load').style.opacity=0; setTimeout(()=>{$('load').style.display='none'},500);
  window.__ready=true;
}
window.__info=()=>({texMode,clips:Object.keys(clips),cur,tClip,errors:window.__errors,tris:(()=>{let t=0;root.traverse(o=>{if(o.isMesh){const i=o.geometry.index;t+=(i?i.count:o.geometry.attributes.position.count)/3;}});return t;})(),dur:Object.fromEntries(Object.entries(clips).map(([k,v])=>[k,+v.duration.toFixed(3)]))});
window.__set=(clip,t,rootOnFlag)=>{playing=false; nowrap=true; if(cur!==clip) playClip(clip,0); forced=t; if(rootOnFlag!==undefined) rootOn=!!rootOnFlag; };
window.__mark=(z)=>{ if(mark) grid.remove(mark); if(z===null) return; const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-2.2,0.004,z,2.2,0.004,z],3)); mark=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xff3b30})); grid.add(mark); };
window.__cam=(az,pol,d,ty)=>{ if(ty!==undefined) TARGET.y=ty; camera.position.set(TARGET.x+d*Math.sin(pol)*Math.sin(az),TARGET.y+d*Math.cos(pol),TARGET.z+d*Math.sin(pol)*Math.cos(az)); controls.target.copy(TARGET); camera.lookAt(TARGET); controls.update(); };
window.__root=()=>root;
boot().catch(e=>{console.error(e);$('err').style.display='block';$('err').textContent='Could not start: '+(e&&e.message||e);$('load').style.display='none';});
requestAnimationFrame(frame);
