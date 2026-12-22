import * as T from 'three';

// This clip is local to the equipment screen. Only finger curl is shared with the combat rig.
export function gearIdle(avatar, animations) {
 const closedHand=animations.find(a=>a.name==='Idle_ShoulderHammer');
 const tracks=closedHand.tracks.filter(t=>/^(index|middle|ring|pinky|thumb)_/.test(t.name)).map(t=>t.clone());
 const seconds=4.4;
 const times=Array.from({length:41},(_,i)=>i*seconds/40);
 const bone=name=>avatar.getObjectByName(name);
 function turn(name,x,y,z){
   const b=bone(name),parent=b.parent.getWorldQuaternion(new T.Quaternion());
   const delta=new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
   b.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
 }
 function breathe(name,rx,ry,rz){
   const base=bone(name).quaternion.clone(),values=[];
   for(const time of times){
     const s=Math.sin(time*Math.PI*2/seconds);
     const delta=new T.Quaternion().setFromEuler(new T.Euler(rx*s,ry*s,rz*s));
     base.clone().multiply(delta).toArray(values,values.length);
   }
   tracks.push(new T.QuaternionKeyframeTrack(name+'.quaternion',times,values));
 }
 // Widen the stance while keeping both soles level.
 for(const [side,k] of [['l',1],['r',-1]]){
   turn('thigh_'+side,-k*.075,0,k*.058);
   turn('foot_'+side,k*.075,k*.065,-k*.058);
   turn('clavicle_'+side,0,k*.035,k*.11);
   turn('upperarm_'+side,0,0,-k*.147);
   turn('lowerarm_'+side,0,0,k*.035);
 }
 turn('spine_03',-.024,0,0);
 turn('neck_01',-.075,0,0);
 turn('head',.054,-.065,0);
 breathe('spine_02',-.009,0,0);
 breathe('spine_03',.004,0,0);
 breathe('head',.005,.006,0);
 breathe('clavicle_l',0,0,.012);
 breathe('clavicle_r',0,0,-.012);
 return new T.AnimationClip('Burden_Gear_Idle',seconds,tracks);
}
