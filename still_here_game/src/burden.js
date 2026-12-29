import {wind} from "./wind22.js";
import {fitBurdenHammer} from './gear20/weaponScale.js?v=22carry';
import { directClips, armor, outline, mantle } from './character.js?v=33';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
// Grounded uses the Human 13 rig and equipment pipeline. Keep the previous model as a fallback.
// Keep the original v8 loader for custom asset roots and as a network fallback.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { loadBurdenAnim, makeAnimator, ANIM_AUTHORED_SPEED, ANIM_HIT_TIME } from 'sh/burden_loader';
import { CFG } from 'sh/config';

export { ANIM_AUTHORED_SPEED, ANIM_HIT_TIME };

async function loadPlayerAsset(gfx, o) {
  if (!o.base && ['human','eryndor'].includes(o.race ?? 'human')) {
    for (const url of ['./assets/burden/grounded26.glb?v=29waist', './assets/burden/human13.glb']) {
      try {
        const gltf = await new GLTFLoader().loadAsync(url);
        const { scene: root, animations } = gltf;
        if (gltf.asset.extras?.race !== 'human' || !root.getObjectByName('Head') ||
            !root.getObjectByName('hammer') || !animations.some(a => a.name === 'Idle_ShoulderHammer')) {
          throw new Error('Invalid human model');
        }
        return { root, animations, animator: makeAnimator(root, animations), texMode: 'human13' };
      } catch (error) {
        console.warn('[burden] Unable to load', url, error);
      }
    }
    try {
      const { scene: root, animations } = await new GLTFLoader().loadAsync('./assets/burden/human06b.glb');
      return { root, animations, animator: makeAnimator(root, animations), texMode: 'human06b' };
    } catch (error) {
      console.warn('[burden] Human 06B unavailable, loading original v8', error);
    }
  }
  return loadBurdenAnim({ renderer: gfx.renderer, base: o.base || './assets/burden/', transcoderPath: './vendor/three/addons/libs/basis_v4/', forceJpg: !!o.forceJpg });
}

