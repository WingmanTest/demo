// Still Here: Human Male Burden loader for Prime's engine (Three.js r170).
// Usage:
//   import {loadBurden} from './burden_loader.js';
//   const burden = await loadBurden({renderer, base:'./models/'});   // picks KTX2 when the GPU supports it, else JPG
//   scene.add(burden.root);  burden.update(dt);  burden.setMorphs({build:0.4, face_jaw_wide:1});
//   burden.hammer.visible=false;                 // hammer is its own skinned mesh ("Hammer")
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';

export const MORPHS = ['build_heavy','build_lean','height_tall','height_short','shoulders_broad','face_brow_heavy','face_jaw_wide','face_gaunt'];
export const PARTS = {
  body:['Body','Eyes'], head:['Head','Hair','Beard'], torso:['Cuirass','Gorget','Mantle','Belt','FlapFront','FlapBack'],
  arms:['Pauldron_L','Pauldron_R','Sleeve_L','Sleeve_R','Vambrace_L','Vambrace_R'],
  legs:['Trousers_L','Trousers_R','Kneecop_L','Kneecop_R','Greave_L','Greave_R','Boot_L','Boot_R','Tasset_L'],
  weapon:['Hammer']
};

export async function loadBurden({renderer, base='./', transcoderPath='./vendor/three/addons/libs/basis/', forceJpg=false}={}){
  const loader=new GLTFLoader();
  const ext=renderer.extensions;
  const compressed=!forceJpg && (ext.has('WEBGL_compressed_texture_astc')||ext.has('WEBGL_compressed_texture_etc')||ext.has('WEBGL_compressed_texture_s3tc'));
  if(compressed){
    loader.setKTX2Loader(new KTX2Loader().setTranscoderPath(transcoderPath).detectSupport(renderer));
  }
  const load=u=>new Promise((res,rej)=>loader.load(u,res,undefined,rej));
  let gltf, texMode='jpg';
  if(compressed){ try{ gltf=await load(base+'burden_human_m.ktx2.glb'); texMode='ktx2'; }catch(e){ console.warn('[burden] ktx2 failed, using jpg',e); } }
  if(!gltf) gltf=await load(base+'burden_human_m.glb');
  const root=gltf.scene; root.name='Burden_Human_M';
  const meshes={}; const morphMeshes=[];
  root.traverse(o=>{ if(o.isMesh){ meshes[o.name]=o; o.castShadow=true; o.receiveShadow=true; o.frustumCulled=false; if(o.morphTargetDictionary) morphMeshes.push(o); } });
  const clip=gltf.animations.find(a=>a.name==='Idle_ShoulderHammer')||gltf.animations[0];
  const mixer=new THREE.AnimationMixer(root); const idle=mixer.clipAction(clip); idle.play();
  return {
    root, meshes, mixer, idle, texMode, hammer:meshes.Hammer, skeleton:meshes.Body.skeleton,
    update(dt){ mixer.update(dt); },
    setMorph(name,v){ for(const m of morphMeshes){ const i=m.morphTargetDictionary[name]; if(i!==undefined) m.morphTargetInfluences[i]=v; } },
    setMorphs(o){ // friendly sliders: build -1..1, height -1..1, shoulders 0..1, or raw morph names
      for(const k in o){ const v=o[k];
        if(k==='build'){ this.setMorph('build_heavy',Math.max(0,v)); this.setMorph('build_lean',Math.max(0,-v)); }
        else if(k==='height'){ this.setMorph('height_tall',Math.max(0,v)); this.setMorph('height_short',Math.max(0,-v)); }
        else if(k==='shoulders') this.setMorph('shoulders_broad',v);
        else this.setMorph(k,v); } },
    setPartVisible(partOrMesh,vis){ const names=PARTS[partOrMesh]||[partOrMesh]; for(const n of names) if(meshes[n]) meshes[n].visible=vis; }
  };
}

