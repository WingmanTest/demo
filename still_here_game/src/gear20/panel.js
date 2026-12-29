import {styleRig,loadParts} from '../visage33.js?v=34fit';
import {wind} from "../wind22.js";
import {createBag} from './bag.js?v=21bag';
import {bus} from 'sh/events';
import {itemView} from './items.js?v=1';
import {fitBurdenHammer} from './weaponScale.js?v=22carry';
import {wardrobe} from './world.js?v=22carry';
import {outfit,showHelm,toggleHelm} from './appearance19.js?v=1';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {gearIdle} from './upright.js';
import {ITEMS,SLOT_NAMES,formatCoin,getItemPerk} from 'sh/rpg';
import {createStances} from './rest.js?v=22carry';

import {layout} from './layout.js?v=35market';

export function createGearPanel({rpg,skills,player,close,openTab}) {
const host=document.createElement('div');
host.id='gear20';
const view=host.attachShadow({mode:'open'});
view.innerHTML=layout;
const $=s=>view.querySelector(s),stage=$('#stage'),fields=['shoulders','trinket','chest','wrists','feet','weapon'];
const {tile,visual,itemLabel,comparison,original}=itemView(rpg,skills);
const DEFAULT_YAW=.105;
let slot='weapon',pick=null,tab='Gear',yaw=DEFAULT_YAW,zoom=false,ready=false,timer,active=false,frameId=0;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,40),root=new T.Group();
scene.add(root);
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));stage.append(renderer.domElement);
scene.add(new T.HemisphereLight(0xfff4ed,0x8486a4,1.19));
function sun(x,y,z,c,i){const s=new T.DirectionalLight(c,i);s.position.set(x,y,z);scene.add(s)}
sun(-3,5,4,0xffe2c3,2.5);sun(3,3,-3,0xc5dfff,5.2);sun(3,1,2,0xcecdff,.67);