export async function loadBurdenModel(gfx, o = {}) {
  const t0 = performance.now();
  const b = await loadPlayerAsset(gfx, o);
  const human = b.texMode === 'human13';
  const fitted = human || b.texMode === 'human06b';
  const root = b.root, original = b.animator;
  original.play("Idle_ShoulderHammer", {fade:0}); original.update(0); root.updateMatrixWorld(true);

  // ---- measure height (everything except the hammer) in the idle pose, scale to the game's player height ----
  const skinned = []; root.traverse((n) => { if (n.isSkinnedMesh) skinned.push(n); });
  const box = new THREE.Box3(), tmp = new THREE.Box3();
  for (const m of skinned) { if (m.name === 'Hammer') continue; m.skeleton.update(); tmp.makeEmpty().expandByObject(m, true); box.union(tmp); }
  const naturalH = box.max.y - box.min.y, scale = CFG.player.modelHeight / naturalH, footY = box.min.y;
  original.mixer.stopAllAction();
  // The Grounded idle is authored from bind, including its back-mounted hammer.
  // The shoulder-carry adjustments still belong to movement and combat.
  const relaxed = !!root.getObjectByName('Ranger_Body');
  directClips(relaxed ? b.animations.filter(clip=>clip.name!=='Idle_ShoulderHammer') : b.animations);
  const animator = makeAnimator(root, b.animations);
  animator.play("Idle_ShoulderHammer", {fade:0}); animator.update(0);

  // Merge shared materials on the legacy rig. The new mesh is pre-batched.
  let merged = 0, meshes = skinned.length;
  const sameXform = skinned.every((m) => m.matrixWorld.equals(skinned[0].matrixWorld) && m.bindMatrix.equals(skinned[0].bindMatrix) && m.skeleton === skinned[0].skeleton);
  const matFor = new Map();
  const game = (src) => {
    if (matFor.has(src)) return matFor.get(src);
    const m = new THREE.MeshLambertMaterial({ alphaTest: src.alphaTest, vertexColors: src.vertexColors, map: src.map, normalMap: src.normalMap, aoMap: src.aoMap, side: src.side, color: new THREE.Color().setScalar(CFG.player.look.gain) });
    m.userData.base = CFG.player.look.lift; m.emissive.setScalar(m.userData.base);
    if (src.normalScale) m.normalScale.copy(src.normalScale);
    m.name = src.name; armor(gfx,m,human); matFor.set(src, m); return m;
  };
  const mats = [];
  if (fitted) {
    for (const m of skinned) { m.material = game(m.material); mats.push(m.material); }
  } else if (sameXform) {
    const groups = new Map();
    for (const m of skinned) { const k = m.material.uuid; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }
    for (const list of groups.values()) {
      const first = list[0], parent = first.parent;
      const geos = list.map((m) => { const g = m.geometry.clone(); g.morphAttributes = {}; g.morphTargetsRelative = false; return g; });
      const geo = mergeGeometries(geos, false);
      if (!geo) throw new Error('burden merge failed');
      const mat = game(first.material); mats.push(mat);
      const sm = new THREE.SkinnedMesh(geo, mat); sm.name = 'Burden_' + (mat.name || merged); sm.frustumCulled = false;
      if(list.some(n=>n.name.startsWith('Flap')))sm.userData.fabric=list.map(n=>[n.name,n.geometry.index.count]);
      sm.bind(first.skeleton, first.bindMatrix);
      sm.position.copy(first.position); sm.quaternion.copy(first.quaternion); sm.scale.copy(first.scale);
      parent.add(sm);
      for (const m of list) { m.parent.remove(m); m.geometry.dispose(); }
      geos.forEach((g) => g.dispose()); merged++;
    }
  } else {
    console.warn('[burden] part transforms differ, not merging');
    for (const m of skinned) { m.material = game(m.material); mats.push(m.material); }
  }
  if (human) fitBurdenHammer(root.getObjectByName('Hammer'));
  if (sameXform) outline(gfx, root, fitted);

  root.scale.setScalar(scale); root.position.y = -footY * scale;
  root.traverse((n) => { n.frustumCulled = false; });
  const wrap = new THREE.Group(); wrap.name = 'BurdenWrap'; wrap.add(root);
  if (!fitted) mantle(gfx,wrap);
  const cloth=wind(gfx,root);
  // another Burden for a remote player: cloned skeleton + skinned meshes (shared geometry and textures), own materials (flash/tint are per player) and own animator
  // A remote without its own equipment snapshot must never inherit local swaps.
  let template;
  const preserveBase=()=>{
    if(template)return;
    template=cloneSkinned(wrap);
    // Local face and hair maps can change after the first peer joins.
    // Keep the authored maps for every subsequent skeleton clone.
    template.traverse(m=>{
      if(m.isSkinnedMesh&&m.material.name.startsWith('Human'))m.material=m.material.clone();
    });
  };
  const makeInstance = () => {
    const w = cloneSkinned(template||wrap), inner2 = w.children[0], mats2 = [];
    // SkeletonUtils makes a palette per mesh. When the source had one
    // skin, these clones point at identical joints and inverse bind matrices.
    // Share only within this avatar, never with the local player or peers.
    let palette;
    w.traverse((n) => {
      if (sameXform && n.isSkinnedMesh) {
        palette ??= n.skeleton;
        n.skeleton = palette;
      }
      n.frustumCulled = false;
      if (!n.isSkinnedMesh || n.name === 'Burden_Ink') return;
      const m = n.material, nm = new THREE.MeshLambertMaterial({ alphaTest: m.alphaTest, vertexColors: m.vertexColors, map: m.map, normalMap: m.normalMap, aoMap: m.aoMap, side: m.side, color: m.color.clone() });
      nm.userData.base = m.userData.base || 0; nm.emissive.setScalar(nm.userData.base); if (m.normalScale) nm.normalScale.copy(m.normalScale);
      nm.name = m.name; armor(gfx,nm,human); n.material = nm; mats2.push(nm);
    });
    const peerCloth=wind(gfx,inner2,mats2[0]);
    const an = makeAnimator(inner2, b.animations); an.play('Idle_ShoulderHammer', { fade: 0 }); an.update(0);
    return { cloth:peerCloth, root: w, inner: inner2, animator: an, mats: mats2 };
  };
  return { cloth, preserveBase, root: wrap, inner: root, animator, mats, scale, naturalH, texMode: b.texMode, parts: merged || meshes, loadMs: Math.round(performance.now() - t0), makeInstance };
}

const CF = 0.12;   // default crossfade (s)
// Pure decision: which clip should play for this player state. Returns {key, name, fade, speed}.
export function pickClip(p) {
  const a = p.atk, v = p.gspeed;
  if (p.state === 'dead') return { key: 'death', name: 'Death', fade: 0.15 };
  if (p.state === 'downed') return { key: 'lsIdle', name: 'LastStand_Idle', fade: 0.15 };   // stays down, the whole time
  if (p.dodging) return { key: 'dodge' + p.animN.dodge, name: 'Dodge_Roll', fade: 0.1 };
  if (a.active && a.stats) return { key: 'atk' + a.n, name: 'Attack_' + (a.idx + 1), fade: 0.1 };
  if (p.hitReact > 0) return { key: 'hit' + p.animN.hit, name: 'Hit_React', fade: 0.1 };
  // locomotion: idle / walk / run with hysteresis, timeScale = actual speed / authored speed (no foot sliding)
  const W = CFG.player.anim, prev = p.locoMode || 'idle'; let mode = prev;
  if (prev === 'idle') { if (v > W.idleExit) mode = v > W.runEnter ? 'run' : 'walk'; }
  else if (v < W.idleEnter) mode = 'idle';
  else if (prev === 'walk' && v > W.runEnter) mode = 'run';
  else if (prev === 'run' && v < W.runExit) mode = 'walk';
  p.locoMode = mode;
  if (mode === 'idle') return { key: 'idle', name: 'Idle_ShoulderHammer', fade: CF };
  const name = mode === 'run' ? 'Run' : 'Walk';
  return { key: mode, name, fade: CF, speed: Math.max(0.3, v / ANIM_AUTHORED_SPEED[name]) };
}
