import {coat} from "./finish22.js";
import {weather,bearing} from './road17.js?v=1';
// Visuals only. The existing attack timer, contact radius and respawn rules
// remain authoritative. These clips never fire combat events of their own.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {hide} from './hide15.js?v=1';

const species={
  hart:{size:1.14,sole:.334,bite:.43,nose:.67,reach:.43,width:.4},
  silt_hound:{model:'pulled_hound',size:1.72,sole:.259,bite:.31,nose:.765,reach:.97,width:.36},
  mire_stalker:{model:'brush_prowler',size:1.92,sole:.259,bite:.31,nose:.76,reach:.8,width:.46},
  moor_stray:{size:1.43,sole:.216,bite:.335,nose:.66,reach:.91,width:.26},
  pulled_hound:{size:1.66,sole:.259,bite:.31,nose:.765,reach:.97,width:.33},
  brush_prowler:{size:1.86,sole:.259,bite:.31,nose:.76,reach:.8,width:.48},
};
const clips=['Idle','Idle_2_HeadLow','Walk','Gallop','Attack','Idle_HitReact1','Death'];
const once=new Set(['Death','Attack','Idle_HitReact1']);
function contact(gfx){
  const mat=gfx.basic(0x0e0b10,{transparent:true,depthWrite:false,opacity:.57,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const base=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=> 'corrick-contact15';
  mat.onBeforeCompile=sh=>{
    base(sh);
    sh.vertexShader='varying vec2 sole15;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsole15=position.xz;');
    sh.fragmentShader='varying vec2 sole15;\n'+sh.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=1.-smoothstep(.035,.98,dot(sole15,sole15));\n#include <opaque_fragment>');
  };
  return new T.Mesh(new T.CircleGeometry(1,16).rotateX(-Math.PI/2),mat);
}

function rig(enemy,asset,shadow,level,player,warn){
  const def=species[enemy.kind],body=clone(asset.scene);
  const stance=bearing(body,def.model||enemy.kind,enemy.idx);
  const object=new T.Group(),tilt=new T.Group(),foot=shadow.clone();
  object.name='Corrick '+enemy.name;
  object.add(tilt);tilt.add(body,foot);
  if(enemy.guardian){
    tilt.scale.setScalar(1.52);
    // Ash-white guard coat and ember fissures, bound to the existing skin.
    body.traverse(m=>{
      if(!m.isSkinnedMesh)return;
      const original=m.material,coat=original.clone();
      const id=enemy.inDeep.id;
      const dye={
        reed:['.22,.31,.09','.74,1.,.39'],
        ice:['.14,.35,.59','.28,.95,1.'],
        forge:['.15,.043,.015','1.,.11,.008'],
        tide:['.03,.25,.27','.19,.94,.82'],
        tomb:['.28,.08,.17','.94,.49,.23']
      }[id];
      coat.customProgramCacheKey=()=> 'cave-guardian-'+id;
      coat.onBeforeCompile=shader=>{
        original.onBeforeCompile(shader);
        shader.fragmentShader=shader.fragmentShader.replace('float edgeInk=',`
          float crest=smoothstep(.43,.75,pelt.y);
          float ember=1.-smoothstep(.001,.006,abs(sin(pelt.z*37.+pelt.x*11.)*.019+pelt.y-.655));
          outgoingLight=outgoingLight*vec3(1.7,1.65,1.52)+crest*vec3(.11,.105,.09)
             +ember*vec3(1.,.215,.02);
          float edgeInk=`);
        if(dye)shader.fragmentShader=shader.fragmentShader.replace('float edgeInk=',`
            float patina=texture2D(grain15,pelt.yz*vec2(1.8,1.2)).r;
            outgoingLight=outgoingLight*vec3(${dye[0]})*(1.15+patina)+vec3(${dye[1]})*
              (ember*.8+.12*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.));
            float edgeInk=`);
      };
      m.material=coat;
    });
  }
  body.scale.setScalar(def.size);
  body.position.y=-def.sole*def.size;
  foot.scale.set(def.width*1.47,1,def.size*.47);
  foot.position.set(0,.039,.085);
  const mixer=new T.AnimationMixer(body),actions={};
  for(const clip of asset.animations){
    const ac=mixer.clipAction(clip);
    if(once.has(clip.name)){ac.setLoop(T.LoopOnce,1);ac.clampWhenFinished=true;}
    actions[clip.name]=ac;
  }
  const idle=['hart','moor_stray'].includes(enemy.kind)?'Idle':'Idle_2_HeadLow';
  let active='',impact=0,lastFlash=0,wasWinding=false,recovery=0,lunge=0;
  let elapsed=0,gradeClock=0,interrupt=false;
  function play(key,fade=.12,restart=false){
    if(active===key&&!restart)return;
    const old=actions[active],next=actions[key];
    if(old!==next)old?.fadeOut(fade);
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1);
    if(old&&old!==next)next.fadeIn(fade);
    if(!once.has(key))next.time=next.getClip().duration*((enemy.idx*.387+.23)%1);
    next.play();active=key;
  }
  function slope(){
    const sx=Math.sin(enemy.yaw)*.36,sz=Math.cos(enemy.yaw)*.36;
    const sample=(x,z)=>T.MathUtils.clamp(Math.atan2(level.terrainY(enemy.x+x,enemy.z+z)-level.terrainY(enemy.x-x,enemy.z-z),.72),-.33,.33);
    tilt.rotation.set(-sample(sx,sz),0,sample(sz,-sx),'YXZ');
  }
  function nearby(){
    const d=(enemy.x-player.x)**2+(enemy.z-player.z)**2;
    object.visible=d<38*38;
    return d;
  }
  function reset(){
    stance?.clear();
    mixer.stopAllAction(); active='';play(idle);mixer.update(0);
    impact=lastFlash=recovery=lunge=elapsed=gradeClock=0;
    wasWinding=interrupt=false;
    body.position.z=0;foot.position.z=.085;object.scale.setScalar(1);
    nearby();slope();
  }
  function down(dt){
    nearby();
    if(!object.visible||enemy.deadT>2.21)return;
    if(active!=='Death'){
      play('Death',.075);
      actions.Death.time=Math.max(0,enemy.deadT-dt);
      object.scale.setScalar(1);
    }
    body.position.z=lunge*Math.max(0,1-enemy.deadT*4);
    foot.position.z=.085+body.position.z;
    stance?.clear();
    if(!actions.Death.paused)mixer.update(dt);
  }
  function update(dt){
    const d=nearby();
    if(!object.visible)return;
    gradeClock-=dt;
    if(gradeClock<=0){slope();gradeClock=enemy.moving ? .063 : .22;}
    elapsed+=dt;
    if(d>18*18 && elapsed<.11 && !enemy.awake)return;
    dt=elapsed;elapsed=0;
    const flinch=enemy.hitFlash>lastFlash+.001;
    lastFlash=enemy.hitFlash;
    impact=Math.max(0,impact-dt);
    const wind=enemy.cast39?Math.max(.001,enemy.cast39.duration-enemy.cast39.t):enemy.windup;
    if(wind>0){
      // Sample the approach right up to the damage frame. The two rigs
      // reach maximum jaw extension at different points in their clips.
      if(!wasWinding)play('Attack',.095,true);
      const phase=T.MathUtils.clamp(1-wind/(enemy.cast39?.duration||warn),0,1);
      const hit=actions.Attack;
      hit.paused=true;hit.time=phase*def.bite*hit.getClip().duration;
      const dist=Math.max(0,Math.sqrt(d)-def.nose*def.size-.24);
      lunge=Math.min(dist,def.reach)*T.MathUtils.smoothstep(phase,.58,.99);
      impact=recovery=0;interrupt=false;
    }else{
      if(wasWinding){
        // Stagger, disengage and interrupted windups never finish the bite.
        const hit=actions.Attack;
        if(!interrupt&&enemy.state==='attack'){
          hit.time=hit.getClip().duration*def.bite;
          hit.paused=false;
          hit.setEffectiveTimeScale((1-def.bite)*hit.getClip().duration/.43);
          recovery=.39;
        }else recovery=0;
      }
      if(flinch||interrupt){
        play('Idle_HitReact1',.055,true);impact=.43;recovery=0;interrupt=false;
        actions.Idle_HitReact1.setEffectiveTimeScale(1.25);
      }
      recovery=Math.max(0,recovery-dt);
      lunge*=Math.exp(-dt*(recovery>0?6:15));
      if(!impact&&!recovery){
        const key=enemy.moving?(enemy.state==='idle'?'Walk':'Gallop'):idle;
        play(key);
        if(enemy.moving)actions[key].setEffectiveTimeScale(key==='Walk'?1.03:enemy.def.speed/(def.size*2.05));
      }
    }
    wasWinding=wind>0;
    body.position.z=lunge;foot.position.z=.085+lunge;
    stance?.clear();
    mixer.update(dt);
    stance?.apply(active,dt);
  }
  reset();
  function dispose(){
    mixer.stopAllAction();
    mixer.uncacheRoot(body);
    // Only the cloned skin owns its bone texture. Geometry and maps are shared.
    body.traverse(m=>{m.skeleton?.dispose();if(enemy.guardian && m.isSkinnedMesh)m.material.dispose();});
  }
  return {object,update,down,reset,dispose,interrupt(){interrupt=true;},get pose(){return active;}};
}

