import {THREE,loadBurden} from './burden_common_v2.js?v=4b';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {Groom} from './groom_core_v2.js?v=4b';
import {HAIR,BEARD,buildHair,buildBeard,buildEars,hairMaterial} from './groom_styles_v2.js?v=4b';
import {makeSkinUniforms,patchSkin,FacePaint,EyePaint,BROWS,EYES} from './looks_v2.js?v=4b';
const qs=new URLSearchParams(location.search); const $=id=>document.getElementById(id);
window.__errors=[]; addEventListener('error',e=>window.__errors.push(String(e.message||e)));
addEventListener('unhandledrejection',e=>window.__errors.push('rej:'+(e.reason&&e.reason.message||e.reason)));
if(qs.has('safe')) document.documentElement.classList.add('sim');
function fail(e){ console.error(e); const b=$('err'); b.style.display='block'; b.textContent='Could not start: '+(e&&e.message||e); $('load').style.display='none'; }

// ---------------- data ----------------
const FACES={
 human:[ {id:'weathered',name:'Weathered',sub:'Scarred brow',m:{},scar:true},{id:'cleancut',name:'Clean-cut',sub:'Unmarked',m:{}},{id:'heavybrow',name:'Heavy Brow',sub:'Brooding',m:{face_brow_heavy:1,face_jaw_wide:0.2}},
   {id:'squarejaw',name:'Square Jaw',sub:'Broad chin',m:{face_jaw_wide:1}},{id:'gaunt',name:'Gaunt',sub:'Hollow cheeks',m:{face_gaunt:1,face_brow_heavy:0.25}},{id:'brute',name:'Brute',sub:'Jaw and brow',m:{face_jaw_wide:0.85,face_brow_heavy:0.85}} ],
 eryndor:[ {id:'keen',name:'Keen',sub:'Fine-boned',m:{face_gaunt:0.3}},{id:'hollow',name:'Hollow',sub:'Starved cheeks',m:{face_gaunt:1}},{id:'stern',name:'Stern',sub:'Set brow',m:{face_brow_heavy:0.8,face_gaunt:0.2}},
   {id:'regal',name:'Regal',sub:'Long jaw',m:{face_jaw_wide:0.55,face_gaunt:0.45}},{id:'fierce',name:'Fierce',sub:'Brow and bone',m:{face_brow_heavy:0.9,face_gaunt:0.6,face_jaw_wide:0.3}},{id:'scarred',name:'Scarred',sub:'Old wound',m:{face_gaunt:0.3},scar:true} ]};
const SKIN={
 human:[['Ashen',[1.12,1.34,1.55],'#d9c6b8'],['Fair',[1.06,1.17,1.25],'#c9a58b'],['Weathered',[1,1,1],'#a9835f'],['Tanned',[0.84,0.70,0.58],'#8a5f3f'],['Umber',[0.52,0.34,0.27],'#61402b'],['Deep',[0.30,0.21,0.19],'#3d291f']],
 eryndor:[['Midnight',[0.19,0.23,0.42],'#232a47'],['Abyss',[0.12,0.14,0.26],'#151a2c'],['Indigo',[0.24,0.21,0.47],'#2c2550'],['Slate',[0.27,0.32,0.45],'#323a4e'],['Dusk',[0.30,0.21,0.40],'#352743'],['Storm',[0.33,0.36,0.43],'#3b3f4a']]};
const HAIRCOL={
 human:[['Black','#1d1814'],['Dark Brown','#3a2516'],['Chestnut','#5b371d'],['Auburn','#76351a'],['Ash Blond','#9a8865'],['Grey','#8b8681']],
 eryndor:[['Raven','#111116'],['Midnight','#171d38'],['Violet','#33224d'],['Silver','#c9cdd9'],['Ash','#6d7079'],['Indigo','#252c5e']]};
