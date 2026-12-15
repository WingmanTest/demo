import {THREE, loadBurden} from './burden_common_v1.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const qs=new URLSearchParams(location.search); const $=id=>document.getElementById(id);
window.__errors=[]; addEventListener('error',e=>window.__errors.push(String(e.message||e)));
addEventListener('unhandledrejection',e=>window.__errors.push('rej:'+(e.reason&&e.reason.message||e.reason)));
if(qs.has('safe')) document.documentElement.classList.add('sim');
function fail(e){ console.error(e); const b=$('err'); b.style.display='block'; b.textContent='Could not start: '+(e&&e.message||e); $('load').style.display='none'; }

const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:qs.has('shot')});
const DPR=Math.min(devicePixelRatio||1,qs.has('dpr')?+qs.get('dpr'):3); renderer.setPixelRatio(DPR);
renderer.setClearColor(0,0); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.3;
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
$('stage').appendChild(renderer.domElement); renderer.domElement.addEventListener('webglcontextlost',e=>e.preventDefault());
const scene=new THREE.Scene(); scene.fog=new THREE.FogExp2(0x0b0d12,0.03);
const pm=new THREE.PMREMGenerator(renderer); scene.environment=pm.fromScene(new RoomEnvironment(),0.04).texture; scene.environmentIntensity=0.32;
const camera=new THREE.PerspectiveCamera(30,1,0.05,60); scene.add(camera);

// studio lights (same rig as the locked Burden viewer)
const key=new THREE.DirectionalLight(0xffc48a,3.1); key.position.set(-2.6,4.4,3.4); key.target.position.set(0,1.0,0); key.castShadow=true; key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{left:-1.7,right:1.7,top:2.4,bottom:-0.6,near:0.5,far:12}); key.shadow.bias=-0.0005; key.shadow.normalBias=0.025; key.shadow.radius=3; scene.add(key,key.target);
const rim=new THREE.DirectionalLight(0x8ea3d6,1.7); rim.position.set(3.2,2.6,-3.6); scene.add(rim);
const rim2=new THREE.DirectionalLight(0x8aa4d8,0.9); rim2.position.set(-3.4,1.6,-2.2); scene.add(rim2);
const faceFill=new THREE.DirectionalLight(0xffe0c0,0.0); faceFill.position.set(1.2,2.2,3.5); faceFill.target.position.set(0,1.7,0); scene.add(faceFill,faceFill.target);
scene.add(new THREE.HemisphereLight(0x2b3342,0x15110d,0.5));
const kick=new THREE.PointLight(0xff8a3c,0.8,4.2,2); kick.position.set(0.9,0.2,1.4); scene.add(kick);
// ground disc + contact shadow
(function(){
  const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d'); const gr=g.createRadialGradient(128,128,0,128,128,128);
  gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.55,'rgba(255,255,255,.85)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,256,256);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(2.3,48),new THREE.MeshStandardMaterial({color:0x1a1a1d,roughness:.95,transparent:true,alphaMap:new THREE.CanvasTexture(c)}));
  disc.rotation.x=-Math.PI/2; disc.receiveShadow=true; scene.add(disc);
  const ring=new THREE.Mesh(new THREE.RingGeometry(0.78,0.8,64),new THREE.MeshBasicMaterial({color:0x4a3a22,transparent:true,opacity:.5}));
  ring.rotation.x=-Math.PI/2; ring.position.y=0.002; scene.add(ring);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(2.0,40),new THREE.ShadowMaterial({opacity:.6})); sh.rotation.x=-Math.PI/2; sh.position.y=0.004; sh.receiveShadow=true; scene.add(sh);
})();

