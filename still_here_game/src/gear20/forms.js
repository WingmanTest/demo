import * as T from 'three';

// Both views share the bind coordinates and the legacy starter item mapping.
export function visualItem(id, skills){
 if(id==='cairnbreaker_maul')return 'hammer';
 if(id==='houndbane_pike'||id==='barrowhand_pike'||id==='mirefang_spear')return 'spear';
 if(id!=='otis_sword')return id;
 // The starter may be in the bag while another weapon is active.
 const starter=skills?.getSnapshot().weaponOverride??((skills?.getClass()??'burden')==='burden'?'hammer':'sword');
 return starter==='hammer'?'hammer':id;
}
export const wearsHide=eq=>eq.chest==='jerkin'||eq.chest==='sporehide_jerkin';
export function showPart(name,key,eq){
 if(key===1)return name.startsWith('Mantle')||!!eq.shoulders;
 if(key===2)return !!eq.feet;
 if(key===3)return !!eq.wrists;
 if(key===4)return !eq.chest||(wearsHide(eq)&&name.startsWith('Steel'));
 return true;
}
export function accessories(avatar,hammer){
 let lamp,blade,axe,belt;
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
 if(type==='spear'){
   // Stand point up in the resting grip. The two tines float off the central shard.
   part(g,new T.CylinderGeometry(.021,.025,1.64,8),hide,0,.17,0);
   for(const y of [-.63,-.54,-.13,.13,.91])part(g,new T.CylinderGeometry(.032,.032,.042,8),gold,0,y,0);
   part(g,new T.OctahedronGeometry(.057),steel,0,.995,0).scale.y=1.65;
   part(g,new T.OctahedronGeometry(.045),0x72cabe,0,-.77,0).scale.y=3.8;
   for(const sign of [-1,1]){
     const tine=part(g,new T.OctahedronGeometry(.061),steel,.075*sign,-.81,0);
     tine.scale.set(.72,3.8,.54);tine.rotation.z=-sign*.215;
   }
   return g;
 }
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
 blade=weapon('sword');axe=weapon('axe');axe.rotateY(Math.PI);
 return {lamp,blade,axe,belt,spear:weapon('spear')};
}
