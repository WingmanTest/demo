import * as T from 'three';
import {styleRig,freeLook} from './visage33.js?v=34fit';
import {initial} from './identity33.js?v=33';
import {wardrobe} from './storyWardrobe43.js';
import {suspendChain} from './wardChain43.js';

const looks={
  tareth_hald:{...initial(),beard:0,hair:1,face:1,brow:3,build:0,eye:2,tone:1,skin:1},
  merren_sedge:{...initial(),frame:1,face:4,brow:1,build:1,eye:0,hair:2,tone:5,beard:0,skin:1}
};

// Reuse the immutable actor template captured by burden.preserveBase(), never
// the player's equipped or edited mesh. Each speaker owns its face and pose.
export function makeSpeaker(id,{playerModel,parts,gfx}){
  if(!looks[id]||!parts||!playerModel?.inner?.getObjectByName('Ranger_Body'))return null;
  const npc=playerModel.makeInstance(),{root,inner,animator}=npc;
  const herb=id==='merren_sedge',get=k=>inner.getObjectByName(k);
  root.name=herb?'Merren Sedge':'Tareth Hald';
  styleRig(inner,parts,looks[id]);
  // The default outline includes a full hammer silhouette.
  for(const key of ['Hammer','Burden_Ink',...(herb?['Ranger_Acc_Pauldron','FlapFront','FlapBack']:[])])
    if(get(key))get(key).visible=false;
  if(herb){
    root.scale.setScalar(.967);
    for(const name of ['Ranger_Body','Ranger_Body_Belts','Ranger_Arms_Bracer']){
      const m=get(name).material;
      const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
      m.customProgramCacheKey=()=>key+'-sage43';
      m.onBeforeCompile=sh=>{
        compile(sh);
        sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          float cloth43=dot(diffuseColor.rgb,vec3(.45,.42,.13));
          diffuseColor.rgb=mix(diffuseColor.rgb,cloth43*vec3(.52,.85,.66),.93);
        `);
      };
    }
  }
  const undress=wardrobe(gfx,inner,herb);
  const chain=herb?null:suspendChain(gfx,root);
  const q=new T.Quaternion(),tmp=new T.Quaternion(),parentRot=new T.Quaternion();
  const a=new T.Vector3(),b=new T.Vector3(),dir=new T.Vector3(),dest=new T.Vector3();
  const upper=get('upperarm_r'),lower=get('lowerarm_r'),wrist=get('hand_r');
  const finger=get('middle_02_r'),palm=get('index_01_r');
  const thigh=get('thigh_l'),calf=get('calf_l'),ankle=get('foot_l');
  const head=get('head'),spine=get('spine_03'),left=get('upperarm_l'),fore=get('lowerarm_l'),hand=get('hand_l');
  const toe=get('ball_l');
  const gripBones=['index','middle','ring','pinky'].flatMap(d=>[1,2,3].map(i=>get(d+'_0'+i+'_r')));
  const thumb=get('thumb_02_r');
  const adjusted=[upper,lower,wrist,thigh,calf,ankle,head,spine,left,fore,hand];
  const gripStart=adjusted.length;
  adjusted.push(...gripBones,thumb);
  const sampled=adjusted.map(m=>m.quaternion.clone());
  const rest=adjusted.map(m=>m.quaternion.clone());
  function aim(joint,next,x,y,z,amount=1){
    joint.getWorldPosition(a);next.getWorldPosition(b);
    dir.subVectors(b,a).normalize();
    dest.set(x,y,z).normalize().applyQuaternion(parentRot);
    joint.parent.getWorldQuaternion(tmp).invert();
    dir.applyQuaternion(tmp);dest.applyQuaternion(tmp);
    q.setFromUnitVectors(dir,dest).multiply(joint.quaternion);
    joint.quaternion.slerp(q,amount);
  }
  const axes=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)];
  function turn(joint,axis,radians){
    joint.parent.getWorldQuaternion(tmp).invert();
    dir.copy(axes[axis]).applyQuaternion(parentRot).applyQuaternion(tmp);
    joint.quaternion.premultiply(q.setFromAxisAngle(dir,radians));
  }
  let first=true,t=0,raised=0,low=0,peek=0,disposed=false;
  function update(dt,state,{transferred=false,turning=false,sprinting=false}={}){
    if(disposed)return;
    root.visible=state.visible!==false;
    if(!root.visible){first=true;chain?.update(0,null);return;}
    const step=T.MathUtils.clamp(dt,0,.08);
    t+=step;
    const walking=!herb&&state.moving&&!state.kneeling;
    const clip=walking?(sprinting?'Run':'Walk'):state.kneeling&&!herb?'LastStand_Idle':'Idle_ShoulderHammer';
    // Clear procedural offsets before evaluating the next animation sample.
    adjusted.forEach((m,i)=>m.quaternion.copy(sampled[i]));
    animator.play(clip,{fade:first?0:.24,restart:first,speed:walking?.89:1});
    animator.update(step);
    adjusted.forEach((m,i)=>sampled[i].copy(m.quaternion));
    root.getWorldQuaternion(parentRot);
    const ease=(from,to)=>first?Number(to):T.MathUtils.damp(from,Number(to),10,step);
    low=ease(low,!!state.kneeling);
    raised=ease(raised,!!state.showingChain&&!transferred);
    peek=ease(peek,!!transferred&&!state.facingWest&&!walking);
    const breath=Math.sin(t*2.54);
    if(herb){
      const tending=Number(state.binding||0),point=state.pointing?1:0;
      turn(spine,0,.1+.21*tending+.012*breath);
      turn(head,0,.035+.16*tending+.019*breath);
      turn(head,1,.1*Math.sin(t*.72)+.27*point);
      aim(upper,lower,-.15,-.94,.25+.55*tending);
      aim(lower,wrist,.55,-.3-.53*tending,.82);
      aim(left,fore,.27,-.92,.32+point);
      aim(fore,hand,-.76+.8*point,-.03-.7*tending,.62+point);
    }else{
      if(low>.001){
        aim(thigh,calf,.24,-.025,1,low);
        aim(calf,ankle,.08,-1,-.16,low);
        aim(ankle,toe,.25,-.43,1,low);
      }
      // Counter the armed run's hammer wind-up and follow the free leg.
      let stride=0;
      if(walking){
        thigh.getWorldPosition(a);calf.getWorldPosition(b);
        root.getWorldQuaternion(tmp).invert();
        stride=T.MathUtils.clamp(dir.subVectors(b,a).applyQuaternion(tmp).z*3,-1,1);
        upper.getWorldPosition(a);left.getWorldPosition(b);
        dir.subVectors(b,a).applyQuaternion(tmp);
        const yaw=Math.atan2(dir.z,dir.x)*.73;
        turn(spine,1,yaw);
        turn(head,1,-yaw*.81);
      }
      turn(spine,0,.035+.02*breath+.06*low);
      turn(head,0,-.024-.31*low+.24*peek);
      turn(head,1,-.13*raised-.3*peek);
      const lift=raised+.52*peek;
      // Clear the player weapon carry from the shoulder, leaving the hand
      // free to hold the terminal link with its existing articulated fingers.
      [upper,lower,wrist].forEach((m,i)=>m.quaternion.copy(rest[i]));
      const swing=stride*(sprinting?.79:.42);
      aim(upper,lower,walking?-.73:-.48,-1+.56*lift,(walking?-.33:.14)+.84*lift+.24*low+swing);
      aim(lower,wrist,walking?-.16:.14,(walking?-.09+swing*.76:-.84)+1.63*lift+.35*low,walking?1:.62+.015*lift);
      aim(wrist,palm,walking?-.32:.23,(walking?-.12:-.68)+.9*lift,.72);
      // Wrap the first two phalanges toward the palm, keeping the distal
      // joints bent. Reset each finger to its authored rest before curling.
      if(!transferred){
        gripBones.forEach((joint,i)=>{
          joint.quaternion.copy(rest[i+gripStart]);
          joint.rotateX([1.03,.69,.95][i%3]);
        });
        thumb.quaternion.copy(rest.at(-1));thumb.rotateX(.39);
      }
      aim(left,fore,walking?.44:.19,-1,(walking?-.46:.16)+.62*low-swing*1.35);
      aim(fore,hand,-.26,walking?-.04-swing:-.62+.34*low,walking?.86:.52+.34*low);
      finger.getWorldPosition(a);palm.getWorldPosition(b);
      a.lerp(b,.18);
      chain.update(first?0:dt,transferred?null:a,turning?.42*Math.sin(t*2.84):-.1,state.showingChain||state.kneeling);
    }
    first=false;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    root.removeFromParent();
    animator.mixer.stopAllAction();animator.mixer.uncacheRoot(inner);
    chain?.dispose();undress();freeLook(inner);
    const palettes=new Set();
    inner.traverse(m=>{if(m.isSkinnedMesh)palettes.add(m.skeleton);});
    palettes.forEach(s=>s.dispose());
    for(const mat of npc.mats)mat.dispose();
  }
  return {body:root,inner,update,dispose};
}
