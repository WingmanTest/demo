import {createBag} from './bag.js?v=20finish';
import {bus} from 'sh/events';
import {visualItem} from './forms.js?v=19';
import {wardrobe} from './world.js?v=19';
import {outfit,showHelm,toggleHelm} from './appearance19.js?v=1';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {gearIdle} from './upright.js';
import {ITEMS,SLOT_NAMES,formatCoin,getItemPerk} from 'sh/rpg';
import {createStances} from './rest.js?v=19';

import {layout} from './layout.js?v=20finish';

export function createGearPanel({rpg,skills,player,close,openTab}) {
const host=document.createElement('div');
host.id='gear20';
const view=host.attachShadow({mode:'open'});
view.innerHTML=layout;
const $=s=>view.querySelector(s),stage=$('#stage'),fields=['shoulders','trinket','chest','wrists','feet','weapon'];
const data={shoulders:0,jerkin:1,boots:2,hammer:3,wrists:4,lantern_charm:5,otis_sword:6,peatcutter_axe:7,corded_girdle:8,grist_iron_knife:6};
const original={weapon:'hammer',chest:'jerkin',shoulders:'shoulders',wrists:'wrists',feet:'boots',trinket:'lantern_charm'};
const DEFAULT_YAW=.105;
let slot='weapon',pick=null,tab='Gear',yaw=DEFAULT_YAW,zoom=false,ready=false,timer,active=false,frameId=0;
const visual=id=>visualItem(id,skills);
// Burden's starter uses a legacy sword ID. Follow the skill engine without changing the save.
const itemLabel=id=>id==='otis_sword'&&visual(id)==='hammer'?'Burden Hammer':ITEMS[id]?.name;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,40),root=new T.Group();
scene.add(root);
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));stage.append(renderer.domElement);
scene.add(new T.HemisphereLight(0xfff4ed,0x8486a4,1.19));
function sun(x,y,z,c,i){const s=new T.DirectionalLight(c,i);s.position.set(x,y,z);scene.add(s)}
sun(-3,5,4,0xffe2c3,2.5);sun(3,3,-3,0xc5dfff,5.2);sun(3,1,2,0xcecdff,.67);