// ---- framing: model sits in the top viewport (above the panel); face zoom frames the head ----
const BODY={ty:0.98,fitH:2.2,frac:0.96,pitch:0.10}, FACE={ty:1.745,fitH:0.38,frac:0.92,pitch:0.04};
const S={yaw:0.35,vel:0,zoom:0,zoomTarget:0,yawTarget:null,auto:false};
function frameCam(){
  const w=innerWidth,h=innerHeight, vpB=$('panel').getBoundingClientRect().top; const top0=(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat'))||0)+(document.documentElement.classList.contains('sim')?0:0)+Math.round(h*0.105); const vpH=vpB-top0;
  const k=S.zoom, e=k*k*(3-2*k);
  const need=(f)=>f.fitH*h/(vpH*f.frac)/(2*Math.tan(camera.fov*Math.PI/360));
  const d=Math.exp(Math.log(need(BODY))*(1-e)+Math.log(need(FACE))*e);
  const ty=BODY.ty+(FACE.ty-BODY.ty)*e, pt=BODY.pitch+(FACE.pitch-BODY.pitch)*e;
  camera.position.set(0,ty+d*Math.sin(pt),d*Math.cos(pt)); camera.lookAt(0,ty,0);
  camera.setViewOffset(w,h,0,h/2-(top0+vpH/2),w,h); camera.updateProjectionMatrix();
  faceFill.intensity=1.1*e; if(burden) burden.setPartVisible('Hammer',e<0.5); return d;
}
let burden=null;
function resize(){ renderer.setSize(innerWidth,innerHeight,false); camera.aspect=innerWidth/innerHeight; camera.clearViewOffset(); frameCam(); updateOutline(); }
function updateOutline(){ /* keep body hull ~1.6px at full-body, thin head hull when zoomed so the face stays clean */ }
addEventListener('resize',resize); addEventListener('orientationchange',()=>setTimeout(resize,200));

// drag to rotate (only above the panel)
const view=$('view'); let drag=null;
view.addEventListener('pointerdown',e=>{ drag={id:e.pointerId,x:e.clientX,t:performance.now()}; S.vel=0; S.yawTarget=null; view.setPointerCapture(e.pointerId); $('drag').style.opacity=0; });
view.addEventListener('pointermove',e=>{ if(!drag||e.pointerId!==drag.id) return; const dx=e.clientX-drag.x; drag.x=e.clientX; const k=S.zoomTarget?0.006:0.011; S.yaw+=dx*k; S.vel=dx*k*60; });
const up=e=>{ if(drag&&e.pointerId===drag.id) drag=null; }; view.addEventListener('pointerup',up); view.addEventListener('pointercancel',up);
document.addEventListener('touchmove',e=>{ if(!e.target.closest('#content')) e.preventDefault(); },{passive:false});
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault()));

// ---- UI state ----
function setZoom(on){ S.zoomTarget=on?1:0; $('zoom').classList.toggle('on',on); if(on){ const TAU=Math.PI*2; let y=S.yaw%TAU; if(y>Math.PI)y-=TAU; if(y<-Math.PI)y+=TAU; S.yaw=y; S.yawTarget=0.22; } else { S.yawTarget=0.35; } }
let autoZoomed=false;
$('zoom').addEventListener('click',()=>{ autoZoomed=false; setZoom(!S.zoomTarget); });
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>selectTab(b.dataset.t)));
function selectTab(t){
  document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  document.querySelectorAll('.pane').forEach(p=>p.classList.toggle('on',p.id==='p_'+t));
  $('content').scrollTop=0;
  if(t==='face'&&!S.zoomTarget){ autoZoomed=true; setZoom(true); } else if(t!=='face'&&autoZoomed&&S.zoomTarget){ autoZoomed=false; setZoom(false); }
}
const sliders=['build','height','shoulders','jaw','brow','gaunt'];
function applySliders(){ if(!burden) return; const v=id=>+$('s_'+id).value;
  const m=(n,x)=>burden.setMorph(n,x);
  m('build_heavy',Math.max(0,v('build'))); m('build_lean',Math.max(0,-v('build'))); m('height_tall',Math.max(0,v('height'))); m('height_short',Math.max(0,-v('height')));
  m('shoulders_broad',v('shoulders')); m('face_jaw_wide',v('jaw')); m('face_brow_heavy',v('brow')); m('face_gaunt',v('gaunt')); }
sliders.forEach(id=>$('s_'+id).addEventListener('input',()=>{ applySliders(); if(['jaw','brow','gaunt'].includes(id)&&!S.zoomTarget){ autoZoomed=true; setZoom(true);} }));
// skin swatches: multiplier on the painted albedo (so the painted detail stays)
const TONES=[['Ashen',[1.12,1.34,1.55],'#d9c6b8'],['Fair',[1.06,1.17,1.25],'#c9a58b'],['Weathered',[1,1,1],'#a9835f'],['Tanned',[0.84,0.70,0.58],'#8a5f3f'],['Umber',[0.52,0.34,0.27],'#61402b'],['Deep',[0.30,0.21,0.19],'#3d291f']];
TONES.forEach((t,i)=>{ const b=document.createElement('button'); b.style.background=t[2]; b.setAttribute('aria-label',t[0]); if(i===2) b.classList.add('on');
  b.addEventListener('click',()=>{ document.querySelectorAll('#sw button').forEach(x=>x.classList.remove('on')); b.classList.add('on'); $('swname').textContent=t[0]; if(burden) burden.setSkinTint(...t[1]); }); $('sw').appendChild(b); });