// ===================== Optional animation API (v1 anim set, added Dec 15 2026) =====================
// Existing exports above are unchanged. The anim GLB (anim/burden_anim_v6_{ktx2,jpg}.glb; v1-v5 kept, pass version:1..5; v6 = Mixamo mocap retargeted onto the same rig, LastStand_Idle is the v5 placeholder). v6 clips are retimed so ANIM_AUTHORED_SPEED is the game speed (timeScale 1.0) and ANIM_HIT_TIME equals the game hitAt is the SAME v4 mesh + 11 clips keyed by bone name.
// v8 (default): anim/burden_anim_v8_{ktx2,jpg}.glb = v7 with only Idle_ShoulderHammer replaced (hammer slung on the right shoulder, relaxed left arm). Same 54-joint rig incl. the 'hammer' bone. version:7 still loads the v7 file.
// v7 (default): anim/burden_anim_v7_{ktx2,jpg}.glb = v6 + new masked Walk (Mixamo Walking, right arm in the v4 shoulder carry), LastStand_Idle = Mixamo Kneeling Idle (4.26 s loop, kneeling, hammer on the floor), Death releases the hammer. The skeleton has 54 joints in v7: the 53 body bones plus 'hammer' (child of hand_r; the Hammer mesh is skinned to it; only Death animates it). version:6 still loads the old file.
//   const b = await loadBurdenAnim({renderer, base:'./anim/', transcoderPath:'./vendor/three/addons/libs/basis_v4/'});
//   scene.add(b.root);  b.animator.play('Idle_ShoulderHammer');  ... b.animator.update(dt);
//   b.animator.play('Walk',{fade:0.15, speed: actualSpeed/ANIM_AUTHORED_SPEED.Walk});   // timeScale = actual / authored (foot-lock)
// Locomotion clips are IN PLACE: the game moves the root. Walk/Run are authored for exactly 2.1 / 4.2 m/s,
// so set speed = (current ground speed) / ANIM_AUTHORED_SPEED[name] and the planted foot stays planted in the world.
// Dodge_Roll (3.3 m in 0.30 s) and Attack_1..3 (lunge 0.7/0.7/1.0 m) are in place too; their root motion is applied by the game.
export const ANIM_AUTHORED_SPEED = {Walk:2.1, Run:4.2};   // v6: Mixamo Walk/Run retimed (x2.08 / x1.08) so the stance foot moves at exactly these speeds
export const ANIM_HIT_TIME = {Attack_1:0.14, Attack_2:0.14, Attack_3:0.22};   // v6: the peak hand speed of the mocap swing is warped onto these times
export const ANIM_DURATION = {Idle_ShoulderHammer:2.0, Walk:0.58, Run:0.56, Dodge_Roll:0.30, Attack_1:0.42, Attack_2:0.42, Attack_3:0.60, Hit_React:0.40, LastStand_Idle:4.26, Death:2.4};
export const ANIM_ONE_SHOT = ['Dodge_Roll','Attack_1','Attack_2','Attack_3','Hit_React','Death'];
export function makeAnimator(root, animations){
  const mixer = new THREE.AnimationMixer(root); const clips = {}; for (const a of animations) clips[a.name] = a;
  let cur = null, curName = null;
  const api = {
    mixer, clips, get current(){ return curName; },
    names: () => Object.keys(clips),
    play(name, {fade=0.12, speed=1, restart=false}={}){
      const clip = clips[name]; if (!clip) { console.warn('burden anim: no clip', name); return null; }
      const oneShot = ANIM_ONE_SHOT.includes(name);
      if (cur && curName === name && !restart && !oneShot) { cur.setEffectiveTimeScale(speed); return cur; }
      const next = mixer.clipAction(clip);
      next.reset(); next.setLoop(oneShot ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); next.clampWhenFinished = oneShot;
      next.setEffectiveTimeScale(speed); next.setEffectiveWeight(1);
      if (cur && cur !== next) { next.play(); cur.crossFadeTo(next, fade, false); } else next.play();
      cur = next; curName = name; return next;
    },
    setSpeed(s){ if (cur) cur.setEffectiveTimeScale(s); },
    update(dt){ mixer.update(dt); },
    // true once a one-shot has reached its end (use to return to idle)
    finished(){ return !!cur && curName && ANIM_ONE_SHOT.includes(curName) && cur.time >= cur.getClip().duration - 1e-4; },
    // fire when the clip time crosses its hit frame: api.onHit = (name)=>{...}
    onHit: null,
  };
  let lastT = 0;
  mixer.addEventListener('loop', () => { lastT = 0; });
  const upd = api.update; api.update = (dt) => { upd(dt); if (cur && api.onHit && ANIM_HIT_TIME[curName] !== undefined) { const t = cur.time; if (lastT < ANIM_HIT_TIME[curName] && t >= ANIM_HIT_TIME[curName]) api.onHit(curName); lastT = t; } else if (cur) lastT = cur.time; };
  return api;
}
export async function loadBurdenAnim({renderer, base='./anim/', transcoderPath='./vendor/three/addons/libs/basis_v4/', forceJpg=false, version=8}={}){
  const loader = new GLTFLoader();
  const ktx2 = new KTX2Loader().setTranscoderPath(transcoderPath).detectSupport(renderer); loader.setKTX2Loader(ktx2);
  const ext = renderer.extensions;
  const hasC = !!(ext.has('WEBGL_compressed_texture_astc') || ext.has('WEBGL_compressed_texture_etc') || ext.has('WEBGL_compressed_texture_s3tc'));
  const load = u => new Promise((res, rej) => loader.load(u, res, undefined, rej));
  let gltf = null, texMode = 'jpg';
  if (!forceJpg && hasC) { try { gltf = await load(base + 'burden_anim_v'+version+'_ktx2.glb'); texMode = 'ktx2'; } catch (e) { console.warn('ktx2 failed, falling back', e); } }
  if (!gltf) gltf = await load(base + 'burden_anim_v'+version+'_jpg.glb');
  const root = gltf.scene; root.traverse(o => { if (o.isMesh || o.isSkinnedMesh) o.frustumCulled = false; });
  ktx2.dispose();
  return {root, animations: gltf.animations, animator: makeAnimator(root, gltf.animations), texMode};
}
