import {THREE, loadBurden} from './burden_common_v1.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const qs=new URLSearchParams(location.search);
const $=id=>document.getElementById(id);
window.__errors=[];
addEventListener('error',e=>window.__errors.push(String(e.message||e)));
addEventListener('unhandledrejection',e=>window.__errors.push('rej:'+(e.reason&&e.reason.message||e.reason)));
if(qs.has('safe')) document.documentElement.classList.add('sim');
if(qs.has('dbg')) $('dbg').style.display='block';
function fail(e){ console.error(e); const b=$('err'); b.style.display='block'; b.textContent='Could not start: '+(e&&e.message||e); $('load').style.display='none'; }

// ---------------- config (camera + curvature) ----------------
const CFG={
  pitch:+(qs.get('pitch')||50),   // degrees below horizontal
  fov:+(qs.get('fov')||47),       // vertical FOV, degrees
  dist:+(qs.get('dist')||13.5),     // camera distance from its look point, metres
  k:+(qs.get('k')||0.0205),       // world bend: drop = k*(d-ds)^2
  ds:+(qs.get('ds')||3),          // bend starts this far from the player
  cy:+(qs.get('cy')||-0.38),      // character screen position, NDC y (-0.44 = 72% down)
  speed:4.2, tile:96
};
const FOG_COL=new THREE.Color(0x253141);

// ---------------- renderer / scene ----------------
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:qs.has('shot')});
const DPR=Math.min(devicePixelRatio||1,qs.has('dpr')?+qs.get('dpr'):2);
renderer.setPixelRatio(DPR);
renderer.setClearColor(FOG_COL,1);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.3;
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
$('stage').appendChild(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost',e=>e.preventDefault());
const scene=new THREE.Scene();
scene.fog=new THREE.Fog(FOG_COL,18,50);
const pm=new THREE.PMREMGenerator(renderer);
scene.environment=pm.fromScene(new RoomEnvironment(),0.04).texture; scene.environmentIntensity=0.22;
const camera=new THREE.PerspectiveCamera(CFG.fov,1,0.5,300);
scene.add(camera);

// ---------------- world bend (shared by ground + props; the character sits at the bend origin) ----------------
const BU={uPlayer:{value:new THREE.Vector2()},uK:{value:CFG.k},uDs:{value:CFG.ds}};
function bend(mat,wrap){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uPlayer=BU.uPlayer; sh.uniforms.uK=BU.uK; sh.uniforms.uDs=BU.uDs;
    sh.vertexShader='uniform vec2 uPlayer; uniform float uK; uniform float uDs;\n'+sh.vertexShader.replace('#include <project_vertex>',
      'vec4 bw=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nbw=instanceMatrix*bw;\n#endif\nbw=modelMatrix*bw;\n'+
      (wrap?'bw.xz=uPlayer+mod(bw.xz-uPlayer+'+(CFG.tile/2).toFixed(1)+','+CFG.tile.toFixed(1)+')-'+(CFG.tile/2).toFixed(1)+';\n':'')+
      'float bd=max(length(bw.xz-uPlayer)-uDs,0.0);\nbw.y-=uK*bd*bd;\nvec4 mvPosition=viewMatrix*bw;\ngl_Position=projectionMatrix*mvPosition;');
  };
  mat.customProgramCacheKey=()=>'bend'+(wrap?'W':'G');
  return mat;
}
const bendDrop=(x,z)=>{ const d=Math.max(Math.hypot(x-BU.uPlayer.value.x,z-BU.uPlayer.value.y)-CFG.ds,0); return CFG.k*d*d; };