const preview={wind22:{value:0}};
let mixer,avatar,dress,hammer,stances,equippedWeapon,relaxed;
const mark=(s)=>{clearTimeout(timer);const span=document.createElement('span');span.textContent=s;$('#note').replaceChildren(span);timer=setTimeout(()=>$('#note').innerHTML='',1600)};
let bank;
function fit(){
 if(player.look&&bank)styleRig(avatar,bank,player.look);
 const eq=outfit(rpg,skills);
 // Preview only. Dress the local paper doll without changing the RPG, peers or HUD.
 if(pick&&ITEMS[pick]?.slot===slot&&rpg.getCount(pick)){
   eq[slot]=pick==='otis_sword'&&visual(pick)==='hammer'?'hammer':pick;
 }
 equippedWeapon=eq.weapon;
 dress(eq);
}
function prepare(gltf){
 avatar=gltf.scene;root.add(avatar);avatar.updateMatrixWorld(true);
 hammer=avatar.getObjectByName('Hammer');
 fitBurdenHammer(hammer);
 const originals=[];avatar.traverse(m=>{if(m.isMesh)originals.push(m)});
 for(const m of originals){
 const name=m.name,mat=m.material;
 mat.metalness*=.53;mat.roughness=Math.max(.46,mat.roughness);m.frustumCulled=false;
 if(name==='Head'){mat.color.multiplyScalar(1.44);mat.roughness=.75}
 if(name==='Iris'){mat.color.multiplyScalar(1.32);mat.roughness=.29}
 if(name==='Groom13'){mat.color.multiplyScalar(2.2);mat.roughness=.63}
 }
 wind(preview,avatar);
 relaxed=!!avatar.getObjectByName('Ranger_Body');
 const rest=relaxed
   ? gltf.animations.find(a=>a.name==='Idle_ShoulderHammer')
   : gearIdle(avatar,gltf.animations);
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
 preview.wind22.value=t*.001;
 if(!ready)return;
 const dt=Math.max(0,Math.min((t-last)/1000,.05));last=t;
 stances.reset();
 mixer.update(dt*.85);
 if(!relaxed || (equippedWeapon!=='hammer' && equippedWeapon!=='cairnbreaker_maul')) stances.apply(equippedWeapon);
 root.rotation.y=yaw;
 renderer.render(scene,camera);
}
function animate(t){
 if(!active)return;
 if(ready&&tab==='Gear'&&!document.hidden&&t-last>=33)draw(t);
 frameId=requestAnimationFrame(animate);
}
const family=id=>ITEMS[id]?.slot==='weapon'&&skills?skills.weaponFamily(id):'';
const skillName=id=>family(id)?skills.getWeaponSkill(family(id))?.name:'';
const bag=createBag(tile,visual,itemLabel,player,comparison,skillName,family);
function totals(id){
 const bar=$('#totals');bar.replaceChildren();
 const stats=rpg.getStats(),projected=id?rpg.previewEquip(id):stats;
 for(const [key,title] of [['attack','Attack'],['defense','Defense'],['maxHp','Health'],['critChance','Critical']]){
   const cell=document.createElement('div'),value=document.createElement('b'),name=document.createElement('small');
   const n=projected[key],delta=n-stats[key];
   name.textContent=title;value.textContent=key==='critChance'?+(n*100).toFixed(1)+'%':+n.toFixed(1);
   if(Math.abs(delta)>.00001)value.className=delta>0?'up':'down';
   cell.append(name,value);bar.append(cell);
 }
}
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
 if(!options.includes(pick))pick=gear||null;
 const it=ITEMS[pick],current=!!it&&pick===gear;
 $('#level span').textContent=rpg.getLevel();
 $('#coinCount').textContent=formatCoin(rpg.getSnapshot().copper);   // money count lives in the bag / inventory screen (moved off the HUD)
 const carried=rpg.getInventory();
 $('#slots').innerHTML=fields.map(k=>'<button data-slot="'+k+'" aria-pressed="'+(slot===k)+'" class="slot '+(slot===k?'on':'')+'" aria-label="'+SLOT_NAMES[k]+', '+(itemLabel(eq[k])||'Empty')+'">'+tile(eq[k]||original[k],!eq[k])+'<span>'+SLOT_NAMES[k]+'</span>'+badge(k)+'</button>').join('');
 function badge(k){
   const count=carried.filter(b=>b.item.slot===k).length;
   return count?'<small class="count">'+count+'</small>':'';
 }
 $('#options').innerHTML=options.map(k=>'<button data-item="'+k+'" class="item '+(pick===k?'on':'')+'" aria-label="'+itemLabel(k)+'" aria-pressed="'+(pick===k)+'">'+tile(k)+(gear===k?'<b class="check">✓</b>':'')+'</button>').join('');
 $('#tag').textContent=SLOT_NAMES[slot]+'   ·   '+(!it?'Empty':current?'Equipped':'Preview');
 $('#technique').textContent=skillName(pick)?'Weapon skill  ·  '+skillName(pick):'';
 $('#technique').hidden=!skillName(pick);
 $('#revert').hidden=!it||current;
 $('#totals').hidden=tab!=='Gear';
 if(tab==='Gear')totals(it&&!current?pick:null);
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
   bonus.append(!it?(options.length?'Select a piece above to try it on.':'No matching items in your bag.'):current?summary||'No stat bonuses':'No stat change');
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
 if(bag.click(b)){
   const before=$('#other').scrollTop;
   refresh();
   if(b.dataset.cell){
     const panel=$('#other'),end=$('.bagActions')||$('.details');
     const gap=end.getBoundingClientRect().bottom-panel.getBoundingClientRect().bottom;
     if(gap>0)panel.scrollTop=before+gap+8;
   }
   return;
 }
 if(b.dataset.wear){
   const id=b.dataset.wear;
   if(rpg.equip(id).ok){pick=id;slot=ITEMS[id].slot;tab='Gear';zoom=false;refresh();mark('Equipped · '+itemLabel(id))}
   return;
 }
 if(b.id==='revert'){pick=null}
 else if(b.dataset.slot){slot=b.dataset.slot;pick=null}
 else if(b.dataset.item){pick=b.dataset.item;slot=ITEMS[pick].slot;tab='Gear';zoom=false}
 else if(b.dataset.use){rpg.useItem(b.dataset.use)}
 else if(b.closest('nav')){pick=null;tab=b.textContent;zoom=false;$('#other').scrollTop=0}
 else if(b.id==='action'){
  if(!pick){tab='Bag';zoom=false}
  else {
   const id=pick,current=rpg.getEquipment()[slot]===id;
   const result=current?rpg.unequip(slot):rpg.equip(id);
   if(result.ok){pick=null;mark((current?'Removed · ':'Equipped · ')+itemLabel(id))}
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
 bag.reset();active=true;slot='weapon';pick=null;yaw=DEFAULT_YAW;zoom=false;tab=player.encumbered?'Bag':'Gear';
 drawer.replaceChildren(host);$('#note').replaceChildren();
 resize.observe(stage);window.addEventListener('keydown',escape);
 unsubscribe=rpg.onChange(refresh);refresh();setView();
 frameId=requestAnimationFrame(animate);
}
const modelLoader=new GLTFLoader();
modelLoader.loadAsync('./assets/burden/grounded26.glb?v=29waist').catch(error=>{
 console.warn('[Gear] Grounded unavailable, loading Human 13',error);
 return modelLoader.loadAsync('./assets/burden/human13.glb');
 }).then(async gltf=>{
 bank=await loadParts().catch(()=>null);
 prepare(gltf);
}).catch(err=>{
 console.warn('[Gear] model unavailable',err);
 $('#notice').textContent='3D preview unavailable';
});
return {show,hide:hidePanel};
}
