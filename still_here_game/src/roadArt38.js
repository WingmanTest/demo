import * as T from 'three';
import {initial,encode} from './identity33.js?v=33';
import {freeLook} from './visage33.js?v=34fit';
import {pack} from './gear20/appearance19.js?v=1';
import {warningFor} from './roadfolk38.js?v=38';

// Use the same fitted skeleton, motion clips, materials and cloth as a remote
// hero. Only equipment worn by these enemies is selected, never a player's kit.
const uniforms={
  levy:{
    face:{skin:6,build:1,hair:4,beard:4,tone:5,mark:6,ink:3,eye:6},
    kit:{weapon:'mirefang_spear',chest:'jerkin',wrists:'wrists',feet:'boots'},
    coat:0x628879,sash:0x4a626a,clip:'Attack_2',contact:.14
  },
  crofter:{
    face:{skin:7,frame:1,hair:2,beard:0,build:0,mark:2,ink:4,tone:5,eye:6},
    kit:{weapon:'peatcutter_axe',chest:'corded_girdle',feet:'boots'},
    coat:0x9b855e,sash:0x61743f,clip:'Attack_1',contact:.14
  },
  knight:{
    face:{skin:6,build:2,hair:4,beard:0,eye:6,mark:6},
    kit:{weapon:'otis_sword',chest:'sporehide_jerkin',helm:true,wrists:'twinbound_grips',shoulders:'ashmane_mantle',feet:'rimeglass_boots'},
    coat:0x695375,sash:0xac497b,clip:'Attack_3',contact:.22
  },
  highwayman:{
    face:{skin:3,build:2,hair:1,beard:4,brow:3,face:2,mark:6},
    kit:{weapon:'peatcutter_axe',chest:'corded_girdle',wrists:'wrists',feet:'boots'},
    coat:0xffbb83,sash:0xb4693d,clip:'Attack_1',contact:.14
  },
  deserter:{
    face:{skin:2,hair:4,beard:2,tone:4,face:4,brow:2,build:2},
    kit:{weapon:'houndbane_pike',helm:true,shoulders:'shoulders',wrists:'twinbound_grips',feet:'boots',chest:'jerkin'},
    coat:0x95bbd9,sash:0x6386b8,clip:'Attack_3',contact:.22
  },
  poacher:{
    face:{skin:4,frame:1,hair:3,build:0,beard:0,face:1,eye:2,mark:2,ink:4},
    kit:{weapon:'grist_iron_knife',chest:'sporehide_jerkin',feet:'boots',trinket:'lantern_charm'},
    coat:0x9fbf85,sash:0x699e7d,clip:'Attack_2',contact:.14
  }
};
function outfit(model,key){
  const spec=uniforms[key],rig=model.makeInstance();
  model.stylePeer(rig,encode({...initial(),...spec.face}));
  model.fitPeer(rig,pack(spec.kit));
  const get=name=>rig.inner.getObjectByName(name);
  // The authored jerkin and sash already contain red dye. Rebalance the
  // texture in linear light so the three crews read differently at distance.
  for(const name of ['Ranger_Body','FlapFront','FlapBack']){
    const m=get(name)?.material;
    if(!m)continue;
    const tint=new T.Color(name==='Ranger_Body'?spec.coat:spec.sash);
    m.color.multiply(tint).multiply(new T.Color(.9,1.8,2.15));
  }
  if(['levy','crofter','knight'].includes(key)){
    get('Iris').material.emissive.setHex(0x74ffed);
    get('Head').material.emissive.setHex(0x071b1b);
    get('BareArms').material.emissive.setHex(0x061715);
    if(key==='knight')rig.root.scale.setScalar(1.07);
  }
  return rig;
}
function release(rig){
  rig.animator.mixer.stopAllAction();
  rig.animator.mixer.uncacheRoot(rig.inner);
  freeLook(rig.inner);
  const skins=new Set();
  rig.inner.traverse(m=>{
    if(m.skeleton)skins.add(m.skeleton);
    if(m.geometry?.userData.fitted19)m.geometry.dispose();
  });
  for(const skin of skins)skin.dispose();
  for(const mat of rig.mats)mat.dispose();
}
export function roadRenderer(gfx,player,level){
  const spare=new Map();
  const feet=new T.Mesh(new T.CircleGeometry(.49,18).rotateX(-Math.PI/2),
    gfx.basic(0x100f0d,{transparent:true,opacity:.36,depthWrite:false}));
  feet.position.y=.042;feet.scale.z=.72;
  const mark=new T.Mesh(new T.RingGeometry(.99,1.15,36).rotateX(-Math.PI/2),
    gfx.basic(0xff8138,{transparent:true,opacity:.86,depthWrite:false,side:T.DoubleSide}));
  const blade=new T.Mesh(new T.OctahedronGeometry(1),gfx.basic(0xffe1ad));
  blade.scale.set(.045,.07,.37);
  return e=>{
    const object=new T.Group(),spec=uniforms[e.kind],shadow=feet.clone();
    const ring=e.kind==='poacher'?mark.clone():null,knife=ring?blade.clone():null;
    object.name='Orlain '+e.kind;object.add(shadow);
    let markX,markZ;
    if(ring){
      ring.geometry=mark.geometry.clone();
      ring.frustumCulled=false;
      object.add(ring,knife);
      ring.visible=knife.visible=false;
    }
    let rig=null,phase=0,flash=0,prior=0;
    function reset(){
      phase=flash=prior=0;
      if(ring)ring.visible=knife.visible=false;
      if(!rig)return;
      rig.carry.after();
      rig.animator.mixer.stopAllAction();
      const idle=rig.animator.play('Idle_ShoulderHammer',{fade:0,restart:true});
      idle.time=(e.fieldKey%23)/12;
      rig.animator.update(0);
      rig.carry.draw();rig.carry.before(.25,false);
    }
    function park(){
      if(!rig)return;
      rig.carry.after();rig.root.removeFromParent();
      if(spare.has(e.kind))release(rig);
      else spare.set(e.kind,rig);
      rig=null;
    }
    function visible(){
      const d=(e.x-player.x)**2+(e.z-player.z)**2;
      if(d>48**2)park();
      object.visible=d<38**2;
      if(d<42**2 && !rig && player.rig?.fitPeer){
        rig=spare.get(e.kind)||outfit(player.rig,e.kind);
        spare.delete(e.kind);object.add(rig.root);reset();
      }
      object.visible=object.visible&&!!rig;
      return object.visible;
    }
    function thrown(){
      if(!ring)return;
      const a=e.aim;
      ring.visible=!!a&&e.windup>0;
      knife.visible=ring.visible&&e.windup<.34;
      if(!ring.visible)return;
      const dx=a.x-e.x,dz=a.z-e.z,s=Math.sin(e.yaw),c=Math.cos(e.yaw);
      const dy=level.terrainY(a.x,a.z)-level.terrainY(e.x,e.z);
      // Keep the warning on the slope even while the thrower turns.
      ring.position.set(dx*c-dz*s,dy+.105,dx*s+dz*c);
      ring.rotation.y=-e.yaw;
      if(markX!==a.x||markZ!==a.z){
        markX=a.x;markZ=a.z;
        const pos=ring.geometry.attributes.position,base=level.terrainY(a.x,a.z);
        for(let i=0;i<pos.count;i++){
          pos.setY(i,level.terrainY(a.x+pos.getX(i),a.z+pos.getZ(i))-base);
        }
        pos.needsUpdate=true;
      }
      if(knife.visible){
        const u=1-e.windup/.34;
        knife.position.set(-.23*(1-u)+u*ring.position.x,1.36+(dy-.55)*u+.3*Math.sin(Math.PI*u),.28+u*ring.position.z);
        knife.rotation.x=u*6.28;
      }
    }
    function update(dt){
      if(!visible())return;
      const a=rig.animator,w=e.cast39?Math.max(.001,e.cast39.duration-e.cast39.t):e.windup;
      rig.carry.after();thrown();
      if(w>0){
        // Set the clip by authoritative time, including a replica joining mid-swing.
        const flight=e.aim ? .34 : 0;
        const clip=a.mixer.clipAction(a.clips[spec.clip]);
        if(!prior||a.current!==spec.clip)a.play(spec.clip,{fade:.09,restart:true});
        clip.time=w>flight ? spec.contact*(1-w/((e.cast39?.duration||warningFor(e))-flight))
          : spec.contact+(flight-w)*.75;
        a.setSpeed(0);phase=0;
      }else if(prior){
        a.setSpeed(1);
        phase=e.state==='attack'?(e.aim ? .09 : .32):0;
      }else if(e.hitFlash>flash && phase<=0){
        a.play('Hit_React',{fade:.055,restart:true});phase=.26;
      }
      if(w<=0&&phase<=0){
        const run=e.moving&&(e.state!=='idle'||e.awake);
        const clip=e.moving?(run?'Run':'Walk'):'Idle_ShoulderHammer';
        a.play(clip,{speed:run?e.def.speed/4.2:1,fade:.13});
      }
      phase=Math.max(0,phase-dt);prior=w>0;flash=e.hitFlash;
      a.update(dt);rig.carry.draw();rig.carry.before(dt,false);
    }
    function down(dt){
      if(ring)ring.visible=knife.visible=false;
      if(e.deadT>2.2){park();return;}
      if(!visible())return;
      rig.carry.after();
      const a=rig.animator;
      if(a.current!=='Death')a.play('Death',{fade:.1,speed:1.12}).time=e.deadT;
      a.update(dt);
    }
    return {object,update,reset,down,dispose(){park();ring?.geometry.dispose()},get pose(){return rig?.animator.current}};
  };
}