// ---------------- sky (camera-attached; gradient + stars + moon, in view space) ----------------
const skyU={uY0:{value:0.2},uHor:{value:FOG_COL.clone()},uZen:{value:new THREE.Color(0x05070d)}};
const sky=new THREE.Mesh(new THREE.SphereGeometry(100,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,uniforms:skyU,
  vertexShader:'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader:`
    varying vec3 vD; uniform float uY0; uniform vec3 uHor; uniform vec3 uZen;
    float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
    void main(){
      vec3 d=normalize(vD); float y=d.y;
      float g=smoothstep(uY0-0.01,uY0+0.16,y);
      vec3 col=mix(uHor,uZen,pow(g,0.8));
      vec3 q=d*230.; vec3 id=floor(q); vec3 f=fract(q)-.5; float h=h31(id);
      if(h>0.90){ vec3 o=(vec3(h31(id+7.1),h31(id+3.3),h31(id+9.7))-.5)*.6; float r=length(f-o); float b=smoothstep(.13,.0,r)*(0.35+0.65*fract(h*91.)); col+=vec3(.75,.82,1.)*b*g*1.2; }
      
      
      gl_FragColor=vec4(col,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}));
sky.renderOrder=-10; sky.frustumCulled=false; camera.add(sky);

// ---------------- lights (moonlit) ----------------
const moon=new THREE.DirectionalLight(0xa9bff0,3.0); moon.position.set(-5,9,-6); moon.castShadow=true;
moon.shadow.mapSize.set(1024,1024); Object.assign(moon.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:30});
moon.shadow.bias=-0.0006; moon.shadow.normalBias=0.03; scene.add(moon,moon.target);
const front=new THREE.DirectionalLight(0x6f7fae,0.9); front.position.set(2,5,9); scene.add(front);
scene.add(new THREE.HemisphereLight(0x33405a,0x14100c,0.7));
const lamp=new THREE.PointLight(0xff9a50,2.2,6,2); scene.add(lamp);

// ---------------- ground + props ----------------
function rnd(seed){ let s=seed>>>0; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; }
function groundTex(){
  const S=512,c=document.createElement('canvas'); c.width=c.height=S; const g=c.getContext('2d'); const R=rnd(7);
  g.fillStyle='#232a1d'; g.fillRect(0,0,S,S);
  const blot=(col,n,rmin,rmax,a)=>{ for(let i=0;i<n;i++){ const x=R()*S,y=R()*S,r=rmin+R()*(rmax-rmin);
    for(const ox of [-S,0,S]) for(const oy of [-S,0,S]){ const gr=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r); gr.addColorStop(0,col+a+')'); gr.addColorStop(1,col+'0)'); g.fillStyle=gr; g.fillRect(x+ox-r,y+oy-r,r*2,r*2);} } };
  blot('rgba(46,60,38,',50,30,90,.45); blot('rgba(14,22,34,',34,30,90,.55); blot('rgba(80,70,50,',40,12,40,.28); blot('rgba(10,12,10,',50,8,26,.4);
  for(let i=0;i<1400;i++){ g.fillStyle='rgba('+(30+R()*40|0)+','+(34+R()*40|0)+','+(26+R()*24|0)+','+(.05+R()*.14)+')'; g.fillRect(R()*S,R()*S,1+R()*2,1+R()*2); }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; return t;
}
const GS=220, TEXW=14, gtex=groundTex(); gtex.repeat.set(GS/TEXW,GS/TEXW);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(GS,GS,110,110),bend(new THREE.MeshStandardMaterial({map:gtex,roughness:0.95,metalness:0,color:0xffffff}),false));
ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; ground.frustumCulled=false; scene.add(ground);

const T=CFG.tile, R=rnd(42);
const dummy=new THREE.Object3D();
const inst=(geo,mat,n,place)=>{ const m=new THREE.InstancedMesh(geo,bend(mat,true),n); for(let i=0;i<n;i++){ place(dummy,i); dummy.updateMatrix(); m.setMatrixAt(i,dummy.matrix);} m.frustumCulled=false; scene.add(m); return m; };
const propPts={rocks:[],pools:[],lichen:[]};
const tp=()=>[(R()-.5)*T,(R()-.5)*T];
// reeds (clusters)
{ const geo=new THREE.ConeGeometry(0.06,1,3); geo.translate(0,0.5,0);
  const clusters=240, per=6; const centers=[];
  for(let i=0;i<clusters;i++){ let p=tp(); if(Math.hypot(p[0],p[1]+3)<3) p=[p[0]+8,p[1]]; centers.push(p); }
  inst(geo,new THREE.MeshStandardMaterial({color:0x56633a,roughness:.9,flatShading:true}),clusters*per,(d,i)=>{ const c=centers[(i/per)|0]; const h=1.1+R()*1.3;
    d.position.set(c[0]+(R()-.5)*1.1,0,c[1]+(R()-.5)*1.1); d.rotation.set((R()-.5)*.35,R()*6.28,(R()-.5)*.35); d.scale.set(1,h,1); }); }