function slots(id,part,labels){ labels.forEach((l,i)=>{ const b=document.createElement('button'); b.className='slot'+(i===1?' on':'')+(i>1?' ph':''); b.innerHTML=l; 
  b.addEventListener('click',()=>{ if(i>1){ toast('Style slot '+(i)+' is a placeholder, real styles come later'); return; } document.querySelectorAll('#'+id+' .slot').forEach(x=>x.classList.remove('on')); b.classList.add('on'); if(burden) burden.setPartVisible(part,i===1); }); $(id).appendChild(b); }); }
slots('hair','Hair',['None','Default','Slot 2<br>soon','Slot 3<br>soon','Slot 4<br>soon']); slots('beard','Beard',['None','Default','Slot 2<br>soon','Slot 3<br>soon','Slot 4<br>soon']);
let tt=null; function toast(m){ const t=$('toast'); t.textContent=m; t.classList.add('show'); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('show'),2200); }
$('confirm').addEventListener('click',()=>{ const n=$('name').value.trim(); if(n.length<2){ const el=$('name'); el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); el.focus(); toast('Give your Burden a name first'); return; }
  toast('Mockup: "'+n+'" the Human Burden would be created here'); $('name').blur(); });

const clock=new THREE.Clock(); let frames=0;
function tick(){
  requestAnimationFrame(tick); const dt=Math.min(clock.getDelta(),0.1);
  S.zoom+=(S.zoomTarget-S.zoom)*(1-Math.exp(-9*dt)); if(Math.abs(S.zoom-S.zoomTarget)<0.001) S.zoom=S.zoomTarget;
  if(S.yawTarget!==null&&!drag){ S.yaw+=(S.yawTarget-S.yaw)*(1-Math.exp(-8*dt)); if(Math.abs(S.yawTarget-S.yaw)<0.002) S.yawTarget=null; }
  else if(!drag){ S.yaw+=S.vel*dt; S.vel*=Math.exp(-4*dt); }
  if(S.zoomTarget&&S.zoom>0.9){ S.yaw=Math.max(-1.5,Math.min(1.5,S.yaw)); }
  if(burden){ burden.root.rotation.y=S.yaw; burden.mixer.update(dt); }
  frameCam();
  kick.position.set(Math.sin(performance.now()/1900)*0.15+0.9,0.2,1.4);
  renderer.render(scene,camera);
  frames++; if(frames===4&&burden) window.__ready=true;
}
async function boot(){
  resize();
  burden=await loadBurden(renderer,{base:'./models/',onProgress:p=>$('loadbar').style.width=(p*100)+'%'});
  scene.add(burden.root); burden.mixer.update(0.0001);
  // optional QA presets
  if(qs.get('tab')) selectTab(qs.get('tab')); if(qs.get('zoom')==='1'){ autoZoomed=false; setZoom(true); S.zoom=1; S.yaw=S.yawTarget=0.22; S.yawTarget=null; }
  if(qs.has('jaw')) { $('s_jaw').value=qs.get('jaw'); } if(qs.has('brow')) $('s_brow').value=qs.get('brow'); if(qs.has('gaunt')) $('s_gaunt').value=qs.get('gaunt'); if(qs.has('build')) $('s_build').value=qs.get('build'); applySliders();
  if(qs.has('tone')) document.querySelectorAll('#sw button')[+qs.get('tone')].click();
  $('load').style.opacity=0; setTimeout(()=>$('load').style.display='none',500);
  window.__burden=burden; window.__S=S; window.__info=()=>({calls:renderer.info.render.calls,tris:renderer.info.render.triangles,texMode:burden.texMode,dpr:DPR,errors:window.__errors});
  tick(); setTimeout(()=>{ $('drag').style.opacity=0; },7000);
}
boot().catch(fail);
