import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {gearIdle} from './upright.js';
import {ITEMS,SLOT_NAMES,formatCoin,getItemPerk} from 'sh/rpg';
import {createStances} from './rest.js';
import masks from './groups.js';
import {layout} from './layout.js?v=2coin';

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
const visual=id=>id==='otis_sword' && (skills?.getWeaponType()??'hammer')==='hammer'?'hammer':id;
// Burden's starter uses a legacy sword ID. Follow the skill engine without changing the save.
const itemLabel=id=>visual(id)==='hammer'?'Burden Hammer':ITEMS[id]?.name;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,40),root=new T.Group();
scene.add(root);
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));stage.append(renderer.domElement);
scene.add(new T.HemisphereLight(0xfff4ed,0x8486a4,1.19));
function sun(x,y,z,c,i){const s=new T.DirectionalLight(c,i);s.position.set(x,y,z);scene.add(s)}
sun(-3,5,4,0xffe2c3,2.5);sun(3,3,-3,0xc5dfff,5.2);sun(3,1,2,0xcecdff,.67);
const pieces=[];
let mixer,avatar,lamp,blade,axe,hammer,stances,equippedWeapon;
const mark=(s)=>{clearTimeout(timer);const span=document.createElement('span');span.textContent=s;$('#note').replaceChildren(span);timer=setTimeout(()=>$('#note').innerHTML='',1600)};
function tile(id,empty=false){
 const n=data[visual(id)]??data[original[ITEMS[id]?.slot]]??0;return '<i class="tile '+(empty?'empty':'')+'"><i class="icon" style="--x:'+(n%3*50)+'%;--y:'+Math.floor(n/3)*50+'%"></i></i>';
}
function fit(){
 const eq=rpg.getEquipment();
 for(const {mesh,key,old,leather} of pieces){
   mesh.visible=!![true,eq.shoulders,eq.feet,eq.wrists,!eq.chest||eq.chest==='jerkin'][key];
   // The default metal cuirass and scarf are part of Burden’s base outfit, not inventory items.
   if(key===1 && mesh.name.startsWith('Mantle'))mesh.visible=true;
   if(key===4 && eq.chest==='jerkin'){
     mesh.visible=mesh.name.startsWith('Steel');
     mesh.material=leather;
   }else mesh.material=old;
 }
 equippedWeapon=visual(eq.weapon);
 lamp.visible=!!eq.trinket;
 blade.visible=equippedWeapon==='otis_sword'||equippedWeapon==='grist_iron_knife';
 blade.scale.y=equippedWeapon==='grist_iron_knife'?.61:1;
 axe.visible=equippedWeapon==='peatcutter_axe';hammer.visible=equippedWeapon==='hammer';
 belt.visible=eq.chest==='corded_girdle';

}
let belt;
function part(parent,geo,c,x,y,z,metal=.15){
 const mat=new T.MeshStandardMaterial({color:c,metalness:metal,roughness:.54,side:T.DoubleSide});
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m
}
const box=(p,c,x,y,z,w,h,d)=>part(p,new T.BoxGeometry(w,h,d),c,x,y,z);
const gold=0xc9974e,black=0x322327,steel=0x90929c,hide=0x6f3320;
function attach(name,x,y,z){
 const bone=avatar.getObjectByName(name),group=new T.Group();
 const skin=hammer.skeleton,k=skin.bones.indexOf(bone);
 const trans=new T.Matrix4().makeTranslation(x,y,z).premultiply(skin.boneInverses[k]);
 group.applyMatrix4(trans);bone.add(group);return group
}
function weapon(type){
 const g=attach('hammer',-.264,.917,.033);
 g.quaternion.multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(.177,.098,.98).normalize()));
 const sword=type==='sword';
 part(g,new T.CylinderGeometry(.026,.026,sword?.29:.84,10),hide,0,sword?0:.27,0);
 for(let i=0;i<6;i++)part(g,new T.CylinderGeometry(.027,.027,.011,10),black,0,-.11+.04*i,0);
 part(g,new T.DodecahedronGeometry(.05),gold,0,-.147,0);
 if(sword){
 box(g,gold,0,.14,0,.35,.035,.063);
 box(g,black,0,.15,0,.12,.084,.086);
 part(g,new T.OctahedronGeometry(.054),gold,0,.15,.032);
 const shape=new T.Shape();shape.moveTo(-.058,.17);shape.lineTo(.058,.17);shape.lineTo(.047,1);shape.lineTo(0,1.17);shape.lineTo(-.047,1);shape.closePath();
 const m=part(g,new T.ExtrudeGeometry(shape,{depth:.018,bevelSegments:1,bevelSize:.01,bevelThickness:.01}),steel,0,0,-.009);
 box(g,0x414350,0,.57,.019,.021,.75,.003);
 }else{
 const s=new T.Shape();s.moveTo(-.1,.72);s.lineTo(.26,.84);s.quadraticCurveTo(.35,.61,.29,.43);s.quadraticCurveTo(.15,.57,-.1,.55);s.closePath();
 part(g,new T.ExtrudeGeometry(s,{depth:.054,bevelSegments:1,bevelSize:.022,bevelThickness:.015}),steel,0,0,-.027);
 box(g,black,0,.63,0,.106,.21,.12);box(g,gold,0,.68,0,.12,.035,.13);
 }
 return g;
}
function accessories(){
 lamp=attach('pelvis',.19,1.045,.118);
 const lit=part(lamp,new T.CylinderGeometry(.043,.04,.113,6),0xffa43d,0,0,0);
 lit.material.emissive.setHex(0xe68816);lit.material.emissiveIntensity=1.6;
 for(const y of [-.061,.061])part(lamp,new T.CylinderGeometry(.054,.051,.021,6),gold,0,y,0);
 part(lamp,new T.ConeGeometry(.058,.043,6),gold,0,.092,0);
 for(let i=0;i<6;i++)box(lamp,black,.043*Math.cos(i*Math.PI/3),0,.043*Math.sin(i*Math.PI/3),.008,.105,.008);
 part(lamp,new T.TorusGeometry(.024,.006,5,12),gold,0,.122,0);
 belt=attach('pelvis',0,1.153,0);
 part(belt,new T.CylinderGeometry(.194,.198,.132,12),hide,0,0,0).scale.z=.82;
 box(belt,gold,0,0,.165,.116,.076,.025);box(belt,black,0,0,.18,.085,.045,.01);
 blade=weapon('sword');axe=weapon('axe');
}
function prepare(gltf){
 avatar=gltf.scene;root.add(avatar);avatar.updateMatrixWorld(true);
 hammer=avatar.getObjectByName('Hammer');
 const originals=[];avatar.traverse(m=>{if(m.isMesh)originals.push(m)});
 for(const m of originals){
 const name=m.name,mat=m.material;
 mat.metalness*=.53;mat.roughness=Math.max(.46,mat.roughness);m.frustumCulled=false;
 if(name==='Head')mat.color.multiplyScalar(1.36);
 if(name==='Groom13')mat.color.multiplyScalar(2.2);
 if(!masks[name])continue;
 const geo=m.geometry, index=geo.index.array,groups=[[],[],[],[],[]];
 for(let i=0;i<index.length;i+=3)groups[Number(masks[name][i/3])].push(index[i],index[i+1],index[i+2]);
 for(const [key,idx] of groups.entries()){
  if(!idx.length)continue;
  const g=new T.BufferGeometry();g.attributes={...geo.attributes};g.setIndex(idx);
  const mesh=new T.SkinnedMesh(g,mat);mesh.name=name+'_'+key;mesh.frustumCulled=false;
  mesh.position.copy(m.position);mesh.quaternion.copy(m.quaternion);mesh.scale.copy(m.scale);mesh.bind(m.skeleton,m.bindMatrix);m.parent.add(mesh);
  const leather=new T.MeshStandardMaterial({color:0x863923,roughness:.91,flatShading:true,side:T.DoubleSide});
  pieces.push({mesh,key,old:mat,leather})
 }
 m.removeFromParent()
 }
 accessories();
 const rest=gearIdle(avatar,gltf.animations);
 mixer=new T.AnimationMixer(avatar);
 mixer.clipAction(rest).play();
 mixer.update(.02);root.updateMatrixWorld(true);
 let bb=new T.Box3();avatar.traverse(m=>{if(m.isSkinnedMesh&&m!==hammer){m.skeleton.update();bb.expandByObject(m,true)}});
 const h=bb.max.y-bb.min.y;root.scale.setScalar(1.92/h);avatar.position.y-=bb.min.y;avatar.position.x-=(bb.max.x+bb.min.x)/2;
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
function drawList(){
 const panel=$('#other'),snapshot=rpg.getSnapshot();
 const oldScroll=panel.scrollTop;
 panel.innerHTML='<div class="links">'+(skills?'<button data-open="skills">Skills</button>':'')+'<button data-open="save">Save &amp; Audio</button></div>';
 function el(parent,tag,content,cls){
  const node=document.createElement(tag);if(cls)node.className=cls;
  if(content!=null)node.textContent=content;parent.append(node);return node;
 }
 const stats=snapshot.stats;
 if(tab==='Stats'){
   const name=skills?.classes?.[skills.getClass()]?.name;
   el(panel,'h2',name||'Character');
   const rows={'Level':snapshot.level,'Experience':snapshot.xpToNext?snapshot.xp+' / '+snapshot.xpToNext:'Max level','Health':Math.ceil(player.hp)+' / '+player.maxHp,'Attack':stats.attack,'Defense':stats.defense,'Critical chance':+(stats.critChance*100).toFixed(2)+'%','Gear slots':Object.values(snapshot.equipment).filter(Boolean).length+' / 6','Coin':formatCoin(snapshot.copper)};
   for(const [k,value] of Object.entries(rows))el(el(panel,'div',k,'stat'),'b',value);
   const activePerks=Object.values(snapshot.equipment).map(id=>getItemPerk(id)).filter(Boolean);
   if(activePerks.length){
     el(panel,'h2','Active Perks');
     for(const pk of activePerks){
       const row=el(panel,'div',null,'line');
       const detail=el(row,'div',pk.title);
       el(detail,'small',pk.desc);
     }
   }
 }else{
   el(panel,'h2','Bag');   // coin is shown once, in the header
   if(!snapshot.inventory.length)el(panel,'p','Your bag is empty.');
   for(const {id,item,qty} of snapshot.inventory){
     const row=el(panel,'div',null,'line');
     const detail=el(row,'div',itemLabel(id)+(qty>1?' ×'+qty:''));
     const pk=getItemPerk(id);
     const sub=pk?('Perk · '+pk.title+': '+pk.desc):(visual(id)==='hammer'?'Starter weapon':item.tip||item.kind);
     el(detail,'small',sub);
     if(item.kind==='equipment')el(row,'button','Inspect').dataset.item=id;
     if(item.kind==='consumable'){
       const use=el(row,'button','Use');use.dataset.use=id;
       use.disabled=!!item.heal&&player.hp>=player.maxHp;
     }
   }
 }
 panel.scrollTop=oldScroll;
}
function refresh(){
 if(!active)return;
 const eq=rpg.getEquipment(),gear=eq[slot],stats=rpg.getStats();
 const options=Object.keys(ITEMS).filter(k=>ITEMS[k].slot===slot&&(gear===k||rpg.getCount(k)>0));
 if(!options.includes(pick))pick=gear||options[0]||null;
 const it=ITEMS[pick],current=!!it&&pick===gear;
 $('#level span').textContent=rpg.getLevel();
 $('#coinCount').textContent=formatCoin(rpg.getSnapshot().copper);   // money count lives in the bag / inventory screen (moved off the HUD)
 $('#slots').innerHTML=fields.map(k=>'<button data-slot="'+k+'" aria-pressed="'+(slot===k)+'" class="slot '+(slot===k?'on':'')+'" aria-label="'+SLOT_NAMES[k]+', '+(itemLabel(eq[k])||'Empty')+'">'+tile(eq[k]||original[k],!eq[k])+'<span>'+SLOT_NAMES[k]+'</span></button>').join('');
 $('#options').innerHTML=options.map(k=>'<button data-item="'+k+'" class="item '+(pick===k?'on':'')+'" aria-label="'+itemLabel(k)+'" aria-pressed="'+(pick===k)+'">'+tile(k)+(gear===k?'<b class="check">✓</b>':'')+'</button>').join('');
 $('#tag').textContent=SLOT_NAMES[slot]+'   ·   '+(!it?'Empty':current?'Equipped':'In bag');
 $('#title').textContent=itemLabel(pick)||'Nothing equipped';
 const delta=[];
 for(const [k,title] of Object.entries({maxHp:'Max HP',defense:'Defense',attack:'Attack'})){
   const change=(current?0:it?.stats?.[k]||0)-(ITEMS[gear]?.stats?.[k]||0);
   if(change)delta.push(title+' '+stats[k]+' → <'+(change>0?'b':'span')+'>'+(stats[k]+change)+'</'+(change>0?'b':'span')+'>');
 }
 const pk=pick?getItemPerk(pick):null;
 const baseBonus=!it?'No matching items in your bag.':delta.join(' &nbsp; · &nbsp; ')||(visual(pick)==='hammer'?'Starter weapon · No stat change':'No stat change');
 $('#bonus').innerHTML=pk?(baseBonus+'<br><b>Perk · '+pk.title+':</b> '+pk.desc):baseBonus;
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
view.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||!active)return;
 if(b.id==='closeGear'){close();return}
 if(b.dataset.open){openTab(b.dataset.open);return}
 $('#note').replaceChildren();
 if(b.dataset.slot){slot=b.dataset.slot;pick=null}
 else if(b.dataset.item){pick=b.dataset.item;slot=ITEMS[pick].slot;tab='Gear'}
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
 active=true;slot='weapon';pick=null;yaw=DEFAULT_YAW;zoom=false;tab='Gear';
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