const MARKS=[
 {id:'riven',name:'Riven',sub:'Branching veins',u:{amt:1.0,mk1:[17,0.022,1,0.55],mk2:[0.14,0.09,1,0],mk3:[0,0,0,1]}},
 {id:'starfall',name:'Starfall',sub:'Night-sky specks',u:{amt:1.1,mk1:[15,0.014,0.4,0.5],mk2:[0.42,0.13,1,3.1],mk3:[0,0,0,1.2]}},
 {id:'lattice',name:'Lattice',sub:'Geometric lines',u:{amt:0.9,mk1:[16,0.02,0.0,0.2],mk2:[0.1,0.09,0.85,5.3],mk3:[0.7,0,0,0.8]}},
 {id:'tidal',name:'Tidal',sub:'Flowing bands',u:{amt:0.9,mk1:[14,0.02,0.15,0.5],mk2:[0.1,0.09,1,7.7],mk3:[0,0.55,0,0.8]}},
 {id:'crowned',name:'Crowned',sub:'Around the eyes',u:{amt:1.2,mk1:[19,0.03,1,0.6],mk2:[0.22,0.11,1,2.2],mk3:[0,0,1,0.7]}},
 {id:'faint',name:'Faint',sub:'Patchy, subtle',u:{amt:0.55,mk1:[15,0.018,0.8,0.55],mk2:[0.1,0.08,0.55,9.1],mk3:[0,0,0,0.6]}}];
const NAMES={human:['Aldric','Bram','Corwin','Edda','Garrick','Halden','Merek','Osric','Rowan','Tamsin','Wulfric','Brannoc','Isolde','Cade'],
 eryndor:['Vaelith','Sorrin','Ithrae','Kaelen','Nysera','Thalion','Eryss',"Vey'ra",'Ashrel','Lunath','Saelin','Oriven','Mirae','Tavren']};
// BROWCOL: 6 brow colours per race, same palette as that race's hair colours so "match hair" lines up exactly. bcol:null = follow hair colour until a brow swatch is picked.
const BROWCOL={human:HAIRCOL.human,eryndor:HAIRCOL.eryndor};
const ST={race:'human',human:{face:0,eyes:1,brows:0,bcol:null,hair:0,hcol:1,beard:2,skin:2},eryndor:{face:0,eyes:0,brows:0,bcol:null,hair:0,hcol:0,beard:0,skin:0}};
const cur=()=>ST[ST.race];

// ---------------- renderer / scene (same studio rig as v1) ----------------
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:qs.has('shot')});
const DPR=Math.min(devicePixelRatio||1,qs.has('dpr')?+qs.get('dpr'):3); renderer.setPixelRatio(DPR);
renderer.setClearColor(0,0); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.3;
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
$('stage').appendChild(renderer.domElement); renderer.domElement.addEventListener('webglcontextlost',e=>e.preventDefault());
const scene=new THREE.Scene(); scene.fog=new THREE.FogExp2(0x0b0d12,0.03);
const pm=new THREE.PMREMGenerator(renderer); scene.environment=pm.fromScene(new RoomEnvironment(),0.04).texture; scene.environmentIntensity=0.32;
const camera=new THREE.PerspectiveCamera(30,1,0.05,60); scene.add(camera);
const key=new THREE.DirectionalLight(0xffc48a,3.1); key.position.set(-2.6,4.4,3.4); key.target.position.set(0,1.0,0); key.castShadow=true; key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{left:-1.7,right:1.7,top:2.4,bottom:-0.6,near:0.5,far:12}); key.shadow.bias=-0.0005; key.shadow.normalBias=0.025; key.shadow.radius=3; scene.add(key,key.target);
const rim=new THREE.DirectionalLight(0x8ea3d6,1.7); rim.position.set(3.2,2.6,-3.6); scene.add(rim);
const rim2=new THREE.DirectionalLight(0x8aa4d8,0.9); rim2.position.set(-3.4,1.6,-2.2); scene.add(rim2);
const faceFill=new THREE.DirectionalLight(0xffe0c0,0.0); faceFill.position.set(1.2,2.2,3.5); faceFill.target.position.set(0,1.7,0); scene.add(faceFill,faceFill.target);
scene.add(new THREE.HemisphereLight(0x2b3342,0x15110d,0.5));
const kick=new THREE.PointLight(0xff8a3c,0.8,4.2,2); kick.position.set(0.9,0.2,1.4); scene.add(kick);
(function(){ const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d'); const gr=g.createRadialGradient(128,128,0,128,128,128);
  gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.55,'rgba(255,255,255,.85)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,256,256);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(2.3,48),new THREE.MeshStandardMaterial({color:0x1a1a1d,roughness:.95,transparent:true,alphaMap:new THREE.CanvasTexture(c)})); disc.rotation.x=-Math.PI/2; disc.receiveShadow=true; scene.add(disc);
  const ring=new THREE.Mesh(new THREE.RingGeometry(0.78,0.8,64),new THREE.MeshBasicMaterial({color:0x4a3a22,transparent:true,opacity:.5})); ring.rotation.x=-Math.PI/2; ring.position.y=0.002; scene.add(ring);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(2.0,40),new THREE.ShadowMaterial({opacity:.6})); sh.rotation.x=-Math.PI/2; sh.position.y=0.004; sh.receiveShadow=true; scene.add(sh); })();

