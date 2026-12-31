import {Vector4} from 'three';
import {bus} from 'sh/events';
import {makeIthvalScene} from './ithval46.js';

// The gameplay controller owns the actor group, world transform and update
// clock. Leave sixShields empty: the optional read shares the rescue mesh.
export function bindIthval(setup) {
  const {player}=setup,cut=cairnCutaway(setup);
  const retired=new WeakSet(),point={x:0,z:0};
  let owner=null,handle=null,scene=null,unsubscribe=null;
  let panX=0,panZ=0;
  function release(){
    cut.clear();
    unsubscribe?.();
    unsubscribe=null;
    const actor=handle,old=scene;
    owner=handle=scene=null;
    panX=panZ=0;
    try{actor?.setVisual(null);}
    finally{old?.dispose();}
  }
  function sync(controller){
    const next=controller?.actors?.ithvalScene;
    if(owner&&(owner!==controller||handle!==next||controller.disposed))release();
    if(!next||controller.disposed||retired.has(controller))return;
    const p=next.group.position;
    const distance=Math.hypot(player.x-p.x,player.z-p.z);
    if(scene){
      if(distance>84)release();
      return;
    }
    if(distance>65)return;
    const state=next.getState();
    if(!state?.visible)return;
    scene=makeIthvalScene(setup);
    if(!scene){retired.add(controller);return;}
    owner=controller;
    handle=next;
    unsubscribe=bus.on('theSix:cleanup',()=>{
      // Cleanup may precede clearing the public game reference.
      retired.add(controller);
      release();
    });
    scene.update(0,state);
    next.setVisual(scene);
  }
  function frame(controller,dt,focus,camera,dialogue){
    sync(controller);
    if(!scene)return focus;
    const p=handle.group.position;
    const active=scene.root.visible&&player.alive&&
      (dialogue==='sc_z1_07_tareth_rescue'||dialogue==='sc_z1_07_shields_inspect')&&
      Math.hypot(player.x-p.x,player.z-p.z)<8;
    // Hold the whole roll above the dialogue card without rotating the
    // player's movement reference, changing zoom or moving the avatar.
    if(!active&&Math.abs(panX)+Math.abs(panZ)<.001)return focus;
    const shift=camera.ahead+2.65;
    const blend=1-Math.exp(-8*dt);
    panX+=((active?p.x-player.x-Math.sin(camera.yaw)*shift:0)-panX)*blend;
    panZ+=((active?p.z-player.z+Math.cos(camera.yaw)*shift:0)-panZ)*blend;
    point.x=focus.x+panX;
    point.z=focus.z+panZ;
    return point;
  }
  function cutaway(camera,dt){
    cut.update(camera,scene?.root.visible?handle.group.position:null,dt);
  }
  return {frame,cutaway,dispose:release};
}

// The speaking stones extend well beyond their collision box. Use the
// game's existing screen-door shader on this streamed instance only.
// The four normal player/enemy holes remain available to every other prop.
function cairnCutaway({gfx,ow,player}) {
  const holes={value:Array.from({length:4},()=>new Vector4(0,0,0,0))};
  const materials=new Map(),saved=new Map(),ndc={};
  let stone=null,retry=0;
  function clear(){
    for(const [mesh,original] of saved)mesh.material=original;
    for(const material of materials.values())material.dispose();
    saved.clear();
    materials.clear();
    stone=null;
    retry=0;
  }
  function clone(source){
    if(!materials.has(source)){
      const material=gfx.bend(source.clone(),true);
      const compile=material.onBeforeCompile;
      material.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer);
        shader.uniforms.uHoles=holes;
        shader.uniforms.uMin={value:0};
      };
      materials.set(source,material);
    }
    return materials.get(source);
  }
  function update(camera,anchor,dt){
    if(!ow||!anchor||Math.hypot(player.x-anchor.x,player.z-anchor.z)>10){
      if(stone)clear();
      return;
    }
    if(stone?.parent?.parent!==ow.root){
      if(stone)clear();
      retry-=dt;
      if(retry>0)return;
      retry=.25;
      for(const {group} of ow.chunks.values()){
        if(group.parent!==ow.root)continue;
        stone=group.children.find(o=>o.name==='poi_speaking_stones'&&
          Math.hypot(o.position.x-anchor.x,o.position.z-anchor.z)<10);
        if(stone)break;
      }
      if(!stone)return;
      stone.traverse(o=>{
        if(!o.isMesh)return;
        saved.set(o,o.material);
        o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);
      });
    }
    const h=holes.value;
    h[0].copy(gfx.FU.uHoles.value[0]);
    // The front and rear rows have separate depth gates, so rock behind
    // the scene stays intact. The third opening follows Tareth's upper body.
    function open(i,x,y,z,radius){
      camera.worldToNdc(anchor.x+x,anchor.y+y,anchor.z+z,ndc);
      const scale=camera.cam.projectionMatrix.elements[5]/Math.max(1,ndc.d);
      h[i].set(ndc.x,ndc.y,scale*radius/.55,ndc.d+radius);
    }
    open(1,0,.27,-.63,1.48);
    open(2,0,.36,.4,1.48);
    open(3,.83,1,1.19,.88);
  }
  return {clear,update};
}
