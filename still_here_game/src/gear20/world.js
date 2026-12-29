import {contactDistance,grip,shaft} from './weaponScale.js?v=22carry';
import {createStances} from './rest.js?v=22carry';
import * as T from 'three';
import {bus} from 'sh/events';
import masks from './groups.js';
import {wearsHide,showPart} from './forms.js?v=19';
import {fittings,weather} from './forge19.js?v=34fit';
import {outfit,pack,unpack} from './appearance19.js?v=1';

// Share the expensive attributes. Each rig owns its triangle index.
// Compact matching outline triangles too, to avoid ghost sleeves or hammers.
const groundedSlots={Ranger_Acc_Pauldron:'shoulders',Ranger_Arms_Bracer:'wrists'};
function selector(mesh,ranges,hide){
 const source=mesh.geometry, g=new T.BufferGeometry();
 g.userData.fitted19=true;
 g.attributes={...source.attributes};g.setIndex(source.index.clone().setUsage(T.DynamicDrawUsage));
 const index=g.index.array,full=source.index.array, base=mesh.material;
 const leather=mesh.name==='Steel'?hide:null;
 let offset=0;
 const part=ranges.map(([name,count])=>{
   const mask=masks[name],start=offset;offset+=count;
   if(mask&&mask.length*3!==count)throw Error('Unknown equipment mesh '+name);
   return {name,start,end:offset,mask};
 });
 if(offset!==full.length)throw Error('Mismatched outline');
 return (eq,weapon)=>{
   let n=0;
   for(const {name,start,end,mask} of part){
     if(groundedSlots[name]&&!eq[groundedSlots[name]])continue;
     if(name==='Hammer'&&weapon!=='hammer')continue;
     if(!mask){index.set(full.subarray(start,end),n);n+=end-start;continue}
     for(let i=start;i<end;i+=3){
       if(!showPart(name,mask.charCodeAt((i-start)/3)-48,eq))continue;
       index[n++]=full[i];index[n++]=full[i+1];index[n++]=full[i+2];
     }
   }
   mesh.geometry=g;mesh.visible=n>0;g.setDrawRange(0,n);g.index.needsUpdate=true;
   if(leather){
     g.clearGroups();mesh.material=base;
     if(wearsHide(eq)){
       // Reorder the chest triangles into a second range, retaining the steel on limbs.
       let k=0;
       for(const chest of [false,true]) {
         const from=k;
         for(let i=0;i<full.length;i+=3){
           const key=Number(masks.Steel[i/3]);
           if((key===4)!==chest||!showPart('Steel',key,eq))continue;
           index[k++]=full[i];index[k++]=full[i+1];index[k++]=full[i+2];
         }
         if(k>from)g.addGroup(from,k-from,Number(chest));
       }
       mesh.material=[base,leather];
     }
   }
 };
}

// This renderer is shared by the inventory, the local rig and peers.
export function wardrobe(root,hide,mat){
 const hammer=root.getObjectByName('Hammer'),ink=root.getObjectByName('Burden_Ink');
 const hair=root.getObjectByName('Groom13'),updates=[];
 root.traverse(m=>{
   if(!m.isSkinnedMesh)return;
   // Whole Ranger pieces toggle without capturing a particular frame's indices.
   if(groundedSlots[m.name])updates.push(eq=>{m.visible=!!eq[groundedSlots[m.name]]});
   else if(masks[m.name]?.match(/[1-4]/))updates.push(selector(m,[[m.name,m.geometry.index.count]],hide));
 });
 if(ink)updates.push(selector(ink,ink.userData.inkParts,null));
 weather(mat);weather(hide);
 const dress=fittings(hammer,mat);
 root.getObjectByName('Fittings19').userData.fitFrame?.(root.userData.femaleFrame);
 let last=-1;
 return eq=>{
   const code=pack(eq);
   if(last!==code){
     for(const update of updates)update(eq,eq.weapon);
     if(ink&&root.userData.femaleFrame)ink.visible=false;
     hammer.visible=eq.weapon==='hammer';
     if(hair){hair.userData.helmet=!!eq.helm;hair.visible=!eq.helm&&!hair.userData.shaved;}
     hide.color.setHex(eq.chest==='sporehide_jerkin'?0x57432a:0x81452e);
     dress(eq);last=code;
   }
   return code;
 };
}

export function fitWorld(model,rpg,skills,gfx){
 if(!model.inner.getObjectByName('Hammer')?.skeleton)return;
 model.preserveBase();
 const poses=samplePoses(model);
 function bind(rig){
   const hide=gfx.lambert(0x81452e,{side:T.DoubleSide});
   const mat=gfx.lambert(0xffffff,{vertexColors:true,side:T.DoubleSide});
   const dress=wardrobe(rig.inner,hide,mat);
   // Weapon art and the Phase 15 swing ribbon use the same socket.
   const skin=rig.inner.getObjectByName('Hammer').skeleton;
   const inv=skin.boneInverses[skin.bones.indexOf(rig.inner.getObjectByName('hammer'))];
   const contact={otis_sword:1090,grist_iron_knife:690,peatcutter_axe:660,
     cairnbreaker_maul:940,houndbane_pike:1150,mirefang_spear:1170,barrowhand_pike:1190};
   rig.mats.push(hide,mat);
   rig.carry=carryPose(rig,poses);
   rig.dress=eq=>{
     const old=rig.weapon;
     rig.outfitCode=dress(eq);
     rig.weapon=eq.weapon||'';
     if(old!==rig.weapon){
       rig.carry.draw();
       const d=contact[rig.weapon];
       rig.edge19=d?grip.clone().addScaledVector(shaft,contactDistance(rig.weapon,d)).applyMatrix4(inv):null;
     }
   };
 }
 bind(model);
 const refresh=()=>model.dress(outfit(rpg,skills));
 refresh();
 rpg.onChange(s=>{if(['equip','unequip','reset'].includes(s.reason))refresh()});
 bus.on('skills:loadout',refresh);
 bus.on('skills:cast',e=>{if(e?.casterId==='player')model.carry.draw()});
 window.addEventListener('sh-appearance',refresh);
 model.fitPeer=(rig,code)=>{
   if(!rig||rig.outfitCode===code)return;
   const eq=unpack(code);if(!eq)return;
   if(!rig.dress)bind(rig);
   rig.dress(eq);
 };
}

