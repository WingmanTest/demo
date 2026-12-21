// Passive creatures have their own animation set. Never bind attack, reaction,
// death, transition or jump clips. Unknown assets stay still.
export function ambientCycle(mixer, clips, species, phase) {
  const pick = name => {
    const c = clips.find(c => c.name === name && c.duration > 0 && c.tracks.length);
    return c ? mixer.clipAction(c) : null;
  };
  const walkAction = pick('Walk'), idleAction = pick('Idle') || pick('Idle_2');
  const graze = /^(cow|deer|horse|stag)$/.test(species) ? pick('Eating') : null;
  const motion = idleAction && walkAction ? walkAction : idleAction;
  if (motion) {
    motion.play();
    motion.time = phase * motion.getClip().duration;
    mixer.update(0);
  }
  return { walkAction, idleAction, graze, motion, elapsed:0, rests:Math.floor(phase*3), moving:motion===walkAction && !!motion ? 1 : 0, lastState:'walk' };
}

export function poseWildlife(a, dt) {
  if (a.state !== a.lastState) {
    a.lastState = a.state;
    const eat = a.state==='idle' && a.graze && ++a.rests%3===0;
    const next = a.state==='walk' && a.idleAction ? a.walkAction || a.idleAction : eat ? a.graze : a.idleAction;
    if (eat) a.timer = next.getClip().duration;
    if (next && a.motion !== next) {
      a.motion?.fadeOut(.38);
      next.reset().fadeIn(.38).play();
      a.motion=next;
    }
  }
  const delta=a.heading-a.yaw, angle=Math.atan2(Math.sin(delta),Math.cos(delta));
  a.yaw+=Math.max(-1.38*dt,Math.min(1.38*dt,angle));
  const target=a.state==='walk' && a.motion && a.motion===a.walkAction ? 1:0;
  a.moving+=Math.max(-dt/.38,Math.min(dt/.38,target-a.moving));
  const travel=a.speed*dt*a.moving;
  a.x+=Math.sin(a.yaw)*travel;
  a.z+=Math.cos(a.yaw)*travel;
  a.elapsed+=dt;
  if(a.root.visible || a.elapsed>=.2){
    a.mixer.update(a.elapsed);
    a.elapsed=0;
  }
}

// Bounds were measured over the approved cycles on the six supplied GLBs.
// Let the leg motion rise slightly instead of snapping the origin every step.
const sole = {cow:.263,deer:.272,horse:.317,stag:.334,hound:.216,wolf:.259};
export function groundAnimal(a,level){
  const {x,z,root,yaw}=a;
  const y=level.terrainY(x,z);
  if (root.visible) {
    const sx=Math.sin(yaw)*.34,sz=Math.cos(yaw)*.34;
    const slope=(x0,z0)=>Math.atan2(level.terrainY(x+x0,z+z0)-level.terrainY(x-x0,z-z0),.68);
    const clamp=v=>Math.max(-.34,Math.min(.34,v));
    root.rotation.set(-clamp(slope(sx,sz)),yaw,clamp(slope(sz,-sx)),'YXZ');
  } else root.rotation.y=yaw;
  root.position.set(x,y-(sole[a.species]||0)*root.scale.y,z);
}
