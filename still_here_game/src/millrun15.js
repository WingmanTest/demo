import {articulate} from "./joints22.js";
import {carving} from './carving15.js?v=1';
// Local presentation only. The open-world controllers own cast clocks, facing,
// summons, hit tests, warnings, death, quest progress and network state.
import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { hide } from './hide15.js?v=1';

const {sin, cos, hypot, max, min} = Math;
const smooth = T.MathUtils.smoothstep;
const shape = {
  skarn:[1.05,.88,1.09], veyl:[.77,.67,.96], barrowhand:[.86,.8,1.02],
  ashmane:[1.02,1.58,1.08], giltback:[.88,1.28,.94],
  pell: [.96,.76,1], gorseback: [1.04,1.46,1],
  siltjaw: [1.32,1.58,1.06], cragstalker: [1.02,1.44,1.12]
};

function shadow(gfx) {
  const material=gfx.basic(0x100e18,{transparent:true,opacity:.62,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const bend=material.onBeforeCompile;
  material.customProgramCacheKey=()=> 'millrun-shadow15';
  material.onBeforeCompile=sh=>{
    bend(sh);
    sh.vertexShader='varying vec2 shade15;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshade15=position.xz;');
    sh.fragmentShader='varying vec2 shade15;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a*=1.-smoothstep(.06,1.,dot(shade15,shade15));\n#include <opaque_fragment>');
  };
  return new T.Mesh(new T.CircleGeometry(1,18).rotateX(-Math.PI/2),material);
}

function posePell(b,time,stride,move,attack,load,hit,recoil,fall) {
  const step=sin(stride)*move, breath=sin(time*2.04);
  const sweep=attack==='sweep', call=attack==='whistle', drag=attack==='mire';
  if(call||drag)hit=0;
  const twist=sweep?-.87*load+1.88*hit:.16*step-.19*load;
  b.chest.rotation.set(.043+.023*breath-.22*load+.49*hit-.17*recoil+.24*fall,twist,.04*step+.13*load);
  b.head.rotation.set(.046*breath-.13*hit+.19*fall-(call?.34*load:0),-.44*twist+.095*sin(time*1.35),-.04*step);
  for(const s of [-1,1]){
    b['thigh'+s].rotation.x=.44*s*step-.28*load-.55*fall;
    b['shin'+s].rotation.x=.55*max(0,-s*cos(stride))*move+.54*load+.76*fall;
  }
  b['arm-1'].rotation.set(-.14*step-.18*load-(sweep?.68:0)*load-.44*hit,-.17*load,-.058-.21*load);
  b['fore-1'].rotation.set(-.09+.061*breath-.44*load+.14*hit,-.12*hit,0);
  b.maul.rotation.set(.07*breath-.34*load+(sweep?.93:1.14)*hit,.12*step,-.21+.16*hit);
  b.arm1.rotation.set(.23*step-(call?.95:drag?1.39:.39)*load+.15*hit,.075, .086+(call?-.78:sweep?.54:.19)*load);
  b.fore1.rotation.set(-.12-(call?.32:drag?.48:.15)*load,(call?-.84:.15)*load,-(call?.57:.28)*load);
}

function poseWarden(b,key,action,t,load,hit,leap,fall){
  const wide=key==='skarn', caster=key==='veyl';
  const cast=action==='bolt'||action==='dread_slam'||action==='skarn_roar';
  b.chest.rotation.y+=caster?.28-.96*load+.84*hit:.51*load-.63*hit;
  b.chest.rotation.x+=.33*leap;
  b.head.rotation.x-=.21*load+.2*leap;
  b.head.rotation.y-=.43*b.chest.rotation.y;
  if(wide){
    for(const s of [-1,1]){
      b['arm'+s].rotation.z=s*(.13+(cast?1.01:.38)*load-.32*hit);
      b['arm'+s].rotation.x-=.29*load;
      b['fore'+s].rotation.x-=.57-.52*hit;
    }
  }else{
    b.arm1.rotation.z+=.17+(caster?.73:.27)*load+.63*leap;
    b['fore-1'].rotation.x=-.13-.35*load+.35*hit;
    b['arm-1'].rotation.x-=.44*load+.61*hit;
    b.maul.rotation.set(.09*sin(t*2)+.49*load+.75*hit,0,-.12-.32*fall);
    if(caster)b.maul.rotation.y=.48*sin(2*t)+1.24*hit;
  }
}