// ---------------- framing: body / bust / face ----------------
const FR={body:{ty:0.98,fitH:2.2,frac:0.96,pitch:0.10,c:0},bust:{ty:1.50,fitH:0.56,frac:0.94,pitch:0.07,c:1},face:{ty:1.70,fitH:0.40,frac:0.92,pitch:0.04,c:1}};
const HEADC=new THREE.Vector3(0,1.7,0.1); let centreAmt=0;
const S={yaw:0.35,vel:0,from:'body',to:'body',k:1,yawTarget:null};
let burden=null;
function frameCam(){
  const w=innerWidth,h=innerHeight,vpB=(document.body.classList.contains('naming')?$('naming'):$('panel')).getBoundingClientRect().top; const top0=(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat'))||0)+Math.round(h*0.105); const vpH=vpB-top0;
  const e=S.k*S.k*(3-2*S.k), A=FR[S.from], B=FR[S.to]; centreAmt=A.c+(B.c-A.c)*e;
  const need=f=>f.fitH*h/(vpH*f.frac)/(2*Math.tan(camera.fov*Math.PI/360));
  const d=Math.exp(Math.log(need(A))*(1-e)+Math.log(need(B))*e); const ty=A.ty+(B.ty-A.ty)*e, pt=A.pitch+(B.pitch-A.pitch)*e;
  camera.position.set(0,ty+d*Math.sin(pt),d*Math.cos(pt)); camera.lookAt(0,ty,0); camera.setViewOffset(w,h,0,h/2-(top0+vpH/2),w,h); camera.updateProjectionMatrix();
  const faceAmt=(S.to==='face'?e:0)+(S.from==='face'?1-e:0); faceFill.intensity=1.1*faceAmt; // hammer stays hidden in the creator
}
function goFrame(f){ if(S.to===f) return; S.from=S.k<1?S.to:S.to; S.from=S.to; S.to=f; S.k=0; $('zoom').classList.toggle('on',f==='face');
  if(f==='face'){ const TAU=Math.PI*2; let y=S.yaw%TAU; if(y>Math.PI)y-=TAU; if(y<-Math.PI)y+=TAU; S.yaw=y; S.yawTarget=0.22; } else if(f==='body') S.yawTarget=0.35; else S.yawTarget=0.5; }
function resize(){ renderer.setSize(innerWidth,innerHeight,false); camera.aspect=innerWidth/innerHeight; camera.clearViewOffset(); frameCam(); }
addEventListener('resize',resize); addEventListener('orientationchange',()=>setTimeout(resize,200));
const view=$('view'); let drag=null;
view.addEventListener('pointerdown',e=>{ drag={id:e.pointerId,x:e.clientX}; S.vel=0; S.yawTarget=null; view.setPointerCapture(e.pointerId); $('drag').style.opacity=0; });
view.addEventListener('pointermove',e=>{ if(!drag||e.pointerId!==drag.id) return; const dx=e.clientX-drag.x; drag.x=e.clientX; const k=S.to==='face'?0.007:0.011; S.yaw+=dx*k; S.vel=dx*k*60; });
const up=e=>{ if(drag&&e.pointerId===drag.id) drag=null; }; view.addEventListener('pointerup',up); view.addEventListener('pointercancel',up);
document.addEventListener('touchmove',e=>{ if(!e.target.closest('#content')) e.preventDefault(); },{passive:false});
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault()));
$('zoom').addEventListener('click',()=>{ manualFrame=true; goFrame(S.to==='face'?(curTab==='hair'?'bust':'body'):'face'); });
let manualFrame=false, curTab='race';
const TABFRAME={race:'body',face:'face',eyes:'face',brows:'face',hair:'bust',beard:'face'};
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>selectTab(b.dataset.t)));
function selectTab(t){ curTab=t; document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('on',b.dataset.t===t)); document.querySelectorAll('.pane').forEach(p=>p.classList.toggle('on',p.id==='p_'+t)); $('content').scrollTop=0; manualFrame=false; goFrame(TABFRAME[t]); }

