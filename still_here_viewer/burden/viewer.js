import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const qs=new URLSearchParams(location.search);
const $=id=>document.getElementById(id);
const stage=$('stage');
const errBox=$('err');
function fail(e){console.error(e);errBox.style.display='block';errBox.textContent='Could not start the viewer: '+(e&&e.message||e);$('load').style.display='none';}
window.__errors=[];
window.addEventListener('error',e=>window.__errors.push(String(e.message)));

const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:qs.has('shot')});
const DPR=Math.min(window.devicePixelRatio||1,qs.has('dpr')?+qs.get('dpr'):2);
renderer.setPixelRatio(DPR);
renderer.setClearColor(0x000000,0);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.3;
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const canvas=renderer.domElement;
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();});

const scene=new THREE.Scene();
scene.fog=new THREE.FogExp2(0x0b0d12,0.035);
const pmrem=new THREE.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(new RoomEnvironment(),0.04).texture;
scene.environmentIntensity=0.32;

const camera=new THREE.PerspectiveCamera(30,1,0.1,60);
const TARGET=new THREE.Vector3(0.05,1.02,0.0);
const HOME={az:0.35,pol:1.42,dist:5.5};
function setCam(az,pol,d){camera.position.set(TARGET.x+d*Math.sin(pol)*Math.sin(az),TARGET.y+d*Math.cos(pol),TARGET.z+d*Math.sin(pol)*Math.cos(az));camera.lookAt(TARGET);}
setCam(HOME.az,HOME.pol,HOME.dist);
const controls=new OrbitControls(camera,canvas);
controls.target.copy(TARGET);
controls.enablePan=false; controls.enableDamping=true; controls.dampingFactor=0.09;
controls.minDistance=1.9; controls.maxDistance=8.5;
controls.minPolarAngle=0.55; controls.maxPolarAngle=1.72;
controls.rotateSpeed=0.85; controls.zoomSpeed=0.9;
controls.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_ROTATE};
controls.update();
let autoSpin=false; controls.autoRotateSpeed=1.4;
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault()));
document.addEventListener('touchmove',e=>{ if(!e.target.closest('#panel')) e.preventDefault();},{passive:false});

// lights: warm key, cool rim, soft fill
const key=new THREE.DirectionalLight(0xffc48a,3.1); key.position.set(-2.6,4.4,3.4); key.target.position.set(0,1.0,0);
key.castShadow=true; key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{left:-1.7,right:1.7,top:2.4,bottom:-0.6,near:0.5,far:12});
key.shadow.bias=-0.0005; key.shadow.normalBias=0.025; key.shadow.radius=3;
scene.add(key,key.target);
const rim=new THREE.DirectionalLight(0x8ea3d6,1.7); rim.position.set(3.2,2.6,-3.6); scene.add(rim);
const rim2=new THREE.DirectionalLight(0x8aa4d8,0.9); rim2.position.set(-3.4,1.6,-2.2); scene.add(rim2);
scene.add(new THREE.HemisphereLight(0x2b3342,0x15110d,0.5));
const kick=new THREE.PointLight(0xff8a3c,0.8,4.2,2); kick.position.set(0.9,0.2,1.4); scene.add(kick);

// ground disc + contact shadow
(function(){
  const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d');
  const gr=g.createRadialGradient(128,128,0,128,128,128); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(0.55,'rgba(255,255,255,.85)'); gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr; g.fillRect(0,0,256,256);
  const alpha=new THREE.CanvasTexture(c);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(2.3,48),new THREE.MeshStandardMaterial({color:0x1a1a1d,roughness:0.95,metalness:0,transparent:true,alphaMap:alpha}));
  disc.rotation.x=-Math.PI/2; disc.receiveShadow=true; scene.add(disc);
  const ring=new THREE.Mesh(new THREE.RingGeometry(0.78,0.8,64),new THREE.MeshBasicMaterial({color:0x4a3a22,transparent:true,opacity:.45,fog:true}));
  ring.rotation.x=-Math.PI/2; ring.position.y=0.002; scene.add(ring);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(2.0,40),new THREE.ShadowMaterial({opacity:0.6}));
  sh.rotation.x=-Math.PI/2; sh.position.y=0.004; sh.receiveShadow=true; scene.add(sh);
  // faux contact blob
  const c2=document.createElement('canvas'); c2.width=c2.height=128; const g2=c2.getContext('2d');
  const gr2=g2.createRadialGradient(64,64,0,64,64,64); gr2.addColorStop(0,'rgba(0,0,0,.85)'); gr2.addColorStop(1,'rgba(0,0,0,0)'); g2.fillStyle=gr2; g2.fillRect(0,0,128,128);
  const blob=new THREE.Mesh(new THREE.PlaneGeometry(1.25,1.25),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c2),transparent:true,depthWrite:false}));
  blob.rotation.x=-Math.PI/2; blob.position.set(0,0.006,0); scene.add(blob);
})();