function poseBeast(b,key,time,stride,move,load,hit,recoil,fall){
  const bog=key==='siltjaw', boar=key==='gorseback', breathe=sin(time*2.64);
  const bite=boar?.39:.61;
  b.head.rotation.set(.04*breathe+(boar?.43:-.26)*load+(boar?-.82:.49)*hit-.31*recoil+.25*fall,
    .094*sin(time*1.41)+(bog?.36:-.12)*load-.32*hit, .036*cos(time*1.46));
  b.jaw.rotation.x=.053+.038*breathe+bite*load*(1-hit)+.13*fall;
  b.tail.rotation.set(.12*sin(time*2),(.29+.15*move)*sin(time*2.1+move)-.39*load,.1*breathe);
  for(const s of [-1,1])for(const end of ['f','b']){
    const side=end==='f'?s:-s;
    const step=side*sin(stride), swing=max(0,side*cos(stride));
    b['leg'+end+s].rotation.set((bog?.3:.54)*move*step-.24*load+.32*hit+.6*fall,0,s*(.09*load+.12*fall));
    b['paw'+end+s].rotation.x=move*(.55*swing-.21*step)+.37*load-.4*hit;
  }
}

// Keep the root of the collision group fixed. Each joint collapses relative to
// its pivot. A short counter-movement precedes weight transfer and settling.
function fallPose(b,key,t,origin){
  const fold=smooth(t,.06,.47),weight=smooth(t,.34,.91);
  const kick=sin(Math.PI*smooth(t,0,.29)), settle=sin(Math.PI*smooth(t,.83,1.13));
  const root=b.root, side=['veyl','giltback','cragstalker','pell'].includes(key)?-1:1;
  if(b.chest){
    const mage=key==='veyl', iron=key==='skarn', pike=key==='barrowhand';
    const roll=smooth(t,mage?.46:.31,mage?1.13:.89);
    // Pell falls to a knee, the brawler pitches forward onto both fists,
    // the two lighter sentinels twist sideways in opposite directions.
    root.position.y=origin.y-(iron?.38:.42)*fold+(mage?.19:.04)*kick-.05*weight+.03*settle;
    root.position.z=origin.z-.14*kick-.12*fold+(iron?.28:.12)*weight;
    root.position.x=origin.x-(iron?.04:.32)*side*roll;
    root.rotation.set(.04*fold,0,side*(iron?.04:.32)*roll);
    b.chest.rotation.set(-.32*kick+.35*fold+(iron?.96:mage?-.67:pike?.36:.56)*roll-.05*settle,
      side*(.29*fold+.32*roll),side*(iron?.03:mage?1.04:pike?.93:.46)*roll);
    b.head.rotation.x=.24*fold+.33*weight-.28*kick;
    for(const s of [-1,1]){
      const bent=s===side||iron;
      b['thigh'+s].rotation.x=-(bent?.53:1.26)*fold;
      b['shin'+s].rotation.x=(bent?1.95:1.56)*fold;
      b['arm'+s].rotation.x=(iron?-1.62:-.43)*roll-.57*kick;
      b['arm'+s].rotation.z=s*(.18+.58*kick+.23*fold);
      b['fore'+s].rotation.x=-.45*fold+.14*weight;
    }
    b.maul.rotation.z+=side*(pike?1.39:.73)*roll;
  }else{
    const low=key==='siltjaw', heavy=key==='gorseback'||key==='giltback';
    const pitch=sin(Math.PI*smooth(t,.08,.73)), drop=smooth(t,heavy?.29:.18,heavy?.97:.76);
    const roll=low?.38:heavy?1.31:key==='ashmane'?.82:1.57;
    root.position.y=origin.y+kick*.055-(origin.y-(low?.41:heavy?.65:.68))*(.46*fold+.54*drop)+settle*.037;
    root.position.x=origin.x-side*drop*(low?.12:.44);
    root.position.z=origin.z-.16*kick+.12*drop;
    root.rotation.set(.24*pitch-.13*kick,side*.13*fold,side*roll*drop);
    b.head.rotation.set(.32*fold-.39*kick-.25*weight,side*.36*weight,-side*.25*drop);
    b.jaw.rotation.x=.12+kick*.42;
    b.tail.rotation.y=side*(.75*pitch-.41*weight);
    for(const s of [-1,1])for(const end of ['f','b']){
      const f=end==='f',k=f?fold:weight;
      b['leg'+end+s].rotation.set((f?-.92:.83)*k,0,s*.22*k-side*.21*drop);
      b['paw'+end+s].rotation.x=(f?1.32:-1.2)*k;
    }
  }
}