// ---------------- looks ----------------
let G=null, face=null, eyes=null, skinU=null, hairMat=null, ears=null; const hairCache={}, beardCache={}; let curHair=null, curBeard=null;
function applyMorphs(){ const r=ST.race, f=FACES[r][cur().face]; for(const n of ['face_brow_heavy','face_jaw_wide','face_gaunt']) burden.setMorph(n,f.m[n]||0); burden.setMorph('build_lean',r==='eryndor'?0.7:0); }
function hairColor(){ return HAIRCOL[ST.race][cur().hcol][1]; }
function browIdx(){ const c=cur(); return c.bcol===null?c.hcol:c.bcol; }
function paintFace(){ const r=ST.race, c=cur(); const f=FACES[r][c.face]; const bc=new THREE.Color(BROWCOL[r][browIdx()][1]); if(r==='human') bc.multiplyScalar(0.6);
  const beardId=r==='human'?BEARD[c.beard].id:'clean'; const stub=r==='human'?({clean:0,stubble:0.95,burden:0.45,trim:0.45,goatee:0.15,braided:0.4})[beardId]:0;
  face.draw({brow:BROWS[r][c.brows].s,browColor:'#'+bc.getHexString(),stubble:stub,scar:!!f.scar}); }
function applySkin(){ const r=ST.race, t=SKIN[r][cur().skin]; skinU.uDesat.value=r==='eryndor'?1:0; skinU.uTint.value.setRGB(t[1][0],t[1][1],t[1][2]); $('skinname').textContent=t[0];
  if(r==='eryndor'){ const m=MARKS[cur().beard].u; skinU.uMkAmt.value=m.amt; skinU.uMk1.value.set(...m.mk1); skinU.uMk2.value.set(...m.mk2); skinU.uMk3.value.set(...m.mk3); } else skinU.uMkAmt.value=0; }
function applyEyes(){ eyes.draw(EYES[ST.race][cur().eyes]); }
function gen(on){ $('gen').classList.toggle('show',on); }
function applyHair(){ const r=ST.race, h=HAIR[r][cur().hair]; const col=hairColor(); hairMat.color.set(col);
  const orig=burden.mats['Burden_Hair']; if(orig){ const c=new THREE.Color(col); const L=Math.max(0.05,(c.r+c.g+c.b)/3); orig.color.copy(c).multiplyScalar(Math.min(2.6,0.75/Math.max(L,0.12))*0.9); }
  if(curHair) curHair.meshes.forEach(m=>m.visible=false); curHair=null;
  burden.setPartVisible('Hair',!!h.orig);
  if(!h.orig){ const k=r+':'+h.id; if(!hairCache[k]){ const t0=performance.now(); hairCache[k]=buildHair(G,r,h.id,hairMat); console.log('hair',k,Math.round(performance.now()-t0)+'ms'); } curHair=hairCache[k]; curHair.meshes.forEach(m=>m.visible=true);
    curHair.meshes.forEach(m=>{ if(m.material&&m.material.transparent&&m.material!==hairMat) m.material.color.set(col); }); }
  $('hcname').textContent=HAIRCOL[r][cur().hcol][0]; }
function applyBeard(){ const r=ST.race; if(curBeard) curBeard.meshes.forEach(m=>m.visible=false); curBeard=null;
  if(r!=='human'){ burden.setPartVisible('Beard',false); return; }
  const b=BEARD[cur().beard]; burden.setPartVisible('Beard',b.id==='burden'); const orig=burden.mats['Burden_Hair'];
  if(['trim','goatee','braided'].includes(b.id)){ if(!beardCache[b.id]) beardCache[b.id]=buildBeard(G,b.id,hairMat); curBeard=beardCache[b.id]; curBeard.meshes.forEach(m=>m.visible=true); } }