// rocks (a few, hand-placed near the start for scale + random)
{ const geo=new THREE.IcosahedronGeometry(1,0); const fixed=[[-4.2,-4.6,1.0],[5.4,-6.5,1.3],[-7.0,-8.5,1.5],[3.8,-11.5,1.0],[-3.2,3.2,0.7],[6.8,2.2,1.0],[-5.5,-1,0.6]];
  const n=24; inst(geo,new THREE.MeshStandardMaterial({color:0x3b4049,roughness:.95,flatShading:true}),n,(d,i)=>{
    let x,z,s; if(i<fixed.length){ [x,z,s]=fixed[i]; } else { [x,z]=tp(); s=.5+R()*1.6; }
    d.position.set(x,s*0.28,z); d.rotation.set(R()*.6,R()*6.28,R()*.6); d.scale.set(s,s*.62,s*.85); propPts.rocks.push([x,z,s]); }); }
// pools (reflect the stars)
{ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d'); const r=rnd(3);
  const gr=g.createRadialGradient(64,64,6,64,64,64); gr.addColorStop(0,'rgba(24,40,64,1)'); gr.addColorStop(.8,'rgba(14,24,40,.95)'); gr.addColorStop(1,'rgba(10,16,26,0)'); g.fillStyle=gr; g.fillRect(0,0,128,128);
  for(let i=0;i<26;i++){ g.fillStyle='rgba(190,210,255,'+(.3+r()*.6)+')'; const a=r()*6.28,rad=r()*40; g.fillRect(64+Math.cos(a)*rad,64+Math.sin(a)*rad,1.4,1.4); }
  const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace;
  const geo=new THREE.CircleGeometry(1,28); geo.rotateX(-Math.PI/2);
  const fixed=[[-4.6,-9.5,3.0],[6.2,-12,3.4],[-1,-21,4.2],[-8.5,-3.5,2.2]];
  inst(geo,new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,fog:true}),14,(d,i)=>{ let x,z,s; if(i<fixed.length){[x,z,s]=fixed[i];} else {[x,z]=tp(); s=1.8+R()*3;}
    d.position.set(x,0.03,z); d.rotation.set(0,0,0); d.scale.set(s,1,s*.7); propPts.pools.push([x,z,s]); }); }
// glowing lichen dots
{ const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d'); const gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(190,255,225,1)'); gr.addColorStop(.22,'rgba(110,240,190,.75)'); gr.addColorStop(1,'rgba(40,160,120,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64);
  const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace;
  const geo=new THREE.PlaneGeometry(1,1); geo.rotateX(-Math.PI/2);
  const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,fog:true,color:0x9fe8cc});
  inst(geo,mat,420,(d,i)=>{ const [x,z]=tp(); const s=0.28+R()*0.5; d.position.set(x,0.04,z); d.rotation.set(0,R()*6,0); d.scale.set(s,1,s); propPts.lichen.push([x,z]); }); }

// ---------------- player ----------------
const player={pos:new THREE.Vector3(0,0,0),yaw:Math.PI*0.88,vel:new THREE.Vector3(),dodge:0,dodgeDir:new THREE.Vector3()};
const camPos=new THREE.Vector3();
let burden=null;

