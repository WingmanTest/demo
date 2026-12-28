import * as T from 'three';
const v=(...a)=>new T.Vector3(...a),q=()=>new T.Quaternion();
const pos=b=>b.getWorldPosition(v()), rot=b=>b.getWorldQuaternion(q());
function basis(axis,guide){
 const z=axis.clone().normalize(),x=guide.clone().cross(z).normalize(),y=z.clone().cross(x);
 return q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
const base=v(-.264,.917,.033),shaft=v(.177,.098,.98).normalize();
export function createStances(avatar,hammer,root){
 const bones=Object.fromEntries(hammer.skeleton.bones.map((b,i)=>[b.name,{b,bind:hammer.skeleton.boneInverses[i].clone().invert()}]));
 const bone=name=>bones[name].b;
 const restore=new Map();
 function remember(b){if(!restore.has(b))restore.set(b,[b.position.clone(),b.quaternion.clone()]);return b}
 function reset(){for(const [b,[p,r]] of restore){b.position.copy(p);b.quaternion.copy(r)}restore.clear()}
 function worldRot(b,r){remember(b).quaternion.copy(rot(b.parent).invert().multiply(r));b.updateWorldMatrix(true,true)}
 function aim(b,child,target){
   const from=pos(child).sub(pos(b)).normalize(),to=target.clone().sub(pos(b)).normalize();
   worldRot(b,q().setFromUnitVectors(from,to).multiply(rot(b)));
 }
 function grip(s,p,axis,reach){
   const upper=bone('upperarm_'+s),fore=bone('lowerarm_'+s),hand=bone('hand_'+s),sign=s==='r'?-1:1;
   const orig=base.clone();orig.x*=(-sign);
   const d=shaft.clone();d.x*=(-sign);
   const offset=orig.sub(v().setFromMatrixPosition(bones[hand.name].bind));
   const handRot=basis(axis,reach).multiply(basis(d,offset).invert());
   const wrist=p.clone().sub(offset.applyQuaternion(handRot));
   const a=pos(upper),target=wrist.clone().sub(a),u=fore.position.length(),l=hand.position.length();
   const len=Math.min(target.length(),u+l-.001);target.normalize();
   const mid=(u*u-l*l+len*len)/(2*len);
   const hinge=v(.75*sign,-.8,-.78);hinge.addScaledVector(target,-hinge.dot(target)).normalize();
   const elbow=a.addScaledVector(target,mid).addScaledVector(hinge,Math.sqrt(Math.max(0,u*u-mid*mid)));
   aim(upper,fore,elbow);aim(fore,hand,wrist);
   worldRot(hand,handRot.multiply(q().setFromRotationMatrix(bones[hand.name].bind)));
 }
 function weapon(p,axis,edge){
   const r=basis(axis,edge).multiply(basis(shaft,v(0,1,0)).invert());
   const m=new T.Matrix4().makeRotationFromQuaternion(r).setPosition(p.clone().sub(base.clone().applyQuaternion(r))).multiply(bones.hammer.bind);
   const b=remember(bone('hammer'));b.parent.updateWorldMatrix(true,false);
   m.premultiply(b.parent.matrixWorld.clone().invert()).decompose(b.position,b.quaternion,v());
 }
 function apply(equipped){
   if(!equipped)return;
   const rotation=root.rotation.y,scale=root.scale.x,offset=avatar.position.clone();
   root.rotation.y=0;root.scale.setScalar(1);avatar.position.set(0,0,0);
   root.updateMatrixWorld(true);
   const pole=equipped.endsWith('_pike')||equipped.endsWith('_spear');
   const long=equipped==='otis_sword'||equipped==='hammer'||equipped==='cairnbreaker_maul';
   const axis=v(-.032,-1,.03).normalize(),p=v(-.434,pole?.98:long?1.245:1.116,.27);
   grip('r',p,axis,v(-.2,0,1));weapon(p,pole?v(-.09,1,.065).normalize():axis,v(-.135,0,1));
   root.rotation.y=rotation;root.scale.setScalar(scale);avatar.position.copy(offset);
 }
 return {reset,apply};
}
