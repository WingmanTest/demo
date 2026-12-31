import {fitHearth,hearthMaterial} from './tailoring18.js?v=35market';
// Corrick's side-quest cast shares one small wardrobe and the local 17-joint rig.
// The existing forge worker owns the smith's visible body and hammer animation.
import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

const outfits={
  town_outfitter:['trader',1.01], town_apothecary:['herbalist',.98],
  barber:['trader',.98], farm_elder:['elder',.995], field_hand:['field',.95], farm_peddler:['herbalist',1.01],
  overlook_scout:['scout',.95], roadside_guard:['soldier',.982], estate_scout:['scout',1.016],
  wagon_guard:['soldier',.96], town_mill_hand:['mill',.98], town_watchman:['soldier',1.032],
  mill_watch:['scout',1.035], market_factor:['trader',1.014], mabry:['herbalist',.946], rusk:['scout',1.02]
};
const {sin,cos,atan2,hypot}=Math;
const pulse=(t,center,r)=>.5+.5*cos(Math.min(Math.PI,Math.abs(t-center)*Math.PI/r));
function costume(src,id){
  const m=clone(src);
  fitHearth(m,src.name,id);
  m.name='Corrick · '+id;m.frustumCulled=false;
  return m;
}
function act(a,time,dir,dist,talking){
  const [,hips,chest,neck,head,,,,,,,arm,elbow,hand,left,fore,wrist]=a.body.skeleton.bones;
  const t=time+a.phase,slow=sin(t*1.64),phase=t%8;
  const watch=a.role==='soldier',trade=a.role==='trader',book=a.role==='mill'||a.role==='elder';
  const glance=atan2(sin(dir),cos(dir));
  const interest=(1-T.MathUtils.smoothstep(dist,2.3,5.2))*(1-T.MathUtils.smoothstep(Math.abs(glance),1.6,2.7));
  const inspect=!talking&&(a.id==='rusk'||a.role==='herbalist')?pulse(phase,4,1.9):0;
  const survey=!talking&&(a.role==='scout'||watch)?pulse(phase,6.1,1.7):0;
  const tend=!talking&&(a.role==='field'||a.role==='herbalist')?pulse(phase,6.7,1.2):0;
  const give=trade&&!talking?pulse(phase,3,1.85):0;
  const nod=talking?sin(t*6)*.088:pulse(phase,5.6,.72)*.1;
  const read=book&&!talking?(.52+.46*sin(.95*t))*(1-interest):0;
  const talk=talking?.6+.37*sin(4*time):pulse(phase,2.1,1.55)*.57;
  const sway=sin(t*.71);
  hips.rotation.z=.008*sway;
  chest.rotation.set(.02+.021*slow+.08*give+.095*read,.043*sway+.21*interest*glance,-.013*sway);
  neck.rotation.x=.037+.06*nod;
  head.rotation.set(nod+.045*sin(t*1.18)+.23*read+.16*give,.78*glance*interest+
    (1-interest)*(watch?.61:.18)*sin(.96*t),.031*sin(.64*t));
  arm.rotation.set(watch?0:-.048-.032*slow-.31*give,0,watch?0:.028);
  elbow.rotation.set(watch?0:book?.14-.32*read:trade?-.28-.26*give:-.046-.17*talk-.41*inspect,
    book?.17:0,0);
  hand.rotation.set(watch?0:.13+.15*read+.11*give,0,watch?0:.063*sin(1.63*t));
  left.rotation.set(-.082-.13*talk,.03,-.046-.12*talk);
  fore.rotation.set((a.role==='field'||a.role==='herbalist')?-.08:-.22-1.03*talk-.37*give,-.17,-.07*talk);
  wrist.rotation.set(.03*sway,.17*nod,.15*talk);
  head.rotation.x+=.18*inspect+.26*tend;
  head.rotation.y+=.39*tend-.28*inspect+.48*survey*(1-interest);
  hand.rotation.y=.45*inspect*sin(3*t);
  fore.rotation.x-=.24*tend+.54*survey;
  chest.rotation.y+=.084*survey;
  if(a.id==='mill_watch')left.rotation.z-=.17*survey;
}