function applyRace(){ const r=ST.race; document.querySelectorAll('.card').forEach(c=>c.classList.toggle('on',c.dataset.race===r));
  ears.meshes.forEach(m=>m.visible=r==='eryndor'); $('sub').textContent=(r==='human'?'Human':'Eryndor')+' · Burden'; $('tab_beard').textContent=r==='human'?'Beard':'Marks';
  $('beardnote').textContent=r==='human'?'':'Eryndor are beardless. Their hereditary star-marks glow instead.'; buildPanes(); applyAll(); }
function applyAll(){ applyMorphs(); applySkin(); paintFace(); applyEyes(); applyHair(); applyBeard(); }

// ---------------- UI ----------------
function tiles(id,list,key,onPick,dot){ const el=$(id); el.innerHTML=''; list.forEach((o,i)=>{ const b=document.createElement('button'); b.className='tile'+(cur()[key]===i?' on':'');
  b.innerHTML='<em>'+String(i+1).padStart(2,'0')+'</em>'+(dot?'<i style="background:'+dot(o)+'"></i>':'')+'<b>'+o.name+'</b><small>'+(o.sub||'')+'</small>';
  b.addEventListener('click',()=>{ cur()[key]=i; el.querySelectorAll('.tile').forEach((x,j)=>x.classList.toggle('on',j===i)); onPick(i); }); el.appendChild(b); }); }
function swatches(id,list,key,onPick){ const el=$(id); el.innerHTML=''; list.forEach((t,i)=>{ const b=document.createElement('button'); b.style.background=t[2]||t[1]; b.setAttribute('aria-label',t[0]); if(cur()[key]===i) b.classList.add('on');
  b.addEventListener('click',()=>{ cur()[key]=i; el.querySelectorAll('button').forEach((x,j)=>x.classList.toggle('on',j===i)); onPick(i); }); el.appendChild(b); }); }
function buildBrowSw(){ const r=ST.race; $('sw_brow').querySelectorAll('button').forEach((x,j)=>x.classList.toggle('on',j===browIdx())); $('bcname').textContent=BROWCOL[r][browIdx()][0]+(cur().bcol===null?' · matches hair':''); }
function buildPanes(){ const r=ST.race;
  swatches('sw_skin',SKIN[r],'skin',()=>applySkin()); buildBrowSw();
  tiles('t_face',FACES[r],'face',()=>{ applyMorphs(); paintFace(); });
  tiles('t_eyes',EYES[r],'eyes',()=>applyEyes(),o=>o.c);
  tiles('t_brows',BROWS[r],'brows',()=>paintFace());
  { const el=$('sw_brow'); el.innerHTML=''; BROWCOL[r].forEach((t,i)=>{ const b=document.createElement('button'); b.style.background=t[1]; b.setAttribute('aria-label','Brow '+t[0]); if(browIdx()===i) b.classList.add('on');
      b.addEventListener('click',()=>{ cur().bcol=i; buildBrowSw(); paintFace(); }); el.appendChild(b); }); }
  tiles('t_hair',HAIR[r],'hair',()=>{ gen(true); setTimeout(()=>{ applyHair(); gen(false); },30); });
  swatches('sw_hair',HAIRCOL[r],'hcol',()=>{ applyHair(); buildBrowSw(); paintFace(); });
  if(r==='human') tiles('t_beard',BEARD,'beard',()=>{ gen(true); setTimeout(()=>{ applyBeard(); paintFace(); gen(false); },30); });
  else tiles('t_beard',MARKS,'beard',()=>applySkin()); }
document.querySelectorAll('.card').forEach(c=>c.addEventListener('click',()=>{ if(ST.race===c.dataset.race) return; ST.race=c.dataset.race; gen(true); setTimeout(()=>{ applyRace(); gen(false); validate(); },30); }));
// naming step: Next opens a clean naming sheet; Back returns to the customize panel
let preNameFrame=null;
function setNaming(on){ document.body.classList.toggle('naming',on); $('naming').classList.toggle('show',on);
  if(on){ preNameFrame=S.to; manualFrame=true; if(S.to!=='body') goFrame('body'); }
  else { $('name').blur(); manualFrame=false; if(preNameFrame&&preNameFrame!==S.to) goFrame(preNameFrame); preNameFrame=null; }
  syncView(); }