// camera rig: fixed rotation, pitch locked; "ahead" shifts the look point so the character sits low on the screen
let AHEAD=3;
const tmpCam=new THREE.PerspectiveCamera(); 
function placeCamera(cam,fx,fz,ahead){
  const p=CFG.pitch*Math.PI/180; const lx=fx, lz=fz-ahead;
  cam.position.set(lx,CFG.dist*Math.sin(p),lz+CFG.dist*Math.cos(p)); cam.lookAt(lx,0,lz); cam.updateMatrixWorld(true);
}
function solveAhead(){
  tmpCam.fov=CFG.fov; tmpCam.aspect=camera.aspect; tmpCam.near=.5; tmpCam.far=300; tmpCam.updateProjectionMatrix();
  let lo=0,hi=20; const pt=new THREE.Vector3(0,0.95,0);
  for(let i=0;i<30;i++){ const mid=(lo+hi)/2; placeCamera(tmpCam,0,0,mid); const y=pt.clone().project(tmpCam).y; if(y>CFG.cy) lo=mid; else hi=mid; }
  AHEAD=(lo+hi)/2;
}
function updateCamera(){
  placeCamera(camera,camPos.x,camPos.z,AHEAD);
}

// ground intersection against the bent surface
const rayO=new THREE.Vector3(), rayD=new THREE.Vector3();
function rayFromNdc(x,y){ rayO.copy(camera.position); rayD.set(x,y,0.5).unproject(camera).sub(rayO).normalize(); }
function hitGround(maxT=320){
  let t=0.5, prev=null; const step=0.1;
  for(;t<maxT;t+=step*(1+t*0.02)){ const x=rayO.x+rayD.x*t,y=rayO.y+rayD.y*t,z=rayO.z+rayD.z*t; if(y<=-bendDrop(x,z)) return {t,x,y,z}; }
  return null;
}
function viewDepth(h){ const v=new THREE.Vector3(h.x,h.y,h.z).applyMatrix4(camera.matrixWorldInverse); return -v.z; }
function updateHorizon(){
  // find the highest screen row that still hits ground (the horizon) -> sky gradient anchor + fog far
  camera.updateMatrixWorld(true); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  let lo=-1,hi=1; rayFromNdc(0,1); if(hitGround()){ hi=1; lo=1; }
  else for(let i=0;i<22;i++){ const mid=(lo+hi)/2; rayFromNdc(0,mid); if(hitGround()) lo=mid; else hi=mid; }
  const ndcH=lo; rayFromNdc(0,ndcH+0.002); const dir=rayD.clone().transformDirection(camera.matrixWorldInverse);
  skyU.uY0.value=lo>=1?0.99:dir.y; window.__horizonNdc=ndcH;
  scene.fog.near=+(qs.get('fn')||14.5); scene.fog.far=+(qs.get('ff')||41); return {ndcH};
}

