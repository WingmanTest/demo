import {createStances} from './rest.js';
import * as T from 'three';
import {bus} from 'sh/events';
import masks from './groups.js';
import {accessories,wearsHide,showPart,visualItem} from './forms.js?v=1';

// Bake the small fittings into one draw per visible attachment. The moving
// sockets stay on the existing animation skeleton, even during a roll.
function batch(group,name,mat){
 const g=new T.BufferGeometry(),pos=[],rgb=[];
 for(const piece of group.children){
   piece.updateMatrix();
   const geo=piece.geometry, p=geo.attributes.position,v=new T.Vector3();
   const c=piece.material.color.clone().add(piece.material.emissive.clone().multiplyScalar(piece.material.emissiveIntensity));
   for(let i=0;i<(geo.index?.count??p.count);i++){
     v.fromBufferAttribute(p,geo.index?geo.index.getX(i):i).applyMatrix4(piece.matrix);
     pos.push(v.x,v.y,v.z);rgb.push(c.r,c.g,c.b);
   }
   geo.dispose();piece.material.dispose();
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;
 group.clear();group.add(mesh);group.name='Worn_'+name;
}

// Share the expensive attributes. Only the local triangle index is mutable.
// Compact matching outline triangles too, to avoid ghost sleeves or hammers.
function selector(mesh,ranges,hide){
 const source=mesh.geometry, g=new T.BufferGeometry();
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

export function fitWorld(model,rpg,skills,gfx){
 const root=model.inner,hammer=root.getObjectByName('Hammer'),ink=root.getObjectByName('Burden_Ink');
 if(!hammer?.skeleton||!root.getObjectByName('pelvis')||!root.getObjectByName('hammer'))return;
 const hide=gfx.lambert(0x89462e,{side:T.DoubleSide});
 const mat=gfx.lambert(0xffffff,{vertexColors:true,side:T.DoubleSide});
 const updates=[];
 root.traverse(m=>{
   if(m.isSkinnedMesh&&masks[m.name]?.match(/[1-4]/))updates.push(selector(m,[[m.name,m.geometry.index.count]],hide));
 });
 if(ink)updates.push(selector(ink,ink.userData.inkParts,null));
 model.preserveBase();
 model.carry=carryPose(model);
 const fittings=accessories(root,hammer);
 for(const [name,g] of Object.entries(fittings))batch(g,name,mat);
 model.mats.push(hide,mat);
 let previous;
 function refresh(){
   const eq=rpg.getEquipment(),weapon=visualItem(eq.weapon,skills);
   const key=[weapon,eq.chest,eq.shoulders,eq.wrists,eq.feet,eq.trinket].join('/');
   if(key===previous)return;
   previous=key;
   model.weapon=weapon;
   for(const update of updates)update(eq,weapon);
   hammer.visible=weapon==='hammer';
   fittings.blade.visible=weapon==='otis_sword'||weapon==='grist_iron_knife';
   fittings.blade.scale.y=weapon==='grist_iron_knife'?.61:1;
   fittings.spear.visible=weapon==='spear';
   fittings.axe.visible=weapon==='peatcutter_axe';
   fittings.lamp.visible=!!eq.trinket;
   fittings.belt.visible=eq.chest==='corded_girdle';
 }
 refresh();
 rpg.onChange(s=>{if(['equip','unequip','reset'].includes(s.reason))refresh()});
 bus.on('skills:loadout',refresh);
}

// Solve once in bind space, then blend the arm joints during locomotion.
// Never modify the clips or the shared remote skeleton data.
function carryPose(model){
 const reference=model.makeInstance().inner;
 reference.removeFromParent();reference.position.setScalar(0);reference.scale.setScalar(1);
 const hammer=reference.getObjectByName('Hammer'),base=new T.Group();
 base.add(reference);hammer.skeleton.pose();base.updateMatrixWorld(true);
 const stance=createStances(reference,hammer,base);
 const links=['clavicle_r','upperarm_r','lowerarm_r','hand_r','hammer'].map(name=>({
   bone:model.inner.getObjectByName(name),test:reference.getObjectByName(name),p:new T.Vector3(),q:new T.Quaternion()
 }));
 function sample(item){
   stance.reset();stance.apply(item);
   return links.map(({test})=>[test.position.clone(),test.quaternion.clone()]);
 }
 const long=sample('otis_sword'),short=sample('peatcutter_axe');
 let weight=0,applied=false;
 return {
   before(dt,casting){
     if(casting){applied=false;weight=0;return}
     const clip=model.animator.current;
     const free=clip==='Idle_ShoulderHammer'||clip==='Walk'||clip==='Run';
     weight=T.MathUtils.damp(weight,free&&model.weapon!=='hammer'?1:0,free?15:42,dt);
     applied=weight>.001;
     if(!applied)return;
     const target=model.weapon==='otis_sword'?long:short;
     for(let i=0;i<links.length;i++){
       const {bone,p,q}=links[i];p.copy(bone.position);q.copy(bone.quaternion);
       bone.position.lerp(target[i][0],weight);bone.quaternion.slerp(target[i][1],weight);
     }
   },
   after(){
     if(applied)for(const {bone,p,q} of links){bone.position.copy(p);bone.quaternion.copy(q)}
   }
 };
}