function rig(e,src,key,foot,level,player,gfx,combat,aura){
  const object=new T.Group(),grade=new T.Group(),body=clone(src),mark=foot.clone();
  object.name='Millrun · '+e.name;
  const [width,length,scale]=shape[key], pell=key==='pell';
  body.scale.setScalar(scale);body.frustumCulled=false;
  mark.scale.set(width,1,length);mark.position.y=.046;
  grade.add(body,mark);object.add(grade);
  const b=Object.fromEntries(body.skeleton.bones.map(n=>[n.name,n]));
  // The outward pulse follows the whistle, clear of the floor warnings.
  let pulse;
  if(pell){
    pulse=new T.Mesh(new T.RingGeometry(.951,1,36),
      gfx.basic(0xffcb83,{transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
    pulse.material.forceSinglePass=true;
    pulse.visible=false;
    b.head.add(pulse);
  }
  const halo=aura.clone();
  halo.visible=false;grade.add(halo);
  const upright=!!b.chest;
  if(key==='veyl')body.scale.x*=.73;
  if(key==='barrowhand')body.scale.x*=.84;
  const origin=b.root.position.clone();
  // Blend out of the exact pose visible on the last live frame, even mid-cast.
  let from=null;
  const joints=body.skeleton.bones;
  let stride=0,move=0,clock=0,wait=0,gradeAt=0,last='',release=0,flinch=0,flash=0,pose='idle',stopped=false;
  let prevStep=e.kitStep,burst=0,air=0;
  let facing=1,wasAlert=false,arrival=0,stagger=0,wasFurious=false;
  const mass=pell||key==='skarn'||key==='gorseback'?.68:key==='veyl'?1.16:.91;
  function reset(){
    from=null;
    arrival=stagger=0;wasAlert=wasFurious=false;burst=air=0;prevStep=e.kitStep;
    last=''; release=move=wait=flinch=flash=0;stopped=false;gradeAt=0;
    object.scale.setScalar(1);
  }
  function update(dt){
    const d=hypot(e.x-player.x,e.z-player.z);
    object.visible=d<40&&(e.alive||e.deadT<(pell?3:2.2));
    if(!object.visible)return;
    wait+=dt;
    if(d>19&&!e.awake&&e.alive&&wait<.1)return;
    dt=wait;wait=0;
    if(e.alive){clock+=dt;from=null;}
    else if(!from && e.deadT<.19){
      from={origin:b.root.position.clone(),rotations:joints.map(n=>n.quaternion.clone())};
    }
    if(clock>=gradeAt){
      const x=.48*sin(e.yaw),z=.48*cos(e.yaw);
      const slope=(u,v)=>T.MathUtils.clamp(Math.atan2(level.terrainY(e.x+u,e.z+v)-level.terrainY(e.x-u,e.z-v),.96),-.28,.28);
      grade.rotation.set(-slope(x,z),0,slope(z,-x));
      gradeAt=clock+(e.moving?.076:.36);
    }
    const fall=e.alive?0:smooth(e.deadT,.04,.74);
    const alert=e.alive&&(e.state==='attack'||e.state==='chase');
    if(alert&&!wasAlert)arrival=.78;
    if(!alert)arrival=0;
    wasAlert=alert;
    const chan=e.alive&&e.chan;
    if(e.kitStep!==prevStep){
      if(!chan&&!e.lungeT)burst=.45;
      prevStep=e.kitStep;
    }
    burst=max(0,burst-dt);
    if(e.lungeT>0&&e.alive)air=max(air,e.lungeT);else air=0;
    const leap=air?sin(Math.PI*(1-e.lungeT/air)):0;
    const action=!e.alive?'':pell?e.cast:chan?chan.kind:air?'lunge':e.windup>0?(upright?'strike':'bite'):burst?'bolt':'';
    const progress=action?T.MathUtils.clamp(pell?e.castT/max(.01,e.castDur):chan?chan.t/chan.dur:air?1-e.lungeT/air:action==='bolt'?1-burst/.45:1-e.windup/.6,0,1):0;
    const fury=e.duoGroup&&combat.conditions.has(e.id,'enraged');
    halo.visible=e.alive&&!!(chan||fury||air||action==='rally'||action==='ambush');
    if(halo.visible){
      halo.position.y=air?.44:fury?1.14:1.42+.76*progress;
      halo.rotation.y=clock*(fury?4:-2);
      halo.scale.setScalar(air?.89:1.18-.4*progress+.08*sin(clock*9));
    }
    if(pulse){
      pulse.visible=action==='whistle'&&progress>.34;
      if(pulse.visible){
        const t=((progress-.34)/.33)%1;
        pulse.position.set(0,.04,.58+.81*t);
        pulse.scale.setScalar(.12+.55*t);
        pulse.material.opacity=.7*sin(t*Math.PI);
      }
    }
    if(fury&&!wasFurious)arrival=.78;
    wasFurious=!!fury;
    if(stopped){stagger=.64;release=0;last='';}
    if(action){last=action;release=0;}
    else if(last&&!release){
      if(!stopped&&e.alive&&e.state==='attack')release=.38;
      else last='';
    }
    stopped=false;
    if(!action&&release>0){release=max(0,release-dt);if(!release)last='';}
    const recovery=smooth(release,0,.38);
    const load=action?smooth(progress,0,.63):recovery;
    const hit=action?smooth(progress,chan?.89:.64,1):recovery;
    if(e.hitFlash>flash+.001&&flinch<.14){
      flinch=.3;
      facing=(player.x-e.x)*cos(e.yaw)-(player.z-e.z)*sin(e.yaw)>0?1:-1;
    }
    flash=e.hitFlash;flinch=max(0,flinch-dt);
    const recoil=flinch&&sin(Math.PI*smooth(.3-flinch,0,.3)**.57)*mass*(action?.19:e.alive?1:0);
    stagger=max(0,stagger-dt);arrival=max(0,arrival-dt);
    const brace=action?0:sin(Math.PI*stagger/.64);
    const enter=action||stagger?0:sin(Math.PI*arrival/.78);
    move+=((e.moving&&e.alive&&!action?1:0)-move)*min(1,dt*10);
    stride+=dt*(pell?7.7:key==='siltjaw'?11:8.8)*(e.state==='idle'?.43:1);
    pose=!e.alive?'death':last|| (stagger?'stagger':recoil?'flinch':enter?'arrival':move>.2?'run':'idle');
    const breath=.018*sin(clock*2.24);
    const rise=breath+Math.abs(sin(stride))*.065*move;
    const lunge=pell?.21:key==='siltjaw'?.31:key==='gorseback'?.42:.48;
    b.root.position.copy(origin);
    b.root.position.z+=(last==='whistle'||last==='mire'?0:hit*lunge)-.109*load-.135*recoil;
    b.root.position.y+=rise+leap*(upright?.32:.83)-(upright?.075:.115)*load-(upright?.595:key==='siltjaw'?.17:.39)*fall;
    b.root.rotation.set((pell?0:.062*load-.136*hit)+.08*fall,0,(pell?.042:.028)*move*cos(stride)+fall*(pell?1.49:1.22));
    if(upright){
      posePell(b,clock,stride,move,last==='rally'?'whistle':last,load,hit,recoil,fall);
      if(!pell)poseWarden(b,key,last,clock,load,hit,leap,fall);
    }
    else poseBeast(b,key,clock,stride,move,load,hit,recoil,fall);
    articulate(b,clock,stride,move,load,hit,fall);
    if(!e.alive){
      if(e.deadT<dt+.04){object.scale.setScalar(1);release=0;last='';}
      fallPose(b,key,e.deadT,origin);
      if(from){
        const retain=1-smooth(e.deadT,0,.19);
        b.root.position.lerp(from.origin,retain);
        for(let j=0;j<joints.length;j++)joints[j].quaternion.slerp(from.rotations[j],retain);
        if(!retain)from=null;
      }
      return;
    }
    // Secondary motion cannot move a telegraph or cancel a cast.
    b.root.position.y-=.15*brace+.04*recoil;
    b.root.rotation.z+=facing*.085*recoil;
    b.head.rotation.y-=facing*.27*recoil;
    if(upright){
      b.chest.rotation.x+=.51*brace-.17*enter;
      b.chest.rotation.y+=facing*.25*recoil;
      b.head.rotation.x+=.2*brace-.16*enter-.22*recoil;
      b.arm1.rotation.z+=enter*(key==='veyl'?.93:.48);
      b['arm-1'].rotation.x-=enter*(pell?.84:.51);
      for(const s of [-1,1])b['shin'+s].rotation.x+=.44*brace;
    }else{
      b.head.rotation.x+=.45*brace-.33*enter;
      b.jaw.rotation.x+=.58*enter;
      b.tail.rotation.y+=facing*.51*recoil;
    }
  }
  update(0);
  return {object,articulated:true,update,down:update,reset,dispose(){body.skeleton.dispose()},interrupt(){stopped=true;},get pose(){return pose;}};
}

// Prefetch only the encounters near this client. Failed loads leave the stock
// renderer in place, so a missing asset cannot prevent a quest or boss fight.
export function millrun(world,combat,bosses,gfx,level,player){
  const pending=[],ready=gfx.millrunReady=[];
  const material=hide(gfx,true),foot=shadow(gfx);

  const ember=gfx.basic(0xffbd72,{transparent:true,opacity:.84,blending:T.AdditiveBlending,depthWrite:false});
  const shards=carving();
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    shards.gem(0xffffff,sin(a),0,cos(a),.05,i%2?.12:.25,.05);
  }
  const aura=new T.Mesh(shards.finish(),ember);
  for(const e of combat.enemies){
    if(!e.kind.startsWith('mini_'))continue;
    const key=e.kind.slice(5);
    if(Object.hasOwn(shape,key))pending.push({e,key,attach:fn=>combat.registerEnemyRenderer(e.kind,fn)});
  }
  for(const api of bosses)if(api.boss.id==='ow_boss_darragh_pell'){
    pending.push({e:api.boss,key:'pell',attach:fn=>api.registerBossRenderer(fn)});
  }
  async function load({key,attach}){
    try{
      const url=new URL('../assets/open_world/sculpt22/'+key+'.glb?v=1',import.meta.url);
      const {scene}=await world.loader.loadAsync(url.href);
      const src=scene.getObjectByName(key);
      if(!src?.isSkinnedMesh||!src.getObjectByName('thorax')||!src.geometry.attributes._surface)throw Error('Invalid Millrun rig');
      src.material.dispose();src.material=material;
      attach(e=>rig(e,src,key,foot,level,player,gfx,combat,aura));return key;
    }catch(err){console.warn('[Millrun] keeping fallback for '+key,err);return null;}
  }
  // Only the current rare can be nearby. Registration survives its despawn.
  const requested=new Set();
  return rares=>{
    const rare=rares?.roamerEntity();
    if(rare&&rare.alive&&!requested.has(rare.kind)&&hypot(player.x-rare.x,player.z-rare.z)<72){
      requested.add(rare.kind);
      ready.push(load({key:rare.rareId,attach:fn=>combat.registerEnemyRenderer(rare.kind,fn)}));
    }
    for(let i=pending.length-1;i>=0;--i){
      const {e}=pending[i];
      if(hypot(player.x-e.x,player.z-e.z)<72)ready.push(load(pending.splice(i,1)[0]));
    }
  };
}