// ---------------- HUD ----------------
const ICONS={
  wpn:'<svg viewBox="0 0 24 24"><path d="M5 3.5h10v7H5zM10 10.5V21M5 7h10"/></svg>',
  c1:'<svg viewBox="0 0 24 24"><path d="M3.5 16a8.5 8.5 0 0 1 17 0M7 16a5 5 0 0 1 10 0M12 16v5"/></svg>',
  c2:'<svg viewBox="0 0 24 24"><path d="M12 3l7 3v5.5c0 4.5-3 7.5-7 9.5-4-2-7-5-7-9.5V6z"/></svg>',
  c3:'<svg viewBox="0 0 24 24"><path d="M12 3a7 7 0 0 0-4 12.7V19h8v-3.3A7 7 0 0 0 12 3zM9.5 11h.01M14.5 11h.01M10 19v2M14 19v2"/></svg>',
  ult:'<svg viewBox="0 0 24 24"><path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/><path d="M12 8v8M8 12h8" opacity=".45"/></svg>'
};
// 4 small buttons arc around the big ultimate (angles in degrees, 180=left, 270=up)
const SK=[
  {id:'c1',  ang:180,cd:5, icon:ICONS.c1, cls:''},
  {id:'c2',  ang:210,cd:7, icon:ICONS.c2, cls:''},
  {id:'wpn', ang:240,cd:1.4,icon:ICONS.wpn,cls:'wpn'},
  {id:'c3',  ang:270,cd:10,icon:ICONS.c3, cls:''}
];
const ULT={id:'ult',cd:22,icon:ICONS.ult};
const skWrap=$('skills'), R_ARC=104; const btns=[];
function mkBtn(def,small){
  const b=document.createElement('button'); b.className='sk '+(small?'small '+def.cls:'ult ready'); b.setAttribute('aria-label',def.id);
  b.innerHTML=def.icon+'<div class="cd"></div><div class="num"></div>';
  if(small){ const a=def.ang*Math.PI/180; b.style.left=(44+R_ARC*Math.cos(a)-24)+'px'; b.style.top=(44+R_ARC*Math.sin(a)-24)+'px'; }
  const st={def,el:b,cd:b.querySelector('.cd'),num:b.querySelector('.num'),t:0};
  const press=e=>{ e.preventDefault(); e.stopPropagation(); b.classList.add('down'); fire(st); };
  const rel=e=>{ b.classList.remove('down'); };
  b.addEventListener('pointerdown',press); b.addEventListener('pointerup',rel); b.addEventListener('pointercancel',rel); b.addEventListener('pointerleave',rel);
  skWrap.appendChild(b); btns.push(st); return st;
}
const ultBtn=mkBtn(ULT,false); SK.forEach(d=>mkBtn(d,true));
let hp=1240,hpMax=1720,rs=0.8;
function fire(st){
  if(st.t>0) return; st.t=st.def.cd;
  if(navigator.vibrate) try{navigator.vibrate(8);}catch(_){}
  if(st.def.id==='ult'){ rs=Math.max(0,rs-0.3); } else rs=Math.max(0,rs-0.07);
  if(st.def.id==='c2') hp=Math.min(hpMax,hp+120);
  if(st.def.id==='c3') hp=Math.max(200,hp-60);
  pulse=0.6; if(st.def.id==='wpn'||st.def.id==='ult') swing=1;
}
let pulse=0, swing=0;
function updateBtns(dt){
  for(const s of btns){
    const small=s.def.id!=='ult';
    if(s.t>0){ s.t=Math.max(0,s.t-dt); s.el.classList.add('cool'); s.el.classList.remove('ready'); s.cd.style.setProperty('--p',(100*s.t/s.def.cd)+'%'); s.num.textContent=s.t>0?(s.t>=10||!small?Math.ceil(s.t):s.t.toFixed(1)):''; }
    else if(s.el.classList.contains('cool')){ s.el.classList.remove('cool'); s.cd.style.setProperty('--p','0%'); s.num.textContent=''; if(!small) s.el.classList.add('ready'); }
  }
  rs=Math.min(1,rs+dt*0.04);
  $('hpf').style.width=(100*hp/hpMax)+'%'; $('hpt').textContent=Math.round(hp).toLocaleString('en-US')+' / '+hpMax.toLocaleString('en-US'); $('rsf').style.width=(rs*100)+'%';
}

// floating joystick (left half) + swipe-to-dodge (right half)
const stick=$('stick'), knob=stick.querySelector('.knob'); const STICK_R=44;
let sId=null,sOx=0,sOy=0; const move={x:0,y:0};
function setStick(px,py){ let dx=px-sOx,dy=py-sOy; const l=Math.hypot(dx,dy); if(l>STICK_R){ dx*=STICK_R/l; dy*=STICK_R/l; } knob.style.transform='translate('+dx+'px,'+dy+'px)';
  const m=Math.min(1,Math.hypot(dx,dy)/STICK_R); const dead=m<0.12?0:(m-0.12)/0.88; const a=Math.atan2(dy,dx); move.x=Math.cos(a)*dead; move.y=Math.sin(a)*dead; }