export function corrickFolk(gfx,world,level,root,entries,stops){
  const list=[];
  const box=new T.Box3(),center=new T.Vector3(),dims=new T.Vector3(1.7,2.55,1.7);
  const contact=gfx.basic(0x0f0b13,{transparent:true,opacity:.56,depthWrite:false});
  const base=contact.onBeforeCompile;
  contact.customProgramCacheKey=()=> 'corrick-foot';
  contact.onBeforeCompile=sh=>{
    base(sh);
    sh.vertexShader='varying vec2 localFoot;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalFoot=position.xz;');
    sh.fragmentShader='varying vec2 localFoot;\n'+sh.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=1.-smoothstep(.06,1.,dot(localFoot,localFoot));\n#include <opaque_fragment>');
  };
  const shadows=new T.InstancedMesh(new T.CircleGeometry(1,12).rotateX(-Math.PI/2),contact,entries.size+2);
  shadows.name='Corrick · contact';shadows.frustumCulled=false;shadows.visible=false;root.add(shadows);
  const basis=new T.Matrix4().makeScale(.48,1,.38);
  for(const [id,{def,group}] of entries){
    if(id==='town_smith')continue;
    list.push({id,x:def.x,z:def.z,yaw:def.yaw,old:group});
  }
  for(const [id,old] of Object.entries(stops||{})){
    const p=old.getWorldPosition(new T.Vector3());
    list.push({id,x:p.x,z:p.z,yaw:old.rotation.y,old});
  }
  for(const [i,a] of list.entries()){
    [a.role,a.scale]=outfits[a.id];
    a.phase=2.71*i;a.next=0;
    a.y=level.terrainY(a.x,a.z)-.008;
  }
  let library,ready,shown=0,posed=0;
  function load(){
    const url=new URL('../assets/open_world/corrickFolk.glb?v=2hair',import.meta.url);
    return world.loader.loadAsync(url.href).then(({scene})=>{
      const mat=hearthMaterial(gfx);
      const lookup={};
      for(const role of new Set(list.map(a=>a.role))){
        const m=scene.getObjectByName(role);
        if(m?.skeleton?.bones.length!==17)throw Error('Missing outfit '+role);
        m.material.dispose();m.material=mat;lookup[role]=m;
      }
      library=lookup;return true;
    }).catch(err=>{console.warn('Corrick fallback',err);return false;});
  }
  const smith=entries.get('town_smith');
  function update(t,x,z,panel){
    const market=world.parish.market;
    smith.group.visible=!market.cast && hypot(smith.def.x-x,smith.def.z-z)<22;
    shown=posed=0;shadows.count=0;
    for(const a of list){
      const d=hypot(a.x-x,a.z-z);
      if(!ready&&d<64)ready=load();
      const show=d<24&&(!world.sight?.enabled||world.sight.visible(box.setFromCenterAndSize(center.set(a.x,a.y+1,a.z),dims)));
      // A close Bellorn rig may share this anchor with the fallback.
      if(a.old.userData.bellornStandIn){
        if(a.body?.visible){a.body.visible=false;a.body.removeFromParent()}
        if(a.id==='rusk')a.old.visible=false;
        continue;
      }
      // The road group owns the speaker. Only one body may occupy this stop.
      const speaker=a.id==='mabry'&&a.old.parent?.getObjectByName('Merren Sedge');
      if(speaker){
        speaker.visible=show&&(panel===a.id||d<(speaker.visible?16:13));
        if(speaker.visible){
          a.old.visible=false;
          if(a.body?.visible){a.body.visible=false;a.body.removeFromParent()}
          speaker.rotation.y=a.yaw+T.MathUtils.clamp(atan2(x-a.x,z-a.z)-a.yaw,-.69,.69);
          shown++;
          shadows.setMatrixAt(shadows.count++,basis.setPosition(a.x+speaker.position.x,a.y+.046,a.z+speaker.position.z));
          continue;
        }
      }
      a.old.visible=show&&!library;
      if(!show||!library){
        if(a.body?.visible){a.body.visible=false;a.body.removeFromParent()}
        continue;
      }
      if(!a.body){
        a.body=costume(library[a.role],a.id);
        a.body.scale.setScalar(a.scale);a.body.rotation.y=a.yaw;
        a.body.position.set(a.x,a.y,a.z);a.body.visible=false;
      }
      if(!a.body.parent)root.add(a.body);
      const talk=panel===a.id;
      if(!a.body.visible||t>=a.next||talk!==a.talk){
        act(a,t,atan2(x-a.x,z-a.z)-a.yaw,d,talk);
        a.next=t+(d<6?1/30:d<12?1/15:1/6);a.talk=talk;posed++;
      }
      a.body.visible=true;shown++;
      shadows.setMatrixAt(shadows.count++,basis.setPosition(a.x,a.y+.046,a.z));
    }
    shadows.visible=shadows.count>0;
    if(shadows.visible)shadows.instanceMatrix.needsUpdate=true;
  }
  return {update,get ready(){return ready},stats:()=>[shown,posed,!!library]};
}