$('next').addEventListener('click',()=>setNaming(true));
$('back').addEventListener('click',()=>setNaming(false));
function syncView(){ const el=document.body.classList.contains('naming')?$('naming'):$('panel'); const top=el.getBoundingClientRect().top; document.documentElement.style.setProperty('--pb',(innerHeight-top)+'px'); }
new ResizeObserver(()=>syncView()).observe($('panel')); new ResizeObserver(()=>syncView()).observe($('naming'));
// naming
const NAME_RE=/^[A-Za-z]+(['-][A-Za-z]+)?$/;
function cleanName(v){ v=v.replace(/[^A-Za-z'\- ]/g,'').replace(/\s+/g,''); v=v.replace(/(['-]).*?(['-])/,(m)=>m.slice(0,-1)); return v.charAt(0).toUpperCase()+v.slice(1).toLowerCase().replace(/(['-])([a-z])/,(m,a,b)=>a+b.toUpperCase()); }
function validate(){ const v=$('name').value; const h=$('hint'); const nm=$('nm');
  nm.textContent=v||'Unnamed'; nm.classList.toggle('empty',!v);
  if(!v){ h.className=''; h.textContent="3–16 letters · one ' or - allowed"; return false; }
  if(v.length<3){ h.className='bad'; h.textContent='At least 3 letters'; return false; }
  if(!NAME_RE.test(v)){ h.className='bad'; h.textContent="Letters only, with one ' or - inside the name"; return false; }
  h.className='ok'; h.textContent='✓ '+v+' fits the naming rules'; return true; }
$('name').addEventListener('input',()=>{ const el=$('name'); const p=el.selectionStart; const c=cleanName(el.value); if(c!==el.value){ el.value=c; try{ el.setSelectionRange(p,p); }catch(e){} } validate(); });
$('name').addEventListener('keydown',e=>{ if(e.key==='Enter') $('name').blur(); });
$('dice').addEventListener('click',()=>{ const L=NAMES[ST.race]; let n; do{ n=L[Math.floor(Math.random()*L.length)]; }while(n===$('name').value&&L.length>1); $('name').value=n; validate(); });
let tt=null; function toast(m){ const t=$('toast'); t.textContent=m; t.classList.add('show'); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('show'),2200); }
$('confirm').addEventListener('click',()=>{ if(!validate()){ const el=$('name'); el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); toast($('name').value?'That name breaks the naming rules':'Name your character first'); return; }
  $('name').blur(); const r=ST.race,c=cur(); $('s_nm').textContent=$('name').value; $('s_rc').textContent=(r==='human'?'Human':'Eryndor')+' · Burden';
  const rows=[['Skin',SKIN[r][c.skin][0]],['Face',FACES[r][c.face].name],['Eyes',EYES[r][c.eyes].name],['Brows',BROWS[r][c.brows].name+', '+BROWCOL[r][browIdx()][0]],['Hair',HAIR[r][c.hair].name+', '+HAIRCOL[r][c.hcol][0]],[r==='human'?'Beard':'Marks',(r==='human'?BEARD:MARKS)[c.beard].name]];
  $('s_dl').innerHTML=rows.map(x=>'<dt>'+x[0]+'</dt><dd>'+x[1]+'</dd>').join(''); $('sum').classList.add('show'); });
$('s_back').addEventListener('click',()=>$('sum').classList.remove('show'));
$('s_go').addEventListener('click',()=>{ $('sum').classList.remove('show'); toast('Mockup: '+$('name').value+' would wake in the prologue here'); });