const zl=$('touchL');
zl.addEventListener('pointerdown',e=>{ if(sId!==null) return; e.preventDefault(); sId=e.pointerId; zl.setPointerCapture(sId); sOx=e.clientX; sOy=e.clientY;
  stick.style.left=sOx+'px'; stick.style.top=sOy+'px'; stick.classList.add('on'); $('ghost').classList.add('hide'); knob.style.transform='translate(0,0)'; });
zl.addEventListener('pointermove',e=>{ if(e.pointerId===sId){ e.preventDefault(); setStick(e.clientX,e.clientY); } });
const endStick=e=>{ if(e.pointerId===sId){ sId=null; move.x=move.y=0; stick.classList.remove('on'); } };
zl.addEventListener('pointerup',endStick); zl.addEventListener('pointercancel',endStick);
const zr=$('touchR'); let dg=null;
zr.addEventListener('pointerdown',e=>{ e.preventDefault(); dg={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),done:false}; zr.setPointerCapture(e.pointerId); });
zr.addEventListener('pointermove',e=>{ if(!dg||e.pointerId!==dg.id||dg.done) return; const dx=e.clientX-dg.x,dy=e.clientY-dg.y;
  if(Math.hypot(dx,dy)>54 && performance.now()-dg.t<380){ dg.done=true; doDodge(dx,dy); } });
const endDg=e=>{ if(dg&&e.pointerId===dg.id) dg=null; }; zr.addEventListener('pointerup',endDg); zr.addEventListener('pointercancel',endDg);
function doDodge(dx,dy){ const l=Math.hypot(dx,dy); player.dodgeDir.set(dx/l,0,dy/l); player.dodge=0.26; const el=$('dodge'); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); $('hint').style.opacity=0; }
document.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault()));
setTimeout(()=>{ if(!qs.has('keephint')) $('hint').style.opacity=.0; },30000);
// keyboard for desktop testing
const keys={}; addEventListener('keydown',e=>keys[e.key.toLowerCase()]=1); addEventListener('keyup',e=>keys[e.key.toLowerCase()]=0);

// minimap
const mini=$('mini'), mg=mini.getContext('2d');
function drawMini(){
  const S=mini.width,c=S/2,sc=c/28; mg.clearRect(0,0,S,S); mg.save(); mg.beginPath(); mg.arc(c,c,c-2,0,6.283); mg.clip();
  mg.fillStyle='#0b0e12'; mg.fillRect(0,0,S,S);
  mg.strokeStyle='rgba(201,154,74,.10)'; mg.lineWidth=1; for(let r=10;r<=30;r+=10){ mg.beginPath(); mg.arc(c,c,r*sc,0,6.283); mg.stroke(); }
  const px=player.pos.x,pz=player.pos.z,h=T/2;
  const w=v=>((v+h)%T+T)%T-h;
  mg.fillStyle='rgba(20,34,52,.9)'; for(const p of propPts.pools){ const x=c+w(p[0]-px)*sc,y=c+w(p[1]-pz)*sc; mg.beginPath(); mg.ellipse(x,y,p[2]*sc,p[2]*.7*sc,0,0,6.283); mg.fill(); }
  mg.fillStyle='rgba(120,128,140,.75)'; for(const p of propPts.rocks){ const x=c+w(p[0]-px)*sc,y=c+w(p[1]-pz)*sc; mg.fillRect(x-1.5,y-1.5,3,3); }
  mg.fillStyle='rgba(130,240,200,.7)'; for(const p of propPts.lichen){ const x=c+w(p[0]-px)*sc,y=c+w(p[1]-pz)*sc; mg.fillRect(x,y,1.5,1.5); }
  mg.restore();
  mg.save(); mg.translate(c,c); mg.rotate(player.yaw*-1+Math.PI); /* arrow points the way the burden faces: up = -z */
  mg.fillStyle='#e8dfc8'; mg.beginPath(); mg.moveTo(0,-8); mg.lineTo(5.5,6); mg.lineTo(0,3); mg.lineTo(-5.5,6); mg.closePath(); mg.fill(); mg.restore();
  mg.fillStyle='rgba(232,223,200,.8)'; mg.font='bold 13px sans-serif'; mg.textAlign='center'; mg.fillText('N',c,15);
}