// ---------- model
const manager=new THREE.LoadingManager();
manager.onProgress=(u,l,t)=>{$('loadbar').style.width=(100*l/Math.max(t,1))+'%';};
const loader=new GLTFLoader(manager);
const ktx2=new KTX2Loader().setTranscoderPath('./vendor/three/addons/libs/basis/').detectSupport(renderer);
loader.setKTX2Loader(ktx2);
const gl=renderer.getContext();
const hasCompressed=!!(renderer.extensions.has('WEBGL_compressed_texture_astc')||renderer.extensions.has('WEBGL_compressed_texture_etc')||renderer.extensions.has('WEBGL_compressed_texture_s3tc'));
const wantKtx= qs.get('tex')==='ktx2' || (qs.get('tex')!=='jpg' && hasCompressed);
let mixer=null, root=null, outlineMeshes=[], texMode='jpg';
const morphMeshes=[];
function loadGLB(url){return new Promise((res,rej)=>loader.load(url,res,undefined,rej));}
async function boot(){
  let gltf=null;
  if(wantKtx){ try{ gltf=await loadGLB('./models/burden_human_m.ktx2.glb?v=2'); texMode='ktx2'; }catch(e){ console.warn('ktx2 failed, falling back',e); } }
  if(!gltf){ gltf=await loadGLB('./models/burden_human_m.glb?v=2'); texMode='jpg'; }
  root=gltf.scene; scene.add(root);
  const outlineU={value:0.0062};
  const mkOutline=(u)=>{ const m=new THREE.MeshLambertMaterial({color:0x000000,side:THREE.BackSide});
    m.onBeforeCompile=sh=>{ sh.uniforms.uOutline=u;
      sh.vertexShader='uniform float uOutline;\n'+sh.vertexShader.replace('#include <project_vertex>','transformed += normalize(objectNormal)*uOutline;\n#include <project_vertex>'); };
    return m; };
  const outlineMat=mkOutline(outlineU);
  // face + beard get a much thinner hull so the outline never smears eyes, nose and mouth
  const outlineHead=mkOutline({value:0.0016}), outlineBeard=mkOutline({value:0.0028});
  root.traverse(o=>{
    if(o.isMesh||o.isSkinnedMesh){
      o.castShadow=true; o.receiveShadow=true; o.frustumCulled=false;
      const m=o.material; if(m){ m.envMapIntensity=1.0; if(m.map) m.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); if(m.name==='Burden_Eyes'){m.roughness=0.2;} }
      if(o.morphTargetInfluences&&o.morphTargetDictionary) morphMeshes.push(o);
      if(o.name!=='Eyes'){
        const om=o.name==='Head'?outlineHead:(o.name==='Beard'?outlineBeard:outlineMat);
        const ol=o.isSkinnedMesh?new THREE.SkinnedMesh(o.geometry,om):new THREE.Mesh(o.geometry,om);
        ol.name=o.name+'_outline'; ol.frustumCulled=false; ol.userData.outline=true;
        if(o.isSkinnedMesh){ ol.bind(o.skeleton,o.bindMatrix); }
        if(o.morphTargetInfluences){ ol.morphTargetInfluences=o.morphTargetInfluences; ol.morphTargetDictionary=o.morphTargetDictionary; }
        outlineMeshes.push({ol,src:o});
      }
    }
  });
  for(const {ol,src} of outlineMeshes){ src.parent.add(ol); }
  const clip=gltf.animations.find(a=>/Idle/i.test(a.name))||gltf.animations[0];
  if(clip){ mixer=new THREE.AnimationMixer(root); mixer.clipAction(clip).play(); }
  if(qs.has('still')&&mixer){ mixer.update(0.0001); }
  window.__model={root,morphMeshes,texMode,names:[...new Set(morphMeshes.flatMap(m=>Object.keys(m.morphTargetDictionary)))]};
  $('load').style.opacity=0; setTimeout(()=>{$('load').style.display='none'},600);
  setTimeout(()=>{$('hint').style.opacity=0},5200);
}
function setMorph(name,v){ for(const m of morphMeshes){ const i=m.morphTargetDictionary[name]; if(i!==undefined) m.morphTargetInfluences[i]=v; } }
function applySliders(){
  const b=+$('s_build').value, h=+$('s_height').value;
  setMorph('build_heavy',Math.max(0,b)); setMorph('build_lean',Math.max(0,-b));
  setMorph('height_tall',Math.max(0,h)); setMorph('height_short',Math.max(0,-h));
  setMorph('shoulders_broad',+$('s_shoulders').value);
  setMorph('face_jaw_wide',+$('s_jaw').value); setMorph('face_brow_heavy',+$('s_brow').value); setMorph('face_gaunt',+$('s_gaunt').value);
}
window.__setMorph=setMorph;
['s_build','s_height','s_shoulders','s_jaw','s_brow','s_gaunt'].forEach(id=>$(id).addEventListener('input',applySliders));
$('b_tune').onclick=()=>{ $('panel').classList.toggle('open'); $('b_tune').classList.toggle('on'); };
$('b_outline').onclick=e=>{ const on=!outlineMeshes[0]||!outlineMeshes[0].ol.visible; outlineMeshes.forEach(({ol})=>ol.visible=on); e.currentTarget.classList.toggle('on',on); };
$('b_spin').onclick=e=>{ autoSpin=!autoSpin; controls.autoRotate=autoSpin; e.currentTarget.classList.toggle('on',autoSpin); };
$('b_reset').onclick=()=>{ ['s_build','s_height','s_shoulders','s_jaw','s_brow','s_gaunt'].forEach(id=>$(id).value=0); applySliders(); autoSpin=false; controls.autoRotate=false; $('b_spin').classList.remove('on'); setCam(HOME.az,HOME.pol,HOME.dist); controls.update(); };
// stop UI touches from reaching the canvas
['b_tune','b_outline','b_spin','b_reset','panel'].forEach(id=>{ $(id).addEventListener('pointerdown',e=>e.stopPropagation()); });

