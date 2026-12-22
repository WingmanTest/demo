import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { surface } from './grain16.js?v=1';

const { sin, cos, atan2, exp } = Math;
const angle = a => atan2(sin(a), cos(a));

// Keep skinned vertices in the same world-bend pass as the other residents.
// The face, short mantle, buckle, boots and satchel share one material.
function cloth(gfx) {
  const mat = gfx.lambert(0xffffff, {vertexColors:true, flatShading:false, side:T.DoubleSide});
  const original = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'homesteader-wool-1';
  mat.onBeforeCompile = shader => {
    original(shader);
    shader.uniforms.weave = {value:surface()};
    shader.vertexShader = 'varying vec3 garment;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\ngarment=position;'
    );
    shader.fragmentShader = 'varying vec3 garment; uniform sampler2D weave;\n' + shader.fragmentShader.replace(
      'float edgeInk=', `
        vec2 pattern=garment.xy+garment.z*vec2(.63,-.22);
        vec2 threads=texture2D(weave,pattern*1.8).rg-.5;
        float coat=1.-smoothstep(1.38,1.47,garment.y);
        float pleats=cos(67.*garment.x+sin(garment.y*7.)+11.*garment.z);
        outgoingLight*=mix(1.12+.16*threads.r,.91+.095*pleats+.69*threads.r+.36*threads.g,coat);
        float value=dot(outgoingLight,vec3(.25,.63,.12));
        outgoingLight=mix(outgoingLight,vec3(value),.22);
        outgoingLight+=vec3(.007,.006,.006)+diffuseColor.rgb*vec3(.09,.091,.118);
        float edgeInk=`);
  };
  return mat;
}

function performanceRig(m,q) {
  const b=Object.fromEntries(m.skeleton.bones.map(bone=>[bone.name,bone]));
  for (const name of ['chest','hips','neck','head','sleeveR','sleeveL','elbowR','elbowL','wristR','wristL','thighL','thighR']) {
    if (!b[name]) throw Error('Missing Homesteader joint '+name);
  }
  const {root}=q.npcActor;
  const dog=atan2(q.dog.x-q.npc.x,q.dog.z-q.npc.z);
  const towardTrail=atan2(q.level.pathXAtZ(-12)-q.npc.x,-12-q.npc.z);
  let stamp=0, cue=-1, began=0, bow=0, reach=0, appeal=0, turn=0;
  return {
    // Driven by the actual cue changes, including tap-to-skip and muted playback.
    say(i) { cue=i; began=performance.now()*.001; },
    update() {
      const x=q.player.x-q.npc.x,z=q.player.z-q.npc.z,d=Math.hypot(x,z);
      root.visible=d<32;
      if (!root.visible) {stamp=0;return}
      const now=performance.now()*.001,dt=Math.min(.09,now-stamp);
      const first=!stamp;
      stamp=now;
      if (d>12 && !first && !q.talking) {root.rotation.y=dog;return}
      const f=1-exp(-dt*4.8),elapsed=now-began;
      const beat=sin(Math.min(Math.PI,Math.max(0,elapsed)*1.94));
      const line=q.talking?cue:-1;
      const basket=line>=1 && line<=4;
      const road=line===6 || line===8;
      const resting=d>5.8 && !q.talking;
      const face=d>.001?atan2(x,z):root.rotation.y;
      const bearing=resting?dog:face;
      const turnTo=basket?dog:road?towardTrail:bearing;
      const delta=angle(turnTo-bearing);
      const goal=bearing+.55*delta;
      // Keep the feet under him during a gesture. Head and shoulders lead.
      root.rotation.y+=first?angle(goal-root.rotation.y):angle(goal-root.rotation.y)*(1-exp(-dt*2.57));
      turn+=(T.MathUtils.clamp(angle(turnTo-root.rotation.y),-1.02,1.02)-turn)*f;
      bow+=((basket||resting?.86:line===5?.68:.17)-bow)*f;
      reach+=((road?.56+.44*beat:basket?.18+.48*beat:0)-reach)*f;
      appeal+=((line===7||line===0?.36+.62*beat:0)-appeal)*f;
      const breath=sin(1.83*now),shift=sin(now*.83);
      b.hips.rotation.z=.023*shift;
      b.thighR.rotation.z=b.thighL.rotation.z=-.023*shift;
      b.chest.rotation.set(.047+.089*bow+.016*breath+.043*appeal,.34*turn,-.017*shift);
      b.neck.rotation.set(.061*bow,.15*turn,.009*breath);
      b.head.rotation.set(.34*bow+.033*breath+(q.talking?.036*beat:0),.55*turn+.045*sin(.66*now),.049*shift-.076*bow);
      b.sleeveR.rotation.set(.18-.22*appeal-.1*reach+.021*breath,.08-.12*reach,.07+.08*appeal);
      b.elbowR.rotation.set(.46-.84*appeal-.40*reach,.28+.19*breath,.03);
      b.wristR.rotation.set(-.21*appeal,.13*breath,.15+.64*appeal);
      b.sleeveL.rotation.set(-.075-.63*reach-.32*appeal-.02*breath,.07*turn,.08+.21*reach+.12*appeal);
      b.elbowL.rotation.set(-.22-.34*reach-.77*appeal,-.13+.18*reach,-.08);
      b.wristL.rotation.set(.11*breath,.05+.23*reach,.12-.48*appeal);
    }
  };
}

export async function fitHomesteader(q) {
  try {
    const asset=await new GLTFLoader().loadAsync('./assets/mire/homesteader.glb');
    const m=asset.scene.getObjectByName('Homesteader');
    if(!m?.isSkinnedMesh || m.skeleton.bones.length!==17) throw Error('Invalid Homesteader skin');
    const pose=performanceRig(m,q);
    m.material.dispose();
    m.material=cloth(q.gfx);
    m.frustumCulled=false;
    const a=q.npcActor, old=a.model;
    if(old) {
      old.removeFromParent();
      old.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
    }
    q.gfx.coatTick=null;
    a.attachModel(m,[m.material]);
    q.portrait=pose;
    pose.say(q.currentLine);
    pose.update();
    return true;
  } catch(e) { console.warn('Using original Homesteader',e); return false; }
}
