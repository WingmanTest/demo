import * as T from 'three';
import {styleRig,freeLook} from './visage33.js?v=34fit';
import {initial} from './identity33.js?v=33';
import {tailor} from './bellornCloth44.js';

// Close dialogue only. Keep the existing background rig until the parts are ready.
const roles = {
  kivo: ['Kivo',1.065,0x234d52,0x8eb7a5,{origin:1,frame:0,build:0,hair:2,tone:5,skin:3,eye:6,ear:2,face:1,brow:2,mark:2,ink:4}],
  hesterGallow: ['Sergeant Hester Gallow',1.01,0x812932,0xc19a56,{hair:3,tone:1,skin:2,eye:0,face:2,brow:3,mark:6,ink:3,build:2}],
  nelyra: ['Nelyra', .97, 0x782b40, 0xb08b5a, {hair:3,tone:4,skin:1,eye:5,face:4,brow:3}],
  brynna: ['Brynna', .944, 0x345962, 0xc99561, {hair:2,tone:2,skin:2,eye:2,face:3,brow:1,build:0}],
  maren: ['Maren Vale', .98, 0x364b48, 0x97afa1, {hair:3,tone:0,skin:3,eye:1,face:1,brow:1}],
  hessa: ['Hessa Dorn', 1.01, 0x454355, 0xbf7041, {hair:1,tone:3,skin:2,eye:3,face:2,brow:2,mark:6,ink:3}],
  dessa: ['Dessa Orrel', .985, 0x4b344b, 0xc3a673, {hair:0,tone:1,skin:4,eye:0,face:4,brow:2}],
  tovin: ['Tovin Rill', .99, 0x635138, 0xcf9158, {frame:0,hair:1,tone:1,skin:2,eye:1,face:0,beard:4}]
};
export function castBellorn(id,{playerModel,parts,gfx}) {
  if (!Object.hasOwn(roles,id)||!parts||!playerModel?.inner?.getObjectByName('Ranger_Body'))return null;
  const [name,scale,wool,edge,look]=roles[id];
  const npc=playerModel.makeInstance(),{root,inner,animator}=npc;
  const get=k=>inner.getObjectByName(k);
  root.name=name;
  root.scale.setScalar(scale);
  styleRig(inner,parts,{...initial(),frame:1,beard:0,...look});
  for (const key of ['Hammer','Burden_Ink','Ranger_Acc_Pauldron','FlapFront','FlapBack']) {
    if(get(key))get(key).visible=false;
  }
  const undress=tailor(gfx,inner,wool,edge,id);
  const joints=['upperarm_r','lowerarm_r','hand_r','upperarm_l','lowerarm_l','hand_l','head','spine_03'].map(get);
  const [upper,elbow,hand,left,fore,palm,head,spine]=joints;
  const neutral=joints.map(b=>b.quaternion.clone());
  const a=new T.Vector3(),b=new T.Vector3(),v=new T.Vector3(),inv=new T.Quaternion(),turn=new T.Quaternion(),world=new T.Quaternion();
  function aim(joint,next,x,y,z){
    joint.getWorldPosition(a); next.getWorldPosition(b);
    joint.parent.getWorldQuaternion(inv).invert();
    a.subVectors(b,a).normalize().applyQuaternion(inv);
    v.set(x,y,z).normalize().applyQuaternion(world).applyQuaternion(inv);
    joint.quaternion.premultiply(turn.setFromUnitVectors(a,v));
  }
  let time=0,disposed=false;
  function update(dt,{attention=0,reach=0,rest=0}={}){
    if(disposed||!root.visible)return;
    const step=T.MathUtils.clamp(dt,0,.08);
    time+=step;
    animator.update(step);
    joints.forEach((b,i)=>b.quaternion.copy(neutral[i]));
    root.getWorldQuaternion(world);
    const lift=T.MathUtils.clamp(reach,0,1),counter=id==='nelyra'||id==='brynna';
    const breath=Math.sin(time*2.24+(id==='nelyra'?2:0));
    spine.rotateX(.036+.084*lift+.012*breath);
    head.rotateX(-.06+.125*lift+.018*breath);
    head.rotateY(.047*Math.sin(time*1.2)+T.MathUtils.clamp(attention,-1,1)*.49);
    const front=counter?.36:.11;
    aim(upper,elbow,-.29,-1,front+.32*lift);
    aim(elbow,hand,.29-.4*lift,counter?-.19+.29*lift:-.56+.9*lift,.78+lift*.21);
    aim(hand,get('middle_01_r'),.22,-.41,.89);
    aim(left,fore,.29,-1,front+.19*rest);
    aim(fore,palm,-.36-.33*rest,counter?-.21+.22*rest:-.47+.77*rest,.8);
    aim(palm,get('middle_01_l'),-.35,-.32,.82);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    root.removeFromParent();
    animator.mixer.stopAllAction();animator.mixer.uncacheRoot(inner);
    undress();freeLook(inner);
    const skins=new Set();
    inner.traverse(m=>{if(m.isSkinnedMesh)skins.add(m.skeleton)});
    skins.forEach(s=>s.dispose());
    for(const m of npc.mats)m.dispose();
  }
  update(0);
  return {root,update,dispose};
}
