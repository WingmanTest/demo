// Still Here creator v2: loads the animated in-game Burden (anim v8). Creator shows the rig's bind pose (a natural A pose), no animation, hammer hidden (user decision Dec 16).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
export {THREE};

// Outline hull material: inverted hull pushed out along the normal (same technique as the game and v1 mockup)
export function outlineMat(u){
  const m=new THREE.MeshBasicMaterial({color:0x000000,side:THREE.BackSide});
  m.onBeforeCompile=sh=>{ sh.uniforms.uOutline=u; sh.vertexShader='uniform float uOutline;\n'+sh.vertexShader.replace('#include <project_vertex>','transformed += normalize(objectNormal)*uOutline;\n#include <project_vertex>'); };
  m.customProgramCacheKey=()=>'ol2'; return m;
}
export function addOutline(mesh,u){
  const h=mesh.isSkinnedMesh?new THREE.SkinnedMesh(mesh.geometry,outlineMat(u)):new THREE.Mesh(mesh.geometry,outlineMat(u));
  h.name=mesh.name+'_outline'; h.frustumCulled=false;
  if(mesh.isSkinnedMesh) h.bind(mesh.skeleton,mesh.bindMatrix);
  if(mesh.morphTargetInfluences){ h.morphTargetInfluences=mesh.morphTargetInfluences; h.morphTargetDictionary=mesh.morphTargetDictionary; }
  mesh.parent.add(h); return h;
}

export async function loadBurden(renderer,o={}){
  const {base='./models/',transcoder='./vendor/three/addons/libs/basis_v4/',onProgress=null,widths={body:0.0062,head:0.0016,beard:0.0026}}=o;
  const manager=new THREE.LoadingManager(); manager.onProgress=(u,l,t)=>{ if(onProgress) onProgress(l/Math.max(t,1)); };
  const loader=new GLTFLoader(manager);
  loader.setKTX2Loader(new KTX2Loader(manager).setTranscoderPath(transcoder).detectSupport(renderer));
  const ex=renderer.extensions;
  const hasCompressed=!!(ex.has('WEBGL_compressed_texture_astc')||ex.has('WEBGL_compressed_texture_etc')||ex.has('WEBGL_compressed_texture_s3tc'));
  const load=u=>new Promise((res,rej)=>loader.load(u,res,undefined,rej));
  let gltf=null,texMode='jpg';
  if(hasCompressed&&o.tex!=='jpg'){ try{ gltf=await load(base+'burden_anim_v8_ktx2.glb?v=4b'); texMode='ktx2'; }catch(e){ console.warn('ktx2 failed, using jpg',e); } }
  if(!gltf){ gltf=await load(base+'burden_anim_v8_jpg.glb?v=4b'); texMode='jpg'; }
  const root=gltf.scene; root.name='Burden';
  const meshes={},mats={},ol=[];
  const U={body:{value:widths.body},head:{value:widths.head},beard:{value:widths.beard}};
  root.traverse(o=>{ if(o.isMesh||o.isSkinnedMesh){ meshes[o.name]=o; o.castShadow=true; o.receiveShadow=true; o.frustumCulled=false;
    const m=o.material; if(m){ mats[m.name]=m; if(m.name==='Burden_Eyes') m.roughness=0.2; if(m.map) m.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); } } });
  const outl={};
  for(const n in meshes){ if(n==='Eyes') continue; outl[n]=addOutline(meshes[n],n==='Head'?U.head:(n==='Beard'?U.beard:U.body)); }
  const mixer=new THREE.AnimationMixer(root);
  const clip=gltf.animations.find(a=>a.name==='Idle_ShoulderHammer')||gltf.animations.find(a=>/Idle/i.test(a.name));
  const idle=mixer.clipAction(clip); idle.setLoop(THREE.LoopRepeat,Infinity); // not played: creator uses the bind pose
  let skeleton=null; root.traverse(o=>{ if(o.isSkinnedMesh&&!skeleton) skeleton=o.skeleton; });
  skeleton.pose(); root.updateMatrixWorld(true);
  for(const n of ['Hammer']){ if(meshes[n]) meshes[n].visible=false; if(outl[n]) outl[n].visible=false; }
  return { root,meshes,mats,mixer,idle,skeleton,clipName:clip.name,clips:gltf.animations.map(a=>a.name),texMode,outlineU:U,outl,
    setMorph(n,v){ for(const k in meshes){ const m=meshes[k]; if(m.morphTargetDictionary){ const i=m.morphTargetDictionary[n]; if(i!==undefined) m.morphTargetInfluences[i]=v; } } },
    setPartVisible(n,vis){ if(meshes[n]) meshes[n].visible=vis; if(outl[n]) outl[n].visible=vis; } };
}