export async function dressRoad(api,gfx,level,player,warning){
  const loader=new GLTFLoader(),mat=hide(gfx,true),shadow=contact(gfx);
  api.on('respawn',({enemy})=>enemy.rend.reset?.());
  const sources=new Map();
  const ready=await Promise.all(Object.keys(species).map(async kind=>{
    try {
      if(kind==='hart'){
        const asset=await loader.loadAsync('./assets/open_world/animals/animal_stag.glb');
        const clips=asset.animations.slice();
        const headbutt=clips.find(c=>c.name==='Attack_Headbutt').clone();headbutt.name='Attack';clips.push(headbutt);
        asset.scene.traverse(m=>{
          if(!m.isMesh)return;
          m.frustumCulled=false;
          const material=gfx.lambert(m.material.color.clone(),{side:T.DoubleSide});
          if(m.name==='Stag_Horns')material.emissive.setHex(0x4e2910);
          m.material=material;
        });
        api.registerEnemyRenderer(kind,e=>rig(e,{scene:asset.scene,animations:clips},shadow,level,player,warning));
        return kind;
      }
      const model=species[kind].model||kind;
      if(!sources.has(model))sources.set(model,loader.loadAsync('./assets/open_world/corrick15/'+model+'.glb'));
      const asset=await sources.get(model);
      const source={scene:clone(asset.scene),animations:asset.animations};
      if(!clips.every(n=>source.animations.some(c=>c.name===n&&c.duration>0)))throw Error('Missing combat clip');
      let pieces=0;
      source.scene.traverse(m=>{
        if(!m.isSkinnedMesh)return;
        pieces++;m.frustumCulled=false;
        m.geometry=m.geometry.clone();
        coat(m.geometry,kind===model?'hound':kind);
        m.material=weather(model,mat);
      });
      if(pieces!==1)throw Error('Unexpected combat rig');
      api.registerEnemyRenderer(kind,e=>rig(e,source,shadow,level,player,warning));
      return kind;
    }catch(err){
      console.warn('[Corrick] retaining original '+kind,err);
      return null;
    }
  }));
  return ready.filter(Boolean);
}
