import {fitHearth,hearthMaterial} from './tailoring18.js?v=1';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {kept} from './still17.js?v=1';
import * as T from 'three';

// One local cast shared across chunk unloads. Each costume is a skinned draw.
export async function loadResidents(world, roster) {
  try {
    const gltf=await world.loader.loadAsync('./assets/open_world/corrick16.glb?v=2hair');
    const cast=Object.create(null);
    for (const [role] of roster) {
      const m=gltf.scene.getObjectByName(role);
      if(!m?.isSkinnedMesh || m.skeleton.bones.length!==17 || !m.getObjectByName(role+'_head'))throw Error('Invalid resident '+role);
      cast[role]=m;
    }
    const mat=hearthMaterial(world.gfx);
    for(const m of Object.values(cast)){m.material.dispose();m.material=kept(m,m.name,mat);m.frustumCulled=false;}
    return cast;
  }catch(e){console.warn('[Corrick] keeping fallback residents',e);return null;}
}

const {sin,cos,PI}=Math;
const beat=(t,center,span)=>Math.max(0,cos(Math.min(PI,Math.abs(t-center)*PI/span))*.5+.5);
const offsets={keeper:2.1,courier:4.2,orchard:5,baker:2,carter:1,dyer:3.1,miller:4.7};

export function resident(m,role,prepared=false) {
  // Preserve the source cast as clean templates for the other workshops.
  if(!prepared){m=clone(m);fitHearth(m,role);}
  const b={};
  for (const bone of m.skeleton.bones)b[bone.name.slice(role.length+1)]=bone;
  const note=role==='courier'||role==='miller',fruit=role==='orchard'||role==='dyer',
    drink=role==='keeper'||role==='carter', basket=role==='dyer'||role==='baker';
  const seed=offsets[role];
  function pose(t,dir,dist) {
    const u=t+seed,breath=sin(1.81*u),phase=(t+(role==='carter'?5:0))%14;
    const first=role==='courier'||role==='orchard';
    const speak=beat(phase,first?3.1:8.3,2.5),listen=beat(phase,first?8.3:3.1,2.7);
    const inspect=note ? (role==='miller'?.57+.4*cos(.92*u):beat(phase,1.9,1.8)) : 0;
    const show=fruit?beat(phase,role==='orchard'?3.4:10,2.4):0;
    const toast=drink?beat(phase,11.9,1.9):0;
    const nod=listen*Math.sin(t*5.1), shift=sin(.76*u);
    const turn=Math.atan2(sin(dir),cos(dir));
    const glance=Math.max(0,1-Math.abs(dist-2)/2)*Math.max(0,1-Math.abs(turn)/1.72)*beat(u%9,4.1,1.9);
    const lean=.015*shift;
    b.hips.rotation.z=lean;
    for(const side of ['R','L']){
      b['thigh'+side].rotation.z=-lean;
      b['shin'+side].rotation.x=.012+.01*shift;
      b['foot'+side].rotation.x=-b['shin'+side].rotation.x;
    }
    b.chest.rotation.set(.02+.022*breath+.053*speak+.09*inspect,.07*sin(.83*u)-.09*show,-.019*shift);
    b.neck.rotation.x=.02+.045*nod+.11*inspect;
    b.head.rotation.set(.033+.052*nod+.21*inspect-.041*toast+.04*sin(1.09*u),.136*sin(.71*u)+.22*show+glance*turn*.91-.11*inspect,.052*sin(.66*u));
    b.sleeveR.rotation.set(-.065+.02*breath-.32*toast-.1*show-.17*(role==='baker'?speak:0),0,.043-.05*speak);
    b.elbowR.rotation.set(note?.11-.31*inspect:drink?-.16-.28*toast:fruit?-.12-.39*show:-.18-1.28*speak,
      note?.14:drink?.066+.16*toast:.11+.15*show,0);
    b.wristR.rotation.set(note?.242-.041*inspect:drink?.13+.596*toast:.09*show,0,.08*sin(u));
    b.sleeveL.rotation.set(-.074+.038*breath-(basket?0:.23*speak),-.084*speak,basket?-.085:-.046-.136*speak);
    b.elbowL.rotation.set(basket?-.074-.06*sin(.65*u):-.22-(1.23+.15*sin(5*u))*speak,-.16-.15*speak,-.07*listen);
    // Keep the hand carrying the bill steady. The courier presents it to the
    // keeper. The miller pauses, raises the page and traces the lower lines.
    if(note){
      const pause=beat(phase,role==='miller'?6.7:3.35,2.35);
      const scan=role==='miller'?beat(phase,6.2,1.24)-beat(phase,7.3,.84):0;
      b.sleeveR.rotation.x-=.12*pause;
      b.wristR.rotation.y+=.13*pause;
      b.head.rotation.y+=.139*scan;
      b.head.rotation.x+=role==='miller'?.051*pause:-.052*pause;
      b.chest.rotation.x-=.018*breath;
      b.elbowL.rotation.x-=role==='miller'?.31*pause:0;
    }
    if(basket){
      const check=beat(phase,role==='baker'?4.7:6.2,1.7)*(1-glance);
      b.head.rotation.x+=.27*check;b.head.rotation.y+=.46*check;
      b.elbowL.rotation.x-=.21*check;
      if(role==='dyer')b.wristR.rotation.y=.48*show*sin(2.2*u);
      else b.sleeveR.rotation.x-=.28*check;
    }
    b.wristL.rotation.set(.034*shift,.12*nod,basket?.08:.22*speak);
  }
  return {m,pose,fitted:true};
}