// ---------------- measure (for the level designer) ----------------
function measure(){
  camera.updateMatrixWorld(true); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  const P=player.pos, out={};
  const hit=(nx,ny)=>{ rayFromNdc(nx,ny); return hitGround(); };
  const mid=(scene.fog.near+scene.fog.far)/2, f90=scene.fog.near+0.9*(scene.fog.far-scene.fog.near), f25=scene.fog.near+0.25*(scene.fog.far-scene.fog.near);
  const atDepth=(nx,depth)=>{ // walk down the screen column until the ground view-depth passes 'depth'
    let lo=-1,hi=1; for(let i=0;i<30;i++){ const m=(lo+hi)/2; const h=hit(nx,m); if(h&&viewDepth(h)<=depth) lo=m; else hi=m; } const h=hit(nx,(lo+hi)/2); return h; };
  const top=hit(0,1), topLimit=top||null; // top row (null = sky)
  out.horizonScreenYpct=Math.round((1-(window.__horizonNdc+1)/2)*100);
  const fwd=h=>h?+(P.z-h.z).toFixed(1):null;
  const c25=atDepth(0,f25), c50=atDepth(0,mid), c90=atDepth(0,f90);
  out.aheadClearM=fwd(c25); out.aheadHalfFogM=fwd(c50); out.aheadNearFullFogM=fwd(c90);
  out.aheadToHorizonM=top?fwd(top):fwd(hit(0,window.__horizonNdc-0.004));
  const bot=hit(0,-1); out.behindM=bot?+(bot.z-P.z).toFixed(1):null;
  // character row
  const cp=player.pos.clone().project(camera); const row=hit(-1,cp.y), rowR=hit(1,cp.y);
  out.besideAtCharacterEachSideM=row&&rowR?+((Math.abs(P.x-row.x)+Math.abs(rowR.x-P.x))/2).toFixed(1):null;
  const w=(h0,h1)=>h0&&h1?+Math.abs(h1.x-h0.x).toFixed(1):null;
  out.totalWidthAtCharacterM=w(row,rowR);
  const a10=(()=>{ // screen row where ground is 10 m ahead of the player
    let lo=-1,hi=1; for(let i=0;i<28;i++){ const m=(lo+hi)/2; const h=hit(0,m); if(h&&P.z-h.z<=10) lo=m; else hi=m; } return (lo+hi)/2; })();
  out.totalWidthAt10mAheadM=w(hit(-1,a10),hit(1,a10));
  out.totalWidthAtHalfFogM=w(atDepth(-1,mid),atDepth(1,mid));
  out.bottomEdgeWidthM=w(hit(-1,-1),hit(1,-1));
  out.characterScreenYpct=Math.round((1-(cp.y+1)/2)*100);
  const head=player.pos.clone().add(new THREE.Vector3(0,1.9,0)).project(camera), feet=player.pos.clone().project(camera);
  out.characterHeightPx=Math.round((head.y-feet.y)/2*innerHeight);
  out.camera={pitchDeg:CFG.pitch,fovDeg:CFG.fov,distM:CFG.dist,heightM:+(CFG.dist*Math.sin(CFG.pitch*Math.PI/180)).toFixed(2),aheadLookM:+AHEAD.toFixed(2)};
  out.bend={k:CFG.k,startM:CFG.ds,dropAt10mM:+bendDrop(0,-10).toFixed(2),dropAt20mM:+bendDrop(0,-20).toFixed(2),dropAt30mM:+bendDrop(0,-30).toFixed(2)};
  out.fog={near:+scene.fog.near.toFixed(1),far:+scene.fog.far.toFixed(1)};
  out.viewport=[innerWidth,innerHeight];
  return out;
}
window.__hud={measure,CFG,player,move,fire:(i)=>fire(btns[i]),btns};

