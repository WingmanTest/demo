// Corrick's side-quest cast shares one small wardrobe and the local 17-joint rig.
// The existing forge worker owns the smith's visible body and hammer animation.
import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

const outfits={
  farm_elder:['elder',.995], field_hand:['field',.95], farm_peddler:['herbalist',1.01],
  overlook_scout:['scout',.95], roadside_guard:['soldier',.982], estate_scout:['scout',1.016],
  wagon_guard:['soldier',.96], town_mill_hand:['mill',.98], town_watchman:['soldier',1.032],
  mill_watch:['scout',1.035], market_factor:['trader',1.014], mabry:['herbalist',.946], rusk:['scout',1.02]
};
const dyes={mill_watch:0x974523,estate_scout:0x713542,wagon_guard:0x6f342f,roadside_guard:0x466257,
  farm_peddler:0x315663,rusk:0x38354e};
const {sin,cos,atan2,hypot}=Math;
const pulse=(t,center,r)=>.5+.5*cos(Math.min(Math.PI,Math.abs(t-center)*Math.PI/r));
function costume(src,id){
  const m=clone(src);
  if(dyes[id]){
    const g=new T.BufferGeometry(),a=m.geometry.attributes,dye=new T.Color(dyes[id]);
    for(const [key,attr] of Object.entries(a))g.setAttribute(key,attr);
    g.setIndex(m.geometry.index);
    const c=a.color.clone();
    for(let i=0;i<c.count;i++){
      const joint=a.skinIndex.getX(i),r=c.getX(i),b=c.getZ(i),v=c.getY(i);
      const l=r*.27+v*.6+b*.13;
      if([1,2,11,12,14,15].includes(joint)&&l>.013&&l<.22&&r<v*1.45){
        const f=Math.min(1.65,l*9+.14);
        c.setXYZ(i,r*.23+dye.r*f,v*.23+dye.g*f,b*.23+dye.b*f);
      }else if(id==='rusk'&&joint===4&&r>v*1.35&&r>.095)c.setXYZ(i,.25*r,.48*v,.64*r);
    }
    g.setAttribute('color',c);m.geometry=g;
  }
  m.name='Corrick · '+id;m.frustumCulled=false;
  return m;
}
function act(a,time,dir,dist,talking){
  const [,hips,chest,neck,head,,,,,,,arm,elbow,hand,left,fore,wrist]=a.body.skeleton.bones;
  const t=time+a.phase,slow=sin(t*1.64),phase=t%8;
  const watch=a.role==='soldier',trade=a.role==='trader',book=a.role==='mill'||a.role==='elder';
  const glance=atan2(sin(dir),cos(dir));
  const interest=(1-T.MathUtils.smoothstep(dist,2.3,5.2))*(1-T.MathUtils.smoothstep(Math.abs(glance),1.6,2.7));
  const give=trade?pulse(phase,3,1.85):0;
  const nod=talking?sin(t*6)*.088:pulse(phase,5.6,.72)*.1;
  const read=book?(.52+.46*sin(.95*t))*(1-interest):0;
  const talk=talking?.6+.37*sin(4*time):pulse(phase,2.1,1.55)*.57;
  const sway=sin(t*.71);
  hips.rotation.z=.008*sway;
  chest.rotation.set(.02+.021*slow+.08*give+.095*read,.043*sway+.21*interest*glance,-.013*sway);
  neck.rotation.x=.037+.06*nod;
  head.rotation.set(nod+.045*sin(t*1.18)+.23*read+.16*give,.78*glance*interest+
    (1-interest)*(watch?.61:.18)*sin(.96*t),.031*sin(.64*t));
  arm.rotation.set(watch?0:-.048-.032*slow-.31*give,0,watch?0:.028);
  elbow.rotation.set(watch?0:book?-.38-.23*read:trade?-.28-.26*give:-.13-.26*talk,
    book?.17:0,0);
  hand.rotation.set(watch?0:.13+.15*read+.11*give,0,watch?0:.063*sin(1.63*t));
  left.rotation.set(-.082-.13*talk,.03,-.046-.12*talk);
  fore.rotation.set((a.role==='field'||a.role==='herbalist')?-.08:-.22-1.03*talk-.37*give,-.17,-.07*talk);
  wrist.rotation.set(.03*sway,.17*nod,.15*talk);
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
      const mat=gfx.lambertFade(0xffffff,{side:T.DoubleSide,vertexColors:true,flatShading:false});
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
      a.old.visible=show&&!library;
      if(!show||!library){if(a.body)a.body.visible=false;continue;}
      if(!a.body){
        a.body=costume(library[a.role],a.id);
        a.body.scale.setScalar(a.scale);a.body.rotation.y=a.yaw;
        a.body.position.set(a.x,a.y,a.z);a.body.visible=false;root.add(a.body);
      }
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