// ---------------- loop ----------------
const clock=new THREE.Clock(); let frames=0;
function tick(){ requestAnimationFrame(tick); const dt=Math.min(clock.getDelta(),0.1);
  if(S.k<1){ S.k=Math.min(1,S.k+dt*2.6); }
  if(S.yawTarget!==null&&!drag){ S.yaw+=(S.yawTarget-S.yaw)*(1-Math.exp(-8*dt)); if(Math.abs(S.yawTarget-S.yaw)<0.002) S.yawTarget=null; }
  else if(!drag){ S.yaw+=S.vel*dt; S.vel*=Math.exp(-4*dt); }
  if(burden){ burden.root.rotation.y=S.yaw; const cx=HEADC.x*centreAmt, cz=HEADC.z*centreAmt, cs=Math.cos(S.yaw), sn=Math.sin(S.yaw); burden.root.position.set(-(cx*cs+cz*sn),0,-(-cx*sn+cz*cs));  }
  frameCam(); kick.position.set(Math.sin(performance.now()/1900)*0.15+0.9,0.2,1.4);
  renderer.render(scene,camera); frames++; if(frames===6&&burden) window.__ready=true; }
async function boot(){
  resize();
  burden=await loadBurden(renderer,{base:'./models/',tex:qs.get('tex'),onProgress:p=>$('loadbar').style.width=(p*90)+'%'});
  scene.add(burden.root); burden.root.updateMatrixWorld(true);
  skinU=makeSkinUniforms(); for(const k of ['Burden_Skin','Burden_Head']) if(burden.mats[k]){ burden.mats[k].color.setRGB(1,1,1); patchSkin(burden.mats[k],skinU); }
  face=new FacePaint(); eyes=new EyePaint(); await Promise.all([face.init(burden.mats['Burden_Head']),eyes.init(burden.mats['Burden_Eyes'])]);
  G=new Groom(burden); G.preparePose();
  { const hc=G.C.clone().applyMatrix4(G.Hm); HEADC.copy(hc); FR.face.ty=hc.y-0.005; FR.bust.ty=hc.y-0.09; console.log('headc',hc.x.toFixed(3),hc.y.toFixed(3),hc.z.toFixed(3)); }
  hairMat=hairMaterial('#3a2516');
  const earMat=new THREE.MeshStandardMaterial({color:new THREE.Color('#9c6e52'),roughness:0.7}); patchSkin(earMat,skinU); ears=buildEars(G,earMat); ears.meshes.forEach(m=>m.visible=false);
  // QA presets: ?race=eryndor&tab=hair&hair=2&hcol=1&face=3&eyes=1&brows=2&beard=4&skin=1&name=Aldric&zoom=face
  if(qs.get('race')==='eryndor') ST.race='eryndor';
  for(const k of ['face','eyes','brows','bcol','hair','hcol','beard','skin']) if(qs.has(k)) cur()[k]=+qs.get(k);
  applyRace(); if(qs.get('name')){ $('name').value=cleanName(qs.get('name')); } validate();
  if(qs.get('tab')) selectTab(qs.get('tab')); if(qs.get('zoom')){ goFrame(qs.get('zoom')); S.k=1; S.yaw=S.yawTarget??S.yaw; S.yawTarget=null; }
  if(qs.has('yaw')){ S.yaw=+qs.get('yaw'); S.yawTarget=null; }
  if(qs.get('step')==='name') setNaming(true); // after tab/zoom so the naming step keeps the full-body view
  $('loadbar').style.width='100%'; $('load').style.opacity=0; setTimeout(()=>$('load').style.display='none',500);
  window.__burden=burden; window.__S=S; window.__ST=ST; window.__G=G;
  window.__set=(o)=>{ if(o.race&&o.race!==ST.race){ ST.race=o.race; applyRace(); } for(const k of ['face','eyes','brows','bcol','hair','hcol','beard','skin']) if(k in o) cur()[k]=o[k]; buildPanes(); applyAll(); if(o.tab) selectTab(o.tab); if(o.zoom){ goFrame(o.zoom); S.k=1; } if('yaw' in o){ S.yaw=o.yaw; S.yawTarget=null; } if('name' in o){ $('name').value=o.name; validate(); } return true; };
  window.__info=()=>({calls:renderer.info.render.calls,tris:renderer.info.render.triangles,texMode:burden.texMode,clip:burden.clipName,idleRunning:burden.idle.isRunning(),idleTime:burden.idle.time,dpr:DPR,errors:window.__errors});
  tick(); setTimeout(()=>{ $('drag').style.opacity=0; },6000);
}
boot().catch(fail);