// ---------------- resize / loop ----------------
function resize(){
  const w=innerWidth,h=innerHeight; renderer.setSize(w,h,false); camera.aspect=w/h; camera.fov=CFG.fov; camera.updateProjectionMatrix();
  solveAhead(); camPos.set(player.pos.x,0,player.pos.z); updateCamera(); updateHorizon();
  if(burden) burden.setBodyOutline(1.5,CFG.dist,h/2/Math.tan(CFG.fov*Math.PI/360));
}
addEventListener('resize',resize); addEventListener('orientationchange',()=>setTimeout(resize,200));
const clock=new THREE.Clock(); let frames=0, fpsT=0, fpsN=0, fps=0;
function tick(){
  requestAnimationFrame(tick);
  const dt=Math.min(clock.getDelta(),0.1);
  // input -> world (camera yaw is fixed: screen-up = -z, screen-right = +x)
  let mx=move.x,my=move.y; if(keys.a||keys.arrowleft) mx-=1; if(keys.d||keys.arrowright) mx+=1; if(keys.w||keys.arrowup) my-=1; if(keys.s||keys.arrowdown) my+=1;
  const ml=Math.hypot(mx,my); if(ml>1){ mx/=ml; my/=ml; }
  let vx=mx*CFG.speed, vz=my*CFG.speed;
  if(player.dodge>0){ player.dodge-=dt; vx+=player.dodgeDir.x*13; vz+=player.dodgeDir.z*13; }
  player.pos.x+=vx*dt; player.pos.z+=vz*dt;
  const mv=Math.hypot(mx,my);
  if(mv>0.05||player.dodge>0){ const want=Math.atan2(vx,vz); let d=want-player.yaw; d=Math.atan2(Math.sin(d),Math.cos(d)); player.yaw+=d*(1-Math.exp(-12*dt)); }
  if(burden){ burden.root.position.copy(player.pos); burden.root.rotation.y=player.yaw; burden.mixer.update(dt*(mv>0.05?1.25:1)); }
  camPos.lerp(player.pos,1-Math.exp(-16*dt));
  updateCamera();
  BU.uPlayer.value.set(player.pos.x,player.pos.z);
  const sx=Math.round(player.pos.x/2)*2, sz=Math.round(player.pos.z/2)*2;
  ground.position.set(sx,0,sz); gtex.offset.set(-sx/TEXW,sz/TEXW);
  moon.position.set(player.pos.x-5,9,player.pos.z-6); moon.target.position.copy(player.pos); moon.target.updateMatrixWorld();
  lamp.position.set(player.pos.x+0.6,1.2,player.pos.z+1.6); lamp.intensity=2.0+Math.sin(performance.now()/260)*0.25+pulse*3; pulse=Math.max(0,pulse-dt*2);
  skyU.uHor.value.copy(FOG_COL);
  updateBtns(dt);
  renderer.render(scene,camera);
  frames++; fpsN++; fpsT+=dt; if(fpsT>0.5){ fps=fpsN/fpsT; fpsN=0; fpsT=0; if(qs.has('dbg')) $('dbg').textContent='fps '+fps.toFixed(0)+'\npos '+player.pos.x.toFixed(1)+','+player.pos.z.toFixed(1); }
  if(frames%6===0) drawMini();
  if(frames===4&&burden) window.__ready=true;
}
async function boot(){
  resize();
  burden=await loadBurden(renderer,{base:'./models/',onProgress:p=>$('loadbar').style.width=(p*100)+'%',widths:{body:0.02,head:0.005,beard:0.009}});
  scene.add(burden.root);
  // the hammer is not needed to hide anything; keep the locked v4 pose
  burden.mixer.update(0.0001);
  resize();
  $('load').style.opacity=0; setTimeout(()=>$('load').style.display='none',500);
  window.__burden=burden; window.__info=()=>({calls:renderer.info.render.calls,tris:renderer.info.render.triangles,texMode:burden.texMode,dpr:DPR,fps,errors:window.__errors});
  tick();
}
boot().catch(fail);