// Solve once in bind space, then blend the arm joints during locomotion.
// Never modify the clips or the shared remote skeleton data.
function samplePoses(model){
 const reference=model.makeInstance().inner;
 reference.removeFromParent();reference.position.setScalar(0);reference.scale.setScalar(1);
 const hammer=reference.getObjectByName('Hammer'),base=new T.Group();
 base.add(reference);hammer.skeleton.pose();base.updateMatrixWorld(true);
 const stance=createStances(reference,hammer,base);
 const links=['clavicle_r','upperarm_r','lowerarm_r','hand_r','hammer'].map(name=>({
   test:reference.getObjectByName(name)
 }));
 function sample(item){
   stance.reset();stance.apply(item);
   return links.map(({test})=>[test.position.clone(),test.quaternion.clone()]);
 }
 return {long:sample('otis_sword'),short:sample('peatcutter_axe'),pole:sample('houndbane_pike')};
}

// Resolve the same hammer animation socket against the moving spine for
// travel. Restore all five joints after rendering so hit and skill sampling
// never reads a sheathed pose.
function carryPose(model,poses){
 const root=model.inner,skin=root.getObjectByName('Hammer').skeleton;
 const links=['clavicle_r','upperarm_r','lowerarm_r','hand_r','hammer'].map(name=>({
   bone:root.getObjectByName(name),p:new T.Vector3(),q:new T.Quaternion()
 }));
 const sheath=root.getObjectByName('Fittings19').userData.sheath;
 const spine=root.getObjectByName('spine_03'),socket=links[4].bone;
 const inv=b=>skin.boneInverses[skin.bones.indexOf(b)];
 function rack(x,y,z,dx,dy){
   const rot=new T.Quaternion().setFromUnitVectors(shaft,new T.Vector3(dx,dy,0).normalize());
   const point=new T.Vector3(x,y,z).sub(grip.clone().applyQuaternion(rot));
   return new T.Matrix4().makeRotationFromQuaternion(rot).setPosition(point)
     .multiply(inv(socket).clone().invert()).premultiply(inv(spine));
 }
 const sword=rack(.285,1.65,-.294,-.48,-.88),pole=rack(-.04,1.053,-.303,.49,.87);
 const axe=rack(-.15,1.065,-.292,.53,.85);
 const toLocal=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
 let weight=0,applied=false,cooldown=0,stow=0;
 return {
   get stowed(){return stow>.99},
   draw(){cooldown=5;stow=0;sheath(false)},
   before(dt,casting){
     applied=false;
     // The original idle, walk and run clips already carry a heavy hammer
     // over the right shoulder. Leave the arm and weapon socket untouched.
     const item=model.weapon;
     if(item==='hammer'||item==='cairnbreaker_maul'){weight=0;return}
     const clip=model.animator.current;
     const free=clip==='Idle_ShoulderHammer'||clip==='Walk'||clip==='Run';
     if(!free||casting){weight=0;this.draw();return}
     cooldown=Math.max(0,cooldown-dt);
     stow=item&&!cooldown?Math.min(1,stow+dt*3.6):0;
     const lifted=stow*stow*(3-2*stow);
     sheath(stow>.74);
     weight=T.MathUtils.damp(weight,1,16,dt);
     applied=true;
     const polearm=item.endsWith('_pike')||item.endsWith('_spear');
     const target=item==='otis_sword'?poses.long:polearm?poses.pole:poses.short;
     for(let i=0;i<links.length;i++){
       const {bone,p,q}=links[i];p.copy(bone.position);q.copy(bone.quaternion);
       if(!root.userData.femaleFrame||i!==1)bone.position.lerp(target[i][0],weight);
       bone.quaternion.slerp(target[i][1],weight);
     }
     if(lifted){
       const store=item==='otis_sword'||item==='grist_iron_knife'?sword:
         item==='peatcutter_axe'?axe:pole;
       socket.parent.updateWorldMatrix(true,false);spine.updateWorldMatrix(true,false);
       toLocal.copy(socket.parent.matrixWorld).invert().multiply(spine.matrixWorld).multiply(store).decompose(p,q,s);
       socket.position.lerp(p,lifted);socket.quaternion.slerp(q,lifted);
     }
   },
   after(){
     if(applied)for(const {bone,p,q} of links){bone.position.copy(p);bone.quaternion.copy(q)}
     applied=false;
   }
 };
}