let mixer,avatar,dress,hammer,stances,equippedWeapon;
const mark=(s)=>{clearTimeout(timer);const span=document.createElement('span');span.textContent=s;$('#note').replaceChildren(span);timer=setTimeout(()=>$('#note').innerHTML='',1600)};
function tile(id,empty=false){
 if(visual(id)==='spear')return '<i class="tile"><svg aria-hidden="true" viewBox="0 0 64 64" style="width:100%;background:#100e14"><path d="M7 57L40 24" stroke="#bb7952" stroke-width="5"/><path d="M10 55L39 26" stroke="#573324" stroke-width="2"/><path d="M7 52L12 57M29 30L34 35M33 26L38 31" stroke="#e1b772" stroke-width="3"/><path fill="#a2a7b4" stroke="#dde1e3" d="M28 23L39 10L59 5L39 18ZM41 36L54 25L59 5L46 25Z"/><path fill="#6ed5be" d="M35 29L40 19L52 12L45 24Z"/></svg></i>';
 const n=data[visual(id)]??data[original[ITEMS[id]?.slot]]??0;return '<i class="tile '+(empty?'empty':'')+'"><i class="icon" style="--x:'+(n%3*50)+'%;--y:'+Math.floor(n/3)*50+'%"></i></i>';
}
function fit(){
 const eq=outfit(rpg,skills);
 equippedWeapon=eq.weapon;
 dress(eq);
}
function prepare(gltf){
 avatar=gltf.scene;root.add(avatar);avatar.updateMatrixWorld(true);
 hammer=avatar.getObjectByName('Hammer');
 const originals=[];avatar.traverse(m=>{if(m.isMesh)originals.push(m)});
 for(const m of originals){
 const name=m.name,mat=m.material;
 mat.metalness*=.53;mat.roughness=Math.max(.46,mat.roughness);m.frustumCulled=false;
 if(name==='Head'){mat.color.multiplyScalar(1.44);mat.roughness=.75}
 if(name==='Iris'){mat.color.multiplyScalar(1.32);mat.roughness=.29}
 if(name==='Groom13'){mat.color.multiplyScalar(2.2);mat.roughness=.63}
 }
 const rest=gearIdle(avatar,gltf.animations);
 mixer=new T.AnimationMixer(avatar);
 mixer.clipAction(rest).play();
 mixer.update(.02);root.updateMatrixWorld(true);
 let bb=new T.Box3();avatar.traverse(m=>{if(m.isSkinnedMesh&&m!==hammer){m.skeleton.update();bb.expandByObject(m,true)}});
 const h=bb.max.y-bb.min.y;root.scale.setScalar(1.92/h);avatar.position.y-=bb.min.y;avatar.position.x-=(bb.max.x+bb.min.x)/2;
 dress=wardrobe(avatar,new T.MeshStandardMaterial({roughness:.91,side:T.DoubleSide}),
   new T.MeshStandardMaterial({vertexColors:true,roughness:.67,metalness:.14,side:T.DoubleSide}));
 stances=createStances(avatar,hammer,root);
 ready=true;$('#notice').hidden=true;host.dataset.ready='true';if(active){refresh();draw(performance.now())}
}
function setView(){
 const w=stage.clientWidth,h=stage.clientHeight; if(!active||!w||!h)return;
 if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
 const half=zoom?.62:Math.max(1.21,1.055*h/w),y=zoom?({shoulders:1.46,chest:1.27,feet:.44,weapon:1.37,wrists:1.17,trinket:1.01}[slot]):1.105;
 camera.left=-half*w/h;camera.right=-camera.left;camera.top=half;camera.bottom=-half;camera.position.set(0,y+.035,6);camera.lookAt(0,y,0);camera.updateProjectionMatrix();
 $('#shadow').hidden=zoom;
}
let last=0;
function draw(t=0){
 if(!ready)return;
 const dt=Math.max(0,Math.min((t-last)/1000,.05));last=t;
 stances.reset();
 mixer.update(dt*.85);
 stances.apply(equippedWeapon);
 root.rotation.y=yaw;
 renderer.render(scene,camera);
}
function animate(t){
 if(!active)return;
 if(ready&&tab==='Gear'&&!document.hidden&&t-last>=33)draw(t);
 frameId=requestAnimationFrame(animate);
}
function comparison(id) {
 const next=rpg.previewEquip(id), result=[];
 if(!next)return result;
 const now=rpg.getStats();
 for(const [key,title] of Object.entries({attack:'Attack',defense:'Defense',maxHp:'Max HP',critChance:'Crit'})){
   const fmt=n=>key==='critChance'?+(n*100).toFixed(2)+'%':String(n);
   if(fmt(next[key])!==fmt(now[key]))result.push({
     text:title+' '+fmt(now[key])+' → '+fmt(next[key]), gain:next[key]>now[key]
   });
 }
 return result;
}
const bag=createBag(tile,visual,itemLabel,player,comparison);
function drawList(){
 const panel=$('#other'),snapshot=rpg.getSnapshot();
 const oldScroll=panel.scrollTop;panel.classList.toggle('bag',tab==='Bag');
 panel.innerHTML='<div class="links">'+(skills?'<button data-open="skills">Skills</button>':'')+'<button data-open="save">Save &amp; Audio</button></div>';
 function el(parent,tag,content,cls){
  const node=document.createElement(tag);if(cls)node.className=cls;
  if(content!=null)node.textContent=content;parent.append(node);return node;
 }
 const stats=snapshot.stats;
 if(tab==='Stats'){
   const card=el(panel,'section',null,'stats20');
   const eq=Object.values(snapshot.equipment).filter(Boolean);
   const head=el(card,'header',null);
   el(head,'strong',skills?.classes?.[skills.getClass()]?.name||'Character');
   el(head,'span','Level '+snapshot.level+' · '+eq.length+' / '+fields.length+' equipped');
   function meter(title,value,max,cls){
     const bar=el(card,'div',null,'meter '+cls);
     const label=el(bar,'div',title);
     el(label,'b',max?value+' / '+max:'Max level');
     el(bar,'i').style.width=(max?Math.min(100,100*value/max):100)+'%';
   }
   meter('Health',Math.max(0,Math.ceil(player.hp)),player.maxHp,'hp');
   meter('Experience',snapshot.xp,snapshot.xpToNext,'xp');
   const table=el(card,'table'),tr=el(el(table,'thead'),'tr'),body=el(table,'tbody');
   const {base,gear}=snapshot.statBreakdown;
   const rows={maxHp:'Max HP',attack:'Attack',defense:'Defense',critChance:'Crit chance'};
   const extra=k=>stats[k]-base[k]-gear[k];
   const other=Object.keys(rows).some(k=>Math.abs(extra(k))>1e-6);
   for(const label of ['Combat','Base','Gear',...(other?['Other']:[]),'Total'])el(tr,'th',label);
   for(const [key,title] of Object.entries(rows)){
     const row=el(body,'tr');
     const fmt=v=>key==='critChance'?+(v*100).toFixed(2)+'%':String(+v.toFixed(2));
     const bonus=v=>Math.abs(v)<1e-6?'—':(v>0?'+':'')+fmt(v);
     el(row,'th',title);
     el(row,'td',fmt(base[key]));
     el(row,'td',bonus(gear[key]),gear[key]>0?'added':'');
     if(other)el(row,'td',bonus(extra(key)));
     el(row,'td',fmt(stats[key]));
   }
   if(other)el(card,'small','Other includes temporary effects, world bonuses and stat caps.');
   const perks=eq.filter(id=>getItemPerk(id));
   el(card,'h3','Active perks');
   if(!perks.length)el(card,'small','Equip gear with a perk to activate it.');
   for(const id of perks){
     const pk=getItemPerk(id),line=el(card,'article');
     el(line,'b',pk.title);
     el(line,'span',itemLabel(id));
     el(line,'small',pk.desc);
   }
   panel.append(panel.querySelector('.links'));
 }else{
   bag.draw(panel,snapshot,el);
   panel.append(panel.querySelector('.links'));
 }
 panel.scrollTop=oldScroll;
}
function refresh(){
 if(!active)return;
 $('#helm').checked=!showHelm();
 const eq=rpg.getEquipment(),gear=eq[slot];
 const options=Object.keys(ITEMS).filter(k=>ITEMS[k].slot===slot&&(gear===k||rpg.getCount(k)>0));
 if(!options.includes(pick))pick=gear||options[0]||null;
 const it=ITEMS[pick],current=!!it&&pick===gear;
 $('#level span').textContent=rpg.getLevel();
 $('#coinCount').textContent=formatCoin(rpg.getSnapshot().copper);   // money count lives in the bag / inventory screen (moved off the HUD)
 $('#slots').innerHTML=fields.map(k=>'<button data-slot="'+k+'" aria-pressed="'+(slot===k)+'" class="slot '+(slot===k?'on':'')+'" aria-label="'+SLOT_NAMES[k]+', '+(itemLabel(eq[k])||'Empty')+'">'+tile(eq[k]||original[k],!eq[k])+'<span>'+SLOT_NAMES[k]+'</span></button>').join('');
 $('#options').innerHTML=options.map(k=>'<button data-item="'+k+'" class="item '+(pick===k?'on':'')+'" aria-label="'+itemLabel(k)+'" aria-pressed="'+(pick===k)+'">'+tile(k)+(gear===k?'<b class="check">✓</b>':'')+'</button>').join('');
 $('#tag').textContent=SLOT_NAMES[slot]+'   ·   '+(!it?'Empty':current?'Equipped':'In bag');
 $('#title').textContent=itemLabel(pick)||'Nothing equipped';
 const pk=pick?getItemPerk(pick):null;
 const bonus=$('#bonus');bonus.replaceChildren();
 if(it&&!current){
   const other=document.createElement('small');
   other.textContent='Wearing · '+(itemLabel(gear)||'Empty slot');
   bonus.append(other);
 }
 const changes=it&&!current?comparison(pick):[];
 for(const {text,gain} of changes){
   const entry=document.createElement(gain?'b':'span');
   entry.textContent=text;entry.className='difference';bonus.append(entry);
 }
 if(!changes.length){
   const summary=it?.stats?Object.entries(it.stats).map(([k,v])=>k==='critChance'?'+'+(v*100).toFixed(2).replace(/\.00$/,'')+'% Crit':'+'+v+' '+({maxHp:'Max HP',attack:'Attack',defense:'Defense'}[k]||k)).join(' · '):'';
   bonus.append(!it?'No matching items in your bag.':current?summary||'No stat bonuses':'No stat change');
 }
 if(pk){
   const name=document.createElement('b');name.textContent=pk.title;
   bonus.append(document.createElement('br'),name,' · '+pk.desc);
 }
 $('#action span').textContent=!it?'View bag':current?'Unequip':'Equip';
 $('#other').hidden=tab==='Gear';
 for(const id of ['#spinbar','#slots','footer','#stage'])$(id).hidden=tab!=='Gear';
 $('#notice').hidden=ready||tab!=='Gear';
 view.querySelectorAll('nav button').forEach(b=>{
   b.className=b.textContent===tab?'selected':'';
   b.setAttribute('aria-pressed',String(b.textContent===tab));
 });
 if(tab!=='Gear')drawList();
 $('main').classList.toggle('focus',zoom);
 if(ready&&tab==='Gear'){fit();setView()}
}
$('#helm').addEventListener('change',()=>{
 toggleHelm();
 if(ready)fit();
 mark(showHelm()?'Helmet shown':'Helmet hidden');
});
view.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||!active)return;
 if(b.id==='closeGear'){close();return}
 if(b.dataset.open){openTab(b.dataset.open);return}
 $('#note').replaceChildren();
 if(bag.click(b)){refresh();return}
 if(b.dataset.wear){rpg.equip(b.dataset.wear);return}
 if(b.dataset.slot){slot=b.dataset.slot;pick=null}
 else if(b.dataset.item){pick=b.dataset.item;slot=ITEMS[pick].slot;tab='Gear';zoom=false}
 else if(b.dataset.use){rpg.useItem(b.dataset.use)}
 else if(b.closest('nav')){tab=b.textContent;zoom=false;$('#other').scrollTop=0}
 else if(b.id==='action'){
  if(!pick){tab='Bag';zoom=false}
  else {
   const id=pick,current=rpg.getEquipment()[slot]===id;
   const result=current?rpg.unequip(slot):rpg.equip(id);
   if(result.ok)mark((current?'Removed · ':'Equipped · ')+itemLabel(id));
  }
 }else if(b.id==='zoom'){zoom=!zoom}
 else if(b.id==='left'||b.id==='right')yaw+=(b.id==='left'?-1:1)*Math.PI/4;
 refresh();
});
let hold;stage.onpointerdown=e=>{hold=[e.clientX,yaw];stage.setPointerCapture(e.pointerId)};
stage.onpointermove=e=>{if(hold)yaw=hold[1]+(e.clientX-hold[0])*Math.PI*2/stage.clientWidth};
stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=()=>hold=null;
stage.ondblclick=()=>{zoom=!zoom;refresh()};
bus.on('skills:loadout',refresh);
const resize=new ResizeObserver(()=>setView());
let unsubscribe;
const escape=e=>{if(e.key==='Escape')close()};
function hidePanel(){
 if(!active)return;
 active=false;cancelAnimationFrame(frameId);unsubscribe?.();resize.disconnect();
 clearTimeout(timer);hold=null;host.remove();window.removeEventListener('keydown',escape);
}
function show(drawer){
 if(active)return;
 bag.reset();active=true;slot='weapon';pick=null;yaw=DEFAULT_YAW;zoom=false;tab='Gear';
 drawer.replaceChildren(host);$('#note').replaceChildren();
 resize.observe(stage);window.addEventListener('keydown',escape);
 unsubscribe=rpg.onChange(refresh);refresh();setView();
 frameId=requestAnimationFrame(animate);
}
new GLTFLoader().loadAsync('./assets/burden/human13.glb').then(prepare).catch(err=>{
 console.warn('[Gear] model unavailable',err);
 $('#notice').textContent='3D preview unavailable';
});
return {show,hide:hidePanel};
}