// preview presets for QA (?view=front|q|back|head|hammer|side&ui=0)
const VIEWS={front:[0,1.5,5.2,[0.05,1.0,0]],q:[0.75,1.45,5.2,[0.05,1.0,0]],back:[Math.PI,1.5,5.2,[0.05,1.0,0]],side:[Math.PI/2,1.5,5.2,[0.05,1.0,0]],feet:[0.6,1.5,2.4,[0,0.2,0]],head:[0.35,1.5,1.7,[0.0,1.68,0]],face:[0.30,1.5,1.0,[0.0,1.76,0]],facef:[0.0,1.5,1.0,[0.0,1.76,0]],hammer:[0.7,1.4,2.8,[0.25,1.62,0.2]],torso:[0.5,1.5,2.7,[0.0,1.35,0]],home:null};
function applyView(){
  const v=qs.get('view'); const pre=VIEWS[v];
  if(pre&&/^face/.test(v)){ controls.minDistance=0.4; controls.target.set(...pre[3]); const [az,pol,d,t]=pre; camera.position.set(t[0]+d*Math.sin(pol)*Math.sin(az),t[1]+d*Math.cos(pol),t[2]+d*Math.sin(pol)*Math.cos(az)); camera.lookAt(controls.target); controls.update(); }
  else if(pre){ controls.target.set(...pre[3]); setCam(pre[0],pre[1],pre[2]); controls.update(); }
  if(qs.get('ui')==='0'){ ['hud','hint','bar','panel'].forEach(id=>$(id).style.display='none'); }
  for(const k of ['build','height','shoulders','jaw','brow','gaunt']){ if(qs.has('m_'+k)){ $('s_'+k).value=qs.get('m_'+k); } } applySliders();
  if(qs.get('outline')==='0') outlineMeshes.forEach(({ol})=>ol.visible=false);
}
function resize(){
  const w=window.innerWidth,h=window.innerHeight; renderer.setSize(w,h,false); camera.aspect=w/h;
  // keep the figure framed on narrow portrait screens
  camera.fov=w/h<0.62?33:30; camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize); window.addEventListener('orientationchange',()=>setTimeout(resize,200)); resize();
const clock=new THREE.Clock(); let frames=0;
function tick(){
  requestAnimationFrame(tick);
  const dt=Math.min(clock.getDelta(),0.1);
  if(mixer&&!qs.has('still')) mixer.update(dt);
  controls.update();
  kick.position.set(Math.sin(performance.now()/1900)*0.15+0.9,0.2,1.4);
  renderer.render(scene,camera);
  frames++; if(frames===3&&window.__model){ window.__ready=true; }
}
boot().then(()=>{ applyView(); tick(); }).catch(fail);
window.__info=()=>({calls:renderer.info.render.calls,tris:renderer.info.render.triangles,textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,texMode,dpr:DPR,errors:window.__errors});
