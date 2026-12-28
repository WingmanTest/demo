import * as T from 'three';

// Visual proportions only. These are grip-space dimensions, never combat ranges.
const headScale=1.28;
export const grip=new T.Vector3(-.264,.917,.033);
export const shaft=new T.Vector3(.177,.098,.98).normalize();

// Human 13 comes with a textured hammer. Enlarge the head in bind space
// before outline generation and skeleton cloning. Keep the grip and UVs.
export function fitBurdenHammer(mesh){
 const g=mesh.geometry;
 if(g.userData.heavyHead)return;
 const pos=g.attributes.position,v=new T.Vector3(),headStart=grip.dot(shaft)+.75;
 const center=grip.clone().addScaledVector(shaft,.94);
 for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i);
   if(v.dot(shaft)<headStart)continue;
   v.sub(center).multiplyScalar(headScale).add(center);
   pos.setXYZ(i,v.x,v.y,v.z);
 }
 pos.needsUpdate=true;
 g.computeBoundingBox();g.computeBoundingSphere();
 g.userData.heavyHead=true;
}

// The same profile drives the blade, cover and swing ribbon. Lengths in mm.
const sword={start:155,length:1.06,width:1.5,depth:1.45};
const knife={start:155,length:1.15,width:1.4,depth:1.4};
const pole={start:620,length:1.17,width:1.48,depth:1.4};
const forms={
 otis_sword:sword,swordCover:sword,grist_iron_knife:knife,knifeCover:knife,
 peatcutter_axe:{start:656,length:1.26,width:1.37,depth:1.36},
 cairnbreaker_maul:{start:940,length:headScale,width:headScale,depth:headScale},
 houndbane_pike:pole,mirefang_spear:pole,barrowhand_pike:pole
};
function along(f,y){return f.start+(y-f.start)*f.length}
export function profile(id){return forms[id]}
export function shapeWeapon(f,v){
 if(!f)return;
 v.set(v.x*f.width,along(f,v.y),v.z*f.depth);
}
export function contactDistance(id,mm){
 return along(forms[id],mm)*.001;
}
